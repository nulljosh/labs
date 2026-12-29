<img src="docs/demo.gif" alt="Yoho in the browser: each write adds a line, a query answers, a crash is repaired">

A small document database with its own query language. Every write is a new line at the end of a log, so nothing already saved is ever touched.

Named after Yoho National Park in BC, where the Burgess Shale has kept what landed in it for half a billion years.

```python
from yoho import DB

db = DB("apps.log", indexes=("author",))
db.put("josh", {"name": "Joshua"})
db.put_all({"nimble": {"kind": "web", "author": "josh"},   # all or nothing
            "pan": {"kind": "ios", "author": "josh"}})

db.get("pan")
db.query("where name = $who | <- author | sort kind", who="Joshua")
db.put("pan", None)  # delete
db.compact()
```

## Features

- **Durable.** A write is on disk before it returns, on a Mac too.
- **Crash safe.** Every line has a checksum, and writes made together land together.
- **Easy to ask.** Queries read top to bottom and follow links without joins.
- **Light.** Only keys and indexes live in memory.
- **Readable.** One file of Python, standard library only. The data is JSON.

## Install

Copy `src/yoho.py` next to your code. It needs Python 3.8 or newer on a Mac or Linux.

## Limits

One process at a time, though its threads can share. Keys must fit in memory, and opening reads the whole log. It is young, so keep a copy of anything you cannot lose.

## Build

`python3 tests/check.py` breaks every promise on purpose and prints `ok`. `python3 tools/bench.py` races it against SQLite.

## Docs

[Queries](docs/QUERY.md) · [How it works](docs/WHITEPAPER.md) · [Rules](docs/RULES.md) · [Soul](docs/SOUL.md) · [Roadmap](docs/ROADMAP.md)

MIT licensed.
