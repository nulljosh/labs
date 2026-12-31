# chudflare

One Go binary in front of your own server. Code in `cmd/chudflare`, website in `site/`.

## Commands
- Build: `go build ./cmd/chudflare`
- Test: `go test ./...`, `test/https.sh`, `test/layout.sh`. `test/deploy.sh` runs in CI only.
- Site: `python3 site/build.py`, then `wrangler deploy`. A push deploys nothing.
- README GIFs: `uv run --with playwright --with pillow python tools/gifs.py`

## Traps
- A cached page must never reach the wrong visitor. Any caching change gets a test in `hardening_test.go`.
- Only the loop in `autotls.go` may ask for a certificate, never a visitor: Let's Encrypt allows a few tries an hour.
- `site/*.html` and `cmd/chudflare/web/face-*.svg` are built. Edit `site/build.py`, not the output.
- Benchmarks run in CI, not on the 8 GB iMac.

## Rules
- White and cool greys. Red means over, green means back, nothing else gets colour.
- Scanlines only in the footer.
- The root holds README, LICENSE, CLAUDE.md and files a tool reads there. Everything else goes in a folder.
