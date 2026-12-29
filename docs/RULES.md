# Rules

What a change has to keep true. The reasons are in [SOUL.md](SOUL.md).

## Data

1. A write is on disk before it returns.
2. Old bytes never change. News is a new line.
3. Every line carries a checksum.
4. Writes made together land together or not at all.
5. Only an unfinished last line may be cut. Other damage stops with an error.

## The language

1. It reads in the order it runs.
2. Asking never changes data.
3. Text from other people comes in by name, never pasted into the sentence.
4. The same answer with or without an index.
5. A new word has to earn its place, and has to sound like English.

## Code

1. Rust, with as few crates as will do.
2. A few short files in `src/`, readable in an afternoon.
3. Every promise has a test in `tests/promises.rs` that tries to break it.
4. No speed claim without a number from `bench/`.

## Repo

1. The root holds `README.md`, `LICENSE`, `CLAUDE.md`, `Cargo.toml`, `Cargo.lock` and folders. CI fails otherwise.
2. One step of [the roadmap](ROADMAP.md) per change.
