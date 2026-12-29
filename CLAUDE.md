# tweets

Saved tweets as a searchable map. Live at tweets.jaybulb.com (sample data). Public repo.

- `node src/build.mjs [tweets.json] [out.html]` makes one self-contained page from `src/template.html`
- `sh scripts/install.sh` builds the Mac app (`app/main.swift`) and installs it
- `sh scripts/qa.sh [folder]` tries to break it (tests, then a test build of the app); must end with 0 failed
- Site: `node src/build.mjs src/sample.json site/demo.html && env -u CLOUDFLARE_API_TOKEN npx wrangler deploy`

## Rules
- Never commit real tweets: `tweets.json`, `index.html`, `src/parse.py` are ignored. `src/sample.json` is made up
- macOS 13 is the oldest target. No packages
- Icon is drawn by `brand/icon.swift`
- The page runs one script (hashed in its security policy) and talks to nothing. Test hooks stay inside `#if QA`
