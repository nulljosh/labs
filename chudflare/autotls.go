package main

import (
	"context"
	"crypto/tls"
	"crypto/x509"
	"errors"
	"fmt"
	"log"
	"net"
	"net/http"
	"net/netip"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"sync"
	"time"

	"golang.org/x/crypto/acme"
	"golang.org/x/crypto/acme/autocert"
)

// certs gets HTTPS certificates from Let's Encrypt and renews them. Only the
// loop below ever asks for a new one. A visitor's connection never does, so
// strangers cannot use up the few tries an hour that Let's Encrypt allows.
type certs struct {
	m       *autocert.Manager
	answers http.Handler // the proof-of-ownership replies on port 80
	kick    chan struct{}
	now     func() time.Time

	mu    sync.Mutex
	state map[string]*certState
}

type certState struct {
	ready bool
	err   string
	fails int
	next  time.Time
}

func (a *App) newCerts(c *Config) (*certs, error) {
	dir := c.CertDir
	if dir == "" {
		dir = filepath.Join(filepath.Dir(a.path), "certs")
	}
	client := &acme.Client{DirectoryURL: c.ACMEURL, UserAgent: "chudflare/" + version}
	if c.ACMECA != "" {
		pem, err := os.ReadFile(c.ACMECA)
		if err != nil {
			return nil, err
		}
		pool := x509.NewCertPool()
		if !pool.AppendCertsFromPEM(pem) {
			return nil, fmt.Errorf("%s holds no certificate", c.ACMECA)
		}
		client.HTTPClient = &http.Client{Timeout: 30 * time.Second, Transport: &http.Transport{TLSClientConfig: &tls.Config{RootCAs: pool}}}
	}
	t := &certs{kick: make(chan struct{}, 1), now: time.Now, state: map[string]*certState{}}
	t.m = &autocert.Manager{
		Prompt: autocert.AcceptTOS, Cache: autocert.DirCache(dir), Client: client, Email: c.ACMEEmail,
		HostPolicy: func(_ context.Context, host string) error {
			if !a.snap.Load().wantsCert(host) {
				return errors.New("not one of our sites")
			}
			return nil
		},
	}
	t.answers = t.m.HTTPHandler(http.NotFoundHandler())
	return t, nil
}

// wantsCert is true for a site listed by its full public name. Wildcards need
// a different kind of proof, so those still bring their own certificate.
func (sn *snapshot) wantsCert(host string) bool {
	s := sn.sites[host]
	if s == nil || !sn.cfg.AutoTLS || s.cert != nil {
		return false
	}
	return publicName(host)
}

func publicName(host string) bool {
	if strings.Contains(host, "*") || !strings.Contains(host, ".") {
		return false
	}
	_, err := netip.ParseAddr(host)
	return err != nil
}

func (t *certs) ready(host string) bool {
	if t == nil {
		return false
	}
	t.mu.Lock()
	defer t.mu.Unlock()
	s := t.state[host]
	return s != nil && s.ready
}

// say puts a site's certificate into words for the dashboard.
func (t *certs) say(host string) string {
	if t == nil {
		return ""
	}
	t.mu.Lock()
	defer t.mu.Unlock()
	switch s := t.state[host]; {
	case s == nil:
		return "getting a certificate"
	case s.ready:
		return "on"
	default:
		return "no certificate yet: " + s.err
	}
}

// get always asks for the same kind of key, which every browser since 2013 reads.
func (t *certs) get(host string) (*tls.Certificate, error) {
	return t.m.GetCertificate(&tls.ClientHelloInfo{ServerName: host, CipherSuites: []uint16{tls.TLS_ECDHE_ECDSA_WITH_AES_128_GCM_SHA256}})
}

// wait is how long to leave it after the nth failure in a row. Let's Encrypt
// allows five failed proofs an hour, and one try can use two of them.
func wait(fails int) time.Duration {
	if fails <= 1 {
		return 10 * time.Minute
	}
	return min(time.Hour<<min(fails-2, 4), 12*time.Hour)
}

// fill gets a certificate for every site that needs one and is due a try.
func (a *App) fill(ctx context.Context) {
	t := a.certs
	sn := a.snap.Load()
	t.mu.Lock()
	for host := range t.state {
		if !sn.wantsCert(host) {
			delete(t.state, host)
		}
	}
	var due []string
	for host := range sn.sites {
		if s := t.state[host]; sn.wantsCert(host) && (s == nil || (!s.ready && !t.now().Before(s.next))) {
			due = append(due, host)
		}
	}
	t.mu.Unlock()
	slices.Sort(due)
	for _, host := range due {
		if ctx.Err() != nil {
			return
		}
		_, err := t.get(host)
		t.mu.Lock()
		s := t.state[host]
		if s == nil {
			s = &certState{}
			t.state[host] = s
		}
		if err == nil {
			*s = certState{ready: true}
			log.Printf("%s: https is on", host)
		} else {
			s.fails++
			s.err, s.next = clip(err.Error(), 200), t.now().Add(wait(s.fails))
			log.Printf("%s: no certificate, trying again in %s (%s)", host, wait(s.fails), s.err)
		}
		t.mu.Unlock()
	}
}

func (a *App) keepCerts(ctx context.Context) {
	tick := time.NewTicker(time.Minute)
	defer tick.Stop()
	for {
		a.fill(ctx)
		select {
		case <-ctx.Done():
			return
		case <-tick.C:
		case <-a.certs.kick:
		}
	}
}

// plainHTTP sits in front of the unencrypted port. It answers Let's Encrypt,
// and sends visitors to https once there is a certificate to meet them with.
func (a *App) plainHTTP(w http.ResponseWriter, r *http.Request) {
	sn, host := a.snap.Load(), normHost(r.Host)
	if a.certs == nil || !sn.wantsCert(host) {
		a.ServeHTTP(w, r)
		return
	}
	if strings.HasPrefix(r.URL.Path, "/.well-known/acme-challenge/") {
		r = r.Clone(r.Context())
		r.Host = host // the library wants it without a port
		a.certs.answers.ServeHTTP(w, r)
		return
	}
	if !a.certs.ready(host) || (sn.cfg.TrustProxy && r.Header.Get("X-Forwarded-Proto") == "https") {
		a.ServeHTTP(w, r)
		return
	}
	to := "https://" + host
	if _, port, err := net.SplitHostPort(sn.cfg.TLSListen); err == nil && port != "443" {
		to += ":" + port
	}
	code := http.StatusMovedPermanently
	if r.Method != http.MethodGet && r.Method != http.MethodHead {
		code = http.StatusPermanentRedirect
	}
	w.Header().Set("Location", to+r.URL.RequestURI())
	w.WriteHeader(code)
}

// getCertificate picks the certificate for a visitor's connection.
func (a *App) getCertificate(hello *tls.ClientHelloInfo) (*tls.Certificate, error) {
	sn, host := a.snap.Load(), normHost(hello.ServerName)
	if a.certs != nil && sn.wantsCert(host) {
		if slices.Equal(hello.SupportedProtos, []string{acme.ALPNProto}) {
			return a.certs.m.GetCertificate(hello)
		}
		if a.certs.ready(host) {
			return a.certs.get(host)
		}
		return nil, errors.New("still getting a certificate for " + host)
	}
	if s := sn.lookup(host); s != nil && s.cert != nil {
		return s.cert, nil
	}
	for _, s := range sn.sites {
		if s.cert != nil {
			return s.cert, nil
		}
	}
	return nil, errors.New("no certificate for " + hello.ServerName)
}
