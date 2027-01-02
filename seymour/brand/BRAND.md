# Seymour brand kit

Seymour shows you the sky and then gets out of the way. Pictures first, a few words second.
The page version is `web/brand/index.html` (seymour.jaybulb.com/brand).

## Icon and mark
- A lion whose mane is the sun, with a crescent moon on its forehead: a sign, a star and the Moon in one face.
- `python3 scripts/make_icon.py` draws every copy. Change the drawing there, nowhere else.
- `mark.svg` is the one-ink version in `currentColor`. Clear space: one ray. Smallest size 24 px.
- No text on the icon. Never recolour the mane.

## Pictures
- Signs: the figures from Urania's Mirror, Sidney Hall, 1824, lifted off the paper. Always whole, never cropped, never flipped, never on white or cream.
- Planets and Moon: NASA photos cut to the globe. The Moon always shows its true phase for the date.
- `scripts/make_art.py` makes them all and lists every source. Everything is public domain.
- One sign appears once per screen outside the wheel. Group its planets under it instead of repeating it.

## Colour
| Role | Value |
|---|---|
| Accent: actions and the hard angles | `#ffb52e` sun |
| Text on accent | `#070e25` |
| Page, top to bottom | `#132a66` dusk to `#070e25` night |
| Cards and rows | `#182751`, solid, so a star never sits behind a word |
| Text | white, second line at 72 percent |

Dark only, because the sky is. The pictures bring the rest of the colour. No purple, beige or brown in the interface.

## Type and shape
- The system font. App: large title, title, headline, subheadline, caption, all Dynamic Type. Site: 96, 56, 28, 24, 22, 17, 15, 13.
- Space: 4, 8, 12, 16, 24, 32, 48, 64, 96.
- Corners: cards 28, small cards 20, controls fully round. Controls are 48 tall.

## Motion
A 0.3 second fade when the sign changes. Nothing loops.

## Words
"Read less. See more." Three words if three will do: "Mind meets dreams." "A patient heart." Plain, a little dry, never a prediction, never advice about health or money.
Degrees, houses and aspect names live one tap down.
