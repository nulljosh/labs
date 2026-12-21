# labs

The small stuff. Each project here is a plain folder with its history kept, and its CI sits at the root in `.github/workflows/<name>-*.yml`. Anything that grows up gets its own repo.

On the Mac Mini, `~/Documents/Code` is this repo, and the other repos sit inside it, gitignored. Elsewhere they sit next to it.

## In labs

**Small web apps**

- [dream](./dream): write down a dream, get back what it might mean
- [fieldbook](./fieldbook): every field of science and math, explained plainly on one page
- [homeqi](./homeqi): is your home any good? 24 questions, answered from *Good Fengshui*
- [hormuz](./hormuz): is the Strait of Hormuz open?

**Tools**

- [authmail](./authmail): Cloudflare Worker that brands sign-in emails per app and runs the mailing list signup
- [scripts](./scripts): loose helpers, each one stands alone

**Experiments**

- [bank](./bank): neobank prototype, sandbox only
- [credis](./credis): a tiny Redis-protocol server in C
- [pith](./pith): middle-out compression that really runs, with a whitepaper
- [agent-101](./agent-101): the smallest Claude agent that works
- [video-speed-ext](./video-speed-ext): speed controls for any HTML5 video, Chrome MV3

**Notes to self:** [launch](./launch) (post drafts), [runs](./runs) (one folder per session worth keeping)

Deploys are by hand with `wrangler`. A push deploys nothing. Native builds tag `<name>-native-v*` and run through `native-release.yml`.

## Not in labs

Every app on the App Store and every bigger project is its own repo: Nimble, Epiphany, Talli, Patois, Kernel, Stormy, Joshua Tree, Turing and the rest. Recent moves out, history kept: weather became [stormy](https://github.com/nulljosh/stormy) on 2026-11-30. On 2026-11-21 bcgd split into [bcgd](https://github.com/nulljosh/bcgd), the website, and [doorstock](https://github.com/nulljosh/doorstock), the app, and dotfiles and plan left too. [keyrate](https://github.com/nulljosh/keyrate) left on 2026-11-17, [Trippy](https://github.com/nulljosh/trippy) on 2026-10-30, and coda, bugle, horula, hamurapi, ergot (then noema), toroid, journal, numen, costanza and seamark on 2026-10-29.

Cadence is gone, it lives at jaybulb.com/cadence now. `CLAUDE.md` has the full map with what each repo is, and here is all of it on one page:

<img src="fleet.svg" alt="Map of every project, grouped, with the shared services each one uses">

## Root files

- `CLAUDE.md`: the map of every project, the stack and the house rules
- `roadmap.md`: the cross-project queue
- `GTM.md`: the revenue ledger and what every app costs
- `SHIPPING.md`: how an app gets from Xcode to the App Store with `asc`
- `README-TEMPLATE.md`: how a project README is written
- `fleet.svg`: map of the fleet, rebuilt by `runs/2026-11-30-fleet-map/render.py`. `progress.svg`: commit history, made by `scripts/progress-svg.py`

Nothing else lives loose at the root. Old prompts and logs go in `_attic/`, which is never pushed.

MIT.
