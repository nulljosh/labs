package main

import (
	"bytes"
	"compress/gzip"
	"strings"
	"testing"
)

const sampleLog = `203.0.113.7 - - [28/Dec/2026:10:00:00 -0800] "GET /wiki?x=1 HTTP/1.1" 200 5000 "-" "Mozilla/5.0 (compatible; GPTBot/1.2)"
203.0.113.9 - - [28/Dec/2026:10:00:01 -0800] "GET /wiki HTTP/1.1" 200 3000 "-" "Mozilla/5.0 (Macintosh) Safari/605"
{"size":2000,"request":{"client_ip":"2001:db8:1:2::3","uri":"/a","headers":{"User-Agent":["ClaudeBot/1.0"]}}}
not a log line
198.51.100.1 - - [28/Dec/2026:10:00:02 -0800] "GET /<script>alert(1)</script> HTTP/1.1" 404 - "-" "x"
`

func TestReport(t *testing.T) {
	var zipped bytes.Buffer
	z := gzip.NewWriter(&zipped)
	z.Write([]byte(sampleLog))
	z.Close()
	for name, in := range map[string]*bytes.Reader{
		"plain": bytes.NewReader([]byte(sampleLog)), "gzip": bytes.NewReader(zipped.Bytes()),
	} {
		r := &report{PerGB: 1}
		if err := r.read(in); err != nil {
			t.Fatal(err)
		}
		r.finish()
		if r.Req != 4 || r.Skipped != 1 || r.BotReq != 2 || r.BotBytes != 7000 || r.Bytes != 10000 {
			t.Fatalf("%s: %+v", name, r)
		}
		if r.Nets[0].Name != "203.0.113.0/24" || r.Paths[0].Name != "/wiki" || r.Paths[0].Req != 2 {
			t.Fatalf("%s: nets %v paths %v", name, r.Nets, r.Paths)
		}
		var out strings.Builder
		if err := reportTmpl.Execute(&out, r); err != nil {
			t.Fatal(err)
		}
		if strings.Contains(out.String(), "<script>alert") {
			t.Fatal("a path from the log became markup")
		}
	}
}
