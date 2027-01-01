// Lets Cove open from the home screen with no signal. It keeps the page itself and nothing else:
// never posts, people, photos or anything from /api, so nothing private sits in a cache.
const SHELL = "cove-shell-6";
const FILES = ["/", "/app.css", "/app.js", "/spark.js", "/links.js", "/draft.js", "/ics.js", "/mark.svg"];
self.addEventListener("install", (e) => e.waitUntil(caches.open(SHELL).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== SHELL).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin || url.pathname.startsWith("/api/")) return; // straight to the network
  if (e.request.mode === "navigate" && url.pathname !== "/") return; // the rules and privacy pages must never be kept as the app
  const key = e.request.mode === "navigate" ? "/" : url.pathname;
  if (!FILES.includes(key)) return;
  // newest first: the network when there is one, the kept copy when there isn't
  e.respondWith(fetch(e.request).then((r) => { if (r.ok) caches.open(SHELL).then((c) => c.put(key, r.clone())); return r.clone(); }).catch(() => caches.match(key)));
});
