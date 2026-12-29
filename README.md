<img src="icon.svg" width="80" height="80" alt="Shale icon">

![version](https://img.shields.io/badge/version-v0.3.0-blue) [![tests](https://github.com/nulljosh/shale/actions/workflows/test.yml/badge.svg)](https://github.com/nulljosh/shale/actions/workflows/test.yml) ![license](https://img.shields.io/badge/license-MIT-green)

**Try it: [shale.jaybulb.com](https://shale.jaybulb.com)**, with the [book](https://shale.jaybulb.com/book/) and [docs](https://shale.jaybulb.com/docs/).

A small document database, built to understand how they work. It behaves a bit like MongoDB and stores everything in a file that only gets added to.

Named after shale, the rock that builds up in layers and gets compacted. BC's Burgess Shale still shows what landed in it half a billion years ago.

```python
from shale import DB

db = DB("apps.log")
db.put("1", {"app": "nimble", "kind": "web"})
db.get("1")
db.find(kind="web")
db.put("1", None)  # delete
db.compact()
```

`python3 shale.py` checks it. Python only, nothing to install, Mac and Linux.

## Features

Writes are on disk before `put` returns, and a half-written last line is dropped on the next open. `compact()` throws away old versions without ever risking the good copy. Only file positions live in memory, so the documents can be bigger than RAM.

## How it works

![How Shale works](architecture.svg)

More in the [whitepaper](WHITEPAPER.md). What is next is in the [roadmap](roadmap.md).
