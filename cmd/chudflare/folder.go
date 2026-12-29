package main

import (
	"bytes"
	"compress/gzip"
	"errors"
	"fmt"
	"io"
	"io/fs"
	"net/http"
	"os"
	"path"
	"strconv"
	"strings"
	"sync"
)

// folder answers for a site straight from a directory, so a static site needs
// no other server behind it. It plugs in where the connection to an origin
// would go, which means caching, rules and limits all work the same.
type folder struct {
	dir string

	mu   sync.Mutex
	info fs.FileInfo
	fsys fs.FS
}

// open returns the directory as it is now. A deploy that swaps the whole
// directory, or a link to it, is noticed on the next request.
func (f *folder) open() (fs.FS, error) {
	info, err := os.Stat(f.dir)
	if err != nil {
		return nil, err
	}
	if !info.IsDir() {
		return nil, fmt.Errorf("%s is not a folder", f.dir)
	}
	f.mu.Lock()
	defer f.mu.Unlock()
	if f.fsys == nil || !os.SameFile(info, f.info) {
		// Root refuses to follow a link that leads out of the folder.
		root, err := os.OpenRoot(f.dir)
		if err != nil {
			return nil, err
		}
		f.info, f.fsys = info, visible{root.FS()}
	}
	return f.fsys, nil
}

// visible hides dot files: .git, .env and friends are never served.
type visible struct{ fs.FS }

func (v visible) Open(name string) (fs.File, error) {
	for _, part := range strings.Split(name, "/") {
		if strings.HasPrefix(part, ".") && part != "." && part != ".well-known" {
			return nil, &fs.PathError{Op: "open", Path: name, Err: fs.ErrNotExist}
		}
	}
	return v.FS.Open(name)
}

// find turns a web path into the path to serve: /about finds about.html, and
// a directory counts only when it has an index.html, so nothing is listed.
func find(fsys fs.FS, web string) (string, bool) {
	clean := path.Clean("/" + web)
	name := strings.TrimPrefix(clean, "/")
	if name == "" {
		name = "."
	}
	if !fs.ValidPath(name) {
		return "", false
	}
	isFile := func(n string) bool {
		i, err := fs.Stat(fsys, n)
		return err == nil && i.Mode().IsRegular()
	}
	info, err := fs.Stat(fsys, name)
	switch {
	case err == nil && info.Mode().IsRegular():
		return clean, true
	case err == nil && info.IsDir() && isFile(path.Join(name, "index.html")):
		if clean != "/" && strings.HasSuffix(web, "/") {
			clean += "/"
		}
		return clean, true
	case name != "." && isFile(name+".html"):
		return clean + ".html", true
	}
	return "", false
}

func plainAnswer(r *http.Request, code int, kind string, body []byte) *http.Response {
	h := http.Header{"Content-Type": {kind}, "Cache-Control": {"no-store"}, "Content-Length": {strconv.Itoa(len(body))}}
	res := &http.Response{
		StatusCode: code, Status: strconv.Itoa(code) + " " + http.StatusText(code), Proto: "HTTP/1.1", ProtoMajor: 1, ProtoMinor: 1,
		Header: h, Request: r, ContentLength: int64(len(body)), Body: io.NopCloser(bytes.NewReader(body)),
	}
	if r.Method == http.MethodHead {
		res.Body = http.NoBody
	}
	return res
}

func (f *folder) RoundTrip(r *http.Request) (*http.Response, error) {
	if r.Body != nil {
		defer r.Body.Close()
	}
	if r.Method != http.MethodGet && r.Method != http.MethodHead {
		res := plainAnswer(r, http.StatusMethodNotAllowed, "text/plain; charset=utf-8", []byte("This is a folder. It only answers GET.\n"))
		res.Header.Set("Allow", "GET, HEAD")
		return res, nil
	}
	fsys, err := f.open()
	if err != nil {
		return nil, err
	}
	name, ok := find(fsys, r.URL.Path)
	if !ok {
		if b, err := fs.ReadFile(fsys, "404.html"); err == nil {
			return plainAnswer(r, http.StatusNotFound, "text/html; charset=utf-8", b), nil
		}
		return plainAnswer(r, http.StatusNotFound, "text/plain; charset=utf-8", []byte("Nothing here.\n")), nil
	}
	out := r.Clone(r.Context())
	out.Body = nil
	out.URL.Path, out.URL.RawPath = name, ""
	res, err := http.NewFileTransportFS(fsys).RoundTrip(out)
	if err != nil {
		return nil, err
	}
	res.Request = r
	if res.StatusCode != http.StatusOK {
		return res, nil
	}
	if strings.HasPrefix(res.Header.Get("Content-Type"), "text/html") {
		res.Header.Set("Cache-Control", "public, max-age=0, must-revalidate")
	} else {
		res.Header.Set("Cache-Control", "public, max-age=300")
	}
	return squeeze(r, res)
}

var squeezable = []string{"text/", "application/javascript", "application/json", "application/xml", "application/wasm", "image/svg+xml", "application/manifest+json"}

// squeeze gzips text on the way out when the visitor can read it.
func squeeze(r *http.Request, res *http.Response) (*http.Response, error) {
	kind, fits := res.Header.Get("Content-Type"), false
	for _, p := range squeezable {
		fits = fits || strings.HasPrefix(kind, p)
	}
	if !fits {
		return res, nil
	}
	res.Header.Add("Vary", "Accept-Encoding")
	size, _ := strconv.ParseInt(res.Header.Get("Content-Length"), 10, 64)
	if !strings.Contains(acceptClass(r), "gzip") || r.Method != http.MethodGet || size < 512 || size > 8<<20 {
		return res, nil
	}
	defer res.Body.Close()
	var b bytes.Buffer
	z := gzip.NewWriter(&b)
	_, err := io.Copy(z, res.Body)
	if err = errors.Join(err, z.Close()); err != nil {
		return nil, err
	}
	res.Header.Set("Content-Encoding", "gzip")
	res.Header.Del("Accept-Ranges")
	res.Header.Set("Content-Length", strconv.Itoa(b.Len()))
	res.ContentLength = int64(b.Len())
	res.Body = io.NopCloser(&b)
	return res, nil
}
