// שירות רקע: שומר את קבצי האפליקציה לפתיחה מהירה, ומטפל בהתראות
const CACHE = "sky-fa3fc9947b";
const SHELL = ["./", "index.html", "lang.js", "style.css", "app.js", "data.js", "cats.js", "changelog.js", "config.js", "manifest.webmanifest", "privacy.html", "privacy.js", "icons/icon-192.png", "icons/icon-512.png", "icons/icon-maskable-512.png", "icons/apple-touch-icon.png"];
// רק קבצי ה-shell נשמרים במטמון. כל השאר (מנהל, פוש, תגובות, API) עובר לרשת בלי מטמון,
// כדי שתגובות פרטיות או שגיאות לא יישמרו במכשיר.
const SHELL_PATHS = new Set(SHELL.map(p => p === "./" ? "" : p));
// ליבה אטומית, אייקונים בנפרד: כשל אייקון אחד לא מפיל את כל ההתקנה
const CORE = SHELL.filter(p => !p.startsWith("icons/")), ICONS = SHELL.filter(p => p.startsWith("icons/"));
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(async c => {
  await c.addAll(CORE.map(p => new Request(p, { cache: "reload" }))); // לא shell מעורב מגרסאות
  await Promise.allSettled(ICONS.map(p => c.add(new Request(p, { cache: "reload" }))));
}).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== "sky-recent").map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  const scope = new URL(self.registration.scope).pathname;
  const rel = u.pathname.startsWith(scope) ? u.pathname.slice(scope.length) : u.pathname.replace(/^\//, "");
  const page = rel === "" || rel === "index.html";
  if (!page && !SHELL_PATHS.has(rel)) return;
  // בדיקת גרסה חייבת להגיע לרשת, לא למטמון הישן
  if (u.searchParams.has("nocache") || e.request.cache === "no-store" || e.request.cache === "reload") return;
  // ניווט לאפליקציה (גם עם ?focus= או ?demo=) נשמר תמיד כ-index.html, בלי וריאציות query במטמון
  const key = page ? "index.html" : rel;
  // פתיחה מהירה: מהמטמון קודם אם יש, ובמקביל מרעננים מהרשת לפעם הבאה.
  // תשובות שגיאה לא נשמרות אף פעם.
  const fresh = fetch(e.request).then(r => {
    if (r.ok) { const c = r.clone(); return caches.open(CACHE).then(x => x.put(key, c)).then(() => r); }
    return r;
  });
  e.waitUntil(fresh.catch(() => {}));
  e.respondWith(caches.open(CACHE).then(c => c.match(key)).then(cached => cached || fresh)); // רק המטמון הנוכחי
});
// פוש מהשרת: {title, body, hex, icon?, image?} — icon/image הם תמונת המטוס עצמו כשיש
self.addEventListener("push", e => {
  let d = {}; try { d = e.data.json(); } catch {}
  // היסטוריית התראות גם מהפוש כשהאפליקציה סגורה: נשמר ב-cache, האפליקציה ממזגת בפתיחה
  if (d.hex) e.waitUntil((async () => {
    try {
      const c = await caches.open("sky-recent");
      const old = await c.match("recent").then(r => r ? r.json() : []).catch(() => []);
      const list = [{ hex: d.hex, name: d.ctx?.name || d.title || "", type: d.ctx?.type || "", cat: d.ctx?.cat || "", at: d.ctx?.at || Date.now(), km: d.ctx?.km, cpaKm: d.ctx?.cpaKm, bearing: d.ctx?.bearing }, ...old].slice(0, 10);
      await c.put("recent", new Response(JSON.stringify(list), { headers: { "Content-Type": "application/json" } }));
    } catch {}
  })());
  e.waitUntil(self.registration.showNotification(d.title || "מטוס מתקרב", { body: d.body || "", tag: d.hex || "test", renotify: true, vibrate: [300, 150, 300], timestamp: Date.now(), dir: "auto", icon: d.icon || "icons/icon-192.png", ...(d.image ? { image: d.image } : {}), badge: "icons/icon-192.png", data: { hex: d.hex, ctx: d.ctx } }));
});
self.addEventListener("notificationclick", e => {
  e.notification.close();
  const hex = e.notification.data?.hex;
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(cs => {
    for (const c of cs) { c.postMessage({ hex, ctx: e.notification.data?.ctx }); return c.focus(); }
    return self.clients.openWindow("./" + (hex ? "?focus=" + hex : ""));
  }));
});
