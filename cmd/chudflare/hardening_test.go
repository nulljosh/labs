package main

import (
	"io"
	"net/http"
	"strings"
	"testing"
	"time"
)

func TestHostAndHeaderPoisoning(t *testing.T) {
	o, _ := origin(t, func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "max-age=60")
		io.WriteString(w, r.Host+"|"+r.Header.Get("X-Original-Url"))
	})
	r := newRig(t, o.URL, nil)
	r.do("GET", "/", map[string]string{"Host": "site.example:1337", "X-Original-Url": "/evil"}, "")
	_, body := r.do("GET", "/", map[string]string{"Host": "site.example"}, "")
	if body != "site.example|" {
		t.Fatalf("poisoned: %q", body)
	}
	_, body = r.do("GET", "/", map[string]string{"Host": "site.example:1337"}, "")
	if strings.Contains(body, "evil") {
		t.Fatalf("an unkeyed header reached the origin: %q", body)
	}
}

func TestCacheDeception(t *testing.T) {
	o, hits := origin(t, func(w http.ResponseWriter, _ *http.Request) {
		w.Header().Set("Content-Type", "text/html")
		io.WriteString(w, "your account")
	})
	r := newRig(t, o.URL, func(_ *Config, s *Site) { s.DefaultTTL = 3600 })
	r.do("GET", "/account/x.css", map[string]string{"Cookie": "session=1"}, "")
	res, _ := r.get("/account/x.css")
	if res.Header.Get("X-Chud-Cache") == "HIT" || hits.Load() != 2 {
		t.Fatal("an account page was saved under a .css name")
	}
}

func TestSignedInVisitorsGetTheirOwnPages(t *testing.T) {
	o, _ := origin(t, func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "max-age=60")
		w.Header().Set("Content-Type", "text/html")
		io.WriteString(w, "for:"+r.Header.Get("Cookie"))
	})
	r := newRig(t, o.URL, nil)
	r.get("/me")
	_, body := r.do("GET", "/me", map[string]string{"Cookie": "session=abc; " + passCookie + "=zzz"}, "")
	if body != "for:session=abc" {
		t.Fatalf("got %q", body)
	}
}

func TestPathRulesCannotBeSidestepped(t *testing.T) {
	o, _ := origin(t, func(w http.ResponseWriter, _ *http.Request) {})
	r := newRig(t, o.URL, func(_ *Config, s *Site) {
		s.UnderAttack = true
		s.Rules = []Rule{{Path: "/admin", Action: "block"}, {Path: "/health", Action: "allow"}}
	})
	for _, p := range []string{"//admin", "/./admin", "/x/../admin", "/health/../admin"} {
		req, _ := http.NewRequest("GET", r.front.URL, nil)
		req.URL.Path = p
		res, err := http.DefaultTransport.RoundTrip(req)
		if err != nil {
			t.Fatal(err)
		}
		body, _ := io.ReadAll(res.Body)
		res.Body.Close()
		if res.StatusCode != 403 || !strings.Contains(string(body), "blocked by a rule") {
			t.Errorf("%s got through: %d %.80s", p, res.StatusCode, body)
		}
	}
}

func TestSavedPagesForBadDays(t *testing.T) {
	o, hits := origin(t, func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "text/html")
		if r.URL.Path == "/" {
			w.Header().Set("Cache-Control", "public, max-age=0, must-revalidate")
		}
		if r.URL.Path == "/private" {
			w.Header().Set("Cache-Control", "private")
		}
		io.WriteString(w, "home")
	})
	r := newRig(t, o.URL, func(_ *Config, s *Site) { s.KeepPages = true })
	r.get("/")
	r.get("/private")
	// While the origin is up every visit still goes to it.
	res, _ := r.get("/")
	if res.Header.Get("X-Chud-Cache") == "HIT" || hits.Load() != 3 {
		t.Fatalf("a page that was only put aside was served as fresh")
	}
	o.Close()
	r.app.transport.CloseIdleConnections()
	r.clock.advance(time.Minute)
	res, body := r.get("/")
	want(t, res, 200, "STALE")
	if body != "home" {
		t.Fatalf("body = %q", body)
	}
	if res, _ = r.get("/private"); res.StatusCode != 502 {
		t.Fatalf("a private page was put aside: %d", res.StatusCode)
	}
	if res, _ = r.do("GET", "/", map[string]string{"Cookie": "session=1"}, ""); res.StatusCode != 502 {
		t.Fatalf("a signed-in visitor got the anonymous copy: %d", res.StatusCode)
	}
}
