<img src="icon.svg" width="80" alt="Seymour icon">

![version](https://img.shields.io/badge/version-1.0-132a66) ![license](https://img.shields.io/badge/license-MIT-132a66)

Astrology for iPhone, from the real sky, in pictures. [seymour.jaybulb.com](https://seymour.jaybulb.com)

## Features
- **Today:** the Moon in its true phase, beside the sign it's in, and the one thing touching your chart most closely, in about three words
- **Chart:** your birth chart as a wheel of star map figures and planet photos. Tap a planet for its degrees, house and aspects
- Any day from 1800 to 2049, and it works without a birth time
- Planet positions are worked out on the phone and checked against NASA's
- No account, no ads, nothing collected

Named after Mount Seymour, above Vancouver. Say it out loud.

The figures are from Urania's Mirror, a box of star map cards engraved by Sidney Hall in 1824. The planets are NASA photos. All public domain.

## Build
```bash
cd ios && xcodegen generate && open Seymour.xcodeproj   # the app
node --test web.test.mjs                              # the site's sky maths
npx wrangler deploy                                   # the site
```

MIT, Joshua Trommel
