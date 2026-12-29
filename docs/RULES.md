# Rules

What a change has to keep true. The reasons are in [SOUL.md](SOUL.md).

## Data

1. A write is on disk before it returns.
2. Old bytes never change. News is a new line.
3. Every line carries a checksum.
4. Writes made together land together or not at all.
5. Only an unfinished last line may be cut. Other damage stops with an error.

## Queries

1. They read in the order they run.
2. They never change data.
3. Values come in by name, never pasted into the text.
4. The same answer with or without an index.
5. A new word has to earn its place.

## Code

1. Standard library only.
2. The database is one file, `src/yoho.py`, short enough to read before lunch.
3. Every promise has a check in `tests/check.py` that tries to break it.
4. No speed claim without a number from `tools/bench.py`.

## Repo

1. The root holds `README.md`, `LICENSE`, `CLAUDE.md` and folders. CI fails otherwise.
2. One step of [the roadmap](ROADMAP.md) per change.
