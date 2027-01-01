# Cove

A friends-only social network. Read `SOUL.md` and `RULES.md` before changing anything; RULES.md "For builders" binds every agent here.

- `src/worker.js` is the whole server (Cloudflare Worker, D1). `site/` is the page, plain JS, no build step.
- `test/d1.mjs` stands in for D1 on Node's SQLite, so tests and `node dev.mjs` run the real Worker with no wrangler.
- Sign-in is jaybulb-api (`site/spark.js` is a copy of `jaybulb-api/client/spark.js`). The Worker asks it whose token this is. `DEV_AUTH` is for dev.mjs and tests only; a test fails if it shows up in wrangler.toml.
- Every post, like and reply goes through `visiblePost` or the friends-only feed query. Add new reads there, not beside it.
- A post with a `group_id` is for that group only. Any query that lists a person's or a friend's posts needs `p.group_id IS NULL`, and any that lists a group's needs `NOT_BLOCKED`.
- A post with `close = 1` is for the author's picks in `close_friends`. Any query that lists someone's posts needs `CLOSE_OK`; nobody but the owner is ever shown the list.
- No counts of people in the API or the page. A test greps for them.
- `roadmap.md` is the queue. The loop does the top item each pass.
- Blocks hide two people from each other both ways through the `hidden` set in `route`; any new place a person can show up has to check it.
- Reports keep no copy of what was written (deleting deletes). Staff are the member ids in the `STAFF` var; locally, come in as `mod`.
- A friend request that was turned down stays as a `no` row so it can't be re-sent; `reads()` decides what each side is shown. Never tell the asker.
- Photos live in D1: one row in `photos`, the bytes in `photo_files` (R2 isn't switched on for the account). A trigger removes the bytes with the row, so cascades are covered too. D1 takes 100 values a query and 50 bytes in a `LIKE`; `test/d1.mjs` refuses more. The page fetches photos with the token, never a bare `<img src>`.
- Limits live in `LIMITS` and count existing rows; there is no activity log.
- Live at cove.jaybulb.com since 2027-01-01. `wrangler deploy` from here; the database has real people in it now, so a schema change needs a migration, not an edit to `CREATE TABLE`.

Done means `node --test test/*.test.mjs` passes and the changed screen was looked at (`~/.claude/skills/ui/shot.swift` against `node dev.mjs`).
