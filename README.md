<img src="web/og.png" alt="Yoho, a database you can read">

A small document database in one Python file. Every write is a new line at the end of a log, and nothing already written is changed.

Named after Yoho National Park in BC, where the Burgess Shale has kept what landed in it for half a billion years.

```python
from yoho import DB

db = DB("apps.log")
db.put("1", {"app": "nimble", "kind": "web"})
db.get("1")
db.find(kind="web")  # DB("apps.log", indexes=("kind",)) makes this fast
db.put("1", None)  # delete
db.compact()
```

## Features

- **Durable.** A write is on disk before `put` returns.
- **Crash safe.** A half-written last line is dropped on the next open, and compaction swaps in the new file all at once.
- **Light.** Only keys and file positions live in memory, so documents can be bigger than RAM.
- **Plain.** The data is JSON lines. The code is standard library only.

## Install

Copy `yoho.py` next to your code. It needs Python 3 on a Mac or Linux. `python3 yoho.py` checks it.

## Limits

One process at a time, `find` reads every document unless the field is indexed, and there are no transactions yet. It is for learning, so keep your real data somewhere else.

## Docs

[Soul](docs/SOUL.md) · [How it works](docs/WHITEPAPER.md) · [Roadmap](docs/ROADMAP.md)

MIT licensed.
