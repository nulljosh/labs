# CI: iPhone and iPad screenshots and a short video of the debug build showing made-up numbers.
set -e
app=$1
mkdir -p shots
pick() { xcrun simctl list devices available | grep -m1 -oE "$1[^(]*\([0-9A-F-]{36}\)" | grep -oE '[0-9A-F-]{36}'; }
for kind in iPhone iPad; do
  id=$(pick "$kind")
  xcrun simctl boot "$id"
  xcrun simctl bootstatus "$id" -b >/dev/null
  xcrun simctl install "$id" "$app"
  shot() { name=$1; shift
    xcrun simctl launch --terminate-running-process "$id" com.nulljosh.fare -fixture "$@" >/dev/null
    sleep 8
    xcrun simctl io "$id" screenshot "shots/$kind-$name.png"
  }
  shot light
  shot dark -dark
  shot low -low
  shot large -UIPreferredContentSizeCategoryName UICTContentSizeCategoryAccessibilityL
  xcrun simctl io "$id" recordVideo --codec h264 -f "shots/$kind.mp4" &
  rec=$!
  sleep 2
  xcrun simctl launch --terminate-running-process "$id" com.nulljosh.fare -fixture >/dev/null
  sleep 6
  kill -INT $rec
  wait $rec || true
  xcrun simctl shutdown "$id"
done
