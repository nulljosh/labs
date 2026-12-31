package main

import (
	"crypto/rand"
	"crypto/tls"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"net"
	"net/http/httputil"
	"net/netip"
	"net/url"
	"os"
	"path/filepath"
	"strings"
)

// Config is the whole file on disk. One file, plain JSON.
type Config struct {
	Listen        string  `json:"listen"`
	TLSListen     string  `json:"tls_listen,omitempty"`
	Admin         string  `json:"admin"`
	AdminToken    string  `json:"admin_token,omitempty"`
	CacheMB       int     `json:"cache_mb"`
	TrustProxy    bool    `json:"trust_proxy,omitempty"`
	ChallengeBits int     `json:"challenge_bits,omitempty"`
	Secret        string  `json:"secret,omitempty"`
	AutoTLS       bool    `json:"auto_tls,omitempty"`
	ACMEEmail     string  `json:"acme_email,omitempty"`
	ACMEURL       string  `json:"acme_url,omitempty"`
	ACMECA        string  `json:"acme_ca,omitempty"`
	CertDir       string  `json:"cert_dir,omitempty"`
	Sites         []*Site `json:"sites"`
}

// Site is one hostname and the server that really answers for it.
type Site struct {
	Host        string `json:"host"`
	Origin      string `json:"origin,omitempty"`
	Folder      string `json:"folder,omitempty"`
	OriginHost  string `json:"origin_host,omitempty"`
	Cache       bool   `json:"cache"`
	DefaultTTL  int    `json:"default_ttl,omitempty"`
	RateLimit   int    `json:"rate_limit,omitempty"`
	KeepPages   bool   `json:"keep_pages,omitempty"`
	UnderAttack bool   `json:"under_attack,omitempty"`
	Cert        string `json:"cert,omitempty"`
	Key         string `json:"key,omitempty"`
	Rules       []Rule `json:"rules,omitempty"`
}

// Rule matches a request and says what to do with it. Every field that is
// set must match. The first rule that matches wins.
type Rule struct {
	Name   string `json:"name,omitempty"`
	IP     string `json:"ip,omitempty"`
	Path   string `json:"path,omitempty"`
	UA     string `json:"ua,omitempty"`
	Method string `json:"method,omitempty"`
	Action string `json:"action"`
}

type cRule struct {
	Rule
	prefix netip.Prefix
	hasIP  bool
	path   string
	ua     string
}

type siteRT struct {
	Site
	origin     *url.URL
	folder     *folder // set instead of origin
	hostHeader string  // empty means pass the visitor's Host through
	rules      []cRule
	proxy      *httputil.ReverseProxy
	cert       *tls.Certificate
}

type snapshot struct {
	cfg    *Config
	sites  map[string]*siteRT
	secret []byte
}

func defaultConfig() *Config {
	return &Config{Listen: ":8080", Admin: "127.0.0.1:9090", CacheMB: 64}
}

func loadConfig(path string) (*Config, error) {
	b, err := os.ReadFile(path)
	if err != nil {
		return nil, err
	}
	c := defaultConfig()
	dec := json.NewDecoder(strings.NewReader(string(b)))
	dec.DisallowUnknownFields()
	if err := dec.Decode(c); err != nil {
		return nil, fmt.Errorf("%s: %w", path, err)
	}
	return c, nil
}

func saveConfig(path string, c *Config) error {
	b, err := json.MarshalIndent(c, "", "  ")
	if err != nil {
		return err
	}
	tmp := filepath.Join(filepath.Dir(path), "."+filepath.Base(path)+".tmp")
	if err := os.WriteFile(tmp, append(b, '\n'), 0o600); err != nil {
		return err
	}
	return os.Rename(tmp, path)
}

func cloneConfig(c *Config) *Config {
	b, _ := json.Marshal(c)
	out := &Config{}
	_ = json.Unmarshal(b, out)
	return out
}

// normHost lowercases a host and drops any port and trailing dot.
func normHost(h string) string {
	h = strings.ToLower(strings.TrimSpace(h))
	if h == "*" {
		return h
	}
	if host, _, err := net.SplitHostPort(h); err == nil {
		h = host
	}
	h = strings.TrimSuffix(h, ".")
	return strings.Trim(h, "[]")
}

func validHost(h string) bool {
	if h == "*" {
		return true
	}
	if h == "" || len(h) > 253 {
		return false
	}
	rest := strings.TrimPrefix(h, "*.")
	if rest == "" {
		return false
	}
	for _, r := range rest {
		ok := r == '-' || r == '.' || r == ':' || r == '_' ||
			(r >= '0' && r <= '9') || (r >= 'a' && r <= 'z')
		if !ok {
			return false
		}
	}
	return true
}

// normalize fills defaults and checks every field. It changes c in place.
func (c *Config) normalize() error {
	if c.Listen == "" && c.TLSListen == "" {
		c.Listen = ":8080"
	}
	if c.AutoTLS && c.TLSListen == "" {
		c.TLSListen = ":443"
	}
	if c.Admin == "" {
		c.Admin = "127.0.0.1:9090"
	}
	if c.CacheMB <= 0 {
		c.CacheMB = 64
	}
	if c.ChallengeBits == 0 {
		c.ChallengeBits = 18
	}
	if c.ChallengeBits < 8 || c.ChallengeBits > 26 {
		return errors.New("challenge_bits must be between 8 and 26")
	}
	if c.Secret == "" {
		b := make([]byte, 32)
		if _, err := rand.Read(b); err != nil {
			return err
		}
		c.Secret = hex.EncodeToString(b)
	}
	if c.Sites == nil {
		c.Sites = []*Site{}
	}
	seen := map[string]bool{}
	for _, s := range c.Sites {
		if s == nil {
			return errors.New("empty site")
		}
		s.Host = normHost(s.Host)
		if !validHost(s.Host) {
			return fmt.Errorf("bad host %q", s.Host)
		}
		if seen[s.Host] {
			return fmt.Errorf("host %q is listed twice", s.Host)
		}
		seen[s.Host] = true
		s.Origin = strings.TrimRight(strings.TrimSpace(s.Origin), "/")
		if s.Folder != "" {
			if s.Origin != "" {
				return fmt.Errorf("%s: pick origin or folder, not both", s.Host)
			}
			if !filepath.IsAbs(s.Folder) {
				return fmt.Errorf("%s: folder must be a full path", s.Host)
			}
			s.Folder = filepath.Clean(s.Folder)
		} else if err := checkOrigin(s); err != nil {
			return err
		}
		if s.DefaultTTL < 0 || s.RateLimit < 0 {
			return fmt.Errorf("%s: numbers cannot be negative", s.Host)
		}
		if (s.Cert == "") != (s.Key == "") {
			return fmt.Errorf("%s: cert and key go together", s.Host)
		}
		for i := range s.Rules {
			if _, err := compileRule(s.Rules[i]); err != nil {
				return fmt.Errorf("%s: rule %d: %w", s.Host, i+1, err)
			}
			s.Rules[i].Method = strings.ToUpper(strings.TrimSpace(s.Rules[i].Method))
			s.Rules[i].Action = strings.ToLower(strings.TrimSpace(s.Rules[i].Action))
		}
	}
	return nil
}

func checkOrigin(s *Site) error {
	u, err := url.Parse(s.Origin)
	if err != nil || (u.Scheme != "http" && u.Scheme != "https") || u.Host == "" {
		return fmt.Errorf("%s: origin must look like http://127.0.0.1:3000", s.Host)
	}
	if u.RawQuery != "" || u.Fragment != "" || u.User != nil {
		return fmt.Errorf("%s: origin must be a plain address", s.Host)
	}
	return nil
}

func compileRule(r Rule) (cRule, error) {
	c := cRule{Rule: r}
	c.Action = strings.ToLower(strings.TrimSpace(r.Action))
	c.Method = strings.ToUpper(strings.TrimSpace(r.Method))
	switch c.Action {
	case "allow", "block", "challenge":
	default:
		return c, errors.New("action must be allow, block or challenge")
	}
	if r.IP == "" && r.Path == "" && r.UA == "" && c.Method == "" {
		return c, errors.New("a rule needs something to match: ip, path, ua or method")
	}
	if r.IP != "" {
		ip := strings.TrimSpace(r.IP)
		if p, err := netip.ParsePrefix(ip); err == nil {
			c.prefix = p.Masked()
		} else if a, err := netip.ParseAddr(ip); err == nil {
			a = a.Unmap()
			c.prefix = netip.PrefixFrom(a, a.BitLen())
		} else {
			return c, fmt.Errorf("bad ip %q", r.IP)
		}
		c.hasIP = true
	}
	if r.Path != "" {
		if !strings.HasPrefix(r.Path, "/") {
			return c, errors.New("path must start with /")
		}
		c.path = strings.TrimSuffix(r.Path, "*")
	}
	c.ua = strings.ToLower(r.UA)
	return c, nil
}

func isLocalName(host string) bool {
	if host == "localhost" || !strings.Contains(host, ".") {
		return true
	}
	_, err := netip.ParseAddr(host)
	return err == nil
}

// build turns a checked config into the form requests are served from.
func (a *App) build(c *Config) (*snapshot, error) {
	secret, err := hex.DecodeString(c.Secret)
	if err != nil || len(secret) < 16 {
		return nil, errors.New("secret must be at least 32 hex characters")
	}
	sn := &snapshot{cfg: c, sites: map[string]*siteRT{}, secret: secret}
	for _, s := range c.Sites {
		rt := &siteRT{Site: *s}
		rt.origin, _ = url.Parse(s.Origin)
		switch {
		case s.Folder != "":
			rt.folder = &folder{dir: s.Folder}
		case s.OriginHost != "":
			rt.hostHeader = s.OriginHost
		case !isLocalName(rt.origin.Hostname()):
			rt.hostHeader = rt.origin.Host
		}
		for _, r := range s.Rules {
			cr, err := compileRule(r)
			if err != nil {
				return nil, err
			}
			rt.rules = append(rt.rules, cr)
		}
		if s.Cert != "" {
			cert, err := tls.LoadX509KeyPair(s.Cert, s.Key)
			if err != nil {
				return nil, fmt.Errorf("%s: %w", s.Host, err)
			}
			rt.cert = &cert
		}
		rt.proxy = a.newProxy(rt)
		sn.sites[s.Host] = rt
	}
	return sn, nil
}

// lookup finds the site for a host: exact, then *.parent, then *.
func (sn *snapshot) lookup(host string) *siteRT {
	if s := sn.sites[host]; s != nil {
		return s
	}
	for h := host; ; {
		i := strings.IndexByte(h, '.')
		if i < 0 {
			break
		}
		h = h[i+1:]
		if s := sn.sites["*."+h]; s != nil {
			return s
		}
	}
	return sn.sites["*"]
}

// mutate changes the config safely: copy, change, check, save, swap.
func (a *App) mutate(fn func(c *Config) error) error {
	a.mu.Lock()
	defer a.mu.Unlock()
	c := cloneConfig(a.snap.Load().cfg)
	if err := fn(c); err != nil {
		return err
	}
	if err := c.normalize(); err != nil {
		return err
	}
	sn, err := a.build(c)
	if err != nil {
		return err
	}
	if a.path != "" {
		if err := saveConfig(a.path, c); err != nil {
			return fmt.Errorf("could not save: %w", err)
		}
	}
	a.snap.Store(sn)
	if a.certs != nil {
		select {
		case a.certs.kick <- struct{}{}:
		default:
		}
	}
	return nil
}

func (c *Config) site(host string) *Site {
	for _, s := range c.Sites {
		if s.Host == host {
			return s
		}
	}
	return nil
}
