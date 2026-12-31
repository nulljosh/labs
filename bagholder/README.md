<img src="icon.svg" width="80" alt="Bagholder icon">

![MIT](https://img.shields.io/badge/license-MIT-blue)

**Play it: [bagholder.jaybulb.com](https://bagholder.jaybulb.com)**

You have a phone, a list of names, and a gold mine with no gold in it.

Bagholder is a first-person browser game set on Howe Street, Vancouver, in 1989. You sell worthless stock to strangers, get out before the price turns, and hide what you can. Then the people you called come to the hearing, one at a time, and tell you what the money was for.

![A call](screenshots/call.png)

## Features
- Three rooms to walk through: your basement office, the trading floor, and the hearing
- Eighteen people to call, each with their own words, their own reason, and your phone number
- Five deals, each with its own catch
- Maud Pell, who works for the commission and comes by every evening
- A trading floor that goes quiet just before it breaks
- Evenings to hire a crew, buy a moose, or pay someone back
- A hearing with the names you actually called
- Works on a phone, with a keyboard, and with timers off

![The floor](screenshots/floor.png)

![Maud Pell](screenshots/maud.png)

## Run it
```
python3 -m http.server -d web
node --test
```

Every person and company in it is invented.

The 3D runs on [three.js](https://threejs.org) (MIT). The people are Microsoft Rocketbox avatars (MIT, licence in `web/people`). The fonts are under the Open Font License, in `web/fonts`.
