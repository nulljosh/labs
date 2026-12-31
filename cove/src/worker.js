// Cove: the whole server. Pages come from site/, everything under /api/ is here.
// RULES.md binds this file: only friends see posts, no counts of people, newest first.

const HANDLE = /^[a-z0-9_]{3,20}$/;
const MAX_POST = 2000, MAX_COMMENT = 1000, MAX_NAME = 60, MAX_BIO = 300, PAGE = 30;

class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
const json = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

const first = (db, sql, ...args) => db.prepare(sql).bind(...args).first();
const all = async (db, sql, ...args) => (await db.prepare(sql).bind(...args).all()).results;
const run = (db, sql, ...args) => db.prepare(sql).bind(...args).run();

// Who is asking. The sign-in service owns accounts; we only ask it whose token this is.
const seen = new Map();
async function whoami(req, env) {
  const m = /^Bearer (.+)$/.exec(req.headers.get("authorization") || "");
  if (!m) throw new HttpError(401, "Sign in first.");
  const token = m[1];
  if (env.DEV_AUTH === "1" && token.startsWith("dev:")) return token.slice(4); // local only, see dev.mjs
  const hit = seen.get(token);
  if (hit && hit.until > Date.now()) return hit.id;
  const res = await (env.AUTH_FETCH ?? fetch)(`${env.AUTH_URL}/auth/user`, { headers: { authorization: `Bearer ${token}` } });
  if (!res.ok) throw new HttpError(401, "Sign in again.");
  const user = await res.json();
  if (!user?.id) throw new HttpError(401, "Sign in again.");
  if (seen.size > 500) seen.clear();
  seen.set(token, { id: String(user.id), until: Date.now() + 60_000 });
  return String(user.id);
}

const pair = (x, y) => (x < y ? [x, y] : [y, x]);
const text = (v, max, what) => {
  const s = typeof v === "string" ? v.trim() : "";
  if (!s) throw new HttpError(400, `${what} can't be empty.`);
  if (s.length > max) throw new HttpError(400, `${what} is too long. Keep it under ${max} characters.`);
  return s;
};
const card = (m) => ({ handle: m.handle, name: m.name });

// self, friends, requested (I asked), incoming (they asked), none
async function relation(db, me, other) {
  if (me === other) return "self";
  const [a, b] = pair(me, other);
  const row = await first(db, "SELECT state, requested_by FROM friendships WHERE a = ? AND b = ?", a, b);
  if (!row) return "none";
  if (row.state === "friends") return "friends";
  return row.requested_by === me ? "requested" : "incoming";
}

// The one place a post is checked for who may see it. Missing and hidden look the same.
async function visiblePost(db, me, id) {
  const post = await first(db, "SELECT id, author FROM posts WHERE id = ?", Number(id) || 0);
  if (!post) throw new HttpError(404, "That post isn't here.");
  const rel = await relation(db, me, post.author);
  if (rel !== "self" && rel !== "friends") throw new HttpError(404, "That post isn't here.");
  return post;
}

// Posts with the names of who liked them and their replies. Names, never numbers.
async function dress(db, me, rows) {
  if (!rows.length) return [];
  const ids = rows.map((r) => r.id), marks = ids.map(() => "?").join(",");
  const likes = await all(db, `SELECT l.post_id, l.member_id, m.handle, m.name FROM likes l JOIN members m ON m.id = l.member_id WHERE l.post_id IN (${marks}) ORDER BY l.created_at`, ...ids);
  const replies = await all(db, `SELECT c.id, c.post_id, c.author, c.body, c.created_at, m.handle, m.name FROM comments c JOIN members m ON m.id = c.author WHERE c.post_id IN (${marks}) ORDER BY c.id`, ...ids);
  return rows.map((r) => ({
    id: r.id, body: r.body, at: r.created_at, author: card(r), mine: r.author === me,
    liked: likes.some((l) => l.post_id === r.id && l.member_id === me),
    likedBy: likes.filter((l) => l.post_id === r.id).map(card),
    replies: replies.filter((c) => c.post_id === r.id).map((c) => ({ id: c.id, body: c.body, at: c.created_at, author: card(c), mine: c.author === me })),
  }));
}

const POSTS = "SELECT p.id, p.author, p.body, p.created_at, m.handle, m.name FROM posts p JOIN members m ON m.id = p.author";
const FRIENDS_OF = "SELECT CASE WHEN a = ?1 THEN b ELSE a END FROM friendships WHERE state = 'friends' AND (a = ?1 OR b = ?1)";

async function route(req, env, url) {
  const db = env.DB, method = req.method;
  const me = await whoami(req, env);
  const [top, arg, sub, subId] = url.pathname.slice(5).split("/").filter(Boolean).map(decodeURIComponent);
  const body = method === "POST" || method === "PUT" ? await req.json().catch(() => ({})) : {};
  const profile = await first(db, "SELECT * FROM members WHERE id = ?", me);

  if (top === "me" && method === "GET") return profile ? { ...card(profile), bio: profile.bio } : { new: true };
  if (top === "me" && method === "PUT") {
    const handle = String(body.handle ?? profile?.handle ?? "").trim().toLowerCase();
    if (!HANDLE.test(handle)) throw new HttpError(400, "A handle is 3 to 20 letters, numbers or underscores.");
    const name = text(body.name ?? profile?.name, MAX_NAME, "Your name");
    const bio = typeof body.bio === "string" ? body.bio.trim() : profile?.bio ?? "";
    if (bio.length > MAX_BIO) throw new HttpError(400, `Keep your bio under ${MAX_BIO} characters.`);
    const taken = await first(db, "SELECT id FROM members WHERE handle = ?", handle);
    if (taken && taken.id !== me) throw new HttpError(409, "Someone has that handle.");
    await run(db, "INSERT INTO members (id, handle, name, bio, created_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET handle = excluded.handle, name = excluded.name, bio = excluded.bio", me, handle, name, bio, Date.now());
    return { handle, name, bio };
  }
  if (!profile) throw new HttpError(409, "Pick a handle first.");

  if (top === "feed" && method === "GET") {
    const before = Number(url.searchParams.get("before")) || Number.MAX_SAFE_INTEGER;
    const rows = await all(db, `${POSTS} WHERE (p.author = ?1 OR p.author IN (${FRIENDS_OF})) AND p.id < ?2 ORDER BY p.id DESC LIMIT ${PAGE}`, me, before);
    return { posts: await dress(db, me, rows), more: rows.length === PAGE };
  }

  if (top === "posts" && !arg && method === "POST") {
    const r = await run(db, "INSERT INTO posts (author, body, created_at) VALUES (?, ?, ?)", me, text(body.body, MAX_POST, "A post"), Date.now());
    const rows = await all(db, `${POSTS} WHERE p.id = ?`, r.meta.last_row_id);
    return (await dress(db, me, rows))[0];
  }
  if (top === "posts" && arg) {
    const post = await visiblePost(db, me, arg);
    if (!sub && method === "DELETE") {
      if (post.author !== me) throw new HttpError(403, "Only the person who wrote it can delete it.");
      await db.batch([
        db.prepare("DELETE FROM likes WHERE post_id = ?").bind(post.id),
        db.prepare("DELETE FROM comments WHERE post_id = ?").bind(post.id),
        db.prepare("DELETE FROM posts WHERE id = ?").bind(post.id),
      ]);
      return { ok: true };
    }
    if (sub === "like" && method === "POST") { await run(db, "INSERT OR IGNORE INTO likes (post_id, member_id, created_at) VALUES (?, ?, ?)", post.id, me, Date.now()); return { ok: true }; }
    if (sub === "like" && method === "DELETE") { await run(db, "DELETE FROM likes WHERE post_id = ? AND member_id = ?", post.id, me); return { ok: true }; }
    if (sub === "replies" && !subId && method === "POST") {
      const b = text(body.body, MAX_COMMENT, "A reply"), at = Date.now();
      const r = await run(db, "INSERT INTO comments (post_id, author, body, created_at) VALUES (?, ?, ?, ?)", post.id, me, b, at);
      return { id: r.meta.last_row_id, body: b, at, author: card(profile), mine: true };
    }
    if (sub === "replies" && subId && method === "DELETE") {
      // your own reply, or any reply on your own post
      const c = await first(db, "SELECT author FROM comments WHERE id = ? AND post_id = ?", Number(subId) || 0, post.id);
      if (!c) throw new HttpError(404, "That reply isn't here.");
      if (c.author !== me && post.author !== me) throw new HttpError(403, "You can't delete that reply.");
      await run(db, "DELETE FROM comments WHERE id = ?", Number(subId));
      return { ok: true };
    }
  }

  if (top === "people" && method === "GET") {
    const q = (url.searchParams.get("q") || "").trim().toLowerCase().replace(/[%_\\]/g, "\\$&");
    if (q.length < 2) return { people: [] };
    const rows = await all(db, "SELECT id, handle, name FROM members WHERE (handle LIKE ?1 ESCAPE '\\' OR lower(name) LIKE ?1 ESCAPE '\\') AND id != ?2 ORDER BY handle LIMIT 20", `%${q}%`, me);
    return { people: await Promise.all(rows.map(async (r) => ({ ...card(r), relation: await relation(db, me, r.id) }))) };
  }

  if (top === "members" && arg && method === "GET") {
    const m = await first(db, "SELECT * FROM members WHERE handle = ?", arg.toLowerCase());
    if (!m) throw new HttpError(404, "Nobody here by that name.");
    const rel = await relation(db, me, m.id);
    const open = rel === "self" || rel === "friends";
    const rows = open ? await all(db, `${POSTS} WHERE p.author = ? ORDER BY p.id DESC LIMIT ${PAGE}`, m.id) : [];
    return { ...card(m), bio: m.bio, relation: rel, posts: await dress(db, me, rows) };
  }

  if (top === "friends" && !arg && method === "GET") {
    const rows = await all(db, "SELECT f.state, f.requested_by, m.id, m.handle, m.name FROM friendships f JOIN members m ON m.id = CASE WHEN f.a = ?1 THEN f.b ELSE f.a END WHERE f.a = ?1 OR f.b = ?1 ORDER BY m.name", me);
    return {
      friends: rows.filter((r) => r.state === "friends").map(card),
      incoming: rows.filter((r) => r.state === "pending" && r.requested_by !== me).map(card),
      requested: rows.filter((r) => r.state === "pending" && r.requested_by === me).map(card),
    };
  }
  if (top === "friends" && arg) {
    const other = await first(db, "SELECT id FROM members WHERE handle = ?", arg.toLowerCase());
    if (!other) throw new HttpError(404, "Nobody here by that name.");
    if (other.id === me) throw new HttpError(400, "That's you.");
    const [a, b] = pair(me, other.id);
    if (method === "POST") { // ask, or say yes if they already asked
      const rel = await relation(db, me, other.id);
      if (rel === "none") await run(db, "INSERT INTO friendships (a, b, state, requested_by, created_at) VALUES (?, ?, 'pending', ?, ?)", a, b, me, Date.now());
      if (rel === "incoming") await run(db, "UPDATE friendships SET state = 'friends' WHERE a = ? AND b = ?", a, b);
      return { relation: await relation(db, me, other.id) };
    }
    if (method === "DELETE") { // unfriend, take back a request, or say no
      await run(db, "DELETE FROM friendships WHERE a = ? AND b = ?", a, b);
      return { relation: "none" };
    }
  }

  throw new HttpError(404, "Nothing here.");
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (!url.pathname.startsWith("/api/")) return env.ASSETS.fetch(req);
    try {
      return json(await route(req, env, url));
    } catch (e) {
      if (e instanceof HttpError) return json({ error: e.message }, e.status);
      console.error(e);
      return json({ error: "Something broke on our side." }, 500);
    }
  },
};
