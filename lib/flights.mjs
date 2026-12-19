// השמיים מעלינו - משיכת נתוני טיסות מכל המקורות במקביל ואיחוד התשובות. רץ ב-Cloudflare Worker (גם API וגם cron).

const NM = 50; // רדיוס במיילים ימיים
const SOURCES = [
  { name: "adsb.fi", url: (la, lo) => `https://opendata.adsb.fi/api/v3/lat/${la}/lon/${lo}/dist/${NM}` },
  { name: "adsb.lol", url: (la, lo) => `https://api.adsb.lol/v2/point/${la}/${lo}/${NM}` }
];
const SOURCE_MS = 3500;
// airplanes.live סגר את ה-API החינמי באוגוסט 2026 (403 בלי מפתח), אז הוא הוסר.
// adsb.lol: מפתח חינמי (בקשה באתר) מכפיל את המכסה היומית. מוגדר כ-secret ב-Worker
// בשם ADSB_LOL_API_KEY ומועבר לכאן ב-opts.key; לעולם לא בקוד ולא ללקוח.
// מקור שענה 429 (יותר מדי בקשות, adsb.fi מרשה בערך אחת לשנייה) מקבל הפסקה לפי Retry-After,
// או 30 שניות, ובינתיים התשובה נבנית מהמקורות האחרים במקום להמשיך להציף אותו
const cool = new Map(); // שם מקור -> עד מתי לא פונים אליו
export function retryAfterMs(v, now = Date.now()) {
  const n = v == null || String(v).trim() === "" ? NaN : Number(v);
  if (Number.isFinite(n) && n >= 0) return Math.min(300, Math.max(5, n)) * 1000;
  const d = Date.parse(v || "");
  return Number.isFinite(d) ? Math.min(300000, Math.max(5000, d - now)) : 30000;
}
export const coolingUntil = name => cool.get(name) || 0;
export async function fromSource(s, la, lo, fetcher = fetch, now = Date.now(), key = "") {
  if (coolingUntil(s.name) > now) throw new Error("HTTP 429 cooling down");
  const r = await fetcher(s.url(la, lo), {
    headers: { "User-Agent": "SkyAbove/1.0 (+https://github.com/ShiranCohen86/sky-above)", Accept: "application/json",
      ...(s.name === "adsb.lol" && key ? { "x-api-key": key } : {}) },
    signal: AbortSignal.timeout(SOURCE_MS) // מקור תקוע לא מעכב את כל התשובה (allSettled מחכה לכולם)
  });
  if (r.status === 429) cool.set(s.name, now + retryAfterMs(r.headers && r.headers.get && r.headers.get("Retry-After"), now));
  if (!r.ok) throw new Error(`HTTP ${r.status} ${(await r.text()).slice(0, 120).replace(/\s+/g, " ")}`);
  const j = await r.json();
  return j.ac || j.aircraft || [];
}

// רק השדות שהאפליקציה והשרת באמת קוראים, בלי כל מטען ה-ADS-B הגולמי
const FIELDS = ["hex", "flight", "r", "t", "desc", "category", "dbFlags", "lat", "lon", "alt_baro", "alt_geom",
  "gs", "track", "track_rate", "true_heading", "baro_rate", "geom_rate", "seen_pos", "ownOp", "squawk", "emergency"];
const NUM_FIELDS = new Set(["lat", "lon", "alt_baro", "alt_geom", "gs", "track", "track_rate", "true_heading", "baro_rate", "geom_rate", "seen_pos", "dbFlags"]);
const STR_FIELDS = new Set(["hex", "flight", "r", "t", "desc", "category", "ownOp", "squawk", "emergency"]);
// ערכי מצב חירום מוכרים ב-ADS-B; כל ערך אחר נזרק
const EMERG = new Set(["general", "lifeguard", "minfuel", "nordo", "unlawful", "downed"]);
// רשומה פגומה ממקור לא מפילה ריצה: שדות בטיפוס שגוי נזרקים, מיקום לא תקין פוסל את הרשומה
export function cleanRecord(a) {
  if (!a || typeof a !== "object") return null;
  if (typeof a.hex !== "string" || !/^[0-9a-f]{6}$/i.test(a.hex)) return null;
  if (!Number.isFinite(a.lat) || !Number.isFinite(a.lon) || Math.abs(a.lat) > 90 || Math.abs(a.lon) > 180) return null;
  const out = {};
  for (const f of FIELDS) {
    const v = a[f];
    if (v === undefined) continue;
    if (f === "alt_baro" && v === "ground") { out[f] = v; continue; }
    if (NUM_FIELDS.has(f)) { if (Number.isFinite(v)) out[f] = v; }
    else if (STR_FIELDS.has(f)) { if (typeof v === "string") out[f] = v.slice(0, 80); }
  }
  out.hex = out.hex.toLowerCase();
  if (out.flight) out.flight = out.flight.trim().toUpperCase();
  if (out.t) out.t = out.t.trim().toUpperCase();
  if (out.gs != null && (out.gs < 0 || out.gs > 1300)) delete out.gs;
  if (out.track_rate != null && (out.track_rate < -3 || out.track_rate > 3)) delete out.track_rate;
  for (const f of ["track", "true_heading"]) if (out[f] != null) out[f] = ((out[f] % 360) + 360) % 360;
  if (typeof out.alt_baro === "number" && (out.alt_baro < -2000 || out.alt_baro > 65000)) delete out.alt_baro;
  // קוד חירום: רק ארבע ספרות, ומצב חירום רק כשהוא באמת חירום
  if (out.squawk != null && !/^[0-7]{4}$/.test(out.squawk)) delete out.squawk;
  if (out.emergency != null) { out.emergency = out.emergency.trim().toLowerCase(); if (!EMERG.has(out.emergency)) delete out.emergency; }
  return out;
}
export function slim(a) { return cleanRecord(a) || {}; }

// כשמקורות חלוקים על מיקום מטוס (למשל MLAT שגוי ממקור אחד), הדיווח שמסכים עם
// האחרים מנצח על פני הדיווח הטרי ביותר. בשוויון: הטרי ביותר.
export function bestReport(list) {
  list = (Array.isArray(list) ? list : []).filter(a => a && Number.isFinite(a.lat) && Number.isFinite(a.lon));
  if (!list.length) return {};
  // מקדמים כל דיווח לגיל אפס לפני ההשוואה, כדי שדיווחים ישנים שמסכימים לא ינצחו דיווח טרי
  const at = a => {
    const age = Math.min(a.seen_pos || 0, 60), d = (a.gs || 0) * 1.852 / 3600 * age, r = (a.track ?? a.true_heading ?? 0) * Math.PI / 180;
    const ky = 111.13292 - 0.55982 * Math.cos(2 * a.lat * Math.PI / 180), kx = Math.max(5, 111.32 * Math.cos(a.lat * Math.PI / 180));
    return [a.lat + Math.cos(r) * d / ky, a.lon + Math.sin(r) * d / kx];
  };
  const score = a => { const [la, lo] = at(a); const ky = 111.13292 - 0.55982 * Math.cos(2 * la * Math.PI / 180), kx = Math.max(5, 111.32 * Math.cos(la * Math.PI / 180)); return list.filter(b => { const [lb, lob] = at(b); return Math.hypot((la - lb) * ky, (((lo - lob + 540) % 360) - 180) * kx) <= 5; }).length; };
  const best = [...list].sort((x, y) => score(y) - score(x)
    || (x.seen_pos ?? 99) - (y.seen_pos ?? 99))[0];
  const out = { ...best };
  const [bla, blo] = at(best), ky = 111.13292 - 0.55982 * Math.cos(2 * bla * Math.PI / 180), kx = Math.max(5, 111.32 * Math.cos(bla * Math.PI / 180));
  for (const f of ["flight", "r", "t", "desc", "category", "gs", "track", "track_rate", "alt_baro", "dbFlags", "ownOp", "squawk", "emergency"])
    if (out[f] == null) {
      const donor = list.find(a => a[f] != null && a[f] !== "ground" && (a.seen_pos ?? 0) <= (f === "track_rate" ? 15 : 60)
        && Math.hypot((at(a)[0] - bla) * ky, (((at(a)[1] - blo + 540) % 360) - 180) * kx) <= 5);
      if (donor) out[f] = donor[f];
    }
  return out;
}

// מקורות חיים: adsb.fi + adsb.lol בלבד. opts: { fetcher, key } (key = ADSB_LOL_API_KEY מה-Worker)
export async function planes(la, lo, opts = {}) {
  const fetcher = opts.fetcher || fetch;
  const res = await Promise.allSettled(SOURCES.map(s => fromSource(s, la, lo, fetcher, Date.now(), opts.key || "")));
  const byHex = new Map();
  const ok = [], failed = [];
  res.forEach((r, i) => {
    if (r.status !== "fulfilled") { failed.push(SOURCES[i].name); return; }
    ok.push(SOURCES[i].name);
    for (const raw of Array.isArray(r.value) ? r.value : []) {
      const a = cleanRecord(raw);
      if (!a) continue;
      if (!byHex.has(a.hex)) byHex.set(a.hex, []);
      byHex.get(a.hex).push(a);
    }
  });
  return { ac: [...byHex.values()].map(l => slim(bestReport(l))), sources: ok, failed, now: Date.now() }; // בלי פרטי שגיאות מקור החוצה
}

// מטמון תא-מיקום בזיכרון ה-isolate: לקוח ששואל כל 8 שניות וה-cron של הדקה חולקים
// משיכה אחת ל-25 שניות לתא של 0.05 מעלות, כדי לא לשרוף את מכסת adsb.lol/adsb.fi.
// בקשות מקבילות לאותו תא חולקות את אותה משיכה (אין stampede). כשל מלא לא נשמר.
export const PLANES_TTL_MS = 8000; // כמו קצב הבדיקה של האפליקציה, כדי שכל בדיקה תקבל מיקום חדש (סריקה 4, ממצא 14)
const cellCache = new Map(); // "lat,lon" -> { at, data }
const cellFlight = new Map(); // "lat,lon" -> Promise
export const snapCell = v => (Math.round(v * 20) / 20).toFixed(2);
export function clearPlanesCache() { cellCache.clear(); cellFlight.clear(); direct.off = 0; direct.probe = 0; fbCalls.length = 0; }
// מפסק: כששני המקורות נכשלים, מפסיקים לפנות אליהם ישירות ל-10 דקות (פנייה חוזרת היא עוד "סירוב"
// שמאריך את החסימה של כתובת Cloudflare), ובודקים אותם שוב לכל היותר פעם ב-3 דקות. בינתיים רק הגיבוי.
export const DIRECT_OFF_MS = 600000, DIRECT_PROBE_MS = 180000, FALLBACK_PER_MIN = 60;
const direct = { off: 0, probe: 0 };
export const directState = () => ({ ...direct });
const fbCalls = []; // זמני פניות לגיבוי בדקה האחרונה, תקרה גלובלית ב-isolate נגד הגברה
// גיל נתוני הגיבוי: מטמון ה-CDN שלו (Age) או השעון שבתשובה, עד 60 שניות
export function fallbackAge(r, j, now = Date.now()) {
  const a = Number(r && r.headers && r.headers.get && r.headers.get("age")) || 0;
  const b = j && Number.isFinite(+j.now) ? (now - +j.now) / 1000 : 0;
  return Math.max(0, Math.min(60, Math.max(a, b)));
}
export async function planesCached(la, lo, opts = {}) {
  const key = snapCell(la) + "," + snapCell(lo), now = opts.now || Date.now();
  const hit = cellCache.get(key);
  if (hit && now - hit.at < PLANES_TTL_MS) return { ...hit.data, age: Math.round((now - hit.at) / 1000) }; // גיל הנתונים, כדי שהשרת יקדם את המטוסים
  if (cellFlight.has(key)) return cellFlight.get(key);
  const p = (async () => {
    const [cla, clo] = key.split(",");
    const skip = opts.fallback && now < direct.off && now - direct.probe < DIRECT_PROBE_MS;
    let data = skip ? { ac: [], sources: [], failed: ["skipped"], now } : await planes(cla, clo, opts);
    if (opts.fallback && !skip) { if (data.sources.length) direct.off = 0; else { direct.off = now + DIRECT_OFF_MS; direct.probe = now; } }
    // המקורות חוסמים/מגבילים את יציאת Cloudflare ברוב הבקשות (נמדד חי 2026-12-19:
    // רוב המשיכות הישירות נכשלו בשני המקורות, מדי פעם אחת עברה). בלי גיבוי אין התראות פוש.
    // לכן כששני המקורות נכשלים מושכים דרך כתובת היציאה הישנה (opts.fallback, PLANES_API),
    // ורק אז. כשהמקורות יאפשרו את Cloudflare (או עם מפתח adsb.lol) אפשר למחוק את הגיבוי.
    while (fbCalls.length && now - fbCalls[0] > 60000) fbCalls.shift();
    if (!data.sources.length && opts.fallback && fbCalls.length < FALLBACK_PER_MIN) {
      fbCalls.push(now);
      try {
        const fetcher = opts.fetcher || fetch;
        const r = await fetcher(`${opts.fallback}?lat=${cla}&lon=${clo}`,
          { headers: { "User-Agent": "SkyAbove/1.0 (+https://github.com/ShiranCohen86/sky-above)", Accept: "application/json", ...(opts.fallbackKey ? { "x-sky-key": opts.fallbackKey } : {}) },
            signal: AbortSignal.timeout(4500) }); // קצר מה-8 שניות של האפליקציה
        if (r.ok) {
          const j = await r.json();
          // הגיל של תשובת הגיבוי (מטמון ה-CDN שלו) נוסף למיקום של כל מטוס, ו-now הוא זמן המשיכה שלנו
          const age = fallbackAge(r, j, Date.now());
          const ac = (Array.isArray(j.ac) ? j.ac : []).map(cleanRecord).filter(Boolean).map(a => age ? { ...a, seen_pos: Math.round(((a.seen_pos || 0) + age) * 10) / 10 } : a);
          if (Array.isArray(j.sources) && j.sources.length)
            data = { ac, sources: j.sources, failed: Array.isArray(j.failed) ? j.failed : [], now: Date.now(), via: "fallback" };
        }
      } catch { /* גם הגיבוי נפל: מחזירים את כשל המקורות המקורי */ }
    }
    if (data.sources.length) {
      if (cellCache.size > 200) cellCache.delete(cellCache.keys().next().value);
      cellCache.set(key, { at: now, data });
    }
    return data;
  })();
  cellFlight.set(key, p);
  try { return await p; } finally { cellFlight.delete(key); }
}
