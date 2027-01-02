# Decan
Astrology app for iPhone, SwiftUI, no backend. "Decan" is a working name: not checked on the App Store yet. Bundle `com.nulljosh.decan`.

- `ios/App/Sky.swift`: the maths (planets, Moon, ascendant). `SkyTests` compares it with JPL Horizons, so change nothing there without running them.
- `Birth.swift`: birth details, chart, transits. The date picker edits a wall clock in UTC and `moment` turns it into the real instant in the birthplace's zone. Keep it that way or charts shift by hours.
- `Words.swift`: every reading, written by hand.
- `Wheel.swift`, `BirthForm.swift`, `DecanApp.swift`: the screens.
- The Mac destination exists so the tests run without a simulator. It is not a product.
- Glyphs end in U+FE0E so they never turn into emoji.

App Store: guideline 4.3(b) names fortune telling as a full category. The pitch has to be the real sky and the privacy, not daily horoscopes.
