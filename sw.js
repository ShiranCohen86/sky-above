// שירות רקע: שומר את קבצי האפליקציה לפתיחה מהירה, ומטפל בהתראות
const CACHE = "sky-v16";
const SHELL = ["./", "index.html", "style.css", "app.js", "data.js", "cats.js", "config.js", "manifest.webmanifest", "icons/icon-192.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); return r; }).catch(() => caches.match(e.request)));
});
// פוש מהשרת (שלב הבא): {title, body, hex}
self.addEventListener("push", e => {
  let d = {}; try { d = e.data.json(); } catch {}
  e.waitUntil(self.registration.showNotification(d.title || "מטוס מתקרב", { body: d.body || "", tag: d.hex || "test", renotify: true, vibrate: [300, 150, 300], timestamp: Date.now(), dir: "auto", icon: "icons/icon-192.png", badge: "icons/icon-192.png", data: { hex: d.hex } }));
});
self.addEventListener("notificationclick", e => {
  e.notification.close();
  const hex = e.notification.data?.hex;
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(cs => {
    for (const c of cs) { c.postMessage({ hex }); return c.focus(); }
    return self.clients.openWindow("./" + (hex ? "?focus=" + hex : ""));
  }));
});
