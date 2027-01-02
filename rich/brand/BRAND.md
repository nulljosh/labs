# Rich: brand kit and design system

A page-a-day calendar with a smiling coin on it. Try the tip, get the coin.

## The mark
- **Icon:** a wall calendar page with a gold coin on it. The coin has a face. No dollar sign, no words.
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

Green is for pictures and actions. Gold only ever means a coin you earned. Nothing is red.

## Type
The system font. The picture is the biggest thing on a page, then the title, then one line.

## Icons
One picture per tip, outline style, in the accent. SF Symbols in the app, Lucide on the site, because Apple doesn't allow SF Symbols on the web. Every button with no words has a spoken label.

## Space and shape
Space is 4, 8, 12, 16, 24, 32 or 48. Radii are 28 for cards, 20 for lists, 12 for fields, and capsules for buttons. Controls are 48 points tall on the web and at least 44 in the app.

## Motion
The page tears off and falls in under half a second, and the coin stamps down in 0.2. Both become a fade or nothing with Reduce Motion.

## Voice
Short, plain and a bit cheeky. "Flip free stuff", "Fire the 2% guy". One line per tip, 65 characters at most. Never promise anyone will get rich.

`tokens.css` holds all of this for the web. The app uses system colours plus `AccentColor` in the asset catalogue.
