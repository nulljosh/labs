# Dream

Dream journal with interpretation and voice entry (Speak button, Whisper on Workers AI via /api/transcribe). Live at https://dream.heyitsmejosh.com

## What it is
User writes a dream, app stores it, an LLM returns an interpretation. Value accrues over
time: the app reads the user's *history*, not just the one entry, so the interpretation can
say "this is the fourth time you have dreamt about the same house."

## The one rule that shapes everything
**Interpretation is generated from the whole journal, not the single entry.** Any design
that treats a dream as a stateless prompt is the wrong design, that is a chat window with
extra steps and there is no reason to use this app over Claude directly.

## Stack (v1 as built)
- One Worker serves everything: `worker.js` routes `/api/interpret` to `interpret.js` and
  hands every other path to the static assets in `web/`. **Pages was the obvious host and
  does not work here**, Pages config rejects the `unsafe` rate-limit binding, and an
  unthrottled public endpoint that bills Workers AI is worse than a slightly odd layout.
- Model: `@cf/meta/llama-3.3-70b-instruct-fp8-fast` on Workers AI. **No API key, no paid provider**, the
  user's standing call is that users don't get billed-for AI yet. Swapping to Anthropic later
  is one function body.
- Storage: `localStorage` only. No accounts, no Supabase, nothing server-side. Supabase +
  RLS is v2 and the rules below apply the moment it lands.
- iOS: native SwiftUI later, talking to the same Worker. Not a WebView wrapper, that is a
  guaranteed 4.2 rejection.

## Privacy is the product constraint
Dream text is intimate. Rules, not aspirations:
- Row-level security on every table, keyed to auth.uid(). No service-role key in any client.
- No analytics on dream content. Ever. Counts and timestamps only.
- Export and delete-everything are v1 features, not "later".
- Never log a dream body server-side, including in Worker error paths.

## The prompt is the product
`SYSTEM` in `interpret.js`. Two things it earns its length for, both found by testing:
- **Fabricated recurrence.** The first version cited a date whose entry had nothing in
  common with tonight's dream. The prompt now requires naming the shared detail out loud
  ("the same rising water as in the Mar 3 entry") so the person can check it, and forbids
  citing a date it cannot quote a detail from.
- **Full sentences.** Without it the model returns fragment lists that read like a horoscope.

## UI decisions worth keeping
- **Cmd/Ctrl+Enter saves.** Capture speed is the retention problem; reaching for the mouse
  at 6am is where a fragment gets lost instead of logged.
- **Delete is two-step** ("Delete" -> "Delete for good?", disarms after 4s). There is no
  undo, no backup and no server copy, so a single mis-click is permanent. Inline rather
  than `confirm()`, which is a modal nobody reads.
- **Export shipped early**, ahead of its v2 slot in the roadmap. With localStorage-only
  storage, clearing site data is total loss; a JSON download is the only backstop until
  accounts land.
- **One live region** (`#status`), not `aria-live` on the entry list, the list is rebuilt
  on every render, so a live region there re-announces the whole journal each time. Focus
  is moved to the new reading after a render for the same reason: the node it was on is
  gone.

## Interpretation guardrails
Not a therapist, not a psychic. The copy and the prompt both stay on the side of
"here is what recurs in your own writing" rather than "this means you will meet a stranger."
Mental-health-adjacent content (self-harm, acute distress) gets a plain resources line, not
an interpretation. **The prompt instruction alone does not work**, tested with an explicit
suicidal dream and the model interpreted it anyway. So the real guard is `DISTRESS`, a
deterministic regex in `interpret.js` that returns the resources line before any model call.
Keep it. A false positive costs one reading; a false negative interprets a suicide note.
The footer carries a standing resources line too, because neither guard catches everything.

## Hero
One rounded card holding Rousseau's *The Sleeping Gypsy* (1897, public domain), with the
writing card overlapping its bottom edge so the first thing to do is write. `web/land.css`
is the landing stylesheet shared with Sighting, Scrounger and Homeqi (copied, not linked);
`web/style.css` holds what is Dream's own. The old `web/bg.js` shader is gone.

## House rules that apply here
No purple, no teal, no gradients, no emojis, no border-stripe accents, no monospace UI.
Sans-serif only (SF or Helvetica via `--font-body`). Design tokens come from
`nulljosh.github.io` `tokens.css`, edit that, do not fork a theme.
