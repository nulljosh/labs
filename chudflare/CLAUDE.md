# chudflare

Go. Standard library plus `golang.org/x/crypto` for certificates, nothing else. A folder in labs until it has a live domain.

- `proxy.go` request path, `cache.go` saved copies, `guard.go` rules, limits and the check, `admin.go` dashboard API, `report.go` bot cost report, `folder.go` static sites, `autotls.go` certificates, `deploy/` server setup, `web/` pages.
- Live at chudflare.jaybulb.com: `python3 site/build.py`, then `wrangler deploy`. A push does not deploy.
- Only the loop in `autotls.go` may ask for a certificate, never a visitor: Let's Encrypt allows a few tries an hour.
- Test with `go test ./...`, then `test/https.sh` (fake Let's Encrypt). `test/deploy.sh` runs in CI only. Benchmarks run in CI (`chudflare-bench.yml`), not on the 8 GB iMac.
- A cached page must never reach the wrong visitor. Any caching change gets a test in `hardening_test.go`.
- White and cool greys. Colour only for over (red) and back (green).
- Scanlines only in the footer, never over the whole page.
- `STRATEGY.md` is local and gitignored: the repo is public.
