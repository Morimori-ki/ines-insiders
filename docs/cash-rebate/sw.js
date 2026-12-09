// Offline support: the app opens without a connection. Pages and config are fetched fresh when online
// (so offer updates arrive), and served from the cache when offline.
const CACHE = "cash-rebate-202612090304";
const SHELL = ["./", "./index.html", "./config.js", "./manifest.webmanifest", "./icons/icon-192.png", "./icons/icon-512.png", "./icons/apple-touch-icon.png"];
const EXTRA = ["https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.min.js"];
// A file that fails to download (e.g. the sync library on a slow connection) must never stop the app installing.
self.addEventListener("install", (e) => { e.waitUntil(caches.open(CACHE).then((c) => Promise.all([...SHELL, ...EXTRA].map((u) => c.add(u).catch(() => {}))) ).then(() => self.skipWaiting())); });
self.addEventListener("activate", (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.hostname.endsWith("supabase.co")) return; // data calls always go to the network
  e.respondWith(fetch(e.request).then((r) => { if (r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); } return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r || caches.match("./index.html"))));
});
