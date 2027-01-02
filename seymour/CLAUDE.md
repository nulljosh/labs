# Seymour
Astrology for iPhone, SwiftUI, no backend, plus a site at seymour.jaybulb.com. Pictures first, as few words as possible. Named after Mount Seymour, above Vancouver, and because it says "see more". Was Decan for a day. On the App Store as Seymour Astrology (id 6855370023). Bundle `com.nulljosh.seymour`.

## App (`ios/App`)
- `Sky.swift`: the maths (planets, Moon, ascendant). `SkyTests` compares it with JPL Horizons, so run them after any change.
- `Birth.swift`: birth details, chart, transits. The date picker edits a wall clock in UTC and `moment` turns it into the real instant in the birthplace's zone. Keep it that way or charts shift by hours.
- `Words.swift`: every reading, written by hand, about three words each. `web/home.js` has a copy of the Sun, Moon and Rising lines.
- `Art.swift`: the pictures, cards, colours, spacing. `Wheel.swift`, `BirthForm.swift`, `SeymourApp.swift`: the screens.
- The Mac destination exists so the tests run without a simulator. It is not a product.
- In asset catalogs write alpha as `1.000`. A bare `"1"` is read as 1/255 and the colour vanishes.

## Art
- `scripts/make_icon.py` draws the icon everywhere. `scripts/make_art.py` cuts the figures and planets and lists every source. All public domain. Rules in `brand/BRAND.md`.
- One sign appears once per screen outside the wheel: group its planets under it.

## Site (`web/`)
- `sky.js` is a port of `Sky.swift`: change both together, then `node --test web.test.mjs`. `home.js` draws tonight's Moon and the live chart.
- Deploy: `npx wrangler deploy`. A push deploys nothing.

## App Store
Record 6855370023, free, every country but China. 1.0 build 1 sent for review 2027-01-02; `asc versions list --app 6855370023` is the truth. Words in `store/listing.md`, pictures in `store/shots/` (made from `store/pictures.html`). Build: `asc xcode archive`, then `asc xcode export` with `ios/ExportOptions.plist`.

Guideline 4.3(b) names fortune telling as a full category. The pitch is the real sky, the star maps and the privacy, never daily horoscopes.
