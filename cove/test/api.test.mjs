import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import worker from "../src/worker.js";
import { openDb } from "./d1.mjs";

// Made-up people only (RULES.md, builders 12).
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
  const { ana } = await three();
  for (let i = 1; i <= 35; i++) await ana("POST", "/posts", { body: `post ${i}` });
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
    init.headers.authorization === "Bearer good" ? Response.json({ id: "u-real" }) : new Response("no", { status: 401 }) };
  const call = (token) => worker.fetch(new Request("http://cove.test/api/me", { headers: { authorization: `Bearer ${token}` } }), env);
  assert.equal((await call("good")).status, 200);
  assert.equal((await call("bad")).status, 401);
  assert.equal((await call("dev:u-ana")).status, 401);
  assert.doesNotMatch(readFileSync(new URL("../wrangler.toml", import.meta.url), "utf8"), /DEV_AUTH/);
});
