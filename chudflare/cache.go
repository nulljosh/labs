package main

import (
	"bytes"
	"container/list"
	"io"
	"net/http"
	"path"
	"strconv"
	"strings"
	"sync"
	"time"
)

// entry is one remembered response.
type entry struct {
	key     string
	host    string
	status  int
	header  http.Header
	body    []byte
	stored  time.Time
	expires time.Time
	baseAge int64
	elem    *list.Element
	shared  bool // safe to give to a visitor who sends cookies
	noStale bool // the origin said never to serve it out of date
}

func (e *entry) size() int64 {
	n := int64(len(e.body)) + int64(len(e.key)) + 256
	for k, v := range e.header {
		n += int64(len(k))
		for _, s := range v {
			n += int64(len(s))
		}
	}
	return n
}

// Cache is an in-memory store that throws out what was used longest ago.
// Expired entries are kept for a while so there is something to serve when
// the origin is down.
type Cache struct {
	mu       sync.Mutex
	cap      int64
	used     int64
	ll       *list.List
	m        map[string]*entry
	staleFor time.Duration
	now      func() time.Time
}

func newCache(capBytes int64) *Cache {
	return &Cache{cap: capBytes, ll: list.New(), m: map[string]*entry{}, staleFor: 24 * time.Hour, now: time.Now}
}

// maxObject is the largest single response the cache will hold.
func (c *Cache) maxObject() int64 {
	c.mu.Lock()
	defer c.mu.Unlock()
	return min(c.cap/8, 16<<20)
}

func (c *Cache) setCap(capBytes int64) {
	c.mu.Lock()
	c.cap = capBytes
	c.evict()
	c.mu.Unlock()
}

// Get returns the entry and whether it is still fresh.
func (c *Cache) Get(key string) (*entry, bool) {
	c.mu.Lock()
	defer c.mu.Unlock()
	e := c.m[key]
	if e == nil {
		return nil, false
	}
	now := c.now()
	if now.After(e.expires.Add(c.staleFor)) {
		c.remove(e)
		return nil, false
	}
	c.ll.MoveToFront(e.elem)
	return e, now.Before(e.expires)
}

func (c *Cache) Put(e *entry) {
	c.mu.Lock()
	defer c.mu.Unlock()
	if old := c.m[e.key]; old != nil {
		c.remove(old)
	}
	if e.size() > c.cap {
		return
	}
	e.elem = c.ll.PushFront(e)
	c.m[e.key] = e
	c.used += e.size()
	c.evict()
}

func (c *Cache) evict() {
	for c.used > c.cap {
		back := c.ll.Back()
		if back == nil {
			return
		}
		c.remove(back.Value.(*entry))
	}
}

func (c *Cache) remove(e *entry) {
	c.ll.Remove(e.elem)
	delete(c.m, e.key)
	c.used -= e.size()
}

// Purge forgets everything for one host, or everything when host is empty.
func (c *Cache) Purge(host string) int {
	c.mu.Lock()
	defer c.mu.Unlock()
	n := 0
	for _, e := range c.m {
		if host == "" || e.host == host {
			c.remove(e)
			n++
		}
	}
	return n
}

func (c *Cache) usage() (entries int, used, capBytes int64) {
	c.mu.Lock()
	defer c.mu.Unlock()
	return len(c.m), c.used, c.cap
}

// encodings is the short list we key on. Anything else is treated as plain.
var encodings = []string{"br", "gzip", "zstd"}

// acceptClass boils Accept-Encoding down to a stable short string.
func acceptClass(r *http.Request) string {
	if v := r.Header["Accept-Encoding"]; len(v) == 0 {
		return ""
	} else if len(v) == 1 {
		switch v[0] { // what browsers, curl and most programs send
		case "gzip, deflate, br", "br, gzip, deflate":
			return "br, gzip"
		case "gzip, deflate, br, zstd":
			return "br, gzip, zstd"
		case "gzip", "gzip, deflate", "deflate, gzip":
			return "gzip"
		case "identity":
			return ""
		}
	}
	have := map[string]bool{}
	for _, v := range r.Header.Values("Accept-Encoding") {
		for _, part := range strings.Split(v, ",") {
			name, params, _ := strings.Cut(strings.TrimSpace(part), ";")
			name = strings.ToLower(strings.TrimSpace(name))
			p := strings.ReplaceAll(strings.ToLower(params), " ", "")
			if p == "q=0" || p == "q=0.0" || p == "q=0.00" || p == "q=0.000" {
				continue
			}
			have[name] = true
		}
	}
	var out []string
	for _, e := range encodings {
		if have[e] {
			out = append(out, e)
		}
	}
	return strings.Join(out, ", ")
}

// cacheKey includes the scheme and the Host exactly as sent, port and all,
// because the origin sees both and may build links out of them.
func cacheKey(scheme string, r *http.Request, class string) string {
	return scheme + "\n" + strings.ToLower(r.Host) + "\n" + r.URL.RequestURI() + "\n" + class
}

// unkeyed are request headers some frameworks act on. They are not part of
// the cache key, so they never reach the origin on a cacheable request.
var unkeyed = []string{
	"X-Original-Url", "X-Rewrite-Url", "X-Http-Method-Override", "X-Method-Override",
	"X-Forwarded-Port", "X-Forwarded-Prefix", "X-Forwarded-Server", "X-Forwarded-Scheme",
	"X-Host", "X-Real-Ip",
}

// hasCookies reports whether the visitor sends any cookie that is not ours.
func hasCookies(r *http.Request) bool {
	if len(r.Header["Cookie"]) == 0 {
		return false
	}
	for _, c := range r.Cookies() {
		if c.Name != passCookie {
			return true
		}
	}
	return false
}

// dropPass keeps our own cookie away from the origin.
func dropPass(h http.Header) {
	var keep []string
	for _, line := range h.Values("Cookie") {
		for _, part := range strings.Split(line, ";") {
			part = strings.TrimSpace(part)
			if part != "" && !strings.HasPrefix(part, passCookie+"=") {
				keep = append(keep, part)
			}
		}
	}
	h.Del("Cookie")
	if len(keep) > 0 {
		h.Set("Cookie", strings.Join(keep, "; "))
	}
}

var extType = map[string]string{
	".css": "text/css", ".js": "javascript", ".mjs": "javascript", ".png": "image/", ".jpg": "image/",
	".jpeg": "image/", ".gif": "image/", ".webp": "image/", ".avif": "image/", ".svg": "image/svg",
	".ico": "image/", ".woff": "font", ".woff2": "font", ".ttf": "font", ".otf": "font",
	".mp4": "video/", ".webm": "video/", ".mp3": "audio/", ".pdf": "application/pdf",
	".wasm": "application/wasm", ".map": "json", ".zip": "zip", ".txt": "text/plain", ".xml": "xml",
}

// looksLikeItsName guards against being tricked into saving an account page
// that was asked for as /account/x.css.
func looksLikeItsName(urlPath, contentType string) bool {
	want := extType[strings.ToLower(path.Ext(urlPath))]
	return want != "" && strings.Contains(strings.ToLower(contentType), want)
}

// keepable says whether a page that may not be cached may still be put aside
// for the day the origin dies. Only for visitors with no cookies.
func keepable(res *http.Response) bool {
	if res.StatusCode != 200 || res.Request.Method != http.MethodGet {
		return false
	}
	h := res.Header
	if len(h.Values("Set-Cookie")) > 0 || !strings.HasPrefix(strings.ToLower(h.Get("Content-Type")), "text/html") {
		return false
	}
	for _, v := range h.Values("Vary") {
		for _, part := range strings.Split(v, ",") {
			if p := strings.ToLower(strings.TrimSpace(part)); p != "" && p != "accept-encoding" {
				return false
			}
		}
	}
	cc := cacheControl(h)
	for _, no := range []string{"no-store", "private", "no-cache"} {
		if _, ok := cc[no]; ok {
			return false
		}
	}
	// "public, max-age=0, must-revalidate" is what static hosts send for every
	// page. The owner asked for a copy for bad days, and public allows sharing.
	if _, must := cc["must-revalidate"]; must {
		if _, public := cc["public"]; !public {
			return false
		}
	}
	return true
}

// requestCacheable says whether this request may be answered from memory.
func requestCacheable(r *http.Request) bool {
	if r.Method != http.MethodGet && r.Method != http.MethodHead {
		return false
	}
	if r.Header.Get("Authorization") != "" || r.Header.Get("Upgrade") != "" {
		return false
	}
	return true
}

var staticExt = map[string]bool{
	".css": true, ".js": true, ".mjs": true, ".png": true, ".jpg": true, ".jpeg": true,
	".gif": true, ".webp": true, ".avif": true, ".svg": true, ".ico": true, ".woff": true,
	".woff2": true, ".ttf": true, ".otf": true, ".mp4": true, ".webm": true, ".mp3": true,
	".pdf": true, ".wasm": true, ".map": true, ".zip": true, ".txt": true, ".xml": true,
}

func cacheControl(h http.Header) map[string]string {
	out := map[string]string{}
	for _, v := range h.Values("Cache-Control") {
		for _, part := range strings.Split(v, ",") {
			k, val, _ := strings.Cut(strings.TrimSpace(part), "=")
			k = strings.ToLower(strings.TrimSpace(k))
			if k != "" {
				out[k] = strings.Trim(strings.TrimSpace(val), `"`)
			}
		}
	}
	return out
}

// freshness decides whether a response may be stored and for how long.
// It follows the usual shared-cache rules and errs on the side of not storing.
func freshness(res *http.Response, defaultTTL int, urlPath string, now time.Time) (time.Duration, bool) {
	switch res.StatusCode {
	case 200, 203, 301, 308, 404, 410:
	default:
		return 0, false
	}
	h := res.Header
	if len(h.Values("Set-Cookie")) > 0 || h.Get("Content-Range") != "" {
		return 0, false
	}
	for _, v := range h.Values("Vary") {
		for _, part := range strings.Split(v, ",") {
			if p := strings.ToLower(strings.TrimSpace(part)); p != "" && p != "accept-encoding" {
				return 0, false
			}
		}
	}
	cc := cacheControl(h)
	for _, no := range []string{"no-store", "private", "no-cache"} {
		if _, ok := cc[no]; ok {
			return 0, false
		}
	}
	var ttl time.Duration
	explicit := false
	for _, k := range []string{"s-maxage", "max-age"} {
		if v, ok := cc[k]; ok {
			n, err := strconv.ParseInt(v, 10, 64)
			if err != nil || n < 0 {
				return 0, false
			}
			ttl, explicit = time.Duration(n)*time.Second, true
			break
		}
	}
	if !explicit {
		if exp := h.Get("Expires"); exp != "" {
			t, err := http.ParseTime(exp)
			if err != nil {
				return 0, false
			}
			base := now
			if d, err := http.ParseTime(h.Get("Date")); err == nil {
				base = d
			}
			ttl, explicit = t.Sub(base), true
		}
	}
	if !explicit {
		if res.StatusCode != 200 || defaultTTL <= 0 || !staticExt[strings.ToLower(path.Ext(urlPath))] {
			return 0, false
		}
		if !looksLikeItsName(urlPath, h.Get("Content-Type")) || (res.Request != nil && hasCookies(res.Request)) {
			return 0, false
		}
		ttl = time.Duration(defaultTTL) * time.Second
	}
	ttl -= time.Duration(originAge(h)) * time.Second
	if ttl <= 0 {
		return 0, false
	}
	return min(ttl, 365*24*time.Hour), true
}

func originAge(h http.Header) int64 {
	n, err := strconv.ParseInt(strings.TrimSpace(h.Get("Age")), 10, 64)
	if err != nil || n < 0 {
		return 0
	}
	return n
}

// teeBody copies a response body as it streams to the visitor. If the whole
// body arrives and fits, done is called with it.
type teeBody struct {
	rc       io.ReadCloser
	buf      bytes.Buffer
	max      int64
	over     bool
	finished bool
	done     func(body []byte)
}

func (t *teeBody) Read(p []byte) (int, error) {
	n, err := t.rc.Read(p)
	if n > 0 && !t.over {
		if int64(t.buf.Len()+n) > t.max {
			t.over = true
			t.buf = bytes.Buffer{}
		} else {
			t.buf.Write(p[:n])
		}
	}
	if err == io.EOF && !t.over && !t.finished {
		t.finished = true
		t.done(t.buf.Bytes())
	}
	return n, err
}

func (t *teeBody) Close() error { return t.rc.Close() }

// serveEntry writes a remembered response. label is HIT or STALE.
var acceptBytes = []string{"bytes"}

// plainGet is a request for the whole file, with nothing to compare first.
func plainGet(r *http.Request) bool {
	if r.Method != http.MethodGet {
		return false
	}
	for _, k := range []string{"Range", "If-None-Match", "If-Modified-Since", "If-Match", "If-Unmodified-Since", "If-Range"} {
		if len(r.Header[k]) > 0 {
			return false
		}
	}
	return true
}

func serveEntry(w http.ResponseWriter, r *http.Request, e *entry, label string, now time.Time) {
	h := w.Header()
	for k, v := range e.header {
		// Shared, not copied. Everything after this replaces values whole,
		// and the clipped capacity makes an append allocate its own.
		h[k] = v[:len(v):len(v)]
	}
	age := e.baseAge + int64(now.Sub(e.stored).Seconds())
	h.Set("Age", strconv.FormatInt(max(age, 0), 10))
	h.Set("X-Chud-Cache", label)
	if e.status != http.StatusOK {
		h.Set("Content-Length", strconv.Itoa(len(e.body)))
		w.WriteHeader(e.status)
		if r.Method != http.MethodHead {
			_, _ = w.Write(e.body)
		}
		return
	}
	if plainGet(r) && len(e.header["Content-Type"]) > 0 {
		// The common case: the whole file, in one write.
		if len(e.header["Content-Encoding"]) == 0 {
			h["Accept-Ranges"] = acceptBytes
		}
		h.Set("Content-Length", strconv.Itoa(len(e.body)))
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write(e.body)
		return
	}
	var mod time.Time
	if t, err := http.ParseTime(h.Get("Last-Modified")); err == nil {
		mod = t
	}
	if h.Get("Content-Encoding") != "" {
		// Byte ranges of a compressed body are not worth the trouble.
		r.Header.Del("Range")
		r.Header.Del("If-Range")
		h.Set("Content-Length", strconv.Itoa(len(e.body)))
	}
	http.ServeContent(w, r, "", mod, bytes.NewReader(e.body))
}
