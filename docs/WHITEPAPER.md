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

That makes writing fast and recovery simple. Reading the file from the top, the
last line for each key wins.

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

## Opening

`close()` leaves a hash table of the index beside the log. The next open reads
neither: a key is looked up in the table where it lies, and its record is checked
against its own checksum before it is returned. The first write or search checks
the whole log and builds the index in memory. So nothing unchecked is ever handed
out, and nothing is added to a damaged log. The table is used only if the log is
the same file, the same length and unchanged since. Otherwise, as after a crash,
the log is read from the top.

## Sharing

A lock file keeps a second process out, because opening could cut off a line the
first one is still writing. Threads can share one database.

## Speed

From `tools/bench.py` on a GitHub Ubuntu runner: Python 3.13, SQLite 3.45, MongoDB 8,
20,000 small documents, every engine told to wait for the drive on each commit.
The `bench` workflow reruns it.

| Per second | Yoho | SQLite | MongoDB |
|---|---|---|---|
| Load, 1,000 per commit | 380,740 | 331,653 | 233,665 |
| Write, one per commit | 6,626 | 4,585 | 4,266 |
| Write, 8 threads at once | 3,470 | 730 | 3,797 |
| Read by key | 373,785 | 239,263 | 6,649 |
| Scan for a match | 9,823,791 | 3,913,521 | 6,795,891 |
| Open, ms | 1.7 | 0.3 | 3.1 |

Yoho leads on loading, single writes, reading by key and counting matches. Writes swing
from run to run: MongoDB was a little ahead with 8 threads here and behind in others, and
SQLite has loaded faster in one. SQLite opens first, because Yoho checks the whole log
before trusting it.

The open row is after a clean `close()`, which leaves a sorted copy of the index beside
the log. It is used only if the log's checksum still matches. After a crash, or if the
copy is missing, Yoho reads the whole log, which takes about eight times as long.

The scan row counts the documents whose text field equals a value, five times over.
Yoho looks for the bytes in compiled code, with no Python step per document, and keeps
the record positions until the next write. So the first count after a write is slower,
and nested or escaped documents are still unpacked and checked.

## Why Python, and when not

The same log was read by a small Rust program doing the same work: check, parse,
index, read by key, scan. On one machine Rust read about 2.7 times as many keys a
second, scanned about 3 times as fast and opened about 1.4 times as fast. Writing
would not change, because the drive decides it. C and C++ would land near Rust.

Yoho stays in Python for now. It is one file anyone can read, it installs by being
copied and the browser demo runs it as is. If speed becomes the point, the core
moves to Rust, which keeps memory mistakes out of a program that guards data.

## Limits

Keys and indexes must fit in memory. After a crash, opening reads the whole log.
A query without an index reads every document.

## The road not taken

A B-tree keeps data sorted on disk. It reads ranges well and needs no replay,
but updates pages in place, which makes crash safety harder. Building both and
timing them is the last step.
