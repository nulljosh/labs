<img src="site/mark.svg" width="80" alt="Cove">

**Cove**

Social networks stopped being about your friends.

You open one to see how your sister is doing and get a stranger's argument, an ad for a mattress, and a number telling you how well your last post did. Twenty minutes later you still don't know how your sister is doing. That's the gap.

Cove is a small network for people you have actually met. Two people both say yes and they are friends. Only friends see each other's posts. The feed is newest first, and when you reach the end it says so:

> You're all caught up.

That's it. That's the whole product.

Most networks are a stage. Cove is a kitchen table. Nobody counts who showed up.

It starts with posts, likes, replies and friends. Photos, messages, groups and events come next, each one only if it passes the test in [SOUL.md](SOUL.md). The rules for people and for builders are in [RULES.md](RULES.md).

## Run it

```sh
node dev.mjs          # http://localhost:8788, sign in with any made-up name
node --test test/*.test.mjs     # the whole server, on Node's built-in SQLite
```

Needs Node 24 or newer. No packages to install.

MIT
