# Kernel library missing from D1 (2026-11-15)

- jaybulb-api D1 `spark` has 0 rows in bookrank_summaries and no auth_users row for Joshua (OWNER_ID e4a89c93... in kernel/scripts/import-summaries.py). 40 other users exist, newest 2026-11-12. Imports worked 2026-11-06, so the account was deleted after that; the ON DELETE CASCADE took the summaries. Cause unknown (smoke test uses throwaway emails, not it).
- Import of effective-c fails with 500 (foreign key, missing user).
- Recovery options: (a) Joshua signs up again, update OWNER_ID, run `import-summaries.py --service` for all kernel/summaries/*.md (loses highlights, notes, listen progress, share links). (b) D1 time travel restore to a bookmark before deletion (rolls back all users' writes since; restore is in place, needs Joshua's yes).
- Done today: Effective C summarized from PDF (intro + 11 ch) at kernel/summaries/effective-c.md and in iCloud Books/Effective C; its photos deleted. summarize-books skill got a PDF fast path.
- Not done: Building C compiler (25 photos, OCR text in session scratch, lost on reboot; just re-run).
