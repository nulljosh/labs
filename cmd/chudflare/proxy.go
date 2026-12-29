package main

import (
	"bytes"
	"context"
	"crypto/rand"
	"encoding/hex"
	"errors"
	"log"
	"net"
	"net/http"
	"net/http/httputil"
	"strconv"
	"strings"
	"sync"
	"sync/atomic"
	"time"
)

// App is the whole running thing.
type App struct {
	mu        sync.Mutex
	snap      atomic.Pointer[snapshot]
	path      string
	cache     *Cache
	limiter   *Limiter
	stats     *Stats
	health    *Health
	transport *http.Transport
	now       func() time.Time
	certs     *certs // nil unless auto_tls is on
}

func newApp(c *Config, path string) (*App, error) {
	a := &App{
		path:    path,
		limiter: newLimiter(),
		stats:   newStats(),
		health:  newHealth(),
		now:     time.Now,
		transport: &http.Transport{
			Proxy:                 nil,
			DialContext:           (&net.Dialer{Timeout: 5 * time.Second, KeepAlive: 30 * time.Second}).DialContext,
			ForceAttemptHTTP2:     true,
			MaxIdleConns:          256,
			MaxIdleConnsPerHost:   64,
			IdleConnTimeout:       90 * time.Second,
			TLSHandshakeTimeout:   5 * time.Second,
			ResponseHeaderTimeout: 60 * time.Second,
			DisableCompression:    true,
		},
	}
	if err := c.normalize(); err != nil {
		return nil, err
	}
	a.cache = newCache(int64(c.CacheMB) << 20)
	sn, err := a.build(c)
	if err != nil {
		return nil, err
	}
	a.snap.Store(sn)
	if c.AutoTLS {
		if a.certs, err = a.newCerts(c); err != nil {
			return nil, err
		}
	}
	return a, nil
}

type reqState struct {
	site      *siteRT
	host      string
	key       string
	cacheable bool
	cookies   bool
	stale     *entry
	cache     string
	action    string
}

type stateKey struct{}

func stateOf(ctx context.Context) *reqState {
	st, _ := ctx.Value(stateKey{}).(*reqState)
	return st
}

// recorder notes the status and size of what was sent.
type recorder struct {
	http.ResponseWriter
	status int
	bytes  int64
}

func (r *recorder) WriteHeader(code int) {
	if r.status == 0 && (code >= 200 || code == http.StatusSwitchingProtocols) {
		r.status = code
	}
	r.ResponseWriter.WriteHeader(code)
}

func (r *recorder) Write(b []byte) (int, error) {
	if r.status == 0 {
		r.status = http.StatusOK
	}
	n, err := r.ResponseWriter.Write(b)
	r.bytes += int64(n)
	return n, err
}

func (r *recorder) Unwrap() http.ResponseWriter { return r.ResponseWriter }

func (r *recorder) Flush() {
	if f, ok := r.ResponseWriter.(http.Flusher); ok {
		f.Flush()
	}
}

func newID() string {
	b := make([]byte, 6)
	_, _ = rand.Read(b)
	return hex.EncodeToString(b)
}

var errStale = errors.New("origin answered with an error and we have an older copy")

func (a *App) newProxy(s *siteRT) *httputil.ReverseProxy {
	var transport http.RoundTripper = a.transport
	if s.folder != nil {
		transport = s.folder
	}
	return &httputil.ReverseProxy{
		Rewrite: func(pr *httputil.ProxyRequest) {
			if s.folder == nil {
				pr.SetURL(s.origin)
			}
			if s.hostHeader != "" {
				pr.Out.Host = s.hostHeader
			} else {
				pr.Out.Host = pr.In.Host
			}
			if a.snap.Load().cfg.TrustProxy {
				pr.Out.Header["X-Forwarded-For"] = pr.In.Header["X-Forwarded-For"]
			}
			pr.SetXForwarded()
			dropPass(pr.Out.Header)
			if st := stateOf(pr.In.Context()); st != nil && st.cacheable {
				for _, h := range unkeyed {
					pr.Out.Header.Del(h)
				}
				// Ask for a small, stable set of encodings so one stored copy
				// serves everyone who asked the same way.
				if c := acceptClass(pr.In); c != "" {
					pr.Out.Header.Set("Accept-Encoding", c)
				} else {
					pr.Out.Header.Del("Accept-Encoding")
				}
			}
		},
		Transport:      transport,
		ModifyResponse: a.modifyResponse,
		ErrorHandler:   a.proxyError,
		ErrorLog:       log.New(discard{}, "", 0),
	}
}

type discard struct{}

func (discard) Write(p []byte) (int, error) { return len(p), nil }

func (a *App) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	start := a.now()
	sn := a.snap.Load()
	ip := clientIP(r, sn.cfg.TrustProxy)
	host := normHost(r.Host)
	id := newID()
	rw := &recorder{ResponseWriter: w}
	rw.Header().Set("X-Chud-Id", id)

	site := sn.lookup(host)
	if site == nil {
		a.page(rw, r, pageNoSite, id, 0)
		return
	}
	st := &reqState{site: site, host: host, cache: "-"}
	path := r.URL.Path
	defer func() {
		status := rw.status
		if status == 0 {
			status = http.StatusOK
		}
		a.stats.record(site.Host, Event{
			T: start.Unix(), ID: id, Host: host, IP: ip.String(), Method: r.Method, Path: clip(path, 200),
			Status: status, Cache: st.cache, Action: st.action,
			MS: a.now().Sub(start).Milliseconds(), Bytes: rw.bytes,
		})
	}()

	ipk := ipKey(ip)
	if r.URL.Path == verifyPath {
		a.verify(rw, r, sn, st, ipk, id)
		return
	}

	action, _ := matchRules(site.rules, r, ip)
	if action == "block" {
		st.action = "block"
		a.page(rw, r, pageBlocked, id, 0)
		return
	}
	if action != "allow" {
		if site.RateLimit > 0 {
			ok, wait := a.limiter.Allow(site.Host+"|"+ipk, site.RateLimit, start)
			if !ok {
				st.action = "limit"
				secs := int(wait.Seconds()) + 1
				rw.Header().Set("Retry-After", strconv.Itoa(secs))
				a.page(rw, r, pageLimited, id, secs)
				return
			}
		}
		if action == "challenge" || site.UnderAttack {
			c, err := r.Cookie(passCookie)
			if err != nil || !checkPass(sn.secret, c.Value, site.Host, ipk, start) {
				st.action = "challenge"
				a.challenge(rw, r, sn, ipk, id)
				return
			}
			st.action = "pass"
		}
	}

	if site.Cache && requestCacheable(r) {
		st.cacheable = true
		st.cookies = hasCookies(r)
		scheme := "http"
		if r.TLS != nil || (sn.cfg.TrustProxy && r.Header.Get("X-Forwarded-Proto") == "https") {
			scheme = "https"
		}
		st.key = cacheKey(scheme, r, acceptClass(r))
		if e, fresh := a.cache.Get(st.key); e != nil && (e.shared || !st.cookies) {
			if fresh {
				st.cache = "HIT"
				serveEntry(rw, r, e, "HIT", start)
				return
			}
			if !e.noStale {
				st.stale = e
			}
			if st.stale != nil && a.health.down(site.Host) {
				// The origin is known to be gone. Do not make the visitor
				// wait for a connection that will not come.
				st.cache = "STALE"
				serveEntry(rw, r, e, "STALE", start)
				return
			}
		}
	}

	site.proxy.ServeHTTP(rw, r.WithContext(context.WithValue(r.Context(), stateKey{}, st)))
}

func clip(s string, n int) string {
	if len(s) > n {
		return s[:n]
	}
	return s
}

func (a *App) modifyResponse(res *http.Response) error {
	st := stateOf(res.Request.Context())
	if st == nil {
		return nil
	}
	now := a.now()
	a.noteHealth(st.site.Host, true, 0, "")
	if st.stale != nil {
		switch res.StatusCode {
		case 500, 502, 503, 504:
			return errStale
		}
	}
	if !st.cacheable {
		st.cache = "BYPASS"
		res.Header.Set("X-Chud-Cache", st.cache)
		return nil
	}
	ttl, ok := freshness(res, st.site.DefaultTTL, res.Request.URL.Path, now)
	aside := !ok && st.site.KeepPages && !st.cookies && keepable(res)
	if (!ok && !aside) || res.Request.Method != http.MethodGet {
		if !ok {
			st.cache = "DYNAMIC"
		} else {
			st.cache = "MISS"
		}
		res.Header.Set("X-Chud-Cache", st.cache)
		return nil
	}
	st.cache = "MISS"
	limit := a.cache.maxObject()
	if res.ContentLength <= limit {
		hdr := res.Header.Clone()
		hdr.Del("Content-Length")
		hdr.Del("Age")
		cc := cacheControl(res.Header)
		_, public := cc["public"]
		_, smax := cc["s-maxage"]
		_, must := cc["must-revalidate"]
		_, proxyMust := cc["proxy-revalidate"]
		e := &entry{
			shared:  !aside && (public || smax || looksLikeItsName(res.Request.URL.Path, res.Header.Get("Content-Type"))),
			noStale: !aside && (must || proxyMust),
			key:     st.key, host: st.site.Host, status: res.StatusCode, header: hdr,
			stored: now, expires: now.Add(ttl), baseAge: originAge(res.Header),
		}
		res.Body = &teeBody{rc: res.Body, max: limit, done: func(b []byte) {
			e.body = bytes.Clone(b)
			a.cache.Put(e)
		}}
	}
	res.Header.Set("X-Chud-Cache", st.cache)
	return nil
}

func (a *App) proxyError(w http.ResponseWriter, r *http.Request, err error) {
	st := stateOf(r.Context())
	id := w.Header().Get("X-Chud-Id")
	if r.Context().Err() != nil {
		w.WriteHeader(499) // the visitor left
		return
	}
	// Only a failed connection says the origin is gone. A slow page or a
	// visitor sending rubbish does not.
	var op *net.OpError
	if st != nil && errors.As(err, &op) && op.Op == "dial" {
		a.noteHealth(st.site.Host, false, 0, plainErr(err))
	}
	if st != nil && st.stale != nil {
		st.cache = "STALE"
		serveEntry(w, r, st.stale, "STALE", a.now())
		return
	}
	var ne net.Error
	if errors.Is(err, context.DeadlineExceeded) || (errors.As(err, &ne) && ne.Timeout()) {
		a.page(w, r, pageTimeout, id, 0)
		return
	}
	a.page(w, r, pageOver, id, 0)
}

// plainErr keeps the useful end of a Go network error.
func plainErr(err error) string {
	s := err.Error()
	if i := strings.LastIndex(s, ": "); i >= 0 && i+2 < len(s) {
		s = s[i+2:]
	}
	return clip(s, 120)
}

func (a *App) noteHealth(host string, up bool, latency time.Duration, errText string) {
	if a.health.mark(host, up, latency, errText, a.now()) {
		if up {
			log.Printf("%s: we're so back", host)
		} else {
			log.Printf("%s: it's so over (%s)", host, errText)
		}
	}
}

// checkOrigins asks every origin whether it is still there.
func (a *App) checkOrigins(ctx context.Context) {
	client := &http.Client{
		Transport:     a.transport,
		Timeout:       5 * time.Second,
		CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse },
	}
	var wg sync.WaitGroup
	for _, s := range a.snap.Load().sites {
		wg.Add(1)
		go func(s *siteRT) {
			defer wg.Done()
			if s.folder != nil {
				_, err := s.folder.open()
				if err != nil {
					a.noteHealth(s.Host, false, 0, plainErr(err))
				} else {
					a.noteHealth(s.Host, true, time.Millisecond, "")
				}
				return
			}
			req, err := http.NewRequestWithContext(ctx, http.MethodHead, s.origin.String()+"/", nil)
			if err != nil {
				return
			}
			switch {
			case s.hostHeader != "":
				req.Host = s.hostHeader
			case s.Host != "*" && !strings.HasPrefix(s.Host, "*."):
				req.Host = s.Host
			}
			req.Header.Set("User-Agent", "chudflare-health/"+version)
			t0 := time.Now()
			res, err := client.Do(req)
			if err != nil {
				if ctx.Err() == nil {
					a.noteHealth(s.Host, false, 0, plainErr(err))
				}
				return
			}
			res.Body.Close()
			a.noteHealth(s.Host, true, max(time.Since(t0), time.Millisecond), "")
		}(s)
	}
	wg.Wait()
}

func (a *App) background(ctx context.Context) {
	a.checkOrigins(ctx)
	health := time.NewTicker(15 * time.Second)
	sweep := time.NewTicker(time.Minute)
	defer health.Stop()
	defer sweep.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-health.C:
			a.checkOrigins(ctx)
		case <-sweep.C:
			a.limiter.sweep(a.now())
		}
	}
}

func (a *App) hasCerts() bool {
	for _, s := range a.snap.Load().sites {
		if s.cert != nil {
			return true
		}
	}
	return false
}
