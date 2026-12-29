# Soul

A database makes one promise: what you gave it is still there.

Frontier databases keep that promise with hundreds of thousands of lines of code.
This one tries to keep it with few enough that you can read every one before lunch.

## Philosophy

1. **The truth comes first.** A write is on the disk before it is confirmed. No
   speed setting turns that off.
2. **Only add.** Old bytes are never changed, so a crash can only hurt the line
   being written.
3. **One file of code, one file of data.** Back it up by copying it. Read it with
   your own eyes.
4. **Small enough to hold in your head.** Every feature has to earn its lines.
5. **Prove it.** Crash safety is tested by crashing. Speed is claimed only with a
   benchmark anyone can run.
6. **Say what it cannot do.** An honest limit beats a hopeful one.
7. **Ask it the way you would say it.** Start with everything, keep some, follow
   a link, sort. The order you read is the order it runs.

## What "as good as the best" means

Not everything they do. The things most programs need, done as safely as they do
them and far easier to understand: durable writes, fast lookups, changes that
happen together, safe sharing, and backups without fear.
