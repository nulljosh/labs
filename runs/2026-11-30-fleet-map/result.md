# Fleet map, refresh

`fleet.svg` at the labs root, rebuilt from current repo names. The 2026-10-02 map still showed notate, litigate, curvely, nyc, hackrange and other old names, plus projects that are gone.

- Projects: every non-archived nulljosh repo (`gh repo list`), plus the labs folders. Renames resolved through GitHub's redirect on the old name.
- Store dot: live in the Canadian App Store, checked with `itunes.apple.com/lookup?id=<ASC id>`. 29 of 30 ASC apps are live. Stormy is the one that isn't yet.
- Service lines: a `git grep` over code files only (no markdown) for supabase.co, Stripe, api.resend.com, Workers AI bindings and api.jaybulb.com. A heuristic, so a stray script counts as a use.
- No review/rejected tint this time: `asc` was not signed in on this Mac.
- Palette: white and cool greys, overridden in `render.py`. The shared `glass.py` palette is untouched.

Rerun: `python3 runs/2026-11-30-fleet-map/render.py`.
