<img src="docs/talk.gif" alt="Typing plain English sentences into Yoho and getting documents back">

A small document database you talk to in plain English. Every write is a new line at the end of a file, so nothing already saved is ever touched.

```text
$ yoho apps.log save pan with kind ios and stars 5
done
$ yoho apps.log count where stars over 3
1
```

## What it does

| Say | Get |
|---|---|
| `save pan with kind ios and stars 5` | a saved document |
| `change pan with stars 4` | that field changed, the rest kept |
| `where stars over 3 sort by stars highest first` | matches, best first |
| `get ada, linked by author` | everything that points at Ada |
| `count where kind is ios` | a number |
| `forget where stars under 2` | gone |
| `tidy up` | a smaller file |

A write is on disk before it returns, on a Mac too. Every line has a checksum, and writes made together land together. Written in Rust.

<img src="docs/demo.gif" alt="Yoho in the browser: each write adds a line, a crash is repaired, tidying drops old lines">

## Install

```sh
cargo install --git https://github.com/nulljosh/labs yoho
```

In Rust code:

```rust
let db = yoho::DB::open("apps.log")?;
db.tell("save pan with kind ios and stars 5")?;
println!("{}", db.ask("where kind is ios")?);
```

## Limits

One process at a time, though its threads can share. Names must fit in memory. It is young, so keep a copy of anything you cannot lose.

## Build

`cargo test` breaks every promise on purpose. `cargo run --release -p bench` races it against SQLite.

## Docs

[Language](docs/LANGUAGE.md) · [How it works](docs/WHITEPAPER.md) · [Rules](docs/RULES.md) · [Soul](docs/SOUL.md) · [Roadmap](docs/ROADMAP.md)

Apache 2.0 licensed.
