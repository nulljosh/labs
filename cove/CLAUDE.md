# Cove

A friends-only social network. Read `SOUL.md` and `RULES.md` before changing anything; RULES.md "For builders" binds every agent here.

- `src/worker.js` is the whole server (Cloudflare Worker, D1). `site/` is the page, plain JS, no build step.
- `test/d1.mjs` stands in for D1 on Node's SQLite, so tests and `node dev.mjs` run the real Worker with no wrangler.
- Sign-in is jaybulb-api (`site/spark.js` is a copy of `jaybulb-api/client/spark.js`). The Worker asks it whose token this is. `DEV_AUTH` is for dev.mjs and tests only; a test fails if it shows up in wrangler.toml.
- Every post, like and reply goes through `visiblePost` or the friends-only feed query. Add new reads there, not beside it.
- No counts of people in the API or the page. A test greps for them.
- `roadmap.md` is the queue. The loop does the top item each pass.
- Not deployed. RULES.md builders 8: no public sign-up until block and report work.

Done means `node --test test/*.test.mjs` passes and the changed screen was looked at (`~/.claude/skills/ui/shot.swift` against `node dev.mjs`).
