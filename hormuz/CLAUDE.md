# Hormuz
v1.0.0

Strait of Hormuz status, oil price, and a long/short momentum read, `hormuz.jaybulb.com`. One static page + one Worker, no build step.

## Structure
- `web/index.html`: landing + app, single file, on the shared tokens with its own neutrals on top. Layout follows joshuatree.jaybulb.com (pill nav, scene card, centred headings); colour and type are `brand/BRAND.md`. Ships and WTI charts on canvas (no chart lib), Google Maps embed, dated story rows.
- `worker.js`: `/api/oil?range=5d|1mo|1y` proxies Yahoo Finance (CL=F) since it has no CORS, cached in KV 15min. `/api/status` computes open/closed from IMF PortWatch transit counts, cached in KV 1h. `node test_status.mjs` checks the threshold.
- Deploy: `npx wrangler deploy`.

## Gotchas
- Yahoo Finance has no CORS headers, so the browser can't hit it directly, worker.js proxies it server-side.
- Status was hardcoded open until 2026-09-20. The strait closed 2026-02-28 and the site said otherwise for months. Never hardcode it again.
- The story rows in `web/index.html` are written by hand. Check the news and update the last row on a refresh.
- PortWatch only sees ships with trackers on, and many tankers now run without. Copy says what trackers see, never how many get through. The yes/no stays computed.
- PortWatch dates are plain days: parse with `day()`, or they show a day early.
- PortWatch lags about a week. Closed = 7-day avg under 30% of 85/day (`CLOSED_RATIO` in worker.js).
