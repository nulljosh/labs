# Fare

Your transit card at a glance. One number, big, and the button that tops it up.

It takes after compasscard.ca so it feels like your card. It is not TransLink's: its own name and
mark, never their logo or font files, and every screen set says it is unofficial.

## Mark
A white transit card tapping, on a blue to navy tile. `apple/AppIcon.icon` is the app icon, `icon.svg`
the flat copy, `brand/mark.svg` the one-ink glyph.

## Colour
| Token | Hex | Use |
|---|---|---|
| blue | #005daa | card face, buttons, accent in light |
| bright | #009ddc | accent in dark (too light for small text on white) |
| yellow | #fcf042 | the strip at the foot of the card, never text |
| grey | #575759 | secondary text |
| low | #b85400 | under $5, always with words beside it |

Flat colour, no gradients. Every value is in `tokens.css`; the Swift copy is `apple/Sources/Theme.swift`.

## Type
The system font (San Francisco on Apple). Large title 34, title 22, body 17, subhead 15, footnote 13. The
balance is 56, rounded, tabular figures. All scale with Dynamic Type.

## Layout
8 point grid: 4, 8, 12, 16, 24, 32, 48. Corners 8, controls 48 high.

## Words
The site's own: Add value, Stored value, Load a new pass, AutoLoad. Plain and short.
