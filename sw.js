// Offline copy of the site. Pages, code and data always come fresh from the network when it is reachable; the saved copy
// is used only offline. Fonts and pictures are served from the saved copy. Nothing personal is stored here: scores and lists
// stay in the browser's own storage on this device.
const V = "kfupmer-75bcd26c13";
const CORE = [
  "/",
  "/css/style.css",
  "/data/data.json",
  "/manifest.webmanifest",
  "/assets/campus.svg",
  "/assets/campus-bg.svg",
  "/assets/logo.png",
  "/assets/favicon.png",
  "/assets/icon-192.png",
  "/fonts/ibm-plex-sans-arabic-arabic-400-normal.woff2",
  "/fonts/ibm-plex-sans-arabic-arabic-500-normal.woff2",
  "/fonts/ibm-plex-sans-arabic-arabic-700-normal.woff2",
  "/fonts/ibm-plex-sans-arabic-latin-400-normal.woff2",
  "/fonts/ibm-plex-sans-arabic-latin-500-normal.woff2",
  "/fonts/ibm-plex-sans-arabic-latin-700-normal.woff2",
  "/js/app.js",
  "/js/contribute.js",
  "/js/engine.js",
  "/js/fx.js",
  "/js/glyphs.js",
  "/js/machine.js",
  "/js/meta.js",
  "/js/net.js",
  "/js/pages/home.js",
  "/js/pages/list.js",
  "/js/pages/major.js",
  "/js/pages/majors.js",
  "/js/pages/method.js",
  "/js/pages/years.js",
  "/js/policy.js",
  "/js/ranges.js",
  "/js/score.js",
  "/js/sim.js",
  "/js/state.js",
  "/js/stats.js",
  "/js/ui.js",
  "/js/worker.js",
];
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(V).then((c) => c.addAll(CORE.map((u) => new Request(u, { cache: "reload" })))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith("kfupmer-") && k !== V).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.indexOf("/adminkfupmers2027") === 0) return; // the private admin page is never cached
  if (/^\/(fonts|assets)\//.test(url.pathname)) {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => { if (res.ok) { const copy = res.clone(); caches.open(V).then((c) => c.put(req, copy)); } return res; })));
    return;
  }
  e.respondWith(fetch(req).then((res) => {
    if (res.ok && res.type === "basic") { const copy = res.clone(); caches.open(V).then((c) => c.put(req.mode === "navigate" ? "/" : req, copy)); }
    return res;
  }).catch(() => caches.match(req.mode === "navigate" ? "/" : req, { ignoreSearch: true }).then((hit) => hit || Response.error())));
});
