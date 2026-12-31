# Architecture

chudflare is a small reverse proxy that sits in front of your own server. It is one Go program: it routes by host name, blocks and rate limits visitors, can make a browser solve a short sum before letting it in, keeps copies of pages in memory, and serves those copies when the server behind it stops answering. It can also serve a folder of static files with no other server, and get its own HTTPS certificates.

## How it runs

Server: `chudflare run` reads one JSON config file and listens for visitors (plain HTTP, TLS or both) and, on a separate port, for the dashboard. `chudflare quick <origin>` does the same with no config file. It is meant for a Linux server under systemd, and runs anywhere Go builds.

A request passes through `ServeHTTP` in `cmd/chudflare/proxy.go` in a fixed order. It gets an id, the site is picked by host (exact name, then `*.parent`, then `*`), and the first matching rule decides allow, block or challenge. Visitors not let in by a rule are rate limited, then checked if the rule or the site asks for it. Cacheable requests are answered from memory when the copy is fresh. Everything else goes to the origin through Go's `ReverseProxy`.

Browser: blocked, limited, failed and challenge pages are built into the binary, with the typeface and faces inlined so they need no second request. Programs that do not ask for HTML get one line of plain text.

Command line: `chudflare report` reads web server access logs and writes an HTML page showing how much traffic came from bots.

## Files

| File | What it does |
|---|---|
| `cmd/chudflare/main.go` | Commands (`run`, `quick`, `init`, `add`, `report`, `version`), listeners and shutdown |
| `cmd/chudflare/config.go` | Config and rule types, validation, safe save, host lookup, live config swaps |
| `cmd/chudflare/proxy.go` | Request pipeline, proxy setup, origin health checks, stale fallback |
| `cmd/chudflare/cache.go` | In-memory cache and the rules for what may be stored and for how long |
| `cmd/chudflare/guard.go` | Visitor address, rule matching, rate limiter, proof-of-work check and signed passes |
| `cmd/chudflare/folder.go` | Serves a directory as if it were an origin, hides dot files, gzips text |
| `cmd/chudflare/autotls.go` | Gets and renews Let's Encrypt certificates, redirects HTTP to HTTPS |
| `cmd/chudflare/admin.go` | Dashboard and its API, plus who is allowed to reach it |
| `cmd/chudflare/stats.go` | Per-site counters, recent requests and up or down state |
| `cmd/chudflare/pages.go` + `cmd/chudflare/web/` | The pages visitors and owners see |
| `cmd/chudflare/report.go` | Access log parser and bot report |
| `cmd/chudflare/*_test.go` | Behaviour, caching safety, folder, certificate, report and speed tests |
| `site/fonts/fonts.go` | Embeds the Chud Sans typeface into the binary |
| `site/build.py` + `site/brand.py` | Build the website pages, including the demo dashboard |
| `site/demo.js` + `site/game.js` | Made-up traffic for the demo, and the small games on the website |
| `deploy/up.sh` + `deploy/chudflare.service` | Install or update on a Linux server over SSH |
| `test/https.sh` | Gets a certificate from Pebble, a local test certificate authority |
| `test/deploy.sh` | Runs the deploy script against the CI machine itself |
| `test/bench.sh` | Same load against chudflare and other proxies |
| `tools/font/build_font.py` | Draws the typeface in code |
| `tools/gifs.py` | Records the README animations from the built site |

## Caching

The cache holds whole responses in memory and drops the least recently used when full. Nothing is stored for responses that set cookies or vary on anything but encoding, or that say `no-store`, `private` or `no-cache`. A visitor who sends cookies only gets copies the origin marked as shared or that are plainly static files.

Expired copies are kept for another day. They are served when the origin cannot be reached or answers with a 500, 502, 503 or 504, unless it said a copy must be revalidated. With `keep_pages` on, ordinary HTML that could not be cached is put aside for that case only, and only from visitors without cookies.

## The dashboard

The dashboard has its own port, on localhost by default. It shows each site, its health, traffic and recent requests, and can add, change or remove sites and clear the cache. Without an admin token it only answers to a localhost name, and the program refuses to open it to the network. With a token, the API needs it on every call. Changes must be sent as JSON.

| Endpoint | What it does |
|---|---|
| `GET /api/overview` | Everything the dashboard draws |
| `PUT /api/sites/{host}` | Add or change a site |
| `DELETE /api/sites/{host}` | Remove a site |
| `POST /api/purge` | Forget saved copies |

## Where data lives

- One JSON config file (`chudflare.json` by default), written with owner-only permissions. The signing secret for passes is generated on first run and saved in it. The keys are listed in `docs/SETTINGS.md`.
- Certificates are cached in a `certs` folder next to the config unless `cert_dir` says otherwise.
- Cache, rate limit counters, stats and health live in memory and are gone after a restart. Nothing is sent anywhere else.

## Build and deploy

`go build ./cmd/chudflare`. The only direct dependency is `golang.org/x/crypto`.

`deploy/up.sh` builds for the server's processor, copies the binary and a folder over SSH, installs the systemd unit under its own user, and swaps the site folder by moving a link so an update is all or nothing.

GitHub Actions runs `.github/workflows/test.yml` (layout check, formatting, vet, race tests, certificate test, deploy test) and `bench.yml` when the code changes.

The website is built with `python3 site/build.py` and published as static files with Wrangler, using `wrangler.jsonc`. A push does not deploy it.
