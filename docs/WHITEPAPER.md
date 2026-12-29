# How Yoho works

![How Yoho works](architecture.svg)

## Why

The quickest way to understand a database is to build a small one and break it.

## The log

Every write adds one line to the end of a file: a checksum, then each key with its
document as JSON, a tab apart. A delete is a document of `null`. Nothing already
written is changed.

```
9a1c33d0	["josh", {"name": "Joshua"}]
```

That makes writing fast and recovery simple. Opening the database reads the file
from the top, and the last line for each key wins.

## Surviving a crash

A write counts only once `put` returns, and by then it is on the disk. On a Mac
that takes `F_FULLFSYNC`, because plain `fsync` stops at the drive's own cache.

A crash in the middle of a write leaves a broken last line. Its checksum does not
match, so opening cuts it off. It was never confirmed.

A broken line anywhere else was confirmed once, so the disk or the file is at
fault. Yoho stops with an error and changes nothing.

Writers that arrive while the drive is busy wait together, and the next wait
covers all of them. When others were writing a moment ago, Yoho gives them a few
thousandths of a second to join. This is group commit. Nobody can read a write until it is on
disk, and reading never waits for the drive.

If a write fails, even from Ctrl-C, the database closes itself. Writing more after
a broken line would damage the middle of the file.

## All or nothing

`put_all` writes several documents as one line with one checksum. The line is whole
or it is cut, so there is no in between. That is the whole transaction system.

## Compaction

Old versions pile up. Compaction copies the live documents to a new file and
renames it over the old one. A rename is all or nothing, so a crash leaves
either the old log or the new one.

## Memory

RAM holds each key with the position and length of its newest document. `get` reads
just that from disk. The documents can be far bigger than memory, as long as
the keys fit. This is the idea behind Bitcask.

## Indexes

Name the fields you search and Yoho keeps a list, in memory, of which keys hold
which value. A list is filed under each of its items. The index is rebuilt from
the log on open, so it cannot disagree with the disk.

## Queries

The text becomes a row of steps. Documents flow through one at a time, so
`limit 5` stops reading after the fifth match. When a test is `field = "text"`,
Yoho looks for those bytes in the stored line first and parses only the documents
that hold them. If the first step is a `where` with
no `or` that tests `_key` or an indexed field, only those documents are read. That
is the whole planner. The [language](QUERY.md) has its own page.

## Sharing

A lock file keeps a second process out, because opening could cut off a line the
first one is still writing. Threads can share one database.

## Speed

From `tools/bench.py` on a shared iMac: macOS 13, a Fusion Drive, 20,000 small
documents, every engine told to wait for the drive on each commit. The drive's speed
varied about tenfold between runs, so compare along a row, not with another run.

| Per second | Yoho | SQLite | MongoDB |
|---|---|---|---|
| Load, 1,000 per commit | 34,899 | 48,644 | 36,337 |
| Write, one per commit | 50 | 56 | 55 |
| Write, 8 threads at once | 455 | 46 | 274 |
| Read by key | 147,486 | 99,638 | 2,070 |
| Scan for a match | 286,926 | 1,862,503 | 2,257,245 |
| Open, ms | 25 | 0.6 | 6.8 |

One writer is held back by the drive, whatever the database. With eight, what
counts is how well they share its waits, which is group commit. Reads by key
stay inside one Python process, with no SQL to plan and no server to ask. Scans
and opening are where Python costs the most.

## Why Python, and when not

The same log was read by a small Rust program doing the same work: check, parse,
index, read by key, scan. On one machine Rust read about 2.7 times as many keys a
second, scanned about 3 times as fast and opened about 1.4 times as fast. Writing
would not change, because the drive decides it. C and C++ would land near Rust.

Yoho stays in Python for now. It is one file anyone can read, it installs by being
copied and the browser demo runs it as is. If speed becomes the point, the core
moves to Rust, which keeps memory mistakes out of a program that guards data.

## Limits

Keys and indexes must fit in memory. Opening reads the whole log. Checksums are
checked on open, not on every read. A query without an index reads every document.

## The road not taken

A B-tree keeps data sorted on disk. It reads ranges well and needs no replay,
but updates pages in place, which makes crash safety harder. Building both and
timing them is the last step.
