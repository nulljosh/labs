# How to Get Rich: brand kit and design system

The day you get rich is a day on the calendar, and it's smiling at you.

## The mark
- **Icon:** a wall calendar page with a gold coin where the date goes. The coin has a face. No dollar sign, no words.
- `../icon.svg` is the source. `../ios/App/AppIcon.icon` (Icon Composer) and `icon-1024.png` (no alpha) come from it.
- `mark.svg` is the coin's face in one ink, in `currentColor`. `../web/coin.svg` is the coin alone in full colour.
- Keep a clear space of a quarter of the mark's width. Smallest size is 16 px for the mark and 29 px for the icon.
- Don't tilt it, recolour the coin or give it a different expression.

## Colour
| Role | Light | Dark |
|---|---|---|
| Accent: actions, links, gains | `#0a7a3c` | `#30d158` |
| Text on the accent | `#ffffff` | `#000000` |
| Text | `#1d1d1f` | `#f5f5f7` |
| Quiet text | `#63636a` | `#a1a1a8` |
| Background, alternate | `#ffffff`, `#f5f5f7` | `#000000`, `#0d0d0f` |
| Card | `#ffffff` | `#1c1c1e` |
| Calendar binding | `#08713a` with white text | the same |
| Coin gold, art only | `#ffc928` to `#c87400` | the same |

Green means closer to rich. Nothing is ever red: a bad number gets a plain sentence about what to try.

## Type
The system font. Numbers that change use tabular figures. The date is always the biggest thing on the screen.

## Space and shape
Space is 4, 8, 12, 16, 24, 32 or 48. Radii are 28 for cards, 20 for lists, 12 for fields, and capsules for buttons. Controls are 48 points tall on the web and at least 44 in the app.

## Motion
0.2 second ease when the date moves. Off with Reduce Motion.

## Voice
Short and plain, to one person. "Get a roommate", "4 years sooner", "No date yet". Never promise anyone will get rich, and always say it's an estimate.

`tokens.css` holds all of this for the web. The app uses system colours plus `AccentColor` in the asset catalogue.
