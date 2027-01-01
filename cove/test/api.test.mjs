import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import worker from "../src/worker.js";
import { openDb } from "./d1.mjs";

// Made-up people only (RULES.md, builders 12).
const files = async (env) => (await env.DB.prepare("SELECT id FROM photo_files ORDER BY rowid").all()).results.map((r) => r.id);
const file = (env, id) => env.DB.prepare("SELECT data FROM photo_files WHERE id = ?").bind(id).first();
function cove() {
  const env = { DB: openDb(), DEV_AUTH: "1", AUTH_URL: "http://auth.test" };
  const as = (who) => async (method, path, body) => {
    const res = await worker.fetch(new Request(`http://cove.test/api${path}`, {
      method, headers: { ...(who && { authorization: `Bearer dev:${who}` }), "content-type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
    }), env);
    return { status: res.status, ...(await res.json()) };
  };
  return { env, as };
}
async function three() {
  const c = cove();
  const ana = c.as("u-ana"), ben = c.as("u-ben"), cy = c.as("u-cy");
  await ana("PUT", "/me", { handle: "ana", name: "Ana Reyes" });
  await ben("PUT", "/me", { handle: "ben", name: "Ben Okafor" });
  await cy("PUT", "/me", { handle: "cyrus", name: "Cy Tran" });
  return { ...c, ana, ben, cy };
}
const befriend = async (x, y, xHandle, yHandle) => { await x("POST", `/friends/${yHandle}`); await y("POST", `/friends/${xHandle}`); };

test("no token, no entry", async () => {
  const { as } = cove();
  assert.equal((await as(null)("GET", "/feed")).status, 401);
});

test("a new person has to pick a handle before anything else", async () => {
  const { as } = cove();
  const ana = as("u-ana");
  assert.equal((await ana("GET", "/me")).new, true);
  assert.equal((await ana("GET", "/feed")).status, 409);
  assert.equal((await ana("PUT", "/me", { handle: "A!", name: "Ana" })).status, 400);
  assert.equal((await ana("PUT", "/me", { handle: "Ana", name: "Ana Reyes" })).handle, "ana");
  assert.equal((await as("u-ben")("PUT", "/me", { handle: "ana", name: "Ben" })).status, 409);
});

test("friendship takes two yeses", async () => {
  const { ana, ben } = await three();
  assert.equal((await ana("POST", "/friends/ben")).relation, "requested");
  assert.equal((await ana("POST", "/friends/ben")).relation, "requested", "asking twice changes nothing");
  assert.deepEqual((await ben("GET", "/friends")).incoming, [{ handle: "ana", name: "Ana Reyes" }]);
  assert.equal((await ben("POST", "/friends/ana")).relation, "friends");
  assert.deepEqual((await ana("GET", "/friends")).friends, [{ handle: "ben", name: "Ben Okafor" }]);
  assert.equal((await ana("POST", "/friends/ana")).status, 400);
});

test("only friends see posts", async () => {
  const { ana, ben, cy } = await three();
  await befriend(ana, ben, "ana", "ben");
  const post = await ana("POST", "/posts", { body: "Tide's out." });
  assert.equal(post.author.handle, "ana");

  assert.deepEqual((await ben("GET", "/feed")).posts.map((p) => p.body), ["Tide's out."]);
  assert.deepEqual((await cy("GET", "/feed")).posts, []);
  assert.deepEqual((await cy("GET", "/members/ana")).posts, []);
  assert.equal((await cy("GET", "/members/ana")).relation, "none");
  // a stranger can't like, reply to or delete what they can't see, and can't tell it exists
  assert.equal((await cy("POST", `/posts/${post.id}/like`)).status, 404);
  assert.equal((await cy("POST", `/posts/${post.id}/replies`, { body: "hi" })).status, 404);
  assert.equal((await cy("DELETE", `/posts/${post.id}`)).status, 404);
  // a request that hasn't been answered opens nothing
  await cy("POST", "/friends/ana");
  assert.deepEqual((await cy("GET", "/feed")).posts, []);
  assert.equal((await cy("POST", `/posts/${post.id}/like`)).status, 404);
});

test("unfriending closes the door again", async () => {
  const { ana, ben } = await three();
  await befriend(ana, ben, "ana", "ben");
  await ana("POST", "/posts", { body: "Ferry's late." });
  assert.equal((await ben("GET", "/feed")).posts.length, 1);
  await ben("DELETE", "/friends/ana");
  assert.equal((await ben("GET", "/feed")).posts.length, 0);
  assert.deepEqual((await ben("GET", "/members/ana")).posts, []);
});

test("likes come back as names, never numbers", async () => {
  const { ana, ben } = await three();
  await befriend(ana, ben, "ana", "ben");
  const post = await ana("POST", "/posts", { body: "Got the job." });
  await ben("POST", `/posts/${post.id}/like`);
  await ben("POST", `/posts/${post.id}/like`);
  const [seen] = (await ana("GET", "/feed")).posts;
  assert.deepEqual(seen.likedBy, [{ handle: "ben", name: "Ben Okafor" }]);
  assert.equal(seen.liked, false);
  assert.equal((await ben("GET", "/feed")).posts[0].liked, true);
  // RULES.md builders 3: no counts of people anywhere in the API
  const raw = JSON.stringify([await ana("GET", "/feed"), await ana("GET", "/friends"), await ana("GET", "/members/ben")]);
  assert.doesNotMatch(raw, /count|total|"likes":\s*\d/i);
  await ben("DELETE", `/posts/${post.id}/like`);
  assert.deepEqual((await ana("GET", "/feed")).posts[0].likedBy, []);
});

test("replies, and who may delete them", async () => {
  const { ana, ben, cy } = await three();
  await befriend(ana, ben, "ana", "ben");
  await befriend(ana, cy, "ana", "cyrus");
  const post = await ana("POST", "/posts", { body: "Who's around Saturday?" });
  const r1 = await ben("POST", `/posts/${post.id}/replies`, { body: "Me." });
  const r2 = await cy("POST", `/posts/${post.id}/replies`, { body: "Me too." });
  assert.deepEqual((await ana("GET", "/feed")).posts[0].replies.map((r) => r.body), ["Me.", "Me too."]);
  assert.equal((await cy("DELETE", `/posts/${post.id}/replies/${r1.id}`)).status, 403);
  assert.equal((await ben("DELETE", `/posts/${post.id}/replies/${r1.id}`)).ok, true);
  assert.equal((await ana("DELETE", `/posts/${post.id}/replies/${r2.id}`)).ok, true, "your post, your thread");
  assert.equal((await ben("DELETE", `/posts/${post.id}`)).status, 403);
});

test("deleting deletes", async () => {
  const { env, ana, ben } = await three();
  await befriend(ana, ben, "ana", "ben");
  const post = await ana("POST", "/posts", { body: "Never mind." });
  await ben("POST", `/posts/${post.id}/like`);
  await ben("POST", `/posts/${post.id}/replies`, { body: "ok" });
  assert.equal((await ana("DELETE", `/posts/${post.id}`)).ok, true);
  for (const t of ["posts", "likes", "comments"]) {
    assert.equal((await env.DB.prepare(`SELECT COUNT(*) n FROM ${t}`).first()).n, 0, `${t} is empty`);
  }
});

test("the feed is newest first and pages back", async () => {
  const { env, ana } = await three();
  for (let i = 1; i <= 35; i++) {
    await ana("POST", "/posts", { body: `post ${i}` });
    if (i === 20) await env.DB.prepare("UPDATE posts SET created_at = created_at - 7200000").run(); // spread over time, under the hourly limit
  }
  const one = await ana("GET", "/feed");
  assert.equal(one.posts.length, 30);
  assert.equal(one.posts[0].body, "post 35");
  assert.equal(one.more, true);
  const two = await ana("GET", `/feed?before=${one.posts.at(-1).id}`);
  assert.deepEqual(two.posts.map((p) => p.body), ["post 5", "post 4", "post 3", "post 2", "post 1"]);
  assert.equal(two.more, false);
});

test("empty and oversized writing is turned away", async () => {
  const { ana } = await three();
  assert.equal((await ana("POST", "/posts", { body: "   " })).status, 400);
  assert.equal((await ana("POST", "/posts", { body: "x".repeat(2001) })).status, 400);
  assert.equal((await ana("PUT", "/me", { bio: "x".repeat(301) })).status, 400);
});

test("finding people shows names and nothing else", async () => {
  const { ana, cy } = await three();
  await ana("POST", "/posts", { body: "private" });
  const found = await cy("GET", "/people?q=an");
  assert.deepEqual(found.people, [{ handle: "ana", name: "Ana Reyes", relation: "none" }]);
  assert.deepEqual((await cy("GET", "/people?q=%25")).people, []);
});

test("real tokens are checked with the sign-in service, dev tokens only work in dev", async () => {
  const env = { DB: openDb(), AUTH_URL: "http://auth.test", AUTH_FETCH: async (_url, init) =>
    {
    if (init.headers.authorization === "Bearer cut") throw new Error("no network");
    if (init.headers.authorization === "Bearer down") return new Response("boom", { status: 500 });
    return init.headers.authorization === "Bearer good" ? Response.json({ id: "u-real" }) : new Response("no", { status: 401 });
  } };
  const call = (token) => worker.fetch(new Request("http://cove.test/api/me", { headers: { authorization: `Bearer ${token}` } }), env);
  assert.equal((await call("good")).status, 200);
  assert.equal((await call("bad")).status, 401);
  assert.equal((await call("down")).status, 503, "the sign-in service being ill isn't a reason to sign someone out");
  assert.equal((await call("cut")).status, 503);
  assert.equal((await call("dev:u-ana")).status, 401);
  assert.doesNotMatch(readFileSync(new URL("../wrangler.toml", import.meta.url), "utf8"), /DEV_AUTH/);
});

// ---------- block and report ----------

test("a block hides two people from each other, both ways", async () => {
  const { ana, ben, cy } = await three();
  await befriend(ana, ben, "ana", "ben");
  await befriend(ana, cy, "ana", "cyrus");
  await befriend(ben, cy, "ben", "cyrus");
  const post = await cy("POST", "/posts", { body: "Potluck Friday." });
  await ben("POST", `/posts/${post.id}/like`);
  await ben("POST", `/posts/${post.id}/replies`, { body: "Bringing bread." });
  await ana("POST", "/posts", { body: "Ana's own post." });

  assert.equal((await ana("POST", "/blocks/ben")).ok, true);
  assert.deepEqual((await ana("GET", "/blocks")).blocked, [{ handle: "ben", name: "Ben Okafor" }]);
  // the friendship is gone, so are each other's posts
  assert.deepEqual((await ana("GET", "/friends")).friends.map((f) => f.handle), ["cyrus"]);
  assert.deepEqual((await ben("GET", "/feed")).posts.map((p) => p.author.handle), ["cyrus"]);
  // neither can find, open or ask the other
  for (const [x, other] of [[ana, "ben"], [ben, "ana"]]) {
    assert.deepEqual((await x("GET", `/people?q=${other}`)).people, []);
    assert.equal((await x("GET", `/members/${other}`)).status, 404);
    assert.equal((await x("POST", `/friends/${other}`)).status, 404);
    assert.equal((await x("POST", "/reports", { kind: "member", handle: other, reason: "other" })).status, 404);
  }
  assert.equal((await ben("POST", "/blocks/ana")).status, 404, "the blocked person can't tell they were blocked");
  // on a shared friend's post they don't see each other's likes or replies
  const seen = (await ana("GET", "/feed")).posts.find((p) => p.id === post.id);
  assert.deepEqual(seen.likedBy, []);
  assert.deepEqual(seen.replies, []);
  assert.equal((await cy("GET", "/feed")).posts.find((p) => p.id === post.id).replies.length, 1, "the friend still sees it");
  // unblocking opens the door but does not bring the friendship back
  assert.equal((await ana("DELETE", "/blocks/ben")).ok, true);
  assert.equal((await ben("GET", "/members/ana")).relation, "none");
});

test("you can only report what you can see, and never yourself", async () => {
  const { ana, ben, cy } = await three();
  await befriend(ana, ben, "ana", "ben");
  const post = await ana("POST", "/posts", { body: "A post." });
  const reply = await ben("POST", `/posts/${post.id}/replies`, { body: "A reply." });
  assert.equal((await cy("POST", "/reports", { kind: "post", id: post.id, reason: "spam" })).status, 404);
  assert.equal((await cy("POST", "/reports", { kind: "reply", id: reply.id, reason: "spam" })).status, 404);
  assert.equal((await ana("POST", "/reports", { kind: "post", id: post.id, reason: "spam" })).status, 400);
  assert.equal((await ben("POST", "/reports", { kind: "post", id: post.id, reason: "because" })).status, 400);
  assert.equal((await ben("POST", "/reports", { kind: "post", id: post.id, reason: "spam", note: "x".repeat(501) })).status, 400);
  assert.equal((await ben("POST", "/reports", { kind: "post", id: post.id, reason: "spam", note: "Selling again." })).ok, true);
  assert.equal((await ana("POST", "/reports", { kind: "reply", id: reply.id, reason: "cruelty" })).ok, true);
  assert.equal((await cy("POST", "/reports", { kind: "member", handle: "ana", reason: "pretending" })).ok, true);
});

async function withStaff() {
  const c = await three();
  c.env.STAFF = "u-mod";
  c.mod = c.as("u-mod");
  await c.mod("PUT", "/me", { handle: "mod", name: "Mo Dalton" });
  await befriend(c.ana, c.ben, "ana", "ben");
  return c;
}

test("only staff can read reports", async () => {
  const { ana, ben, mod } = await withStaff();
  const post = await ana("POST", "/posts", { body: "Buy my course." });
  await ben("POST", "/reports", { kind: "post", id: post.id, reason: "spam", note: "Third time today." });
  await ben("POST", "/reports", { kind: "post", id: post.id, reason: "spam" });
  assert.equal((await ben("GET", "/reports")).status, 404);
  assert.equal((await ben("POST", "/reports/1", { action: "dismiss" })).status, 404);
  assert.equal((await ben("GET", "/me")).staff, undefined);
  assert.equal((await mod("GET", "/me")).staff, true);
  const { reports } = await mod("GET", "/reports");
  assert.equal(reports.length, 1, "the same report twice is one report");
  assert.deepEqual({ ...reports[0], at: 0 }, { id: 1, kind: "post", reason: "spam", note: "Third time today.", at: 0,
    from: { handle: "ben", name: "Ben Okafor" }, about: { handle: "ana", name: "Ana Reyes" }, words: "Buy my course." });
  assert.equal((await mod("POST", "/reports/1", { action: "dismiss" })).ok, true);
  assert.deepEqual((await mod("GET", "/reports")).reports, []);
  assert.equal((await ben("GET", "/feed")).posts.length, 1, "dismissing leaves the post alone");
});

test("staff can remove what was reported, pause a person, or remove them", async () => {
  const { env, ana, ben, cy, mod } = await withStaff();
  await befriend(ana, cy, "ana", "cyrus");
  const post = await ana("POST", "/posts", { body: "Something cruel." });
  const reply = await ana("POST", `/posts/${post.id}/replies`, { body: "And more." });
  await ben("POST", "/reports", { kind: "reply", id: reply.id, reason: "cruelty" });
  await ben("POST", "/reports", { kind: "post", id: post.id, reason: "cruelty" });
  await cy("POST", "/reports", { kind: "post", id: post.id, reason: "cruelty" });
  await ben("POST", "/reports", { kind: "member", handle: "ana", reason: "cruelty" });

  assert.equal((await mod("POST", "/reports/1", { action: "remove" })).ok, true);
  assert.deepEqual((await ben("GET", "/feed")).posts[0].replies, []);
  assert.equal((await mod("POST", "/reports/2", { action: "remove" })).ok, true);
  assert.deepEqual((await ben("GET", "/feed")).posts, []);
  assert.deepEqual((await mod("GET", "/reports")).reports.map((r) => r.kind), ["member"], "both reports of the post closed together");

  assert.equal((await mod("POST", "/reports/4", { action: "pause" })).ok, true);
  const paused = await ana("POST", "/posts", { body: "Still here." });
  assert.equal(paused.status, 403);
  assert.match(paused.error, /paused until/);
  assert.equal((await ana("GET", "/feed")).status, 200, "a paused person can still read");

  await ben("POST", "/reports", { kind: "member", handle: "cyrus", reason: "minors" });
  await cy("POST", "/posts", { body: "x" });
  assert.equal((await mod("POST", "/reports/5", { action: "expel" })).ok, true);
  assert.equal((await ben("GET", "/members/cyrus")).status, 404);
  for (const t of ["posts", "friendships"]) {
    assert.equal((await env.DB.prepare(`SELECT COUNT(*) n FROM ${t} WHERE ${t === "posts" ? "author = 'u-cy'" : "a = 'u-cy' OR b = 'u-cy'"}`).first()).n, 0, `their ${t} are gone`);
  }
  assert.equal((await mod("POST", "/reports/5", { action: "expel" })).status, 404, "a closed report stays closed");
});

// ---------- limits, no means no, leaving ----------

test("no means no: a request that was turned down can't be sent again, and the asker isn't told", async () => {
  const { ana, ben } = await three();
  await ana("POST", "/friends/ben");
  assert.equal((await ben("DELETE", "/friends/ana")).relation, "none");
  assert.deepEqual((await ben("GET", "/friends")).incoming, []);
  // to Ana nothing looks different
  assert.equal((await ana("GET", "/members/ben")).relation, "requested");
  assert.deepEqual((await ana("GET", "/friends")).requested.map((p) => p.handle), ["ben"]);
  // she can take it back and ask again as often as she likes; Ben never hears about it
  assert.equal((await ana("DELETE", "/friends/ben")).relation, "none");
  assert.equal((await ana("POST", "/friends/ben")).relation, "requested");
  assert.deepEqual((await ben("GET", "/friends")).incoming, []);
  assert.equal((await ben("GET", "/members/ana")).relation, "none");
  // Ben can change his mind, and then it takes Ana's yes
  assert.equal((await ben("POST", "/friends/ana")).relation, "requested");
  assert.equal((await ana("GET", "/members/ben")).relation, "incoming");
  assert.equal((await ana("POST", "/friends/ben")).relation, "friends");
});

test("one person can only do so much in an hour", async () => {
  const { env, ana, ben } = await three();
  await befriend(ana, ben, "ana", "ben");
  for (let i = 0; i < 30; i++) assert.equal((await ana("POST", "/posts", { body: `p${i}` })).status, 200);
  const stop = await ana("POST", "/posts", { body: "one more" });
  assert.equal(stop.status, 429);
  assert.match(stop.error, /lot of posts for one hour/);
  assert.equal((await ben("POST", "/posts", { body: "mine" })).status, 200, "limits are per person");
  // an hour later she can post again
  await env.DB.prepare("UPDATE posts SET created_at = created_at - 3600001 WHERE author = 'u-ana'").run();
  assert.equal((await ana("POST", "/posts", { body: "back" })).status, 200);
  // friend requests: 30 a day
  const now = Date.now();
  for (let i = 0; i < 31; i++) await env.DB.prepare("INSERT INTO members (id, handle, name, created_at) VALUES (?, ?, ?, ?)").bind(`u-x${i}`, `person${i}`, `Person ${i}`, now).run();
  for (let i = 0; i < 30; i++) assert.equal((await ben("POST", `/friends/person${i}`)).relation, "requested");
  assert.equal((await ben("POST", "/friends/person30")).status, 429);
});

test("you can take everything you wrote with you", async () => {
  const { ana, ben } = await three();
  await befriend(ana, ben, "ana", "ben");
  const post = await ben("POST", "/posts", { body: "Ben's post." });
  await ana("POST", "/posts", { body: "Ana's post." });
  await ana("POST", `/posts/${post.id}/replies`, { body: "Ana's reply." });
  const mine = await ana("GET", "/me/export");
  assert.equal(mine.you.handle, "ana");
  assert.deepEqual(mine.posts.map((p) => p.body), ["Ana's post."]);
  assert.deepEqual(mine.replies.map((p) => p.body), ["Ana's reply."]);
  assert.deepEqual(mine.friends, [{ handle: "ben", name: "Ben Okafor" }]);
  assert.doesNotMatch(JSON.stringify(mine), /Ben's post/, "only your own words");
});

test("deleting your account deletes all of it", async () => {
  const { env, ana, ben, cy } = await three();
  await befriend(ana, ben, "ana", "ben");
  const bens = await ben("POST", "/posts", { body: "Ben's post." });
  const anas = await ana("POST", "/posts", { body: "Ana's post." });
  await ana("POST", `/posts/${bens.id}/like`);
  await ana("POST", `/posts/${bens.id}/replies`, { body: "Ana's reply." });
  await ben("POST", `/posts/${anas.id}/replies`, { body: "Ben's reply on her post." });
  await ana("POST", "/blocks/cyrus");
  await ana("POST", "/reports", { kind: "post", id: bens.id, reason: "other" });

  assert.equal((await ana("DELETE", "/me")).ok, true);
  for (const [t, where] of [["members", "id = 'u-ana'"], ["posts", "author = 'u-ana'"], ["comments", "author = 'u-ana'"], ["comments", `post_id = ${anas.id}`],
    ["likes", "member_id = 'u-ana'"], ["friendships", "a = 'u-ana' OR b = 'u-ana'"], ["blocks", "blocker = 'u-ana'"], ["reports", "reporter = 'u-ana'"]]) {
    assert.equal((await env.DB.prepare(`SELECT COUNT(*) n FROM ${t} WHERE ${where}`).first()).n, 0, `${t} where ${where}`);
  }
  const [left] = (await ben("GET", "/feed")).posts;
  assert.deepEqual([left.likedBy, left.replies], [[], []]);
  assert.equal((await ben("GET", "/members/ana")).status, 404);
  assert.equal((await cy("GET", "/people?q=ana")).people.length, 0);
  assert.equal((await ana("GET", "/me")).new, true, "the handle is free and they could start over");
});

// ---------- editing, news ----------

test("you can fix your own post, and it says so", async () => {
  const { ana, ben, cy } = await three();
  await befriend(ana, ben, "ana", "ben");
  const post = await ana("POST", "/posts", { body: "Teh ferry." });
  assert.equal(post.edited, undefined);
  assert.equal((await ben("PUT", `/posts/${post.id}`, { body: "Hijacked." })).status, 403);
  assert.equal((await cy("PUT", `/posts/${post.id}`, { body: "Hijacked." })).status, 404);
  assert.equal((await ana("PUT", `/posts/${post.id}`, { body: " " })).status, 400);
  const fixed = await ana("PUT", `/posts/${post.id}`, { body: "The ferry." });
  assert.deepEqual([fixed.body, fixed.edited], ["The ferry.", true]);
  assert.deepEqual((await ben("GET", "/feed")).posts.map((p) => [p.body, p.edited]), [["The ferry.", true]]);
});

test("news is what friends did with your posts, and who said yes", async () => {
  const { ana, ben, cy } = await three();
  assert.deepEqual(await ana("GET", "/news"), { status: 200, items: [], fresh: false });
  await ana("POST", "/friends/ben");
  await ben("POST", "/friends/ana");
  const post = await ana("POST", "/posts", { body: "A long one. ".repeat(20) });
  await ana("POST", `/posts/${post.id}/like`);
  await ana("POST", `/posts/${post.id}/replies`, { body: "Talking to myself." });
  await ben("POST", `/posts/${post.id}/like`);
  await ben("POST", `/posts/${post.id}/replies`, { body: "Nice." });
  const news = await ana("GET", "/news");
  assert.equal(news.fresh, true);
  assert.deepEqual(news.items.map((i) => [i.kind, i.who.handle, i.fresh]).sort(), [["like", "ben", true], ["reply", "ben", true], ["yes", "ben", true]], "nothing about herself");
  assert.equal(news.items.find((i) => i.kind === "reply").words, "Nice.");
  assert.ok(news.items.find((i) => i.kind === "like").words.length <= 83, "long posts are cut short");
  assert.equal(news.items.find((i) => i.kind === "like").post, post.id);
  assert.deepEqual((await ben("GET", "/news")).items, [], "Ben said yes, he wasn't told yes");
  assert.deepEqual((await cy("GET", "/news")).items, []);
  assert.doesNotMatch(JSON.stringify(news), /count|total|unread/i);
  // opening News marks it read
  await ana("POST", "/news/seen");
  const after = await ana("GET", "/news");
  assert.deepEqual([after.fresh, after.items.length, after.items.some((i) => i.fresh)], [false, 3, false]);
  // someone she blocks drops out of it
  await ana("POST", "/blocks/ben");
  assert.deepEqual((await ana("GET", "/news")).items, []);
});

// ---------- messages ----------

test("messages go between two friends and nobody else", async () => {
  const { ana, ben, cy } = await three();
  assert.equal((await ana("POST", "/messages/ben", { body: "hi" })).status, 404, "not friends yet");
  await befriend(ana, ben, "ana", "ben");
  await befriend(ana, cy, "ana", "cyrus");
  const m1 = await ana("POST", "/messages/ben", { body: "You around Saturday?" });
  assert.equal(m1.mine, true);
  await ben("POST", "/messages/ana", { body: "Yes. Bringing bread." });
  await ana("POST", "/messages/cyrus", { body: "Potluck at mine." });
  assert.equal((await ana("POST", "/messages/ben", { body: " " })).status, 400);

  // Ben's list shows the thread as new until he opens it
  let list = await ben("GET", "/messages");
  assert.deepEqual(list.threads.map((t) => [t.with.handle, t.words, t.mine, t.fresh]), [["ana", "Yes. Bringing bread.", true, false]]);
  list = await ana("GET", "/messages");
  assert.deepEqual(list.threads.map((t) => [t.with.handle, t.fresh]), [["cyrus", false], ["ben", true]], "newest thread first");
  assert.equal(list.fresh, true);
  const thread = await ana("GET", "/messages/ben");
  assert.deepEqual(thread.messages.map((m) => [m.body, m.mine]), [["You around Saturday?", true], ["Yes. Bringing bread.", false]]);
  assert.equal((await ana("GET", "/messages")).fresh, false, "opening it marks it read");
  assert.doesNotMatch(JSON.stringify(list), /count|total|unread/i);

  // Cyrus is friends with Ana, not Ben: he can't read their thread or write to Ben
  assert.equal((await cy("GET", "/messages/ben")).status, 404);
  assert.deepEqual((await cy("GET", "/messages/ana")).messages.map((m) => m.body), ["Potluck at mine."]);
  assert.deepEqual((await cy("GET", "/messages")).threads.map((t) => t.with.handle), ["ana"]);

  // you can delete what you sent, not what you were sent
  assert.equal((await ben("DELETE", `/messages/ana/${m1.id}`)).status, 404);
  assert.equal((await ana("DELETE", `/messages/ben/${m1.id}`)).ok, true);
  assert.deepEqual((await ben("GET", "/messages/ana")).messages.map((m) => m.body), ["Yes. Bringing bread."]);

  // unfriending closes the thread for both
  await ben("DELETE", "/friends/ana");
  assert.equal((await ana("GET", "/messages/ben")).status, 404);
  assert.equal((await ben("POST", "/messages/ana", { body: "still there?" })).status, 404);
  assert.deepEqual((await ben("GET", "/messages")).threads, []);
});

test("a message can be reported by the person who got it, and leaves with its author", async () => {
  const { env, ana, ben, mod } = await withStaff();
  const m = await ana("POST", "/messages/ben", { body: "Something cruel." });
  assert.equal((await ana("POST", "/reports", { kind: "message", id: m.id, reason: "cruelty" })).status, 404, "not the sender");
  assert.equal((await mod("POST", "/reports", { kind: "message", id: m.id, reason: "cruelty" })).status, 404, "not a bystander, staff or not");
  assert.equal((await ben("POST", "/reports", { kind: "message", id: m.id, reason: "cruelty" })).ok, true);
  const [r] = (await mod("GET", "/reports")).reports;
  assert.deepEqual([r.kind, r.words, r.about.handle], ["message", "Something cruel.", "ana"]);
  assert.equal((await mod("POST", `/reports/${r.id}`, { action: "remove" })).ok, true);
  assert.deepEqual((await ben("GET", "/messages/ana")).messages, []);
  // what she wrote is in her file, and goes when she goes
  await ana("POST", "/messages/ben", { body: "Sorry." });
  await ben("POST", "/messages/ana", { body: "Ok." });
  assert.deepEqual((await ana("GET", "/me/export")).messages.map((x) => [x.to, x.body]), [["ben", "Sorry."]]);
  await ana("DELETE", "/me");
  assert.equal((await env.DB.prepare("SELECT COUNT(*) n FROM messages").first()).n, 0);
  assert.equal((await env.DB.prepare("SELECT COUNT(*) n FROM thread_reads").first()).n, 0);
});

// ---------- photos ----------

const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4, 0xff, 0xd9]);
const upload = (env, who, bytes = JPEG) => worker.fetch(new Request("http://cove.test/api/photos", { method: "POST", headers: { authorization: `Bearer dev:${who}` }, body: bytes }), env).then(async (r) => ({ status: r.status, ...(await r.json()) }));
const fetchPhoto = (env, who, id) => worker.fetch(new Request(`http://cove.test/api/photos/${id}`, { headers: { authorization: `Bearer dev:${who}` } }), env);

test("a post's photos are for the people who can see the post", async () => {
  const { env, ana, ben, cy } = await three();
  await befriend(ana, ben, "ana", "ben");
  assert.equal((await upload(env, "u-ana", new Uint8Array([1, 2, 3]))).status, 400, "not a JPEG");
  assert.equal((await upload(env, "u-ana", new Uint8Array(1_500_001).fill(0xff))).status, 413);
  const a = await upload(env, "u-ana"), b = await upload(env, "u-ana");
  assert.equal((await fetchPhoto(env, "u-ben", a.id)).status, 404, "not posted yet, so only hers");
  assert.equal((await ben("POST", "/posts", { body: "Mine now.", photos: [a.id] })).status, 400, "can't post someone else's photo");
  const post = await ana("POST", "/posts", { photos: [b.id, a.id] });
  assert.deepEqual([post.body, post.photos], ["", [b.id, a.id]], "photos can stand alone, in the order picked");
  assert.equal((await ana("POST", "/posts", { body: "Again.", photos: [a.id] })).status, 400, "a photo belongs to one post");
  assert.equal((await ana("POST", "/posts", { photos: ["1", "2", "3", "4", "5"] })).status, 400);

  const seen = await fetchPhoto(env, "u-ben", a.id);
  assert.equal(seen.status, 200);
  assert.equal(seen.headers.get("content-type"), "image/jpeg");
  assert.equal(seen.headers.get("vary"), "authorization", "a browser must not hand one account's cached photo to another");
  assert.deepEqual(new Uint8Array(await seen.arrayBuffer()), JPEG);
  assert.equal((await fetchPhoto(env, "u-cy", a.id)).status, 404, "a stranger");
  assert.equal((await worker.fetch(new Request(`http://cove.test/api/photos/${a.id}`), env)).status, 401, "nobody signed in");
  assert.deepEqual((await ben("GET", "/feed")).posts[0].photos, [b.id, a.id]);
  await ben("DELETE", "/friends/ana");
  assert.equal((await fetchPhoto(env, "u-ben", a.id)).status, 404, "unfriended");

  // deleting the post takes the pictures out of the bucket too
  assert.equal((await ana("DELETE", `/posts/${post.id}`)).ok, true);
  assert.deepEqual(await files(env), []);
  assert.equal((await env.DB.prepare("SELECT COUNT(*) n FROM photos").first()).n, 0);
});

test("a profile picture shows on your card, and everything goes when you go", async () => {
  const { env, ana, ben, cy } = await three();
  const one = await upload(env, "u-ana"), two = await upload(env, "u-ana"), bens = await upload(env, "u-ben");
  assert.equal((await ana("PUT", "/me", { face: bens.id })).status, 400, "not her upload");
  assert.equal((await ana("PUT", "/me", { face: one.id })).face, one.id);
  assert.equal((await ana("GET", "/me")).face, one.id);
  assert.deepEqual((await cy("GET", "/people?q=ana")).people, [{ handle: "ana", name: "Ana Reyes", face: one.id, relation: "none" }]);
  assert.equal((await fetchPhoto(env, "u-cy", one.id)).status, 200, "a face is for anyone here");
  assert.equal((await ana("POST", "/posts", { photos: [one.id] })).status, 400, "a face isn't a post photo");
  // a new picture replaces the old one for real
  await ana("PUT", "/me", { face: two.id });
  assert.equal((await fetchPhoto(env, "u-cy", one.id)).status, 404);
  assert.deepEqual((await files(env)).sort(), [two.id, bens.id].sort());
  // blocked people don't get her face either
  await ana("POST", "/blocks/cyrus");
  assert.equal((await fetchPhoto(env, "u-cy", two.id)).status, 404);
  // editing her name keeps the picture; null removes it
  assert.equal((await ana("PUT", "/me", { name: "Ana R." })).face, two.id);
  assert.equal((await ana("PUT", "/me", { face: null })).face, undefined);
  assert.deepEqual(await files(env), [bens.id]);
  // leaving empties the bucket of your photos
  const p = await upload(env, "u-ben");
  await ben("POST", "/posts", { body: "Loaf.", photos: [p.id] });
  await ben("PUT", "/me", { face: bens.id });
  await ben("DELETE", "/me");
  assert.deepEqual(await files(env), []);
});

test("staff removing a post or an account removes its photos", async () => {
  const { env, ana, ben, mod } = await withStaff();
  const a = await upload(env, "u-ana"), b = await upload(env, "u-ana");
  const post = await ana("POST", "/posts", { body: "Bad photo.", photos: [a.id] });
  await ana("POST", "/posts", { body: "Another.", photos: [b.id] });
  await ben("POST", "/reports", { kind: "post", id: post.id, reason: "private" });
  await mod("POST", "/reports/1", { action: "remove" });
  assert.deepEqual(await files(env), [b.id]);
  await ben("POST", "/reports", { kind: "member", handle: "ana", reason: "private" });
  await mod("POST", "/reports/2", { action: "expel" });
  assert.deepEqual(await files(env), []);
});

// ---------- groups ----------

async function withGroup() {
  const c = await three();
  await befriend(c.ana, c.ben, "ana", "ben");
  await befriend(c.ben, c.cy, "ben", "cyrus"); // Ana and Cyrus are not friends
  c.group = await c.ana("POST", "/groups", { name: "Saturday rowers" });
  return c;
}

test("you join a group when a friend inside invites you and you say yes", async () => {
  const { ana, ben, cy, group } = await withGroup();
  assert.deepEqual((await ana("GET", "/groups")).groups, [{ id: group.id, name: "Saturday rowers" }]);
  assert.equal((await ana("POST", "/groups", { name: " " })).status, 400);
  assert.equal((await ana("POST", `/groups/${group.id}/members/cyrus`)).status, 404, "Cyrus isn't Ana's friend");
  assert.equal((await ben("GET", `/groups/${group.id}`)).status, 404, "not invited, so it doesn't exist");
  assert.equal((await ben("POST", `/groups/${group.id}/join`)).status, 404, "can't let yourself in");
  assert.equal((await ana("POST", `/groups/${group.id}/members/ben`)).ok, true);
  assert.deepEqual((await ben("GET", "/groups")).invites, [{ id: group.id, name: "Saturday rowers", from: { handle: "ana", name: "Ana Reyes" } }]);
  assert.equal((await ben("GET", `/groups/${group.id}`)).status, 404, "invited isn't in");
  assert.equal((await ben("POST", "/posts", { body: "early", group: group.id })).status, 404);
  assert.equal((await ben("POST", `/groups/${group.id}/members/cyrus`)).status, 404, "invited people can't invite");
  assert.equal((await ben("POST", `/groups/${group.id}/join`)).ok, true);
  // now Ben is in, and can bring his own friend
  assert.equal((await ben("POST", `/groups/${group.id}/members/cyrus`)).ok, true);
  const seen = await ben("GET", `/groups/${group.id}`);
  assert.deepEqual([seen.members.map((m) => m.handle), seen.invited.map((m) => m.handle), seen.mine, seen.owner.handle], [["ana", "ben"], ["cyrus"], false, "ana"]);
  assert.doesNotMatch(JSON.stringify(seen), /count|total/i);
  // Cyrus says no; nobody is told, and he isn't asked again
  assert.equal((await cy("DELETE", `/groups/${group.id}/members/cyrus`)).ok, true);
  assert.deepEqual((await cy("GET", "/groups")).invites, []);
  await ben("POST", `/groups/${group.id}/members/cyrus`);
  assert.deepEqual((await cy("GET", "/groups")).invites, []);
  assert.deepEqual((await ben("GET", `/groups/${group.id}`)).invited.map((m) => m.handle), ["cyrus"], "to the group he still reads as invited");
});

test("a group's posts are for the group, and nowhere else", async () => {
  const { as, ana, ben, cy, group } = await withGroup();
  await ana("POST", `/groups/${group.id}/members/ben`); await ben("POST", `/groups/${group.id}/join`);
  await ben("POST", `/groups/${group.id}/members/cyrus`); await cy("POST", `/groups/${group.id}/join`);
  const deeAs = as("u-dee"); // a fourth person, friends with Ana, not in the group
  await deeAs("PUT", "/me", { handle: "dee", name: "Dee Marchetti" });
  await befriend(ana, deeAs, "ana", "dee");

  const post = await ana("POST", "/posts", { body: "6am at the dock.", group: group.id });
  assert.deepEqual(post.group, { id: group.id, name: "Saturday rowers" });
  await ana("POST", "/posts", { body: "For all my friends." });
  // Cyrus is in the group but not Ana's friend: he sees the group post only
  assert.deepEqual((await cy("GET", "/feed")).posts.map((p) => p.body), ["6am at the dock."]);
  assert.equal((await cy("POST", `/posts/${post.id}/like`)).ok, true);
  assert.equal((await cy("POST", `/posts/${post.id}/replies`, { body: "I'll be there." })).mine, true);
  // Dee is Ana's friend but not in the group: she sees the friends post only, anywhere she looks
  assert.deepEqual((await deeAs("GET", "/feed")).posts.map((p) => p.body), ["For all my friends."]);
  assert.deepEqual((await deeAs("GET", "/members/ana")).posts.map((p) => p.body), ["For all my friends."]);
  assert.equal((await deeAs("POST", `/posts/${post.id}/like`)).status, 404);
  assert.equal((await deeAs("GET", `/groups/${group.id}`)).status, 404);
  assert.deepEqual((await ben("GET", `/groups/${group.id}`)).posts.map((p) => p.body), ["6am at the dock."]);
  // a like from someone in the group who isn't your friend doesn't ping you
  assert.deepEqual((await ana("GET", "/news")).items.filter((i) => i.who.handle === "cyrus"), []);
  // people who blocked each other share the group without seeing each other
  await cy("POST", "/blocks/ana");
  assert.deepEqual((await cy("GET", "/feed")).posts, []);
  assert.deepEqual((await cy("GET", `/groups/${group.id}`)).members.map((m) => m.handle), ["ben", "cyrus"]);
  assert.equal((await cy("POST", `/posts/${post.id}/like`)).status, 404);
  assert.deepEqual((await ana("GET", `/groups/${group.id}`)).posts[0].replies, []);
  // leaving shuts the door
  await ben("DELETE", `/groups/${group.id}/members/ben`);
  assert.equal((await ben("GET", `/groups/${group.id}`)).status, 404);
  assert.deepEqual((await ben("GET", "/feed")).posts.map((p) => p.body), ["For all my friends."]);
});

test("who runs a group: rename, remove, hand over, close", async () => {
  const { env, ana, ben, cy, group } = await withGroup();
  await ana("POST", `/groups/${group.id}/members/ben`); await ben("POST", `/groups/${group.id}/join`);
  await ben("POST", `/groups/${group.id}/members/cyrus`); await cy("POST", `/groups/${group.id}/join`);
  assert.equal((await ben("PUT", `/groups/${group.id}`, { name: "Ben's" })).status, 403);
  assert.equal((await ben("DELETE", `/groups/${group.id}`)).status, 403);
  assert.equal((await ben("DELETE", `/groups/${group.id}/members/cyrus`)).status, 403);
  assert.equal((await ana("PUT", `/groups/${group.id}`, { name: "Sunday rowers" })).name, "Sunday rowers");
  assert.equal((await ana("DELETE", `/groups/${group.id}/members/cyrus`)).ok, true);
  assert.equal((await cy("GET", `/groups/${group.id}`)).status, 404);
  // the owner leaves: Ben, in longest, takes over
  await ben("POST", "/posts", { body: "Ben in the group.", group: group.id });
  await ana("DELETE", `/groups/${group.id}/members/ana`);
  assert.equal((await ben("GET", `/groups/${group.id}`)).mine, true);
  // the owner deletes their account with a photo post in a group of one: the group and its photos go
  const solo = await ana("POST", "/groups", { name: "Just me" });
  const ph = await upload(env, "u-ana");
  await ana("POST", "/posts", { photos: [ph.id], group: solo.id });
  await ana("DELETE", "/me");
  assert.deepEqual(await files(env), []);
  assert.equal((await env.DB.prepare("SELECT COUNT(*) n FROM groups WHERE name = 'Just me'").first()).n, 0);
  // the last person out closes it
  assert.equal((await ben("DELETE", `/groups/${group.id}/members/ben`)).closed, true);
  assert.equal((await env.DB.prepare("SELECT (SELECT COUNT(*) FROM groups) + (SELECT COUNT(*) FROM posts WHERE group_id IS NOT NULL) AS n").first()).n, 0);
});

// ---------- events ----------

const soon = () => Date.now() + 3 * 24 * 3600 * 1000;

test("an event is for the friends you invite, and shows who's coming by name", async () => {
  const { ana, ben, cy } = await three();
  await befriend(ana, ben, "ana", "ben");
  assert.equal((await ana("POST", "/events", { title: "Potluck", at: soon(), guests: [] })).status, 400, "nobody invited");
  assert.equal((await ana("POST", "/events", { title: "Potluck", at: soon(), guests: ["cyrus"] })).status, 400, "not a friend");
  assert.equal((await ana("POST", "/events", { title: "Potluck", at: Date.now() - 7200000, guests: ["ben"] })).status, 400, "in the past");
  assert.equal((await ana("POST", "/events", { title: " ", at: soon(), guests: ["ben"] })).status, 400);
  const e = await ana("POST", "/events", { title: "Potluck", place: "Ana's place", note: "Bring a dish.", at: soon(), guests: ["ben"] });
  assert.deepEqual([e.mine, e.answer, e.host.handle, e.waiting.map((p) => p.handle)], [true, "yes", "ana", ["ben"]]);

  let list = await ben("GET", "/events");
  assert.deepEqual(list.events.map((x) => [x.title, x.answer, x.mine]), [["Potluck", null, false]]);
  assert.equal(list.asking, true, "an unanswered invite from a friend");
  assert.deepEqual(await cy("GET", "/events"), { status: 200, events: [], asking: false });
  assert.equal((await cy("GET", `/events/${e.id}`)).status, 404);
  assert.equal((await cy("POST", `/events/${e.id}/answer`, { answer: "yes" })).status, 404, "can't invite yourself");
  assert.equal((await ben("POST", `/events/${e.id}/answer`, { answer: "definitely" })).status, 400);
  assert.equal((await ana("POST", `/events/${e.id}/answer`, { answer: "no" })).status, 400);
  const yes = await ben("POST", `/events/${e.id}/answer`, { answer: "yes" });
  assert.deepEqual([yes.answer, yes.going, yes.waiting], ["yes", [{ handle: "ben", name: "Ben Okafor" }], []]);
  assert.equal((await ben("GET", "/events")).asking, false);
  assert.deepEqual((await ben("POST", `/events/${e.id}/answer`, { answer: "maybe" })).maybe.map((p) => p.handle), ["ben"], "you can change your mind");
  assert.doesNotMatch(JSON.stringify(await ana("GET", `/events/${e.id}`)), /count|total/i);

  // only the host changes or cancels it
  assert.equal((await ben("PUT", `/events/${e.id}`, { title: "Ben's party" })).status, 403);
  assert.equal((await ben("DELETE", `/events/${e.id}`)).status, 403);
  assert.equal((await ana("PUT", `/events/${e.id}`, { place: "The dock" })).place, "The dock");
  // unfriending takes the event away from the guest
  await ben("DELETE", "/friends/ana");
  assert.equal((await ben("GET", `/events/${e.id}`)).status, 404);
  assert.deepEqual((await ben("GET", "/events")).events, []);
  assert.equal((await ana("DELETE", `/events/${e.id}`)).ok, true);
  assert.deepEqual((await ana("GET", "/events")).events, []);
});

test("a group event is for the whole group; past ones drop off; staff can remove one", async () => {
  const { env, as, ana, ben, cy, group } = await withGroup();
  await ana("POST", `/groups/${group.id}/members/ben`); await ben("POST", `/groups/${group.id}/join`);
  await ben("POST", `/groups/${group.id}/members/cyrus`); await cy("POST", `/groups/${group.id}/join`);
  assert.equal((await cy("POST", "/events", { title: "Sneaky", at: soon(), group: 999 })).status, 404);
  const e = await ana("POST", "/events", { title: "Dawn row", at: soon(), group: group.id });
  assert.deepEqual(e.group, { id: group.id, name: "Saturday rowers" });
  // Cyrus isn't Ana's friend but is in the group: he sees it and can answer, without it lighting his dot
  const forCy = await cy("GET", "/events");
  assert.deepEqual([forCy.events.map((x) => x.title), forCy.asking], [["Dawn row"], false]);
  assert.deepEqual((await cy("POST", `/events/${e.id}/answer`, { answer: "yes" })).going.map((p) => p.handle), ["cyrus"]);
  await cy("DELETE", `/groups/${group.id}/members/cyrus`);
  assert.equal((await cy("GET", `/events/${e.id}`)).status, 404, "left the group");
  // yesterday's event is gone from the list
  await env.DB.prepare("UPDATE events SET starts_at = ? WHERE id = ?").bind(Date.now() - 24 * 3600 * 1000, e.id).run();
  assert.deepEqual((await ben("GET", "/events")).events, []);
  // reported and removed
  env.STAFF = "u-mod"; const staff = as("u-mod");
  await staff("PUT", "/me", { handle: "mod", name: "Mo Dalton" });
  assert.equal((await ben("POST", "/reports", { kind: "event", id: e.id, reason: "spam" })).ok, true);
  const [r] = (await staff("GET", "/reports")).reports;
  assert.deepEqual([r.kind, r.about.handle, r.words.startsWith("Dawn row")], ["event", "ana", true]);
  assert.equal((await staff("POST", `/reports/${r.id}`, { action: "remove" })).ok, true);
  assert.equal((await ana("GET", `/events/${e.id}`)).status, 404);
  assert.equal((await env.DB.prepare("SELECT COUNT(*) n FROM event_guests").first()).n, 0);
});

// ---------- close friends ----------

test("a close-friends post reaches only the friends you picked", async () => {
  const { env, ana, ben, cy } = await three();
  await befriend(ana, ben, "ana", "ben"); await befriend(ana, cy, "ana", "cyrus");
  assert.equal((await ana("POST", "/posts", { body: "Too soon.", close: true })).status, 400, "nobody picked yet");
  assert.equal((await ana("PUT", "/close/nobody")).status, 404);
  assert.equal((await ben("PUT", "/close/cyrus")).status, 404, "not his friend");
  assert.equal((await ana("PUT", "/close/ben")).ok, true);
  assert.deepEqual((await ana("GET", "/friends")).friends, [{ handle: "ben", name: "Ben Okafor", close: true }, { handle: "cyrus", name: "Cy Tran" }]);
  assert.doesNotMatch(JSON.stringify(await ben("GET", "/friends")), /close/, "Ben isn't shown anyone's list");
  await ana("POST", "/posts", { body: "For everyone." });
  const post = await ana("POST", "/posts", { body: "Rough week, honestly.", close: true });
  assert.equal(post.close, true);
  const bodies = async (who, path) => (await who("GET", path)).posts.map((p) => p.body);
  assert.deepEqual(await bodies(ben, "/feed"), ["Rough week, honestly.", "For everyone."]);
  assert.deepEqual(await bodies(ben, "/members/ana"), ["Rough week, honestly.", "For everyone."]);
  assert.deepEqual(await bodies(ana, "/members/ana"), ["Rough week, honestly.", "For everyone."]);
  // Cyrus is a friend, but not picked
  assert.deepEqual(await bodies(cy, "/feed"), ["For everyone."]);
  assert.deepEqual(await bodies(cy, "/members/ana"), ["For everyone."]);
  assert.equal((await cy("POST", `/posts/${post.id}/like`)).status, 404);
  assert.equal((await cy("POST", `/posts/${post.id}/replies`, { body: "?" })).status, 404);
  assert.equal((await ben("POST", `/posts/${post.id}/like`)).ok, true);
  // a photo on it follows the same rule
  const ph = await upload(env, "u-ana");
  await ana("POST", "/posts", { photos: [ph.id], close: true });
  assert.equal((await fetchPhoto(env, "u-ben", ph.id)).status, 200);
  assert.equal((await fetchPhoto(env, "u-cy", ph.id)).status, 404);
  // unpicking hides it again; so does unfriending, and re-friending doesn't quietly restore the pick
  await ana("DELETE", "/close/ben");
  assert.deepEqual(await bodies(ben, "/feed"), ["For everyone."]);
  await ana("PUT", "/close/ben"); await ben("DELETE", "/friends/ana");
  assert.equal((await env.DB.prepare("SELECT COUNT(*) n FROM close_friends").first()).n, 0);
});

// ---------- invite links ----------

test("an invite link makes two people friends once, and only once", async () => {
  const { env, ana, ben, cy } = await three();
  const made = await ana("POST", "/invites");
  assert.match(made.token, /^[0-9a-f]{32}$/);
  assert.doesNotMatch(JSON.stringify(await ana("GET", "/invites")), new RegExp(made.token), "the link isn't shown again");
  assert.equal((await env.DB.prepare("SELECT COUNT(*) n FROM invite_links WHERE hash = ?").bind(made.token).first()).n, 0, "only a hash is kept");
  assert.equal((await ana("GET", `/invites/${made.token}`)).status, 400, "your own link");
  assert.equal((await ben("GET", "/invites/00000000000000000000000000000000")).status, 404);
  assert.deepEqual(await ben("GET", `/invites/${made.token}`), { status: 200, from: { handle: "ana", name: "Ana Reyes" }, already: false });
  assert.deepEqual((await ben("GET", "/friends")).friends, [], "looking isn't agreeing");
  assert.equal((await ben("POST", `/invites/${made.token}`)).ok, true);
  assert.deepEqual((await ana("GET", "/friends")).friends.map((f) => f.handle), ["ben"]);
  assert.equal((await cy("POST", `/invites/${made.token}`)).status, 404, "used up");
  assert.deepEqual((await ana("GET", "/invites")).links, []);
  // cancelled, expired, and blocked links are all shut
  const two = await ana("POST", "/invites"), [open] = (await ana("GET", "/invites")).links;
  assert.equal((await ben("DELETE", `/invites/${open.id}`)).ok, true); // someone else's cancel does nothing
  assert.equal((await cy("GET", `/invites/${two.token}`)).status, 200);
  await ana("DELETE", `/invites/${open.id}`);
  assert.equal((await cy("GET", `/invites/${two.token}`)).status, 404);
  const three_ = await ana("POST", "/invites");
  await env.DB.prepare("UPDATE invite_links SET expires_at = ?").bind(Date.now() - 1).run();
  assert.equal((await cy("POST", `/invites/${three_.token}`)).status, 404);
  const four = await ana("POST", "/invites");
  await ana("POST", "/blocks/cyrus");
  assert.equal((await cy("GET", `/invites/${four.token}`)).status, 404);
});

test("a passed-along link doesn't undo a no", async () => {
  const { ana, ben } = await three();
  await ben("POST", "/friends/ana"); await ana("DELETE", "/friends/ben"); // Ben asked, Ana said no
  const link = await ana("POST", "/invites");
  assert.equal((await ben("POST", `/invites/${link.token}`)).status, 404);
  assert.deepEqual((await ana("GET", "/friends")).friends, []);
  // the other way round, the one who said no can change their mind through a link
  const bens = await ben("POST", "/invites");
  assert.equal((await ana("POST", `/invites/${bens.token}`)).ok, true);
  assert.deepEqual((await ana("GET", "/friends")).friends.map((f) => f.handle), ["ben"]);
});

// ---------- birthdays ----------

test("a birthday is the day only, for friends only, and only if you share it", async () => {
  const { ana, ben, cy } = await three();
  await befriend(ana, ben, "ana", "ben");
  const iso = (d) => d.toISOString().slice(0, 10), now = new Date(), today = iso(now), md = (d) => iso(d).slice(5);
  const inDays = (n) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + n));
  for (const bad of ["13-01", "02-30", "1-1", "1990-03-04", "00-10"]) assert.equal((await ana("PUT", "/me/birthday", { day: bad })).status, 400, bad);
  assert.deepEqual(await ben("GET", `/birthdays?today=${today}`), { status: 200, people: [] });
  assert.equal((await ana("PUT", "/me/birthday", { day: md(inDays(0)) })).birthday, md(inDays(0)));
  assert.equal((await ana("GET", "/me")).birthday, md(inDays(0)));
  assert.equal((await ben("GET", "/members/ana")).birthday, md(inDays(0)));
  assert.equal((await cy("GET", "/members/ana")).birthday, undefined, "not a friend");
  assert.deepEqual((await ben("GET", `/birthdays?today=${today}`)).people, [{ handle: "ana", name: "Ana Reyes", date: today, today: true }]);
  assert.deepEqual((await cy("GET", `/birthdays?today=${today}`)).people, []);
  assert.equal((await ben("GET", "/birthdays?today=1999-01-01")).status, 400);
  assert.equal((await ben("GET", "/birthdays")).status, 400);
  // five days out it's listed with its date; three weeks out it isn't
  await ana("PUT", "/me/birthday", { day: md(inDays(5)) });
  assert.deepEqual((await ben("GET", `/birthdays?today=${today}`)).people.map((p) => [p.date, p.today]), [[iso(inDays(5)), false]]);
  await ana("PUT", "/me/birthday", { day: md(inDays(21)) });
  assert.deepEqual((await ben("GET", `/birthdays?today=${today}`)).people, []);
  // stop sharing, and it's gone everywhere
  await ana("PUT", "/me/birthday", { day: md(inDays(0)) }); await ana("PUT", "/me/birthday", { day: null });
  assert.equal((await ben("GET", "/members/ana")).birthday, undefined);
  assert.deepEqual((await ben("GET", `/birthdays?today=${today}`)).people, []);
  assert.equal((await ana("GET", "/me/export")).birthday, null);
});

// ---------- installable ----------

test("the page can be added to a home screen, and keeps nothing private offline", async () => {
  const { readFile, access } = await import("node:fs/promises");
  const site = new URL("../site/", import.meta.url);
  const manifest = JSON.parse(await readFile(new URL("manifest.webmanifest", site), "utf8"));
  assert.deepEqual([manifest.name, manifest.display, manifest.start_url], ["Cove", "standalone", "/"]);
  for (const icon of manifest.icons) await access(new URL(icon.src.slice(1), site));
  const html = await readFile(new URL("index.html", site), "utf8");
  assert.match(html, /rel="manifest" href="\/manifest\.webmanifest"/);
  await access(new URL("apple-touch-icon.png", site));
  // run the service worker's fetch handler by hand: api calls and photos must never be answered from a cache
  const handlers = {}, sw = await readFile(new URL("sw.js", site), "utf8");
  new Function("self", "location", "caches", "fetch", sw)({ addEventListener: (k, f) => (handlers[k] = f) }, { origin: "https://cove.test" }, {}, () => new Promise(() => {}));
  const kept = (path, method = "GET", mode = "cors") => { let took = false; handlers.fetch({ request: { url: `https://cove.test${path}`, method, mode }, respondWith: () => (took = true) }); return took; };
  assert.equal(kept("/app.js"), true);
  assert.equal(kept("/", "GET", "navigate"), true);
  for (const path of ["/api/feed", "/api/photos/abc", "/api/messages/ben", "/api/me"]) assert.equal(kept(path), false, path);
  assert.equal(kept("/app.js", "POST"), false);
  for (const path of ["/privacy", "/rules"]) assert.equal(kept(path, "GET", "navigate"), false, path);
});

// ---------- mute ----------

test("muting a friend clears them from your feed and tells them nothing", async () => {
  const { env, ana, ben, cy } = await three();
  await befriend(ana, ben, "ana", "ben");
  await ben("POST", "/posts", { body: "Ben again." });
  assert.equal((await ana("PUT", "/mutes/cyrus")).status, 404, "not a friend");
  assert.equal((await ana("PUT", "/mutes/ben")).ok, true);
  assert.deepEqual((await ana("GET", "/feed")).posts, []);
  // still friends: his page still shows his posts, and says he's muted only to her
  const page = await ana("GET", "/members/ben");
  assert.deepEqual([page.relation, page.muted, page.posts.map((p) => p.body)], ["friends", true, ["Ben again."]]);
  assert.equal((await ana("GET", "/friends")).friends[0].muted, true);
  assert.doesNotMatch(JSON.stringify([await ben("GET", "/members/ana"), await ben("GET", "/friends"), await ben("GET", "/news"), await cy("GET", "/members/ana")]), /mute/);
  await ana("POST", "/posts", { body: "Ana here." });
  assert.deepEqual((await ben("GET", "/feed")).posts.map((p) => p.body), ["Ana here.", "Ben again."], "it only goes one way");
  await ana("DELETE", "/mutes/ben");
  assert.deepEqual((await ana("GET", "/feed")).posts.map((p) => p.body), ["Ana here.", "Ben again."]);
  // unfriending forgets the mute
  await ana("PUT", "/mutes/ben"); await ana("DELETE", "/friends/ben");
  assert.equal((await env.DB.prepare("SELECT COUNT(*) n FROM mutes").first()).n, 0);
});

test("a photo in a message is for the two of them, and goes when the message goes", async () => {
  const { env, ana, ben, cy } = await three();
  await befriend(ana, ben, "ana", "ben"); await befriend(ana, cy, "ana", "cyrus");
  const p = await upload(env, "u-ana"), bens = await upload(env, "u-ben");
  assert.equal((await ana("POST", "/messages/ben", { photo: bens.id })).status, 400, "not her upload");
  const sent = await ana("POST", "/messages/ben", { photo: p.id });
  assert.equal(sent.status, 200, "a photo can stand alone");
  assert.equal(sent.photo, p.id);
  assert.equal((await ana("POST", "/messages/ben", { photo: p.id })).status, 400, "one photo, one message");
  assert.equal((await ana("POST", "/posts", { body: "again", photos: [p.id] })).status, 400, "and it can't be posted too");
  assert.equal((await ana("POST", "/messages/ben", { body: " " })).status, 400, "still no empty messages");
  const thread = await ben("GET", "/messages/ana");
  assert.equal(thread.messages[0].photo, p.id);
  assert.equal((await ben("GET", "/messages")).threads[0].words, "A photo");
  assert.equal((await fetchPhoto(env, "u-ben", p.id)).status, 200);
  assert.equal((await fetchPhoto(env, "u-cy", p.id)).status, 404, "another friend of hers, not in the thread");
  await ana("DELETE", "/friends/ben");
  assert.equal((await fetchPhoto(env, "u-ben", p.id)).status, 404, "unfriended");
  await befriend(ana, ben, "ana", "ben");
  assert.equal((await fetchPhoto(env, "u-ben", p.id)).status, 200);
  assert.equal((await ana("DELETE", `/messages/ben/${sent.id}`)).status, 200);
  assert.equal((await fetchPhoto(env, "u-ana", p.id)).status, 404, "deleted with the message");
  assert.equal(await file(env, p.id), null, "and the picture itself is gone");
  // a photo sent to someone who leaves goes with them
  const q = await upload(env, "u-ana");
  await ana("POST", "/messages/ben", { body: "look", photo: q.id });
  await ben("DELETE", "/me");
  assert.equal(await file(env, q.id), null);
});

test("saving a post is private, and only shows what you can still see", async () => {
  const { env, ana, ben, cy } = await three();
  await befriend(ana, ben, "ana", "ben");
  const post = await ana("POST", "/posts", { body: "Bread recipe: flour, water, salt, time." });
  assert.equal((await cy("POST", `/posts/${post.id}/save`)).status, 404, "can't save what you can't see");
  assert.equal((await ben("POST", `/posts/${post.id}/save`)).status, 200);
  assert.equal((await ben("POST", `/posts/${post.id}/save`)).status, 200, "twice is fine");
  const kept = await ben("GET", "/saved");
  assert.deepEqual(kept.posts.map((p) => p.id), [post.id]);
  assert.equal(kept.posts[0].saved, true);
  assert.equal((await ben("GET", "/feed")).posts[0].saved, true);
  const hers = (await ana("GET", "/feed")).posts[0];
  assert.equal(hers.saved, false, "her own flag only");
  assert.ok(!JSON.stringify(hers).includes("ben"), "the author isn't told who saved it");
  assert.ok(!JSON.stringify(await ana("GET", "/news")).includes("Bread"), "and it makes no news");
  await ana("DELETE", "/friends/ben");
  assert.deepEqual((await ben("GET", "/saved")).posts, [], "not friends, not shown");
  await befriend(ana, ben, "ana", "ben");
  assert.equal((await ben("GET", "/saved")).posts.length, 1);
  assert.equal((await ben("DELETE", `/posts/${post.id}/save`)).status, 200);
  assert.deepEqual((await ben("GET", "/saved")).posts, []);
  await ben("POST", `/posts/${post.id}/save`);
  await ana("DELETE", `/posts/${post.id}`);
  assert.equal((await env.DB.prepare("SELECT COUNT(*) AS n FROM saves").first()).n, 0, "a deleted post takes its saves with it");
});

test("on this day shows your own old posts from this date, to you alone", async () => {
  const { env, ana, ben } = await three();
  await befriend(ana, ben, "ana", "ben");
  const now = new Date(), today = now.toISOString().slice(0, 10);
  const yearsAgo = (n, plusDays = 0) => Date.UTC(now.getUTCFullYear() - n, now.getUTCMonth(), now.getUTCDate() + plusDays, 12);
  const mk = async (who, body, at) => { const p = await who("POST", "/posts", { body }); await env.DB.prepare("UPDATE posts SET created_at = ? WHERE id = ?").bind(at, p.id).run(); return p.id; };
  const two = await mk(ana, "Two years back", yearsAgo(2)), one = await mk(ana, "One year back", yearsAgo(1));
  await mk(ana, "Wrong day", yearsAgo(1, 3)); await mk(ben, "Ben's old post", yearsAgo(1));
  await ana("POST", "/posts", { body: "Today's post" });
  assert.deepEqual((await ana("GET", `/memories?today=${today}`)).posts.map((p) => p.id), [one, two]);
  assert.deepEqual((await ben("GET", `/memories?today=${today}`)).posts.map((p) => p.body), ["Ben's old post"], "never a friend's");
  assert.equal((await ana("GET", "/memories")).status, 400);
  assert.equal((await ana("GET", "/memories?today=1999-01-01")).status, 400);
});

test("search finds posts, but only ones you could already see", async () => {
  const { ana, ben, cy } = await three();
  await befriend(ana, ben, "ana", "ben");
  await ana("POST", "/posts", { body: "Sourdough starter is alive again" });
  await ana("PUT", "/close/ben"); await befriend(ana, cy, "ana", "cyrus");
  await ana("POST", "/posts", { body: "Secret sourdough plans", close: true });
  await ben("POST", "/posts", { body: "100% rye today" });
  const find = async (who, q) => (await who("GET", `/people?q=${encodeURIComponent(q)}`)).posts.map((p) => p.body);
  assert.deepEqual(await find(ben, "SOURDOUGH"), ["Secret sourdough plans", "Sourdough starter is alive again"]);
  assert.deepEqual(await find(cy, "sourdough"), ["Sourdough starter is alive again"], "not a close friend");
  assert.deepEqual(await find(cy, "rye"), [], "ben isn't cy's friend");
  assert.deepEqual(await find(ben, "100%"), ["100% rye today"], "a percent sign is just a percent sign");
  assert.deepEqual(await find(ben, "%%"), []);
  assert.deepEqual(await find(ben, "s"), [], "too short");
  await ana("POST", "/blocks/ben");
  assert.deepEqual(await find(ben, "sourdough"), []);
});

test("one pinned post sits at the top of your own page", async () => {
  const { ana, ben } = await three();
  await befriend(ana, ben, "ana", "ben");
  const a = await ana("POST", "/posts", { body: "Old but important" }), b = await ana("POST", "/posts", { body: "Middle" }), c = await ana("POST", "/posts", { body: "Newest" });
  const page = async (who) => (await who("GET", "/members/ana")).posts.map((p) => [p.id, !!p.pinned]);
  assert.equal((await ben("PUT", `/posts/${a.id}/pin`)).status, 404, "not his post");
  assert.equal((await ana("PUT", `/posts/${a.id}/pin`)).status, 200);
  assert.deepEqual(await page(ben), [[a.id, true], [c.id, false], [b.id, false]]);
  await ana("PUT", `/posts/${b.id}/pin`);
  assert.deepEqual(await page(ana), [[b.id, true], [c.id, false], [a.id, false]], "only one at a time");
  assert.deepEqual((await ben("GET", "/feed")).posts.map((p) => p.id), [c.id, b.id, a.id], "the feed stays newest first");
  await ana("DELETE", `/posts/${b.id}/pin`);
  assert.deepEqual(await page(ben), [[c.id, false], [b.id, false], [a.id, false]]);
});

test("web addresses in what people write become links, and nothing else does", async () => {
  const { parts } = await import("../site/links.js");
  assert.deepEqual(parts("no links here"), ["no links here"]);
  assert.deepEqual(parts("Tickets: https://example.com/show?id=2. See you!"), ["Tickets: ", { url: "https://example.com/show?id=2" }, ". See you!"]);
  assert.deepEqual(parts("(map at http://example.org/a_(b))"), ["(map at ", { url: "http://example.org/a_(b)" }, ")"]);
  assert.deepEqual(parts("javascript:alert(1) and ftp://example.com"), ["javascript:alert(1) and ftp://example.com"]);
  assert.deepEqual(parts("https://localhost and http://"), ["https://localhost and http://"]);
  const page = readFileSync(new URL("../site/app.js", import.meta.url), "utf8");
  assert.match(page, /rel: "noopener noreferrer nofollow", referrerpolicy: "no-referrer"/);
  assert.match(readFileSync(new URL("../site/sw.js", import.meta.url), "utf8"), /"\/links\.js"/);
});

test("a person's photos page has the same doors as their posts", async () => {
  const { env, ana, ben, cy } = await three();
  await befriend(ana, ben, "ana", "ben"); await befriend(ana, cy, "ana", "cyrus");
  await ana("PUT", "/close/ben");
  const one = await upload(env, "u-ana"), two = await upload(env, "u-ana"), three_ = await upload(env, "u-ana"), loose = await upload(env, "u-ana"), sent = await upload(env, "u-ana");
  await ana("POST", "/posts", { body: "Beach", photos: [one.id, two.id] });
  await ana("POST", "/posts", { body: "Just us", photos: [three_.id], close: true });
  await ana("POST", "/messages/ben", { photo: sent.id });
  const page = async (who) => (await who("GET", "/members/ana/photos")).photos;
  assert.deepEqual(await page(ana), [three_.id, one.id, two.id], "newest post first, never unposted or messaged photos");
  assert.deepEqual(await page(ben), [three_.id, one.id, two.id]);
  assert.deepEqual(await page(cy), [one.id, two.id], "not a close friend");
  await ana("DELETE", "/friends/cyrus");
  assert.deepEqual(await page(cy), []);
  await ana("POST", "/blocks/cyrus");
  assert.equal((await cy("GET", "/members/ana/photos")).status, 404);
  assert.ok(loose.id);
});

test("you can edit your own reply, and it says so", async () => {
  const { ana, ben } = await three();
  await befriend(ana, ben, "ana", "ben");
  const post = await ana("POST", "/posts", { body: "Potluck Saturday" });
  const r = await ben("POST", `/posts/${post.id}/replies`, { body: "I'll bring bred" });
  assert.equal((await ana("PUT", `/posts/${post.id}/replies/${r.id}`, { body: "changed by ana" })).status, 404, "not even the post's author");
  assert.equal((await ben("PUT", `/posts/${post.id}/replies/${r.id}`, { body: " " })).status, 400);
  assert.equal((await ben("PUT", `/posts/${post.id}/replies/${r.id}`, { body: "I'll bring bread" })).status, 200);
  const seen = (await ana("GET", "/feed")).posts[0].replies[0];
  assert.equal(seen.body, "I'll bring bread");
  assert.equal(seen.edited, true);
});

test("a post can be passed to a friend in a message, only if they could already see it", async () => {
  const { ana, ben, cy } = await three();
  await befriend(ana, ben, "ana", "ben"); await befriend(ben, cy, "ben", "cyrus");
  const post = await ana("POST", "/posts", { body: "Garage sale Sunday, everything must go" });
  assert.equal((await ben("POST", "/messages/cyrus", { post: post.id })).status, 400, "cy isn't ana's friend");
  assert.equal((await cy("POST", "/messages/ben", { post: post.id })).status, 404, "cy can't see it to send it");
  await befriend(ana, cy, "ana", "cyrus");
  const sent = await ben("POST", "/messages/cyrus", { post: post.id });
  assert.equal(sent.status, 200, "no words needed");
  assert.equal((await cy("GET", "/messages")).threads[0].words, "A post");
  const got = (await cy("GET", "/messages/ben")).messages[0];
  assert.deepEqual(got.post, { id: post.id, author: { handle: "ana", name: "Ana Reyes" }, words: "Garage sale Sunday, everything must go" });
  await ana("DELETE", "/friends/cyrus");
  assert.equal((await cy("GET", "/messages/ben")).messages[0].post, null, "unfriended: the post is hidden again");
  assert.ok(!JSON.stringify(await cy("GET", "/messages/ben")).includes("Garage"));
  await befriend(ana, cy, "ana", "cyrus");
  await ana("DELETE", `/posts/${post.id}`);
  assert.equal((await cy("GET", "/messages/ben")).messages[0].post, null, "deleted: gone here too");
  const plain = await ben("POST", "/messages/cyrus", { body: "never mind" });
  assert.equal((await cy("GET", "/messages/ben")).messages.find((m) => m.id === plain.id).post, undefined);
});

test("a poll shows who picked what by name, one pick each", async () => {
  const { ana, ben, cy } = await three();
  await befriend(ana, ben, "ana", "ben");
  assert.equal((await ana("POST", "/posts", { body: "Dinner?", poll: ["Only one"] })).status, 400);
  assert.equal((await ana("POST", "/posts", { body: "Dinner?", poll: ["Soup", "soup"] })).status, 400, "the same answer twice");
  assert.equal((await ana("POST", "/posts", { body: "Dinner?", poll: ["a", "b", "c", "d", "e"] })).status, 400);
  const post = await ana("POST", "/posts", { body: "Dinner Friday?", poll: ["Soup", "Curry", "Out"] });
  assert.deepEqual(post.poll.map((o) => [o.label, o.mine, o.pickedBy]), [["Soup", false, []], ["Curry", false, []], ["Out", false, []]]);
  const [soup, curry] = post.poll;
  assert.equal((await cy("PUT", `/posts/${post.id}/pick`, { option: soup.id })).status, 404, "not a friend");
  assert.equal((await ben("PUT", `/posts/${post.id}/pick`, { option: 9999 })).status, 404);
  await ben("PUT", `/posts/${post.id}/pick`, { option: soup.id });
  await ben("PUT", `/posts/${post.id}/pick`, { option: curry.id });
  await ana("PUT", `/posts/${post.id}/pick`, { option: curry.id });
  const seen = (await ben("GET", "/feed")).posts[0];
  assert.deepEqual(seen.poll.map((o) => [o.label, o.mine, o.pickedBy.map((p) => p.handle)]), [["Soup", false, []], ["Curry", true, ["ben", "ana"]], ["Out", false, []]]);
  assert.doesNotMatch(JSON.stringify(seen.poll), /count|total|percent/i, "names, never a tally");
  await ben("DELETE", `/posts/${post.id}/pick`);
  assert.deepEqual((await ana("GET", "/feed")).posts[0].poll[1].pickedBy.map((p) => p.handle), ["ana"]);
  assert.equal((await ana("POST", "/posts", { body: "No poll here" })).poll, undefined);
});

test("the download covers your picks and lists, and still only your own words", async () => {
  const { env, ana, ben } = await three();
  await befriend(ana, ben, "ana", "ben");
  await ana("PUT", "/close/ben"); await ana("PUT", "/mutes/ben");
  const shot = await upload(env, "u-ana"), sent = await upload(env, "u-ana");
  const q = await ana("POST", "/posts", { body: "Tea or coffee?", poll: ["Tea", "Coffee"], photos: [shot.id], close: true });
  await ana("PUT", `/posts/${q.id}/pin`);
  const bens = await ben("POST", "/posts", { body: "Ben's secret recipe", poll: ["Yes", "No"] });
  await ana("PUT", `/posts/${bens.id}/pick`, { option: bens.poll[0].id });
  await ana("POST", `/posts/${bens.id}/save`);
  await ana("POST", "/messages/ben", { photo: sent.id });
  const g = await ana("POST", "/groups", { name: "Book club" });
  const out = await ana("GET", "/me/export");
  assert.deepEqual(out.posts.map(({ at, ...rest }) => rest), [{ body: "Tea or coffee?", close: true, pinned: true, photos: [shot.id], poll: ["Tea", "Coffee"] }]);
  assert.deepEqual(out.pollAnswers.map((a) => a.answer), ["Yes"]);
  assert.equal(out.saved.length, 1);
  assert.deepEqual(out.groups, [{ name: "Book club", yours: true }]);
  assert.deepEqual(out.closeFriends, ["ben"]);
  assert.deepEqual(out.muted, ["ben"]);
  assert.equal(out.messages[0].photo, sent.id);
  assert.doesNotMatch(JSON.stringify(out), /secret recipe/, "a saved post is not yours to take away");
  assert.ok(g.id);
});

test("where you live is yours to share, and only friends see it", async () => {
  const { ana, ben, cy } = await three();
  await befriend(ana, ben, "ana", "ben");
  assert.equal((await ana("PUT", "/me", { town: "x".repeat(61) })).status, 400);
  assert.equal((await ana("PUT", "/me", { town: "  East   Vancouver " })).town, "East Vancouver");
  assert.equal((await ana("GET", "/me")).town, "East Vancouver");
  assert.equal((await ben("GET", "/members/ana")).town, "East Vancouver");
  assert.equal((await cy("GET", "/members/ana")).town, undefined, "not a friend");
  assert.equal((await ana("PUT", "/me", { name: "Ana R." })).town, "East Vancouver", "kept when not sent");
  assert.equal((await ana("GET", "/me/export")).you.town, "East Vancouver");
  assert.equal((await ana("PUT", "/me", { town: "" })).town, undefined);
  assert.equal((await ben("GET", "/members/ana")).town, undefined);
});

test("you can edit a message you sent, and it says so", async () => {
  const { ana, ben } = await three();
  await befriend(ana, ben, "ana", "ben");
  const m = await ana("POST", "/messages/ben", { body: "See you at 6" });
  assert.equal((await ben("PUT", `/messages/ana/${m.id}`, { body: "hijacked" })).status, 404, "only the sender");
  assert.equal((await ana("PUT", `/messages/ben/${m.id}`, { body: "" })).status, 400);
  assert.equal((await ana("PUT", `/messages/ben/${m.id}`, { body: "See you at 7" })).status, 200);
  const got = (await ben("GET", "/messages/ana")).messages[0];
  assert.equal(got.body, "See you at 7");
  assert.equal(got.edited, true);
  assert.equal((await ben("GET", "/messages")).threads[0].words, "See you at 7");
});

test("a post has its own page, for the same people who could already see it", async () => {
  const { ana, ben, cy } = await three();
  await befriend(ana, ben, "ana", "ben");
  const post = await ana("POST", "/posts", { body: "Keys are under the blue pot" });
  await ben("POST", `/posts/${post.id}/replies`, { body: "Got them" });
  const seen = await ben("GET", `/posts/${post.id}`);
  assert.equal(seen.body, "Keys are under the blue pot");
  assert.deepEqual(seen.replies.map((r) => r.body), ["Got them"]);
  assert.equal((await cy("GET", `/posts/${post.id}`)).status, 404);
  assert.equal((await ben("GET", "/posts/99999")).status, 404);
  assert.equal((await ana("GET", "/news")).items[0].post, post.id, "news points at the post");
});

test("a friend answering your poll shows up in News", async () => {
  const { ana, ben } = await three();
  await befriend(ana, ben, "ana", "ben");
  const post = await ana("POST", "/posts", { body: "Dinner Friday?", poll: ["Soup", "Curry"] });
  await ana("PUT", `/posts/${post.id}/pick`, { option: post.poll[0].id });
  await ben("PUT", `/posts/${post.id}/pick`, { option: post.poll[1].id });
  const items = (await ana("GET", "/news")).items.filter((i) => i.kind === "pick");
  assert.deepEqual(items.map((i) => [i.who.handle, i.words, i.post]), [["ben", "Curry", post.id]], "not your own pick");
  await ben("DELETE", `/posts/${post.id}/pick`);
  assert.equal((await ana("GET", "/news")).items.filter((i) => i.kind === "pick").length, 0, "taken back, gone");
});

test("the feed can be narrowed to the close friends you picked", async () => {
  const { ana, ben, cy } = await three();
  await befriend(ana, ben, "ana", "ben"); await befriend(ana, cy, "ana", "cyrus");
  await ana("PUT", "/close/ben");
  await ben("POST", "/posts", { body: "From ben" }); await cy("POST", "/posts", { body: "From cy" }); await ana("POST", "/posts", { body: "From ana" });
  assert.deepEqual((await ana("GET", "/feed")).posts.map((p) => p.body), ["From ana", "From cy", "From ben"]);
  assert.deepEqual((await ana("GET", "/feed?only=close")).posts.map((p) => p.body), ["From ben"]);
  assert.deepEqual((await ben("GET", "/feed?only=close")).posts, [], "being picked doesn't pick back");
  await ana("PUT", "/mutes/ben");
  assert.deepEqual((await ana("GET", "/feed?only=close")).posts, [], "a mute still holds");
});

test("a friend answering your invite shows up in News", async () => {
  const { ana, ben } = await three();
  await befriend(ana, ben, "ana", "ben");
  const e = await ana("POST", "/events", { title: "Potluck", at: soon(), guests: ["ben"] });
  assert.equal((await ana("GET", "/news")).items.filter((i) => i.event).length, 0, "invited isn't answered");
  await ben("POST", `/events/${e.id}/answer`, { answer: "maybe" });
  await ben("POST", `/events/${e.id}/answer`, { answer: "yes" });
  const items = (await ana("GET", "/news")).items.filter((i) => i.event);
  assert.deepEqual(items.map((i) => [i.kind, i.who.handle, i.words, i.event]), [["rsvp-yes", "ben", "Potluck", e.id]], "one line, the latest answer");
  assert.equal((await ben("GET", "/news")).items.filter((i) => i.event).length, 0, "only the host hears");
  await ana("DELETE", `/events/${e.id}`);
  assert.equal((await ana("GET", "/news")).items.filter((i) => i.event).length, 0, "cancelled, gone");
});

test("@name in what you write becomes a link to that person", async () => {
  const { parts } = await import("../site/links.js");
  assert.deepEqual(parts("Thanks @Ben, and @cyrus!"), ["Thanks ", { handle: "ben" }, ", and ", { handle: "cyrus" }, "!"]);
  assert.deepEqual(parts("@ana"), [{ handle: "ana" }]);
  assert.deepEqual(parts("mail me at ana@example.com or @ab"), ["mail me at ana@example.com or @ab"], "not an email, not too short");
  assert.deepEqual(parts("see https://example.com/@ben ok"), ["see ", { url: "https://example.com/@ben" }, " ok"], "a link stays a link");
});

test("a friend's page says when you became friends, to the two of you only", async () => {
  const { ana, ben, cy } = await three();
  const before = Date.now();
  await befriend(ana, ben, "ana", "ben");
  const seen = await ana("GET", "/members/ben");
  assert.ok(seen.since >= before && seen.since <= Date.now());
  assert.equal((await ben("GET", "/members/ana")).since, seen.since);
  assert.equal((await cy("GET", "/members/ben")).since, undefined, "not a friend");
  assert.equal((await ana("GET", "/members/ana")).since, undefined, "not on your own page");
  await ana("DELETE", "/friends/ben");
  assert.equal((await ana("GET", "/members/ben")).since, undefined, "unfriended");
});

test("you can find words in one chat, and only that chat", async () => {
  const { ana, ben, cy } = await three();
  await befriend(ana, ben, "ana", "ben"); await befriend(ana, cy, "ana", "cyrus");
  await ana("POST", "/messages/ben", { body: "The Ferry leaves at 9" });
  await ben("POST", "/messages/ana", { body: "See you there" });
  await ana("POST", "/messages/cyrus", { body: "ferry is off today" });
  assert.deepEqual((await ana("GET", "/messages/ben?q=ferry")).messages.map((m) => m.body), ["The Ferry leaves at 9"]);
  assert.deepEqual((await ben("GET", "/messages/ana?q=FERRY")).messages.map((m) => m.body), ["The Ferry leaves at 9"]);
  assert.deepEqual((await ana("GET", "/messages/ben?q=100%25")).messages, [], "no wildcards");
  assert.equal((await ana("GET", "/messages/ben")).messages.length, 2);
  assert.equal((await ben("GET", "/messages/cyrus?q=ferry")).status, 404, "not friends, no thread");
});

test("a friend writing @you in a post shows up in your News", async () => {
  const { ana, ben, cy } = await three();
  await befriend(ana, ben, "ana", "ben");
  const post = await ben("POST", "/posts", { body: "Thanks @Ana for the lift" });
  await ben("POST", "/posts", { body: "write to ben@ana.example or @anabel" });
  await cy("POST", "/posts", { body: "hey @ana" });
  await ana("POST", "/posts", { body: "note to @ana" });
  const got = () => ana("GET", "/news").then((n) => n.items.filter((i) => i.kind === "mention").map((i) => [i.who.handle, i.post]));
  assert.deepEqual(await got(), [["ben", post.id]], "a friend's post only, and a real @ana");
  await ben("PUT", "/close/ana"); await ana("PUT", "/close/ben");
  const quiet = await ben("POST", "/posts", { body: "psst @ana", close: true });
  assert.deepEqual(await got(), [["ben", quiet.id], ["ben", post.id]]);
  await ben("DELETE", `/posts/${post.id}`); await ben("DELETE", `/posts/${quiet.id}`);
  assert.deepEqual(await got(), [], "deleted, gone");
});

test("an unsent post is kept on the device, per person and place, and cleared on sign-out", async () => {
  const { draftKey, readDraft, saveDraft, clearDrafts } = await import("../site/draft.js");
  const data = new Map([["coveDev", "u-ana"]]);
  const store = { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v), removeItem: (k) => data.delete(k), key: (i) => [...data.keys()][i] ?? null, get length() { return data.size; } };
  const home = draftKey("ana", null), rowers = draftKey("ana", 3);
  assert.notEqual(home, rowers); assert.notEqual(home, draftKey("ben", null));
  saveDraft(store, home, "Half a thought"); saveDraft(store, rowers, "Dawn row?");
  assert.equal(readDraft(store, home), "Half a thought");
  saveDraft(store, home, "   ");
  assert.equal(readDraft(store, home), "", "emptied, forgotten");
  saveDraft(store, home, "x".repeat(3000));
  assert.equal(readDraft(store, home).length, 2000);
  clearDrafts(store);
  assert.deepEqual([...data.keys()], ["coveDev"], "only drafts go");
  const broken = { getItem() { throw new Error("off"); }, setItem() { throw new Error("full"); }, removeItem() {}, key() { return null; }, length: 0 };
  saveDraft(broken, home, "hi"); assert.equal(readDraft(broken, home), "");
});

test("an event can be saved as a calendar file, without anyone's name in it", async () => {
  const { ics } = await import("../site/ics.js");
  const at = Date.UTC(2027, 0, 9, 18, 30);
  const text = ics({ id: 7, title: "Potluck; bring soup, bread", place: "Ana's place", note: "Line one\nLine two", at, host: { name: "Ana Reyes" }, going: [{ name: "Ben Okafor" }] }, Date.UTC(2027, 0, 1));
  const lines = text.split("\r\n");
  assert.deepEqual([lines[0], lines.at(-2), lines.at(-1)], ["BEGIN:VCALENDAR", "END:VCALENDAR", ""]);
  for (const want of ["UID:cove-event-7@cove", "DTSTAMP:20270101T000000Z", "DTSTART:20270109T183000Z", "DTEND:20270109T203000Z", "SUMMARY:Potluck\\; bring soup\\, bread", "LOCATION:Ana's place", "DESCRIPTION:Line one\\nLine two"]) assert.ok(lines.includes(want), want);
  assert.ok(!/Reyes|Okafor/.test(text), "no names");
  const long = ics({ id: 1, title: "x".repeat(200), at }).split("\r\n");
  assert.ok(long.every((l) => new TextEncoder().encode(l).length <= 75), "folded");
  assert.equal(long.filter((l) => l.startsWith("LOCATION") || l.startsWith("DESCRIPTION")).length, 0, "empty fields left out");
});

test("you can keep a group out of Home without leaving it, and nobody is told", async () => {
  const { ana, ben, group } = await withGroup();
  await ana("POST", `/groups/${group.id}/members/ben`); await ben("POST", `/groups/${group.id}/join`);
  await ana("POST", "/posts", { body: "Row at six", group: group.id });
  await ana("POST", "/posts", { body: "Plain post" });
  const home = (who) => who("GET", "/feed").then((f) => f.posts.map((p) => p.body));
  assert.deepEqual(await home(ben), ["Plain post", "Row at six"]);
  assert.deepEqual(await ben("PUT", `/groups/${group.id}/quiet`), { status: 200, ok: true });
  assert.deepEqual(await home(ben), ["Plain post"]);
  await ben("POST", "/posts", { body: "My own row note", group: group.id });
  assert.deepEqual(await home(ben), ["My own row note", "Plain post"], "your own still shows");
  const page = await ben("GET", `/groups/${group.id}`);
  assert.deepEqual([page.quiet, page.posts.map((p) => p.body)], [true, ["My own row note", "Row at six"]], "all still on its page");
  assert.equal((await ana("GET", `/groups/${group.id}`)).quiet, undefined, "Ana sees nothing of it");
  assert.deepEqual(await home(ana), ["My own row note", "Plain post", "Row at six"]);
  await ben("DELETE", `/groups/${group.id}/quiet`);
  assert.deepEqual(await home(ben), ["My own row note", "Plain post", "Row at six"]);
});

test("a friend writing @you in a reply shows up in your News, if you can see the post", async () => {
  const { ana, ben, cy } = await three();
  await befriend(ana, ben, "ana", "ben"); await befriend(ben, cy, "ben", "cyrus"); // Ana and Cy are not friends
  const bens = await ben("POST", "/posts", { body: "Who has the ladder?" });
  await ben("POST", `/posts/${bens.id}/replies`, { body: "I think @ana does" });
  const cys = await cy("POST", "/posts", { body: "Cy's post" });
  await ben("POST", `/posts/${cys.id}/replies`, { body: "@ana would like this" });
  const mine = await ana("POST", "/posts", { body: "My post" });
  await ben("POST", `/posts/${mine.id}/replies`, { body: "nice one @ana" });
  const items = (await ana("GET", "/news")).items;
  assert.deepEqual(items.filter((i) => i.kind === "mention").map((i) => [i.who.handle, i.post, i.words]), [["ben", bens.id, "I think @ana does"]], "not on a post she can't see, not doubled on her own");
  assert.equal(items.filter((i) => i.kind === "reply").length, 1);
});

test("a group you hid from Home says so in your own list and your download", async () => {
  const { ana, ben, group } = await withGroup();
  await ana("POST", `/groups/${group.id}/members/ben`); await ben("POST", `/groups/${group.id}/join`);
  await ben("PUT", `/groups/${group.id}/quiet`);
  assert.deepEqual((await ben("GET", "/groups")).groups, [{ id: group.id, name: "Saturday rowers", quiet: true }]);
  assert.deepEqual((await ana("GET", "/groups")).groups, [{ id: group.id, name: "Saturday rowers" }]);
  assert.deepEqual((await ben("GET", "/me/export")).groups, [{ name: "Saturday rowers", hiddenFromHome: true }]);
  assert.deepEqual((await ana("GET", "/me/export")).groups, [{ name: "Saturday rowers", yours: true }]);
});

test("a photo can carry words for a friend who can't see it", async () => {
  const { env, ana, ben } = await three();
  await befriend(ana, ben, "ana", "ben");
  const one = (await upload(env, "u-ana")).id, two = (await upload(env, "u-ana")).id, bens = (await upload(env, "u-ben")).id;
  assert.equal((await ana("POST", "/posts", { photos: [one], photoWords: { [one]: "x".repeat(201) } })).status, 400);
  const post = await ana("POST", "/posts", { body: "The beach", photos: [one, two], photoWords: { [one]: "  Two dogs   on wet sand ", [bens]: "not hers", [two]: " " } });
  assert.deepEqual(post.photoWords, { [one]: "Two dogs on wet sand" });
  assert.deepEqual((await ben("GET", "/feed")).posts[0].photoWords, { [one]: "Two dogs on wet sand" });
  const plain = await ana("POST", "/posts", { body: "No photo words", photos: [(await upload(env, "u-ana")).id] });
  assert.equal(plain.photoWords, undefined);
  const mine = (await ana("GET", "/me/export")).posts.find((p) => p.body === "The beach");
  assert.deepEqual(mine.photoWords, ["Two dogs on wet sand", ""]);
});

test("guests hear in News when the host changes the time or place", async () => {
  const { ana, ben, cy } = await three();
  await befriend(ana, ben, "ana", "ben"); await befriend(ana, cy, "ana", "cyrus");
  const e = await ana("POST", "/events", { title: "Potluck", place: "Ana's", at: soon(), guests: ["ben", "cyrus"] });
  await cy("POST", `/events/${e.id}/answer`, { answer: "no" });
  const moved = (who) => who("GET", "/news").then((n) => n.items.filter((i) => i.kind === "moved").map((i) => [i.who.handle, i.words, i.event]));
  await ana("PUT", `/events/${e.id}`, { note: "Bring a dish" });
  assert.deepEqual(await moved(ben), [], "a note isn't a move");
  await ana("PUT", `/events/${e.id}`, { place: "The park" });
  assert.deepEqual(await moved(ben), [["ana", "Potluck", e.id]]);
  assert.deepEqual(await moved(cy), [], "said no, left alone");
  assert.deepEqual(await moved(ana), [], "not the host");
  await ana("PUT", `/events/${e.id}`, { title: "Big potluck" });
  assert.deepEqual(await moved(ben), [["ana", "Big potluck", e.id]], "still one line");
  await ana("DELETE", `/events/${e.id}`);
  assert.deepEqual(await moved(ben), []);
});

test("a message you started is kept per friend, apart from post drafts", async () => {
  const { draftKey, chatDraftKey, readDraft, saveDraft, clearDrafts } = await import("../site/draft.js");
  const data = new Map();
  const store = { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v), removeItem: (k) => data.delete(k), key: (i) => [...data.keys()][i] ?? null, get length() { return data.size; } };
  const toBen = chatDraftKey("ana", "ben"), toCy = chatDraftKey("ana", "cyrus");
  assert.equal(new Set([toBen, toCy, draftKey("ana", null), draftKey("ana", 3), chatDraftKey("ben", "ana")]).size, 5);
  saveDraft(store, toBen, "Are you fr"); saveDraft(store, draftKey("ana", null), "A post");
  assert.deepEqual([readDraft(store, toBen), readDraft(store, toCy)], ["Are you fr", ""]);
  clearDrafts(store);
  assert.equal(data.size, 0);
});

// ---------- what only shows up once it is live ----------

test("the database stand-in refuses what D1 refuses", () => {
  const db = openDb();
  assert.throws(() => db.prepare(`SELECT 1 WHERE 1 IN (${Array(101).fill("?").join(",")})`).bind(...Array(101).fill(1)), /bound parameters/);
  assert.throws(() => db.prepare("SELECT 1 WHERE 'a' LIKE ?").bind("a".repeat(60)), /LIKE/);
});

test("more than a hundred saved posts still load", async () => {
  const { env, ana } = await three();
  for (let i = 1; i <= 120; i++) { // straight into the tables: the hourly post limit is not what's on trial
    await env.DB.prepare("INSERT INTO posts (author, body, created_at) VALUES ('u-ana', ?, ?)").bind(`post ${i}`, i).run();
    await env.DB.prepare("INSERT INTO saves (member_id, post_id, created_at) VALUES ('u-ana', ?, ?)").bind(i, i).run();
  }
  const saved = await ana("GET", "/saved");
  assert.equal(saved.status, 200);
  assert.equal(saved.posts.length, 120);
  assert.equal(saved.posts[0].body, "post 120");
});

test("an account with more than a hundred photos can still be deleted", async () => {
  const { env, ana } = await three();
  for (let i = 0; i < 120; i++) {
    await env.DB.prepare("INSERT INTO photo_files (id, data) VALUES (?, ?)").bind(`p${i}`, JPEG).run();
    await env.DB.prepare("INSERT INTO photos (id, owner, bytes, created_at) VALUES (?, 'u-ana', 10, ?)").bind(`p${i}`, Date.now()).run();
  }
  assert.equal((await ana("DELETE", "/me")).status, 200);
  assert.deepEqual(await files(env), []);
});

test("a long search works", async () => {
  const { ana } = await three();
  const line = "the long walk out past the lighthouse and back again before the tide came in";
  await ana("POST", "/posts", { body: `We did ${line}.` });
  const found = await ana("GET", `/people?q=${encodeURIComponent(line)}`);
  assert.equal(found.status, 200);
  assert.equal(found.posts.length, 1);
});

test("a paused person can't slip new words in by editing", async () => {
  const { env, ana } = await three();
  const post = await ana("POST", "/posts", { body: "Fine." });
  await env.DB.prepare("UPDATE members SET paused_until = ? WHERE id = 'u-ana'").bind(Date.now() + 1000000).run();
  assert.equal((await ana("PUT", `/posts/${post.id}`, { body: "Not fine." })).status, 403);
  assert.equal((await ana("PUT", `/posts/${post.id}/pin`)).status, 200);
  assert.equal((await ana("DELETE", `/posts/${post.id}`)).status, 200, "taking something down is always allowed");
});

test("staff can open a photo on something reported, and only while the report is open", async () => {
  const { env, as, ana, ben } = await three();
  env.STAFF = "u-mod"; const mod = as("u-mod");
  await mod("PUT", "/me", { handle: "mod", name: "Mo Derator" });
  await befriend(ana, ben, "ana", "ben");
  const a = await upload(env, "u-ana"), b = await upload(env, "u-ana"), c = await upload(env, "u-ana");
  const post = await ana("POST", "/posts", { photos: [a.id] });
  await ana("POST", "/posts", { photos: [b.id] });
  const sent = await ana("POST", "/messages/ben", { photo: c.id });
  const see = async (who, id) => (await worker.fetch(new Request(`http://cove.test/api/photos/${id}`, { headers: { authorization: `Bearer dev:${who}` } }), env)).status;
  assert.equal(await see("u-mod", a.id), 404, "not reported, not theirs to see");
  await ben("POST", "/reports", { kind: "post", id: post.id, reason: "private" });
  await ben("POST", "/reports", { kind: "message", id: sent.id, reason: "cruelty" });
  const { reports } = await mod("GET", "/reports");
  assert.deepEqual(reports.map((r) => r.photos), [[a.id], [c.id]]);
  assert.equal(await see("u-mod", a.id), 200);
  assert.equal(await see("u-mod", c.id), 200);
  assert.equal(await see("u-mod", b.id), 404);
  assert.equal(await see("u-cy", a.id), 404);
  await mod("POST", `/reports/${reports[0].id}`, { action: "dismiss" });
  assert.equal(await see("u-mod", a.id), 404);
});

test("the rules and privacy pages are there, say what RULES.md says, and are linked from the front door", () => {
  const read = (f) => readFileSync(new URL(`../site/${f}`, import.meta.url), "utf8");
  for (const f of ["privacy.html", "rules.html"]) { assert.match(read(f), /<h1>/); assert.doesNotMatch(read(f), /<script|style=/); }
  assert.match(read("privacy.html"), /info@jaybulb\.com/);
  assert.match(read("app.js"), /13 and up/);
  assert.match(read("app.js"), /"\/privacy"/);
  const rules = readFileSync(new URL("../RULES.md", import.meta.url), "utf8").split("## For builders")[0];
  for (const [, title] of rules.matchAll(/^\d+\. \*\*(.+?)\*\*/gm)) assert.ok(read("rules.html").includes(title), title);
});

test("a photo comes back byte for byte, and one person's photo space has an end", async () => {
  const { env, ana } = await three();
  const { id } = await upload(env, "u-ana");
  const res = await worker.fetch(new Request(`http://cove.test/api/photos/${id}`, { headers: { authorization: "Bearer dev:u-ana" } }), env);
  assert.deepEqual(new Uint8Array(await res.arrayBuffer()), JPEG);
  await env.DB.prepare("UPDATE photos SET bytes = 200000000 WHERE id = ?").bind(id).run();
  const full = await upload(env, "u-ana");
  assert.equal(full.status, 413);
  assert.match(full.error, /photo space/);
  assert.equal((await upload(env, "u-ben")).status, 200, "your full space is yours alone");
});
