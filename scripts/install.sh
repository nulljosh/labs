#!/bin/sh
# Builds Tweets.app into /Applications (or ~/Applications). Your own tweets: put tweets.json in the repo folder first.
set -eu
cd "$(dirname "$0")/.."
command -v node >/dev/null || { echo "tweets: install Node first (nodejs.org)"; exit 1; }
command -v swiftc >/dev/null || { echo "tweets: run xcode-select --install first"; exit 1; }
T=$(mktemp -d)
trap 'rm -rf "${T:?}"' EXIT
[ ! -f tweets.json ] || node src/build.mjs tweets.json "$T/mine.html"   # bad data stops here, before anything changes
APP="$T/Tweets.app/Contents"
mkdir -p "$APP/MacOS" "$APP/Resources" "$T/icon.iconset"
node src/build.mjs src/sample.json "$APP/Resources/index.html"
swiftc -O brand/icon.swift -o "$T/icon"
for s in 16 32 128 256 512; do
  "$T/icon" "$T/icon.iconset/icon_${s}x${s}.png" $s mac
  "$T/icon" "$T/icon.iconset/icon_${s}x${s}@2x.png" $((s * 2)) mac
done
iconutil -c icns "$T/icon.iconset" -o "$APP/Resources/Tweets.icns"
swiftc -O app/main.swift -o "$APP/MacOS/Tweets"
cp app/Info.plist "$APP/Info.plist"
codesign -f -s - -o runtime "$T/Tweets.app"
DEST=/Applications; [ -w "$DEST" ] || DEST="$HOME/Applications"; mkdir -p "$DEST"
if [ -f "$T/mine.html" ]; then
  mkdir -p "$HOME/Library/Application Support/Tweets"
  cp "$T/mine.html" "$HOME/Library/Application Support/Tweets/index.html"
fi
WAS=""; if pgrep -f "$DEST/Tweets.app/Contents/MacOS/Tweets" >/dev/null; then WAS=1; pkill -f "$DEST/Tweets.app/Contents/MacOS/Tweets"; fi
rm -rf "${DEST:?}/Tweets.app.new"; cp -R "$T/Tweets.app" "$DEST/Tweets.app.new"
rm -rf "${DEST:?}/Tweets.app"; mv "$DEST/Tweets.app.new" "$DEST/Tweets.app"
[ -z "$WAS" ] || open "$DEST/Tweets.app"
echo "Installed $DEST/Tweets.app"
