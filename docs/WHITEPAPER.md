# Shale

## Why

The quickest way to understand a database is to build a small one and break it.

## The log

Every write adds one line to the end of a file: the key and the document, as JSON.
A delete is a line with no document. Nothing already written is changed.

That makes writing fast and recovery simple. Opening the database reads the file
from the top, and the last line for each key wins.

## Surviving a crash

A write counts only once `put` returns, and by then it is on the disk. On a Mac
that takes `F_FULLFSYNC`, because plain `fsync` stops at the drive's own cache.

A crash in the middle of a write leaves a line with no ending. It was never
confirmed, so opening the database cuts it off.

If a write fails, the database closes itself. Writing more after a broken line
would damage the middle of the file.

## Compaction

Old versions pile up. Compaction copies the live documents to a new file and
renames it over the old one. A rename is all or nothing, so a crash leaves
either the old log or the new one.

## Memory

RAM holds each key with the position and length of its newest line. `get` reads
that one line from disk. The documents can be far bigger than memory, as long as
the keys fit. This is the idea behind Bitcask.

## Indexes

Finding by a field used to read every document. Name the fields you search and
Shale keeps a list, in memory, of which keys hold which value. `find` then reads
only those. The list is rebuilt from the log on open, so it can never disagree
with what is on disk, and there is no second file to protect.

## Limits

One process at a time, and a second one is refused: opening cuts off an
unfinished last line, which could be one the first is still writing. `find` on a field without an index reads every
document. There are no transactions.
Opening takes longer as the log grows. The roadmap takes these one at a time.

## The road not taken

A B-tree keeps data sorted on disk. It reads ranges well and needs no replay,
but updates pages in place, which makes crash safety harder. Building both and
timing them is the last step.
