**Your server dies. Your pages don't.**

chudflare is one Go program that sits in front of your own server. It caches, rate limits, blocks bots, and keeps serving saved pages when the server goes down. It is one machine, not a global network, so a big flood still takes you down. Not affiliated with Cloudflare.

![Killing the server: the saved pages keep going out. Removing chudflare: it's so over.](docs/demo.gif)

![The dashboard going over and then back](docs/dashboard.gif)

## Run it

```sh
go build ./cmd/chudflare
./chudflare quick localhost:3000    # site on :8080, dashboard on 127.0.0.1:9090
./chudflare report access.log       # what bots cost you
```

## Put it on a server

```sh
deploy/up.sh root@203.0.113.5 example.com ./public you@example.com
```

Point the name at a Linux server first. The certificate is free from Let's Encrypt, and running this accepts their terms.

## More

[Settings](docs/SETTINGS.md) · [How it works](docs/architecture.svg) · [Why](docs/WHITEPAPER.md) · [Speed](docs/BENCHMARKS.md)

MIT
