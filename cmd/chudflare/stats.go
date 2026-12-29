package main

import (
	"sort"
	"sync"
	"time"
)

// Event is one request, as the dashboard shows it.
type Event struct {
	T      int64  `json:"t"`
	ID     string `json:"id"`
	Host   string `json:"host"`
	IP     string `json:"ip"`
	Method string `json:"method"`
	Path   string `json:"path"`
	Status int    `json:"status"`
	Cache  string `json:"cache"`
	Action string `json:"action"`
	MS     int64  `json:"ms"`
	Bytes  int64  `json:"bytes"`
}

type counters struct {
	Req        uint64 `json:"req"`
	Hit        uint64 `json:"hit"`
	Stale      uint64 `json:"stale"`
	Blocked    uint64 `json:"blocked"`
	Limited    uint64 `json:"limited"`
	Challenged uint64 `json:"challenged"`
	Err        uint64 `json:"err"`
	BytesOut   uint64 `json:"bytes_out"`
	BytesSaved uint64 `json:"bytes_saved"`
}

func (c *counters) add(e *Event) {
	c.Req++
	switch e.Cache {
	case "HIT":
		c.Hit++
		c.BytesSaved += uint64(e.Bytes)
	case "STALE":
		c.Stale++
		c.BytesSaved += uint64(e.Bytes)
	}
	switch e.Action {
	case "block":
		c.Blocked++
	case "limit":
		c.Limited++
	case "challenge":
		c.Challenged++
	}
	if e.Status >= 500 {
		c.Err++
	}
	c.BytesOut += uint64(e.Bytes)
}

const (
	ringMinutes = 60
	maxKeys     = 5000
	maxEvents   = 300
)

type siteStats struct {
	mu    sync.Mutex
	total counters
	ring  [ringMinutes]counters
	stamp [ringMinutes]int64
	paths map[string]uint64
	ips   map[string]uint64
}

// Stats keeps everything in memory. Nothing is written to disk or sent
// anywhere.
type Stats struct {
	mu     sync.Mutex
	sites  map[string]*siteStats
	events [maxEvents]Event
	next   int
	count  int
	start  time.Time
}

func newStats() *Stats { return &Stats{sites: map[string]*siteStats{}, start: time.Now()} }

func (s *Stats) site(host string) *siteStats {
	s.mu.Lock()
	defer s.mu.Unlock()
	st := s.sites[host]
	if st == nil {
		st = &siteStats{paths: map[string]uint64{}, ips: map[string]uint64{}}
		s.sites[host] = st
	}
	return st
}

func (s *Stats) forget(host string) {
	s.mu.Lock()
	delete(s.sites, host)
	s.mu.Unlock()
}

func bump(m map[string]uint64, k string) {
	if _, ok := m[k]; ok || len(m) < maxKeys {
		m[k]++
	}
}

func (s *Stats) record(site string, e Event) {
	st := s.site(site)
	minute := e.T / 60
	i := int(minute % ringMinutes)
	st.mu.Lock()
	if st.stamp[i] != minute {
		st.stamp[i] = minute
		st.ring[i] = counters{}
	}
	st.ring[i].add(&e)
	st.total.add(&e)
	bump(st.paths, e.Path)
	bump(st.ips, e.IP)
	st.mu.Unlock()

	s.mu.Lock()
	s.events[s.next] = e
	s.next = (s.next + 1) % maxEvents
	if s.count < maxEvents {
		s.count++
	}
	s.mu.Unlock()
}

// recent returns up to n events, newest first.
func (s *Stats) recent(n int) []Event {
	s.mu.Lock()
	defer s.mu.Unlock()
	n = min(n, s.count)
	out := make([]Event, 0, n)
	for i := 1; i <= n; i++ {
		out = append(out, s.events[(s.next-i+maxEvents)%maxEvents])
	}
	return out
}

type kv struct {
	K string `json:"k"`
	N uint64 `json:"n"`
}

func top(m map[string]uint64, n int) []kv {
	out := make([]kv, 0, len(m))
	for k, v := range m {
		out = append(out, kv{k, v})
	}
	sort.Slice(out, func(i, j int) bool {
		if out[i].N != out[j].N {
			return out[i].N > out[j].N
		}
		return out[i].K < out[j].K
	})
	if len(out) > n {
		out = out[:n]
	}
	return out
}

type siteView struct {
	Total  counters `json:"total"`
	Hour   counters `json:"hour"`
	Req    []uint64 `json:"req"`
	Cached []uint64 `json:"cached"`
	Turned []uint64 `json:"turned"`
	Errs   []uint64 `json:"errs"`
	Paths  []kv     `json:"paths"`
	IPs    []kv     `json:"ips"`
}

// view returns the last hour, oldest minute first.
func (s *Stats) view(host string, now time.Time) siteView {
	st := s.site(host)
	v := siteView{
		Req: make([]uint64, ringMinutes), Cached: make([]uint64, ringMinutes),
		Turned: make([]uint64, ringMinutes), Errs: make([]uint64, ringMinutes),
	}
	cur := now.Unix() / 60
	st.mu.Lock()
	defer st.mu.Unlock()
	v.Total = st.total
	for k := 0; k < ringMinutes; k++ {
		minute := cur - int64(ringMinutes-1-k)
		i := int(minute % ringMinutes)
		if st.stamp[i] != minute {
			continue
		}
		c := st.ring[i]
		v.Req[k] = c.Req
		v.Cached[k] = c.Hit + c.Stale
		v.Turned[k] = c.Blocked + c.Limited + c.Challenged
		v.Errs[k] = c.Err
		v.Hour.Req += c.Req
		v.Hour.Hit += c.Hit
		v.Hour.Stale += c.Stale
		v.Hour.Blocked += c.Blocked
		v.Hour.Limited += c.Limited
		v.Hour.Challenged += c.Challenged
		v.Hour.Err += c.Err
		v.Hour.BytesOut += c.BytesOut
		v.Hour.BytesSaved += c.BytesSaved
	}
	v.Paths = top(st.paths, 5)
	v.IPs = top(st.ips, 5)
	return v
}

// Health tracks whether each origin answers.
type Health struct {
	mu sync.Mutex
	m  map[string]*healthState
}

type healthState struct {
	Known     bool
	Up        bool
	Since     time.Time
	Recovered time.Time
	LatencyMS int64
	Err       string
	Checked   time.Time
}

func newHealth() *Health { return &Health{m: map[string]*healthState{}} }

// mark records a result and reports whether the state flipped.
func (h *Health) mark(host string, up bool, latency time.Duration, errText string, now time.Time) (changed bool) {
	h.mu.Lock()
	defer h.mu.Unlock()
	st := h.m[host]
	if st == nil {
		st = &healthState{}
		h.m[host] = st
	}
	if !st.Known || st.Up != up {
		changed = st.Known
		if st.Known && up {
			st.Recovered = now
		}
		st.Since = now
	}
	st.Known, st.Up, st.Checked = true, up, now
	if up {
		st.Err = ""
		if latency > 0 {
			st.LatencyMS = latency.Milliseconds()
		}
	} else {
		st.Err = errText
	}
	return changed
}

func (h *Health) get(host string) healthState {
	h.mu.Lock()
	defer h.mu.Unlock()
	if st := h.m[host]; st != nil {
		return *st
	}
	return healthState{}
}

func (h *Health) down(host string) bool {
	st := h.get(host)
	return st.Known && !st.Up
}

func (h *Health) forget(host string) {
	h.mu.Lock()
	delete(h.m, host)
	h.mu.Unlock()
}

// mood is the whole product in one word: over, back, up or unknown.
func (st healthState) mood(now time.Time) string {
	switch {
	case !st.Known:
		return "unknown"
	case !st.Up:
		return "over"
	case !st.Recovered.IsZero() && now.Sub(st.Recovered) < 10*time.Minute:
		return "back"
	}
	return "up"
}
