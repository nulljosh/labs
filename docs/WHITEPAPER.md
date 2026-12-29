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
20,000 small documents, every engine told to wait for the drive on each commit. Each number is the middle of
five rounds.
The `bench` workflow reruns it.

| Per second | Yoho | SQLite | MongoDB |
|---|---|---|---|
| Load, 1,000 per commit | 666,156 | 341,878 | 273,173 |
| Write, one per commit | 3,689 | 4,140 | 2,908 |
| Write, 8 threads at once | 16,036 | 7,649 | 5,343 |
| Read by key | 368,596 | 191,991 | 6,727 |
| Scan for a match | 12,692,580 | 5,447,271 | 7,756,018 |
| Open, ms | 0.2 | 0.4 | 3.1 |

Yoho leads on loading, eight writers at once, reading by key, counting matches and
opening. With one writer SQLite was ahead in this run, by about a tenth, and level in
another run of the same engine. Writes swing from run to run. SQLite's threads share one
connection here, which is its quickest way to take many writers.

The open row is the time to open and read one document after a clean `close()`. The
first write or search after it also checks the log and loads the index, so it takes
longer. After a crash, or if the saved index is missing, Yoho reads the whole log.

The scan row counts the documents whose text field equals a value, five times over.
Yoho looks for the bytes in compiled code, with no Python step per document, and keeps
the record positions until the next write. So the first count after a write is slower,
and nested or escaped documents are still unpacked and checked.

## Why Python, and when not

An early version was raced against a small Rust program doing the same work, and Rust
was quicker at reading and scanning. Yoho has since moved its scan into compiled code,
so those figures no longer hold. Writing would not change, because the drive decides
it. C and C++ would land near Rust.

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
