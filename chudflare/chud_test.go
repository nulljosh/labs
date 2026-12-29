package main

import (
	"crypto/sha256"
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"net/netip"
	"net/url"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
	"sync/atomic"
	"testing"
	"time"
)

// clock is a time source a test can push forward.
type clock struct{ offset atomic.Int64 }

func (c *clock) now() time.Time          { return time.Now().Add(time.Duration(c.offset.Load())) }
func (c *clock) advance(d time.Duration) { c.offset.Add(int64(d)) }

type rig struct {
	app   *App
	front *httptest.Server
	admin *httptest.Server
	clock *clock
	t     *testing.T
}

func newRig(t *testing.T, origin string, change func(*Config, *Site)) *rig {
	t.Helper()
	c := defaultConfig()
	s := &Site{Host: "*", Origin: origin, Cache: true}
	c.Sites = []*Site{s}
	c.ChallengeBits = 8
	if change != nil {
		change(c, s)
	}
	app, err := newApp(c, "")
	if err != nil {
		t.Fatal(err)
	}
	ck := &clock{}
	app.now, app.cache.now = ck.now, ck.now
	front := httptest.NewServer(app)
	admin := httptest.NewServer(app.admin())
	t.Cleanup(func() { front.Close(); admin.Close(); app.transport.CloseIdleConnections() })
	return &rig{app: app, front: front, admin: admin, clock: ck, t: t}
}

func (r *rig) do(method, path string, header map[string]string, body string) (*http.Response, string) {
	r.t.Helper()
	req, err := http.NewRequest(method, r.front.URL+path, strings.NewReader(body))
	if err != nil {
		r.t.Fatal(err)
	}
	for k, v := range header {
		if k == "Host" {
			req.Host = v
			continue
		}
		req.Header.Set(k, v)
	}
	client := &http.Client{
		Transport:     &http.Transport{DisableCompression: true},
		CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse },
	}
	res, err := client.Do(req)
	if err != nil {
		r.t.Fatal(err)
	}
	defer res.Body.Close()
	b, _ := io.ReadAll(res.Body)
	return res, string(b)
}

func (r *rig) get(path string) (*http.Response, string) {
	r.t.Helper()
	return r.do("GET", path, nil, "")
}

func origin(t *testing.T, h http.HandlerFunc) (*httptest.Server, *atomic.Int64) {
	t.Helper()
	var n atomic.Int64
	s := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodHead {
			n.Add(1)
		}
		h(w, r)
	}))
	t.Cleanup(s.Close)
	return s, &n
}

func want(t *testing.T, res *http.Response, status int, cache string) {
	t.Helper()
	if res.StatusCode != status {
		t.Fatalf("status = %d, want %d", res.StatusCode, status)
	}
	if got := res.Header.Get("X-Chud-Cache"); got != cache {
		t.Fatalf("X-Chud-Cache = %q, want %q", got, cache)
	}
}

func TestProxiesAndCaches(t *testing.T) {
	o, hits := origin(t, func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "max-age=60")
		io.WriteString(w, "hello "+r.URL.RequestURI())
	})
	r := newRig(t, o.URL, nil)
	res, body := r.get("/a?x=1")
	want(t, res, 200, "MISS")
	if body != "hello /a?x=1" {
		t.Fatalf("body = %q", body)
	}
	res, body = r.get("/a?x=1")
	want(t, res, 200, "HIT")
	if body != "hello /a?x=1" || hits.Load() != 1 {
		t.Fatalf("body = %q, origin hits = %d", body, hits.Load())
	}
	// A different query is a different page.
	res, _ = r.get("/a?x=2")
	want(t, res, 200, "MISS")
	// A HEAD is answered from the saved copy.
	res, body = r.do("HEAD", "/a?x=1", nil, "")
	want(t, res, 200, "HIT")
	if body != "" {
		t.Fatalf("HEAD returned a body")
	}
}

func TestDoesNotCachePrivateThings(t *testing.T) {
	o, hits := origin(t, func(w http.ResponseWriter, r *http.Request) {
		switch r.URL.Path {
		case "/cookie":
			w.Header().Set("Cache-Control", "max-age=60")
			http.SetCookie(w, &http.Cookie{Name: "session", Value: "secret"})
		case "/private":
			w.Header().Set("Cache-Control", "private, max-age=60")
		case "/nostore":
			w.Header().Set("Cache-Control", "no-store")
		case "/vary":
			w.Header().Set("Cache-Control", "max-age=60")
			w.Header().Set("Vary", "Cookie")
		case "/auth":
			w.Header().Set("Cache-Control", "public, max-age=60")
		}
		io.WriteString(w, "x")
	})
	r := newRig(t, o.URL, func(_ *Config, s *Site) { s.DefaultTTL = 3600 })
	for _, p := range []string{"/cookie", "/private", "/nostore", "/vary", "/page-with-no-headers"} {
		before := hits.Load()
		r.get(p)
		res, _ := r.get(p)
		if res.Header.Get("X-Chud-Cache") == "HIT" || hits.Load() != before+2 {
			t.Fatalf("%s was served from the cache", p)
		}
	}
	before := hits.Load()
	for range 2 {
		r.do("GET", "/auth", map[string]string{"Authorization": "Bearer abc"}, "")
	}
	if hits.Load() != before+2 {
		t.Fatal("a signed-in request was cached")
	}
	for range 2 {
		r.do("POST", "/auth", nil, "data")
	}
	if hits.Load() != before+4 {
		t.Fatal("a POST was cached")
	}
}

func TestDefaultTTLCoversStaticFiles(t *testing.T) {
	o, hits := origin(t, func(w http.ResponseWriter, _ *http.Request) {
		w.Header().Set("Content-Type", "text/css")
		io.WriteString(w, "body{}")
	})
	r := newRig(t, o.URL, func(_ *Config, s *Site) { s.DefaultTTL = 60 })
	r.get("/site.css")
	res, _ := r.get("/site.css")
	want(t, res, 200, "HIT")
	if hits.Load() != 1 {
		t.Fatalf("origin hits = %d", hits.Load())
	}
}

func TestKeepsEncodingsApart(t *testing.T) {
	o, _ := origin(t, func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "max-age=60")
		w.Header().Set("Vary", "Accept-Encoding")
		if strings.Contains(r.Header.Get("Accept-Encoding"), "br") {
			w.Header().Set("Content-Encoding", "br")
			io.WriteString(w, "SQUASHED")
			return
		}
		io.WriteString(w, "plain")
	})
	r := newRig(t, o.URL, nil)
	br := map[string]string{"Accept-Encoding": "br"}
	r.do("GET", "/", br, "")
	res, body := r.do("GET", "/", br, "")
	want(t, res, 200, "HIT")
	if body != "SQUASHED" {
		t.Fatalf("body = %q", body)
	}
	res, body = r.get("/")
	want(t, res, 200, "MISS")
	if body != "plain" {
		t.Fatalf("a visitor who cannot read br got %q", body)
	}
}

func TestServesTheSavedCopyWhenTheOriginDies(t *testing.T) {
	o, _ := origin(t, func(w http.ResponseWriter, _ *http.Request) {
		w.Header().Set("Cache-Control", "max-age=5")
		io.WriteString(w, "from before")
	})
	r := newRig(t, o.URL, nil)
	r.get("/")
	o.Close()
	r.app.transport.CloseIdleConnections()
	r.clock.advance(time.Minute)
	res, body := r.get("/")
	want(t, res, 200, "STALE")
	if body != "from before" {
		t.Fatalf("body = %q", body)
	}
	if !r.app.health.down("*") {
		t.Fatal("the origin was not marked as down")
	}
	// With the origin known to be down the copy comes straight back.
	res, _ = r.get("/")
	want(t, res, 200, "STALE")
	// A page we never saved is honestly over.
	res, body = r.do("GET", "/other", map[string]string{"Accept": "text/html"}, "")
	if res.StatusCode != 502 || !strings.Contains(body, "It&#39;s so over.") {
		t.Fatalf("status = %d body = %.300q", res.StatusCode, body)
	}
}

func TestServesTheSavedCopyOnOriginErrors(t *testing.T) {
	var broken atomic.Bool
	o, _ := origin(t, func(w http.ResponseWriter, _ *http.Request) {
		if broken.Load() {
			w.WriteHeader(503)
			return
		}
		w.Header().Set("Cache-Control", "max-age=5")
		io.WriteString(w, "good")
	})
	r := newRig(t, o.URL, nil)
	r.get("/")
	broken.Store(true)
	r.clock.advance(time.Minute)
	res, body := r.get("/")
	want(t, res, 200, "STALE")
	if body != "good" {
		t.Fatalf("body = %q", body)
	}
}

func TestRateLimit(t *testing.T) {
	o, _ := origin(t, func(w http.ResponseWriter, _ *http.Request) {})
	r := newRig(t, o.URL, func(_ *Config, s *Site) { s.RateLimit = 10; s.Cache = false })
	for i := range 5 {
		if res, _ := r.get("/"); res.StatusCode != 200 {
			t.Fatalf("request %d: %d", i, res.StatusCode)
		}
	}
	res, _ := r.get("/")
	if res.StatusCode != 429 || res.Header.Get("Retry-After") == "" {
		t.Fatalf("status = %d", res.StatusCode)
	}
	r.clock.advance(time.Minute)
	if res, _ := r.get("/"); res.StatusCode != 200 {
		t.Fatalf("still limited after a minute: %d", res.StatusCode)
	}
}

func TestRules(t *testing.T) {
	o, _ := origin(t, func(w http.ResponseWriter, _ *http.Request) { io.WriteString(w, "ok") })
	r := newRig(t, o.URL, func(_ *Config, s *Site) {
		s.UnderAttack = true
		s.Rules = []Rule{
			{Path: "/health", Action: "allow"},
			{UA: "badbot", Action: "block"},
			{Path: "/wp-login.php*", Action: "block"},
		}
	})
	if res, _ := r.get("/health"); res.StatusCode != 200 {
		t.Fatalf("allow did not skip the check: %d", res.StatusCode)
	}
	if res, _ := r.do("GET", "/x", map[string]string{"User-Agent": "BadBot/1.0"}, ""); res.StatusCode != 403 {
		t.Fatalf("user agent rule: %d", res.StatusCode)
	}
	if res, body := r.get("/wp-login.php"); res.StatusCode != 403 || !strings.Contains(body, "blocked by a rule") {
		t.Fatalf("path rule: %d %q", res.StatusCode, body)
	}
}

func TestIPRules(t *testing.T) {
	cr, err := compileRule(Rule{IP: "203.0.113.0/24", Action: "block"})
	if err != nil {
		t.Fatal(err)
	}
	req := httptest.NewRequest("GET", "/", nil)
	if a, _ := matchRules([]cRule{cr}, req, netip.MustParseAddr("203.0.113.9")); a != "block" {
		t.Fatal("inside the range was not blocked")
	}
	if a, _ := matchRules([]cRule{cr}, req, netip.MustParseAddr("198.51.100.9")); a != "" {
		t.Fatal("outside the range was blocked")
	}
}

func TestClientIPOnlyTrustsForwardedWhenTold(t *testing.T) {
	req := httptest.NewRequest("GET", "/", nil)
	req.RemoteAddr = "10.0.0.1:5"
	req.Header.Set("X-Forwarded-For", "1.2.3.4, 5.6.7.8")
	if got := clientIP(req, false).String(); got != "10.0.0.1" {
		t.Fatalf("untrusted: %s", got)
	}
	if got := clientIP(req, true).String(); got != "5.6.7.8" {
		t.Fatalf("trusted: %s", got)
	}
}

var tokenRe = regexp.MustCompile(`token="([^"]+)",bits=\s*(\d+)`)

func solve(token string, need int) string {
	for n := 0; ; n++ {
		sum := sha256.Sum256([]byte(token + ":" + strconv.Itoa(n)))
		if leadingZeroBits(sum[:]) >= need {
			return strconv.Itoa(n)
		}
	}
}

func TestTheCheck(t *testing.T) {
	o, hits := origin(t, func(w http.ResponseWriter, _ *http.Request) { io.WriteString(w, "inside") })
	r := newRig(t, o.URL, func(_ *Config, s *Site) { s.UnderAttack = true; s.Cache = false })
	html := map[string]string{"Accept": "text/html"}
	res, body := r.do("GET", "/room?door=2", html, "")
	if res.StatusCode != 403 || hits.Load() != 0 {
		t.Fatalf("status = %d, origin hits = %d", res.StatusCode, hits.Load())
	}
	m := tokenRe.FindStringSubmatch(body)
	if m == nil {
		t.Fatalf("no token in the page")
	}
	form := url.Values{"t": {m[1]}, "n": {solve(m[1], 8)}, "r": {"/room?door=2"}}
	post := map[string]string{"Content-Type": "application/x-www-form-urlencoded", "Accept": "text/html"}
	res, _ = r.do("POST", verifyPath, post, form.Encode())
	if res.StatusCode != 303 || res.Header.Get("Location") != "/room?door=2" {
		t.Fatalf("status = %d location = %q", res.StatusCode, res.Header.Get("Location"))
	}
	cookie := res.Cookies()[0]
	res, body = r.do("GET", "/room", map[string]string{"Cookie": cookie.Name + "=" + cookie.Value}, "")
	if res.StatusCode != 200 || body != "inside" {
		t.Fatalf("with a pass: %d %q", res.StatusCode, body)
	}
	res, _ = r.do("GET", "/room", map[string]string{"Cookie": passCookie + "=9999999999.forged"}, "")
	if res.StatusCode != 403 {
		t.Fatalf("a forged pass got in: %d", res.StatusCode)
	}
	// A wrong answer gets a fresh sum, and nowhere off this site.
	form.Set("n", "-1")
	form.Set("r", "https://evil.example")
	res, _ = r.do("POST", verifyPath, post, form.Encode())
	if res.StatusCode != 403 {
		t.Fatalf("wrong answer: %d", res.StatusCode)
	}
}

func TestSafeReturn(t *testing.T) {
	for in, out := range map[string]string{
		"/a?b=1": "/a?b=1", "//evil.example": "/", "https://evil.example": "/", "/\\evil.example": "/", "": "/",
	} {
		if got := safeReturn(in); got != out {
			t.Errorf("safeReturn(%q) = %q, want %q", in, got, out)
		}
	}
}

// The browser does the sum with its own SHA-256, so check it against ours.
func TestBrowserSolverMatchesGo(t *testing.T) {
	node, err := exec.LookPath("node")
	if err != nil {
		t.Skip("node is not installed")
	}
	page, err := os.ReadFile("web/challenge.html")
	if err != nil {
		t.Fatal(err)
	}
	_, rest, ok1 := strings.Cut(string(page), "/*solver*/")
	solver, _, ok2 := strings.Cut(rest, "/*end*/")
	if !ok1 || !ok2 {
		t.Fatal("solver markers are missing")
	}
	var inputs []string
	for _, n := range []int{0, 1, 3, 54, 55, 56, 63, 64, 100, 119, 120, 180} {
		inputs = append(inputs, strings.Repeat("a", n))
	}
	for i := range 3000 {
		inputs = append(inputs, "0123456789abcdef.1798500000.sig_-sig:"+strconv.Itoa(i))
	}
	in, _ := json.Marshal(inputs)
	script := filepath.Join(t.TempDir(), "s.js")
	code := solver + "\nprocess.stdout.write(JSON.stringify(" + string(in) + ".map(zeros)))\n"
	if err := os.WriteFile(script, []byte(code), 0o600); err != nil {
		t.Fatal(err)
	}
	out, err := exec.Command(node, script).Output()
	if err != nil {
		t.Fatal(err)
	}
	var got []int
	if err := json.Unmarshal(out, &got); err != nil {
		t.Fatal(err)
	}
	for i, s := range inputs {
		sum := sha256.Sum256([]byte(s))
		if got[i] != leadingZeroBits(sum[:]) {
			t.Fatalf("input %d (len %d): browser says %d, Go says %d", i, len(s), got[i], leadingZeroBits(sum[:]))
		}
	}
}

func TestHostLookup(t *testing.T) {
	c := defaultConfig()
	c.Sites = []*Site{
		{Host: "A.example.com", Origin: "http://127.0.0.1:1"},
		{Host: "*.example.com", Origin: "http://127.0.0.1:2"},
		{Host: "*", Origin: "http://127.0.0.1:3"},
	}
	app, err := newApp(c, "")
	if err != nil {
		t.Fatal(err)
	}
	for host, port := range map[string]string{
		"a.example.com": "1", "b.example.com": "2", "c.b.example.com": "2", "example.com": "3", "other.net": "3",
	} {
		if got := app.snap.Load().lookup(normHost(host + ":8080")).origin.Port(); got != port {
			t.Errorf("%s went to %s, want %s", host, got, port)
		}
	}
}

func TestUnknownHostIsNotProxied(t *testing.T) {
	o, hits := origin(t, func(w http.ResponseWriter, _ *http.Request) {})
	r := newRig(t, o.URL, func(_ *Config, s *Site) { s.Host = "mine.example" })
	res, _ := r.do("GET", "/", map[string]string{"Host": "someone-else.example"}, "")
	if res.StatusCode != 404 || hits.Load() != 0 {
		t.Fatalf("status = %d hits = %d", res.StatusCode, hits.Load())
	}
}

func TestBadConfigs(t *testing.T) {
	for name, s := range map[string]*Site{
		"no origin":    {Host: "a.example"},
		"ftp origin":   {Host: "a.example", Origin: "ftp://x"},
		"bad host":     {Host: "a b", Origin: "http://x"},
		"half a cert":  {Host: "a.example", Origin: "http://x", Cert: "c.pem"},
		"empty rule":   {Host: "a.example", Origin: "http://x", Rules: []Rule{{Action: "block"}}},
		"wrong action": {Host: "a.example", Origin: "http://x", Rules: []Rule{{Path: "/", Action: "explode"}}},
		"bad ip":       {Host: "a.example", Origin: "http://x", Rules: []Rule{{IP: "nope", Action: "block"}}},
	} {
		c := defaultConfig()
		c.Sites = []*Site{s}
		if err := c.normalize(); err == nil {
			t.Errorf("%s was accepted", name)
		}
	}
}

func (r *rig) api(method, path, contentType, body string, header map[string]string) (int, string) {
	r.t.Helper()
	req, _ := http.NewRequest(method, r.admin.URL+path, strings.NewReader(body))
	if contentType != "" {
		req.Header.Set("Content-Type", contentType)
	}
	for k, v := range header {
		if k == "Host" {
			req.Host = v
			continue
		}
		req.Header.Set(k, v)
	}
	res, err := http.DefaultClient.Do(req)
	if err != nil {
		r.t.Fatal(err)
	}
	defer res.Body.Close()
	b, _ := io.ReadAll(res.Body)
	return res.StatusCode, string(b)
}

func TestDashboardGuards(t *testing.T) {
	o, _ := origin(t, func(w http.ResponseWriter, _ *http.Request) {})
	r := newRig(t, o.URL, nil)
	if code, _ := r.api("GET", "/api/overview", "", "", map[string]string{"Host": "attacker.example"}); code != 403 {
		t.Fatalf("a rebound name got in: %d", code)
	}
	if code, _ := r.api("POST", "/api/purge", "text/plain", `{}`, nil); code != 415 {
		t.Fatalf("a plain form post was taken: %d", code)
	}
	if code, body := r.api("GET", "/", "", "", nil); code != 200 || !strings.Contains(body, "<title>chudflare</title>") {
		t.Fatalf("dashboard page: %d", code)
	}
	locked := newRig(t, o.URL, func(c *Config, _ *Site) { c.AdminToken = "hunter2" })
	if code, _ := locked.api("GET", "/api/overview", "", "", nil); code != 401 {
		t.Fatalf("no token: %d", code)
	}
	if code, _ := locked.api("GET", "/api/overview", "", "", map[string]string{"Authorization": "Bearer hunter2"}); code != 200 {
		t.Fatalf("right token: %d", code)
	}
	if openAdminAllowed("0.0.0.0:9090", "") == nil || openAdminAllowed(":9090", "") == nil {
		t.Fatal("an open dashboard with no token was allowed")
	}
}

func TestDashboardChangesSites(t *testing.T) {
	o, _ := origin(t, func(w http.ResponseWriter, _ *http.Request) {
		w.Header().Set("Cache-Control", "max-age=600")
		io.WriteString(w, "one")
	})
	r := newRig(t, o.URL, nil)
	r.app.path = filepath.Join(t.TempDir(), "chud.json")
	r.get("/")
	// Turning on the check keeps the saved copies.
	body := `{"host":"*","origin":"` + o.URL + `","cache":true,"under_attack":true}`
	if code, out := r.api("PUT", "/api/sites/*", "application/json", body, nil); code != 200 {
		t.Fatalf("put: %d %s", code, out)
	}
	if n, _, _ := r.app.cache.usage(); n != 1 {
		t.Fatalf("saved copies = %d, want 1", n)
	}
	if res, _ := r.get("/"); res.StatusCode != 403 {
		t.Fatalf("check is not on: %d", res.StatusCode)
	}
	saved, err := loadConfig(r.app.path)
	if err != nil || !saved.Sites[0].UnderAttack {
		t.Fatalf("not saved: %v", err)
	}
	if code, _ := r.api("PUT", "/api/sites/b.example", "application/json", `{"origin":"nonsense"}`, nil); code != 400 {
		t.Fatalf("a bad origin was accepted: %d", code)
	}
	if code, _ := r.api("PUT", "/api/sites/b.example", "application/json", `{"origin":"http://127.0.0.1:1","cert":"/etc/passwd","key":"/etc/passwd"}`, nil); code != 200 {
		t.Fatalf("add: %d", code)
	}
	if s := r.app.snap.Load().cfg.site("b.example"); s == nil || s.Cert != "" {
		t.Fatal("the API let a new site name files on this machine")
	}
	code, out := r.api("GET", "/api/overview", "", "", nil)
	var ov overview
	if code != 200 || json.Unmarshal([]byte(out), &ov) != nil || len(ov.Sites) != 2 || len(ov.Events) == 0 {
		t.Fatalf("overview: %d %.200s", code, out)
	}
	if code, _ := r.api("DELETE", "/api/sites/b.example", "application/json", `{}`, nil); code != 200 {
		t.Fatalf("delete: %d", code)
	}
	if code, _ := r.api("DELETE", "/api/sites/b.example", "application/json", `{}`, nil); code != 404 {
		t.Fatalf("delete twice: %d", code)
	}
}

func TestCacheStaysUnderItsSize(t *testing.T) {
	c := newCache(4096)
	for i := range 100 {
		c.Put(&entry{key: strconv.Itoa(i), body: make([]byte, 500), header: http.Header{}, expires: time.Now().Add(time.Hour)})
	}
	n, used, capBytes := c.usage()
	if used > capBytes || n == 0 || n > 8 {
		t.Fatalf("entries=%d used=%d cap=%d", n, used, capBytes)
	}
	if e, _ := c.Get("99"); e == nil {
		t.Fatal("the newest entry was thrown out")
	}
}
