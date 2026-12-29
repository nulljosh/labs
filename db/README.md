# db

A small document database, built to understand how they work. It acts like MongoDB and stores everything in a log that only gets added to.

```python
from db import DB

db = DB("apps.log")
db.put("1", {"app": "nimble", "kind": "web"})
db.get("1")
db.find(kind="web")
db.put("1", None)  # delete
db.compact()
```

`python3 db.py` checks it.

## How it works

Every write is one line at the end of a file. Opening the database reads the file from the top and keeps the newest version of each document. A crash can only damage the last line, so that line is dropped.

The log keeps every old version, so it only grows. Compaction writes the live documents to a new file and renames it over the old one. A rename is all or nothing, so a crash leaves one good log.

## The other kinds

Key-value (Redis) is get and put by key. Document (MongoDB) can also search inside the values. Relational (SQLite, Postgres) has tables, joins and SQL, and is the best default for a real app. Graph (Neo4j) is for data that is mostly links. Underneath, most of them store data in a log (fast writes) or a B-tree (fast reads from disk).

## Steps

- [x] 1. Log and replay
- [x] 2. Compaction
- [ ] 3. Keep only file positions in memory, so the data can be bigger than RAM
- [ ] 4. Indexes, so `find` stops looking at everything
- [ ] 5. Transactions and a server
- [ ] 6. The same thing on a B-tree, then compare speed
