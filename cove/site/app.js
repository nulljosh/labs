// Cove's page. No framework, no third-party scripts (RULES.md, builders 5). All text goes in as text, never as HTML.
import { createClient } from "./spark.js";

const DEV = ["localhost", "127.0.0.1"].includes(location.hostname);
const sb = createClient("https://api.jaybulb.com");
const app = document.getElementById("app");
let me = null;

function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (k === "class") el.className = v;
    else if (v !== false && v != null) el.setAttribute(k, v === true ? "" : v);
  }
  el.append(...kids.flat(Infinity).filter((x) => x != null && x !== false));
  return el;
}

async function token() {
  if (DEV && localStorage.coveDev) return `dev:${localStorage.coveDev}`;
  return (await sb.auth.getSession()).data.session?.access_token ?? null;
}
async function api(method, path, body) {
  const res = await fetch(`/api${path}`, {
    method, headers: { authorization: `Bearer ${await token()}`, ...(body && { "content-type": "application/json" }) },
    body: body && JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || "That didn't work. Try again."), { status: res.status });
  return data;
}

const face = (p, size = "") => {
  const el = h("span", { class: `face ${size}`, "aria-hidden": "true" }, (p.name || p.handle).trim().slice(0, 1).toUpperCase());
  el.style.setProperty("--hue", [...p.handle].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 360, 7));
  return el;
};
const ago = (t) => {
  const m = Math.round((Date.now() - t) / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m} min`;
  if (m < 1440) return `${Math.round(m / 60)} h`;
  return new Date(t).toLocaleDateString(undefined, { month: "short", day: "numeric", ...(m > 500000 && { year: "numeric" }) });
};
const names = (list) => {
  const n = list.map((p) => (p.handle === me.handle ? "You" : p.name));
  if (n.includes("You")) n.unshift(...n.splice(n.indexOf("You"), 1));
  return n.length < 3 ? n.join(" and ") : `${n.slice(0, -1).join(", ")} and ${n.at(-1)}`;
};
// run a button's work once, show what went wrong next to it
const act = (fn) => async (e) => {
  e.preventDefault();
  const btn = e.submitter ?? e.currentTarget;
  if (btn.disabled) return;
  btn.disabled = true;
  try { await fn(e); } catch (err) { say(err.message); } finally { btn.disabled = false; }
};
function say(msg) {
  document.querySelector(".toast")?.remove();
  const t = h("div", { class: "card toast error", role: "alert" }, msg);
  document.querySelector("main")?.prepend(t);
  setTimeout(() => t.remove(), 5000);
}

// ---------- front door ----------
function door() {
  const err = h("p", { class: "error", role: "alert" });
  const email = h("input", { type: "email", name: "email", autocomplete: "email", required: true });
  const pass = h("input", { type: "password", name: "password", autocomplete: "current-password", required: true, minlength: 8 });
  const enter = act(async (e) => {
    err.textContent = "";
    const fresh = e.submitter?.value === "new";
    const r = fresh
      ? await sb.auth.signUp({ email: email.value, password: pass.value, options: { emailRedirectTo: location.origin } })
      : await sb.auth.signInWithPassword({ email: email.value, password: pass.value });
    if (r.error) { err.textContent = r.error.message; return; }
    if (fresh) { err.textContent = "Check your email for a link, then sign in here."; return; }
    start();
  });
  const dev = DEV && h("form", { onsubmit: (e) => { e.preventDefault(); localStorage.coveDev = `u-${e.target.who.value.trim().toLowerCase()}`; start(); } },
    h("p", { class: "note" }, "Running on this Mac. Type any made-up name to come in as that person."),
    h("input", { name: "who", placeholder: "ana", required: true, pattern: "[A-Za-z0-9]+" }),
    h("button", { class: "btn quiet" }, "Come in locally"));
  app.replaceChildren(h("div", { class: "door" },
    h("section", { class: "sea" },
      h("div", { class: "brand" }, h("img", { src: "/mark.svg", alt: "" }), "Cove"),
      h("h1", {}, "A small place for the people you know."),
      h("p", {}, "See how your friends are doing. Then get on with your day."),
      h("div", { class: "vows" },
        h("div", { class: "vow" }, h("b", {}, "Friends only"), h("span", {}, "Nobody follows you. Two yeses make a friend.")),
        h("div", { class: "vow" }, h("b", {}, "Nothing keeps score"), h("span", {}, "No like counts. No friend counts. Just names.")),
        h("div", { class: "vow" }, h("b", {}, "Newest first"), h("span", {}, "No machine picks what you see. No ads, ever.")))),
    h("section", { class: "in" }, h("div", { class: "stack" },
      h("form", { onsubmit: enter },
        h("h2", {}, "Come in"),
        h("label", {}, "Email", email),
        h("label", {}, "Password", pass),
        err,
        h("button", { class: "btn", value: "in" }, "Sign in"),
        h("button", { class: "btn quiet", value: "new" }, "Create an account")),
      dev))));
}

function welcome() {
  const err = h("p", { class: "error", role: "alert" });
  app.replaceChildren(shell(null, h("form", { class: "card stack", onsubmit: act(async (e) => {
    err.textContent = "";
    try { await api("PUT", "/me", { handle: e.target.handle.value, name: e.target.name.value }); start(); }
    catch (x) { err.textContent = x.message; }
  }) },
    h("h3", {}, "Welcome. Who are you?"),
    h("label", {}, "Your name", h("input", { name: "name", required: true, maxlength: 60, autocomplete: "name" })),
    h("label", {}, "A handle friends can find you by", h("input", { name: "handle", required: true, pattern: "[A-Za-z0-9_]{3,20}", autocapitalize: "none", placeholder: "letters, numbers, underscores" })),
    err,
    h("div", { class: "end" }, h("button", { class: "btn" }, "Come in")))));
}

// ---------- frame ----------
function shell(here, ...content) {
  const link = (href, label, key, dot) => h("a", { href, class: here === key ? "here" : "", ...(here === key && { "aria-current": "page" }) }, label, dot && h("span", { class: "dot", title: "A friend request is waiting" }));
  return h("div", {},
    h("header", { class: "bar" }, h("div", { class: "bar-in" },
      h("a", { class: "brand", href: "#/" }, h("img", { src: "/mark.svg", alt: "" }), h("span", {}, "Cove")),
      me && h("nav", { "aria-label": "Main" },
        link("#/", "Home", "home"),
        link("#/friends", "Friends", "friends", shell.waiting),
        link("#/find", "Find", "find"),
        link(`#/u/${me.handle}`, "Me", "me")))),
    h("main", {}, content));
}

// ---------- posts ----------
function postCard(p, redraw) {
  const replyBox = h("form", { class: "reply-box", onsubmit: act(async (e) => {
    const body = e.target.body.value.trim(); if (!body) return;
    await api("POST", `/posts/${p.id}/replies`, { body }); redraw();
  }) }, h("input", { name: "body", placeholder: "Write a reply", maxlength: 1000, "aria-label": `Reply to ${p.author.name}` }), h("button", { class: "btn quiet" }, "Reply"));
  return h("article", { class: "card post" },
    h("div", { class: "row" }, face(p.author),
      h("div", { class: "grow" }, h("a", { class: "who", href: `#/u/${p.author.handle}` }, p.author.name), h("div", { class: "at" }, ago(p.at)))),
    h("p", { class: "body" }, p.body),
    h("div", { class: "acts" },
      h("button", { class: `link ${p.liked ? "on" : ""}`, "aria-pressed": String(p.liked), onclick: act(async () => { await api(p.liked ? "DELETE" : "POST", `/posts/${p.id}/like`); redraw(); }) }, p.liked ? "Liked" : "Like"),
      p.mine && h("button", { class: "link push", onclick: act(async () => { if (confirm("Delete this post for good?")) { await api("DELETE", `/posts/${p.id}`); redraw(); } }) }, "Delete")),
    p.likedBy.length > 0 && h("p", { class: "likers" }, `${names(p.likedBy)} liked this`),
    h("div", { class: "replies" },
      p.replies.map((r) => h("div", { class: "reply" }, face(r.author, "small"),
        h("div", { class: "bubble" }, h("a", { class: "who", href: `#/u/${r.author.handle}` }, r.author.name), r.body),
        (r.mine || p.mine) && h("button", { class: "link", "aria-label": "Delete reply", onclick: act(async () => { await api("DELETE", `/posts/${p.id}/replies/${r.id}`); redraw(); }) }, "Delete"))),
      replyBox));
}

async function home() {
  const feed = await api("GET", "/feed");
  const list = h("div", { class: "stack" }, feed.posts.map((p) => postCard(p, route)));
  let last = feed.posts.at(-1)?.id;
  const tail = h("div", { class: "caught" });
  const setTail = (more) => tail.replaceChildren(more
    ? h("button", { class: "btn quiet", onclick: act(async () => {
        const next = await api("GET", `/feed?before=${last}`);
        list.append(...next.posts.map((p) => postCard(p, route))); last = next.posts.at(-1)?.id ?? last; setTail(next.more);
      }) }, "Older posts")
    : "You're all caught up.");
  setTail(feed.more);
  const box = h("textarea", { name: "body", placeholder: `What's going on, ${me.name.split(" ")[0]}?`, maxlength: 2000, "aria-label": "Write a post" });
  return shell("home",
    h("form", { class: "card stack", onsubmit: act(async () => { if (!box.value.trim()) return; await api("POST", "/posts", { body: box.value }); route(); }) },
      box, h("div", { class: "end" }, h("span", { class: "note" }, "Only your friends see this."), h("button", { class: "btn" }, "Post"))),
    feed.posts.length ? [list, tail] : h("div", { class: "card empty" },
      h("h3", {}, "It's quiet in here."), h("p", {}, "Cove only shows posts from friends. Find someone you know."),
      h("a", { class: "btn", href: "#/find" }, "Find friends")));
}

// ---------- people ----------
function friendButton(p, redraw) {
  const go = (method, label, quiet) => h("button", { class: `btn ${quiet ? "quiet" : ""}`, onclick: act(async () => { await api(method, `/friends/${p.handle}`); redraw(); }) }, label);
  return { none: () => go("POST", "Add friend"), requested: () => go("DELETE", "Asked. Take it back", true), incoming: () => [go("POST", "Say yes"), go("DELETE", "Not now", true)],
    friends: () => go("DELETE", "Unfriend", true), self: () => null }[p.relation]();
}
const personRow = (p, ...right) => h("div", { class: "card row" }, face(p),
  h("div", { class: "grow" }, h("a", { class: "who", href: `#/u/${p.handle}` }, p.name), h("div", { class: "at" }, `@${p.handle}`)), h("div", { class: "end" }, right));

async function friends() {
  const f = await api("GET", "/friends");
  const group = (title, list, relation) => list.length > 0 && [h("h2", {}, title), list.map((p) => personRow(p, friendButton({ ...p, relation }, route)))];
  return shell("friends",
    group("They asked to be friends", f.incoming, "incoming"),
    group("Your friends", f.friends, "friends"),
    group("You asked", f.requested, "requested"),
    !f.incoming.length && !f.friends.length && !f.requested.length && h("div", { class: "card empty" },
      h("h3", {}, "No friends here yet."), h("p", {}, "Search for someone by name or handle."), h("a", { class: "btn", href: "#/find" }, "Find friends")));
}

function find() {
  const out = h("div", { class: "stack" });
  const input = h("input", { type: "search", placeholder: "A name or handle", "aria-label": "Find people", autofocus: true });
  let timer;
  const look = async () => {
    const q = input.value.trim();
    if (q.length < 2) return out.replaceChildren();
    const { people } = await api("GET", `/people?q=${encodeURIComponent(q)}`);
    if (input.value.trim() !== q) return;
    out.replaceChildren(...(people.length ? people.map((p) => personRow(p, friendButton(p, look))) : [h("p", { class: "caught" }, "Nobody by that name yet.")]));
  };
  input.addEventListener("input", () => { clearTimeout(timer); timer = setTimeout(() => look().catch((e) => say(e.message)), 200); });
  return shell("find", h("div", { class: "card" }, input), out);
}

async function profile(handle) {
  const p = await api("GET", `/members/${encodeURIComponent(handle)}`);
  const mine = p.relation === "self";
  const edit = () => {
    const err = h("p", { class: "error", role: "alert" });
    head.replaceChildren(h("form", { class: "stack", onsubmit: act(async (e) => {
      try { me = { ...me, ...(await api("PUT", "/me", { name: e.target.name.value, bio: e.target.bio.value })) }; route(); } catch (x) { err.textContent = x.message; }
    }) },
      h("label", {}, "Your name", h("input", { name: "name", value: p.name, required: true, maxlength: 60 })),
      h("label", {}, "About you", h("textarea", { name: "bio", maxlength: 300 }, p.bio)),
      err, h("div", { class: "end" }, h("button", { class: "btn quiet", type: "button", onclick: route }, "Cancel"), h("button", { class: "btn" }, "Save"))));
  };
  const head = h("section", { class: "card profile" }, face(p, "big"), h("h1", {}, p.name), h("div", { class: "at" }, `@${p.handle}`),
    p.bio && h("p", { class: "bio" }, p.bio),
    h("div", { class: "end" }, mine
      ? [h("button", { class: "btn quiet", onclick: edit }, "Edit profile"), h("button", { class: "btn quiet", onclick: leave }, "Sign out")]
      : friendButton(p, route)));
  const open = mine || p.relation === "friends";
  return shell(mine ? "me" : null, head,
    open ? (p.posts.length ? p.posts.map((x) => postCard(x, route)) : h("p", { class: "caught" }, mine ? "You haven't posted yet." : `${p.name} hasn't posted yet.`))
      : h("p", { class: "caught" }, `Only friends see what ${p.name.split(" ")[0]} posts.`));
}

async function leave() { delete localStorage.coveDev; await sb.auth.signOut?.(); me = null; door(); }

// ---------- routing ----------
async function route() {
  if (!me) return;
  const [, page, arg] = location.hash.split("/");
  try {
    shell.waiting = (await api("GET", "/friends")).incoming.length > 0;
    const view = page === "friends" ? await friends() : page === "find" ? find() : page === "u" && arg ? await profile(arg) : await home();
    const y = scrollY;
    app.replaceChildren(view);
    scrollTo(0, route.last === location.hash ? y : 0);
    route.last = location.hash;
  } catch (e) {
    if (e.status === 401) return leave();
    app.replaceChildren(shell(null, h("div", { class: "card empty" }, h("h3", {}, e.message), h("a", { class: "btn", href: "#/" }, "Back home"))));
  }
}
async function start() {
  if (!(await token())) return door();
  try {
    const who = await api("GET", "/me");
    if (who.new) { me = null; return welcome(); }
    me = who; route();
  } catch (e) { if (e.status === 401) { delete localStorage.coveDev; await sb.auth.signOut?.(); } door(); }
}
addEventListener("hashchange", route);
start();
