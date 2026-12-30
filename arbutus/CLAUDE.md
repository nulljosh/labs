# Arbutus
Plant identifier. SwiftUI, iOS 27+ and Mac Catalyst, `xcodegen` from `project.yml`. No server, no accounts.

- Library: `Resources/Library/Library.json` plus one CC0 photo each (`SOURCES.md`). A scan that matches a library plant uses its written care, not the model's.
- App Store id 6854130299. Bundle id stays `com.nulljosh.frond` from the old name.
- The model never decides whether a plant is safe. `Sources/Poison.swift` does, and a miss means unknown.
- Apple's model always rated itself "low" confidence, so there is no confidence field.
- Debug screenshots: `-demo garden|empty|plant|scan|doctor|ask|light|welcome -photos <dir> [-photo <file>] [-dark YES]`.
- Personal photos stay out of the repo.
- UI tests are the separate `ArbutusUI` scheme, iOS simulator only: on a Mac they prompt for a password.
- Photo diagnosis was tried and dropped: the model called obvious brown spots healthy. Watering days and symptoms are fixed tables in `Sources/Advice.swift`.
- Model check: compile `Sources/Plant.swift` + `Sources/Poison.swift` with a small `main.swift` using `xcrun swiftc -target arm64-apple-macos27.0`.
- Images for the model must be 8-bit (`preferredRange = .standard`). iPhones draw 16-bit by default and the model then hallucinates. The Mac never showed it.
- `web/` is the landing page. Screenshots in it use only CC photos, credited in the footer. Never our own photos.
- Icon: edit `brand/make.py` and run it; it writes `icon.svg`, the 1024 PNG and `Resources/AppIcon.icon`.
