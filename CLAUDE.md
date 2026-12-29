# Yoho

A small document database with its own query language. Why: `docs/SOUL.md`.

@docs/RULES.md

## Commands
- Check: `cargo test` (cargo is in `~/.cargo/bin`).
- Speed: `cargo run --release -p bench`. Publish only numbers from the `bench` workflow.
- Ship the site: `tools/deploy.sh`. A push alone deploys nothing.
- Terminal GIF: `python3 tools/gif.py`. Demo GIF: `tools/qa.py local <shots> docs/demo.gif`.
- Book: `docs/BOOK.md`, drawings in `tools/gen-book.py`, which writes `web/book/index.html`.
- Icon: `python3 tools/icon.py`, then copy `brand/icon.svg` to `web/icon.svg`.
- Font: `.venv/bin/python type/build_font.py web/fonts` (needs fonttools, skia-pathops, brotli).

## Traps
- One `DB` per log. `compact()` swaps the file, so the lock is `<path>.lock`.
- Rust's `sync_data` is already `F_FULLFSYNC` on a Mac.
- The `index` holds where a record sits inside its line, not where the line starts.
- The browser demo is the same crate built for wasm: the disk is `sys.rs`'s pretend one, and `Instant` panics there.
- Dropping a `DB` saves `<path>.idx`, a hash table read where it lies. Check each record before returning it, the whole log before adding to it; never write the table after a failed write.
