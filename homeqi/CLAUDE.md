# Homeqi

Feng shui home assessment condensed from Eva Wong's *Good Fengshui*. Live at homeqi.heyitsmejosh.com. Renamed from fengshui 2026-09-03; the Cloudflare Pages project is still `fengshui`.

- Web is the product. `ios/` is a reader-only wrapper, parked. `watchos/` is a companion
- 24 questions across four layers, each cites the chapter it came from. Keep the book's reasoning attached to every answer
- `room.html` is the room scanner and planner: layout, feng shui score, notes. `room-logic.js` holds the rules, `room3d.js` and `room-models.js` draw it in 3D (three.js from jsDelivr); the flat drawing is the fallback. Its rules are common feng shui, not from the book, and the page says so
- `functions/scan.js` reads photos with Workers AI. It asks "which wall, how far along", never coordinates, and stills must be upright first (`?up=1`). Keep thinking off or it times out
- Never commit anyone's real room. A layout travels in the link after the `#`, which the server never sees
- Uses the Bookrank theme. Deploy with `npx wrangler pages deploy --project-name fengshui` from a folder holding only the site files, so `.env.local` and docs stay out. Keep `content.md` in, the chapters load from it

## Whole house
`house.html` + `house.js`, `house3d.js` (dollhouse, walking, tour), `house-logic.js` (passages, stairs, routes, fix my room, tested), `house-sample.js` (made up). `room-build.js` and `stage.js` are shared with the single room. Saved as `homeqi.house`. Never commit a real floor plan.
The app in `ios/` shows these pages in a web view; `RoomScan.swift` is the LiDAR scan (iPhone only).
