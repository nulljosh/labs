# Codebase Notes (~/Documents/Code)

*A map. Each repo's `CLAUDE.md` and `roadmap.md` hold the detail, `GTM.md` holds the money. Never write versions here: `asc versions list --app <id>` is the truth.*

## Environment
Mac Mini M4, Python 3.14, Node 24, xcodegen. Use the `asc` CLI, never the App Store Connect dashboard.

## Repos
`~/Documents/Code` is the `labs` repo. Plain folders in it, no repo of their own: homeqi, dream, fieldbook, hormuz, authmail, redirects (old subdomains to new ones), scripts, launch (post drafts) and dominos (read-only API over Domino's Canada). Everything else is its own repo in a same-named folder, gitignored here and never copied into labs (dotfiles, plan, keyrate, bcgd and millie included; millie, formerly secretary, is a standalone public repo, nulljosh/millie). Labs CI is `.github/workflows/<name>-*.yml`. Private side projects live in `vault/`. `_attic/` and `_external/` are never pushed.

**Once on the Mac Mini, then delete this paragraph (2026-11-21):** labs stopped tracking `dotfiles/` and `plan/`, so pulling it removes those files. `dotfiles` is now only nulljosh/dotfiles, at the same paths, so the `~/.claude` links work again once it is back. If `dotfiles/` has no `.git`: `cd ~/Documents/Code/dotfiles && git init -q && git remote add origin https://github.com/nulljosh/dotfiles.git && git fetch -q origin && git checkout -f -B main origin/main`. If it or `plan/` is already a clone: `git -C <dir> checkout -- . && git -C <dir> pull`. Same for `bcgd/` (stopped tracking it 2026-11-21): it is now its own repo. After pulling, move any leftovers in `bcgd/` aside, then `git clone https://github.com/nulljosh/bcgd.git`.

Root stays small: this file, `README.md`, `roadmap.md`, `GTM.md`, `REVENUE.md` (kept out of git), `SHIPPING.md`, `README-TEMPLATE.md`, the two svgs and `LICENSE`. Session handoffs, dead prompts, logs and retired experiments go in `_attic/`. Nothing else lives loose at the root.

Old names live on in bundle ids, Pages projects and hosts after a rename. Check the repo's CLAUDE.md before touching them.

### Apps (`<name>.jaybulb.com`, number = ASC id)
| Repo | What |
|---|---|
| **nimble** | Instant answers, menu bar + web. The reference repo |
| **epiphany** | Finance dashboard · 6779522175 |
| **talli** | BC disability assistance tracker · 6782366555 |
| **echo** | On-device transcription (store still Notate, targets Voxprint) · 6782604262 |
| **patois** | Gamified learning, 125 courses · 6783501611 |
| **comfrey** (ex-Machaon) | Reflexology maps, habits and a dose log (Pages `healstack`, bundle `dose`, store Machaon) · 6785764864 |
| **melete** | Flint (ex-Melete): idea feed, repo nulljosh/flint (Pages `sparkjar`, folder still melete) · 6785162492 |
| **mailbag** | Inbox zero in one button · 6811141466 |
| **kernel** | Chapter summaries (bundle `com.heyitsmejosh.spine`) · 6792376485 |
| **pan** | Desmos-style grapher (store Conics since 2026-11-13, repo still Pan) · 6794988370 |
| **ringtails** | Mac party game, raccoons in a house at night. Prototype, no store listing, own repo nulljosh/ringtails |
| **davey** (ex-Icelus) | Describe a screen, it takes shape (Pages `wiretext`, host icelus stays) · 6794988951 |
| **elah** | Nine public domain Bibles offline · 6829146794 |
| **eponym** | Etymology dictionary (store Wordroot) · 6794988021 |
| **coda** | Quote guessing game (store Coda Quotes; the live page says Quotestreak until 1.3.3 clears review) · 6804394619 |
| **bugle** | RSS reader, store name "Bugle News" · 6787759999 |
| **plain** | Plain text editor, iOS + macOS + CLI (store Plaintxt) |
| **blackcomb** | WebKit browser (bundle `lucarne`) · 6809355192 |
| **airwell** | Guided breathing, folder `breathe` · 6810806058 |
| **scrounger** | Craigslist browser · 6809031662 |
| **atlin** | Rentals on a map, deal-ranked (bundle `brick`) · 6824157219 |
| **hamurapi** | 1968 Hamurabi with a drawn city · 6819131590 |
| **sockeye** (ex-Toroid) | Game of Life on a wrapping board (Pages `conway`, store Toroid until 1.1.0) · 6806324937 |
| **dusk** (now Lantern Jack, repo nulljosh/lantern-jack) | Survivors game in Godot 4.7, Mac, Windows, Linux and web, store name Lantern Jack Survivors, no store listing yet |
| **gastown** | Vancouver colony game (store NYC Survive) · 6782618198 |
| **bcgd** (`shop/`) | Stock and jobs for garage door shops, store name Doorstock (merged into bcgd 2026-12-28) · 6791106082 |
| **temida** | Litigation tool (Pages `themis`) · 6787857503 |
| **sighting** | Lost/found pets (bundle `homeward`) · 6829546358 |
| **costanza** | Poetry network · 6829546496 |
| **cartons** | UPS tracker · 6825115360 |
| **tocks** | iOS Clock on web, iPhone and Mac (ex-Horula, Worker `clock`) · 6826916379 |
| **keyrate** | Typing test, many ports · 6830043245 |
| **flamingo** | Unofficial GTA VI map: places, missions, collectibles. Web, iPhone, iPad |
| **tether** | Reconnects a Bluetooth mouse on the Mac from the keyboard |
| **stormy** | Forecast app, iPhone, Mac and web (ex-Weather, bundle `weather`, Worker `weather`) · 6840893038 |
| **fare** | Compass Card balance app, unofficial. No store listing (TransLink permission needed) |
| **arbutus** (ex-Frond) | Plant identifier, on-device only (bundle `frond`) · 6854130299 |
| **homeqi**, **homeroom**, **dream**, **numen**, **fieldbook**, **hormuz** | Small web apps |
| **ergot** | STEM lab, a lane per field, `./deploy.sh` |
| **grouse** (ex-f4lc0n, ex-hackrange) | Pentesting dojo for the Mac, public, `RULES.md` binds every agent there (Pages `hackrange`, hosts f4lc0n and hackrange stay) |

### Big projects
**joshuatree** (from-scratch i386 and Pi 4 OS), **turing** (small on-device models), **plank** (one-file language), **pith** (middle-out compressor in C++, landing pith.jaybulb.com), **vancouvervice** (Unreal 5), **duke** (plays games while you sleep, runner must stay up), **joshemon** (GBA game in C), **dowser** (ex-Mirage, desert platformer written for Joshua Tree, plays on the web; C source in `game/`; Worker `mirage`).

`jt-*` folders are git worktrees of joshuatree, one per session. Not projects. Don't move, delete or `git worktree prune` them while a session is on that branch; ask Joshua first.

### Sites and infra
**bcgd** (BC Garage Doors: website, customer app, and the shop app in `shop/`), **chudflare** (a small Cloudflare of my own in Go, chudflare.jaybulb.com), **shale** (a small document database in Python, built to learn how they work), **nulljosh.github.io** (portfolio, jaybulb.com), **journal** (Jekyll), **brain** (my notes in `notes/`, plus search over them, the Obsidian vault and the journal; the old **notes** repo was merged in 2026-12-23 and is only kept until Joshua deletes it), **jaybulb-api** (Worker on D1/KV: sign-in, data, mail), **authmail** (Resend mail Worker), **trippy** (ex-Tripwire, Mac app that turns open GitHub issues into pull requests, fixes red CI), **homebrew-tap** (`brew install nulljosh/tap/...`), **dotfiles** (shell, skills), **things** (everything I use, one list), **jmux** (vertical-tab terminal for coding agents), **ebooks** (bot that tweets like you).

Gone, don't mention: cyllene (merged into trippy), sidewise, seamark, conveyer, gato, systems, beep, missing-pets, abraham, canlii-app (lives in temida), code-meta, charters, nimble-web, uprighty, life, school/lingo/parlay, oohaah.

## Ship status
A 4.3(a) spam wave hit 7 apps twice. Reply with the nine answers, never resubmit unchanged, send nothing without Joshua's yes. Book apps get a vague 2.1 unless you drop CHN. The ledger is `wiki/pages/asc-status.md` in the vault: regenerate it, don't trust it. The live queue (what is rejected, drafted, waiting) is the top of `roadmap.md`, pulled from `asc` on 2026-11-03.

To regenerate: `asc apps list --paginate`, then `asc versions list --app <id> --latest` per app. The JSON key is `items` on versions and `data` on apps.

## Stack
- Auth: web apps use jaybulb-api. Supabase (`spark`) only for installed native apps until their new builds ship.
- Hosting: Cloudflare Pages and Workers via `wrangler pages deploy`. A push deploys nothing, except in repos with a deploy workflow (`.github/workflows/deploy*.yml`), which ship from main on their own.
- Renames: add the old name to `redirects/`, deploy, delete its DNS record. No record per old name.
- DNS: curl with `CLOUDFLARE_DNS_TOKEN` from `~/.config/fish/secrets.fish` (not `CLOUDFLARE_API_TOKEN`, that breaks wrangler OAuth).
- Apple: xcodegen `project.yml`, SwiftUI, iOS 17+/macOS 14+, `asc xcode archive`/`export`.
- Other platforms: Kotlin Multiplatform under `kmp/`. A PWA doesn't count.
- No emojis in UI, no demo accounts, secrets in the gitignored `.env`.

## Repo standard (nimble is the reference)
README with 80px `icon.svg`, version/MIT badges, live link, Features; no H1 or banner. Plus `LICENSE` (MIT 2026 Joshua Trommel), `SECURITY.md`, `CLAUDE.md` (no `AGENTS.md`, we do not use Codex), a 40 to 60 line `WHITEPAPER.md`, `architecture.svg`, CI where tests exist, GitHub description and topics. Every repo has a landing at `<name>.jaybulb.com` where the real app runs under the hero, no device frame, on the shared tokens (reference `airwell/web/index.html`, `eponym/brand/tokens.css`).

## Writing
trippy's README is the reference. Short sentences, plain words, talk to one person. No em dashes, emojis, "leverage", "seamlessly", or bullet walls.

## Gotchas
- heyitsmejosh.com lapsed on purpose; native apps hardcode it until their next build.
- `npm i <pkg> --save-dev` silently upgrades pinned deps. Edit package.json by hand.
- Stripe can't unlock in-app features under App Review; that needs IAP.
- On-disk Stripe/Resend/Supabase/Upstash keys may be stale, probe the platform.
- `mole clean` needs a real TTY for sudo.

## Open work
`roadmap.md` is the queue, `GTM.md` the ledger.
