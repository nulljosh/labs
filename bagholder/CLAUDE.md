# Bagholder

First-person browser game, no build step, nothing to install. Serve `web/`.

Live at bagholder.jaybulb.com. Pages project `bagholder` (its pages.dev name is `bagholder-1wv`). Deploy: `npx wrangler pages deploy bagholder/web --project-name bagholder --branch main`. A push deploys nothing. It is also on Scold, so keep `/privacy` there.

- `web/logic.js` is the rules, no DOM, plain JSON state. Test with `node --test`.
- `web/cast.js` is the people, deals and shared lines. `web/voices.js` is each caller in their own words. `web/story.js` is Maud Pell's scenes. No DOM in any of them.
- `web/world.js` is the first-person view (walking, sitting, people). `web/places.js` builds the three rooms, `web/people.js` prints and poses the avatars. three.js lives in `web/vendor`, copied in.
- `web/ui.js` is the shared state and top bar. `app.js`, `call.js`, `knock.js`, `floor.js` and `after.js` are the screens. If WebGL is missing, `scenes.js` and `art.js` draw a flat version, so keep both working.
- `web/audio.js` makes all the sound.
- Open `/#qa` to get `window.qa` and jump to any screen.
- It is an original game. Never add names, lines, scenes or looks from a film, or real people and companies.
- The victims are the point. Every sale needs a reason and a line at the hearing.

## The loop

A `/loop until it is AAA Quality` is running on this game. Its handoff, with the restart prompt, is in `docs/LOOP-HANDOFF.md`. Read that first.
