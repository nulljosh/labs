#!/bin/sh
# Builds a test copy of the app and tries to break it. usage: sh scripts/qa.sh [out-folder]
set -eu
cd "$(dirname "$0")/.."
OUT=${1:-$(mktemp -d)}; mkdir -p "$OUT"; : > "$OUT/log"
node --test test/*.test.mjs
APP="$OUT/Tweets.app/Contents"; mkdir -p "$APP/MacOS" "$APP/Resources"
node src/build.mjs src/sample.json "$APP/Resources/index.html"
swiftc -D QA app/main.swift -o "$APP/MacOS/Tweets"
sed 's/com.jaybulb.tweets</com.jaybulb.tweets.qa</' app/Info.plist > "$APP/Info.plist"
codesign -f -s - "$OUT/Tweets.app"
node test/fixtures.mjs "$OUT"
[ ! -f tweets.json ] || node src/build.mjs tweets.json "$OUT/mine.html"
run() {  # name page [env...]
  name=$1; page=$2; shift 2
  echo "== $name" >> "$OUT/log"
  env "$@" TWEETS_PAGE="$page" TWEETS_SNAP="$OUT/$name" TWEETS_JS="$(cat test/qa.js)" TWEETS_LATE="$(cat test/late.js)" "$APP/MacOS/Tweets" >> "$OUT/log" 2>&1 || echo "FAIL app exited with $?" >> "$OUT/log"
}
RUNS=0
for p in mine hostile empty one big broken; do [ -f "$OUT/$p.html" ] || continue; run $p "$OUT/$p.html"; RUNS=$((RUNS + 1)); done
run light "" TWEETS_LIGHT=1; run narrow "" TWEETS_WIDTH=760; run crash "" TWEETS_CRASH=1; RUNS=$((RUNS + 3))
cat "$OUT/log"
FAILS=$(grep -c '^FAIL' "$OUT/log" || true); DONE=$(grep -c '^DONE' "$OUT/log" || true)
echo "$(grep -c '^PASS' "$OUT/log") passed, $FAILS failed, $DONE of $RUNS runs finished"
[ "$FAILS" = 0 ] && [ "$DONE" = "$RUNS" ]
