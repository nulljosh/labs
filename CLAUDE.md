# Shale

A small document database. All of it is `shale.py`, standard library only.
Read `docs/SOUL.md` before changing behaviour.

## Commands
- Check: `python3 shale.py`. It must print `ok`.
- Ship the site: `tools/deploy.sh`. A push alone deploys nothing.

## Rules
- Never trade crash safety for speed.
- One `docs/ROADMAP.md` step per change, explained in plain words in `docs/WHITEPAPER.md`.
- Every new promise gets a check in `_check()` that breaks it on purpose.
- No speed claims without a benchmark in the repo.

## Traps
- One `DB` per log: `close()` before reopening. `compact()` swaps the file, so the lock is `<path>.lock`.
- On a Mac `fsync` is not enough; `_sync` uses `F_FULLFSYNC`.
- `web/demo.js` runs `shale.py` in Pyodide, where `fcntl` is missing.
- Book text is `book/book.md`; `web/book/index.html` is generated from it.
