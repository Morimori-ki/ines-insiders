// Offline support: the app opens without a connection. Pages and config are fetched fresh when online
// (so offer updates arrive), and served from the cache when offline.
const PREFIX = "cash-rebate-", CACHE = PREFIX + "202612261557"; // each app served from this address cleans up only its own copies
const SHELL = ["./", "./index.html", "./config.js", "./manifest.webmanifest", "./icons/icon-192-bird.png", "./icons/icon-512-bird.png", "./icons/apple-touch-icon-bird.png", "./vendor/supabase.js"];
const EXTRA = [];
// A file that fails to download (e.g. the sync library on a slow connection) must never stop the app installing.
self.addEventListener("install", (e) => { e.waitUntil(caches.open(CACHE).then((c) => Promise.all([...SHELL, ...EXTRA].map((u) => c.add(new Request(u, { cache: "no-cache" })).catch(() => {}))) ).then(() => self.skipWaiting())); });
self.addEventListener("activate", (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.hostname.endsWith("supabase.co")) return; // data calls always go to the network
  // "no-cache" asks the server whether the page changed, so a release shows at once instead of up to 10 minutes later.
  e.respondWith((e.request.mode === "navigate" ? fetch(e.request.url, { cache: "no-cache" }) : fetch(e.request)).then((r) => { if (r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); } return r; })
    .catch(() => caches.open(CACHE).then((c) => c.match(e.request, { ignoreSearch: true }).then((r) => r || (e.request.mode === "navigate" ? c.match("./index.html") : Response.error())))));
});
