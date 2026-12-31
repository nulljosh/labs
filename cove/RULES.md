# Rules

Two sets. The first is for everyone who uses Cove. The second binds anyone who builds it, person or agent. If a rule here and a line of code disagree, the code is wrong.

## For people

1. **Be who you are.** One account, your own name or the name your friends call you. No pretending to be someone else.
2. **Friend people you know.** A friend request to a stranger is fine once. If they say no, that is the answer.
3. **No cruelty.** No threats, no harassment, no hate aimed at who someone is. Arguing is fine. Hunting someone is not.
4. **Nothing sexual involving minors, ever.** This gets an account removed and reported the same day.
5. **Don't post other people's private things.** Their address, their messages, their photos, without a yes from them.
6. **Don't sell here.** No ads, no spam, no schemes. Telling friends about your shop once is not spam. Doing it daily is.
7. **Thirteen and up.**
8. **If something is wrong, report it.** A real person reads every report.

Break these and you get a warning, then a pause, then removal. Rule 4 skips straight to removal.

## For builders

1. **Read SOUL.md first.** Every change has to pass the test at the bottom of it.
2. **Only friends see posts.** Every query that returns a post, a comment or a like checks friendship on the server. Never trust the page to hide things.
3. **No counts of people.** No like counts, friend counts, follower counts, view counts or streaks, anywhere, including the API.
4. **The feed is newest first.** No ranking, no "you might like", no reordering. Ever.
5. **No ads, no trackers, no third-party scripts.** The page loads its own files and nothing else.
6. **Nothing that nags.** No red badges for things that are not from a friend. No "people you may know" emails. No notifications designed to pull someone back.
7. **Deleting deletes.** When someone removes a post or their account, the rows go. No soft delete, no keeping it "for safety".
8. **No public sign-up until block and report work.** A network without them is not safe to open.
9. **Every feature lands with a test.** `node --test test/*.test.mjs` passes before any push. A privacy rule gets a test that tries to break it.
10. **Collect less.** Ask for nothing the feature does not need. No birthdays, phone numbers or contact uploads unless the person offers them for a feature they turned on.
11. **Plain words.** Everything a person reads is short and plain. No jargon, no dark patterns, no button that says one thing and does another.
12. **Never commit real people's data.** Tests and demos use made-up people.
