# Benchmarks

One GitHub runner, 4 cores, everything on the same machine. `wrk` with 64 connections for 10 seconds. 28 December 2026, commit `cd23ae6b`. Runners differ, so compare rows within a run, not between runs. `bench/run.sh` repeats it all, and CI runs it on every push.

## Speed

| Server | 1 KB file, requests/s | p99 | 100 KB file, requests/s | p99 |
|---|---|---|---|---|
| chudflare | 131,852 | 2.02 ms | 50,693 | 5.43 ms |
| nginx | 155,519 | 2.79 ms | 48,236 | 3.80 ms |
| Varnish | 130,940 | 1.44 ms | 52,543 | 1.55 ms |
| Caddy, no cache | 35,471 | 6.11 ms | 18,037 | 8.81 ms |

About level with Varnish. nginx is still faster on small files, and both have steadier times on big ones. This is one run, so gaps of a few percent mean nothing.

## The server dies

Everything was fetched once, the server was killed, and 20 seconds passed.

| Server | Files with a 5 second life | Ordinary HTML page |
|---|---|---|
| chudflare | 200 | **200** |
| nginx | 200 | 502 |
| Varnish | 200 | 503 |
| Caddy, no cache | 502 | 502 |

The page is sent as `public, max-age=0, must-revalidate`, the way many static hosts send pages. chudflare ran with `keep_pages` on. nginx and Varnish followed their normal rules for that header, and both could be set up to ignore it.

Tried on five real sites too (jaybulb.com and its plank, pith, scold and bedtime pages): each home page was loaded once through chudflare, then its server was cut off. All five still answered 200 with the same bytes as before.

## The human check

| Check | Bytes downloaded |
|---|---|
| chudflare, the whole page, uncompressed | 17,059 |
| Cloudflare Turnstile, its first script only, compressed | 29,225 |

This compares size only. Turnstile looks at much more than a sum, and stops smarter bots.

## What this does not show

Cloudflare answers from hundreds of cities and absorbs huge floods. chudflare is one program on one machine, and does neither.
