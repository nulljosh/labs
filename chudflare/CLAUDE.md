# chudflare

Go, standard library only. A folder in labs until it has a live domain.

- `proxy.go` request path, `cache.go` saved copies, `guard.go` rules, limits and the check, `admin.go` dashboard API, `report.go` bot cost report, `web/` pages.
- Test with `go test ./...`. Benchmarks run in CI (`chudflare-bench.yml`), not on the 8 GB iMac.
- A cached page must never reach the wrong visitor. Any caching change gets a test in `hardening_test.go`.
- White and cool greys. Colour only for over (red) and back (green).
- `STRATEGY.md` is local and gitignored: the repo is public.
