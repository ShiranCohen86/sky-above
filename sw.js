// שירות רקע: שומר את קבצי האפליקציה לפתיחה מהירה, ומטפל בהתראות
// CACHE הוא גרסה אחת שלמה (hash תוכן ה-shell): נכתב רק בהתקנה, אטומית,
// ולא מתרענן קובץ-קובץ ברקע — רענון חלקי ערבב גרסאות באותו cache (ממצא 3).
// STATIC שורד עדכון גרסה: Leaflet (כתובת עם גרסה קבועה), קבצי lazy ואייקונים,
// כדי שעדכון לא ימחק ~327KB ופתיחה ראשונה אחריו בלי רשת לא תאבד מפה (ממצא 16).
const CACHE = "sky-df8141dfb6";
const VERSION = "2.63.2"; // נכתב ב-bump-cache מ-changelog.js; install מאמת תוכן (ממצא 11)
const STATIC = "sky-static", RECENT = "sky-recent";
const SHELL = ["./", "index.html", "lang.js", "style.css", "app.js", "data.js", "cats.js", "changelog.js", "config.js", "manifest.webmanifest", "privacy.html", "privacy.js", "terms.html", "terms.js", "icons/icon-192.png?v=2.56.0", "icons/icon-512.png?v=2.56.0", "icons/icon-maskable-512.png?v=2.56.0", "icons/apple-touch-icon.png?v=2.56.0"];
// צלליות סוג כלי הטיס להתראות: נטענות ברקע ל-STATIC כדי שהאייקון יהיה זמין גם בלי רשת
const NOTIF_ICONS = ["jet", "wide", "fighter", "prop", "heli"].flatMap(s => [`icons/n-${s}.png?v=2.56.0`, `icons/b-${s}.png?v=2.56.0`]).concat("dark.css", "ui8.css", "design.css", "lf.js", "vendor/leaflet.js", "vendor/leaflet.css", "fonts/rubik.css", ...[400, 500, 700].flatMap(w => [`fonts/rubik-hebrew-${w}-normal.woff2`, `fonts/rubik-latin-${w}-normal.woff2`])); // גופן מקומי (81)
// רק קבצי ה-shell נשמרים במטמון. כל השאר (מנהל, פוש, תגובות, API) עובר לרשת בלי מטמון,
// כדי שתגובות פרטיות או שגיאות לא יישמרו במכשיר.
const SHELL_PATHS = new Set(SHELL.map(p => p === "./" ? "" : p));
// ליבה אטומית, אייקונים בנפרד: כשל אייקון אחד לא מפיל את כל ההתקנה
const CORE = SHELL.filter(p => !p.startsWith("icons/")), ICONS = [...SHELL.filter(p => p.startsWith("icons/")), ...NOTIF_ICONS];
// Cloudflare מפנה /index.html ו-/privacy.html ב-307. תשובה מופנית שנשמרה במטמון
// והוגשה לניווט מפילה אותו ב-ERR_FAILED (שוחזר ב-Chrome: הפתיחה הקרה הראשונה
// אחרי כל עדכון SW נכשלה). לכן שומרים ומגישים תמיד עותק נקי, לא מופנה.
async function clean(r) {
  if (!r.redirected) return r;
  const headers = new Headers(r.headers);
  headers.delete("content-encoding"); headers.delete("content-length");
  return new Response(await r.clone().arrayBuffer(), { status: r.status, headers });
}
// ספריית המפה Leaflet מהעותק המקומי vendor/ נשמר ב-STATIC (דרך ICONS) לפתיחה בלי רשת.
// ה-regex נשאר רק לנדידת מטמונים ישנים מ-unpkg (גרסאות לפני 2.48.2)
const LEAFLET = /^https:\/\/unpkg\.com\/leaflet@1\.9\.4\/dist\/[\w./-]+$/;
// קבצים שנטענים רק כשצריך (אלבום, משוב, מצפן, לוח נתב"ג): לא בהורדה הראשונה,
// אבל אחרי פעם אחת נשמרים ב-STATIC, כדי שיעבדו גם בלי רשת וישרדו עדכון.
// קודם רשת, כדי שגרסה חדשה תגיע מיד כשהיא זמינה
const LAZY = new Set(["more.js", "extra.js", "ideas.js", "ideas2.js", "ideas3.js", "ideas4.js", "usage.js", "privacy-card.js", "ideas5.js", "ideas6.js", "ideas7.js", "sat.js", "pointer.js", "board.js", "voice.js", "cats2.js", "ui8.js", "back.js", "sentry.js", "clarity.js"]);
for (const f of ["sources.html", "sources.js", "now.js", "less.js", "towns.js", "fonts/fredoka-hebrew-wght-normal.woff2", "fonts/fredoka-latin-wght-normal.woff2"]) LAZY.add(f); // MKT-30: העיצוב החדש, נטען אחרי הטעינה הראשונה
// precache מצומצם (46): רק ה-lazy הראשונים שנטענים כמעט תמיד. השאר
// (ideas4/usage/pointer/board/voice, ~108KB) נטענים על דרישה ונשמרים
// ב-STATIC אחרי שימוש ראשון — התקנה/עדכון לא מורידים אותם מראש.
const PRELOAD_LAZY = ["ui8.js", "back.js", "now.js", "less.js", "sources.html", "sources.js"]; // PERF-01: ideas/more נטענים על דרישה/ב-idle, לא בהתקנה
const relOf = url => { const scope = new URL(self.registration.scope).pathname, p = new URL(url).pathname; return p.startsWith(scope) ? p.slice(scope.length) : p.replace(/^\//, ""); };
// מעבר מגרסה ישנה: Leaflet/lazy/אייקונים שישבו במטמון הגרסה הישן עוברים ל-STATIC
// לפני שה-activate מוחק אותו, כדי שהעדכון הראשון עם המבנה החדש לא יאבד אותם.
async function migrateStatic(st) {
  for (const name of await caches.keys()) {
    if (name === CACHE || name === STATIC || name === RECENT) continue;
    const old = await caches.open(name);
    for (const req of await old.keys()) {
      const url = typeof req === "string" ? req : req.url, rel = relOf(url);
      const key = LEAFLET.test(url) ? url : LAZY.has(rel) || (ICONS.includes(rel) && !rel.includes("icon-") && !rel.includes("apple-touch")) ? rel : null;
      if (!key || await st.match(key)) continue;
      const hit = await old.match(req);
      if (hit) await st.put(key, hit);
    }
  }
}
self.addEventListener("install", e => { e.waitUntil((async () => {
  const c = await caches.open(CACHE);
  // ליבה אטומית כמו addAll: קודם מורידים הכל (reload, לא shell מעורב מגרסאות), ורק אז שומרים.
  // timeout לכל קובץ: רשת תקועה לא תוקעת install לנצח והגרסה הישנה ממשיכה (ממצא 11).
  const fetchCore = p => fetch(new Request(p, { cache: "reload" }),
    { signal: AbortSignal.timeout ? AbortSignal.timeout(8000) : undefined });
  const core = await Promise.all(CORE.map(async p => [p, await fetchCore(p)]));
  // אימות גרסת תוכן: אם changelog מהרשת אינו הגרסה של ה-SW הזה (מרוץ פריסה/CDN),
  // לא מפעילים shell מעורב — ההתקנה נכשלת, הישנה ממשיכה לעבוד גם בלי רשת,
  // והדפדפן ינסה שוב בכניסה הבאה. בלי APP_VERSION בתשובה לא חוסמים.
  const ch = core.find(([p]) => p === "changelog.js");
  if (ch && ch[1].ok) {
    const m = (await ch[1].clone().text?.() || "").match(/APP_VERSION\s*=\s*"([\d.]+)"/);
    if (m && m[1] !== VERSION) throw new Error("version mismatch " + m[1] + " != " + VERSION);
  }
  for (const [p, r] of core) if (!r.ok) throw new Error(p + " " + r.status);
  for (const [p, r] of core) await c.put(p, await clean(r));
  const st = await caches.open(STATIC);
  await migrateStatic(st).catch(() => {}); // מקומי ומהיר, וחייב להסתיים לפני ש-activate מוחק מטמון ישן
  // Leaflet/אייקונים ל-STATIC ברקע עם timeout, בלי לחסום skipWaiting: רשת
  // איטית לא מעכבת הפעלת גרסה חדשה. Leaflet חסר נטען כאן כי בטעינה הראשונה
  // הוא עובר דרך הדף ולא דרך ה-SW; אייקונים עם revalidation (304, לא 124KB).
  // waitUntil נפרד (ממצא 25): הדפדפן לא הורג את ה-SW באמצע ה-prefetch, אבל
  // skipWaiting לא מחכה לו — הוא שרשרת על ההבטחה הראשית בלבד. כל fetch עם
  // timeout 8 שניות, אז ההתקנה כולה חסומה בזמן ולא נתקעת. אם בכל זאת נקטע,
  // ה-fetch handler ישלים בבקשה הבאה.
  const fetchT = (u, opts) => fetch(u, { ...opts, signal: AbortSignal.timeout ? AbortSignal.timeout(8000) : undefined });
  e.waitUntil(Promise.allSettled([
    // קבצי lazy של הגרסה הזו נשמרים גם במטמון הגרסה, כדי ש-app.js מהמטמון לא ירוץ עם lazy חדש מהרשת
    // no-cache ולא reload (ממצא 20): קובץ lazy שלא השתנה חוזר 304 בלי גוף,
    // במקום להוריד את כל ה-lazy מחדש בכל עדכון; השתנה = גוף חדש של הגרסה
    ...PRELOAD_LAZY.map(async p => { const r = await fetchT(p, { cache: "no-cache" }); if (r.ok) await c.put(p, await clean(r)); }),
    ...ICONS.map(async p => {
      const r = await fetchT(p, { cache: "no-cache" });
      if (r.ok) await st.put(p, await clean(r));
    })
  ]));
})().then(() => self.skipWaiting())); });
// הדף מבקש להפעיל גרסה ממתינה מיד (applyUpdate), בלי למחוק מטמוני shell (ממצא 11)
self.addEventListener("message", e => { if (e.data === "SKIP_WAITING") self.skipWaiting();
  // 2.47, תיקון 28: "להשתיק" מתוך הבאנר באפליקציה עובר באותו מסלול כמו הכפתור בהתראה (במכשיר ובשרת)
  else if (typeof e.data?.muteHex === "string" && /^~?[0-9a-f]{6}$/i.test(e.data.muteHex)) e.waitUntil(muteHex(e.data.muteHex.toLowerCase())); });
self.addEventListener("activate", e => { e.waitUntil((async () => {
  const ks = await caches.keys();
  await Promise.all(ks.filter(k => k !== CACHE && k !== STATIC && k !== RECENT).map(k => caches.delete(k)));
  // עותקי shell ב-STATIC (מ-miss של הגרסה הקודמת) נמחקים: הליבה החדשה כבר
  // שלמה במטמון הגרסה, וקובץ ישן לא יוגש במקום קובץ חסר של החדשה (25).
  const st = await caches.open(STATIC);
  await Promise.all(CORE.map(p => st.delete(p).catch(() => {})));
  // 2.56.2: אריחי opaque ישנים מנופחים למכסה; מפנים אותם ואת העודף מעל
  // התקרה בלבד — לא את כל האריחים בכל גרסה (פתיחה בלי רשת אחרי עדכון).
  try {
    const all = (await st.keys()).filter(k => /arcgis|openstreetmap|opentopomap/.test(k.url));
    // מפות שהוסרו ב-2.60.0: לא נשארות בטלפון
    const tiles = all.filter(k => /openstreetmap/.test(k.url));
    await Promise.all(all.filter(k => /arcgis/.test(k.url)).map(k => st.delete(k).catch(() => {})));
    const excess = tiles.slice(0, Math.max(0, tiles.length - 160));
    await Promise.all(excess.map(k => st.delete(k).catch(() => {})));
    for (const k of tiles.slice(excess.length)) {
      const hit = await st.match(k).catch(() => null);
      if (hit && hit.type === "opaque") await st.delete(k).catch(() => {});
    }
  } catch {}
  for (const req of await st.keys()) { const rel = relOf(typeof req === "string" ? req : req.url);
    if (/^icons\/(icon-|apple-touch)/.test(rel) && !ICONS.includes(rel + new URL(typeof req === "string" ? req : req.url, location.href).search)) await st.delete(req).catch(() => {}); }
  await self.clients.claim();
})()); });
// clone לפני כל await: אחרת הדף עלול לצרוך את הגוף וה-clone ייכשל
async function keep(key, r) { if (r.ok) { const copy = r.clone(), c = await caches.open(STATIC); await c.put(key, copy); } return r; }
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET") return;
  if (LEAFLET.test(u.href)) {
    e.respondWith(caches.open(STATIC).then(c => c.match(u.href)).then(hit => hit || fetch(e.request).then(r => keep(u.href, r))));
    return;
  }
  if (u.origin !== location.origin) {
    // אריחי מפה: מטמון מקומי כדי שמפה תישאר בלי רשת (סריקת עומק 14).
    // 2.56.2 (מפה אפורה אצל שירן): כשל שמירה במטמון לעולם לא מפיל אריח
    // שהגיע מהרשת — קודם await c.put לפני החזרת התשובה, ותשובת opaque
    // מנופחת למכסה (~7MB לאריח ב-Chrome) הפילה את put, וה-catch החזיר
    // שגיאה במקום האריח. עכשיו: CORS קודם (תשובה רגילה, בלי ניפוח),
    // שמירה ברקע ב-waitUntil עם try, ותקרה נמוכה בהרבה.
    // שים לב: fetch מכאן כפוף ל-CSP של sw.js, לכן מארחי האריחים חייבים
    // להיות גם ב-connect-src ב-_headers, לא רק ב-img-src.
    if (/(^|\.)(arcgisonline|arcgis)\.com$/.test(u.hostname) || u.hostname === "tile.openstreetmap.org") {
      e.respondWith((async () => {
        const c = await caches.open(STATIC);
        const hit = u.searchParams.has("token") ? null : await c.match(e.request); if (hit) return hit;
        let r;
        // שגיאת HTTP חוזרת כמו שהיא ולא נשמרת: אריח שגיאה במטמון היה מרעיל
        // את התא לצמיתות (אין revalidation). נפילה ל-no-cors רק על כשל רשת/CORS.
        try { r = await fetch(u.href, { mode: "cors", credentials: "omit" }); }
        catch { r = await fetch(e.request); }
        if (r.ok && !u.searchParams.has("token")) {
          const copy = r.clone();
          e.waitUntil((async () => { try {
            const tiles = (await c.keys()).filter(k => /arcgis|openstreetmap|opentopomap/.test(k.url));
            if (tiles.length > 160) await Promise.all(tiles.slice(0, 60).map(k => c.delete(k)));
            await c.put(e.request, copy);
          } catch {} })());
        }
        return r;
      })().catch(() => Response.error()));
    }
    return;
  }
  const rel = relOf(u.href);
  const iconKey = ICONS.find(p => p.split("?")[0] === rel);
  if (LAZY.has(rel) || iconKey) {
    // lazy: קודם העותק של הגרסה הזו (אותה גרסה כמו app.js), אחר כך רשת, ובלי רשת STATIC. אייקון: קודם מטמון.
    e.respondWith(LAZY.has(rel)
      ? caches.open(CACHE).then(c => c.match(rel)).then(async own => own || caches.open(STATIC).then(async st => { const hit = await st.match(rel);
          if (hit) { try { const r = await fetch(e.request, { signal: AbortSignal.timeout ? AbortSignal.timeout(800) : undefined });
              if (r.ok) return keep(rel, r); } catch { e.waitUntil(fetch(e.request).then(r => r.ok && keep(rel, r)).catch(() => {})); return hit; } }
          const net = fetch(e.request).then(r => r.ok ? keep(rel, r) : r); // רשת מהירה מנצחת (בלי ערבוב גרסאות), איטית = מטמון (15)
          return net.catch(() => Response.error()); }))
      // אייקון עם ?v= שונה מהמוכר ל-SW הזה הוא אייקון חדש: רשת קודם, אחרת
      // בדיקת ה-WebAPK תקבל את האייקון הישן מהמטמון למרות כתובת חדשה
      : u.search && rel + u.search !== iconKey
        ? fetch(e.request).then(r => r.ok ? keep(rel + u.search, r) : r).catch(() => caches.open(STATIC).then(c => c.match(iconKey)).then(hit => hit || Response.error()))
        : caches.open(STATIC).then(c => c.match(iconKey)).then(hit => hit || fetch(e.request).then(r => keep(iconKey, r))));
    return;
  }
  // manifest תמיד מהרשת קודם: Chrome בודק אותו לכל היותר פעם ביממה כדי
  // לחדש את אייקון ה-WebAPK המותקן; עותק מטמון ישן בבדיקה ההיא דוחה את
  // האייקון החדש בעוד יממה. בלי רשת נופלים לעותק המטמון.
  if (rel === "manifest.webmanifest") {
    const cached = () => caches.open(CACHE).then(c => c.match(rel)).then(hit => hit || caches.open(STATIC).then(s => s.match(rel)));
    e.respondWith(fetch(new Request(e.request, { cache: "no-cache" })).then(async r => {
      if (r.ok) { e.waitUntil(keep(rel, r.clone())); return r; }
      return (await cached()) || r; // שגיאת רשת רגעית לא מפילה את בדיקת ה-WebAPK
    }).catch(() => cached().then(hit => hit || Response.error())));
    return;
  }
  const page = rel === "" || rel === "index.html";
  if (!page && !SHELL_PATHS.has(rel)) return;
  // בדיקת גרסה חייבת להגיע לרשת, לא למטמון הישן
  if (u.searchParams.has("nocache") || e.request.cache === "no-store" || e.request.cache === "reload") return;
  // ניווט לאפליקציה (גם עם ?focus= או ?demo=) מוגש תמיד כ-index.html, בלי וריאציות query במטמון
  const key = page ? "index.html" : rel;
  // גרסה אחת שלמה מהמטמון, בלי רענון רקע קובץ-קובץ שמערבב גרסאות (ממצא 3):
  // עדכון מגיע כ-SW חדש עם cache חדש שנבנה אטומית בהתקנה. חסר במטמון הגרסה
  // (פינוי חלקי) = רשת, והעותק נשמר ב-STATIC בלבד — לא במטמון הגרסה, כדי
  // שקובץ מגרסה אחרת לא יתערבב לתוכו — ובלי רשת נופלים לעותק ה-STATIC,
  // כדי שפתיחה offline לא תמות על קובץ אחד חסר (ממצא 11). עותק STATIC
  // מוגש רק כשאין עותק גרסה ואין רשת, כלומר רק במקום כשל מוחלט.
  e.respondWith(caches.open(CACHE).then(async c => {
    const cached = await c.match(key);
    if (cached) return clean(cached);
    try {
      const r = await clean(await fetch(e.request));
      if (r.ok) e.waitUntil(keep(key, r));
      return r;
    } catch {
      const hit = await caches.open(STATIC).then(s => s.match(key));
      if (hit) return clean(hit);
      return Response.error();
    }
  }));
});
// רטט שונה לכל סוג התראה (166) ולכל סוג כלי טיס (2.46): מסוק תקתוק מהיר, ענק שניים ארוכים, מדחף שניים קצרים
const VIB = { sos: [600, 200, 600, 200, 600], flight: [150, 100, 150, 100, 150], over: [700], fighter: [100, 80, 100, 80, 400], heli: [80, 60, 80, 60, 80, 60, 80], giant: [500, 150, 500], four: [500, 150, 500], wide: [400, 150, 400], mil: [100, 60, 100, 60, 100], cargo: [250, 100, 250, 100, 250], prop: [200, 100, 200], small: [200, 100, 200], low: [120, 80, 500] };
// פוש מהשרת: {title, body, hex, icon?, badge?, image?} — image היא תמונת המטוס עצמו כשיש
self.addEventListener("push", e => {
  let d = {}; try { d = e.data.json(); } catch {}
  // היסטוריית התראות גם מהפוש כשהאפליקציה סגורה: נשמר ב-cache, האפליקציה ממזגת בפתיחה
  if (d.hex) e.waitUntil((async () => {
    try {
      const c = await caches.open(RECENT);
      const old = await c.match("recent").then(r => r ? r.json() : []).catch(() => []);
      const list = [{ hex: d.hex, name: d.ctx?.name || d.title || "", type: d.ctx?.type || "", cat: d.ctx?.cat || "", place: d.ctx?.place || "", at: d.ctx?.at || Date.now(), km: d.ctx?.km, cpaKm: d.ctx?.cpaKm, bearing: d.ctx?.bearing }, ...old].slice(0, 30);
      await c.put("recent", new Response(JSON.stringify(list), { headers: { "Content-Type": "application/json" } }));
    } catch {}
  })());
  // סמל ההתראה הוא צורת כלי הטיס (icons/n-*.png), וסמל שורת המצב צללית לבנה שלו (icons/b-*.png).
  // אנדרואיד מצייר את סמל שורת המצב בצבע אחד, ולכן אייקון מלא נראה שם כריבוע לבן.
  // האייקון הראשי הוא תמיד צללית סוג כלי הטיס (מסוק/קרב/רחב/מדחף/סילון), לעולם לא לוגו האפליקציה ולא תמונה מבחוץ.
  // תמונת המטוס עצמו (Planespotters) נשארת image גדול בלבד, ורק מה-CDN שלהם.
  const icon = (/^icons\/n-(jet|wide|fighter|prop|heli)\.png(\?v=[\d.]+)?$/.test(d.icon || "") ? d.icon : "icons/n-jet.png").split("?")[0] + "?v=2.56.0";
  const badge = (/^icons\/b-(jet|wide|fighter|prop|heli)\.png(\?v=[\d.]+)?$/.test(d.badge || "") ? d.badge : "icons/b-jet.png").split("?")[0] + "?v=2.56.0";
  const imgOk = u => { try { const h = new URL(u).hostname; return u.startsWith("https://") && (h.endsWith(".plnspttrs.net") || h.endsWith(".planespotters.net")); } catch { return false; } };
  const tag = d.tag || d.hex || "test", st = typeof d.st === "string" ? d.st : "";
  // כיוון מפורש מהשרת; מטען ישן בלי dir נגזר מהשפה, ורק בלי שניהם auto
  const dir = d.dir === "rtl" || d.dir === "ltr" ? d.dir : d.lang === "he" ? "rtl" : d.lang === "en" ? "ltr" : "auto";
  const o = { body: d.body || "", tag, renotify: true, vibrate: VIB[d.ctx?.sos ? "sos" : d.ctx?.cat] || [300, 150, 300], timestamp: Date.now(), dir, ...(d.lang === "he" || d.lang === "en" ? { lang: d.lang } : {}), icon, ...(imgOk(d.image) ? { image: d.image } : {}), badge, data: { hex: d.hex, st, ctx: d.ctx, url: d.url === "admin.html" ? "admin.html" : "" } };
  // האפליקציה הפתוחה כבר הציגה את אותו שלב: מחליפים בשקט, בלי רטט שני.
  // גם כשסגרת אותו כבר (ממצא 60): סגירות מ-5 הדקות האחרונות נשמרות
  // כפתורים בהתראה על מטוס (160): הצגה במפה, והשתקת המטוס ל-24 שעות
  if (d.hex) o.actions = d.lang === "en" ? [{ action: "map", title: "Show on map" }, { action: "mute", title: "Mute this plane for 24 h" }] : [{ action: "map", title: "הצגה במפה" }, { action: "mute", title: "השתקת המטוס ל-24 שעות" }];
  const quiet = () => { o.renotify = false; o.silent = true; delete o.vibrate; };
  // השתקה רק כשהאפליקציה גלויה וראתה את השלב. ממוזער/סגור: הפוש חייב לקפוץ,
  // גם אם התראה מאותו שלב כבר בשורת ההתראות מהזמן שהאפליקציה הייתה פתוחה.
  e.waitUntil(Promise.all([self.registration.getNotifications({ tag }).catch(() => []), closedRecently(),
    (self.clients?.matchAll({ type: "window", includeUncontrolled: true }) || Promise.resolve([])).catch(() => [])]).then(([ns, closed, cs]) => {
    const visible = cs.some(c => c.visibilityState === "visible" && !/\/admin\.html/.test(c.url || ""));
    if (st && (ns.some(n => n.data?.st === st && Date.now() - n.timestamp < 3e5 && (visible || !n.silent)) || (visible && Date.now() - (closed[tag + "|" + st] || 0) < 3e5))) quiet();
  }).catch(() => {}).then(() => self.registration.showNotification(d.title || "מטוס מתקרב", o)).then(() => d.hex && noteShown()));
});
// כמה התראות על מטוסים הוצגו. נספר במכשיר ונשלח לכל היותר פעם ב-20 שעות (כישלון: ניסיון נוסף אחרי שעה)
let shownJob = Promise.resolve();
const noteShown = () => shownJob = shownJob.then(async () => {
  const c = await caches.open(RECENT), read = k => c.match(k).then(r => r ? r.json() : null).catch(() => null), now = Date.now();
  let s = await read("shown"); s = { n: (s?.n || 0) + 1, at: s?.at || 0 };
  const save = () => c.put("shown", new Response(JSON.stringify(s), { headers: { "Content-Type": "application/json" } }));
  await save();
  if (now - s.at < 20 * 3600000) return;
  const saved = await read("push-sync"), sub = await self.registration.pushManager.getSubscription().catch(() => null);
  if (!saved || !/^https:\/\/.+\/push\/sub$/.test(saved.url || "") || !sub) return;
  const r = await fetch(saved.url.replace(/\/push\/sub$/, "/push/shown"), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ endpoint: sub.endpoint, token: saved.body?.token, n: s.n }), signal: AbortSignal.timeout ? AbortSignal.timeout(8000) : undefined }).catch(() => null);
  s = r?.ok ? { n: 0, at: now } : { n: s.n, at: now - 19 * 3600000 };
  await save();
}).catch(() => {});
const closedRecently = () => caches.open(RECENT).then(c => c.match("closed")).then(r => r ? r.json() : {}).catch(() => ({}));
self.addEventListener("notificationclose", e => {
  const { tag } = e.notification, st = e.notification.data?.st;
  if (!tag || !st) return;
  e.waitUntil(closedRecently().then(async m => {
    const now = Date.now(), out = { [tag + "|" + st]: now };
    for (const k in m) if (now - m[k] < 3e5 && Object.keys(out).length < 30) out[k] = m[k];
    await (await caches.open(RECENT)).put("closed", new Response(JSON.stringify(out), { headers: { "Content-Type": "application/json" } }));
  }).catch(() => {}));
});
// הדפדפן החליף את מינוי הפוש (פג תוקף/סובב): נרשמים מחדש לבד עם ההגדרות של הסנכרון האחרון,
// כדי שההתראות ימשיכו להגיע גם אם לא פותחים את האפליקציה. בלי העתק שמור (כיבוי/מחיקה) לא עושים כלום.
self.addEventListener("pushsubscriptionchange", e => {
  e.waitUntil((async () => {
    const saved = await (await caches.open(RECENT)).match("push-sync").then(r => r ? r.json() : null).catch(() => null);
    if (!saved || typeof saved.url !== "string" || !/^https:\/\//.test(saved.url) || !saved.key || !saved.body) return;
    const raw = atob(saved.key.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - saved.key.length % 4) % 4));
    const sub = e.newSubscription || await self.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: Uint8Array.from(raw, c => c.charCodeAt(0)) });
    await fetch(saved.url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...saved.body, at: Date.now(), sub: sub.toJSON() }) });
  })().catch(() => {}));
});
// השתקת מטוס מההתראה: נשמר במכשיר (האפליקציה קוראת בפתיחה) ונשלח לשרת עם הטוקן של הסנכרון האחרון
async function muteHex(hex) {
  const c = await caches.open(RECENT), now = Date.now();
  const m = await c.match("mute").then(r => r ? r.json() : {}).catch(() => ({}));
  for (const k in m) if (!(m[k] > now)) delete m[k];
  m[hex] = now + 864e5;
  await c.put("mute", new Response(JSON.stringify(m), { headers: { "Content-Type": "application/json" } }));
  for (const cl of await self.clients.matchAll({ type: "window", includeUncontrolled: true })) cl.postMessage({ mute: hex });
  const saved = await c.match("push-sync").then(r => r ? r.json() : null).catch(() => null);
  const sub = await self.registration.pushManager.getSubscription().catch(() => null);
  if (!saved || typeof saved.url !== "string" || !/^https:\/\/.+\/push\/sub$/.test(saved.url) || !sub) return;
  await fetch(saved.url.replace(/\/push\/sub$/, "/push/mute"), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ endpoint: sub.endpoint, token: saved.body?.token, hex }) }).catch(() => {});
}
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
  if (e.action === "mute" && hex) { e.waitUntil(muteHex(hex)); return; }
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(cs => {
    // רק חלון של האפליקציה עצמה, לא דף המנהל שבמקרה פתוח (ממצא 92)
    for (const c of cs) { if (/\/admin\.html([?#]|$)/.test(c.url || "")) continue; c.postMessage({ hex, ctx: e.notification.data?.ctx }); return c.focus(); }
    return self.clients.openWindow("./" + (hex ? "?focus=" + hex : ""));
  }));
});
