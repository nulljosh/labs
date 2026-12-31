# Cross-repo roadmap

Items without their own repo. Per-project work lives in each repo's `roadmap.md`.
Header refreshed 2026-10-20; last pruned 2026-09-01 against live ASC + HTTP state, not against notes.

- [ ] Revoke App Store Connect API key SJRG5NNJUU ("App Review Cyllene", file `~/.asc/keys/AuthKey_SJRG5NNJUU.p8`): made for a review that is over. Cyllene was deleted 2026-12-26.

## App Store refresh (2026-12-31)
Covers, pictures, keywords and text, submitted on Joshua's yes. Tools and rules: `scripts/store-covers`.
- [ ] When Apple approves a cover sent alone, put it on the page: `place.py --live <app>` (Coda, Echo, Epiphany, Airwell, Tocks, Pith, Bugle, Nimble, Hohohorde, Doorstock, Mailbag, Co-Stanza, Trippy, Atlin, Keyrate, Comfrey, Patois).
- [ ] Pan, Flint and Cartons: `send.py` once their iPhone versions clear review.
- [ ] Temida, Elah, Sighting, Scrounger, Stormy, Samantha iPhone: `words.py --apply` and `place.py` on each one's next version.
- [ ] Joshua: Arbutus and Millstream need a screen recording from a real iPhone, plus Apple's written questions answered.
- [ ] Blackcomb iPhone: 2.0.0 crashed on launch for Apple. 2.2.0 opens in the simulator; try it on a real iPhone before resubmitting.
- [ ] Gastown 2.2.0: merge PRs 53 and 54, then take its pictures and submit.

## Ship queue (pulled from `asc` 2026-11-08)
Work in this order, one project at a time. Nothing is submitted or sent to Apple without Joshua's yes.
1. **Waiting on Apple, leave alone:** Airwell iOS, Blackcomb iOS and Mac, Bugle iOS, Cartons iOS, Coda iOS, Davey Mac, Keyrate iOS and Mac, Mailbag iOS, Melete iOS, Pan iOS, Patois iOS, Scrounger iOS, Tocks iOS and Mac.
2. **Rejected and answered, waiting on Apple's reply, send nothing more:** Co-Stanza, Elah, Sighting. All 4.3(a), with a 2.1 on the Co-Stanza and Sighting iPhone versions. Every thread got its reply on 2026-11-07. Reply again only to something Apple sends.
3. **Plain 3.3.0 live on iPhone and Mac since 2026-12-02:** approved after the 2026-12-01 submission on Joshua's yes. The store listing still says Plaintxt until the next version gets a new name.
4. **Store names still stale, locked until the version in review clears:** Pan (store Curvely), Coda (Quotestreak), Melete (Thinkpond), Echo (Notate), Bugle (Bugles). Rename on each app's next editable app info.
5. **Never reached the store:** bbgd needs its address, socials, email and DNS, then `wrangler pages deploy`.
6. **Free plus paid premium (decided 2026-11-26):** Epiphany, Echo, Kernel are the only paid apps ($0.99). None of the three has StoreKit yet. Per app: add one non-consumable IAP "Premium" at $0.99, gate the premium features, then flip the app to Free in ASC only once the build with the IAP is approved. Stripe can't unlock features under review. Never flip the price first.
6. **After that:** active features (Epiphany, Nimble, Patois, Davey), then portfolio, then Joshua Tree, Turing, Vancouver Vice, Duke.

Joshua only: give the App Store Connect API key the Sales role (that turns the revenue number from unknown to real), seller name, the people-search key, naming picks.

## Blocked on Joshua (manual, dashboard or phone)

**Probed 2026-08-25, two of these are smaller than their labels said.**

- **Orphan record deletion is NOT dashboard-only.** `asc web apps delete --app <id>
  --expected-name "..." --confirm` exists, and the old 409's missing prerequisite looks like
  removal from sale: `asc pricing availability remove-from-sale --app 6783015101 --confirm`
  succeeded cleanly (`removedFromSale`, 175/175 territories verified). **Transcriptly 6783015101 is
  now removed from sale, but the delete still 409s with the exact code nobody had captured before:
  `STATE_ERROR.CANNOT_REMOVE_WITH_APP_STORE_AVAILABILITY`. **Cause: the record still has
  `availableInNewTerritories: true`**, so Apple counts it as still available. No CLI can clear that
  flag (the API "cannot change it" per its own help; `asc web apps availability` only has `create`).
  **Fix: ASC → app → Pricing and Availability → turn off "Available in new territories", then the
  delete works.** That is the dashboard prerequisite the old note never named. Also gated by
  this machine's permission classifier, so Joshua runs that one line. Not worth loosening
  permissions for: these records are rejected, never sold, and harm nothing sitting there.
- **Apple banking narrowed.** `asc web agreements status` shows both Developer Program agreements
  `active`, `pending: false`, `contractMessages: []` (License Agreement accepted 2026-08-19). So the
  Program agreements are ruled out. What remains is the **Paid Applications Agreement + banking**
  under ASC Business → Agreements, Tax, and Banking, a separate system with **no `asc` surface at
  all**. Genuinely browser-only. When doing it: read Apple's exact rejection text first rather than
  re-entering details, the likeliest cause is that a **Wealthsimple cash account has no routable
  transit/institution number** and Apple needs a real chequing account (RBC), or the account-holder
  name does not match the developer entity.

- [ ] **Age rating questions, due 2027-01-12:** Apple added two (dating, shared location). Done or already answered: 17 of 33 apps. Still to answer no/no, locked until each has a new version started: Eponym, Bugle, Blackcomb, Co-Stanza, Atlin, Hamurapi, Gastown, Toroid, Tocks, Keyrate, Cyllene, Flamingo, Machaon, Patois, Talli, Doorstock (code checked, none has either feature). Sighting is no on dating, yes on shared location (public pins of where a pet was seen; decided 2026-12-21). Command: `asc age-rating edit --app <id> --dating-and-relationships false --shared-location false`.
- [ ] **Apple banking/payout rejected.** RBC + Wealthsimple details were not accepted for the
      paid/IAP agreements, which gates *all* IAP revenue. Dashboard-only (Agreements/Tax/Banking),
      needs Joshua + 2FA. Read Apple's exact rejection reason first, then ask which account type
      they want, likely a chequing account with a routable transit/institution number, not a
      Wealthsimple cash account. CRA phone queue has been ongoing for weeks. Concretely gates
      voxprint: `Sources/Services/StoreManager.swift:19` hardcodes `isPro = true` and
      `refreshEntitlement()` early-returns, both with `ponytail:` comments naming this reason.
      Re-enabling is a two-line revert once enrolled.
- [ ] **ASC orphan Mac records to delete**: Transcriptly (6783015101), Lexly Mac (6783501927),
      Nullfolio (6788180394). All superseded by Universal Purchase on the iOS record. No public
      DELETE endpoint exists, dashboard-only, and Apple only allows it for records that never
      sold. Echo support ticket already filed (case 102949488998).
      Talli Mac and Epiphany Mac are DONE, both now ship as the MAC_OS platform of their iOS record.
- [ ] **App Group portal assignment** (developer.apple.com, web UI only). Done: tally.mac
      (5GRY7Y2894), tally.mac.widgets (A58D295228, verify saved). Remaining, recipe is
      edit page → App Groups Configure → check group → Continue → Save → Confirm:
      epiphany-macos (8UV9646S23) + epiphany-macos.widgets (74WAG78UJS) → `group.com.heyitsmejosh.epiphany`;
      spark.widgets (55W9MW38HJ) + com.heyitsmejosh.spark + .spark.mac + .spark.mac.widgets →
      `group.com.jt.spark`. Then re-export the archives already built in each repo's `.asc/artifacts`.

- **Lexly Mac 1.1.4, SOLVED 2026-08-25, no longer blocked on Joshua.** He supplied a 2FA code,
      the web session read Resolution Center, and the reason was **Guideline 2.1: book/magazine
      content listed for China mainland without a Chinese Internet Publishing License
      (网络出版服务许可证)**, a territory-licensing issue, never a code bug. Both prior theories
      (the 2.1(a) sign-in fix, the collapsed-window fix) were chasing the wrong cause. Fixed by
      dropping China rather than chasing an unobtainable permit:
      `asc pricing availability edit --app 6783501611 --territory "CHN" --available false`,
      then cancelling the stale `UNRESOLVED_ISSUES` submission and resubmitting. Now
      `WAITING_FOR_REVIEW` as `c7a51dfe`. Full detail in `lexly/roadmap.md`.
      **RESOLVED 2026-08-30 for the other book/text apps.** bookrank, wordroot, quotestreak and
      inkpress were all still available in China mainland (verified: 175 territories each, CHN
      available). All four had CHN dropped pre-emptively rather than waiting to be rejected:
      `asc pricing availability edit --app <id> --territory "CHN" --available false`, verified
      1 updated territory each. bookrank was *live* that way, so the rule is reviewer-triggered
      and this was a latent trap, not an active one.

## Finish the Vercel exit

Down to 2 projects (talli, epiphany). Both live and serving, no outage pressure, but the
account is not closable until they move. Everything else is on Cloudflare Pages and verified 200.

- [ ] **talli** (`talli.heyitsmejosh.com`), blocked on architecture, not effort. Depends on
      `puppeteer-core` + `@sparticuz/chromium`; headless Chrome does not run on Workers. Needs
      the Cloudflare Browser Rendering API, plus `@vercel/blob` → R2 and dropping `express`.
- [ ] **epiphany** (`epiphany.heyitsmejosh.com`), hardest. 91 functions, 1.3G,
      `better-sqlite3` (native, no Workers support) and `@vercel/blob`. Flagship, highest blast
      radius. Plan it properly before touching it.

Gotcha that will recur: with `compatibility_date` earlier than 2025-04-01, `nodejs_compat` does
NOT populate `process.env`, bindings read as undefined and assigning to `process.env` silently
no-ops. See `cadence/functions/_adapter.js` for the globalThis workaround, or bump the date.

## App Store hygiene

- [ ] **Dead links on live listings (2026-11-01 scan).** heyitsmejosh.com lapsed 2026-10-13, and these live app infos still point their privacy policy at it, editable only on each app's next version: Echo/Notate (notate.), Epiphany (epiphany.), Nimble (heyitsmejosh.com/nimble), Icelus (wiretext.), Toroid (conway.). Set each to its <name>.jaybulb.com/privacy page when the next version is opened. Fixed on the next version already (live once Apple approves): Gastown 2.0.0, Scrounger 1.0.0 and Plaintxt (set to scrounger. and plaintxt.jaybulb.com/privacy 11-01), Echo 3.0.1 draft (privacy, marketing and support), Melete 3.2, Eponym 2.0.1. No editable version has a heyitsmejosh marketing or support URL left.
- [ ] **Developer website sweep**, set `marketingUrl` to https://heyitsmejosh.com.
      Done: Sparkjar, Lexly, Wordroot, NYC Survive, Epiphany. Skipped on purpose: BC Garage
      Doors (client app, keeps bcgaragedoors.ca).
      Also done 2026-08-24: **Healstack, Quotestreak (iOS + macOS)**.
      **Rule learned:** the field is editable while a version is WAITING_FOR_REVIEW, and only
      locks at READY_FOR_SALE, so catch each app *while it is in the review queue*.
      Still locked (all currently live), redo on their next editable version: Wiretext, Talli,
      Voxprint, Litigate, Curvely, Bookrank, Inkpress, Nullfolio.
      **CLI gotcha:** `asc apps info edit --app <id> --marketing-url ...` without
      `--platform`/`--version` fails with a misleading "The URL path is not valid"; pass both
      and you get Apple's real answer.
- [ ] **TestFlight staleness**, most apps are weeks stale. Establish a cadence of
      `asc workflow run ship-ios` per app.
- [ ] **MCP endpoints, next three** (charwork and curvely both shipped one 2026-08-30 , 
      `functions/mcp.js` + a shared `src/lib/tools.js`, ~75 lines of JSON-RPC, no SDK, no Durable
      Object, copy either). Ranked by cost:
      1. **cadence**: cheapest by far. Pages already, 3 routes, zero auth, handlers already
         callable behind `functions/_adapter.js`, and `web/webmcp.js` already names the tools
         (`get_commit_stats`, `get_projects`, `get_heatmap`). **The work is not the JSON-RPC , 
         it is a rate limit**, since every call spends the `GITHUB_TOKEN` GraphQL quota. Copy the
         `unsafe.bindings` ratelimit block from `nimble/worker/wrangler.jsonc`.
      2. **healstack**: `src/data/substances.js` is a 3663-line public reference corpus (no auth
         question at all). Tools: search_substances / get_substance / check_interactions. Cost is
         pulling that logic out of `src/components/InteractionChecker.jsx` and
         `src/hooks/useSubstances.js` into a shared module. The 14 personal tools in
         `src/lib/webmcp.jsx` stay browser-side, that is the user's health log.
      3. **epiphany**: richest public data (~20 unauth market/weather/civic routes in
         `server/api/`). More expensive: it is a Worker not Pages, handlers are `(req,res)`-shaped
         with no adapter, and the tool list must be an explicit **allowlist** so portfolio /
         watchlist / broker / stripe can never be reached through it. Rate-limit it.
      **Not worth it, decided 2026-08-30:** litigate (no server, and it is someone's legal case
      file), bookrank (static on GH Pages, books.json is already a public URL), lexly (zero API
      routes), talli (45 of 46 routes are session-gated CRA data), inkpress (one tool over an open
      proxy), dream + nimble (a model asking a weaker model a question).
- **Android / Windows / Linux, decided against 2026-08-30.** nimble is the only app with them and
      it cost a full KMP rewrite (`nimble/kmp/`). Revisit only if an app gets real users there.

## New-app freeze (decided 2026-08-22, revised)

The 5.6 suspension was not caused by update frequency, Apple imposes no submission rate limit.
It fires on new, thin app records submitted in bulk. Updating an app that is already live is
unlimited and zero risk. The rule is "do not submit a *batch* of thin ones"; one finished app
at a time was always fine.

- **Newsline: do NOT submit, settled 2026-08-25.** 398 lines, one list view, one detail view,
      a bias bar and one service: the exact thin-RSS-reader profile that killed Nullfolio. Rather
      than fatten it, its curated feed list was folded into Inkpress 1.0.5 (Phase 3 below), which
      is a shipping app. Newsline stays a Worker + MCP server, not an App Store submission.

## Codebase consolidation

Plan: `~/.claude/plans/lovely-churning-wolf.md`. Phase 1 DONE (nested `Code/labs/` clone
deleted, ~1GB freed; `abraham/{contract.pdf,plan.pdf,OPERATING_GUIDE.local.md}` rescued to
top level first, they existed only in that clone).

- [ ] **Phase 2, RE-SCOPED 2026-08-24, was mis-described.** This is not one mechanical
      cleanup, it is three different things:
      1. **DECIDED 2026-08-24: not doing the theme swap.** A naive stub swap also *breaks*
         these sites, they use 4 tokens the canonical file does not define
         (`--font-display` on all three, plus `--accent-soft` and `--cell2`/`--dur`), so the
         fonts and accents would fall back to nothing. Converting properly means adopting the
         Jaybulb look *and* hand-mapping the orphans: a repaint of three live sites, which is
         a taste call, not a cleanup. Leave the local copies until Joshua wants the repaint.
         bookrank/fengshui/uprighty carry the
         **fredrika** theme (66 lines, `--bg:#fcfcfc`, Geist, no serif). The canonical
         `heyitsmejosh.com/tokens.css` is **Jaybulb** (85 lines, `--bulb:#ffca30`, black on
         white, square corners), `diff` is 147 lines. Swapping the stub in redesigns three
         live sites. Ask before doing it.
      2. ~~**Safe mechanical dedupe:** nimble ships its own design system copied 4x.~~
         **DONE 2026-08-25.** Only two copies were ever tracked (`web/` and `dist/` are
         build output / gitignored); `web/tokens.css` and `web/icon.svg` were byte-identical
         to the `docs/` originals and are now symlinks to them. `scripts/build-site.sh` uses
         `cp`, which dereferences, so `dist/` still ships real files.
      3. notes has its own distinct tokens. Roost now imports the shared tokens
         while keeping its brown palette; its UI was refreshed 2026-09-13.
      Then add `nulljosh.github.io/apps.json` as the single app registry , 
      portfolio cards, app footers and `wiki-refresh` all read it instead of hardcoded lists
      (this is why 8 renames each needed hand-editing everywhere).
- [ ] **Phase 3 merges:** ~~newsline → inkpress default feeds~~ **DONE 2026-08-25**, the 16
      curated outlets from `newsline/src/feeds.js` now seed `FeedStore.seedFeeds` in Inkpress,
      plus a Suggested list in Manage Feeds. Only the *list* moved: Inkpress keeps parsing RSS
      itself, so there is no runtime dependency on the newsline Worker. Shipped as 1.0.5.
      Remaining: fengshui → bookrank chapter + domain redirect; etyma → nimble answer source +
      redirect.
      ~~publish `bookrank.../summaries.json` so lexly fetches instead of holding copies~~
      **DROPPED 2026-08-25, the premise was wrong, there is nothing to dedupe.** Checked:
      `bookrank/summaries/` is empty and uncommitted (populated locally from iCloud by
      `sync-summaries.sh`, so there is no `summaries.json` to publish in the first place), and
      lexly's `content/notes/*.json` are 17 **masterclass course** files, a different artifact
      from bookrank's markdown chapter summaries, not copies of them. lexly contains zero
      references to bookrank. Do not re-open this without new evidence.
- [ ] **Phase 4 (only user-facing risk):** sparkjar hand-rolled OAuth+JWT
      (`api/_lib/auth/github.js`) → `supabase.auth.signInWithOAuth()`. Deletes code and inherits
      every provider once the 3 console registrations land.
- **DONE 2026-08-25**: labs.git no longer tracks stale paths inside nested repos. `wiretext/`
      and `quotable/` had already been cleaned; `capu/` and the four `byo-*/` repos were untracked
      with `git rm -r --cached` + a .gitignore entry each. Nothing removed from disk.
- **Deliberately not doing:** unifying the 4 live Stripe impls (3 runtimes, all verified, no
  payoff). Revisit when a 5th app needs a $1 gate.

## Cross-repo sweeps

- [ ] **Design system**, pick the project with the best one as source of truth, sync the rest.
- [ ] **GitHub tidy**, simplify every project README and match the repo description to it. (11-01 pass: every public repo now has a description, homepage and topics; Costanza and Numen descriptions rewritten from their READMEs, which also lost their H1 and stale labs badge; Toroid done earlier. Same night: 21 READMEs moved to the nimble header (no H1, no GitHub badge), brain and scrounger got their icon line. Skipped: joshuatree (PRs only), vault, notes, homebrew-tap (local edits); jaybulb-api has no icon.svg. Left: a README-by-README simplify pass)
- [ ] **Auth buttons**, Apple/Google/Facebook/email on all iOS/Mac apps (Apps.pdf mockup).
- [ ] **Stripe status audit**, only epiphany is known wired. Per app: live vs test keys present,
      webhook registered, whether reauthorization is actually needed. Confirm before scoping.
- [ ] **Reclaim ~224 MB of committed build artifacts from git history (9 repos)**, untracked and
      gitignored 2026-08-19 (voxprint 144 MB, epiphany 52 MB, bcgd 14 MB, sparkjar 8.3 MB,
      inkpress 4.0 MB, wiretext 1.7 MB, plus talli/healstack/litigate) so nothing new accumulates,
      but the blobs remain in history and clone size is unchanged. Needs `git filter-repo` +
      force-push per repo, as done once for bookrank. One repo at a time, back up first, only
      when nothing else is in flight on that repo.
- **Supabase `logs.all` removal 2026-09-23, CLOSED 2026-08-25, nothing for us to do.** The
      2026-08-22 grep found zero in-repo references; the 2026-08-25 pass ruled out the two
      remaining suspects as well, there is **no crontab** on this machine and **no CI workflow
      in any repo references Supabase**. The only match anywhere in `~/Documents/Code` for
      `logs.all` is this roadmap line describing itself. The caller is therefore the Supabase
      MCP server or CLI, which we do not own and which will move to
      `analytics/endpoints/logs` on its own. Keep the CLI/MCP current and this resolves itself.
      Do not spend another session hunting for a caller that is not ours.
- [ ] **Disk cleanup**, update `mole` and run a deep clean.
- [ ] **Codebase SVG**, `codebase.svg` in `~/Documents/Code`, node-and-line graph in the journal
      aesthetic (Geist, #111 bg, #e8e8e8 text, `prefers-color-scheme`). Show the shared Supabase,
      the labs monorepo, dotfiles infra, presence. Reference it from CLAUDE.md.

## Build gotchas (for whoever scripts a smoke test)

`sparkjar` and `talli` have no scheme in the repo root, and their first scheme alphabetically is
the watchOS one (`SparkWatch`, `TalliWatch`), which fails against an iOS Simulator destination , 
pick `Spark` / `Talli` from `ios/` explicitly. Healstack's iOS scheme is still called `Dose`,
not `Healstack`.

## Google sign-in (2026-08-27)
Google OAuth client is READY. Reused the existing `epiphany` Web client in GCP project
`epiphany-501805` rather than creating a new one.

- Client ID: `455155642136-apgrhdk2bc2p6gvvv029j2tsos57fcm2.apps.googleusercontent.com`
- Redirect URIs now on the client (both saved + verified):
  - `https://epiphany.heyitsmejosh.com/api/auth?action=google-callback` (epiphany hand-rolled)
  - `https://tjsxsqlxjmanwvmywwvw.supabase.co/auth/v1/callback` (shared spark Supabase, covers
    healstack/litigate/lexly/anything on `signInWithOAuth`)
- Secret #2 minted 2026-08-27 (tail `z_0e`), downloaded to
  `~/Downloads/client_secret_2_455155642136-*.json`. Google no longer allows viewing an existing
  secret, so minting a second one is the only way to obtain a usable value. Old secret (`tFuu`)
  left enabled so epiphany keeps working.

DONE 2026-08-27: Google provider enabled on the shared spark project via the Supabase
Management API (PAT lives in the macOS Keychain, `security find-generic-password -s "Supabase CLI" -w`
-- NOT in ~/.supabase, which only holds telemetry). PATCH /v1/projects/<ref>/config/auth with
external_google_{enabled,client_id,secret}. Verified: /auth/v1/settings now reports "google":true.
Note: urllib PATCH returned 403 where curl returned 200 -- use curl for this endpoint.

Caveat: the consent screen is branded "epiphany", so healstack/litigate users will see
"continue to epiphany". Rename in GCP -> Branding if that matters.

Facebook: not started. Same shape, Meta for Developers.

### Apple sign-in on WEB, next session, ~15 min (2026-08-27)
Joshua wants Apple buttons everywhere, not just native. Currently web Apple 400s:
`{"error_code":"validation_failed","msg":"Unsupported provider: missing OAuth secret"}`
because `external_apple_client_id` holds native bundle IDs and `external_apple_secret` is null.
Apple web buttons were REMOVED from litigate/lexly this session so nothing ships broken.
Re-add them as the last step, after the provider actually works.

Runbook (blocked only on Apple Developer login, session expired, Claude cannot sign in):
1. developer.apple.com -> Identifiers -> new **Services ID** (e.g. `com.heyitsmejosh.websignin`).
   Enable Sign In with Apple. Domain: `tjsxsqlxjmanwvmywwvw.supabase.co`
   Return URL: `https://tjsxsqlxjmanwvmywwvw.supabase.co/auth/v1/callback`
2. Keys -> new key, enable Sign In with Apple, download the .p8 (ONE download only).
   NOTE: the two existing keys in ~/.appstoreconnect/private_keys (F44GR466T7, MUJM3PFMT4)
   are App Store Connect API keys, NOT Sign in with Apple keys. Different type, not reusable.
3. Team ID is **QMM486NPYC** (confirmed from cert + provisioning profile).
4. Generate the client secret JWT: ES256, iss=QMM486NPYC, sub=<ServicesID>,
   aud=https://appleid.apple.com, exp <= 6 months. Save the generator as a script --
   this secret EXPIRES every 6 months and web Apple sign-in dies silently when it does.
5. PATCH config/auth: append the Services ID to external_apple_client_id (comma-separated,
   keep the existing bundle IDs -- they serve native signInWithIdToken) and set
   external_apple_secret to the JWT. Use curl; urllib gets 403 on this endpoint.
6. Verify `/auth/v1/authorize?provider=apple` returns 302 (not 400), THEN re-add
   `data-provider="apple"` buttons to litigate/web/index.html, lexly/app/index.html,
   bookrank/library.html. Handlers are already generic; markup only.

Also open: healstack/src/pages/Auth.jsx has apple AND facebook buttons that are both dead
today -- fix apple via the above, and strip the facebook one (Facebook skipped: Meta needs
business verification + app review for the email permission).

## From Notes (imported 2026-08-27)

### App Store staleness sweep, run 2026-08-27

Every app's live App Store version compared against its repo `MARKETING_VERSION`.
Reported only; nothing bulk-submitted (a bulk wave is what triggered the 5.6 suspension).

**Rejected right now, all five are the SAME Guideline 4.3(a) Design: Spam account-level wave**, not five separate content problems. Do not fix code and do not resubmit any of them; the appeal draft is at `notes/appeal-4-3-spam.md` (repo root) and is DRAFTED, NOT FILED, filing is Resolution Center, browser-only, blocked on Joshua. Doorstock carries a second, earlier Guideline 3.2 rejection as well.

| App | repo | iOS live | iOS pending | macOS live |
|---|---|---|---|---|
| Talli | 3.5.14 | 3.5.14 |: (2026-09-01: live) | 3.5.6 |
| Curvely | 1.2.2 | 1.2.2 |: (appeal won 2026-08-30) | 1.2.2 |
| Sparkjar | 1.0.1 | **never shipped** | 1.0 REJECTED | 1.0.1 |
| NYC Survive | 1.0.1 | **never shipped** | 1.0.0 REJECTED | 1.0.0 (1.0.1 REJECTED 2026-09-01) |
| Doorstock | 1.0 | **never shipped** | 1.0 REJECTED | 1.0 |

**Corrections to notes that were wrong:**

**Genuine version drift (repo ahead of store, nothing in flight):**

**In flight (re-verified 2026-09-01):** nothing is in review except Sidewise 1.0 (both platforms WAITING_FOR_REVIEW). Lexly 1.1.5 (both), Wordroot macOS 1.0.1, NYC macOS 1.0.1 and Healstack 2.3.5 (both) all came back REJECTED in the 4.3(a) wave. Voxprint iOS 1.3.8 and Toroid 1.0 sit in PREPARE_FOR_SUBMISSION.

**Re-verified again 2026-09-04, real movement since the above:**
- Voxprint iOS 1.3.8 still sits in PREPARE_FOR_SUBMISSION, unsubmitted (macOS 1.3.6 and iOS 1.3.7 both live, one version behind).
- Everything else (Bookrank, Curvely, Charwork, Litigate, Talli, Quotestreak, Doorstock, Sparkjar, Epiphany, Healstack, Wordroot, Lexly, NYC) unchanged from the 2026-09-01 read.

**Aligned, nothing to do (2026-09-01):** Litigate 1.0.3, Wordroot iOS 1.0.1, Quotestreak 1.1, Inkpress iOS 1.0.6 / Mac 1.0.7, Charwork 1.1.1, Bookrank 1.0.1, Voxprint iOS 1.3.7, Curvely 1.2.2.

**Never submitted:** Toroid 1.0 sits in PREPARE_FOR_SUBMISSION on both platforms, held for the 4.3(a) wave. (Sidewise was submitted 2026-08-28 and is WAITING_FOR_REVIEW.)

**Orphan records still cluttering the account:**

**Appeal-path correction (found 2026-08-27):** every one of the five repos' roadmaps points at
`<repo>/notes/appeal-4-3-spam.md` for the appeal draft. **That file does not exist in any of them.**
The only copy is `~/Documents/Code/brain/notes/appeal-4-3-spam.md`. The per-repo
roadmap notes also disagree about whether the appeals were filed (Sparkjar and Doorstock say
"filed", Curvely and NYC Survive say "DRAFTED, NOT FILED"); the draft's own header says
**DRAFTED, NOT FILED**, so treat all of them as unfiled until Joshua confirms otherwise.

## Portfolio gaps (audit 2026-08-30)

Competitive scan of all ~32 projects. 12 in a store, 6 in the 4.3(a) wave, ~14 never submitted.

**Four apps face thin competition, these are the portfolio:**
Talli (benefits eligibility; only rivals are Prosper Canada's Benefits Wayfinder web form and
211.ca, BC Services Card does identity, not eligibility), Litigate (self-represented litigants;
Clio/MyCase are firm-priced, CanLII is research only), Epiphany (Kubera charges $150/yr),
LEC (nobody else clients that portal).

**Eight compete with a free giant**, Bookrank/Goodreads, Wordroot/Etymonline, Curvely/Desmos,
Sparkjar/Apple Notes, Inkpress/Substack, Lexly/Duolingo, Quotestreak/everything, Charwork/TextEdit.

**Gap 1, nothing can charge.** Form 506 gates all iOS revenue portfolio-wide. Blocked on Joshua.
See `wiki/pages/paid-apps-agreement.md`. Worth asking Apple whether it accepts a *not-registered*
declaration; the portfolio is far under the $30k small-supplier threshold.

**Gap 2, nothing is measured.** Zero analytics scripts across every site, so every claim about
which app matters is a guess. Needs a Cloudflare Web Analytics beacon token (dashboard-only; the
stored token is DNS-scoped, the wrangler OAuth token has no `rum` scope). One line per site after.

**Gap 3, ASO does nothing.** No app has canonical `metadata/` checked in. Subtitle and the
100-char keyword field are the two highest-weight fields and are empty.
- [ ] Bootstrap `metadata/` for Talli, Litigate, Epiphany only. Agent-doable, not blocked.

**Done 2026-08-30:** Voxprint IAP renamed Echo Pro -> Voxprint Pro (stale since the rename) and
repriced $3.99 -> $12.99 (proceeds $11.04). Benchmark: Aiko is the same product at $19.99 one-time,
MacWhisper Pro $59; Otter/Rev/Descript are $8-30/month, so one-time is the pitch, not a discount.
The `StoreManager.swift` `isPro` flip stays blocked on Form 506, flipping it early ships a
purchase button that dies in review.

## Broken privacy policy URLs (found 2026-08-30), COMPLIANCE, not cosmetics

Apple requires a working privacy policy URL. Four apps point at dead or 404 pages. Swept every
app's `privacyPolicyUrl` and curled each one:


**Why none of these could be fixed today:** an app-info record is only editable while a version is
staged. Litigate and Bookrank have exactly one app-info each, READY_FOR_SALE, so `privacyPolicyUrl`
returns "can not be modified in the current state". Lexly's second app-info is IN_REVIEW and equally
locked. **Creating the next version record is what unlocks the fix**, do it as part of the next
release, not as a standalone draft (stray ASC drafts can only be deleted from the dashboard).

**Hypothesis for the 4.3(a) wave, now with evidence.** The listings share a template fingerprint:
several apps pointed support/marketing/privacy at the bare `heyitsmejosh.com` root, and several
more at hosts abandoned in a rename. To a reviewer that reads as one generator emitting many thin
apps. De-genericizing every listing is unblocked by Form 506 and worth doing before any resubmit.
Already fixed live: Healstack iOS and Voxprint iOS support/marketing URLs.

**Web Stripe is NOT broken** (checked 2026-08-30). `/api/stripe` returns 400 to an empty POST on
epiphany, healstack and sparkjar, the endpoint is live and validating. Talli's returns 401, i.e.
auth-gated. The rail works; what is missing is CTAs and products, not infrastructure.

## Service worker stale-HTML fix, 2026-08-31

`scripts/pwa-add.sh` generated a cache-first service worker that also served
navigations from cache. Because the HTML names the hashed bundles, one cached
page pinned an entire stale build: anyone who had visited a site before stopped
receiving updates from it. Caught on homeward, whose new landing page was
invisible in the browser while curl showed it fine.

Generator fixed, and the worker patched in all 17 apps that had it, with each
cache version bumped so existing clients drop what the old worker stored.


## WCAG contrast audit, 2026-08-31

`scripts/wcag-audit.py` reads the house `--bg`/`--text`/`--accent` tokens out of
every stylesheet and checks the pairs the landing templates actually render, in
light and dark. 64 text failures across ~15 projects, and nearly all of them are
one bug repeated: **the accent colour is used both as a fill and as link text,
but it is tuned for fill.**

- `#5B9BD5`, the shared house blue, is 2.96:1 as link text on white. It is used
  that way in bookrank, conway, curvely, numen, quotestreak, wordroot, healthstack.
- Same shape elsewhere: charwork `#D97757` 2.96, homeward `#FF851B` 2.44,
  swing `#ff851b` 2.44, sidewise `#1f4e79` 2.14 on dark, inkpress `#b8730a` 3.82,
  the portfolio's `#d9442c` 3.53, plus bcgd, wordroot, nyc on hero backgrounds.
- A handful of separate `--text2` greys also fail: bookrank/fengshui `#8f8f8f`,
  roost `#868686`, sparkjar `#8c8c8c`.

## Bulk deploy: bash 3.2 trap, 2026-08-31

A script to redeploy every app used `declare -A` for the repo-to-Pages-project
map. macOS /bin/bash is 3.2, which has no associative arrays and fails silently:
the assignment became an indexed array, every string subscript evaluated to 0,
so every repo mapped to the same project. bookrank was deployed over the
`homeward` project before it was caught on the first log line. Homeward was
rebuilt and redeployed immediately and verified on both hosts; nothing else ran.


## Native fleet rollout, real ports (2026-09-03)

Eight apps got a real port past the bare scaffold, each pushed and building:
**numen** (full expression parser + evaluator ported to Kotlin, tested,
wired to a working single-expression calculator screen — the multi-card
draggable canvas is still not ported), **cadence** (Ktor client reading the
live `/api/projects` + `/api/stats` endpoints, no GITHUB_TOKEN embedded —
that stays server-side), **bookrank** (Ktor client reading the deployed
`books.json` directly), **quotestreak** (same shape, `quotes.json`, wired to
a real playable multiple-choice streak game, not just a list), **curvely**
(ported `ios/App/Expression.swift`'s grapher parser to Kotlin, tested, wired
to a real Compose Canvas graph — fixed domain, no pan/zoom yet), **conway**
(ported `life.js`'s toroidal-grid simulation to Kotlin, wired to a real
playable Canvas grid with play/pause/step/randomize/tap-to-toggle),
**charwork** (ported `engine.js` + all 23 `presets.js` component templates
to Kotlin, tested, wired to a real tap-to-place wireframe canvas with
undo/redo), **sidewise** (Ktor client reading the public `/api/stories`
endpoint — no RSS parsing client-side, the Worker already does that).

**healstack** got a ninth port: `substances.js`'s full 200-entry reference
corpus embedded verbatim (generated, not hand-typed) plus a faithful port of
`InteractionChecker.jsx`'s real logic (severity keywords, A-mentions-B /
B-mentions-A with dedup, shared-target cross-reference), wired to a real
search + interaction-check screen. Scoped deliberately to the public,
no-auth half of the app — the 14 personal/session tools (dose log, active
stack, reminders) are Supabase auth-gated and stay out.

**lexly** got a tenth port: catalog + course JSON read live, a real
translation/mathChoice/cloze quiz flow. Login flow decided by matching the
policy already documented in lexly's own CLAUDE.md ("Auth differs by
platform, on purpose": iOS/macOS never gate content, sign-in buys progress
sync only) — so no auth was added, same as those platforms.

**dream** got an eleventh port: expect/actual `EntryStore` (java.util.prefs
on desktop, SharedPreferences on Android — desktop verified by the build,
Android follows the same interface but is unverified on-device), wired to
the live `/api/interpret` endpoint. The DISTRESS crisis-language guard runs
server-side on that endpoint already, so no client-side duplication needed.
Real journal: write, save, list, request a reading per entry.

Stopped chasing more for now — the remaining pool splits into two shapes:
**sparkjar** got a fourteenth port: `SparkjarClient` reads the public
`GET /api/posts` browse + detail endpoints (no auth needed for reading,
`api/posts.js`'s GET routes are public by design). Posting/commenting/
voting are session-cookie gated and deliberately not attempted here.

**litigate** got a sixteenth port, decided deliberately rather than skipped:
single-user Supabase email+password sign-in (matching the existing iOS/
macOS policy, no signup form), fetching the account's own `brief_data` row
as a raw JsonElement rendered generically — no case-shaped struct, no
literal case content anywhere in the module, matching
`NativeFragments.swift`'s "types and empty containers only" rule exactly.
`tools/check-no-case-content.sh` was extended to scan `kmp/` too (it only
covered ios/macos/web before) and passes clean.

**epiphany** got the seventeenth port: public market data only
(`/api/fear-greed`, `/api/sp500`), no login initially — `portfolio.js`,
`statements*.js`, `broker/`, `stripe*.js` (real bank/brokerage data)
deliberately untouched, reusing the house policy from 2026-08-30's
MCP-endpoint ranking. **Login added in a follow-up pass** (2026-09-04):
`Auth.kt` ports the app's own cookie-session scheme (`POST /api/auth
?action=login`, reads `epiphany_session` from `Set-Cookie` — this app rolls
its own auth, not Supabase), and `PortfolioClient` reads the authenticated
`GET /api/portfolio?action=get` read-only (no save/edit path). Statement
upload and broker connect are still untouched.

**All 17 apps in the queue now have a real port past the bare scaffold.**
Every one builds, every one with a commonTest carries a passing suite. What's
still explicitly out of scope, by app, tracked as its own decision rather
than debt: numen's draggable multi-card canvas, curvely's pan/zoom, dream's
Android storage path unverified on-device, lexly's sentence/listening/match
exercise types + progress sync, roost's real street anchors + i18n,
inkpress's feed management UI + on-disk cache, wordroot's UI-language picker,
sparkjar's posting/commenting (needs its own login decision), litigate's case
data rendering is generic (no per-case UI), epiphany's portfolio view is
read-only and statement/broker access is untouched. No CI release workflow
yet for `.msi`/`.deb`/`.apk` — still local builds only.
- **Genuinely more parsing work**: wordroot (wikitext regex per Wiktionary
  edition).

**inkpress** got a thirteenth port: a hand-rolled minimal streaming XML
tokenizer (no library — start/end elements, attributes, CDATA, entities)
driving a field-for-field port of `JournalFeedService.swift`'s FeedParser.
Handles both the offset (`-0400`) and named-timezone (`EDT`, `GMT`) RFC822
date forms the Swift version was specifically fixed to handle, and the same
media:thumbnail > enclosure > first-\<img\> image-priority logic. 5/5 tests
passing against real RSS+Atom shapes. Scope: seed feed list only (no
add/remove UI), no on-disk cache.

**roost** got a twelfth port: the Park-Miller LCG seeded listing generator
and the market tables (79/63/35 country entries) ported faithfully — same
constants as the web app's math, so a place+mode produces the same listing
shape. Real Nominatim search wired in. Scoped without Overpass real-street
anchors (the generator already had a centroid-jitter fallback and this
always takes it) and without the 26-language i18n.

- [ ] Next session: pick one auth-gated app and actually decide the native
  login UX (Supabase email+password token exchange is the same on Android/
  desktop as iOS, so this isn't blocked technically, just needs a chosen
  scope per app) before doing all four the same way.

## Native fleet rollout, `kmp/` scaffolding (2026-09-03, DONE — bare scaffolds only)

[[project-native-fleet-rollout]]. All 17 apps in the queue now have a `kmp/`
Android+desktop Compose scaffold (gradle wrapper, package `com.nulljosh.<app>`,
one placeholder screen), copied from `homeward/kmp` and stripped of its
listings code. Each compiles clean (spot-verified on numen and curvely with
`gradlew :shared:compileKotlinJvm :composeApp:compileKotlinDesktop`), and each
is committed + pushed to its own repo. **None of them have real UI or a data
port yet** — every `Placeholder.kt`/`AppScreen.kt` carries a `ponytail:`
marker naming the gap. Apps done this pass: numen, curvely, charwork,
epiphany, inkpress, lexly, sparkjar, healstack, wordroot, quotestreak,
cadence, roost, dream, sidewise, litigate, bookrank, conway (toroid shares
conway's repo, no separate scaffold needed).

- [ ] Port each app's real read path and UI into `commonMain`, one app at a
  time. Easiest first: apps whose data is static/local (dream, cadence,
  numen's parser) or a public read like homeward's Supabase table, before
  ones needing new auth plumbing (litigate, sparkjar).
- [ ] No CI release workflow yet for any of them — `.msi`/`.deb`/`.apk` are
  built locally only. Needs a GitHub Actions matrix (windows + ubuntu
  runners) on a tag once more than one or two apps have real KMP code.

## Whitepaper why-refresh (queued 2026-09-12)
Refresh every WHITEPAPER.md with "why this feature exists" + "why this product exists" framing (not just what it does).
Done: curbfind, weather.
Remaining (~53): everything else in ~/Documents/Code with a WHITEPAPER.md. Run after weekly usage resets (Sat).

## Landing sync to the Plank pattern (started 2026-09-26, Joshua: "sexiest landing in the codebase")
Shared drop-in lives on the portfolio: `https://heyitsmejosh.com/landing.css` + `landing.js` (lp- prefixed classes, source in nulljosh.github.io). Reference conversions: `plank/site/index.html` (origin) and `keyrate/index.html` (first sync, shows the recipe on a page that already had the device-frame demo).

Recipe per page, one repo at a time, verify before deploy:
1. After tokens.css add `<link rel="stylesheet" href="https://heyitsmejosh.com/landing.css">` and `<script defer src="https://heyitsmejosh.com/landing.js" data-shape="bars"></script>` (dots or rings if bars clash with the app's own look).
2. Top of body: `<div class="lp-rule" aria-hidden="true"><span>Name</span><span><a href=GITHUB>GitHub</a></span></div>`. Same rule as the footer.
3. Hero becomes `<header class="lp-hero">`: `.lp-mark` with the existing icon, `<h1>Introducing <span class="brand">Name.</span></h1>`, `.lp-eyebrow` = the old tagline, `.lp-lede` = the old description, `.lp-cta` with the old buttons as `.lp-btn` and `.lp-btn.lp-solid`. Keep the copy, never invent.
4. Existing device-frame demo moves directly under the hero inside `.lp-stage`, followed by `<p class="lp-cap">Fig. 1 · ...</p>`. Retire any old hero background effect.
5. Optional `.lp-facts` row, real numbers only, never lines of code.
6. `lp-reveal` on each following section.
7. Screenshot headless at 1280x1400 and 500x1300 with Chrome, look at both, then the repo's wrangler deploy, commit, push. No em dashes.

Done: plank, keyrate.
Queue (real marketing landings with a cf deploy): bookrank, breathe (windgate), cadence, conveyer, costanza, dream, fieldbook, homeroom, hormuz, inkpress, madobe, nimble (docs/), notate (docs/), nyc, plain, pwnlingo, quotestreak, seamark, sidewise, siftbox, sparkjar, swing, tripwire, weather, wordroot, homeqi, lexly, conway, curbfind (hero is the blurred app, adapt gently).
Skip: joshuatree and turing (already the pattern's parents), joshuatree-* worktrees, tiny index.html app roots (blockframe, curvely, epiphany, healstack, numen, talli, roost, monocode), journal, notes, plan, logans-frenchies, nulljosh.github.io, vancouvervice, gato, litigate.
Budget note: each conversion is roughly 3 to 5 percent of a session window when done in the main session. Route batches of five to one Sonnet subagent at a time, 15 minute cap, never a fan-out.

## Ingested 2026-10-01
- [ ] Apple Watch: full support across the whole codebase.
- [ ] Liquid glass icons for all apps via Icon Composer; make it a skill.
- [ ] Remove share button from all apps (memory says stripped 2026-09-23; verify nothing left).
- [ ] GitHub Actions hit 90% of the free 2,000 min (1,820 used) for nulljosh in the cycle that reset 2026-10-01. Cut CI minutes or set a $0 budget before next month's cap. (screenshot: brain/attachments/2026-10-01/github-1.png)
- [ ] ASC triage from phone screenshot: rejected or flagged are Windgate iOS+macOS 1.0, Plaintxt iOS 1.0.0, Lexly iOS 1.1.6, Siftbox iOS+macOS 1.0, Madobe iOS+macOS 1.0.0, Curbfind iOS 1.0.0, Healstack iOS 2.3.6 + macOS 2.3.5, Sidewise iOS 1.0. Charblock iOS 1.1.2 pending. (screenshots: brain/attachments/2026-10-01/asc-1.png, brain/attachments/2026-10-01/asc-2.png)
- [ ] BLOCKED on Joshua: Stripe action required, all overdue: accept terms of service, provide a phone number for the account rep (Joshua Trommel), provide a title. Incoming charges paused since 9 Jan 2025, payouts paused since 10 Dec 2024. (Q: which Stripe account? screenshot: brain/attachments/2026-10-01/stripe-1.png)

## Ingested 2026-10-02
- [ ] Some app keeps talking out loud using the macOS say command. Find it and fix it.

## Ingested 2026-10-16
- [ ] Joshua Tree: GitHub screenshots need updating (README screenshot shows v3.9.3). Update and simplify the guide markdown, architecture and roadmap. (screenshot: brain/attachments/2026-10-16/joshuatree-1.png)
- [ ] Joshua Tree Twitter: update avatar, url etc. Simplify the changelog tweet format.
- [ ] Millie (was Secretary): get a Twilio key. Research ElevenLabs Reception (https://elevenlabs.io/docs/reception-ai/overview) and integrate the receptionist (https://elevenlabs.io/docs/reception-ai/receptionist/overview) into the millie project.
- [ ] Inkpress + Sidewise: compare similarities and differences. Should we merge them? Which is more developed? Which can be merged into which?
- [ ] Refresh all screenshots across all repositories.
- [ ] Apple Developer: can we switch the developer name to Jaybulb, or is it stuck on Joshua Trommel? The developer account also needs its website updated for the domain change. (screenshots: brain/attachments/2026-10-16/app-store-administration-2.png, brain/attachments/2026-10-16/app-store-administration-3.png)
- [ ] ASC emails flagged "probably spam" 2026-10-14 (no action unless a real rejection shows). Free App Store Account Audit link saved: https://activationpal.com/tools/app-store-account-audit
- [ ] Jaybulb: who are we? Write the mission statement and the vision.
- [ ] Product Hunt: lots of projects are missing (Joshua Tree for one). Are the posts stale too? Icon and other details are stale.
- [ ] LLMs: build more evaluations.
- [ ] Make skills: a Figma UI skill and a Dribbble/Mobbin UI skill.

## Ingested 2026-10-25
- [ ] Figma: research a Figma MCP and Claude skills etc, or build one ourselves? (Ultrathink.)

## Ingested 2026-10-29
- [ ] Coda and Kernel had no GitHub homepage URL, now set (coda.jaybulb.com, kernel.jaybulb.com). Check the other split-out repos have one too.

## Ingested 2026-10-30

## Ingested 2026-10-31
- [ ] Sidewise: delete the app record (6806028670) from App Store Connect. It was retired 2026-10-28, iOS 1.0 shows Rejected and was never approved (brain/attachments/2026-10-31/sidewise-1.png). Apple only lets a never-approved record be deleted, so try `asc` first.

- Obsidian graph view "art" (2026-07-18): graph is force-directed. Export nodes/edges, render with d3 at fixed positions for a custom shape. Side project.

## Landing audit 2026-11-01 (live sites, desktop and phone)
- [ ] Echo, Talli, Airwell, Numen, Plank, Pan, Cyllene: fixed today (tagline H1, bold system type, no wrapping buttons)

## Ingested 2026-11-06
- [ ] Sketchy bar: uninstall? It is running now, and duke has a SketchyBar item. Question: is that one going too?
- [ ] Cloudflare Workers AI deprecates older models on 2026-11-20. Repo grep hit only Kernel (filed there); recheck any Worker that lives outside this tree.

## Stashed 2026-11-07 (late)
- [ ] 2026-11-07 late: new feature-specific replies sent and verified on all 6 threads of Elah, Co-Stanza, Sighting (one platform per app had never been answered; Horula and Atlin cleared 4.3 by reply alone). Oohaah was removed (Chatroulette-style, guideline 1.2). Rejections left (ledger pulled 2026-11-07): Elah iOS 2.1.0 + Mac 1.3.0, Co-Stanza iOS+Mac 1.0, Sighting iOS+Mac 1.0, Plaintxt iOS 1.0.0 (4.3 concept verdict, parked). Next: `asc web review show --app <id> --plain-text` each, real fix, then resubmit or reply. Never resubmit unchanged. In review now: Melete, Pan, Echo, Bugle, Coda, Cartons, Nimble, Icelus, Machaon, Cyllene, Blackcomb iOS, Scrounger iOS. Revoke key SJRG5NNJUU after Cyllene review.

## Ingested 2026-11-08

## Ingested 2026-11-13
- [ ] "Why is oohaah on asc" and "Sidewise: why is it still on App Store Connect". Both projects are gone but their records remain. Same fix as the orphan records below: remove from sale, turn off new territories in the dashboard, then `asc web apps delete`.
- [ ] GitHub / portfolio cleanup: keeps approaching 50 repos and probably 20 listed projects. Make a shortcut or skill for this if one doesn't exist, and get it down to 20 to 30 max.
- [ ] Confirm we have a skill for refreshing a GitHub repo's description and URL, and one for cleaning messy repos (loose files, extra markdowns). `/tidy` covers the second. Nothing covers the first yet.
- [ ] GitHub starred: create a skill that scans the repos we have starred on GitHub and ingests them into the wiki, then how we could integrate them.
- [ ] sync: create a skill for syncing our repos. "Like how can our apps connect better." Question for Joshua: shared sign-in and data across apps, or keeping repo files in step?

## Ingested 2026-11-14
- [ ] (Note "Pull request") Check GitHub for pull requests and handle them all, probably stale. Make a skill for it too. As of 2026-11-14: 3 open, all joshuatree (loop handoff 13.3.1, 13.4.0 to 13.5.0, 13.3.0).
- [ ] (Note "Tech crunch") Make mockup TechCrunch-style articles for each shipped product, then a skill for it. Keep them in our own styling, no TechCrunch branding if they are ever published.
- [ ] (Note "Producthunt") Update the Product Hunt posts (the `launch` skill), post any that are missing, update screenshots etc.
- [ ] (Note "Twitter") Posts about products are stale and some products are missing. Needs an update and a skill (`launch` covers X posts; extend it).
- [ ] (Note "Skills") Clean up skills, merge what we can, and organize them somehow.
- [ ] (Note "Mobbin") A skill like `mobbin` that researches landing pages of projects similar to this one and then integrates them. Confirm the skill name, then run it.
- [ ] (Notes "Sidewise", "OohAah", asked again 2026-11-16) (Note "Sidewise") Sidewise is still on App Store Connect, super stale, should be deleted (it became Bugle). Same with oohaah. Steps from the orphan block above: remove from sale, turn off "Available in new territories" in the dashboard, then `asc web apps delete`.

## Ingested 2026-11-16
- [ ] (Note "Keychain") Organize the keychain, and make a skill for it.
- [ ] (Note "Twitter") Make a skill that gets us X Premium. Is it really $20/month? If so we need to actually use it, for SEO etc.
- [ ] (Note "YouTube") We have a YouTube cleanup skill, right? Run it: move all Watch Later into 3-5 folders, grab transcripts and summarize, then remove the videos from Watch Later and delete the playlists. Same idea with the Twitter skill.
- [ ] (Note "Money") A money skill: check App Store Connect analytics for purchase history across our apps, suggest monetization improvements across the suite, and suggest posting skills (Product Hunt, Twitter) to post everything.
- [ ] (Note "Cleanup") Slim GitHub repos down to 5-10, maybe 15-20, not 50. Combine similar projects. Do the same on the portfolio and the App Store.
- [ ] (Note "Cleanup", screenshot) macOS says a Software Update is available but needs more storage space (brain/attachments/2026-11-16/22180-1.png). Run /cleanup, then install the update.
- [ ] (Note "Dotfiles") Its hero background animation is awesome, use it as a model (vault design-system.md). How can we bump this project?
- [ ] (Note "No Starch") Scan nostarch.com, especially AI + machine learning, computer science, general programming, hacking & computer security, hardware/DIY, programming, system administration. List every book in those lists (all pages), then rank them by relevance to our codebase.
- [ ] (Note "Research") Licenses: which are best for our repos? And privacy policies.
- [ ] (Note "Jaybulb") info@jaybulb.com is configured in iCloud; can we make it hello@ instead? And check the cold emails we sent out.

## Ingested 2026-11-18
- [ ] Skills: what's installed, which came preinstalled, can we clean up, can we sync into the dotfiles repo? Need a verify skill to confirm something, whatever the parameters are. Also check GitHub stars on that skills repo.
- [ ] Security: sweep our codebase repos with a security code review.
- [ ] New skill: GitHub cleanup of issues and PRs, better labels, organization.
- [ ] New skill: Photos cleanup that opens macOS Photos and organizes it, e.g. a folder for book screenshots.

## Ingested 2026-11-23

- [ ] **Labs**: Clean up GitHub repo
  - And fix the fucking tests
  - I’ve got too many emails
- [ ] **Sidewise**: Why is it still on asc
  - Can we not delete it??
- [ ] **Monetization**: How to setup stripe with all apps
  - And publish them etcetera
  - Distribution??? Marketing?

## Ingested 2026-11-29
- [ ] Labs README is stale (screenshot brain/attachments/2026-11-29/23339-1.png)
- [ ] Notes screenshots only: Logo inspiration (23376-1.png), Cleanup (23558-1.png), Best in class, Scroll.show, Appslight; images saved in brain/attachments/2026-11-29/ if wanted
- [ ] ASC: Sightings, Scrounger, Cartons (no detail given)

## Ingested 2026-12-07
- [ ] (Note "Asc") App list with no other detail: Kernel, Flamingo, Stormy, Scrounger, Sighting, Cartons. Q: next up on App Store Connect, in that order?
- [ ] (Note "ProductHunt") Stale names: Plaintxt, Notate.
- [ ] (Note "GitHub") README needs a standard across all repos, structure and design etc.
- [ ] (Notes "Security", "Cloudflare") Read-only post-quantum crypto audit across the repos. Prompts are in the vault, `x-cloudflare-and-infra.md`.

## Ingested 2026-12-08
- [ ] Liquid Glass: update our skill (`ui`, and `apple` where it covers glass) to follow Apple's guidelines, then run it across Joshua Tree. https://developer.apple.com/documentation/technologyoverviews/liquid-glass (Question: Joshua Tree's version 20 plan says flat shapes, no glass. Is this for the versions before 20?)

## Ingested 2026-12-14
- [ ] (Note "Neglected") Apps that have had no attention lately, in this order: Cartons, Sighting, Scrounger, Mailbag, Kernel (latest), Stormy, Flamingo, Melete, Davey, Gastown.
- [ ] (Note "Mobbin") "Bump Mobbin skill to use inspicado.com. It's more open and free etcetera. And rename skill to more generic UI something." Skill lives in `dotfiles/claude/skills/mobbin`; a `ui` skill already exists, so pick another name.
- [ ] (Note "Reddit") Respond to post. Make a bot for it. Same with Twitter. Refresh the posts, plus a Product Hunt tweet. Replies and posts need Joshua's yes.

## Ingested 2026-12-17
- [ ] (Note "Reddit") Build a bot that responds to comments like these on the jmux post (brain/attachments/2026-12-17/24230-1.png). Unanswered questions on the jmux post: dawedev asks what happens to a worktree once its branch is merged or dropped, does jmux remove it; partrita asks whether the sidebar reads the agents' hooks or system notifications, and suggests last event plus timestamp per pane instead of one waiting dot; paulsonfanboy134 asks if you really need multiple agents at once. 6 comments in all. Same ask as the 2026-12-14 Reddit item; replies need Joshua's yes.
- [ ] (Note "Product hunt") And Twitter: the skill should update stale posts too.
- [ ] (Note "License") Create a skill that works out which license to use for code and creates it for us. (Note said "for cool".)
- [ ] (Note "Muse") See if we can direct it with Claude. Then post some things on Facebook Marketplace, pave the way, then post there and on Scrounger. Posts need Joshua's yes. (Question: which Muse?)
- [ ] (Note "Mac") New app idea: a little Apple app that scans the Mac's specs and estimates how much it is worth if you were to sell it right now.
- [ ] (Note "Transit") New app idea: native transit app.
- [ ] (Note "Stanza") Title only. Question: Costanza (Co-Stanza on the store)? What was wanted?
- [ ] (Note "Journal") Overview. iOS app blueprints(?)
- [ ] (Note "Labs") "Dissect". One word only. Question: break labs up into repos, or audit it?

## Ingested 2026-12-19
- [ ] (Note "GitHub readme structure") All READMEs should follow the same structure: 2-3 badges etc, a screenshot or GIF or two. Same ask as the 2026-12-07 README standard item.
- [ ] (Note "Icons") Icons list, no other detail: Gastown, Mirage, Joshemon, Toroid, Duke, Plank, Grouse, Doorstock + bcgd, Melete. (Read as: these need new icons, the `icon` skill.)
- [ ] (Note "App Store") Animated banners sweep.
- [ ] (Note "Reddit") Screenshot only: the r/SideProject thread on his post. Someone two years into a routine manager for structured, repeating lists got "Ship it" and answered that they will release it soon, thanks. Question: reply, or just kept as an example? Replies need Joshua's yes. (brain/attachments/2026-12-19/24343-1.heic)

## Ingested 2026-12-22
- [ ] (Note "bcgd") Fix GitHub URL. Refresh README.
- [ ] (Note "Product Hunt") Some of the icon thumbnails are glitched? The profile screenshot shows Horula with a cropped screenshot as its icon, and Machaon and Plank with white corners. Stale names there: Horula (Tocks), Curbfind (Scrounger), Plaintxt (Plain). brain/attachments/2026-12-22/24500-1.png
- [ ] (Note "Product Hunt") Are we missing any apps on there?
- [ ] (Note "Product Hunt") Refresh projects like Joshua Tree, screenshots etcetera.
- [ ] (Note "Revenue cat") Set up RevenueCat with all our apps. Confirm Stripe is there too. "It's done in Kernel?" Answer from Kernel's roadmap: account, plans and entitlement are set up, but the app does not use it yet.
- [ ] (Note "Reddit") Reply to these three on r/SideProject. Joshua approves every reply. (1) OneBasic1324: "are there any paid features in your app? and does apple pay us money for number of downloads? how does it work" (2) partrita: "haha fair enough, glad it helped catch that! uv's global cache linking really makes separate worktree envs feel effortless." (3) Liwiky: "How did you go about 'legalizing' it as a secure app? How did you manage to keep the app secure while handling sensitive data and avoid future lawsuits?" brain/attachments/2026-12-22/24467-1.png, 24467-2.heic, 24467-3.heic
- [ ] (Note "Website") How to take payment for an invoice? From email etcetera. Professional mode. (Question: which website, bcgd or jaybulb.com?)
- [ ] (Note "Dotfiles") Refresh footer to match Joshua Tree.
- [ ] (Note "Dotfiles") Sync any new changes into the repo.
- [ ] (Note "Dotfiles") See how we can get this hooked up with jmux.
- [ ] (Note "Labs") Cleanup/tidy and unpack and ship.
- [ ] (Note "Aso and seo skills") Keywords etcetera. Loop over all projects.
- [ ] (Note "Twitter") Cleanup, ingest and organize. See what we can do. Refresh graph/web.
- [ ] (Note "Photo organizer skill") Open macOS Photos and create a plan to organize them: books, selfies and so on. Make a few categories, like five or ten.
- [ ] (Note "Skillhub") Find the folder. Finish the Claude courses.
- [ ] (Note "Jobs") Analyze this video: https://youtu.be/k72aCBm7Jpk ("How To Sell Like Steve Jobs", Founders Podcast). "What we will do with your money", in plain English. "Let's do this."
- [ ] (Note "Vault") What is this repo? (README answer: private side projects, one folder each.) The second half of the note is in the wiki, `logans-frenchies.md`.
- [ ] (Note "Posthog, Pinecone, Upstash, Clerk, Sentry") Five service links, filed in the wiki, `services-tools.md`.

## Ingested 2026-12-25
- [ ] (Note "RevenueCat") Reset credentials. Confirm it's in all apps. Adds to the 2026-12-22 RevenueCat item.
- [ ] (Note "Producthunt") Any stale posts? Which are scheduled, which aren't?
- [ ] (Note "Twitter") Are any of our projects, repos or App Store apps not on Twitter yet? Get all our posts on there; most if not all are there already.
- [ ] (Note "Distribution") Make a TikTok trailer / demo video of our best app, then scaffold across our codebase. Post it all on our account etc. Possible tool: https://virlo.ai/ (TikTok analytics, note "Virlo").
- [ ] (Note "Bcgd") Website comparison video :) Old site against the new one.
