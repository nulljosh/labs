// Cove's page. No framework, no third-party scripts (RULES.md, builders 5). All text goes in as text, never as HTML.
import { createClient } from "./spark.js";
import { parts } from "./links.js";
import { ics } from "./ics.js";
import { draftKey, chatDraftKey, readDraft, saveDraft, clearDrafts } from "./draft.js";

const DEV = ["localhost", "127.0.0.1"].includes(location.hostname);
const sb = createClient("https://api.jaybulb.com");
const app = document.getElementById("app");
let me = null;

// Words someone wrote, with any web addresses made into links that tell the other site nothing about where you came from.
const rich = (text) => parts(text).map((x) => (typeof x === "string" ? x : x.handle ? h("a", { href: `#/u/${x.handle}` }, `@${x.handle}`) : h("a", { href: x.url, target: "_blank", rel: "noopener noreferrer nofollow", referrerpolicy: "no-referrer" }, x.url)));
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

// ---------- photos ----------
// Photos are private, so the page fetches each one with the sign-in token and shows it from memory.
const photoUrls = new Map();
const photoUrl = (id) => {
  if (!photoUrls.has(id)) photoUrls.set(id, token().then((t) => fetch(`/api/photos/${id}`, { headers: { authorization: `Bearer ${t}` } }))
    .then((r) => (r.ok ? r.blob() : Promise.reject(new Error("gone")))).then((b) => URL.createObjectURL(b)).catch((e) => { photoUrls.delete(id); throw e; }));
  return photoUrls.get(id);
};
const pic = (id, alt = "") => { const img = h("img", { alt, loading: "lazy" }); photoUrl(id).then((u) => { img.src = u; }, () => img.classList.add("gone")); return img; };
// Redraw a picked photo as a smaller JPEG. This also drops the hidden details in it, like where it was taken.
async function shrink(file, max, square = false) {
  const src = await createImageBitmap(file, { imageOrientation: "from-image" }).catch(() => { throw new Error("That file isn't a photo Cove can read."); });
  const side = Math.min(src.width, src.height), scale = Math.min(1, max / (square ? side : Math.max(src.width, src.height)));
  const w = Math.round((square ? side : src.width) * scale), hgt = Math.round((square ? side : src.height) * scale);
  const canvas = h("canvas", { width: w, height: hgt }), ctx = canvas.getContext("2d");
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, w, hgt);
  if (square) ctx.drawImage(src, (src.width - side) / 2, (src.height - side) / 2, side, side, 0, 0, w, hgt); else ctx.drawImage(src, 0, 0, w, hgt);
  for (const q of [0.84, 0.7, 0.55]) {
    const blob = await new Promise((done) => canvas.toBlob(done, "image/jpeg", q));
    if (blob && blob.size <= 1_400_000) return blob;
  }
  throw new Error("That photo is too big, even shrunk.");
}
async function upload(blob) {
  const res = await fetch("/api/photos", { method: "POST", headers: { authorization: `Bearer ${await token()}` }, body: blob });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "That photo didn't upload. Try again.");
  return data.id;
}
function viewer(ids, at, words = {}) {
  const img = h("img", { alt: "" }), said = h("p", { class: "caption" });
  const show = (n) => { at = (n + ids.length) % ids.length; img.alt = words?.[ids[at]] ?? ""; said.textContent = img.alt; said.hidden = !img.alt; photoUrl(ids[at]).then((u) => { img.src = u; }); };
  const close = () => { box.remove(); removeEventListener("keydown", keys); };
  const keys = (e) => { if (e.key === "Escape") close(); if (e.key === "ArrowRight") show(at + 1); if (e.key === "ArrowLeft") show(at - 1); };
  const box = h("div", { class: "viewer", role: "dialog", "aria-label": "Photo", onclick: (e) => { if (e.target === box) close(); } },
    h("button", { class: "btn quiet", onclick: close }, "Close"), img, said,
    ids.length > 1 && h("div", { class: "end" }, h("button", { class: "btn quiet", onclick: () => show(at - 1) }, "Back"), h("button", { class: "btn quiet", onclick: () => show(at + 1) }, "Next")));
  addEventListener("keydown", keys); show(at); document.body.append(box); box.querySelector("button").focus();
}

const face = (p, size = "") => {
  const el = h("span", { class: `face ${size}`, "aria-hidden": "true" }, p.face ? pic(p.face) : (p.name || p.handle).trim().slice(0, 1).toUpperCase());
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

const REASONS = [["cruelty", "Threats, harassment or hate"], ["minors", "Sexual content involving a minor"], ["private", "Someone's private information"],
  ["spam", "Spam or selling"], ["pretending", "Pretending to be someone else"], ["other", "Something else"]];
// A small form that opens under whatever is being reported. A real person reads every one.
function reportForm(target, close) {
  const err = h("p", { class: "error", role: "alert" });
  const form = h("form", { class: "report stack", onsubmit: act(async (e) => {
    try {
      await api("POST", "/reports", { ...target, reason: e.target.reason.value, note: e.target.note.value });
      form.replaceChildren(h("p", { class: "note", role: "status" }, "Thanks. A real person will read this."));
      setTimeout(close, 2500);
    } catch (x) { err.textContent = x.message; }
  }) },
    h("label", {}, "What's wrong?", h("select", { name: "reason", required: true }, REASONS.map(([v, t]) => h("option", { value: v }, t)))),
    h("label", {}, "Anything to add? (optional)", h("input", { name: "note", maxlength: 500 })),
    err,
    h("div", { class: "end" }, h("button", { class: "btn quiet", type: "button", onclick: close }, "Cancel"), h("button", { class: "btn" }, "Send report")));
  return form;
}
// a "Report" link that opens and closes that form inside `slot`
function reportLink(target, slot, label = "Report") {
  return h("button", { class: "link", type: "button", onclick: () => {
    if (slot.firstChild) return slot.replaceChildren();
    slot.replaceChildren(reportForm(target, () => slot.replaceChildren()));
    slot.querySelector("select").focus();
  } }, label);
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
        h("button", { class: "btn quiet", value: "new" }, "Create an account"),
        h("p", { class: "note" }, "For people 13 and up. Making an account means you agree to the ", h("a", { href: "/rules" }, "rules"), ". Here is ", h("a", { href: "/privacy" }, "what Cove keeps"), ".")),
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
  const link = (href, label, key, dot, why = "A friend is asking you something") => h("a", { href, class: here === key ? "here" : "", ...(here === key && { "aria-current": "page" }) }, label, dot && h("span", { class: "dot", title: why }));
  return h("div", {},
    h("header", { class: "bar" }, h("div", { class: "bar-in" },
      h("a", { class: "brand", href: "#/" }, h("img", { src: "/mark.svg", alt: "" }), h("span", {}, "Cove")),
      me && h("nav", { "aria-label": "Main" },
        link("#/", "Home", "home"),
        link("#/friends", "Friends", "friends", shell.waiting),
        link("#/news", "News", "news", shell.fresh, "Something new from a friend"),
        link("#/chat", "Chat", "chat", shell.unread, "A friend wrote to you"),
        me.staff && link("#/reports", "Reports", "reports"),
        link(`#/u/${me.handle}`, "Me", "me")))),
    h("main", {}, content),
    h("footer", { class: "foot" }, h("a", { href: "/rules" }, "Rules"), h("a", { href: "/privacy" }, "Privacy")));
}

// ---------- posts ----------
function postCard(p, redraw) {
  const slot = h("div", {});
  const words = h("p", { class: "body" }, rich(p.body));
  const edit = () => {
    const box = h("textarea", { maxlength: 2000, "aria-label": "Edit your post" }, p.body);
    const form = h("form", { class: "stack edit", onsubmit: act(async () => { await api("PUT", `/posts/${p.id}`, { body: box.value }); redraw(); }) },
      box, h("div", { class: "end" }, h("button", { class: "btn quiet", type: "button", onclick: () => (p.body ? form.replaceWith(words) : form.remove()) }, "Cancel"), h("button", { class: "btn" }, "Save")));
    words.isConnected ? words.replaceWith(form) : slot.replaceChildren(form); box.focus();
  };
  const replyBox = h("form", { class: "reply-box", onsubmit: act(async (e) => {
    const body = e.target.body.value.trim(); if (!body) return;
    await api("POST", `/posts/${p.id}/replies`, { body }); redraw();
  }) }, h("input", { name: "body", placeholder: "Write a reply", maxlength: 1000, "aria-label": `Reply to ${p.author.name}` }), h("button", { class: "btn quiet" }, "Reply"));
  return h("article", { class: "card post" },
    h("div", { class: "row" }, face(p.author),
      h("div", { class: "grow" }, h("a", { class: "who", href: `#/u/${p.author.handle}` }, p.author.name), h("div", { class: "at" }, ago(p.at), p.edited && " \u00b7 edited", p.pinned && location.hash.startsWith("#/u/") && " \u00b7 pinned", p.close && " \u00b7 close friends", p.group && [" \u00b7 in ", h("a", { href: `#/g/${p.group.id}` }, p.group.name)]))),
    p.body ? words : null,
    p.photos.length > 0 && h("div", { class: `photos n${p.photos.length}` }, p.photos.map((id, n) =>
      h("button", { class: "photo", "aria-label": p.photoWords?.[id] ? `Open photo: ${p.photoWords[id]}` : `Open photo ${n + 1}`, onclick: () => viewer(p.photos, n, p.photoWords) }, pic(id, p.photoWords?.[id] ?? "")))),
    p.poll && h("div", { class: "poll" }, p.poll.map((o) => h("div", { class: "answer" },
      h("button", { class: `btn quiet ${o.mine ? "on" : ""}`, type: "button", "aria-pressed": String(o.mine), onclick: act(async () => { await api(o.mine ? "DELETE" : "PUT", `/posts/${p.id}/pick`, o.mine ? undefined : { option: o.id }); redraw(); }) }, o.label),
      o.pickedBy.length > 0 && h("span", { class: "at" }, names(o.pickedBy))))),
    h("div", { class: "acts" },
      h("button", { class: `link ${p.liked ? "on" : ""}`, "aria-pressed": String(p.liked), onclick: act(async () => { await api(p.liked ? "DELETE" : "POST", `/posts/${p.id}/like`); redraw(); }) }, p.liked ? "Liked" : "Like"),
      h("button", { class: `link ${p.saved ? "on" : ""}`, "aria-pressed": String(p.saved), title: "Only you see what you save.", onclick: act(async () => { await api(p.saved ? "DELETE" : "POST", `/posts/${p.id}/save`); redraw(); }) }, p.saved ? "Saved" : "Save"),
      h("a", { class: "link", href: `#/send/${p.id}`, title: "Send this to a friend who can already see it." }, "Send"),
      p.mine ? h("span", { class: "push acts" },
          !p.group && h("button", { class: "link", type: "button", title: "Keep this at the top of your page.", onclick: act(async () => { await api(p.pinned ? "DELETE" : "PUT", `/posts/${p.id}/pin`); redraw(); }) }, p.pinned ? "Unpin" : "Pin"),
          h("button", { class: "link", type: "button", onclick: edit }, "Edit"),
          h("button", { class: "link", onclick: act(async () => { if (confirm("Delete this post for good?")) { await api("DELETE", `/posts/${p.id}`); redraw(); } }) }, "Delete"))
        : h("span", { class: "push" }, reportLink({ kind: "post", id: p.id }, slot))),
    slot,
    p.likedBy.length > 0 && h("p", { class: "likers" }, `${names(p.likedBy)} liked this`),
    h("div", { class: "replies" },
      p.replies.map((r) => h("div", { class: "reply" }, face(r.author, "small"),
        h("div", { class: "bubble" }, h("a", { class: "who", href: `#/u/${r.author.handle}` }, r.author.name), rich(r.body), r.edited && h("span", { class: "at" }, " \u00b7 edited")),
        r.mine && h("button", { class: "link", "aria-label": "Edit reply", onclick: (e) => {
          const box = h("input", { name: "body", value: r.body, maxlength: 1000, "aria-label": "Edit your reply" });
          const row = e.target.closest(".reply");
          const form = h("form", { class: "reply-box grow", onsubmit: act(async () => { if (!box.value.trim()) return; await api("PUT", `/posts/${p.id}/replies/${r.id}`, { body: box.value }); redraw(); }) },
            box, h("button", { class: "btn quiet" }, "Save"), h("button", { class: "link", type: "button", onclick: redraw }, "Cancel"));
          row.replaceChildren(form); box.focus();
        } }, "Edit"),
        (r.mine || p.mine) && h("button", { class: "link", "aria-label": "Delete reply", onclick: act(async () => { await api("DELETE", `/posts/${p.id}/replies/${r.id}`); redraw(); }) }, "Delete"),
        !r.mine && reportLink({ kind: "reply", id: r.id }, slot))),
      replyBox));
}

// The box you write in. With a group it posts there and nowhere else.
function composer(group) {
  const box = h("textarea", { name: "body", placeholder: group ? `Say something to ${group.name}` : `What's going on, ${me.name.split(" ")[0]}?`, maxlength: 2000, "aria-label": "Write a post" });
  const draft = draftKey(me.handle, group?.id);
  box.value = readDraft(localStorage, draft);
  box.addEventListener("input", () => saveDraft(localStorage, draft, box.value));
  const picked = [], tray = h("div", { class: "tray" });
  const drawTray = () => tray.replaceChildren(...picked.map((x, n) => h("div", { class: "thumb" }, h("img", { src: x.url, alt: `Photo ${n + 1}` }),
    h("input", { class: "alt", maxlength: 200, value: x.words ?? "", placeholder: "What's in it?", "aria-label": `Describe photo ${n + 1} for someone who can't see it`, oninput: (e) => { x.words = e.target.value; } }),
    h("button", { class: "link", type: "button", "aria-label": `Take out photo ${n + 1}`, onclick: () => { URL.revokeObjectURL(x.url); picked.splice(n, 1); drawTray(); } }, "Remove"))));
  const chooser = h("input", { type: "file", accept: "image/*", multiple: true, hidden: true, "aria-label": "Choose photos", onchange: async () => {
    try {
      const room = 4 - picked.length;
      for (const file of [...chooser.files].slice(0, room)) { const blob = await shrink(file, 1600); picked.push({ blob, url: URL.createObjectURL(blob) }); }
      if (chooser.files.length > room) say("A post holds up to four photos.");
    } catch (e) { say(e.message); }
    chooser.value = ""; drawTray();
  } });
  const poll = h("div", { class: "stack pollmake", hidden: true }, [1, 2, 3, 4].map((n) => h("input", { name: "answer", maxlength: 60, placeholder: n < 3 ? `Answer ${n}` : `Answer ${n} (if you want)`, "aria-label": `Answer ${n}` })));
  const note = h("span", {}, "Close friends only"), close = h("input", { type: "checkbox", "aria-label": "Close friends only" });
  return h("form", { class: "card stack", onsubmit: act(async () => {
    if (!box.value.trim() && !picked.length) return;
    const photos = [], photoWords = {}; for (const x of picked) { const id = await upload(x.blob); photos.push(id); if (x.words?.trim()) photoWords[id] = x.words; }
    const answers = poll.hidden ? [] : [...poll.querySelectorAll("input")].map((i) => i.value.trim()).filter(Boolean);
    await api("POST", "/posts", { body: box.value, photos, photoWords, ...(answers.length && { poll: answers }), ...(group ? { group: group.id } : close.checked && { close: true }) }); saveDraft(localStorage, draft, ""); route();
  }) },
    box, poll, tray, chooser, h("div", { class: "end" }, h("button", { class: "link", type: "button", onclick: () => chooser.click() }, "Photos"),
      h("button", { class: "link", type: "button", onclick: (e) => { poll.hidden = !poll.hidden; e.target.textContent = poll.hidden ? "Poll" : "No poll"; if (!poll.hidden) poll.querySelector("input").focus(); } }, "Poll"),
      group ? h("span", { class: "note grow" }, "Only this group sees this.") : h("label", { class: "note grow closepick" }, close, note), h("button", { class: "btn" }, "Post")));
}

// ---------- birthdays ----------
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const dayName = (d) => `${MONTHS[+d.slice(0, 2) - 1]} ${+d.slice(3)}`;
const localDay = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const birthdayRow = (p) => h("a", { class: `card row news ${p.today ? "fresh" : ""}`, href: `#/chat/${p.handle}` }, face(p),
  h("div", { class: "grow" }, h("div", { class: "who" }, p.today ? `It's ${p.name}'s birthday` : `${p.name}'s birthday`),
    h("div", { class: "at" }, p.today ? "Today. Say something nice." : new Date(`${p.date}T12:00`).toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" }))));

// Pass a post to one friend in a message. The server refuses anyone who couldn't already see it.
async function sendPost(id) {
  const { friends: pals } = await api("GET", "/friends");
  return shell("chat", h("h2", { class: "label" }, "Send this post to"),
    pals.length ? pals.map((f) => personRow(f, h("button", { class: "btn", onclick: act(async () => { await api("POST", `/messages/${f.handle}`, { post: Number(id) }); location.hash = `#/chat/${f.handle}`; }) }, "Send")))
      : h("p", { class: "caught" }, "No friends to send it to yet."),
    h("div", { class: "end" }, h("button", { class: "link", onclick: () => history.back() }, "Cancel")));
}
async function postPage(id) {
  const p = await api("GET", `/posts/${encodeURIComponent(id)}`).catch((e) => { if (e.status === 404) return null; throw e; });
  return shell("home", p ? postCard(p, async () => { (await api("GET", `/posts/${p.id}`).catch(() => null)) ? route() : (location.hash = "#/"); })
    : h("div", { class: "card empty" }, h("h3", {}, "That post isn't here."), h("p", {}, "It was deleted, or it isn't yours to see."), h("a", { class: "btn", href: "#/" }, "Home")));
}
async function saved() {
  const s = await api("GET", "/saved");
  return shell("me", h("h2", { class: "label" }, "Saved posts"),
    s.posts.length ? h("div", { class: "stack" }, s.posts.map((p) => postCard(p, route)))
      : h("div", { class: "card empty" }, h("h3", {}, "Nothing saved yet."), h("p", {}, "Press Save on a post to keep it here. Only you see this list.")));
}
async function home() {
  const only = sessionStorage.coveOnly === "close" ? "close" : "", q = only ? "only=close&" : "";
  const feed = await api("GET", `/feed?${q}`);
  const list = h("div", { class: "stack" }, feed.posts.map((p) => postCard(p, route)));
  let last = feed.posts.at(-1)?.id;
  const tail = h("div", { class: "caught" });
  const setTail = (more) => tail.replaceChildren(more
    ? h("button", { class: "btn quiet", onclick: act(async () => {
        const next = await api("GET", `/feed?${q}before=${last}`);
        list.append(...next.posts.map((p) => postCard(p, route))); last = next.posts.at(-1)?.id ?? last; setTail(next.more);
      }) }, "Older posts")
    : "You're all caught up.");
  setTail(feed.more);
  const [{ events }, { people }, old] = await Promise.all([api("GET", "/events"), api("GET", `/birthdays?today=${localDay()}`), api("GET", `/memories?today=${localDay()}`)]);
  const years = (p) => { const n = new Date().getFullYear() - new Date(p.at).getFullYear(); return n === 1 ? "A year ago today" : `${n} years ago today`; };
  const memories = old.posts.length > 0 && h("details", { class: "card memories" }, h("summary", {}, "On this day", h("span", { class: "at" }, " \u00b7 only you see this")),
    old.posts.map((p) => h("div", { class: "stack" }, h("p", { class: "at" }, years(p)), postCard(p, route))));
  return shell("home", (events.length > 0 || people.length > 0) && [h("h2", {}, "Coming up"), people.map(birthdayRow), events.slice(0, 3).map(eventRow)], composer(), memories,
    h("div", { class: "end filter" }, [["", "Everyone"], ["close", "Close friends"]].map(([v, label]) => h("button", { class: `link ${only === v ? "on" : ""}`, "aria-pressed": String(only === v), onclick: () => { sessionStorage.coveOnly = v; route(); } }, label))),
    feed.posts.length ? [list, tail] : h("div", { class: "card empty" },
      h("h3", {}, "It's quiet in here."), h("p", {}, only ? "Nothing from your close friends yet. Pick them on the Friends page." : "Cove only shows posts from friends. Find someone you know."),
      h("a", { class: "btn", href: "#/friends" }, "Find friends")));
}

// ---------- people ----------
function friendButton(p, redraw) {
  const go = (method, label, quiet) => h("button", { class: `btn ${quiet ? "quiet" : ""}`, onclick: act(async () => { await api(method, `/friends/${p.handle}`); redraw(); }) }, label);
  return { none: () => go("POST", "Add friend"), requested: () => go("DELETE", "Asked. Take it back", true), incoming: () => [go("POST", "Say yes"), go("DELETE", "Not now", true)],
    friends: () => go("DELETE", "Unfriend", true), self: () => null }[p.relation]();
}
const personRow = (p, ...right) => h("div", { class: "card row" }, face(p),
  h("div", { class: "grow" }, h("a", { class: "who", href: `#/u/${p.handle}` }, p.name), h("div", { class: "at" }, `@${p.handle}`)), h("div", { class: "end" }, right));

// Your own pick. The friend isn't told, and nobody else sees the list.
const closeButton = (p) => h("button", { class: `link ${p.close ? "on" : ""}`, "aria-pressed": String(!!p.close), title: "Close friends see the posts you mark for them", onclick: act(async () => { await api(p.close ? "DELETE" : "PUT", `/close/${p.handle}`); route(); }) }, p.close ? "Close friend" : "Make close");

// ---------- invite links ----------
const inviteBox = () => {
  const out = h("div", { class: "stack" });
  return h("div", { class: "card stack" },
    h("p", { class: "note" }, "A link works once, for a week. Whoever opens it and says yes becomes your friend, so send it to one person you know."),
    out, h("div", {}, h("button", { class: "btn quiet", onclick: act(async () => {
      const made = await api("POST", "/invites"), url = `${location.origin}/#/i/${made.token}`;
      const field = h("input", { readonly: true, value: url, "aria-label": "Your invite link", onfocus: (e) => e.target.select() });
      out.replaceChildren(h("div", { class: "reply-box" }, field, h("button", { class: "btn", type: "button", onclick: async (e) => { try { await navigator.clipboard.writeText(url); } catch { field.select(); document.execCommand("copy"); } e.target.textContent = "Copied"; } }, "Copy")),
        h("p", { class: "note" }, "Copy it now. It isn't shown again."));
    }) }, "Make an invite link")));
};
async function invitePage(tokenText) {
  delete sessionStorage.coveInvite;
  const inv = await api("GET", `/invites/${tokenText}`);
  return shell("friends", h("section", { class: "card stack center invite" }, face(inv.from, "big"),
    h("h1", {}, inv.already ? `You and ${inv.from.name} are already friends` : `${inv.from.name} wants to be friends`),
    !inv.already && h("p", { class: "note" }, "Friends see each other's posts. Nobody else does."),
    h("div", { class: "end center" }, inv.already ? h("a", { class: "btn", href: `#/u/${inv.from.handle}` }, "See their page")
      : [h("button", { class: "btn", onclick: act(async () => { await api("POST", `/invites/${tokenText}`); location.hash = `#/u/${inv.from.handle}`; }) }, "Be friends"), h("a", { class: "btn quiet", href: "#/" }, "Not now")])));
}

async function friends() {
  const f = await api("GET", "/friends");
  const group = (title, list, relation) => list.length > 0 && [h("h2", {}, title), list.map((p) => personRow(p, [relation === "friends" && p.muted && h("span", { class: "at" }, "Muted"), relation === "friends" && closeButton(p), friendButton({ ...p, relation }, route)]))];
  const out = h("div", { class: "stack" });
  const input = h("input", { type: "search", placeholder: "Find a person or a post", "aria-label": "Find people and posts" });
  let timer;
  const look = async () => {
    const q = input.value.trim();
    if (q.length < 2) return out.replaceChildren();
    const { people, posts } = await api("GET", `/people?q=${encodeURIComponent(q)}`);
    if (input.value.trim() !== q) return;
    out.replaceChildren(...(people.length || posts.length ? [...people.map((p) => personRow(p, friendButton(p, look))), ...(posts.length ? [h("h2", {}, "Posts"), ...posts.map((p) => postCard(p, look))] : [])]
      : [h("p", { class: "caught" }, "Nothing by that name yet.")]));
  };
  input.addEventListener("input", () => { clearTimeout(timer); timer = setTimeout(() => look().catch((e) => say(e.message)), 200); });
  const [g, ev, inv] = await Promise.all([api("GET", "/groups"), api("GET", "/events"), api("GET", "/invites")]);
  const openLinks = inv.links.map((l) => h("div", { class: "card row" }, h("div", { class: "grow" }, h("div", { class: "who" }, "Invite link"), h("div", { class: "at" }, `Made ${ago(l.at)}, not used yet`)),
    h("button", { class: "link", onclick: act(async () => { await api("DELETE", `/invites/${l.id}`); route(); }) }, "Cancel link")));
  const answer = (id, yes) => act(async () => { await api(yes ? "POST" : "DELETE", yes ? `/groups/${id}/join` : `/groups/${id}/members/${me.handle}`); yes ? (location.hash = `#/g/${id}`) : route(); });
  const start = h("form", { class: "reply-box", onsubmit: act(async (e) => { const made = await api("POST", "/groups", { name: e.target.name.value }); location.hash = `#/g/${made.id}`; }) },
    h("input", { name: "name", placeholder: "Start a group: name it", maxlength: 40, required: true, "aria-label": "Name a new group" }), h("button", { class: "btn quiet" }, "Start"));
  return shell("friends", h("div", { class: "card" }, input), out,
    g.invites.length > 0 && [h("h2", {}, "You're invited"), g.invites.map((x) => h("div", { class: "card row" }, face(x.from),
      h("div", { class: "grow" }, h("div", { class: "who" }, x.name), h("div", { class: "at" }, `${x.from.name} invited you`)),
      h("div", { class: "end" }, h("button", { class: "btn", onclick: answer(x.id, true) }, "Join"), h("button", { class: "btn quiet", onclick: answer(x.id, false) }, "Not now"))))],
    group("They asked to be friends", f.incoming, "incoming"),
    group("Your friends", f.friends, "friends"),
    group("You asked", f.requested, "requested"),
    !f.incoming.length && !f.friends.length && !f.requested.length && h("p", { class: "caught" }, "No friends here yet. Search for someone you know."),
    h("h2", {}, "Your groups"),
    h("div", { class: "card stack" }, g.groups.map((x) => h("a", { class: "who grouplink", href: `#/g/${x.id}` }, x.name, x.quiet && h("span", { class: "at" }, " \u00b7 hidden from Home"))), start),
    h("h2", {}, "Coming up"), ev.events.map(eventRow), h("div", {}, h("a", { class: "btn quiet", href: "#/e/new" }, "Plan something")),
    h("h2", {}, "Invite someone"), inviteBox(), openLinks);
}

// ---------- events ----------
const when = (t) => new Date(t).toLocaleString(undefined, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
const eventRow = (e) => h("a", { class: `card row news ${e.answer === null ? "fresh" : ""}`, href: `#/e/${e.id}` },
  h("div", { class: "datebox", "aria-hidden": "true" }, h("b", {}, new Date(e.at).getDate()), new Date(e.at).toLocaleString(undefined, { month: "short" })),
  h("div", { class: "grow" }, h("div", { class: "who" }, e.title), h("div", { class: "at quote" }, [when(e.at), e.place].filter(Boolean).join(" \u00b7 ")),
    h("div", { class: "at" }, e.mine ? "You're hosting" : e.answer === null ? `${e.host.name} invited you` : { yes: "You're going", maybe: "You said maybe", no: "You can't make it" }[e.answer])));
async function eventPage(id) {
  const e = await api("GET", `/events/${id}`);
  const slot = h("div", {});
  const reply = (answer, label) => h("button", { class: `btn ${e.answer === answer ? "" : "quiet"}`, "aria-pressed": String(e.answer === answer), onclick: act(async () => { await api("POST", `/events/${id}/answer`, { answer }); route(); }) }, label);
  const names = (title, list) => list.length > 0 && h("div", { class: "stack" }, h("h2", {}, title), h("div", { class: "chips" }, list.map((p) => h("div", { class: "chip" }, face(p, "small"), h("a", { href: `#/u/${p.handle}` }, p.handle === me.handle ? "You" : p.name)))));
  return shell("friends",
    h("section", { class: "card stack grouphead" },
      h("div", { class: "row" }, h("div", { class: "datebox big", "aria-hidden": "true" }, h("b", {}, new Date(e.at).getDate()), new Date(e.at).toLocaleString(undefined, { month: "short" })),
        h("div", { class: "grow" }, h("h1", {}, e.title), h("div", { class: "at" }, when(e.at)), e.place && h("div", { class: "at" }, e.place))),
      e.note && h("p", { class: "body" }, rich(e.note)),
      h("div", { class: "at" }, "Hosted by ", h("a", { href: `#/u/${e.host.handle}` }, e.mine ? "you" : e.host.name), e.group && [" for ", h("a", { href: `#/g/${e.group.id}` }, e.group.name)]),
      h("div", {}, h("button", { class: "link", type: "button", onclick: () => {
        const url = URL.createObjectURL(new Blob([ics(e)], { type: "text/calendar" }));
        h("a", { href: url, download: `${e.title.replace(/[^\w ]+/g, "").trim() || "event"}.ics` }).click(); setTimeout(() => URL.revokeObjectURL(url), 10000);
      } }, "Add to calendar")),
      e.mine
        ? h("div", { class: "end wrap" }, h("a", { class: "link", href: `#/e/edit/${e.id}` }, "Change it"),
            h("button", { class: "link", onclick: act(async () => { if (confirm(`Cancel ${e.title}? It disappears for everyone.`)) { await api("DELETE", `/events/${id}`); location.hash = "#/friends"; } }) }, "Cancel event"))
        : [h("div", { class: "end wrap center" }, reply("yes", "Going"), reply("maybe", "Maybe"), reply("no", "Can't make it")), h("div", { class: "end" }, reportLink({ kind: "event", id: e.id }, slot)), slot]),
    h("section", { class: "card stack" }, names("Going", [e.host, ...e.going]), names("Maybe", e.maybe), names("Can't make it", e.cant), names("Haven't said", e.waiting)));
}
// New event, or changing one. `forGroup` is a group id when started from a group's page.
async function eventForm(editing, forGroup) {
  const old = editing ? await api("GET", `/events/${editing}`) : null;
  const [{ friends: pals }, { groups }] = editing ? [{ friends: [] }, { groups: [] }] : await Promise.all([api("GET", "/friends"), api("GET", "/groups")]);
  const local = (t) => new Date(t - new Date(t).getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  const err = h("p", { class: "error", role: "alert" });
  const whom = h("select", { name: "group", "aria-label": "Who is it for" }, h("option", { value: "" }, "Friends I pick"), groups.map((g) => h("option", { value: g.id, selected: String(g.id) === String(forGroup) }, `Everyone in ${g.name}`)));
  const boxes = h("div", { class: "chips" }, pals.map((p) => h("label", { class: "chip check" }, h("input", { type: "checkbox", name: "guest", value: p.handle }), p.name)));
  const sync = () => { boxes.hidden = whom.value !== ""; }; whom.addEventListener("change", sync); sync();
  return shell("friends", h("form", { class: "card stack", onsubmit: act(async (ev) => {
    const f = ev.target, body = { title: f.title.value, place: f.place.value, note: f.note.value, at: new Date(f.at.value).getTime() };
    try {
      const made = editing ? await api("PUT", `/events/${editing}`, body)
        : await api("POST", "/events", { ...body, ...(whom.value ? { group: Number(whom.value) } : { guests: [...f.querySelectorAll("[name=guest]:checked")].map((x) => x.value) }) });
      location.hash = `#/e/${made.id}`;
    } catch (x) { err.textContent = x.message; }
  }) },
    h("h3", {}, editing ? "Change the plan" : "Plan something"),
    h("label", {}, "What is it?", h("input", { name: "title", required: true, maxlength: 80, value: old?.title ?? "", placeholder: "Potluck, hike, birthday" })),
    h("label", {}, "When?", h("input", { name: "at", type: "datetime-local", required: true, value: local(old?.at ?? Date.now() + 86400000) })),
    h("label", {}, "Where? (optional)", h("input", { name: "place", maxlength: 120, value: old?.place ?? "" })),
    h("label", {}, "Anything to know? (optional)", h("textarea", { name: "note", maxlength: 1000 }, old?.note ?? "")),
    !editing && h("label", {}, "Who's invited?", whom), !editing && boxes,
    !editing && !pals.length && !groups.length && h("p", { class: "note" }, "You need a friend or a group to invite first."),
    err, h("div", { class: "end" }, h("a", { class: "btn quiet", href: editing ? `#/e/${editing}` : "#/friends" }, "Cancel"), h("button", { class: "btn" }, editing ? "Save" : "Invite them"))));
}

// ---------- a group ----------
async function groupPage(id) {
  const g = await api("GET", `/groups/${id}`);
  const pals = (await api("GET", "/friends")).friends.filter((p) => ![...g.members, ...g.invited].some((m) => m.handle === p.handle));
  const pick = h("select", { "aria-label": "Invite a friend" }, h("option", { value: "" }, "Invite a friend"), pals.map((p) => h("option", { value: p.handle }, p.name)));
  pick.addEventListener("change", act(async () => { if (pick.value) { await api("POST", `/groups/${id}/members/${pick.value}`); route(); } }));
  const leave = act(async () => {
    if (!confirm(g.mine && g.members.length > 1 ? `Leave ${g.name}? It passes to whoever has been in longest.` : g.members.length > 1 ? `Leave ${g.name}?` : `You're the last one here. Leaving closes ${g.name} and deletes its posts.`)) return;
    await api("DELETE", `/groups/${id}/members/${me.handle}`); location.hash = "#/friends";
  });
  const rename = act(async () => { const name = prompt("New name for this group", g.name); if (name && name.trim() && name !== g.name) { await api("PUT", `/groups/${id}`, { name }); route(); } });
  const close = act(async () => { if (confirm(`Close ${g.name}? Every post in it is deleted for everyone. This can't be undone.`)) { await api("DELETE", `/groups/${id}`); location.hash = "#/friends"; } });
  const person = (p, state) => h("div", { class: "chip" }, face(p, "small"), h("a", { href: `#/u/${p.handle}` }, p.handle === me.handle ? "You" : p.name), state && h("span", { class: "at" }, state),
    g.mine && p.handle !== me.handle && !state && h("button", { class: "link", "aria-label": `Take ${p.name} out of the group`, onclick: act(async () => { if (confirm(`Take ${p.name} out of ${g.name}?`)) { await api("DELETE", `/groups/${id}/members/${p.handle}`); route(); } }) }, "Remove"));
  const list = h("div", { class: "stack" }, g.posts.map((p) => postCard(p, route)));
  let last = g.posts.at(-1)?.id;
  const older = g.more && h("button", { class: "btn quiet", onclick: act(async (e) => {
    const next = await api("GET", `/groups/${id}?before=${last}`); list.append(...next.posts.map((p) => postCard(p, route))); last = next.posts.at(-1)?.id ?? last; if (!next.more) e.target.remove();
  }) }, "Older posts");
  return shell("friends",
    h("section", { class: "card stack grouphead" }, h("h1", {}, g.name),
      h("div", { class: "chips" }, g.members.map((p) => person(p, g.owner?.handle === p.handle && g.members.length > 1 ? "started it" : "")), g.invited.map((p) => person(p, "invited"))),
      h("div", { class: "end wrap" }, pals.length > 0 && pick, h("a", { class: "link", href: `#/e/new/${g.id}` }, "Plan something"), h("button", { class: "link", "aria-pressed": String(!!g.quiet), title: "Keeps this group's posts out of Home. Nobody is told.", onclick: act(async () => { await api(g.quiet ? "DELETE" : "PUT", `/groups/${id}/quiet`); route(); }) }, g.quiet ? "Show in Home" : "Hide from Home"),
        g.mine && h("button", { class: "link", onclick: rename }, "Rename"), g.mine && h("button", { class: "link", onclick: close }, "Close group"), h("button", { class: "link", onclick: leave }, "Leave"))),
    composer({ id: g.id, name: g.name }),
    g.posts.length ? [list, older] : h("p", { class: "caught" }, "Nothing here yet. Say the first thing."));
}

// ---------- chat ----------
async function chats() {
  const { threads } = await api("GET", "/messages");
  return shell("chat", threads.length
    ? threads.map((t) => h("a", { class: `card row news ${t.fresh ? "fresh" : ""}`, href: `#/chat/${t.with.handle}` }, face(t.with),
        h("div", { class: "grow" }, h("div", { class: "who" }, t.with.name), h("div", { class: "at quote" }, `${t.mine ? "You: " : ""}${t.words}`)), h("div", { class: "at" }, ago(t.at))))
    : h("div", { class: "card empty" }, h("h3", {}, "No messages yet."), h("p", {}, "Open a friend's page and press Message."), h("a", { class: "btn", href: "#/friends" }, "Your friends")));
}
async function chat(handle) {
  const t = await api("GET", `/messages/${encodeURIComponent(handle)}`);
  const slot = h("div", {});
  const bubble = (m) => h("div", { class: `msg ${m.mine ? "mine" : ""}` }, h("div", { class: "said" },
      m.post !== undefined && (m.post
        ? h("a", { class: "card passed", href: `#/p/${m.post.id}` }, h("div", { class: "row" }, face(m.post.author, "small"), h("span", { class: "who" }, m.post.author.name)),
            m.post.photo && h("div", { class: "photo sent" }, pic(m.post.photo)), m.post.words && h("p", { class: "quote" }, m.post.words))
        : h("div", { class: "card passed at" }, "A post that isn't here any more.")),
      m.photo && h("button", { class: "photo sent", "aria-label": "Open photo", onclick: () => viewer([m.photo], 0) }, pic(m.photo)),
      m.body && h("div", { class: "bubble", title: new Date(m.at).toLocaleString() }, rich(m.body), m.edited && h("span", { class: "edited" }, " \u00b7 edited"))),
    m.mine && m.body && h("button", { class: "link", "aria-label": "Edit message", onclick: (e) => {
      const fix = h("input", { name: "fix", value: m.body, maxlength: 2000, "aria-label": "Edit your message" });
      e.target.closest(".msg").replaceChildren(h("form", { class: "reply-box grow", onsubmit: act(async () => { if (!fix.value.trim()) return; await api("PUT", `/messages/${handle}/${m.id}`, { body: fix.value }); chat.keep = true; route(); }) },
        fix, h("button", { class: "btn quiet" }, "Save"), h("button", { class: "link", type: "button", onclick: () => { chat.keep = true; route(); } }, "Cancel")));
      fix.focus();
    } }, "Edit"),
    m.mine ? h("button", { class: "link", "aria-label": "Delete message", onclick: act(async () => { await api("DELETE", `/messages/${handle}/${m.id}`); route(); }) }, "Delete")
      : reportLink({ kind: "message", id: m.id }, slot));
  const list = h("div", { class: "msgs" }, t.messages.length ? t.messages.map(bubble) : h("p", { class: "caught" }, `Say hello to ${t.with.name.split(" ")[0]}.`));
  let oldest = t.messages[0]?.id;
  const older = t.more && h("button", { class: "btn quiet", onclick: act(async (e) => {
    const next = await api("GET", `/messages/${handle}?before=${oldest}`);
    list.prepend(...next.messages.map(bubble)); oldest = next.messages[0]?.id ?? oldest; if (!next.more) e.target.remove();
  }) }, "Older messages");
  const box = h("input", { name: "body", placeholder: `Message ${t.with.name.split(" ")[0]}`, maxlength: 2000, autocomplete: "off", "aria-label": "Write a message" });
  const unsent = chatDraftKey(me.handle, handle);
  box.value = readDraft(localStorage, unsent);
  box.addEventListener("input", () => saveDraft(localStorage, unsent, box.value));
  let held = null; // a photo picked and not sent yet
  const tray = h("div", { class: "tray" });
  const drawTray = () => tray.replaceChildren(...(held ? [h("div", { class: "thumb" }, h("img", { src: held.url, alt: "" }),
    h("button", { class: "link", type: "button", "aria-label": "Take out the photo", onclick: () => { URL.revokeObjectURL(held.url); held = null; drawTray(); } }, "Remove"))] : []));
  const chooser = h("input", { type: "file", accept: "image/*", hidden: true, "aria-label": "Choose a photo", onchange: async () => {
    try { if (chooser.files[0]) { const blob = await shrink(chooser.files[0], 1600); if (held) URL.revokeObjectURL(held.url); held = { blob, url: URL.createObjectURL(blob) }; drawTray(); } } catch (e) { say(e.message); }
    chooser.value = "";
  } });
  let finding = false;
  const findBox = h("input", { name: "q", type: "search", placeholder: "Find in this chat", maxlength: 100, autocomplete: "off", "aria-label": "Find in this chat" });
  const finder = h("form", { class: "reply-box find", hidden: true, onsubmit: act(async () => {
    const q = findBox.value.trim(); if (!q) return;
    const found = await api("GET", `/messages/${handle}?q=${encodeURIComponent(q)}`);
    finding = true; if (older) older.hidden = true;
    list.replaceChildren(...(found.messages.length ? found.messages.map(bubble) : [h("p", { class: "caught" }, `Nothing with "${q}" in this chat.`)]));
  }) }, findBox, h("button", { class: "btn quiet" }, "Find"), h("button", { class: "link", type: "button", onclick: () => { chat.keep = true; route(); } }, "Done"));
  const view = shell("chat",
    h("div", { class: "card row" }, face(t.with), h("div", { class: "grow" }, h("a", { class: "who", href: `#/u/${t.with.handle}` }, t.with.name), h("div", { class: "at" }, "Only the two of you see this.")),
      h("button", { class: "link", type: "button", onclick: () => { finder.hidden = false; findBox.focus(); } }, "Find")),
    finder, older, list, slot,
    h("form", { class: "reply-box send", onsubmit: act(async () => {
      if (!box.value.trim() && !held) return;
      await api("POST", `/messages/${handle}`, { body: box.value, ...(held && { photo: await upload(held.blob) }) }); saveDraft(localStorage, unsent, ""); chat.keep = true; route();
    }) }, tray, chooser, h("button", { class: "btn quiet", type: "button", "aria-label": "Add a photo", onclick: () => chooser.click() }, "Photo"), box, h("button", { class: "btn" }, "Send")));
  // while this thread is open, look for new messages now and then
  clearInterval(chat.timer);
  chat.timer = setInterval(async () => {
    if (location.hash !== `#/chat/${handle}`) return clearInterval(chat.timer);
    if (document.hidden || document.activeElement === box && box.value || held || slot.firstChild || finding || !finder.hidden) return;
    const now = await api("GET", `/messages/${encodeURIComponent(handle)}`).catch(() => null);
    if (now && now.messages.at(-1)?.id !== t.messages.at(-1)?.id) { chat.keep = true; route(); }
  }, 8000);
  return view;
}

async function photosPage(handle) {
  const p = await api("GET", `/members/${encodeURIComponent(handle)}/photos`);
  const first = p.name.split(" ")[0];
  return shell(p.relation === "self" ? "me" : "friends",
    h("div", { class: "card row" }, face(p), h("div", { class: "grow" }, h("a", { class: "who", href: `#/u/${p.handle}` }, p.name), h("div", { class: "at" }, "Photos"))),
    p.photos.length ? h("div", { class: "grid" }, p.photos.map((id, n) => h("button", { class: "photo", "aria-label": `Open photo ${n + 1}`, onclick: () => viewer(p.photos, n) }, pic(id))))
      : h("p", { class: "caught" }, p.relation === "self" ? "You haven't posted a photo yet." : p.relation === "friends" ? `${first} hasn't posted a photo yet.` : `Only ${first}'s friends see their photos.`));
}
async function profile(handle) {
  const p = await api("GET", `/members/${encodeURIComponent(handle)}`);
  const mine = p.relation === "self";
  const chooseFace = h("input", { type: "file", accept: "image/*", hidden: true, "aria-label": "Choose a picture of you", onchange: async () => {
    try { me = { ...(await api("PUT", "/me", { face: await upload(await shrink(chooseFace.files[0], 400, true)) })), staff: me.staff }; route(); } catch (e) { say(e.message); }
  } });
  const edit = () => {
    const err = h("p", { class: "error", role: "alert" });
    head.replaceChildren(h("form", { class: "stack", onsubmit: act(async (e) => {
      try {
        const f = e.target, day = f.month.value && f.day.value ? `${f.month.value}-${f.day.value}` : null;
        if (!!f.month.value !== !!f.day.value) throw new Error("Pick both a month and a day, or neither.");
        me = { ...me, ...(await api("PUT", "/me", { name: f.name.value, bio: f.bio.value, town: f.town.value })) };
        if (day !== (p.birthday ?? null)) await api("PUT", "/me/birthday", { day });
        route();
      } catch (x) { err.textContent = x.message; }
    }) },
      h("div", { class: "end center" }, h("button", { class: "btn quiet", type: "button", onclick: () => chooseFace.click() }, p.face ? "Change picture" : "Add a picture"),
        p.face && h("button", { class: "link", type: "button", onclick: act(async () => { me = { ...(await api("PUT", "/me", { face: null })), staff: me.staff }; route(); }) }, "Remove picture"), chooseFace),
      h("label", {}, "Your name", h("input", { name: "name", value: p.name, required: true, maxlength: 60 })),
      h("label", {}, "About you", h("textarea", { name: "bio", maxlength: 300 }, p.bio)),
      h("label", {}, "Where you live (optional)", h("input", { name: "town", value: p.town ?? "", maxlength: 60, placeholder: "A town or a neighbourhood. Only friends see it." })),
      h("label", {}, "Birthday (optional)", h("div", { class: "pair" },
        h("select", { name: "month", "aria-label": "Birthday month" }, h("option", { value: "" }, "Not shared"), MONTHS.map((m, i) => h("option", { value: String(i + 1).padStart(2, "0"), selected: p.birthday?.slice(0, 2) === String(i + 1).padStart(2, "0") }, m))),
        h("select", { name: "day", "aria-label": "Birthday day" }, h("option", { value: "" }, "Day"), Array.from({ length: 31 }, (_, i) => h("option", { value: String(i + 1).padStart(2, "0"), selected: p.birthday?.slice(3) === String(i + 1).padStart(2, "0") }, i + 1))))),
      h("p", { class: "note" }, "Only your friends see it, and only the day. Cove never asks the year."),
      err, h("div", { class: "end" }, h("button", { class: "btn quiet", type: "button", onclick: route }, "Cancel"), h("button", { class: "btn" }, "Save"))));
  };
  const slot = h("div", {});
  const block = act(async () => {
    if (!confirm(`Block ${p.name}? You won't see each other here at all, and you'll stop being friends.`)) return;
    await api("POST", `/blocks/${p.handle}`); location.hash = "#/";
  });
  const blocked = mine ? (await api("GET", "/blocks")).blocked : [];
  const head = h("section", { class: "card profile" }, face(p, "big"), h("h1", {}, p.name), h("div", { class: "at" }, `@${p.handle}`),
    p.bio && h("p", { class: "bio" }, p.bio),
    p.town && h("p", { class: "at" }, `Lives in ${p.town}`),
    p.since && h("p", { class: "at" }, `Friends since ${new Date(p.since).toLocaleDateString(undefined, { month: "long", year: "numeric" })}`),
    p.birthday && h("p", { class: "at" }, `Birthday: ${dayName(p.birthday)}`),
    (mine || p.relation === "friends") && h("a", { class: "link", href: `#/u/${p.handle}/photos` }, "Photos"),
    h("div", { class: "end" }, mine
      ? [h("a", { class: "btn quiet", href: "#/saved" }, "Saved"), h("button", { class: "btn quiet", onclick: edit }, "Edit profile"), h("button", { class: "btn quiet", onclick: leave }, "Sign out")]
      : [p.relation === "friends" && h("a", { class: "btn", href: `#/chat/${p.handle}` }, "Message"), friendButton(p, route),
          p.relation === "friends" && h("button", { class: "link", "aria-pressed": String(!!p.muted), title: "Muted friends stay friends. Their posts just stay out of your feed, and they aren't told.", onclick: act(async () => { await api(p.muted ? "DELETE" : "PUT", `/mutes/${p.handle}`); route(); }) }, p.muted ? "Unmute" : "Mute")]),
    !mine && h("div", { class: "end" }, h("button", { class: "link", onclick: block }, "Block"), reportLink({ kind: "member", handle: p.handle }, slot)),
    mine && h("div", { class: "end" },
      h("button", { class: "link", onclick: act(async () => {
        const file = new Blob([JSON.stringify(await api("GET", "/me/export"), null, 2)], { type: "application/json" });
        const a = h("a", { href: URL.createObjectURL(file), download: `cove-${p.handle}.json` });
        document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      }) }, "Download everything I wrote"),
      h("button", { class: "link", onclick: act(async () => {
        if (!confirm("Delete your Cove account? Every post, reply and like of yours is erased for good, and your friends list with it. This can't be undone.")) return;
        await api("DELETE", "/me"); await leave();
      }) }, "Delete my account")),
    slot);
  const open = mine || p.relation === "friends";
  return shell(mine ? "me" : null, head,
    blocked.length > 0 && [h("h2", {}, "People you blocked"), blocked.map((b) => h("div", { class: "card row" }, face(b),
      h("div", { class: "grow" }, h("span", { class: "who" }, b.name), h("div", { class: "at" }, `@${b.handle}`)),
      h("div", { class: "end" }, h("button", { class: "btn quiet", onclick: act(async () => { await api("DELETE", `/blocks/${b.handle}`); route(); }) }, "Unblock"))))],
    open ? (p.posts.length ? p.posts.map((x) => postCard(x, route)) : h("p", { class: "caught" }, mine ? "You haven't posted yet." : `${p.name} hasn't posted yet.`))
      : h("p", { class: "caught" }, `Only friends see what ${p.name.split(" ")[0]} posts.`));
}

// ---------- news ----------
async function news() {
  const { items } = await api("GET", "/news");
  if (items.some((i) => i.fresh)) { api("POST", "/news/seen").catch(() => {}); shell.fresh = false; }
  const line = { like: "liked your post", reply: "replied to your post", yes: "said yes. You're friends now.", pick: "answered your poll", mention: "mentioned you", moved: "changed the time or place", "rsvp-yes": "is coming", "rsvp-maybe": "might come", "rsvp-no": "can't make it" };
  return shell("news", items.length
    ? items.map((i) => h("a", { class: `card row news ${i.fresh ? "fresh" : ""}`, href: i.event ? `#/e/${i.event}` : i.kind === "yes" || !i.post ? `#/u/${i.who.handle}` : `#/p/${i.post}` }, face(i.who),
        h("div", { class: "grow" }, h("div", {}, h("span", { class: "who" }, i.who.name), ` ${line[i.kind]}`), i.words && h("div", { class: "at quote" }, i.words), h("div", { class: "at" }, ago(i.at)))))
    : h("div", { class: "card empty" }, h("h3", {}, "Nothing new."), h("p", {}, "When a friend likes or replies to something you wrote, it shows up here.")));
}

// ---------- reading room (staff) ----------
async function reports() {
  const { reports } = await api("GET", "/reports");
  const why = Object.fromEntries(REASONS);
  const decide = (r, action, label, ask) => h("button", { class: `btn ${action === "dismiss" ? "quiet" : action === "expel" ? "danger" : ""}`, onclick: act(async () => {
    if (ask && !confirm(ask)) return;
    await api("POST", `/reports/${r.id}`, { action }); route();
  }) }, label);
  return shell("reports", h("h2", {}, "Reports waiting for you"),
    reports.length ? reports.map((r) => h("article", { class: "card stack" },
      h("div", {}, h("span", { class: "who" }, why[r.reason]), h("div", { class: "at" }, `${r.from.name} reported ${r.kind === "member" ? "" : `a ${r.kind} by `}${r.about ? r.about.name : "someone who has left"} · ${ago(r.at)}`)),
      r.note && h("p", { class: "note" }, `"${r.note}"`),
      (r.words || (r.words == null && r.kind !== "member")) && h("p", { class: "bubble" }, r.words || "Its author already deleted it."),
      r.photos && h("div", { class: `photos n${Math.min(r.photos.length, 4)}` }, r.photos.map((id, n) => h("button", { class: "photo", "aria-label": `Open reported photo ${n + 1}`, onclick: () => viewer(r.photos, n) }, pic(id)))),
      h("div", { class: "end wrap" }, decide(r, "dismiss", "Nothing wrong"),
        r.kind !== "member" && r.words != null && decide(r, "remove", `Remove the ${r.kind}`),
        r.about && decide(r, "pause", "Pause a week"),
        r.about && decide(r, "expel", "Remove account", `Remove ${r.about.name}'s account and everything they wrote? This can't be undone.`))))
      : h("p", { class: "caught" }, "Nothing waiting."));
}

async function leave() { for (const u of photoUrls.values()) u.then(URL.revokeObjectURL, () => {}); photoUrls.clear(); clearDrafts(localStorage); delete localStorage.coveDev; await sb.auth.signOut?.(); me = null; door(); }

// ---------- routing ----------
async function route() {
  if (!me) return;
  const [, page, arg, extra] = location.hash.split("/");
  try {
    const [asks, fresh, mail, circles, plans] = await Promise.all([api("GET", "/friends"), api("GET", "/news"), api("GET", "/messages"), api("GET", "/groups"), api("GET", "/events")]);
    shell.waiting = asks.incoming.length > 0 || circles.invites.length > 0 || plans.asking; shell.fresh = fresh.fresh; shell.unread = mail.fresh && !(page === "chat" && arg);
    const view = page === "friends" || page === "find" ? await friends() : page === "news" ? await news() : page === "saved" ? await saved() : page === "p" && arg ? await postPage(arg) : page === "send" && arg ? await sendPost(arg) : page === "chat" ? (arg ? await chat(arg) : await chats()) : page === "i" && arg ? await invitePage(arg) : page === "g" && arg ? await groupPage(arg) : page === "e" && arg ? (arg === "new" ? await eventForm(null, extra) : arg === "edit" ? await eventForm(extra) : await eventPage(arg)) : page === "reports" && me.staff ? await reports() : page === "u" && arg ? (extra === "photos" ? await photosPage(arg) : await profile(arg)) : await home();
    const y = scrollY;
    app.replaceChildren(view);
    scrollTo(0, page === "chat" && arg ? document.body.scrollHeight : route.last === location.hash ? y : 0);
    if (page === "chat" && arg) document.querySelector(".send input")?.focus();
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
    me = who;
    if (sessionStorage.coveInvite && !location.hash.startsWith("#/i/")) location.hash = `#/i/${sessionStorage.coveInvite}`; // came in by a link, then signed up
    route();
  } catch (e) { if (e.status === 401) { delete localStorage.coveDev; await sb.auth.signOut?.(); } door(); if (e.status === 503) app.querySelector(".door .error").textContent = e.message; }
}
if (/^#\/i\/[0-9a-f]{32}$/.test(location.hash)) sessionStorage.coveInvite = location.hash.slice(4); // keep it through sign-in
addEventListener("hashchange", route);
start();
if ("serviceWorker" in navigator && location.hostname !== "localhost") navigator.serviceWorker.register("/sw.js").catch(() => {}); // not in dev, where a kept copy only gets in the way
