#!/bin/sh
# Build the site and ship it to shale.jaybulb.com.
set -e
cd "$(dirname "$0")"
python3 shale.py
python3 tools/gen-book.py
cp shale.py web/shale.py
npx wrangler pages deploy web --project-name shale --branch main --commit-dirty=true
