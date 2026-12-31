package main

import (
	"bufio"
	"compress/gzip"
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"html/template"
	"io"
	"net/netip"
	"os"
	"regexp"
	"sort"
	"strconv"
	"strings"
)

// bots are names a visitor gives itself. A name in a header is a claim, not
// proof, and the report says so.
var bots = []string{
	"GPTBot", "OAI-SearchBot", "ChatGPT-User", "ClaudeBot", "Claude-User", "Claude-SearchBot",
	"anthropic-ai", "PerplexityBot", "Perplexity-User", "CCBot", "Bytespider", "Amazonbot",
	"Applebot", "Meta-ExternalAgent", "meta-externalfetcher", "FacebookBot", "facebookexternalhit",
	"Googlebot", "GoogleOther", "bingbot", "DuckDuckBot", "YandexBot", "Baiduspider", "PetalBot",
	"SemrushBot", "AhrefsBot", "MJ12bot", "DotBot", "DataForSeoBot", "Diffbot", "cohere-ai",
	"Timpibot", "ImagesiftBot", "Scrapy", "python-requests", "python-httpx", "aiohttp",
	"Go-http-client", "curl/", "Wget", "okhttp", "node-fetch", "HeadlessChrome",
}

// botName returns the name a user agent claims, or "".
func botName(ua string) string {
	low := strings.ToLower(ua)
	for _, b := range bots {
		if strings.Contains(low, strings.ToLower(b)) {
			return strings.TrimSuffix(b, "/")
		}
	}
	for _, w := range []string{"bot", "crawl", "spider", "scrape"} {
		if strings.Contains(low, w) {
			return "other bot"
		}
	}
	return ""
}

type hit struct {
	ip, path, ua string
	bytes        int64
}

var combined = regexp.MustCompile(`^(\S+) \S+ .*?\[[^\]]*\] "(?:\S+) (\S+)[^"]*" \d{3} (\d+|-)(?: "(?:[^"\\]|\\.)*" "((?:[^"\\]|\\.)*)")?`)

// parseLine reads one line of an nginx or Apache log, or of a Caddy JSON log.
func parseLine(line string) (hit, bool) {
	if strings.HasPrefix(line, "{") {
		var j struct {
			Size    int64 `json:"size"`
			Request struct {
				ClientIP string              `json:"client_ip"`
				RemoteIP string              `json:"remote_ip"`
				URI      string              `json:"uri"`
				Headers  map[string][]string `json:"headers"`
			} `json:"request"`
		}
		if json.Unmarshal([]byte(line), &j) != nil || j.Request.URI == "" {
			return hit{}, false
		}
		h := hit{ip: j.Request.ClientIP, path: j.Request.URI, bytes: max(j.Size, 0)}
		if h.ip == "" {
			h.ip = j.Request.RemoteIP
		}
		if ua := j.Request.Headers["User-Agent"]; len(ua) > 0 {
			h.ua = ua[0]
		}
		return h, true
	}
	m := combined.FindStringSubmatch(line)
	if m == nil {
		return hit{}, false
	}
	n, _ := strconv.ParseInt(m[3], 10, 64)
	return hit{ip: m[1], path: m[2], ua: m[4], bytes: max(n, 0)}, true
}

// network groups addresses the way scrapers rotate them.
func network(s string) string {
	a, err := netip.ParseAddr(s)
	if err != nil {
		return "?"
	}
	a = a.Unmap()
	bitsKept := 24
	if a.Is6() {
		bitsKept = 48
	}
	p, err := a.Prefix(bitsKept)
	if err != nil {
		return "?"
	}
	return p.String()
}

type tally struct {
	Name  string
	Req   int64
	Bytes int64
}

type report struct {
	Req, Bytes       int64
	BotReq, BotBytes int64
	Skipped          int64
	PerGB            float64
	Names            []tally
	Nets             []tally
	Paths            []tally
	Dropped          bool

	names, nets, paths map[string]*tally
}

const maxTallies = 200_000

func (r *report) add(m map[string]*tally, k string, n int64) {
	t := m[k]
	if t == nil {
		if len(m) >= maxTallies {
			r.Dropped = true
			return
		}
		t = &tally{Name: k}
		m[k] = t
	}
	t.Req++
	t.Bytes += n
}

func (r *report) read(in io.Reader) error {
	if r.names == nil {
		r.names, r.nets, r.paths = map[string]*tally{}, map[string]*tally{}, map[string]*tally{}
	}
	br := bufio.NewReaderSize(in, 1<<16)
	if magic, _ := br.Peek(2); len(magic) == 2 && magic[0] == 0x1f && magic[1] == 0x8b {
		z, err := gzip.NewReader(br)
		if err != nil {
			return err
		}
		br = bufio.NewReaderSize(z, 1<<16)
	}
	sc := bufio.NewScanner(br)
	sc.Buffer(make([]byte, 1<<16), 1<<20)
	for sc.Scan() {
		h, ok := parseLine(sc.Text())
		if !ok {
			r.Skipped++
			continue
		}
		r.Req++
		r.Bytes += h.bytes
		name := botName(h.ua)
		if name == "" {
			name = "unknown (people, or bots not saying)"
		} else {
			r.BotReq++
			r.BotBytes += h.bytes
		}
		path, _, _ := strings.Cut(h.path, "?")
		r.add(r.names, name, h.bytes)
		r.add(r.nets, network(h.ip), h.bytes)
		r.add(r.paths, clip(path, 120), h.bytes)
	}
	return sc.Err()
}

func biggest(m map[string]*tally, n int) []tally {
	out := make([]tally, 0, len(m))
	for _, t := range m {
		out = append(out, *t)
	}
	sort.Slice(out, func(i, j int) bool {
		if out[i].Bytes != out[j].Bytes {
			return out[i].Bytes > out[j].Bytes
		}
		if out[i].Req != out[j].Req {
			return out[i].Req > out[j].Req
		}
		return out[i].Name < out[j].Name
	})
	return out[:min(n, len(out))]
}

func (r *report) finish() {
	r.Names, r.Nets, r.Paths = biggest(r.names, 25), biggest(r.nets, 15), biggest(r.paths, 15)
}

func gigabytes(n int64) float64 { return float64(n) / 1e9 }

func human(n int64) string {
	units := []string{"B", "KB", "MB", "GB", "TB"}
	f, i := float64(n), 0
	for f >= 1000 && i < len(units)-1 {
		f /= 1000
		i++
	}
	if i == 0 {
		return fmt.Sprintf("%d B", n)
	}
	return fmt.Sprintf("%.1f %s", f, units[i])
}

var reportTmpl = template.Must(template.New("report.html").Funcs(template.FuncMap{
	"size": human,
	"cost": func(n int64, perGB float64) string { return fmt.Sprintf("$%.2f", gigabytes(n)*perGB) },
}).Parse(webPage("report.html", allWeights...)))

func cmdReport(args []string) error {
	f := flag.NewFlagSet("report", flag.ExitOnError)
	perGB := f.Float64("per-gb", 0.09, "what a gigabyte of traffic costs you, in dollars")
	out := f.String("o", "report.html", "where to write the report")
	_ = f.Parse(args)
	if f.NArg() == 0 {
		return errors.New("which log? try: chudflare report access.log")
	}
	r := &report{PerGB: *perGB}
	for _, p := range f.Args() {
		in, err := os.Open(p)
		if err != nil {
			return err
		}
		err = r.read(in)
		in.Close()
		if err != nil {
			return fmt.Errorf("%s: %w", p, err)
		}
	}
	if r.Req == 0 {
		return errors.New("no lines in there looked like an access log")
	}
	r.finish()
	w, err := os.Create(*out)
	if err != nil {
		return err
	}
	if err := reportTmpl.Execute(w, r); err != nil {
		w.Close()
		return err
	}
	if err := w.Close(); err != nil {
		return err
	}
	fmt.Printf("Bots took %s and paid $0. Cost to you: $%.2f. Full receipt: %s\n",
		human(r.BotBytes), gigabytes(r.BotBytes)*r.PerGB, *out)
	return nil
}
