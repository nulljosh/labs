<img src="icon.svg" width="80" alt="">

Your Compass Card balance at a glance, with the button that tops it up. Unofficial, not made by TransLink.

## What it does
- Shows your stored value big, with AutoLoad, pass and last tap.
- Add value, load a pass, AutoLoad, card usage and the rest of compasscard.ca are one click away. You confirm every payment on their site.
- On a Mac it never sees your password. It reads through the Safari you are already signed in to.

## Where it runs
| Where | How it gets your balance |
|---|---|
| Mac | Your Safari session. Safari needs Settings, Developer, "Allow JavaScript from Apple Events" |
| iPhone, iPad | Sign in once inside the app |
| Android, Linux | The site inside the app, with the balance on top |
| `fare`, `fare tui`, `fare web`, `fare add` | Safari on a Mac. Elsewhere, the last balance the Linux app saw |

If the site asks you to tick "I am human", tick it. Fare does not try to get around that check, which is also why
there is no Joshua Tree version yet: its browser cannot pass it.

The Mac app is not sandboxed, because it asks Safari for the page, so it cannot go on the Mac App Store.

## Build
    cd apple && xcodegen generate                  # then open Fare.xcodeproj
    gradle -p android assembleDebug
    python3 linux/fare_gtk.py                      # python3-gi, GTK 4, WebKitGTK 6
    ln -s "$PWD/fare.py" ~/.local/bin/fare
    node test.mjs && python3 test_fare.py
