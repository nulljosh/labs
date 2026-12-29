#!/bin/sh
# Build the site and ship it to yoho.jaybulb.com.
set -e
cd "$(dirname "$0")/.."
python3 tests/check.py
python3 tools/gen-book.py
cp src/yoho.py web/yoho.py
npx wrangler deploy -c tools/wrangler.jsonc
