# Rich

A page-a-day calendar of money tips. SwiftUI, iPhone, iPad and Mac, no dependencies. Bundle `com.heyitsmejosh.rich`. Started as "How to Get Rich". No App Store record yet.

**Not an accounting app.** No calculators, no budgeting, no job advice. Tips have some cheek, and every one is a picture, a title and one line.

- `web/tips.json`: every tip, shared by the app and the site. `symbol` is the SF Symbol (app), `icon` is the Lucide one (site, in `web/icons.svg`). SF Symbols can't be used on the web.
- The day's tip is `day * 27 % 64` from 2027-01-01, in `ios/App/Tips.swift` and `web/tips.js`. Both test files check the same dates.
- `ios/App`: `TodayView` (the calendar), `ListViews` (topics, rows, coins), `Reminder` (30 mornings of local notifications).
- In a colour file write alpha as `1.000`. `1` means 1 out of 255 and the colour is invisible.
- The Mac app is target `RichMac`, same sources and bundle id. What differs is in `Platform.swift`: colours, and a sidebar instead of tabs.
- `icon.svg` is the source for `AppIcon.icon/Assets/icon.png`: `rsvg-convert -w 1024`.
- `.github/workflows/rich-test.yml` films the walk-through test and uploads it with the pictures (`rich-shots`).
- Site: `npx wrangler@4 deploy` here. `web/tokens.css` is a copy of `brand/tokens.css`.
