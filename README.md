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

## Host a site on your own server

```sh
deploy/up.sh root@203.0.113.5 example.com ./public you@example.com
```

Point the name at a Linux server first. The script copies the folder up, starts chudflare, and gets a free certificate from Let's Encrypt, whose terms you accept by running it. Run it again to update the site or add another one.

## Settings

| Key | Meaning |
|---|---|
| `listen`, `tls_listen` | Where visitors connect |
| `auto_tls`, `acme_email` | Get and renew certificates for every site listed by its full name |
| `cert`, `key` | Or bring your own, per site. Wildcards need this |
| `admin`, `admin_token` | Dashboard address. Off localhost it needs a token |
| `cache_mb` | Memory for saved copies |
| `trust_proxy` | Set when another proxy is in front |
| `host`, `origin` | A name, `*.name` or `*`, and the server behind it |
| `folder` | Instead of `origin`: serve this folder. Hidden files are never sent |
| `cache`, `default_ttl` | Save what the server allows; seconds for static files with no headers |
| `keep_pages` | Put HTML aside for when the server is down |
| `rate_limit` | Requests per minute per visitor |
| `under_attack` | Check every visitor first |
| `rules` | `allow`, `block` or `challenge` by ip, path, user agent or method |

Speed numbers: [BENCHMARKS.md](BENCHMARKS.md).
