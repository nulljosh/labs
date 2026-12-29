# chudflare

It's over for your origin. We're so back.

Your server falls over, or gets hammered by bots, and you don't want a big company reading all your traffic to fix it. That's the gap.

chudflare is one Go program that sits in front of your own server. It caches, rate limits, blocks, and runs a small human check with no puzzles and no tracking. When your server dies it keeps serving the pages it saved. It also reads your access log and tells you what bots cost you.

It is not a global network. A large flood will still take you down.

![how it works](architecture.svg)

## Run it

```sh
go build -o chudflare .
./chudflare quick localhost:3000     # visitors :8080, dashboard 127.0.0.1:9090
./chudflare init && ./chudflare run  # same, from chudflare.json
./chudflare report access.log        # what bots cost you
go test ./...
```

## Settings

| Key | Meaning |
|---|---|
| `listen`, `tls_listen` | Where visitors connect. TLS needs `cert` and `key` on a site |
| `admin`, `admin_token` | Dashboard address. Off localhost it needs a token |
| `cache_mb` | Memory for saved copies |
| `trust_proxy` | Set when another proxy is in front |
| `host`, `origin` | A name, `*.name` or `*`, and the server behind it |
| `cache`, `default_ttl` | Save what the server allows; seconds for static files with no headers |
| `keep_pages` | Put HTML aside for when the server is down |
| `rate_limit` | Requests per minute per visitor |
| `under_attack` | Check every visitor first |
| `rules` | `allow`, `block` or `challenge` by ip, path, user agent or method |

Speed numbers: [BENCHMARKS.md](BENCHMARKS.md).
