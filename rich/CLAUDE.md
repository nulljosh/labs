# How to Get Rich

SwiftUI, iPhone and iPad, no dependencies. Bundle `com.heyitsmejosh.rich`, home screen name "Get Rich". No App Store record yet.

- `ios/App/Plan.swift`: all the maths, Foundation only. `Plan` is the numbers, `Move` is one change, `Book` is both and is what gets saved (UserDefaults, key `book`).
- `HomeView.swift` is the date, chart and moves. `NumbersView.swift` is the first screen and the Edit sheet.
- Growth is after inflation, so every figure is in today's money. Cutting spending also lowers the target, which is why a dollar cut beats a dollar earned.
- `icon.svg` is the source for `AppIcon.icon/Assets/icon.png`: `rsvg-convert -w 1024`.
- The Mac Mini has no iOS simulator. `.github/workflows/rich-test.yml` runs the tests and uploads screenshots (`rich-shots`).
