# Hormuz Technical Whitepaper

**v1.0.0** | September 2026

Oil markets move on one headline: the Strait of Hormuz is about to close.
For forty years it never did. On February 28, 2026 it did. Hormuz puts the
map, the price, and the real ship count on one page, so you can check the
headline in five seconds instead of believing it.
Live at [hormuz.jaybulb.com](https://hormuz.jaybulb.com).

## The mechanic

A live Google Maps embed centers on the strait itself, 26.5667°N 56.25°E,
because a status claim about a place should show the place. Above it, the
headline reads open or closed, over 85 tiles, one per ship on a normal day. The Worker computes it from IMF PortWatch
daily transit counts: a 7-day average under 30% of the pre-crisis 85 ships a
day reads closed. It used to be hardcoded open. That stopped being true.
PortWatch runs about a week behind, so the headline confirms a closure. It does
not break the news.

Below that, WTI crude (`CL=F`), fetched from Yahoo Finance's chart API.
Yahoo sets no CORS header, so the browser can't call it directly, a
Cloudflare Worker proxies the request server-side and caches the response in
KV for 15 minutes, which keeps the page fast and keeps Yahoo from seeing
every visitor's IP. The chart itself is drawn straight to a `<canvas>`, no
charting library, because a line and a gradient fill is a hundred lines of
code, not a dependency.

A long/short read comes off the same data: percent change from the first to
the last point in the visible range. Up favors long, down favors short. It's
trend-following, not a Hormuz call, and the page says so.

Underneath, dated rows tell the story: why the threat went unfired for forty
years, what changed in 2026, and how war-risk insurance keeps ships away.

## Design

Laid out like joshuatree.jaybulb.com, in Hormuz's own colours and the system
font, light and dark. The answer and the price are the two things a visitor is
here for, so they're the largest text on the page.

## Security / Privacy

No accounts, no client-side secrets. The Worker holds no API key, Yahoo's
chart endpoint and PortWatch's ArcGIS endpoint are both public and keyless. Cached responses in KV carry no
per-visitor data, only the shared oil-price series.

## License

MIT 2026, Joshua Trommel
