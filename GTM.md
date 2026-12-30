# GTM, the money ledger

*Current state only, numbers verified 2026-12-23, prices 2026-11-02 (`asc pricing current --app <id>` for every app). The plan for the company is `REVENUE.md`. Each app's own plan is its `MONEY.md`. History is in git.*

## The numbers

Revenue (App Store, first sale 2026-10-09 to 2026-12-21, from Apple's reports): **about $21.50 CAD in proceeds from 19 paid sales.** 938 first downloads since Oct 1: 60 in October, 687 in November (570 of them in four days), 191 in December to the 21st. Top sellers: Notate, Eponym, Kernel. Read again 2026-12-28 from Apple's reports: still 19 paid sales (to Dec 27), no Pro plan or trial yet. 1,604 first downloads since Oct 1, 513 of them on December 24 and 25 (Airwell led). Apple payouts: not confirmed. Stripe: test payments only, refunded. Traffic: about 37 visits a day across every site (Cloudflare Web Analytics, last read 2026-08-30).

## Rules

Every app is free to download, with a 3-day free trial and then Pro at $1.99 a month or $14.99 a year (Joshua, 2026-12-17; replaces "no subscriptions" of 2026-10-01). Kernel is $4.99 and $39.99. Flamingo, Talli, Scrounger and Coda stay free (2026-12-18). Web buys go through Stripe, iPhone and Mac through StoreKit. `/payment` sets an app up and checks it with a real payment, then refunds it. Temida, Sighting, Elah, Blackcomb, Plaintxt and Doorstock stay free. No app is submitted without Joshua's yes. The ledger below shows what is live today, not the target. Joshua Tree the OS is free forever; its money is hardware. Anyone who got an app free keeps it free.

## Order to send Pro to Apple

One a week, most downloads first (30 days to 2026-12-26, from Apple). Their Pro plans are at Apple and ready to submit; each app's own version still needs its check. Run `week_gate.py` before each one: on 2026-12-28 it said no, with 23 submissions in seven days, so the first is about 2027-01-04. Joshua has said yes to Airwell.

Airwell (381), Eponym (80), Davey (61), Pan (58), Gastown (53), Bugle (42), Nimble (42), Keyrate (34), Echo (26), Tocks (24), Cartons (22), Patois (20), Melete (18), Comfrey (13), Hamurapi (12), Mailbag (7), Atlin (6). With Apple or approved already: Epiphany, Kernel. Plans not checked: Toroid (35), Co-Stanza (9).

## Ledger

| App | ASC | Store price | Web | Role in the plan | Plan |
|---|---|---|---|---|---|
| Epiphany | 6779522175 | free since 2026-12-18 | Web Pro $1.99/$14.99 live, 3-day trial; App Store plans drafted | hero candidate | `epiphany/MONEY.md` |
| Echo (store: Notate) | 6782604262 | free since 2026-12-18, Pro next | free | hero candidate | `echo/docs/MONEY.md` |
| Kernel | 6792376485 | free since 2026-12-21, Pro for natural voices | free | hero candidate | `kernel/MONEY.md` |
| Pan (store: Curvely) | 6794988370 | free | free | catalogue | `pan/MONEY.md` |
| Davey | 6794988951 | free | free | catalogue | `davey/MONEY.md` |
| Eponym | 6794988021 | free | free | catalogue | `eponym/docs/MONEY.md` |
| Bugle (store: Bugles) | 6787759999 | free | free | catalogue | `bugle/MONEY.md` |
| Nimble (store: Nimble Answers) | 6807858746 | free | free, Apache 2.0 | catalogue | `nimble/MONEY.md` |
| Airwell | 6810806058 | free + Pro $1.99/$14.99, 3-day trial (in review 2026-12-30) | free | catalogue | `airwell/MONEY.md` |
| Sockeye (store: Toroid until 1.1.0) | 6806324937 | free | free | catalogue | `sockeye/MONEY.md` |
| Gastown | 6782618198 | free | free | catalogue | `gastown/docs/MONEY.md` |
| Cartons | 6825115360 | free | free | catalogue | `cartons/docs/MONEY.md` |
| Talli | 6782366555 | free | Stripe $1 | free on purpose, a disability tool | `talli/docs/MONEY.md` |
| Machaon | 6785764864 | free | Pro $1.99/mo or $14.99/yr, 3-day trial (web live 2026-12-18, apps not submitted) | catalogue | `comfrey/docs/MONEY.md` |
| Melete (store: Thinkpond) | 6785162492 | free | Pro $1.99/mo or $14.99/yr, 3-day trial (web live 2026-12-18, apps not submitted) | catalogue | `melete/MONEY.md` |
| Patois | 6783501611 | free | Web Pro $1.99/$14.99 live, 3-day trial; App Store plans drafted | catalogue | `patois/MONEY.md` |
| Mailbag | 6811141466 | free | free | catalogue | `mailbag/MONEY.md` |
| Coda (store: Quotestreak) | 6804394619 | free | free | catalogue | `coda/MONEY.md` |
| Blackcomb | 6809355192 | free | free | free on purpose, a browser | `blackcomb/MONEY.md` |
| Scrounger | 6809031662 | free | free | catalogue | `scrounger/MONEY.md` |
| Hamurapi | 6819131590 | free | free | catalogue | `hamurapi/MONEY.md` |
| Plaintxt | 6809841903 | free | free | free on purpose, a text editor | `plain/MONEY.md` |
| Temida | 6787857503 | free | free | free on purpose, a public good | `temida/MONEY.md` |
| Doorstock (bcgd) | 6791106082 | free | free | client work | `bcgd/shop/MONEY.md` |
| Elah | 6829146794 | free | free | free on purpose, public domain Bibles | none yet |
| Atlin | 6824157219 | free | free | catalogue | `atlin/docs/MONEY.md` |
| Tocks | 6826916379 | free | free | catalogue | none yet |
| Sighting | 6829546358 | free | free | free on purpose, lost pets | none yet |
| Co-Stanza | 6829546496 | free | free | catalogue | `costanza/docs/MONEY.md` |
| Stormy | 6840893038 | free | free | not live yet | `stormy/MONEY.md` |
| Duke | none | never sold | free | Duolingo's terms forbid automation | `duke/MONEY.md` |
| Plank | none | free | free | the language Joshua Tree apps are written in | `plank/MONEY.md` |
| Joshua Tree | none | the OS is free | waitlist | the hardware, a separate bet from the app plan | none |

Sidewise was retired 2026-10-28 and removed from sale (6806028670).

## Free experiment (2026-11-25)

Pan, Icelus, Eponym, Bugle, Nimble, Airwell, Toroid, Gastown and Cartons went free (no IAP, no paywall) after earning $10 combined. Baseline: about 23 downloads a month for the whole fleet. **Read 2026-12-23: price was a barrier, but being unseen is the bigger one.** All nine apps got 10 or more downloads (529 together), but 445 came on Nov 25 to 28, when apps outside the test jumped too. December runs at a median of 6 a month, and none of the nine has sold since. We skip Pro for the top two, because 34 downloads a month is under one buyer. The effort goes to Echo (`REVENUE.md`). Echo and Epiphany went free on 2026-12-18.

## Hard-won rules

- **One store submission a week at most.** Bulk submissions triggered the 5.6 suspension and the 4.3(a) waves of 2026-08-28 and 2026-10-05.
- **Price changes need no build or review:** `asc pricing schedule create --app <id> --price 0.99 --base-territory USA --start-date YYYY-MM-DD`, or `--free` to revert. Only with Joshua's yes in chat.
- **Promotional text on a live version:** `asc localizations update --id <localizationId> --promotional-text "..."`. Never `asc metadata apply`, which PATCHes the whole localization and is refused.
- **Stripe webhooks:** probe with a forged signature and `content-type: application/json`. 400 is healthy, 500 is broken. Workers hand handlers a plain object, so verify against `req.rawBody` with `constructEventAsync`.
- **Stripe cannot unlock in-app features under App Review.** That needs StoreKit.
- **Auditing a landing for a store button:** grep the source, never curl. The landings are single page apps.
- **Analytics are already on.** Cloudflare injects the beacon at the edge, so there is no script tag to find. Read the dashboard; the stored token cannot.
- Before calling a submit blocked, run one `asc review submit` and read the real error.
