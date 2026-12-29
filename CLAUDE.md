# Yoho

A small document database with its own query language. Why: `docs/SOUL.md`.

@docs/RULES.md

## Commands
- Check: `python3 tests/check.py`. It must print `ok`.
- Speed: `python3 tools/bench.py`.
- Ship the site: `tools/deploy.sh`. A push alone deploys nothing.
- Icon: `python3 tools/icon.py`, then copy `brand/icon.svg` to `web/icon.svg`.
- Font: `.venv/bin/python type/build_font.py web/fonts` (needs fonttools, skia-pathops, brotli).

## Traps
- One `DB` per log: `close()` before reopening. `compact()` swaps the file, so the lock is `<path>.lock`.
- On a Mac `fsync` is not enough; `_sync` uses `F_FULLFSYNC`.
- The `index` holds where a record sits inside its line, not where the line starts.
- `web/demo.js` runs `src/yoho.py` in Pyodide, where `fcntl` is missing.
- `close()` saves `<path>.idx`, a hash table read where it lies. Check each record before returning it, the whole log before adding to it; never write the table after a failed write.
- Book text is `docs/BOOK.md`; `web/book/index.html` is generated from it.
