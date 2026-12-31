#!/bin/sh
# Build the site and ship it to yoho.jaybulb.com.
set -e
cd "$(dirname "$0")/.."
PATH="$HOME/.cargo/bin:$PATH"
cargo test
python3 tools/gen-book.py
cargo build --release --target wasm32-unknown-unknown --lib
cp target/wasm32-unknown-unknown/release/yoho.wasm web/yoho.wasm
npx wrangler deploy -c tools/wrangler.jsonc
