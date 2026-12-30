// השמיים מעלינו - ה-API הציבורי, רץ באותו Cloudflare Worker של האפליקציה (אותו origin).
// GET /api/planes?lat=..&lon=.. · /api/route?call=ELY5176 · /api/track?hex=abc123 · /api/tlv?dir=A|D · /api/iss · /api/weather?lat=..&lon=..
// צורת התשובה זהה לזו שהייתה ב-Vercel, כדי שהלקוח לא ישתנה. הגנות: rate-limit לכל IP,
// מטמון תא-מיקום (planesCached) + Cache API משותף ל-colo, timeout לכל מקור ב-lib/flights.
import { planesCached, snapCell } from "./flights.mjs";
import { route, validCall } from "./route.mjs";
import { track, validHex } from "./track.mjs";
import { tlvBoard } from "./tlv.mjs";
import { allow, clientIp, ipKey } from "./ratelimit.mjs";
import { corsHeaders } from "./cors.mjs";
import { handleTts } from "./tts.mjs";
import { fetchWeather, round2, WEATHER_TTL } from "./weather.mjs";

// ביקורת P1-REL-1: מגבלות הקצב של /api/planes נקראות מ-env (wrangler vars או
// לוח הבקרה של Cloudflare), כדי שאפשר יהיה להרים אותן בלי גרסה חדשה כשמשתמשים
// נתקעים ב-429. ערך חסר, לא מספר או מחוץ לטווח = ברירת המחדל.
export function limitOf(env, name, def, min = 1, max = 100000) {
  const n = Number(env && env[name]);
  return Number.isFinite(n) && n >= min && n <= max ? Math.floor(n) : def;
}

const json = (req, body, status = 200, extra = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...corsHeaders(req), ...extra } });

// בקשות מקבילות לאותו מפתח חולקות משיכה אחת למקור
const inflight = new Map();
async function shared(key, produce) {
  if (inflight.has(key)) return inflight.get(key);
  const p = produce();
  inflight.set(key, p);
  try { return await p; } finally { inflight.delete(key); }
}

// Cache API (אם קיים): תשובת 200 נשמרת ל-ttl שניות תחת מפתח מנורמל, ומוגשת מחדש
// עם כותרות CORS של הבקשה הנוכחית. כשל מטמון לא מפיל בקשה.
// missGate (אופציונלי) נבדק רק כשבאמת מייצרים תשובה חדשה מהמקור, פעם אחת
// למשיכה משותפת: פגיעת מטמון לא שורפת תקציב גלובלי. בלי זה תקרה גלובלית של
// 90/דקה ל-isolate חסמה את המשתמש הפתוח ה-13 בערך (7.5 בקשות/דקה ללקוח),
// גם כשהתשובה כבר הייתה במטמון ולא עלתה כלום במקור (סקייל 2026-12-21).
// מטמון זיכרון ל-isolate: על workers.dev ה-Cache API לא מובטח (אין zone),
// אז בלי זה כל בקשה היא miss והתקרה הגלובלית חוזרת לחסום משתמשים פתוחים
// למרות שהתשובה זהה. הזיכרון הוא שכבת המטמון האמיתית; Cache API הוא בונוס
// בין isolates באותו colo כשיש domain.
// שני מטמונים נפרדים: תאי מטוסים (TTL קצר, קריטי לתקרה) לא מתחרים עם
// route/track/tlv (TTL ארוך) על אותו מקום, גם לא תחת סיבוב מפתחות מהיר.
const memPlanes = new Map(), memOther = new Map(); // keyUrl -> { at, ttlMs, status, body, age }
export function clearApiMemCache() { memPlanes.clear(); memOther.clear(); }
async function viaCache(cache, keyUrl, produce, missGate) {
  const memCache = keyUrl.includes("cell=") ? memPlanes : memOther;
  const memCap = memCache === memPlanes ? 200 : 300;
  const mem = memCache.get(keyUrl);
  if (mem && Date.now() - mem.at < mem.ttlMs) {
    memCache.delete(keyUrl); memCache.set(keyUrl, mem); // רענון LRU בפגיעה
    return { status: mem.status, body: mem.body, age: (mem.age || 0) + (Date.now() - mem.at) / 1000 };
  }
  if (cache) {
    try {
      const hit = await cache.match(keyUrl);
      // סריקה 6, 49: Age של Cache API נספר מהשמירה, וגיל הנתון בשמירה (body.age) קודם לו, אז מחברים ולא לוקחים מקסימום
      if (hit) { const body = await hit.json(), a = Number(hit.headers.get("Age")) || 0; return { status: hit.status, body, age: a + (Number(body && body.age) || 0) || hit.headers.get("Age") }; }
    } catch { /* ממשיכים למקור */ }
  }
  const out = await shared(keyUrl, async () => {
    // תקרה על משיכה חדשה: עדיף נתון מלפני רגע מ-429 ריק ("אין נתונים" באפליקציה, 2.44.1)
    if (missGate && !missGate()) return mem && Date.now() - mem.at < 120000
      ? { status: mem.status, body: { ...mem.body, stale: true }, ttl: 0, age: (mem.age || 0) + (Date.now() - mem.at) / 1000 }
      : { status: 429, body: { error: "too many requests" }, ttl: 0 };
    return produce();
  });
  if (out.status === 200 && out.ttl > 0) {
    // פינוי LRU: רשומות route/track ארוכות-TTL לא יכולות למלא את המטמון
    // ולדחוק את תאי המטוסים החוצה (אז כל בקשת planes שוב נספרת בתקרה).
    if (memCache.size >= memCap) for (const [k, v] of memCache) if (Date.now() - v.at >= v.ttlMs) memCache.delete(k);
    while (memCache.size >= memCap) memCache.delete(memCache.keys().next().value);
    memCache.set(keyUrl, { at: Date.now(), ttlMs: out.ttl * 1000, status: out.status, body: out.body, age: out.age || 0 });
  }
  if (cache && out.status === 200 && out.ttl > 0) {
    try {
      await cache.put(keyUrl, new Response(JSON.stringify(out.body), {
        headers: { "Content-Type": "application/json", "Cache-Control": `public, s-maxage=${out.ttl}` }
      }));
    } catch { /* מטמון הוא בונוס, לא תנאי */ }
  }
  return out;
}

// מחזיר Response לנתיבי /api/*, או null אם הנתיב אינו של ה-API.
// env: bindings של ה-Worker (ADSB_LOL_API_KEY כ-secret, אם הוגדר).
// deps לטסטים: { cache, fetcher }.
export async function handleApi(req, env = {}, deps = {}) {
  const u = new URL(req.url);
  if (!u.pathname.startsWith("/api/")) return null;
  // קול מגדל: POST משפט אחד, Azure אם הוגדר secret, אחרת 501 והלקוח נופל למכשיר
  if (u.pathname === "/api/tts") {
    if (req.method !== "POST") return json(req, { error: "method not allowed" }, 405);
    return handleTts(req, env, deps, ipKey(clientIp(req)));
  }
  if (req.method !== "GET") return json(req, { error: "method not allowed" }, 405);
  const cache = deps.cache !== undefined ? deps.cache : (globalThis.caches && globalThis.caches.default) || null;
  const fetcher = deps.fetcher || fetch;
  const ip = ipKey(clientIp(req)); // IPv6 לפי /64
  const keyUrl = q => `${u.origin}${u.pathname}?${q}`;
  const serve = (out, clientCache) => json(req, out.body, out.status,
    { "Cache-Control": clientCache, ...(out.age ? { Age: Math.floor(out.age) } : {}) });

  if (u.pathname === "/api/health") return json(req, { ok: true, service: "sky-above" });
  if (u.pathname === "/api/planes") {
    // ולידציה לפני הדליים: בקשה פגומה לא שורפת תקציב IP/גלובלי של בקשות תקינות
    const latRaw = (u.searchParams.get("lat") || "").trim(), lonRaw = (u.searchParams.get("lon") || "").trim();
    const la = Number(latRaw), lo = Number(lonRaw);
    if (!latRaw || !lonRaw || !Number.isFinite(la) || !Number.isFinite(lo) || Math.abs(la) > 90 || Math.abs(lo) > 180)
      return json(req, { error: "lat and lon are required" }, 400);
    // הלקוח שואל כל 8 שניות (~7.5/דקה, עד 4 תאים עם מקומות שמורים = 30/דקה).
    // 300/דקה ל-IP משאיר מקום לרשת משותפת (בית ספר/משרד מאחורי NAT אחד),
    // והתקרה הגלובלית חלה רק על משיכת מקור חדשה (missGate למטה), לא על
    // פגיעת מטמון: סיבוב תאים ששורף מכסת מקור עדיין נעצר (ממצא 2), אבל
    // אלף משתמשים באותו תא חולקים משיכה אחת ולא חוסמים זה את זה.
    // מיקום מוצמד לרשת של 0.1 מעלות (כ-11 ק"מ): משתמשים קרובים חולקים תשובה ומשיכת מקור אחת
    // דלי hit נדיב: קאש לא חסום ל-IP משותף, אבל הצפת רוחב פס כן נעצרת (2.56.0)
    if (!allow("planes-hit:" + ip, limitOf(env, "PLANES_HIT_PER_IP", 2000)))
      return json(req, { error: "too many requests" }, 429, { "Retry-After": "60" });
    const cell = snapCell(la) + "," + snapCell(lo);
    const out = await viaCache(cache, keyUrl("cell=" + cell), async () => {
      // API ציבורי = adsb.fi + FlyItalyADSB (כשיש מפתח שרת): ל-fi אין מכסה יומית,
      // וסיבוב תאים לא יכול לשרוף את מכסת adsb.lol של ההתראות (העשרת lol ב-cron בלבד).
      // FlyItaly מוגן ב-flyGate גלובלי ב-DO: 20/דקה ו-8000/יום כברירת מחדל, מתחת
      // לחינמי (30/דקה, 300K/חודש) ומשאיר מקום לסריקת ה-cron. בלי מפתח: כבוי בשקט.
      const data = await planesCached(la, lo, { fetcher, sources: ["adsb.fi", "FlyItalyADSB"], flyKey: env.FLYITALYADSB_API_KEY || "",
        flyGate: deps.spend ? () => deps.spend([["fly-min", 1, 20, 60000], ["fly-day", 1, limitOf(env, "FLYITALY_DAY", 8000), 86400000]]) : null,
        fallback: env.PLANES_API || "", fallbackKey: env.PLANES_API_KEY || "", staleMs: 120000,
        // תקרה גלובלית ב-DO על שריפת ה-fallback דרך ה-API הציבורי (ממצא 7):
        // סיבוב תאים מכמה isolates לא עוקף אותה. fi ישיר לא נחסם כאן.
        fallbackGate: deps.spend ? () => deps.spend([["fb-min", 1, 90, 60000], ["fb-day", 1, limitOf(env, "PLANES_FALLBACK_DAY", 40000), 86400000]]) : null,
        rescue: true, key: env.ADSB_LOL_API_KEY || "", rescueGate: deps.spend ? () => deps.spend([["lol-rescue-min", 1, 6, 60000], ["lol-rescue-day", 1, 50, 86400000]]) : null });
      // נתון stale לא נכנס ל-Cache API (ttl 0), כדי שהגיל שלו לא יתאפס; Age כן עובר ללקוח
      return data.sources.length
        // 2.47.1: נתון שכבר ישן (מה-fallback) נשמר רק עד שהגיל הכולל מגיע ל-30 שניות
        ? { status: 200, body: (({ srcStats, ...rest }) => rest)(data), ttl: data.stale ? 0 : Math.max(5, Math.min(25, 30 - (data.age || 0))), age: data.age || 0 }
        : { status: 502, body: { error: "no source", failed: data.failed }, ttl: 0 };
    }, () => allow("planes:" + ip, limitOf(env, "PLANES_PER_IP", 300)) && allow("planes-miss:" + ip, limitOf(env, "PLANES_MISS_PER_IP", 40)) && allow("planes:global", limitOf(env, "PLANES_GLOBAL_MISS", 90))); // מגבלת IP רק על משיכת מקור: תשובת מטמון לא עולה תקציב, ו-IP סלולרי משותף לא חוסם משתמש אמיתי (2.56.0) // סריקה 6, 55: תאים חדשים מוגבלים קודם לכל IP. 12 היה נמוך מדי: בית עם שני טלפונים ומקומות שמורים, כשאין מטמון משותף בין isolates, קיבל 429 ו"אין נתונים" (2.44.2)
    return serve(out, out.status === 200 && !out.body.stale ? "public, max-age=10" : "no-store");
  }

  if (u.pathname === "/api/route") {
    const call = (u.searchParams.get("call") || "").trim().toUpperCase();
    if (!validCall(call)) return json(req, { error: "call is required" }, 400);
    if (!allow("route:" + ip, 60)) return json(req, { error: "too many requests" }, 429, { "Retry-After": "60" });
    try {
      // מסלול של מספר טיסה כמעט לא משתנה: נשמר 6 שעות. "לא נמצא" רק 5 דקות,
      // כדי שמסלול שיתווסף למקור יופיע בקרוב ולא ייחסם במטמון.
      const out = await viaCache(cache, keyUrl("call=" + call), async () => {
        if (deps.spend && !(await deps.spend([["route-min", 1, 60, 60000]]).catch(() => false)))
          return { status: 429, body: { error: "too many requests" }, ttl: 0 };
        const r = await route(call, fetcher);
        return { status: 200, body: { route: r }, ttl: r ? 21600 : 300 };
      });
      return serve(out, out.body.route ? "public, max-age=21600" : "public, max-age=300");
    } catch {
      return json(req, { error: "route unavailable" }, 502, { "Cache-Control": "no-store" });
    }
  }

  if (u.pathname === "/api/track") {
    const hex = (u.searchParams.get("hex") || "").trim().toLowerCase();
    if (!validHex(hex)) return json(req, { error: "hex is required" }, 400);
    if (!allow("track:" + ip, 30)) return json(req, { error: "too many requests" }, 429, { "Retry-After": "60" });
    try {
      const out = await viaCache(cache, keyUrl("hex=" + hex), async () => {
        if (deps.spend && !(await deps.spend([["track-min", 1, 60, 60000]]).catch(() => false)))
          return { status: 429, body: { error: "too many requests" }, ttl: 0 };
        return { status: 200, body: { track: await track(hex, fetcher) }, ttl: 60 };
      });
      return serve(out, "public, max-age=60");
    } catch {
      return json(req, { track: null }, 200, { "Cache-Control": "no-store" });
    }
  }

  if (u.pathname === "/api/tlv") {
    const dirRaw = u.searchParams.get("dir");
    if (dirRaw && dirRaw !== "A" && dirRaw !== "D") return json(req, { error: "dir must be A or D" }, 400);
    if (!allow("tlv:" + ip, 30)) return json(req, { error: "too many requests" }, 429, { "Retry-After": "60" });
    const dir = dirRaw === "D" ? "D" : "A";
    try {
      // המקור מתעדכן כל 15 דקות: מטמון 5 דקות, כדי לא להציף את data.gov.il
      const out = await viaCache(cache, keyUrl("dir=" + dir), async () => {
        if (deps.spend && !(await deps.spend([["tlv-min", 1, 10, 60000]]).catch(() => false)))
          return { status: 429, body: { error: "too many requests" }, ttl: 0 };
        return { status: 200, body: await tlvBoard(dir, Date.now(), fetcher), ttl: 300 };
      });
      return serve(out, "public, max-age=120");
    } catch {
      return json(req, { error: "board unavailable" }, 502, { "Cache-Control": "no-store" });
    }
  }

  // מזג אוויר נוכחי (Open-Meteo, בלי מפתח): עננות/ראות/גשם לציון "צא עכשיו/חכה"
  // בלוח השמיים. מיקום מעוגל ל-2 ספרות (~1 ק"מ) במפתח המטמון וגם אצל המקור;
  // מטמון שרת 15 דק׳. כשל מקור = { ok: false } ב-200, לא שגיאה שמפילה מסך.
  if (u.pathname === "/api/weather") {
    const latRaw = (u.searchParams.get("lat") || "").trim(), lonRaw = (u.searchParams.get("lon") || "").trim();
    const la = Number(latRaw), lo = Number(lonRaw);
    if (!latRaw || !lonRaw || !Number.isFinite(la) || !Number.isFinite(lo) || Math.abs(la) > 90 || Math.abs(lo) > 180)
      return json(req, { ok: false, error: "lat and lon are required" }, 400, { "Cache-Control": "no-store" });
    // הלקוח שואל פעם ב-15 דק׳; 60/דקה ל-IP משאיר מקום לרשת משותפת (NAT)
    if (!allow("weather:" + ip, 60)) return json(req, { ok: false, error: "too many requests" }, 429, { "Retry-After": "60", "Cache-Control": "no-store" });
    try {
      const out = await viaCache(cache, keyUrl(`wx=${round2(la).toFixed(2)},${round2(lo).toFixed(2)}`), async () => {
        // תקציב גלובלי על משיכת מקור בלבד (סיבוב תאים לא שורף את מכסת Open-Meteo);
        // כל משיכה היא 2 קריאות (תחזית ואיכות אוויר). פגיעת מטמון לא עוברת כאן. דחייה לא נכנסת למטמון, כדי שתא לגיטימי לא ייחסם.
        if (deps.spend && !(await deps.spend([["weather-min", 2, 40, 60000], ["weather-day", 2, limitOf(env, "WEATHER_DAY", 8000), 86400000]]).catch(() => false)))
          return { status: 200, body: { ok: false }, ttl: 0 };
        const w = await fetchWeather(la, lo, fetcher);
        // כשל מקור נשמר דקה בלבד: לא מציפים מקור נופל, אבל גם לא מקפיאים "אין נתונים"
        return { status: 200, body: w, ttl: w.ok ? WEATHER_TTL : 60 };
      });
      return serve(out, out.body.ok ? `public, max-age=${WEATHER_TTL}` : "no-store");
    } catch {
      return json(req, { ok: false }, 200, { "Cache-Control": "no-store" });
    }
  }

  // 2.46, רעיון 15: מסלול תחנת החלל (TLE) מ-CelesTrak, במטמון 6 שעות. החישוב עצמו נעשה בטלפון
  if (u.pathname === "/api/iss") {
    if (!allow("iss:" + ip, 10)) return json(req, { error: "too many requests" }, 429, { "Retry-After": "60" });
    try {
      const out = await viaCache(cache, keyUrl("tle=25544"), async () => {
        // המסלול האחרון שהצליח (נשמר ב-DO). CelesTrak לא עונה לרוב הבקשות מ-Cloudflare (7 מ-8 ניסיונות נגמרו ב-timeout),
        // ולכן המשתמש לא מחכה לו כשיש מסלול מהימים האחרונים: הריצה המתוזמנת מרעננת אותו (refreshTle)
        const saved = deps.tle ? await deps.tle.get().catch(() => null) : null, old = Date.now() - (saved?.at || 0);
        const keep = { status: 200, body: saved, ttl: 3600 };
        if (saved && old < TLE_GOOD_MS) return keep;
        if (deps.spend && !(await deps.spend([["iss-min", 1, 5, 60000]]).catch(() => false)))
          return saved && old < TLE_MAX_MS ? { ...keep, ttl: 0 } : { status: 429, body: { error: "too many requests" }, ttl: 0 };
        try { return { status: 200, body: await refreshTle(deps.tle, fetcher), ttl: 21600 }; }
        catch (e) { if (saved && old < TLE_MAX_MS) return { ...keep, ttl: 600 }; throw e; }
      });
      return serve(out, out.status === 200 ? "public, max-age=3600" : "no-store"); // 429 לא נשמר שעה בדפדפן
    } catch {
      return json(req, { error: "tle unavailable" }, 502, { "Cache-Control": "no-store" });
    }
  }

  return json(req, { error: "not found" }, 404);
}

// מסלול שמור עד 3 ימים מוגש מיד; עד 30 יום רק כשהמקור לא עונה (הטלפון מציג את הגיל); אחר כך החיזוי כבר לא נכון
export const TLE_GOOD_MS = 3 * 864e5, TLE_MAX_MS = 30 * 864e5;
export async function refreshTle(store, fetcher = fetch, now = Date.now()) {
  const tle = { ...(await issTle(fetcher)), at: now };
  await store?.put(tle).catch(e => console.log(JSON.stringify({ event: "tle-store-error", error: e?.name || "error" })));
  return tle;
}
// פעם בשעתיים מהריצה המתוזמנת (CelesTrak מעדכן בקצב הזה), וכותב רק כשיש מסלול חדש
export const tleDue = ms => Math.floor(ms / 60000) % 120 === 17;

// שתי שורות TLE של תחנת החלל (NORAD 25544). רק שורות בפורמט התקני עוברות הלאה
export async function issTle(fetcher = fetch) {
  const r = await fetcher("https://celestrak.org/NORAD/elements/gp.php?CATNR=25544&FORMAT=TLE", { headers: { Accept: "text/plain" }, signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error("HTTP " + r.status);
  const lines = String(await r.text()).split(/\r?\n/).map(x => x.trimEnd());
  const l1 = lines.find(x => /^1 25544U .{60}/.test(x)), l2 = lines.find(x => /^2 25544 .{60}/.test(x));
  if (!l1 || !l2) throw new Error("bad tle");
  return { name: "ISS", l1: l1.slice(0, 69), l2: l2.slice(0, 69) };
}
