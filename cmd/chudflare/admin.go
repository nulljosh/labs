package main

import (
	"context"
	"crypto/subtle"
	"encoding/json"
	"errors"
	"mime"
	"net"
	"net/http"
	"net/netip"
	"sort"
	"strings"
)

type siteStatus struct {
	Site
	State     string   `json:"state"`
	LatencyMS int64    `json:"latency_ms"`
	Since     int64    `json:"since"`
	HTTPS     string   `json:"https,omitempty"`
	Err       string   `json:"error,omitempty"`
	Stats     siteView `json:"stats"`
}

type overview struct {
	Version string       `json:"version"`
	Uptime  int64        `json:"uptime"`
	Now     int64        `json:"now"`
	Listen  string       `json:"listen"`
	TLS     string       `json:"tls_listen,omitempty"`
	Saved   bool         `json:"saved"`
	Cache   cacheUsage   `json:"cache"`
	Sites   []siteStatus `json:"sites"`
	Events  []Event      `json:"events"`
}

type cacheUsage struct {
	Entries int   `json:"entries"`
	Used    int64 `json:"used"`
	Cap     int64 `json:"cap"`
}

func (a *App) overview() overview {
	sn := a.snap.Load()
	now := a.now()
	o := overview{
		Version: version, Now: now.Unix(), Uptime: int64(now.Sub(a.stats.start).Seconds()),
		Listen: sn.cfg.Listen, TLS: sn.cfg.TLSListen, Saved: a.path != "",
		Sites: []siteStatus{}, Events: a.stats.recent(60),
	}
	o.Cache.Entries, o.Cache.Used, o.Cache.Cap = a.cache.usage()
	for _, s := range sn.cfg.Sites {
		h := a.health.get(s.Host)
		st := siteStatus{Site: *s, State: h.mood(now), LatencyMS: h.LatencyMS, Err: h.Err, Stats: a.stats.view(s.Host, now)}
		if sn.wantsCert(s.Host) {
			st.HTTPS = a.certs.say(s.Host)
		}
		if !h.Since.IsZero() {
			st.Since = h.Since.Unix()
		}
		if st.Rules == nil {
			st.Rules = []Rule{}
		}
		o.Sites = append(o.Sites, st)
	}
	sort.Slice(o.Sites, func(i, j int) bool { return o.Sites[i].Host < o.Sites[j].Host })
	return o
}

func reply(w http.ResponseWriter, code int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(code)
	_ = json.NewEncoder(w).Encode(v)
}

func replyErr(w http.ResponseWriter, code int, err error) {
	reply(w, code, map[string]string{"error": err.Error()})
}

func readJSON(w http.ResponseWriter, r *http.Request, v any) error {
	dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, 1<<20))
	dec.DisallowUnknownFields()
	return dec.Decode(v)
}

var errNoSite = errors.New("no such site")

// admin serves the dashboard and its API. It has its own port.
func (a *App) admin() http.Handler {
	mux := http.NewServeMux()
	dash := []byte(webPage("dash.html", allWeights...))
	mux.HandleFunc("GET /{$}", func(w http.ResponseWriter, _ *http.Request) {
		h := w.Header()
		h.Set("Content-Type", "text/html; charset=utf-8")
		h.Set("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; img-src data:; font-src data:; frame-ancestors 'none'; base-uri 'none'")
		h.Set("X-Content-Type-Options", "nosniff")
		h.Set("Referrer-Policy", "no-referrer")
		_, _ = w.Write(dash)
	})
	mux.HandleFunc("GET /api/overview", func(w http.ResponseWriter, _ *http.Request) {
		reply(w, 200, a.overview())
	})
	mux.HandleFunc("PUT /api/sites/{host}", func(w http.ResponseWriter, r *http.Request) {
		var in Site
		if err := readJSON(w, r, &in); err != nil {
			replyErr(w, 400, err)
			return
		}
		in.Host = normHost(r.PathValue("host"))
		// Saved copies are what keep a dead site up, so only drop them when
		// they can no longer be right.
		moved, turnedOff := false, false
		err := a.mutate(func(c *Config) error {
			if old := c.site(in.Host); old != nil {
				moved = strings.TrimRight(strings.TrimSpace(in.Origin), "/") != old.Origin
				turnedOff = old.Cache && !in.Cache
				// Certificate paths and the Host override are set in the
				// file, so a change from the dashboard keeps them.
				in.Cert, in.Key, in.OriginHost = old.Cert, old.Key, old.OriginHost
				if in.Folder = old.Folder; in.Folder != "" {
					in.Origin, moved = "", false
				}
				*old = in
				return nil
			}
			// A new site from the API cannot name files on this machine.
			in.Cert, in.Key, in.Folder = "", "", ""
			c.Sites = append(c.Sites, &in)
			return nil
		})
		if err != nil {
			replyErr(w, 400, err)
			return
		}
		if moved || turnedOff {
			a.cache.Purge(in.Host)
		}
		if moved {
			a.health.forget(in.Host)
		}
		// The request's context ends with this reply, so the check gets its own.
		go a.checkOrigins(context.Background())
		reply(w, 200, map[string]string{"host": in.Host})
	})
	mux.HandleFunc("DELETE /api/sites/{host}", func(w http.ResponseWriter, r *http.Request) {
		host := normHost(r.PathValue("host"))
		err := a.mutate(func(c *Config) error {
			for i, s := range c.Sites {
				if s.Host == host {
					c.Sites = append(c.Sites[:i], c.Sites[i+1:]...)
					return nil
				}
			}
			return errNoSite
		})
		if errors.Is(err, errNoSite) {
			replyErr(w, 404, err)
			return
		}
		if err != nil {
			replyErr(w, 400, err)
			return
		}
		a.cache.Purge(host)
		a.health.forget(host)
		a.stats.forget(host)
		reply(w, 200, map[string]string{"host": host})
	})
	mux.HandleFunc("POST /api/purge", func(w http.ResponseWriter, r *http.Request) {
		var in struct {
			Host string `json:"host"`
		}
		if err := readJSON(w, r, &in); err != nil {
			replyErr(w, 400, err)
			return
		}
		host := ""
		if in.Host != "" {
			host = normHost(in.Host)
		}
		reply(w, 200, map[string]int{"purged": a.cache.Purge(host)})
	})
	return a.guardAdmin(mux)
}

// guardAdmin decides who may touch the dashboard.
//
// With no token the dashboard only answers to a loopback name, which stops a
// web page you visit from reaching it by pointing its own domain at
// 127.0.0.1. Changes must be sent as JSON, which a plain cross-site form
// cannot do.
func (a *App) guardAdmin(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		cfg := a.snap.Load().cfg
		w.Header().Set("Cache-Control", "no-store")
		if cfg.AdminToken == "" {
			if !loopbackName(r.Host) {
				replyErr(w, 403, errors.New("the dashboard has no admin_token, so it only answers on localhost"))
				return
			}
		} else if strings.HasPrefix(r.URL.Path, "/api/") {
			got := strings.TrimPrefix(r.Header.Get("Authorization"), "Bearer ")
			if subtle.ConstantTimeCompare([]byte(got), []byte(cfg.AdminToken)) != 1 {
				replyErr(w, 401, errors.New("wrong or missing token"))
				return
			}
		}
		if r.Method != http.MethodGet && r.Method != http.MethodHead {
			ct, _, _ := mime.ParseMediaType(r.Header.Get("Content-Type"))
			if ct != "application/json" {
				replyErr(w, 415, errors.New("send application/json"))
				return
			}
		}
		next.ServeHTTP(w, r)
	})
}

func loopbackName(hostport string) bool {
	h := normHost(hostport)
	if h == "localhost" {
		return true
	}
	ip, err := netip.ParseAddr(h)
	return err == nil && ip.IsLoopback()
}

// openAdminAllowed refuses to open an unprotected dashboard to the network.
func openAdminAllowed(addr, token string) error {
	if token != "" {
		return nil
	}
	host, _, err := net.SplitHostPort(addr)
	if err != nil {
		return err
	}
	if !loopbackName(host) {
		return errors.New("admin is not on localhost, so set admin_token in the config first")
	}
	return nil
}
