package main

import (
	"embed"
	"encoding/base64"
	"fmt"
	"html/template"
	"net/http"
	"strings"
)

//go:embed web/*
var webFS embed.FS

//go:embed site/fonts/*.woff2
var fontFS embed.FS

// webPage reads one of our pages and puts the typeface and the faces inside it,
// so a page never has to ask for a second file while a site is down.
func webPage(name string, weights ...string) string {
	b, err := webFS.ReadFile("web/" + name)
	if err != nil {
		panic(err)
	}
	var css strings.Builder
	for _, w := range weights {
		style, num, _ := strings.Cut(w, ":")
		f, err := fontFS.ReadFile("site/fonts/ChudSans-" + style + ".woff2")
		if err != nil {
			panic(err)
		}
		fmt.Fprintf(&css, "@font-face{font-family:\"Chud Sans\";font-weight:%s;src:url(data:font/woff2;base64,%s) format(\"woff2\")}\n",
			num, base64.StdEncoding.EncodeToString(f))
	}
	page := strings.Replace(string(b), "/*fonts*/", css.String(), 1)
	for _, face := range []string{"doom", "back", "chud"} {
		svg, err := webFS.ReadFile("web/face-" + face + ".svg")
		if err != nil {
			panic(err)
		}
		page = strings.ReplaceAll(page, "<!--"+face+"-->", strings.TrimSpace(string(svg)))
	}
	return page
}

var allWeights = []string{"Regular:400", "Semibold:600", "Bold:700", "Heavy:800 900"}

var tmpl = template.Must(template.Must(
	template.New("page.html").Parse(webPage("page.html", "Heavy:800"))).
	New("challenge.html").Parse(webPage("challenge.html", "Heavy:800")))

type pageKind int

const (
	pageOver pageKind = iota
	pageTimeout
	pageBlocked
	pageLimited
	pageNoSite
)

type pageData struct {
	Status int
	Title  string
	Line   string
	Code   string
	Host   string
	ID     string
	Over   bool
}

func pageFor(kind pageKind, secs int) pageData {
	switch kind {
	case pageTimeout:
		return pageData{Status: 504, Title: "It's so over.", Over: true, Code: "origin too slow",
			Line: "The server behind this site took too long to answer, so we stopped waiting. The site owner has been shown the same bad news."}
	case pageBlocked:
		return pageData{Status: 403, Title: "Not for you.", Code: "blocked by a rule",
			Line: "The owner of this site wrote a rule, and this request matched it. If that seems wrong, they are the one to ask."}
	case pageLimited:
		return pageData{Status: 429, Title: "Slow down.", Code: "too many requests",
			Line: fmt.Sprintf("You are asking faster than this site wants to answer. Try again in %d seconds.", max(secs, 1))}
	case pageNoSite:
		return pageData{Status: 404, Title: "Nothing lives here.", Code: "no site for this name",
			Line: "This address points at chudflare, but nobody has told chudflare what to do with it."}
	}
	return pageData{Status: 502, Title: "It's so over.", Over: true, Code: "origin not answering",
		Line: "The server behind this site stopped answering. We kept knocking. We had no saved copy of this page to show you instead."}
}

func wantsHTML(r *http.Request) bool {
	return strings.Contains(r.Header.Get("Accept"), "text/html")
}

// page writes one of our own pages: plain text for programs, HTML for people.
func (a *App) page(w http.ResponseWriter, r *http.Request, kind pageKind, id string, secs int) {
	d := pageFor(kind, secs)
	d.ID, d.Host = id, normHost(r.Host)
	h := w.Header()
	h.Set("Cache-Control", "no-store")
	h.Set("X-Content-Type-Options", "nosniff")
	if !wantsHTML(r) {
		h.Set("Content-Type", "text/plain; charset=utf-8")
		w.WriteHeader(d.Status)
		if r.Method != http.MethodHead {
			fmt.Fprintf(w, "%s %s (chudflare %d, %s, id %s)\n", d.Title, d.Line, d.Status, d.Code, id)
		}
		return
	}
	h.Set("Content-Type", "text/html; charset=utf-8")
	h.Set("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'; font-src data:")
	w.WriteHeader(d.Status)
	if r.Method != http.MethodHead {
		_ = tmpl.ExecuteTemplate(w, "page.html", d)
	}
}

type challengeData struct {
	Token  string
	Bits   int
	Return string
	Host   string
	ID     string
	Failed bool
}

func (a *App) challenge(w http.ResponseWriter, r *http.Request, sn *snapshot, ipk, id string) {
	a.challengePage(w, r, sn, ipk, id, false)
}

func (a *App) challengePage(w http.ResponseWriter, r *http.Request, sn *snapshot, ipk, id string, failed bool) {
	h := w.Header()
	h.Set("Cache-Control", "no-store")
	h.Set("X-Content-Type-Options", "nosniff")
	if !wantsHTML(r) {
		h.Set("Content-Type", "text/plain; charset=utf-8")
		w.WriteHeader(http.StatusForbidden)
		if r.Method != http.MethodHead {
			fmt.Fprintf(w, "This site is checking visitors right now. Open it in a browser first. (chudflare 403, check required, id %s)\n", id)
		}
		return
	}
	ret := "/"
	if r.Method == http.MethodGet && r.URL.Path != verifyPath {
		ret = safeReturn(r.URL.RequestURI())
	} else if r.URL.Path == verifyPath {
		ret = safeReturn(r.PostFormValue("r"))
	}
	h.Set("Content-Type", "text/html; charset=utf-8")
	h.Set("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'; font-src data:; script-src 'unsafe-inline'; form-action 'self'")
	w.WriteHeader(http.StatusForbidden)
	if r.Method == http.MethodHead {
		return
	}
	_ = tmpl.ExecuteTemplate(w, "challenge.html", challengeData{
		Token: issueChallenge(sn.secret, ipk, a.now()), Bits: sn.cfg.ChallengeBits,
		Return: ret, Host: normHost(r.Host), ID: id, Failed: failed,
	})
}

// verify checks the answer to the sum and hands out a pass.
func (a *App) verify(w http.ResponseWriter, r *http.Request, sn *snapshot, st *reqState, ipk, id string) {
	if r.Method != http.MethodPost {
		http.Redirect(w, r, "/", http.StatusSeeOther)
		return
	}
	r.Body = http.MaxBytesReader(w, r.Body, 4096)
	if err := r.ParseForm(); err != nil {
		st.action = "challenge"
		a.challengePage(w, r, sn, ipk, id, true)
		return
	}
	now := a.now()
	if !checkChallenge(sn.secret, r.PostFormValue("t"), r.PostFormValue("n"), ipk, sn.cfg.ChallengeBits, now) {
		st.action = "challenge"
		a.challengePage(w, r, sn, ipk, id, true)
		return
	}
	st.action = "pass"
	secure := r.TLS != nil || (sn.cfg.TrustProxy && r.Header.Get("X-Forwarded-Proto") == "https")
	http.SetCookie(w, &http.Cookie{
		Name: passCookie, Value: issuePass(sn.secret, st.site.Host, ipk, now), Path: "/",
		MaxAge: int(passLife.Seconds()), HttpOnly: true, Secure: secure, SameSite: http.SameSiteLaxMode,
	})
	w.Header().Set("Cache-Control", "no-store")
	http.Redirect(w, r, safeReturn(r.PostFormValue("r")), http.StatusSeeOther)
}
