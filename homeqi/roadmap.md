# Roadmap

- [ ] iOS is built and parked, not shipping yet -- 2026-08-30. A new bundle ID for a
  single-book reader is the exact shape Apple rejected seven times in the open
  4.3(a) wave, and the 5.6 suspension only lifted 2026-08-18. Revisit
  `com.heyitsmejosh.fengshui` registration once those replies resolve.
- [ ] Consider macOS target once iOS is stable (see uprighty/ios/project.yml for the pattern)
- [ ] Add more chapter content beyond the single Good Fengshui summary if the app grows

## WebMCP + REST API rollout -- assessed and closed 2026-08-27

Not doing this here. Static long-form reader. Table of contents and scroll-jump only; nothing is created or saved.

A tool on a page like this would be `get_page_content`, which spends an
agent's context restating text it can already read. That is noise, not
coverage, and it makes the honest tools in the other repos harder to find.

Shipped instead in: epiphany, healstack, roost, curvely, wiretext, litigate,
cadence, sparkjar, lexly, talli, quotable, wordroot, newsline, nyc, notes,
bookrank, homeward.

**Reopen 2026-08-30.** The premise above no longer holds -- the page now saves an
assessment, so there is real state an agent could read and write
(`get_assessment` / `answer_question`). Worth a second look, not urgent.
- [ ] native (kmp) port — sibling apps have one, this doesn't (project-sync 2026-09-05)

## Millstream, not done (2026-12-29)
- [ ] App Store submission: needs Joshua's 2FA sign-in, no app record yet, and the one-a-week limit
- [ ] iPhone LiDAR scan (`ios/RoomScan.swift`) is built but untested on a phone
- [ ] iOS screenshots and QA pass
- [ ] millstream.jaybulb.com domain: Joshua adds it in Cloudflare
- [ ] A room is placed wrong in the house model (Joshua's own layout, never committed)
- [ ] No way to drag rooms yet
- [ ] Check `sw.js` never caches an HTML fallback for a script: a script fetched mid-deploy broke the 3D in the WebKit app until its cache was cleared
