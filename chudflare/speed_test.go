package main

import (
	"bytes"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"testing"
	"time"
)

// The shortcuts in acceptClass must give the same answer as the long way.
func TestAcceptShortcutsAgree(t *testing.T) {
	for _, v := range []string{"", "gzip", "identity", "gzip, deflate", "deflate, gzip", "gzip, deflate, br", "br, gzip, deflate", "gzip, deflate, br, zstd"} {
		quick := &http.Request{Header: http.Header{}}
		if v != "" {
			quick.Header["Accept-Encoding"] = []string{v}
		}
		// A second, empty header line forces the long way.
		long := &http.Request{Header: http.Header{"Accept-Encoding": {v, ""}}}
		if a, b := acceptClass(quick), acceptClass(long); a != b {
			t.Errorf("%q: shortcut says %q, long way says %q", v, a, b)
		}
	}
}

func TestHitsKeepRangesAndChecks(t *testing.T) {
	body := strings.Repeat("chud ", 4000)
	o, _ := origin(t, func(w http.ResponseWriter, _ *http.Request) {
		w.Header().Set("Cache-Control", "public, max-age=60")
		w.Header().Set("Content-Type", "text/plain")
		w.Header().Set("Etag", `"v1"`)
		_, _ = w.Write([]byte(body))
	})
	r := newRig(t, o.URL, nil)
	r.get("/a.txt")
	res, got := r.get("/a.txt")
	if res.StatusCode != 200 || got != body || res.Header.Get("X-Chud-Cache") != "HIT" ||
		res.Header.Get("Accept-Ranges") != "bytes" || res.ContentLength != int64(len(body)) {
		t.Fatalf("plain hit: %d %v", res.StatusCode, res.Header)
	}
	if res, got = r.do("GET", "/a.txt", map[string]string{"Range": "bytes=0-3"}, ""); res.StatusCode != 206 || got != "chud" {
		t.Fatalf("range: %d %q", res.StatusCode, got)
	}
	if res, got = r.do("GET", "/a.txt", map[string]string{"If-None-Match": `"v1"`}, ""); res.StatusCode != 304 || got != "" {
		t.Fatalf("not changed: %d %q", res.StatusCode, got)
	}
	if res, got = r.do("HEAD", "/a.txt", nil, ""); res.StatusCode != 200 || got != "" || res.ContentLength != int64(len(body)) {
		t.Fatalf("head: %d %d", res.StatusCode, res.ContentLength)
	}
}

// Visitors share the saved headers, so one answer must never change another.
func TestSharedHeadersStayPut(t *testing.T) {
	e := &entry{status: 200, body: []byte("x"), stored: time.Now(),
		header: http.Header{"Content-Type": {"text/plain"}, "Vary": {"Accept-Encoding"}, "Age": {"7"}}}
	var wg sync.WaitGroup
	for range 32 {
		wg.Add(1)
		go func() {
			defer wg.Done()
			w := httptest.NewRecorder()
			serveEntry(w, httptest.NewRequest("GET", "/", nil), e, "HIT", time.Now())
			w.Header().Add("Vary", "Cookie")
			w.Header().Set("Content-Type", "changed")
		}()
	}
	wg.Wait()
	if e.header.Get("Content-Type") != "text/plain" || len(e.header["Vary"]) != 1 || e.header.Get("Age") != "7" {
		t.Fatalf("a visitor changed the saved copy: %v", e.header)
	}
}

type sink struct{ h http.Header }

func (s *sink) Header() http.Header         { return s.h }
func (s *sink) Write(b []byte) (int, error) { return len(b), nil }
func (s *sink) WriteHeader(int)             {}

func BenchmarkHit(b *testing.B) {
	o := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.Header().Set("Cache-Control", "public, max-age=3600")
		w.Header().Set("Content-Type", "text/plain")
		_, _ = w.Write(bytes.Repeat([]byte("a"), 1024))
	}))
	defer o.Close()
	c := defaultConfig()
	c.Sites = []*Site{{Host: "*", Origin: o.URL, Cache: true}}
	app, err := newApp(c, "")
	if err != nil {
		b.Fatal(err)
	}
	app.ServeHTTP(&sink{http.Header{}}, httptest.NewRequest("GET", "/a.txt", nil))
	b.ReportAllocs()
	b.RunParallel(func(pb *testing.PB) {
		r := httptest.NewRequest("GET", "/a.txt", nil)
		for pb.Next() {
			app.ServeHTTP(&sink{make(http.Header, 8)}, r)
		}
	})
}
