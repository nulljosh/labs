# Arbutus roadmap

## Similar apps
From `/similar` on 2026-12-30: PictureThis, PlantIn, Plantum, Planta, Plant Parent, Blossom, PlantSnap.

| Feature | Who has it | Size | Status |
|---|---|---|---|
| Name a plant from a photo | all | M | done |
| Care guide | all | M | done |
| Watering reminders that adjust | PictureThis, Planta, Plant Parent, Blossom | M | done |
| Plant doctor | PictureThis, Plantum, Planta, Plant Parent, Blossom | M | done, symptom picker |
| Saved plants, rooms, search | most | S | done |
| Photo journal | Planta, PlantSnap | S | done |
| Light meter | PlantIn, Plantum, Planta, Plant Parent | M | done |
| Poisonous plant warning | PictureThis | S | done, fixed list |
| Ask a question | PlantIn, Blossom | M | done |
| Fertilize and repot reminders | Planta, Plantum, Plant Parent, Blossom | M | done, starts once you log one |
| Care log (watered, fed, repotted) | Planta | S | done |
| Several photos for one ID | Blossom | S | done, up to three |
| Water amount by pot size | PlantIn, Plantum, Blossom | S | done |
| Widget for what's thirsty | - | M | open, needs an app group |
| Weather alerts, community, shared care, shop | several | - | skipped: needs a server |

Reviews complain most about: price, watering taps not sticking, and IDs that stop at species.

## Known limits of Apple's model
- Measured on 349 CC0 iNaturalist photos of the 64 library plants (2026-12-30): first guess right 40%, right somewhere in the guesses 52%, poisonous plants warned 77% of 177. On the same 64 photos Claude Opus named 63 and Apple's model 29. These are outdoor, often distant shots, so a close-up at home should do better.
- Next idea to try: give the model the library's names to choose from, and measure again.
- Names: 10 of 13 test photos right first try, 11 with the other guesses (2026-12-30). Adding a Vision hint or a "compare features" prompt did not help. Misses: pothos (says Philodendron), our yucca (Dracaena, or Bamboo close up). The app now asks which it is.
- iPhones draw 16-bit images, which made the model invent plants. Fixed 2026-12-30.
- Still writes care for made-up names.
- Photo diagnosis: retry with real sick-leaf photos when the model updates.

## Before the App Store
- Build 1 is uploaded, listing text is in. Left: screenshots, attach the build, publish the privacy label, age check, then submit on Joshua's yes (weekly limit).
- Run on a real iPhone (camera, light meter calibration against a real meter).
- Add the Mac platform to the App Store record and upload the Mac build.
