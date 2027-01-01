// Cove: the whole server. Pages come from site/, everything under /api/ is here.
// RULES.md binds this file: only friends see posts, no counts of people, newest first.

const HANDLE = /^[a-z0-9_]{3,20}$/;
const MAX_POST = 2000, MAX_COMMENT = 1000, MAX_NAME = 60, MAX_BIO = 300, MAX_ALT = 200, MAX_TOWN = 60, MAX_NOTE = 500, PAGE = 30;
const REASONS = ["cruelty", "minors", "private", "spam", "pretending", "other"];
const HOUR = 60 * 60 * 1000, DAY = 24 * HOUR, WEEK = 7 * DAY;
// How much one person can do before Cove asks them to slow down.
const LIMITS = { posts: [30, HOUR], replies: [120, HOUR], messages: [300, HOUR], photos: [60, HOUR], asks: [30, DAY], reports: [30, DAY], groups: [10, DAY], invites: [60, DAY], events: [10, DAY], links: [10, DAY] };
const MAX_PHOTO = 1_500_000, MAX_KEPT = 200_000_000, MAX_PHOTOS = 4, MAX_ANSWER = 60, MAX_GROUP = 50, MAX_GROUP_NAME = 40, MAX_TITLE = 80, MAX_PLACE = 120;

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
  const res = await (env.AUTH_FETCH ?? fetch)(`${env.AUTH_URL}/auth/user`, { headers: { authorization: `Bearer ${token}` } }).catch(() => null);
  if (res?.status === 401 || res?.status === 403) throw new HttpError(401, "Sign in again.");
  if (!res?.ok) throw new HttpError(503, "Sign-in isn't answering. Try again in a minute."); // an outage shouldn't sign anyone out
  const user = await res.json();
  if (!user?.id) throw new HttpError(401, "Sign in again.");
  if (seen.size > 500) seen.clear();
  seen.set(token, { id: String(user.id), until: Date.now() + 60_000 });
  return String(user.id);
}

const sha = async (t) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(String(t))))].map((x) => x.toString(16).padStart(2, "0")).join("");
const validDay = (d) => { const m = /^(\d{2})-(\d{2})$/.exec(d); return !!m && +m[1] >= 1 && +m[1] <= 12 && +m[2] >= 1 && +m[2] <= [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][+m[1] - 1]; };
const pair = (x, y) => (x < y ? [x, y] : [y, x]);
const text = (v, max, what) => {
  const s = typeof v === "string" ? v.trim() : "";
  if (!s) throw new HttpError(400, `${what} can't be empty.`);
  if (s.length > max) throw new HttpError(400, `${what} is too long. Keep it under ${max} characters.`);
  return s;
};
const card = (m) => ({ handle: m.handle, name: m.name, ...(m.face && { face: m.face }) });

// self, friends, requested (I asked), incoming (they asked), none.
// A request that was turned down stays as a row ('no'), so the same person can't ask twice (RULES.md, people 2).
// The asker is never told: to them it still reads "requested", or "none" once they take it back ('no-quiet').
const reads = (row, me) => {
  if (!row || row.state === "no-quiet") return "none";
  if (row.state === "friends") return "friends";
  if (row.state === "no") return row.requested_by === me ? "requested" : "none";
  return row.requested_by === me ? "requested" : "incoming";
};
async function relation(db, me, other) {
  if (me === other) return "self";
  const [a, b] = pair(me, other);
  return reads(await first(db, "SELECT state, requested_by FROM friendships WHERE a = ? AND b = ?", a, b), me);
}
async function slowDown(db, what, table, col, me) {
  const [max, span] = LIMITS[what];
  const { n } = await first(db, `SELECT COUNT(*) AS n FROM ${table} WHERE ${col} = ? AND created_at > ?`, me, Date.now() - span);
  if (n >= max) throw new HttpError(429, `That's a lot of ${what === "asks" ? "friend requests" : what === "groups" ? "new groups" : what === "events" ? "new events" : what === "links" ? "invite links" : what} for one ${span === HOUR ? "hour" : "day"}. Come back to it later.`);
}

// The one place a post is checked for who may see it. Missing and hidden look the same.
async function visiblePost(db, me, id) {
  const post = await first(db, "SELECT id, author, group_id, close FROM posts WHERE id = ?", Number(id) || 0);
  if (!post) throw new HttpError(404, "That post isn't here.");
  if (post.group_id) { // a group's post is for the people in the group, minus anyone blocked either way
    const inside = await first(db, "SELECT 1 AS y FROM group_members WHERE group_id = ? AND member_id = ? AND state = 'in'", post.group_id, me);
    const blocked = await first(db, "SELECT 1 AS y FROM blocks WHERE (blocker = ?1 AND blocked = ?2) OR (blocker = ?2 AND blocked = ?1)", me, post.author);
    if (!inside || blocked) throw new HttpError(404, "That post isn't here.");
    return post;
  }
  const rel = await relation(db, me, post.author);
  if (rel !== "self" && rel !== "friends") throw new HttpError(404, "That post isn't here.");
  if (post.close && rel !== "self" && !(await first(db, "SELECT 1 AS y FROM close_friends WHERE owner = ? AND friend = ?", post.author, me))) throw new HttpError(404, "That post isn't here.");
  return post;
}

// Posts with the names of who liked them and their replies. Names, never numbers.
async function dress(db, me, rows, hidden = new Set()) {
  if (!rows.length) return [];
  if (rows.length > 90) return [...(await dress(db, me, rows.slice(0, 90), hidden)), ...(await dress(db, me, rows.slice(90), hidden))]; // D1 takes 100 values a query
  const ids = rows.map((r) => r.id), marks = ids.map(() => "?").join(",");
  const likes = (await all(db, `SELECT l.post_id, l.member_id, m.handle, m.name, m.face FROM likes l JOIN members m ON m.id = l.member_id WHERE l.post_id IN (${marks}) ORDER BY l.created_at`, ...ids)).filter((l) => !hidden.has(l.member_id));
  const replies = (await all(db, `SELECT c.id, c.post_id, c.author, c.body, c.created_at, c.edited_at, m.handle, m.name, m.face FROM comments c JOIN members m ON m.id = c.author WHERE c.post_id IN (${marks}) ORDER BY c.id`, ...ids)).filter((c) => !hidden.has(c.author));
  const photos = await all(db, `SELECT id, post_id, words FROM photos WHERE post_id IN (${marks}) ORDER BY position`, ...ids);
  const options = await all(db, `SELECT id, post_id, label FROM poll_options WHERE post_id IN (${marks}) ORDER BY position`, ...ids);
  const picks = options.length ? (await all(db, `SELECT k.post_id, k.option_id, k.member_id, m.handle, m.name, m.face FROM poll_picks k JOIN members m ON m.id = k.member_id WHERE k.post_id IN (${marks}) ORDER BY k.created_at, k.rowid`, ...ids)).filter((k) => !hidden.has(k.member_id)) : [];
  const kept = new Set((await all(db, `SELECT post_id FROM saves WHERE member_id = ? AND post_id IN (${marks})`, me, ...ids)).map((x) => x.post_id));
  return rows.map((r) => ({
    id: r.id, body: r.body, at: r.created_at, ...(r.group_id && { group: { id: r.group_id, name: r.group_name } }), ...(r.close && { close: true }), ...(r.pinned && { pinned: true }), photos: photos.filter((x) => x.post_id === r.id).map((x) => x.id), ...(photos.some((x) => x.post_id === r.id && x.words) && { photoWords: Object.fromEntries(photos.filter((x) => x.post_id === r.id && x.words).map((x) => [x.id, x.words])) }), ...(r.edited_at && { edited: true }), author: card(r), mine: r.author === me,
    liked: likes.some((l) => l.post_id === r.id && l.member_id === me), saved: kept.has(r.id),
    ...(options.some((o) => o.post_id === r.id) && { poll: options.filter((o) => o.post_id === r.id).map((o) => ({ id: o.id, label: o.label, mine: picks.some((k) => k.option_id === o.id && k.member_id === me), pickedBy: picks.filter((k) => k.option_id === o.id).map(card) })) }),
    likedBy: likes.filter((l) => l.post_id === r.id).map(card),
    replies: replies.filter((c) => c.post_id === r.id).map((c) => ({ id: c.id, body: c.body, at: c.created_at, ...(c.edited_at && { edited: true }), author: card(c), mine: c.author === me })),
  }));
}

// Events. Who may see one: the host, the friends they invited (while still friends), or everyone in its group.
const EVENTS = "SELECT e.*, m.handle, m.name, m.face, g.name AS group_name FROM events e JOIN members m ON m.id = e.host LEFT JOIN groups g ON g.id = e.group_id";
const MY_EVENTS = `(e.host = ?1 OR (e.group_id IS NULL AND e.id IN (SELECT event_id FROM event_guests WHERE member_id = ?1) AND e.host IN (${"SELECT CASE WHEN a = ?1 THEN b ELSE a END FROM friendships WHERE state = 'friends' AND (a = ?1 OR b = ?1)"}))
  OR e.group_id IN (SELECT group_id FROM group_members WHERE member_id = ?1 AND state = 'in'))
  AND e.host NOT IN (SELECT blocked FROM blocks WHERE blocker = ?1 UNION SELECT blocker FROM blocks WHERE blocked = ?1)`;
async function visibleEvent(db, me, id) {
  const e = await first(db, `${EVENTS} WHERE e.id = ?2 AND ${MY_EVENTS}`, me, Number(id) || 0);
  if (!e) throw new HttpError(404, "That event isn't here.");
  return e;
}
// An event with the names of who answered. Names, never numbers.
async function dressEvents(db, me, rows, hidden, full = false) {
  if (!rows.length) return [];
  const ids = rows.map((r) => r.id), marks = ids.map(() => "?").join(",");
  const guests = (await all(db, `SELECT x.event_id, x.member_id, x.answer, m.handle, m.name, m.face FROM event_guests x JOIN members m ON m.id = x.member_id WHERE x.event_id IN (${marks}) ORDER BY m.name`, ...ids)).filter((x) => !hidden.has(x.member_id));
  return rows.map((e) => {
    const mine = guests.filter((x) => x.event_id === e.id), said = (a) => mine.filter((x) => x.answer === a).map(card);
    return { id: e.id, title: e.title, place: e.place, note: e.note, at: e.starts_at, host: card(e), mine: e.host === me, ...(e.group_id && { group: { id: e.group_id, name: e.group_name } }),
      answer: e.host === me ? "yes" : mine.find((x) => x.member_id === me)?.answer ?? null, going: said("yes"), maybe: said("maybe"),
      ...(full && { cant: said("no"), waiting: mine.filter((x) => !x.answer).map(card) }) };
  });
}

// Before an account goes, each group it owns passes to whoever has been in longest, or closes if nobody is left.
async function handOver(env, who) {
  for (const g of await all(env.DB, "SELECT id FROM groups WHERE owner = ?", who)) {
    const next = await first(env.DB, "SELECT member_id FROM group_members WHERE group_id = ? AND state = 'in' AND member_id != ? ORDER BY created_at LIMIT 1", g.id, who);
    if (next) await run(env.DB, "UPDATE groups SET owner = ? WHERE id = ?", next.member_id, g.id);
    else await closeGroup(env, g.id);
  }
}
async function closeGroup(env, id) {
  await dropPhotos(env, "post_id IN (SELECT id FROM posts WHERE group_id = ?)", id);
  await run(env.DB, "DELETE FROM groups WHERE id = ?", id); // its posts and member rows go with it
}

// The one way a photo goes. A trigger in schema.sql takes the picture with the row, so deleting really deletes.
const dropPhotos = (env, where, ...args) => run(env.DB, `DELETE FROM photos WHERE ${where}`, ...args);

const POSTS = "SELECT p.id, p.author, p.body, p.created_at, p.edited_at, p.group_id, p.close, p.pinned, g.name AS group_name, m.handle, m.name, m.face FROM posts p JOIN members m ON m.id = p.author LEFT JOIN groups g ON g.id = p.group_id";
const CLOSE_OK = "(p.close = 0 OR p.author IN (SELECT owner FROM close_friends WHERE friend = ?1))"; // a close-friends post, only if its author picked you
const MY_GROUPS = "SELECT group_id FROM group_members WHERE member_id = ?1 AND state = 'in'";
const NOT_BLOCKED = "p.author NOT IN (SELECT blocked FROM blocks WHERE blocker = ?1 UNION SELECT blocker FROM blocks WHERE blocked = ?1)";
const FRIENDS_OF = "SELECT CASE WHEN a = ?1 THEN b ELSE a END FROM friendships WHERE state = 'friends' AND (a = ?1 OR b = ?1)";

async function route(req, env, url) {
  const db = env.DB, method = req.method;
  const me = await whoami(req, env);
  const [top, arg, sub, subId] = url.pathname.slice(5).split("/").filter(Boolean).map(decodeURIComponent);
  const body = (method === "POST" || method === "PUT") && top !== "photos" ? await req.json().catch(() => ({})) : {};
  const profile = await first(db, "SELECT * FROM members WHERE id = ?", me);

  const staff = (env.STAFF || "").split(",").map((x) => x.trim()).filter(Boolean).includes(me);
  if (top === "me" && !arg && method === "GET") return profile ? { ...card(profile), bio: profile.bio, ...(profile.town && { town: profile.town }), ...(profile.birthday && { birthday: profile.birthday }), ...(staff && { staff: true }) } : { new: true };
  if (top === "me" && !arg && method === "PUT") {
    const handle = String(body.handle ?? profile?.handle ?? "").trim().toLowerCase();
    if (!HANDLE.test(handle)) throw new HttpError(400, "A handle is 3 to 20 letters, numbers or underscores.");
    const name = text(body.name ?? profile?.name, MAX_NAME, "Your name");
    const bio = typeof body.bio === "string" ? body.bio.trim() : profile?.bio ?? "";
    if (bio.length > MAX_BIO) throw new HttpError(400, `Keep your bio under ${MAX_BIO} characters.`);
    const town = typeof body.town === "string" ? body.town.trim().replace(/\s+/g, " ") : profile?.town ?? "";
    if (town.length > MAX_TOWN) throw new HttpError(400, `Keep your town under ${MAX_TOWN} characters.`);
    const taken = await first(db, "SELECT id FROM members WHERE handle = ?", handle);
    if (taken && taken.id !== me) throw new HttpError(409, "Someone has that handle.");
    // a new picture has to be one you uploaded and haven't used; null takes the picture away
    let face = profile?.face ?? null;
    if (body.face !== undefined && body.face !== face) {
      if (body.face !== null && !(await first(db, "SELECT id FROM photos WHERE id = ? AND owner = ? AND post_id IS NULL AND message_id IS NULL AND kind = 'post'", String(body.face), me)))
        throw new HttpError(400, "That picture didn't upload. Try again.");
      if (face) await dropPhotos(env, "id = ? AND owner = ?", face, me);
      face = body.face;
      if (face) await run(db, "UPDATE photos SET kind = 'face' WHERE id = ?", face);
    }
    await run(db, "INSERT INTO members (id, handle, name, bio, town, face, created_at) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET handle = excluded.handle, name = excluded.name, bio = excluded.bio, town = excluded.town, face = excluded.face", me, handle, name, bio, town, face, Date.now());
    return { handle, name, bio, ...(town && { town }), ...(face && { face }) };
  }
  if (!profile) throw new HttpError(409, "Pick a handle first.");
  const writes = method === "POST" || (method === "PUT" && sub !== "quiet" && sub !== "pin"); // an edit is writing too
  if (profile.paused_until > Date.now() && writes && (top === "posts" || top === "friends" || top === "messages" || top === "groups" || top === "invites" || (top === "events" && !sub)))
    throw new HttpError(403, `Your account is paused until ${new Date(profile.paused_until).toDateString()}. You can still read.`);
  // everyone I blocked or who blocked me: to each other, we are not here
  const hidden = new Set((await all(db, "SELECT CASE WHEN blocker = ?1 THEN blocked ELSE blocker END AS id FROM blocks WHERE blocker = ?1 OR blocked = ?1", me)).map((r) => r.id));

  // Everything you wrote, in one file you can keep.
  if (top === "me" && arg === "birthday" && method === "PUT") { // share the day, or stop sharing it. Friends only, and never the year.
    if (!profile) throw new HttpError(400, "Set up your profile first.");
    const day = body.day == null || body.day === "" ? null : String(body.day);
    if (day !== null && !validDay(day)) throw new HttpError(400, "Pick a real month and day.");
    await run(db, "UPDATE members SET birthday = ? WHERE id = ?", day, me);
    return { birthday: day };
  }
  if (top === "birthdays" && !arg && method === "GET") { // friends' birthdays in the next two weeks, by the reader's own calendar
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(url.searchParams.get("today") || "");
    const start = m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) : NaN;
    if (!Number.isFinite(start) || Math.abs(start - Date.now()) > 2 * DAY) throw new HttpError(400, "Say what day it is where you are.");
    const days = Array.from({ length: 14 }, (_, i) => new Date(start + i * DAY)), key = (d) => d.toISOString().slice(5, 10);
    const order = days.map(key);
    const leapless = days.find((d) => key(d) === "02-28" && new Date(Date.UTC(d.getUTCFullYear(), 1, 29)).getUTCMonth() !== 1); // no Feb 29 this year: those birthdays land on the 28th
    const rows = await all(db, `SELECT id, handle, name, face, birthday FROM members WHERE id IN (${FRIENDS_OF}) AND birthday IN (${[...order, "02-29"].map(() => "?").join(",")})`, me, ...order, leapless || order.includes("02-29") ? "02-29" : "");
    const at = (r) => order.indexOf(r.birthday === "02-29" && !order.includes("02-29") ? "02-28" : r.birthday);
    return { people: rows.filter((r) => !hidden.has(r.id)).sort((x, y) => at(x) - at(y) || x.name.localeCompare(y.name)).map((r) => ({ ...card(r), date: days[at(r)].toISOString().slice(0, 10), today: at(r) === 0 })) };
  }
  // On this day: your own posts from this date in earlier years. Only ever your own, only ever shown to you.
  if (top === "memories" && !arg && method === "GET") {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(url.searchParams.get("today") || "");
    const start = m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) : NaN;
    if (!Number.isFinite(start) || Math.abs(start - Date.now()) > 2 * DAY) throw new HttpError(400, "Say what day it is where you are.");
    const rows = await all(db, `${POSTS} WHERE p.author = ?1 AND (p.group_id IS NULL OR p.group_id IN (${MY_GROUPS})) AND p.created_at < ?2 AND strftime('%m-%d', p.created_at / 1000, 'unixepoch') = ?3 ORDER BY p.id DESC LIMIT 20`, me, start - 300 * DAY, `${m[2]}-${m[3]}`);
    return { posts: await dress(db, me, rows, hidden) };
  }
  if (top === "me" && arg === "export" && method === "GET") {
    const mine = await all(db, "SELECT p.id, p.body, p.created_at, p.close, p.pinned, g.name AS group_name FROM posts p LEFT JOIN groups g ON g.id = p.group_id WHERE p.author = ? ORDER BY p.id", me);
    const shots = await all(db, "SELECT id, post_id, words FROM photos WHERE owner = ? AND post_id IS NOT NULL ORDER BY position", me);
    const asked = await all(db, "SELECT o.post_id, o.label FROM poll_options o JOIN posts p ON p.id = o.post_id WHERE p.author = ? ORDER BY o.position", me);
    return {
      you: { handle: profile.handle, name: profile.name, bio: profile.bio, ...(profile.town && { town: profile.town }), joined: profile.created_at },
      posts: mine.map((r) => ({ at: r.created_at, body: r.body, ...(r.group_name && { group: r.group_name }), ...(r.close && { close: true }), ...(r.pinned && { pinned: true }),
        ...(shots.some((x) => x.post_id === r.id) && { photos: shots.filter((x) => x.post_id === r.id).map((x) => x.id) }),
        ...(shots.some((x) => x.post_id === r.id && x.words) && { photoWords: shots.filter((x) => x.post_id === r.id).map((x) => x.words) }),
        ...(asked.some((o) => o.post_id === r.id) && { poll: asked.filter((o) => o.post_id === r.id).map((o) => o.label) }) })),
      // your own picks and lists. Other people's words stay theirs: a saved post is listed by when you saved it, not what it says.
      pollAnswers: (await all(db, "SELECT o.label, k.created_at FROM poll_picks k JOIN poll_options o ON o.id = k.option_id WHERE k.member_id = ? ORDER BY k.created_at", me)).map((r) => ({ at: r.created_at, answer: r.label })),
      saved: (await all(db, "SELECT created_at FROM saves WHERE member_id = ? ORDER BY created_at", me)).map((r) => ({ at: r.created_at })),
      groups: (await all(db, "SELECT g.name, g.owner, gm.quiet FROM group_members gm JOIN groups g ON g.id = gm.group_id WHERE gm.member_id = ? AND gm.state = 'in' ORDER BY g.id", me)).map((r) => ({ name: r.name, ...(r.owner === me && { yours: true }), ...(r.quiet && { hiddenFromHome: true }) })),
      closeFriends: (await all(db, "SELECT m.handle FROM close_friends c JOIN members m ON m.id = c.friend WHERE c.owner = ? ORDER BY m.handle", me)).map((r) => r.handle),
      muted: (await all(db, "SELECT m.handle FROM mutes x JOIN members m ON m.id = x.muted WHERE x.owner = ? ORDER BY m.handle", me)).map((r) => r.handle),
      eventAnswers: (await all(db, "SELECT e.title, eg.answer FROM event_guests eg JOIN events e ON e.id = eg.event_id WHERE eg.member_id = ? AND eg.answer IS NOT NULL ORDER BY e.id", me)).map((r) => ({ event: r.title, answer: r.answer })),
      replies: (await all(db, "SELECT body, created_at FROM comments WHERE author = ? ORDER BY id", me)).map((r) => ({ at: r.created_at, body: r.body })),
      messages: (await all(db, "SELECT x.body, x.created_at, m.handle, (SELECT id FROM photos WHERE message_id = x.id) AS photo FROM messages x JOIN members m ON m.id = x.to_id WHERE x.from_id = ? ORDER BY x.id", me)).map((r) => ({ at: r.created_at, to: r.handle, body: r.body, ...(r.photo && { photo: r.photo }) })),
      birthday: profile.birthday ?? null,
      events: (await all(db, "SELECT title, place, note, starts_at FROM events WHERE host = ? ORDER BY id", me)).map((r) => ({ at: r.starts_at, title: r.title, place: r.place, note: r.note })),
      friends: (await all(db, `SELECT handle, name, face FROM members WHERE id IN (${FRIENDS_OF}) ORDER BY name`, me)).map(card),
    };
  }
  // Leaving. The rows go, all of them (RULES.md, builders 7). Tables that point at members clear themselves.
  if (top === "me" && !arg && method === "DELETE") {
    await dropPhotos(env, "owner = ?1 OR message_id IN (SELECT id FROM messages WHERE to_id = ?1)", me);
    await handOver(env, me);
    await run(db, "DELETE FROM members WHERE id = ?", me);
    return { ok: true };
  }

  if (top === "feed" && method === "GET") {
    const before = Number(url.searchParams.get("before")) || Number.MAX_SAFE_INTEGER;
    // ?only=close narrows it to the people you picked as close friends. Still newest first, still nothing ranked.
    const only = url.searchParams.get("only") === "close" ? "AND p.group_id IS NULL AND p.author IN (SELECT friend FROM close_friends WHERE owner = ?1)" : "";
    const rows = await all(db, `${POSTS} WHERE ((p.group_id IS NULL AND (p.author = ?1 OR (p.author IN (${FRIENDS_OF}) AND ${CLOSE_OK}))) OR (p.group_id IN (${MY_GROUPS}) AND ${NOT_BLOCKED})) AND p.author NOT IN (SELECT muted FROM mutes WHERE owner = ?1) AND (p.group_id IS NULL OR p.author = ?1 OR p.group_id NOT IN (SELECT group_id FROM group_members WHERE member_id = ?1 AND quiet = 1)) ${only} AND p.id < ?2 ORDER BY p.id DESC LIMIT ${PAGE}`, me, before);
    return { posts: await dress(db, me, rows, hidden), more: rows.length === PAGE };
  }

  // What you saved, last saved first. Only posts you can still see.
  if (top === "saved" && !arg && method === "GET") {
    const rows = await all(db, `${POSTS} JOIN saves s ON s.post_id = p.id AND s.member_id = ?1 WHERE ((p.group_id IS NULL AND (p.author = ?1 OR (p.author IN (${FRIENDS_OF}) AND ${CLOSE_OK}))) OR (p.group_id IN (${MY_GROUPS}) AND ${NOT_BLOCKED})) ORDER BY s.created_at DESC, p.id DESC LIMIT 200`, me);
    return { posts: await dress(db, me, rows, hidden) };
  }

  if (top === "posts" && !arg && method === "POST") {
    await slowDown(db, "posts", "posts", "author", me);
    const picked = Array.isArray(body.photos) ? [...new Set(body.photos.map(String))] : [];
    if (picked.length > MAX_PHOTOS) throw new HttpError(400, `Up to ${MAX_PHOTOS} photos a post.`);
    // optional words for each photo, for a friend who can't see it: { photoId: "what's in it" }
    const said = {};
    for (const [id, t] of Object.entries(body.photoWords && typeof body.photoWords === "object" ? body.photoWords : {})) {
      const words = String(t ?? "").trim().replace(/\s+/g, " ");
      if (words.length > MAX_ALT) throw new HttpError(400, `Keep a photo's description under ${MAX_ALT} letters.`);
      if (words && picked.includes(id)) said[id] = words;
    }
    if (picked.length) {
      const mine = await all(db, `SELECT id FROM photos WHERE owner = ? AND post_id IS NULL AND message_id IS NULL AND kind = 'post' AND id IN (${picked.map(() => "?").join(",")})`, me, ...picked);
      if (mine.length !== picked.length) throw new HttpError(400, "A photo didn't upload. Try again.");
    }
    const words = picked.length && !String(body.body ?? "").trim() ? "" : text(body.body, MAX_POST, "A post"); // photos can stand alone
    const answers = body.poll == null ? [] : (Array.isArray(body.poll) ? body.poll : []).map((a) => text(a, MAX_ANSWER, "An answer"));
    if (body.poll != null && (answers.length < 2 || answers.length > 4 || new Set(answers.map((a) => a.toLowerCase())).size !== answers.length)) throw new HttpError(400, "A poll needs two to four different answers.");
    if (answers.length && !words) throw new HttpError(400, "A poll needs a question.");
    const group = body.group == null ? null : Number(body.group) || 0;
    if (group !== null && !(await first(db, "SELECT 1 AS y FROM group_members WHERE group_id = ? AND member_id = ? AND state = 'in'", group, me))) throw new HttpError(404, "That group isn't here.");
    const close = group === null && body.close === true ? 1 : 0;
    if (close && !(await first(db, `SELECT 1 AS y FROM close_friends WHERE owner = ?1 AND friend IN (${FRIENDS_OF})`, me))) throw new HttpError(400, "Pick your close friends first, on the Friends page.");
    const r = await run(db, "INSERT INTO posts (author, body, created_at, group_id, close) VALUES (?, ?, ?, ?, ?)", me, words, Date.now(), group, close);
    if (picked.length) await db.batch(picked.map((id, i) => db.prepare("UPDATE photos SET post_id = ?, position = ?, words = ? WHERE id = ?").bind(r.meta.last_row_id, i, said[id] ?? "", id)));
    if (answers.length) await db.batch(answers.map((a, i) => db.prepare("INSERT INTO poll_options (post_id, position, label) VALUES (?, ?, ?)").bind(r.meta.last_row_id, i, a)));
    const rows = await all(db, `${POSTS} WHERE p.id = ?`, r.meta.last_row_id);
    return (await dress(db, me, rows, hidden))[0];
  }
  if (top === "posts" && arg) {
    const post = await visiblePost(db, me, arg);
    if (!sub && method === "GET") return (await dress(db, me, await all(db, `${POSTS} WHERE p.id = ?`, post.id), hidden))[0]; // one post on its own page, for whoever could already see it
    if (!sub && method === "DELETE") {
      if (post.author !== me) throw new HttpError(403, "Only the person who wrote it can delete it.");
      await dropPhotos(env, "post_id = ?", post.id);
      await db.batch([
        db.prepare("DELETE FROM likes WHERE post_id = ?").bind(post.id),
        db.prepare("DELETE FROM comments WHERE post_id = ?").bind(post.id),
        db.prepare("DELETE FROM posts WHERE id = ?").bind(post.id),
      ]);
      return { ok: true };
    }
    if (!sub && method === "PUT") {
      if (post.author !== me) throw new HttpError(403, "Only the person who wrote it can change it.");
      const hasPhotos = await first(db, "SELECT 1 AS y FROM photos WHERE post_id = ?", post.id);
      const fixed = hasPhotos && !String(body.body ?? "").trim() ? "" : text(body.body, MAX_POST, "A post");
      await run(db, "UPDATE posts SET body = ?, edited_at = ? WHERE id = ?", fixed, Date.now(), post.id);
      return (await dress(db, me, await all(db, `${POSTS} WHERE p.id = ?`, post.id), hidden))[0];
    }
    if (sub === "like" && method === "POST") { await run(db, "INSERT OR IGNORE INTO likes (post_id, member_id, created_at) VALUES (?, ?, ?)", post.id, me, Date.now()); return { ok: true }; }
    // One post of your own at the top of your own page. Pinning another lets the last one go.
    if (sub === "pin" && (method === "PUT" || method === "DELETE")) {
      if (post.author !== me || post.group_id) throw new HttpError(404, "Only your own posts, outside groups, can be pinned.");
      await run(db, "UPDATE posts SET pinned = 0 WHERE author = ? AND pinned = 1", me);
      if (method === "PUT") await run(db, "UPDATE posts SET pinned = 1 WHERE id = ?", post.id);
      return { ok: true };
    }
    // A poll: one pick each, changed or taken back any time. Whoever can see the post can answer it.
    if (sub === "pick" && method === "PUT") {
      const o = await first(db, "SELECT id FROM poll_options WHERE id = ? AND post_id = ?", Number(body.option) || 0, post.id);
      if (!o) throw new HttpError(404, "That answer isn't on this post.");
      await run(db, "INSERT INTO poll_picks (post_id, member_id, option_id, created_at) VALUES (?, ?, ?, ?) ON CONFLICT(post_id, member_id) DO UPDATE SET option_id = excluded.option_id, created_at = excluded.created_at", post.id, me, o.id, Date.now());
      return { ok: true };
    }
    if (sub === "pick" && method === "DELETE") { await run(db, "DELETE FROM poll_picks WHERE post_id = ? AND member_id = ?", post.id, me); return { ok: true }; }
    // Saving is private: the author isn't told and nobody else can see it.
    if (sub === "save" && method === "POST") { await run(db, "INSERT OR IGNORE INTO saves (member_id, post_id, created_at) VALUES (?, ?, ?)", me, post.id, Date.now()); return { ok: true }; }
    if (sub === "save" && method === "DELETE") { await run(db, "DELETE FROM saves WHERE member_id = ? AND post_id = ?", me, post.id); return { ok: true }; }
    if (sub === "like" && method === "DELETE") { await run(db, "DELETE FROM likes WHERE post_id = ? AND member_id = ?", post.id, me); return { ok: true }; }
    if (sub === "replies" && !subId && method === "POST") {
      await slowDown(db, "replies", "comments", "author", me);
      const b = text(body.body, MAX_COMMENT, "A reply"), at = Date.now();
      const r = await run(db, "INSERT INTO comments (post_id, author, body, created_at) VALUES (?, ?, ?, ?)", post.id, me, b, at);
      return { id: r.meta.last_row_id, body: b, at, author: card(profile), mine: true };
    }
    if (sub === "replies" && subId && method === "PUT") { // only your own words, and it says it was edited
      const b = text(body.body, MAX_COMMENT, "A reply");
      const r = await run(db, "UPDATE comments SET body = ?, edited_at = ? WHERE id = ? AND post_id = ? AND author = ?", b, Date.now(), Number(subId) || 0, post.id, me);
      if (!r.meta.changes) throw new HttpError(404, "That reply isn't yours to edit.");
      return { id: Number(subId), body: b, edited: true };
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
    const q = (url.searchParams.get("q") || "").trim().toLowerCase().slice(0, 100);
    if (q.length < 2) return { people: [], posts: [] };
    // posts too, but only the ones already yours to see: your own, friends', your groups'
    const found = await all(db, `${POSTS} WHERE ((p.group_id IS NULL AND (p.author = ?1 OR (p.author IN (${FRIENDS_OF}) AND ${CLOSE_OK}))) OR (p.group_id IN (${MY_GROUPS}) AND ${NOT_BLOCKED})) AND instr(lower(p.body), ?2) > 0 ORDER BY p.id DESC LIMIT 20`, me, q); // instr, not LIKE: D1 caps a LIKE pattern at 50 bytes
    const rows = await all(db, "SELECT id, handle, name, face FROM members WHERE (instr(handle, ?1) > 0 OR instr(lower(name), ?1) > 0) AND id != ?2 ORDER BY handle LIMIT 20", q, me);
    return { people: await Promise.all(rows.filter((r) => !hidden.has(r.id)).map(async (r) => ({ ...card(r), relation: await relation(db, me, r.id) }))), posts: await dress(db, me, found, hidden) };
  }

  // Every photo someone has posted, newest first. Same doors as their posts: friends only, close ones for close friends.
  if (top === "members" && arg && sub === "photos" && method === "GET") {
    const m = await first(db, "SELECT id, handle, name, face FROM members WHERE handle = ?", arg.toLowerCase());
    if (!m || hidden.has(m.id)) throw new HttpError(404, "Nobody here by that name.");
    const rel = await relation(db, me, m.id);
    const rows = rel === "self" || rel === "friends" ? await all(db, `SELECT ph.id FROM photos ph JOIN posts p ON p.id = ph.post_id WHERE p.author = ?2 AND p.group_id IS NULL AND (p.author = ?1 OR ${CLOSE_OK}) ORDER BY p.id DESC, ph.position LIMIT 120`, me, m.id) : [];
    return { ...card(m), relation: rel, photos: rows.map((r) => r.id) };
  }
  if (top === "members" && arg && !sub && method === "GET") {
    const m = await first(db, "SELECT * FROM members WHERE handle = ?", arg.toLowerCase());
    if (!m || hidden.has(m.id)) throw new HttpError(404, "Nobody here by that name.");
    const rel = await relation(db, me, m.id);
    const open = rel === "self" || rel === "friends";
    const rows = open ? await all(db, `${POSTS} WHERE p.author = ?2 AND p.group_id IS NULL AND (p.author = ?1 OR ${CLOSE_OK}) ORDER BY p.pinned DESC, p.id DESC LIMIT ${PAGE}`, me, m.id) : [];
    const muted = rel === "friends" && !!(await first(db, "SELECT 1 AS y FROM mutes WHERE owner = ? AND muted = ?", me, m.id));
    const since = rel === "friends" && (await first(db, "SELECT since FROM friendships WHERE a = ? AND b = ? AND state = 'friends'", ...pair(me, m.id)))?.since; // only the two of you are shown this
    return { ...card(m), bio: m.bio, ...(since && { since }), ...(open && m.town && { town: m.town }), ...(open && m.birthday && { birthday: m.birthday }), ...(muted && { muted: true }), relation: rel, posts: await dress(db, me, rows, hidden) };
  }

  // Invite links. Handing someone your link is your yes; opening it and agreeing is theirs. One use, one week.
  if (top === "invites" && !arg && method === "GET") {
    return { links: (await all(db, "SELECT id, created_at, expires_at FROM invite_links WHERE owner = ? AND expires_at > ? ORDER BY id DESC", me, Date.now())).map((r) => ({ id: r.id, at: r.created_at, until: r.expires_at })) };
  }
  if (top === "invites" && !arg && method === "POST") {
    await run(db, "DELETE FROM invite_links WHERE expires_at <= ?", Date.now());
    await slowDown(db, "links", "invite_links", "owner", me);
    const token = [...crypto.getRandomValues(new Uint8Array(16))].map((x) => x.toString(16).padStart(2, "0")).join(""), now = Date.now();
    const r = await run(db, "INSERT INTO invite_links (hash, owner, created_at, expires_at) VALUES (?, ?, ?, ?)", await sha(token), me, now, now + 7 * DAY);
    return { id: r.meta.last_row_id, token, at: now, until: now + 7 * DAY }; // the only time the link itself is shown
  }
  if (top === "invites" && arg && method === "DELETE") {
    await run(db, "DELETE FROM invite_links WHERE id = ? AND owner = ?", Number(arg) || 0, me);
    return { ok: true };
  }
  if (top === "invites" && arg && (method === "GET" || method === "POST")) {
    const shut = new HttpError(404, "This invite isn't open any more.");
    const link = await first(db, "SELECT l.id, l.owner, m.handle, m.name, m.face FROM invite_links l JOIN members m ON m.id = l.owner WHERE l.hash = ? AND l.expires_at > ?", await sha(arg), Date.now());
    if (!link || hidden.has(link.owner)) throw shut;
    if (link.owner === me) throw new HttpError(400, "That's your own link. Send it to a friend.");
    const [a, b] = pair(me, link.owner);
    const row = await first(db, "SELECT state, requested_by FROM friendships WHERE a = ? AND b = ?", a, b);
    if ((row?.state === "no" || row?.state === "no-quiet") && row.requested_by === me) throw shut; // they already said no to you; a passed-along link doesn't undo that
    if (method === "GET") return { from: card(link), already: row?.state === "friends" };
    if (!row) await run(db, "INSERT INTO friendships (a, b, state, requested_by, created_at, since) VALUES (?, ?, 'friends', ?, ?, ?)", a, b, link.owner, Date.now(), Date.now());
    else if (row.state !== "friends") await run(db, "UPDATE friendships SET state = 'friends', since = ? WHERE a = ? AND b = ?", Date.now(), a, b);
    await run(db, "DELETE FROM invite_links WHERE id = ?", link.id); // used up
    return { ok: true, friend: card(link) };
  }
  if (top === "mutes" && arg && (method === "PUT" || method === "DELETE")) { // keep a friend, skip their posts in your feed. They aren't told.
    const other = await first(db, "SELECT id FROM members WHERE handle = ?", arg.toLowerCase());
    if (!other || hidden.has(other.id) || (await relation(db, me, other.id)) !== "friends") throw new HttpError(404, "You can only mute a friend.");
    if (method === "PUT") await run(db, "INSERT OR IGNORE INTO mutes (owner, muted) VALUES (?, ?)", me, other.id);
    else await run(db, "DELETE FROM mutes WHERE owner = ? AND muted = ?", me, other.id);
    return { ok: true };
  }
  if (top === "close" && arg && (method === "PUT" || method === "DELETE")) { // pick, or unpick, a close friend. They aren't told either way.
    const other = await first(db, "SELECT id FROM members WHERE handle = ?", arg.toLowerCase());
    if (!other || hidden.has(other.id) || (await relation(db, me, other.id)) !== "friends") throw new HttpError(404, "You can only pick from your friends.");
    if (method === "PUT") await run(db, "INSERT OR IGNORE INTO close_friends (owner, friend) VALUES (?, ?)", me, other.id);
    else await run(db, "DELETE FROM close_friends WHERE owner = ? AND friend = ?", me, other.id);
    return { ok: true };
  }
  if (top === "friends" && !arg && method === "GET") {
    const rows = await all(db, "SELECT f.state, f.requested_by, m.id, m.handle, m.name, m.face, EXISTS (SELECT 1 FROM close_friends c WHERE c.owner = ?1 AND c.friend = m.id) AS close, EXISTS (SELECT 1 FROM mutes x WHERE x.owner = ?1 AND x.muted = m.id) AS muted FROM friendships f JOIN members m ON m.id = CASE WHEN f.a = ?1 THEN f.b ELSE f.a END WHERE f.a = ?1 OR f.b = ?1 ORDER BY m.name", me);
    return {
      friends: rows.filter((r) => r.state === "friends").map((r) => ({ ...card(r), ...(r.close && { close: true }), ...(r.muted && { muted: true }) })), // your own picks; nobody else is shown them
      incoming: rows.filter((r) => r.state === "pending" && r.requested_by !== me).map(card),
      requested: rows.filter((r) => (r.state === "pending" || r.state === "no") && r.requested_by === me).map(card),
    };
  }
  if (top === "friends" && arg) {
    const other = await first(db, "SELECT id FROM members WHERE handle = ?", arg.toLowerCase());
    if (!other || hidden.has(other.id)) throw new HttpError(404, "Nobody here by that name.");
    if (other.id === me) throw new HttpError(400, "That's you.");
    const [a, b] = pair(me, other.id);
    const row = await first(db, "SELECT state, requested_by FROM friendships WHERE a = ? AND b = ?", a, b);
    const set = (state, by = row.requested_by) => run(db, "UPDATE friendships SET state = ?, requested_by = ?, since = ? WHERE a = ? AND b = ?", state, by, state === "friends" ? Date.now() : null, a, b);
    const asked = row?.requested_by === me, turnedDown = row?.state === "no" || row?.state === "no-quiet";
    if (method === "DELETE" || row?.state !== "friends") await db.batch([db.prepare("DELETE FROM close_friends WHERE (owner = ?1 AND friend = ?2) OR (owner = ?2 AND friend = ?1)").bind(me, other.id),
      db.prepare("DELETE FROM mutes WHERE (owner = ?1 AND muted = ?2) OR (owner = ?2 AND muted = ?1)").bind(me, other.id)]); // not friends: no close pick, no mute
    if (method === "POST") { // ask, or say yes if they already asked
      if (!row) {
        await slowDown(db, "asks", "friendships", "requested_by", me);
        await run(db, "INSERT INTO friendships (a, b, state, requested_by, created_at) VALUES (?, ?, 'pending', ?, ?)", a, b, me, Date.now());
      } else if (row.state === "pending" && !asked) await set("friends");
      else if (turnedDown && asked) await set("no"); // asking again changes nothing for them
      else if (turnedDown) await set("pending", me); // the one who said no changed their mind
    }
    if (method === "DELETE") { // unfriend, take back a request, or say no
      if (row?.state === "friends" || (row?.state === "pending" && asked)) await run(db, "DELETE FROM friendships WHERE a = ? AND b = ?", a, b);
      else if (row?.state === "pending") await set("no");
      else if (row?.state === "no" && asked) await set("no-quiet");
    }
    if (method === "POST" || method === "DELETE") return { relation: await relation(db, me, other.id) };
  }

  // Groups. Small on purpose. You get in when someone inside who is your friend invites you and you say yes.
  if (top === "groups" && !arg && method === "GET") {
    const rows = await all(db, "SELECT g.id, g.name, x.state, x.quiet, m.handle, m.name AS by_name, m.face FROM group_members x JOIN groups g ON g.id = x.group_id JOIN members m ON m.id = x.invited_by WHERE x.member_id = ? AND x.state IN ('in', 'asked') ORDER BY g.name", me);
    return {
      groups: rows.filter((r) => r.state === "in").map((r) => ({ id: r.id, name: r.name, ...(r.quiet && { quiet: true }) })),
      invites: rows.filter((r) => r.state === "asked").map((r) => ({ id: r.id, name: r.name, from: { handle: r.handle, name: r.by_name, ...(r.face && { face: r.face }) } })),
    };
  }
  if (top === "groups" && !arg && method === "POST") {
    await slowDown(db, "groups", "groups", "owner", me);
    const name = text(body.name, MAX_GROUP_NAME, "A group name"), now = Date.now();
    const r = await run(db, "INSERT INTO groups (name, owner, created_at) VALUES (?, ?, ?)", name, me, now);
    await run(db, "INSERT INTO group_members (group_id, member_id, state, invited_by, created_at) VALUES (?, ?, 'in', ?, ?)", r.meta.last_row_id, me, me, now);
    return { id: r.meta.last_row_id, name };
  }
  if (top === "groups" && arg) {
    const g = await first(db, "SELECT g.id, g.name, g.owner, x.state, x.quiet FROM groups g JOIN group_members x ON x.group_id = g.id AND x.member_id = ? WHERE g.id = ?", me, Number(arg) || 0);
    if (!g || g.state === "no") throw new HttpError(404, "That group isn't here.");
    const inside = g.state === "in", gone = new HttpError(404, "That group isn't here.");
    // an invited person can only say yes or no
    if (sub === "join" && method === "POST") { if (g.state === "asked") await run(db, "UPDATE group_members SET state = 'in', created_at = ? WHERE group_id = ? AND member_id = ?", Date.now(), g.id, me); return { ok: true }; }
    if (sub === "members" && subId && method === "DELETE") { // leave, say no, or (the owner) take someone out
      const who = await first(db, "SELECT id FROM members WHERE handle = ?", subId.toLowerCase());
      if (!who) throw new HttpError(404, "Nobody here by that name.");
      if (who.id === me) {
        if (!inside) { await run(db, "UPDATE group_members SET state = 'no' WHERE group_id = ? AND member_id = ?", g.id, me); return { ok: true }; }
        if (g.owner === me) { // the owner leaving passes it on, or closes it if they were the last
          const next = await first(db, "SELECT member_id FROM group_members WHERE group_id = ? AND state = 'in' AND member_id != ? ORDER BY created_at LIMIT 1", g.id, me);
          if (!next) { await closeGroup(env, g.id); return { ok: true, closed: true }; }
          await run(db, "UPDATE groups SET owner = ? WHERE id = ?", next.member_id, g.id);
        }
      } else if (!inside || g.owner !== me) throw new HttpError(403, "Only the person who started the group can take someone out.");
      await run(db, "DELETE FROM group_members WHERE group_id = ? AND member_id = ?", g.id, who.id);
      return { ok: true };
    }
    if (!inside) throw gone;
    if (sub === "quiet" && (method === "PUT" || method === "DELETE")) { // keep this group's posts out of your Home; it is still all there on its page
      await run(db, "UPDATE group_members SET quiet = ? WHERE group_id = ? AND member_id = ?", method === "PUT" ? 1 : 0, g.id, me);
      return { ok: true };
    }
    if (!sub && method === "GET") {
      const before = Number(url.searchParams.get("before")) || Number.MAX_SAFE_INTEGER;
      const people = await all(db, "SELECT x.state, m.id, m.handle, m.name, m.face FROM group_members x JOIN members m ON m.id = x.member_id WHERE x.group_id = ? ORDER BY x.created_at", g.id);
      const rows = await all(db, `${POSTS} WHERE p.group_id = ?2 AND ${NOT_BLOCKED} AND p.id < ?3 ORDER BY p.id DESC LIMIT ${PAGE}`, me, g.id, before);
      const shown = people.filter((x) => !hidden.has(x.id));
      return { id: g.id, name: g.name, mine: g.owner === me, ...(g.quiet && { quiet: true }), owner: shown.filter((x) => x.id === g.owner).map(card)[0] ?? null,
        members: shown.filter((x) => x.state === "in").map(card), invited: shown.filter((x) => x.state !== "in").map(card),
        posts: await dress(db, me, rows, hidden), more: rows.length === PAGE };
    }
    if (!sub && method === "PUT") {
      if (g.owner !== me) throw new HttpError(403, "Only the person who started the group can rename it.");
      const name = text(body.name, MAX_GROUP_NAME, "A group name");
      await run(db, "UPDATE groups SET name = ? WHERE id = ?", name, g.id);
      return { id: g.id, name };
    }
    if (!sub && method === "DELETE") {
      if (g.owner !== me) throw new HttpError(403, "Only the person who started the group can close it.");
      await closeGroup(env, g.id);
      return { ok: true };
    }
    if (sub === "members" && subId && method === "POST") { // invite one of your own friends
      const who = await first(db, "SELECT id FROM members WHERE handle = ?", subId.toLowerCase());
      if (!who || hidden.has(who.id) || (await relation(db, me, who.id)) !== "friends") throw new HttpError(404, "You can only invite your friends.");
      const { n } = await first(db, "SELECT COUNT(*) AS n FROM group_members WHERE group_id = ? AND state != 'no'", g.id);
      if (n >= MAX_GROUP) throw new HttpError(400, `A group holds up to ${MAX_GROUP} people. Cove is for small circles.`);
      await slowDown(db, "invites", "group_members", "invited_by", me);
      await run(db, "INSERT OR IGNORE INTO group_members (group_id, member_id, state, invited_by, created_at) VALUES (?, ?, 'asked', ?, ?)", g.id, who.id, me, Date.now()); // a 'no' row stays a no
      return { ok: true };
    }
  }

  if (top === "events" && !arg && method === "GET") { // what's coming up, soonest first; a few hours of grace so tonight's still shows tonight
    const rows = await all(db, `${EVENTS} WHERE ${MY_EVENTS} AND e.starts_at > ?2 ORDER BY e.starts_at LIMIT 50`, me, Date.now() - 6 * HOUR);
    const events = await dressEvents(db, me, rows, hidden);
    const pals = new Set((await all(db, FRIENDS_OF, me)).map((r) => Object.values(r)[0]));
    return { events, asking: rows.some((r, i) => events[i].answer === null && pals.has(r.host)) }; // only a friend's invite lights the dot
  }
  if (top === "events" && !arg && method === "POST") {
    await slowDown(db, "events", "events", "host", me);
    const title = text(body.title, MAX_TITLE, "A title"), place = String(body.place ?? "").trim(), note = String(body.note ?? "").trim(), at = Number(body.at);
    if (place.length > MAX_PLACE || note.length > MAX_COMMENT) throw new HttpError(400, "That's too long. Trim the place or the note.");
    if (!Number.isFinite(at) || at < Date.now() - HOUR || at > Date.now() + 730 * DAY) throw new HttpError(400, "Pick a time that hasn't passed.");
    const group = body.group == null ? null : Number(body.group) || 0;
    if (group !== null && !(await first(db, "SELECT 1 AS y FROM group_members WHERE group_id = ? AND member_id = ? AND state = 'in'", group, me))) throw new HttpError(404, "That group isn't here.");
    const handles = group === null && Array.isArray(body.guests) ? [...new Set(body.guests.map((x) => String(x).toLowerCase()))] : [];
    if (handles.length > MAX_GROUP) throw new HttpError(400, `Up to ${MAX_GROUP} guests. Cove is for small gatherings.`);
    if (group === null && !handles.length) throw new HttpError(400, "Invite at least one friend, or pick a group.");
    const guests = handles.length ? await all(db, `SELECT id FROM members WHERE handle IN (${handles.map(() => "?").join(",")}) AND id IN (${FRIENDS_OF.replaceAll("?1", `?${handles.length + 1}`)})`, ...handles, me) : [];
    if (guests.length !== handles.length) throw new HttpError(400, "You can only invite your friends.");
    const now = Date.now(), r = await run(db, "INSERT INTO events (host, group_id, title, place, note, starts_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)", me, group, title, place, note, at, now);
    if (guests.length) await db.batch(guests.map((x) => db.prepare("INSERT INTO event_guests (event_id, member_id, created_at) VALUES (?, ?, ?)").bind(r.meta.last_row_id, x.id, now)));
    return (await dressEvents(db, me, [await visibleEvent(db, me, r.meta.last_row_id)], hidden, true))[0];
  }
  if (top === "events" && arg) {
    const e = await visibleEvent(db, me, arg);
    if (!sub && method === "GET") return (await dressEvents(db, me, [e], hidden, true))[0];
    if (sub === "answer" && method === "POST") {
      if (e.host === me) throw new HttpError(400, "It's your event. You're going.");
      if (!["yes", "maybe", "no"].includes(body.answer)) throw new HttpError(400, "Say yes, maybe or no.");
      await run(db, "INSERT INTO event_guests (event_id, member_id, answer, created_at, answered_at) VALUES (?1, ?2, ?3, ?4, ?4) ON CONFLICT(event_id, member_id) DO UPDATE SET answer = excluded.answer, answered_at = excluded.answered_at", e.id, me, body.answer, Date.now());
      return (await dressEvents(db, me, [e], hidden, true))[0];
    }
    if (e.host !== me) throw new HttpError(403, "Only the host can change or cancel it.");
    if (!sub && method === "PUT") {
      const title = text(body.title ?? e.title, MAX_TITLE, "A title"), place = String(body.place ?? e.place).trim(), note = String(body.note ?? e.note).trim(), at = body.at == null ? e.starts_at : Number(body.at);
      if (place.length > MAX_PLACE || note.length > MAX_COMMENT) throw new HttpError(400, "That's too long. Trim the place or the note.");
      if (!Number.isFinite(at) || at > Date.now() + 730 * DAY) throw new HttpError(400, "Pick a real time.");
      const moved = at !== e.starts_at || place !== e.place; // a new time or place is news for the guests; a fixed typo isn't
      await run(db, "UPDATE events SET title = ?, place = ?, note = ?, starts_at = ?, moved_at = ? WHERE id = ?", title, place, note, at, moved ? Date.now() : e.moved_at ?? null, e.id);
      return (await dressEvents(db, me, [await visibleEvent(db, me, e.id)], hidden, true))[0];
    }
    if (!sub && method === "DELETE") { await run(db, "DELETE FROM events WHERE id = ?", e.id); return { ok: true }; }
  }

  // Photos. The page shrinks them to JPEG first, which also strips where they were taken.
  if (top === "photos" && !arg && method === "POST") {
    await slowDown(db, "photos", "photos", "owner", me);
    const bytes = new Uint8Array(await req.arrayBuffer());
    if (!bytes.length || bytes.length > MAX_PHOTO) throw new HttpError(413, "That photo is too big.");
    if (bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) throw new HttpError(400, "Photos need to be JPEGs.");
    await dropPhotos(env, "owner = ? AND post_id IS NULL AND message_id IS NULL AND kind = 'post' AND created_at < ?", me, Date.now() - DAY); // uploads that were never posted
    const { kept } = await first(db, "SELECT COALESCE(SUM(bytes), 0) AS kept FROM photos WHERE owner = ?", me);
    if (kept + bytes.length > MAX_KEPT) throw new HttpError(413, "You've filled your photo space. Delete some older photos first.");
    const id = crypto.randomUUID();
    await db.batch([
      db.prepare("INSERT INTO photos (id, owner, bytes, created_at) VALUES (?, ?, ?, ?)").bind(id, me, bytes.length, Date.now()),
      db.prepare("INSERT INTO photo_files (id, data) VALUES (?, ?)").bind(id, bytes),
    ]);
    return { id };
  }
  if (top === "photos" && arg && method === "GET") {
    // a face is for anyone here who isn't blocked; a post's photo is for whoever can see the post
    const ph = await first(db, "SELECT id, owner, post_id, message_id, kind FROM photos WHERE id = ?", arg);
    // staff can open a photo on something reported and still open, and nothing else
    const reported = staff && ph && !!(await first(db, "SELECT 1 AS y FROM reports WHERE state = 'open' AND ((kind = 'post' AND target_id = ?1) OR (kind = 'message' AND target_id = ?2))", String(ph.post_id), String(ph.message_id)));
    if (!ph || (!reported && hidden.has(ph.owner))) throw new HttpError(404, "That photo isn't here.");
    if (!reported && ph.kind === "post" && ph.owner !== me && ph.message_id) { // sent in a message: only the friend it was sent to
      if (!(await first(db, "SELECT 1 AS y FROM messages WHERE id = ? AND to_id = ?", ph.message_id, me)) || (await relation(db, me, ph.owner)) !== "friends") throw new HttpError(404, "That photo isn't here.");
    } else if (!reported && ph.kind === "post" && ph.owner !== me) {
      if (!ph.post_id) throw new HttpError(404, "That photo isn't here.");
      await visiblePost(db, me, ph.post_id).catch(() => { throw new HttpError(404, "That photo isn't here."); });
    }
    const file = await first(db, "SELECT data FROM photo_files WHERE id = ?", ph.id);
    if (!file) throw new HttpError(404, "That photo isn't here.");
    return new Response(new Uint8Array(file.data), { headers: { "content-type": "image/jpeg", "cache-control": "private, max-age=31536000, immutable", vary: "authorization", "x-content-type-options": "nosniff" } }); // never reused for another account on the same browser
  }

  // News: what friends did with your posts, and who said yes. Read from the rows that already exist, nothing extra is logged.
  // Only friends can like or reply, so nothing here ever comes from a stranger (RULES.md, builders 6).
  if (top === "news" && !arg && method === "GET") {
    const since = Date.now() - 2 * WEEK, cut = (t) => (t.length > 80 ? `${t.slice(0, 80).trimEnd()}...` : t);
    const likes = await all(db, "SELECT l.created_at AS at, l.member_id AS who, m.handle, m.name, m.face, p.id AS post_id, p.body FROM likes l JOIN posts p ON p.id = l.post_id JOIN members m ON m.id = l.member_id WHERE p.author = ?1 AND l.member_id != ?1 AND l.created_at > ?2 ORDER BY l.created_at DESC LIMIT 40", me, since);
    const replies = await all(db, "SELECT c.created_at AS at, c.author AS who, m.handle, m.name, m.face, p.id AS post_id, c.body FROM comments c JOIN posts p ON p.id = c.post_id JOIN members m ON m.id = c.author WHERE p.author = ?1 AND c.author != ?1 AND c.created_at > ?2 ORDER BY c.id DESC LIMIT 40", me, since);
    const picks = await all(db, "SELECT k.created_at AS at, k.member_id AS who, m.handle, m.name, m.face, p.id AS post_id, o.label AS body FROM poll_picks k JOIN poll_options o ON o.id = k.option_id JOIN posts p ON p.id = k.post_id JOIN members m ON m.id = k.member_id WHERE p.author = ?1 AND k.member_id != ?1 AND k.created_at > ?2 ORDER BY k.created_at DESC LIMIT 40", me, since);
    const rsvps = await all(db, "SELECT g.answered_at AS at, g.member_id AS who, g.answer, m.handle, m.name, m.face, e.id AS event_id, e.title AS body FROM event_guests g JOIN events e ON e.id = g.event_id JOIN members m ON m.id = g.member_id WHERE e.host = ?1 AND g.member_id != ?1 AND g.answer IS NOT NULL AND g.answered_at > ?2 AND e.starts_at > ?3 ORDER BY g.answered_at DESC LIMIT 40", me, since, Date.now() - DAY);
    // a friend wrote @you in a post you can already see. Nothing is stored for this: delete or edit the post and the line goes too.
    const named = new RegExp(`(^|[^\\w@./])@${profile.handle}(?![\\w@])`, "i");
    const mentions = (await all(db, `SELECT p.created_at AS at, p.author AS who, m.handle, m.name, m.face, p.id AS post_id, p.body FROM posts p JOIN members m ON m.id = p.author WHERE p.author != ?1 AND p.created_at > ?2 AND instr(lower(p.body), ?3) > 0 AND ((p.group_id IS NULL AND ${CLOSE_OK}) OR p.group_id IN (${MY_GROUPS})) ORDER BY p.id DESC LIMIT 40`, me, since, `@${profile.handle}`)).filter((r) => named.test(r.body));
    // the same for a reply, on a post you can see that isn't yours (a reply on your own post is already in News)
    const replyMentions = (await all(db, `SELECT c.created_at AS at, c.author AS who, m.handle, m.name, m.face, p.id AS post_id, c.body FROM comments c JOIN posts p ON p.id = c.post_id JOIN members m ON m.id = c.author WHERE c.author != ?1 AND p.author != ?1 AND c.created_at > ?2 AND instr(lower(c.body), ?3) > 0 AND ((p.group_id IS NULL AND p.author IN (${FRIENDS_OF}) AND ${CLOSE_OK}) OR p.group_id IN (${MY_GROUPS})) AND ${NOT_BLOCKED} ORDER BY c.id DESC LIMIT 40`, me, since, `@${profile.handle}`)).filter((r) => named.test(r.body));
    const moves = await all(db, "SELECT e.moved_at AS at, e.host AS who, m.handle, m.name, m.face, e.id AS event_id, e.title AS body FROM events e JOIN event_guests g ON g.event_id = e.id AND g.member_id = ?1 JOIN members m ON m.id = e.host WHERE e.host != ?1 AND (g.answer IS NULL OR g.answer != 'no') AND e.moved_at > ?2 AND e.starts_at > ?3 ORDER BY e.moved_at DESC LIMIT 40", me, since, Date.now() - DAY);
    const yeses = await all(db, "SELECT f.since AS at, m.id AS who, m.handle, m.name, m.face FROM friendships f JOIN members m ON m.id = CASE WHEN f.a = ?1 THEN f.b ELSE f.a END WHERE f.state = 'friends' AND f.requested_by = ?1 AND f.since > ?2 ORDER BY f.since DESC LIMIT 40", me, since);
    const pals = new Set((await all(db, FRIENDS_OF, me)).map((r) => Object.values(r)[0])); // someone in a group with you who isn't a friend doesn't ping you
    const items = [...likes.map((r) => ({ kind: "like", ...r })), ...replies.map((r) => ({ kind: "reply", ...r })), ...yeses.map((r) => ({ kind: "yes", ...r })), ...picks.map((r) => ({ kind: "pick", ...r })), ...moves.map((r) => ({ kind: "moved", ...r })), ...mentions.map((r) => ({ kind: "mention", ...r })), ...replyMentions.map((r) => ({ kind: "mention", ...r })), ...rsvps.map((r) => ({ kind: `rsvp-${r.answer}`, ...r }))]
      .filter((r) => !hidden.has(r.who) && pals.has(r.who)).sort((x, y) => y.at - x.at).slice(0, 40)
      .map((r) => ({ kind: r.kind, at: r.at, who: card(r), fresh: r.at > profile.seen_at, ...(r.body && { words: cut(r.body) }), ...(r.post_id && { post: r.post_id }), ...(r.event_id && { event: r.event_id }) }));
    return { items, fresh: items.some((i) => i.fresh) };
  }
  if (top === "news" && arg === "seen" && method === "POST") { await run(db, "UPDATE members SET seen_at = ? WHERE id = ?", Date.now(), me); return { ok: true }; }

  // Messages. Two friends, nobody else. The thread is only there while they are friends.
  if (top === "messages" && !arg && method === "GET") {
    const rows = await all(db, `SELECT x.id, x.body, x.created_at, x.from_id, x.post_id, (SELECT 1 FROM photos WHERE message_id = x.id) AS pic, m.id AS other, m.handle, m.name, m.face, COALESCE(r.seen_at, 0) AS seen
      FROM messages x JOIN members m ON m.id = CASE WHEN x.from_id = ?1 THEN x.to_id ELSE x.from_id END
      LEFT JOIN thread_reads r ON r.member_id = ?1 AND r.other_id = m.id
      WHERE x.id IN (SELECT MAX(id) FROM messages WHERE from_id = ?1 OR to_id = ?1 GROUP BY CASE WHEN from_id = ?1 THEN to_id ELSE from_id END)
        AND m.id IN (${FRIENDS_OF}) ORDER BY x.id DESC`, me);
    const threads = rows.map((r) => ({ with: card(r), at: r.created_at, mine: r.from_id === me, words: !r.body && r.pic ? "A photo" : !r.body ? "A post" : r.body.length > 80 ? `${r.body.slice(0, 80).trimEnd()}...` : r.body, fresh: r.from_id !== me && r.created_at > r.seen }));
    return { threads, fresh: threads.some((t) => t.fresh) };
  }
  if (top === "messages" && arg) {
    const other = await first(db, "SELECT id, handle, name, face FROM members WHERE handle = ?", arg.toLowerCase());
    if (!other || hidden.has(other.id) || (await relation(db, me, other.id)) !== "friends") throw new HttpError(404, "You can only message friends.");
    if (!sub && method === "GET") {
      const before = Number(url.searchParams.get("before")) || Number.MAX_SAFE_INTEGER;
      const rows = await all(db, `SELECT id, from_id, body, created_at, edited_at, post_id, (SELECT id FROM photos WHERE message_id = messages.id) AS photo FROM messages WHERE ((from_id = ?1 AND to_id = ?2) OR (from_id = ?2 AND to_id = ?1)) AND id < ?3 AND (?4 = '' OR instr(lower(body), ?4) > 0) ORDER BY id DESC LIMIT ${PAGE}`, me, other.id, before, (url.searchParams.get("q") || "").trim().toLowerCase().slice(0, 100)); // ?q= finds words in this one thread
      await run(db, "INSERT INTO thread_reads (member_id, other_id, seen_at) VALUES (?, ?, ?) ON CONFLICT(member_id, other_id) DO UPDATE SET seen_at = excluded.seen_at", me, other.id, Date.now());
      // a post passed along shows only while this reader can still see it; otherwise just that one was sent
      const shared = new Map();
      for (const id of new Set(rows.map((r) => r.post_id).filter(Boolean))) {
        const ok = await visiblePost(db, me, id).catch(() => null);
        const p = ok && await first(db, "SELECT p.id, p.body, m.id AS author, m.handle, m.name, m.face, (SELECT id FROM photos WHERE post_id = p.id ORDER BY position LIMIT 1) AS photo FROM posts p JOIN members m ON m.id = p.author WHERE p.id = ?", id);
        if (p && !hidden.has(p.author)) shared.set(id, { id: p.id, author: card(p), words: p.body.length > 140 ? `${p.body.slice(0, 140).trimEnd()}...` : p.body, ...(p.photo && { photo: p.photo }) });
      }
      const wasPost = new Set((await all(db, "SELECT id FROM messages WHERE ((from_id = ?1 AND to_id = ?2) OR (from_id = ?2 AND to_id = ?1)) AND body = '' AND id NOT IN (SELECT message_id FROM photos WHERE message_id IS NOT NULL)", me, other.id)).map((r) => r.id));
      return { with: card(other), messages: rows.reverse().map((r) => ({ id: r.id, body: r.body, at: r.created_at, mine: r.from_id === me, ...(r.edited_at && { edited: true }), ...(r.photo && { photo: r.photo }), ...(shared.has(r.post_id) ? { post: shared.get(r.post_id) } : (r.post_id || wasPost.has(r.id)) && { post: null }) })), more: rows.length === PAGE };
    }
    if (!sub && method === "POST") {
      await slowDown(db, "messages", "messages", "from_id", me);
      const photo = body.photo == null ? null : String(body.photo); // one photo a message, and it can stand alone
      if (photo && !(await first(db, "SELECT id FROM photos WHERE id = ? AND owner = ? AND post_id IS NULL AND message_id IS NULL AND kind = 'post'", photo, me))) throw new HttpError(400, "That photo didn't upload. Try again.");
      // passing a post along: both of you must already be able to see it, so nothing reaches anyone new
      const passed = body.post == null ? null : (await visiblePost(db, me, body.post)).id;
      if (passed && !(await visiblePost(db, other.id, passed).catch(() => null))) throw new HttpError(400, `${other.name.split(" ")[0]} can't see that post, so it can't be sent to them.`);
      const b = (photo || passed) && !String(body.body ?? "").trim() ? "" : text(body.body, MAX_POST, "A message"), at = Date.now();
      const r = await run(db, "INSERT INTO messages (from_id, to_id, body, post_id, created_at) VALUES (?, ?, ?, ?, ?)", me, other.id, b, passed, at);
      if (photo) await run(db, "UPDATE photos SET message_id = ? WHERE id = ?", r.meta.last_row_id, photo);
      return { id: r.meta.last_row_id, body: b, at, mine: true, ...(photo && { photo }), ...(passed && { post: { id: passed } }) };
    }
    if (sub && method === "PUT") { // fix the words of something you sent; it says it was edited
      const b = text(body.body, MAX_POST, "A message");
      const r = await run(db, "UPDATE messages SET body = ?, edited_at = ? WHERE id = ? AND from_id = ? AND to_id = ?", b, Date.now(), Number(sub) || 0, me, other.id);
      if (!r.meta.changes) throw new HttpError(404, "That message isn't yours to edit.");
      return { id: Number(sub), body: b, edited: true };
    }
    if (sub && method === "DELETE") { // only what you sent
      if (!(await first(db, "SELECT id FROM messages WHERE id = ? AND from_id = ? AND to_id = ?", Number(sub) || 0, me, other.id))) throw new HttpError(404, "That message isn't yours to delete.");
      await dropPhotos(env, "message_id = ?", Number(sub));
      await run(db, "DELETE FROM messages WHERE id = ?", Number(sub));
      return { ok: true };
    }
  }

  if (top === "blocks" && !arg && method === "GET") {
    return { blocked: (await all(db, "SELECT m.handle, m.name, m.face FROM blocks b JOIN members m ON m.id = b.blocked WHERE b.blocker = ? ORDER BY m.name", me)).map(card) };
  }
  if (top === "blocks" && arg) {
    const other = await first(db, "SELECT id FROM members WHERE handle = ?", arg.toLowerCase());
    const mine = other && (await first(db, "SELECT 1 AS y FROM blocks WHERE blocker = ? AND blocked = ?", me, other.id));
    if (!other || (hidden.has(other.id) && !mine)) throw new HttpError(404, "Nobody here by that name.");
    if (other.id === me) throw new HttpError(400, "That's you.");
    const [a, b] = pair(me, other.id);
    if (method === "POST") { // blocking also ends the friendship and any request
      await db.batch([
        db.prepare("INSERT OR IGNORE INTO blocks (blocker, blocked, created_at) VALUES (?, ?, ?)").bind(me, other.id, Date.now()),
        db.prepare("DELETE FROM friendships WHERE a = ? AND b = ?").bind(a, b),
      ]);
      return { ok: true };
    }
    if (method === "DELETE") { await run(db, "DELETE FROM blocks WHERE blocker = ? AND blocked = ?", me, other.id); return { ok: true }; }
  }

  if (top === "reports" && !arg && method === "POST") {
    if (!REASONS.includes(body.reason)) throw new HttpError(400, "Pick a reason.");
    const note = typeof body.note === "string" ? body.note.trim() : "";
    if (note.length > MAX_NOTE) throw new HttpError(400, `Keep the note under ${MAX_NOTE} characters.`);
    let target, about; // you can only report what you can see
    if (body.kind === "post") { const p = await visiblePost(db, me, body.id); target = p.id; about = p.author; }
    else if (body.kind === "reply") {
      const c = await first(db, "SELECT id, post_id, author FROM comments WHERE id = ?", Number(body.id) || 0);
      if (!c || hidden.has(c.author)) throw new HttpError(404, "That reply isn't here.");
      await visiblePost(db, me, c.post_id); target = c.id; about = c.author;
    } else if (body.kind === "message") { // only the person it was sent to
      const x = await first(db, "SELECT id, from_id FROM messages WHERE id = ? AND to_id = ?", Number(body.id) || 0, me);
      if (!x || hidden.has(x.from_id)) throw new HttpError(404, "That message isn't here.");
      target = x.id; about = x.from_id;
    } else if (body.kind === "event") { const e = await visibleEvent(db, me, body.id); target = e.id; about = e.host;
    } else if (body.kind === "member") {
      const m = await first(db, "SELECT id FROM members WHERE handle = ?", String(body.handle || "").toLowerCase());
      if (!m || hidden.has(m.id)) throw new HttpError(404, "Nobody here by that name.");
      target = m.id; about = m.id;
    } else throw new HttpError(400, "Report a post, a reply, a message, an event or a person.");
    if (about === me) throw new HttpError(400, "That's yours. You can just delete it.");
    await slowDown(db, "reports", "reports", "reporter", me);
    await run(db, "INSERT OR IGNORE INTO reports (reporter, kind, target_id, about, reason, note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)", me, body.kind, String(target), about, body.reason, note, Date.now());
    return { ok: true };
  }
  // The reading room. Only the people named in STAFF get in; to everyone else it does not exist.
  if (top === "reports" && staff) {
    if (!arg && method === "GET") {
      const rows = await all(db, `SELECT r.id, r.kind, r.target_id, r.reason, r.note, r.created_at, rm.handle AS r_handle, rm.name AS r_name, am.handle AS a_handle, am.name AS a_name,
        CASE r.kind WHEN 'post' THEN (SELECT body FROM posts WHERE id = r.target_id) WHEN 'reply' THEN (SELECT body FROM comments WHERE id = r.target_id) WHEN 'message' THEN (SELECT body FROM messages WHERE id = r.target_id) WHEN 'event' THEN (SELECT title || ' / ' || place || ' / ' || note FROM events WHERE id = r.target_id) WHEN 'member' THEN am.bio END AS words,
        (SELECT group_concat(id) FROM photos WHERE (r.kind = 'post' AND post_id = CAST(r.target_id AS INTEGER)) OR (r.kind = 'message' AND message_id = CAST(r.target_id AS INTEGER)) OR (r.kind = 'member' AND id = am.face)) AS pics
        FROM reports r JOIN members rm ON rm.id = r.reporter LEFT JOIN members am ON am.id = r.about WHERE r.state = 'open' ORDER BY r.id LIMIT 100`);
      return { reports: rows.map((r) => ({ id: r.id, kind: r.kind, reason: r.reason, note: r.note, at: r.created_at, from: { handle: r.r_handle, name: r.r_name },
        about: r.a_handle ? { handle: r.a_handle, name: r.a_name } : null, words: r.words ?? null, ...(r.pics && { photos: r.pics.split(",") }) })) };
    }
    if (arg && method === "POST") {
      const r = await first(db, "SELECT * FROM reports WHERE id = ? AND state = 'open'", Number(arg) || 0);
      if (!r) throw new HttpError(404, "That report isn't open.");
      const close = (where, ...args) => db.prepare(`UPDATE reports SET state = 'closed', resolution = ?, closed_at = ? WHERE state = 'open' AND ${where}`).bind(body.action, Date.now(), ...args);
      if (body.action === "dismiss") await close("id = ?", r.id).run();
      else if (body.action === "remove" && r.kind === "post") await dropPhotos(env, "post_id = ?", Number(r.target_id)).then(() => db.batch([
        db.prepare("DELETE FROM likes WHERE post_id = ?").bind(Number(r.target_id)), db.prepare("DELETE FROM comments WHERE post_id = ?").bind(Number(r.target_id)),
        db.prepare("DELETE FROM posts WHERE id = ?").bind(Number(r.target_id)), close("kind = 'post' AND target_id = ?", r.target_id)]));
      else if (body.action === "remove" && r.kind === "reply") await db.batch([
        db.prepare("DELETE FROM comments WHERE id = ?").bind(Number(r.target_id)), close("kind = 'reply' AND target_id = ?", r.target_id)]);
      else if (body.action === "remove" && r.kind === "event") await db.batch([
        db.prepare("DELETE FROM events WHERE id = ?").bind(Number(r.target_id)), close("kind = 'event' AND target_id = ?", r.target_id)]);
      else if (body.action === "remove" && r.kind === "message") await dropPhotos(env, "message_id = ?", Number(r.target_id)).then(() => db.batch([
        db.prepare("DELETE FROM messages WHERE id = ?").bind(Number(r.target_id)), close("kind = 'message' AND target_id = ?", r.target_id)]));
      else if (body.action === "pause") await db.batch([
        db.prepare("UPDATE members SET paused_until = ? WHERE id = ?").bind(Date.now() + WEEK, r.about), close("id = ?", r.id)]);
      else if (body.action === "expel") await dropPhotos(env, "owner = ?1 OR message_id IN (SELECT id FROM messages WHERE to_id = ?1)", r.about).then(() => handOver(env, r.about)).then(() => db.batch([ // the account and everything it wrote
        close("about = ?", r.about), db.prepare("DELETE FROM members WHERE id = ?").bind(r.about)]));
      else throw new HttpError(400, "Pick dismiss, remove, pause or expel.");
      return { ok: true };
    }
  }

  throw new HttpError(404, "Nothing here.");
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (!url.pathname.startsWith("/api/")) return env.ASSETS.fetch(req);
    try {
      const out = await route(req, env, url);
      return out instanceof Response ? out : json(out);
    } catch (e) {
      if (e instanceof HttpError) return json({ error: e.message }, e.status);
      console.error(e);
      return json({ error: "Something broke on our side." }, 500);
    }
  },
};
