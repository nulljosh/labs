package main

import (
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"math/bits"
	"net/http"
	"net/netip"
	"path"
	"strconv"
	"strings"
	"sync"
	"time"
)

// clientIP is the visitor's address. Behind another proxy, set trust_proxy
// and the last X-Forwarded-For entry is used.
func clientIP(r *http.Request, trust bool) netip.Addr {
	if trust {
		if xff := r.Header.Values("X-Forwarded-For"); len(xff) > 0 {
			parts := strings.Split(strings.Join(xff, ","), ",")
			if a, err := netip.ParseAddr(strings.TrimSpace(parts[len(parts)-1])); err == nil {
				return a.Unmap().WithZone("")
			}
		}
	}
	ap, err := netip.ParseAddrPort(r.RemoteAddr)
	if err != nil {
		return netip.Addr{}
	}
	return ap.Addr().Unmap().WithZone("")
}

// ipKey groups an address for limits and passes. IPv6 visitors usually hold a
// whole /64, so they are counted as one.
func ipKey(a netip.Addr) string {
	if !a.IsValid() {
		return "?"
	}
	if a.Is4() {
		return a.String()
	}
	p, _ := a.Prefix(64)
	return p.Addr().String()
}

// tidyPath resolves dots and doubled slashes the way most origins will.
func tidyPath(p string) string {
	c := path.Clean("/" + p)
	if strings.HasSuffix(p, "/") && c != "/" {
		c += "/"
	}
	return c
}

// match returns the action of the first rule that fits, or "".
func matchRules(rules []cRule, r *http.Request, ip netip.Addr) (action, name string) {
	var ua string
	for i := range rules {
		c := &rules[i]
		if c.hasIP && !(ip.IsValid() && c.prefix.Contains(ip)) {
			continue
		}
		if c.Path != "" {
			raw := strings.HasPrefix(r.URL.Path, c.path)
			tidy := strings.HasPrefix(tidyPath(r.URL.Path), c.path)
			// Letting in needs both to agree; keeping out needs only one.
			if c.Action == "allow" && !(raw && tidy) || c.Action != "allow" && !(raw || tidy) {
				continue
			}
		}
		if c.Method != "" && c.Method != r.Method {
			continue
		}
		if c.ua != "" {
			if ua == "" {
				ua = strings.ToLower(r.UserAgent())
			}
			if !strings.Contains(ua, c.ua) {
				continue
			}
		}
		return c.Action, c.Name
	}
	return "", ""
}

// Limiter is a token bucket per visitor per site.
type Limiter struct {
	mu sync.Mutex
	b  map[string]*bucket
}

type bucket struct {
	tokens float64
	last   time.Time
}

const maxBuckets = 500_000

func newLimiter() *Limiter { return &Limiter{b: map[string]*bucket{}} }

// Allow spends one token. perMin is the steady rate; a visitor may burst to
// half a minute's worth.
func (l *Limiter) Allow(key string, perMin int, now time.Time) (bool, time.Duration) {
	rate := float64(perMin) / 60
	burst := max(float64(perMin)/2, 5)
	l.mu.Lock()
	defer l.mu.Unlock()
	bk := l.b[key]
	if bk == nil {
		if len(l.b) >= maxBuckets {
			l.b = map[string]*bucket{} // fail open rather than fall over
		}
		bk = &bucket{tokens: burst, last: now}
		l.b[key] = bk
	}
	bk.tokens = min(burst, bk.tokens+now.Sub(bk.last).Seconds()*rate)
	bk.last = now
	if bk.tokens >= 1 {
		bk.tokens--
		return true, 0
	}
	wait := time.Duration((1 - bk.tokens) / rate * float64(time.Second))
	return false, wait
}

func (l *Limiter) sweep(now time.Time) {
	l.mu.Lock()
	for k, bk := range l.b {
		if now.Sub(bk.last) > 10*time.Minute {
			delete(l.b, k)
		}
	}
	l.mu.Unlock()
}

// The check: the visitor's browser has to find a number that, hashed with a
// token we signed, starts with enough zero bits. Cheap for one person, dear
// for someone sending a million requests. No pictures, no tracking.

const (
	challengeLife = 3 * time.Minute
	passLife      = 12 * time.Hour
	passCookie    = "chud_pass"
	verifyPath    = "/.chud/verify"
)

func sign(secret []byte, parts ...string) string {
	m := hmac.New(sha256.New, secret)
	for _, p := range parts {
		m.Write([]byte(p))
		m.Write([]byte{0})
	}
	return base64.RawURLEncoding.EncodeToString(m.Sum(nil))
}

func issueChallenge(secret []byte, ipk string, now time.Time) string {
	b := make([]byte, 12)
	_, _ = rand.Read(b)
	nonce := hex.EncodeToString(b)
	exp := strconv.FormatInt(now.Add(challengeLife).Unix(), 10)
	return nonce + "." + exp + "." + sign(secret, "c", nonce, exp, ipk)
}

func leadingZeroBits(sum []byte) int {
	n := 0
	for _, b := range sum {
		if b == 0 {
			n += 8
			continue
		}
		return n + bits.LeadingZeros8(b)
	}
	return n
}

func checkChallenge(secret []byte, token, counter, ipk string, need int, now time.Time) bool {
	parts := strings.Split(token, ".")
	if len(parts) != 3 || len(counter) == 0 || len(counter) > 20 {
		return false
	}
	exp, err := strconv.ParseInt(parts[1], 10, 64)
	if err != nil || now.Unix() > exp {
		return false
	}
	if !hmac.Equal([]byte(parts[2]), []byte(sign(secret, "c", parts[0], parts[1], ipk))) {
		return false
	}
	sum := sha256.Sum256([]byte(token + ":" + counter))
	return leadingZeroBits(sum[:]) >= need
}

func issuePass(secret []byte, site, ipk string, now time.Time) string {
	exp := strconv.FormatInt(now.Add(passLife).Unix(), 10)
	return exp + "." + sign(secret, "p", exp, site, ipk)
}

func checkPass(secret []byte, value, site, ipk string, now time.Time) bool {
	exp, mac, ok := strings.Cut(value, ".")
	if !ok {
		return false
	}
	n, err := strconv.ParseInt(exp, 10, 64)
	if err != nil || now.Unix() > n {
		return false
	}
	return hmac.Equal([]byte(mac), []byte(sign(secret, "p", exp, site, ipk)))
}

// safeReturn keeps the after-check redirect on this site.
func safeReturn(p string) string {
	if !strings.HasPrefix(p, "/") || strings.HasPrefix(p, "//") || strings.ContainsAny(p, "\\\r\n") {
		return "/"
	}
	return p
}
