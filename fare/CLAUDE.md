# Fare

Compass Card balance app. `apple/` (SwiftUI, iOS and Mac), `android/`, `linux/` (GTK), `fare.py` (CLI, TUI, web),
`shared/` (the page readers and the feature list every port uses), `brand/`.

## Rules
- compasscard.ca sits behind Imperva. Never script past its check and never hit it with plain HTTP clients
  (curl gets a challenge page and may make the check appear for the owner). Read through a real browser session.
- A feature in `shared/features.json` may `tap` only to open a flow. Anything that acts at once is `show`
  (scrolled to). Never click confirm, remove, report or replace from code. `test.mjs` checks this.
- labs is public: made-up balances and dates only, no card digits, no screenshots of the real account.
- Plain wrappers on Android and Linux, not KMP: there is nothing to share but `shared/`.

## Screenshots
- Apple: debug builds take `-fixture` (made-up card), `-low`, `-dark`.
- Linux `--fixture`, Android `--ez fixture true`. `.github/workflows/fare-ci.yml` shoots and records both.
