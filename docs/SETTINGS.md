# Settings

`./chudflare init` writes `chudflare.json`; `./chudflare run` reads it.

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
