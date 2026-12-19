// שירות רקע: שומר את קבצי האפליקציה לפתיחה מהירה, ומטפל בהתראות
const CACHE = "sky-57631500bd";
const SHELL = ["./", "index.html", "lang.js", "style.css", "app.js", "data.js", "cats.js", "changelog.js", "config.js", "manifest.webmanifest", "privacy.html", "privacy.js", "icons/icon-192.png", "icons/icon-512.png", "icons/icon-maskable-512.png", "icons/apple-touch-icon.png"];
// רק קבצי ה-shell נשמרים במטמון. כל השאר (מנהל, פוש, תגובות, API) עובר לרשת בלי מטמון,
// כדי שתגובות פרטיות או שגיאות לא יישמרו במכשיר.
const SHELL_PATHS = new Set(SHELL.map(p => p === "./" ? "" : p));
// ליבה אטומית, אייקונים בנפרד: כשל אייקון אחד לא מפיל את כל ההתקנה
const CORE = SHELL.filter(p => !p.startsWith("icons/")), ICONS = SHELL.filter(p => p.startsWith("icons/"));
// Cloudflare מפנה /index.html ו-/privacy.html ב-307. תשובה מופנית שנשמרה במטמון
// והוגשה לניווט מפילה אותו ב-ERR_FAILED (שוחזר ב-Chrome: הפתיחה הקרה הראשונה
// אחרי כל עדכון SW נכשלה). לכן שומרים ומגישים תמיד עותק נקי, לא מופנה.
async function clean(r) {
  if (!r.redirected) return r;
  const headers = new Headers(r.headers);
  headers.delete("content-encoding"); headers.delete("content-length");
  return new Response(await r.clone().arrayBuffer(), { status: r.status, headers });
}
async function precache(c, p) {
  const r = await fetch(new Request(p, { cache: "reload" })); // לא shell מעורב מגרסאות
  if (!r.ok) throw new Error(p + " " + r.status);
  await c.put(p, await clean(r));
}
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(async c => {
  // ליבה אטומית כמו addAll: קודם מורידים הכל, ורק אז שומרים
  const core = await Promise.all(CORE.map(async p => [p, await fetch(new Request(p, { cache: "reload" }))])); 
  for (const [p, r] of core) if (!r.ok) throw new Error(p + " " + r.status);
  for (const [p, r] of core) await c.put(p, await clean(r));
  await Promise.allSettled(ICONS.map(p => precache(c, p)));
}).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== "sky-recent").map(k => caches.delete(k)))).then(() => self.clients.claim())); });
// ספריית המפה (Leaflet) מגיעה מ-unpkg בכתובת עם גרסה קבועה, ולכן נשמרת אחרי הטעינה הראשונה:
// בלי זה האפליקציה לא עולה בלי רשת גם כשכל שאר הקבצים במטמון
const LEAFLET = /^https:\/\/unpkg\.com\/leaflet@1\.9\.4\/dist\/[\w./-]+$/;
// קבצים שנטענים רק כשצריך (אלבום, משוב, מצפן, לוח נתב"ג): לא בהורדה הראשונה,
// אבל אחרי פעם אחת נשמרים, כדי שיעבדו גם בלי רשת. קודם רשת, כדי שגרסה חדשה תגיע מיד
const LAZY = new Set(["more.js", "ideas.js", "pointer.js", "board.js"]);
async function keep(key, r) { if (r.ok) { const c = await caches.open(CACHE); await c.put(key, r.clone()); } return r; }
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET") return;
  if (LEAFLET.test(u.href)) {
    e.respondWith(caches.open(CACHE).then(c => c.match(u.href)).then(hit => hit || fetch(e.request).then(r => keep(u.href, r))));
    return;
  }
  if (u.origin !== location.origin) return;
  const scope = new URL(self.registration.scope).pathname;
  const rel = u.pathname.startsWith(scope) ? u.pathname.slice(scope.length) : u.pathname.replace(/^\//, "");
  if (LAZY.has(rel)) {
    e.respondWith(fetch(e.request).then(r => r.ok ? keep(rel, r) : r).catch(() => caches.open(CACHE).then(c => c.match(rel)).then(hit => hit || Response.error())));
    return;
  }
  const page = rel === "" || rel === "index.html";
  if (!page && !SHELL_PATHS.has(rel)) return;
  // בדיקת גרסה חייבת להגיע לרשת, לא למטמון הישן
  if (u.searchParams.has("nocache") || e.request.cache === "no-store" || e.request.cache === "reload") return;
  // ניווט לאפליקציה (גם עם ?focus= או ?demo=) נשמר תמיד כ-index.html, בלי וריאציות query במטמון
  const key = page ? "index.html" : rel;
  // פתיחה מהירה: מהמטמון קודם אם יש, ובמקביל מרעננים מהרשת לפעם הבאה.
  // תשובות שגיאה לא נשמרות אף פעם.
  // רענון רקע עם revalidation כפוי (no-cache), לא לפי כותרות שאולי חסרות
  const fresh = fetch(e.request.url, { cache: "no-cache", credentials: "same-origin" }).then(async r => {
    if (r.ok) { const x = await caches.open(CACHE); await x.put(key, await clean(r.clone())); }
    return clean(r);
  });
  e.waitUntil(fresh.catch(() => {}));
  e.respondWith(caches.open(CACHE).then(c => c.match(key)).then(async cached => cached ? clean(cached) : fresh)); // רק המטמון הנוכחי
});
// פוש מהשרת: {title, body, hex, icon?, badge?, image?} — image היא תמונת המטוס עצמו כשיש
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
  // סמל ההתראה הוא צורת כלי הטיס (icons/n-*.png), וסמל שורת המצב צללית לבנה שלו (icons/b-*.png).
  // אנדרואיד מצייר את סמל שורת המצב בצבע אחד, ולכן אייקון מלא נראה שם כריבוע לבן.
  const icon = /^icons\/n-[a-z]+\.png$/.test(d.icon || "") ? d.icon : /^https:\/\//.test(d.icon || "") ? d.icon : "icons/icon-192.png";
  const badge = /^icons\/b-[a-z]+\.png$/.test(d.badge || "") ? d.badge : "icons/b-jet.png";
  e.waitUntil(self.registration.showNotification(d.title || "מטוס מתקרב", { body: d.body || "", tag: d.tag || d.hex || "test", renotify: true, vibrate: [300, 150, 300], timestamp: Date.now(), dir: "auto", icon, ...(d.image ? { image: d.image } : {}), badge, data: { hex: d.hex, ctx: d.ctx, url: d.url === "admin.html" ? "admin.html" : "" } }));
});
// הדפדפן החליף את מינוי הפוש (פג תוקף/סובב): נרשמים מחדש לבד עם ההגדרות של הסנכרון האחרון,
// כדי שההתראות ימשיכו להגיע גם אם לא פותחים את האפליקציה. בלי העתק שמור (כיבוי/מחיקה) לא עושים כלום.
self.addEventListener("pushsubscriptionchange", e => {
  e.waitUntil((async () => {
    const saved = await (await caches.open("sky-recent")).match("push-sync").then(r => r ? r.json() : null).catch(() => null);
    if (!saved || typeof saved.url !== "string" || !/^https:\/\//.test(saved.url) || !saved.key || !saved.body) return;
    const raw = atob(saved.key.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - saved.key.length % 4) % 4));
    const sub = e.newSubscription || await self.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: Uint8Array.from(raw, c => c.charCodeAt(0)) });
    await fetch(saved.url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...saved.body, sub: sub.toJSON() }) });
  })().catch(() => {}));
});
self.addEventListener("notificationclick", e => {
  e.notification.close();
  // התראה על תגובה חדשה פותחת את דף המנהל (רק הדף הזה, לא כתובת שמגיעה מבחוץ)
  if (e.notification.data?.url === "admin.html") {
    e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(cs => {
      const open = cs.find(c => new URL(c.url).pathname.endsWith("/admin.html"));
      return open ? open.focus() : self.clients.openWindow("./admin.html"); // דף פתוח מתרענן לבד כשהוא חוזר למסך
    }));
    return;
  }
  const hex = e.notification.data?.hex;
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(cs => {
    for (const c of cs) { c.postMessage({ hex, ctx: e.notification.data?.ctx }); return c.focus(); }
    return self.clients.openWindow("./" + (hex ? "?focus=" + hex : ""));
  }));
});
