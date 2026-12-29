package main

import (
	"context"
	"crypto/tls"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"sync/atomic"
	"testing"
	"time"
)

func tlsApp(t *testing.T, acmeURL string, hosts ...string) *App {
	t.Helper()
	c := defaultConfig()
	c.AutoTLS, c.ACMEURL = true, acmeURL
	for _, h := range hosts {
		c.Sites = append(c.Sites, &Site{Host: h, Origin: "http://127.0.0.1:1"})
	}
	app, err := newApp(c, filepath.Join(t.TempDir(), "c.json"))
	if err != nil {
		t.Fatal(err)
	}
	return app
}

func TestOnlyFullNamesGetCertificates(t *testing.T) {
	app := tlsApp(t, "http://127.0.0.1:1", "example.com", "*.example.com", "*", "localhost", "192.0.2.1")
	for host, want := range map[string]bool{"example.com": true, "a.example.com": false, "*.example.com": false, "*": false, "localhost": false, "192.0.2.1": false, "evil.test": false} {
		if got := app.snap.Load().wantsCert(host); got != want {
			t.Errorf("%s: %v", host, got)
		}
		if err := app.certs.m.HostPolicy(context.Background(), host); (err == nil) != want {
			t.Errorf("%s: policy says %v", host, err)
		}
	}
	if got := app.snap.Load().cfg.TLSListen; got != ":443" {
		t.Errorf("tls_listen defaulted to %q", got)
	}
}

// Strangers must not be able to spend our tries at Let's Encrypt.
func TestVisitorsNeverStartARequest(t *testing.T) {
	var asked atomic.Int64
	ca := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		asked.Add(1)
		http.Error(w, "no", 400)
	}))
	defer ca.Close()
	app := tlsApp(t, ca.URL, "example.com")
	for _, name := range []string{"example.com", "evil.test", ""} {
		if _, err := app.getCertificate(&tls.ClientHelloInfo{ServerName: name}); err == nil {
			t.Errorf("%q was given a certificate", name)
		}
	}
	if n := asked.Load(); n != 0 {
		t.Fatalf("visitors caused %d calls", n)
	}
	app.fill(context.Background())
	first := asked.Load()
	if first == 0 || app.certs.ready("example.com") {
		t.Fatalf("our own try: %d calls, ready=%v", first, app.certs.ready("example.com"))
	}
	app.fill(context.Background())
	if n := asked.Load(); n != first {
		t.Fatalf("tried again at once: %d calls", n-first)
	}
	app.certs.now = func() time.Time { return time.Now().Add(11 * time.Minute) }
	app.fill(context.Background())
	// autocert rests for a minute after a failure, so look at our own count.
	if s := app.certs.state["example.com"]; s.fails != 2 {
		t.Fatalf("after the wait: %d tries", s.fails)
	}
}

func TestWaitGrows(t *testing.T) {
	want := []time.Duration{10 * time.Minute, time.Hour, 2 * time.Hour, 4 * time.Hour, 8 * time.Hour, 12 * time.Hour, 12 * time.Hour}
	for i, w := range want {
		if got := wait(i + 1); got != w {
			t.Errorf("failure %d: %s, want %s", i+1, got, w)
		}
	}
}

// Nobody is sent to https until there is a certificate to meet them with.
func TestRedirectWaitsForTheCertificate(t *testing.T) {
	app := tlsApp(t, "http://127.0.0.1:1", "example.com", "*")
	ask := func(method, url string) *httptest.ResponseRecorder {
		w := httptest.NewRecorder()
		app.plainHTTP(w, httptest.NewRequest(method, url, nil))
		return w
	}
	if w := ask("GET", "http://example.com/a?b=c"); w.Code != 502 {
		t.Fatalf("before the certificate: %d", w.Code)
	}
	app.certs.state["example.com"] = &certState{ready: true}
	if w := ask("GET", "http://example.com/a?b=c"); w.Code != 301 || w.Header().Get("Location") != "https://example.com/a?b=c" {
		t.Fatalf("after: %d %q", w.Code, w.Header().Get("Location"))
	}
	if w := ask("POST", "http://example.com/a"); w.Code != 308 {
		t.Fatalf("POST: %d", w.Code)
	}
	if w := ask("GET", "http://evil.test/"); w.Code == 301 {
		t.Fatal("sent a stranger's name to https")
	}
	if w := ask("GET", "http://example.com/.well-known/acme-challenge/nope"); w.Code != 404 {
		t.Fatalf("unknown proof: %d", w.Code)
	}
}
