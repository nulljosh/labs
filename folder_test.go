package main

import (
	"compress/gzip"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func put(t *testing.T, dir string, files map[string]string) {
	t.Helper()
	for name, body := range files {
		p := filepath.Join(dir, name)
		if err := os.MkdirAll(filepath.Dir(p), 0o755); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(p, []byte(body), 0o644); err != nil {
			t.Fatal(err)
		}
	}
}

func folderRig(t *testing.T, dir string) *rig {
	return newRig(t, "", func(_ *Config, s *Site) { s.Folder, s.KeepPages = dir, true })
}

func TestFolderServesASite(t *testing.T) {
	dir := t.TempDir()
	put(t, dir, map[string]string{
		"index.html": "home", "about.html": "about us", "blog/index.html": "posts", "style.css": strings.Repeat("a{color:red}", 200),
		"empty/readme.txt": "x", "404.html": "lost", ".env": "secret", ".git/config": "secret", ".well-known/security.txt": "hello",
	})
	r := folderRig(t, dir)
	for path, want := range map[string]struct {
		code int
		body string
	}{
		"/": {200, "home"}, "/about": {200, "about us"}, "/about.html": {200, "about us"}, "/blog/": {200, "posts"},
		"/.well-known/security.txt": {200, "hello"}, "/nope": {404, "lost"}, "/empty/": {404, "lost"},
		"/.env": {404, "lost"}, "/.git/config": {404, "lost"}, "/%2e%65nv": {404, "lost"}, "/blog/..%2f.env": {404, "lost"},
		"/..%2f..%2f..%2fetc%2fpasswd": {404, "lost"},
	} {
		if res, body := r.get(path); res.StatusCode != want.code || body != want.body {
			t.Errorf("%s: got %d %q, want %d %q", path, res.StatusCode, body, want.code, want.body)
		}
	}
	if res, _ := r.get("/blog"); res.StatusCode != 301 || !strings.HasSuffix(res.Header.Get("Location"), "blog/") {
		t.Errorf("/blog: %d to %q", res.StatusCode, res.Header.Get("Location"))
	}
	if res, _ := r.do("POST", "/", nil, "x"); res.StatusCode != 405 {
		t.Errorf("POST: %d", res.StatusCode)
	}
	if res, body := r.do("HEAD", "/about", nil, ""); res.StatusCode != 200 || body != "" {
		t.Errorf("HEAD: %d %q", res.StatusCode, body)
	}
}

func TestFolderCannotBeEscapedByALink(t *testing.T) {
	dir, outside := t.TempDir(), t.TempDir()
	put(t, outside, map[string]string{"secret.txt": "secret"})
	put(t, dir, map[string]string{"index.html": "home"})
	if err := os.Symlink(filepath.Join(outside, "secret.txt"), filepath.Join(dir, "way-out.txt")); err != nil {
		t.Skip(err)
	}
	if res, body := folderRig(t, dir).get("/way-out.txt"); res.StatusCode != 404 || strings.Contains(body, "secret") {
		t.Fatalf("a link led outside: %d %q", res.StatusCode, body)
	}
}

func TestFolderSqueezesAndCaches(t *testing.T) {
	dir, css := t.TempDir(), strings.Repeat("a{color:red}", 200)
	put(t, dir, map[string]string{"style.css": css})
	r := folderRig(t, dir)
	for _, label := range []string{"MISS", "HIT"} {
		res, body := r.do("GET", "/style.css", map[string]string{"Accept-Encoding": "gzip"}, "")
		if res.Header.Get("X-Chud-Cache") != label || res.Header.Get("Content-Encoding") != "gzip" || len(body) > len(css)/4 {
			t.Fatalf("%s: %v, %d bytes", label, res.Header, len(body))
		}
		z, err := gzip.NewReader(strings.NewReader(body))
		if err != nil {
			t.Fatal(err)
		}
		if b, err := io.ReadAll(z); err != nil || string(b) != css {
			t.Fatalf("%s: came out wrong: %v", label, err)
		}
	}
	if res, body := r.get("/style.css"); res.Header.Get("Content-Encoding") != "" || body != css {
		t.Fatal("a visitor who cannot read gzip was given gzip")
	}
	if res, body := r.do("GET", "/style.css", map[string]string{"Range": "bytes=0-2"}, ""); res.StatusCode != 206 || body != "a{c" {
		t.Fatalf("range: %d %q", res.StatusCode, body)
	}
}

// A deploy often swaps a link from the old folder to the new one.
func TestFolderNoticesASwap(t *testing.T) {
	top := t.TempDir()
	put(t, top, map[string]string{"v1/index.html": "one", "v2/index.html": "two"})
	now := filepath.Join(top, "now")
	if err := os.Symlink("v1", now); err != nil {
		t.Skip(err)
	}
	r := folderRig(t, now)
	if _, body := r.get("/"); body != "one" {
		t.Fatal(body)
	}
	if err := os.Symlink("v2", now+".new"); err != nil {
		t.Fatal(err)
	}
	if err := os.Rename(now+".new", now); err != nil {
		t.Fatal(err)
	}
	if _, body := r.get("/"); body != "two" {
		t.Fatalf("still serving %q", body)
	}
	// And if the folder goes away, the saved page stays up.
	if err := os.RemoveAll(filepath.Join(top, "v2")); err != nil {
		t.Fatal(err)
	}
	if res, body := r.get("/"); res.StatusCode != 200 || body != "two" {
		t.Fatalf("folder gone: %d %q", res.StatusCode, body)
	}
}

// The dashboard can change a site, but it must not be able to name a folder.
func TestDashboardCannotNameAFolder(t *testing.T) {
	dir := t.TempDir()
	put(t, dir, map[string]string{"index.html": "home"})
	r := folderRig(t, dir)
	send := func(host, body string) int {
		req, _ := http.NewRequest("PUT", r.admin.URL+"/api/sites/"+host, strings.NewReader(body))
		req.Header.Set("Content-Type", "application/json")
		res, err := http.DefaultClient.Do(req)
		if err != nil {
			t.Fatal(err)
		}
		res.Body.Close()
		return res.StatusCode
	}
	if code := send("new.example.com", `{"folder":"/etc","cache":true}`); code != 400 {
		t.Fatalf("a new site took a folder from the dashboard: %d", code)
	}
	if code := send("*", `{"folder":"/etc","origin":"http://127.0.0.1:1","cache":true,"rate_limit":9}`); code != 200 {
		t.Fatalf("editing a folder site: %d", code)
	}
	if s := r.app.snap.Load().cfg.site("*"); s.Folder != dir || s.Origin != "" || s.RateLimit != 9 {
		t.Fatalf("after the edit: %+v", s)
	}
}

func TestFolderSettingsAreChecked(t *testing.T) {
	for _, s := range []Site{{Host: "*", Folder: "relative"}, {Host: "*", Folder: "/a", Origin: "http://b"}, {Host: "*"}} {
		c := defaultConfig()
		c.Sites = []*Site{&s}
		if c.normalize() == nil {
			t.Errorf("accepted %+v", s)
		}
	}
}
