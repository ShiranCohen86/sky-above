// השמיים מעלינו - משיכת נתוני טיסות מכל המקורות במקביל ואיחוד התשובות. רץ ב-Cloudflare Worker (גם API וגם cron).

import { srcOff } from "./licensed.mjs";
const NM = 60; // רדיוס במיילים ימיים (111 ק"מ): מנוי בקצה תא הסריקה מקבל גם מטוס מהיר 5 דקות מראש (ממצא 58)
const SOURCES = [
  { name: "adsb.fi", url: (la, lo) => `https://opendata.adsb.fi/api/v3/lat/${la}/lon/${lo}/dist/${NM}` },
  { name: "adsb.lol", url: (la, lo) => `https://api.adsb.lol/v2/point/${la}/${lo}/${NM}` },
  // FlyItalyADSB: רדיוס בק"מ (לא NM), מפתח ב-X-Api-Key מהשרת בלבד. בלי מפתח המקור כבוי בשקט (pickSources).
  // חינמי: 30/דקה, 300K/חודש, עד 500 ק"מ. קרדיט באפליקציה: Flight data: FlyItalyADSB (flyitalyadsb.com), CC BY-SA 4.0
  { name: "FlyItalyADSB", url: (la, lo) => `https://api.flyitalyadsb.com/v2/lat/${la}/lon/${lo}/dist/111` }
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
export const cleanKey = k => String(k || "").replace(/\s+/g, "").replace(/^(["'])(.*)\1$/, "$2");
export async function fromSource(s, la, lo, fetcher = fetch, now = Date.now(), key = "") {
  key = cleanKey(key); // מפתח שהודבק עם רווח/שורה חדשה/גרשיים מהדשבורד לא נפסל כ-401
  if (coolingUntil(s.name) > now) throw new Error("HTTP 429 cooling down");
  const call = k => fetcher(s.url(la, lo), {
    headers: { "User-Agent": "SkyAbove/1.0 (+https://github.com/ShiranCohen86/sky-above)", Accept: "application/json",
      ...(k && s.name === "adsb.lol" ? { "x-api-key": k } : k && s.name === "FlyItalyADSB" ? { "X-Api-Key": k } : {}) },
    signal: AbortSignal.timeout(SOURCE_MS) // מקור תקוע לא מעכב את כל התשובה (allSettled מחכה לכולם)
  });
  let r, calls = 1;
  try { r = await call(key); } catch (e) { e.calls = calls; throw e; }
  // adsb.lol עובד גם בלי מפתח (מכסה אנונימית), אבל מפתח שגוי/פג/מוגבל-IP נדחה ב-401.
  // מפתח רע לא יכול להחמיר מצב מול בלי מפתח: ניסיון אחד נוסף בלי מפתח.
  if (s.name === "adsb.lol" && key && (r.status === 401 || r.status === 403)) { r.body?.cancel?.().catch(() => {}); calls = 2; try { r = await call(""); } catch (e) { e.calls = calls; throw e; } }
  if (r.status === 429) cool.set(s.name, now + retryAfterMs(r.headers && r.headers.get && r.headers.get("Retry-After"), now));
  if (!r.ok) { const e = new Error(`HTTP ${r.status} ${(await r.text()).slice(0, 120).replace(/\s+/g, " ")}`); e.calls = calls; throw e; }
  let j; try { j = await r.json(); } catch (e) { e.calls = calls; throw e; }
  const list = j && (j.ac || j.aircraft); // מקור שמחזיר משהו שאינו רשימה לא מפיל את הריצה
  const out = Array.isArray(list) ? list : []; Object.defineProperty(out, "calls", { value: calls }); return out;
}

// רק השדות שהאפליקציה והשרת באמת קוראים, בלי כל מטען ה-ADS-B הגולמי
const FIELDS = ["hex", "flight", "r", "t", "desc", "category", "dbFlags", "lat", "lon", "alt_baro", "alt_geom",
  "gs", "track", "track_rate", "true_heading", "baro_rate", "geom_rate", "seen_pos", "seen", "ownOp", "squawk", "emergency", "type", "disputed", "lq", "rel"];
const NUM_FIELDS = new Set(["lat", "lon", "alt_baro", "alt_geom", "gs", "track", "track_rate", "true_heading", "baro_rate", "geom_rate", "seen_pos", "seen", "dbFlags", "disputed", "lq", "rel"]);
const STR_FIELDS = new Set(["hex", "flight", "r", "t", "desc", "category", "ownOp", "squawk", "emergency", "type"]);
// ערכי מצב חירום מוכרים ב-ADS-B; כל ערך אחר נזרק
const EMERG = new Set(["general", "lifeguard", "minfuel", "nordo", "unlawful", "downed"]);
// מהירות הקרקע הגבוהה ביותר שסבירה, בקשרים, עם מרווח לרוח גב חזקה. מעליה זו שגיאת מדידה (בעיקר MLAT):
// ססנה 172 הופיעה חי ב-1,133 קשר, וחיזוי כזה מתריע על מטוס שרחוק 50 ק"מ. המהירות נזרקת והמטוס נשאר על המפה.
// קרב, וצבאי בלי דגם מוכר, נשארים עם התקרה הכללית.
const GS_CLASS = { small: 350, heli: 300, prop: 650, narrow: 850, wide: 850, giant: 850, biz: 850 };
const GS_CATEGORY = { A1: 650, A2: 850, A3: 850, A4: 850, A5: 850, A7: 400 }; // A1 כולל סילוני מנהלים קלים (כ-450 ועוד רוח גב), A7 גם מטי-רוטור
// קלים נפוצים שאינם בטבלת הדגמים. מ-MLAT הם מגיעים לרוב בלי קטגוריה, ובלי הרשימה לא הייתה להם תקרה
const GS_LIGHT = new Set(("C162 C170 C177 C205 C207 C210 C310 C337 C402 C421 PA18 PA24 PA31 PA32 PA34 PA38 PA44 P28B P28R P28T P32R BE23 BE33 BE35 BE36 BE55 BE58 BE76 "
  + "M20P M20T AA5 DR40 DV20 P06T P208 EV97 AP32 TEXA SVNH").split(" "));
function maxGs(a) {
  // טבלת הדגמים (cats.js) נטענת ב-Worker דרך alerts.mjs. ביציאת הגיבוי ב-Vercel היא לא קיימת,
  // ושם פועלת רק הקטגוריה; ה-Worker מנקה שוב כל רשומה שמגיעה משם.
  const c = globalThis.ACINFO?.[a.t]?.c;
  return (c ? GS_CLASS[c] : GS_LIGHT.has(a.t) ? 400 : a.dbFlags & 1 ? 0 : GS_CATEGORY[a.category]) || 1300;
}
// רשומה פגומה ממקור לא מפילה ריצה: שדות בטיפוס שגוי נזרקים, מיקום לא תקין פוסל את הרשומה
export function cleanRecord(a) {
  if (!a || typeof a !== "object") return null;
  if (typeof a.hex !== "string" || !/^~?[0-9a-f]{6}$/i.test(a.hex)) return null;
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
  if (out.gs != null && (out.gs < 0 || out.gs > maxGs(out))) delete out.gs;
  if (out.track_rate != null && (out.track_rate < -3 || out.track_rate > 3)) delete out.track_rate;
  for (const f of ["track", "true_heading"]) if (out[f] != null) out[f] = ((out[f] % 360) + 360) % 360;
  if (typeof out.alt_baro === "number" && (out.alt_baro < -2000 || out.alt_baro > 65000)) delete out.alt_baro;
  // ולידציית שרת כמו בלקוח (ממצא 18): ערך מחוץ לטווח נזרק, לא הופך לניסוח שקרי בפוש
  if (out.alt_geom != null && (out.alt_geom < -2000 || out.alt_geom > 65000)) delete out.alt_geom;
  for (const f of ["baro_rate", "geom_rate"]) if (out[f] != null && Math.abs(out[f]) > 10000) delete out[f];
  // גיל מיקום מחוץ לטווח לא נמחק: מחיקה נקראת במורד הזרם כ-0, כלומר מיקום ישן
  // היה הופך לטרי ומתריע. מקבעים ל-61, מעל סף ה-stale (60), כך שהוא נפסל מהתראה.
  if (out.seen_pos != null && (out.seen_pos < 0 || out.seen_pos > 3600)) out.seen_pos = 61;
  if (out.seen != null && (out.seen < 0 || out.seen > 3600)) out.seen = 61;
  if (out.rel != null) out.rel = Math.max(0, Math.min(100, Math.round(out.rel)));
  if (out.type != null && !/^[a-z0-9_]{1,20}$/.test(out.type)) delete out.type;
  if (out.disputed !== 1) delete out.disputed;
  // המטוס עצמו מדווח שהמיקום שלו לא אמין (טעות אפשרית מעל כ-1 ק"מ). למדידה בלבד, לא משפיע על התראות. נשמר גם במעבר דרך ה-fallback.
  // רק בשידור של המטוס עצמו: במיקום שחושב מהקרקע (mlat, tisb) אפס פירושו "לא ידוע", לא "גרוע"
  if (out.lq !== 1) delete out.lq;
  if (ownPosition(out) && [a.nic, a.nac_p].some(v => Number.isFinite(v) && v >= 0 && v < 5)) out.lq = 1;
  // קוד חירום: רק ארבע ספרות, ומצב חירום רק כשהוא באמת חירום
  if (out.squawk != null && !/^[0-7]{4}$/.test(out.squawk)) delete out.squawk;
  if (out.emergency != null) { out.emergency = out.emergency.trim().toLowerCase(); if (!EMERG.has(out.emergency)) delete out.emergency; }
  return out;
}
export const ownPosition = a => /^ads[br]_/.test(a?.type || ""); // המטוס שידר את המיקום בעצמו
export function slim(a) { const o = cleanRecord(a) || {}; delete o.seen; return o; } // seen פנימי למיזוג, לא נשלח ללקוח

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
  // בשוויון הסכמה: ADS-B אמיתי מנצח MLAT/TIS-B, גם אם ה-MLAT טרי יותר (ממצא 4)
  const rank = a => a.type === "mlat" ? 0 : String(a.type || "").startsWith("tisb") || String(a.hex).startsWith("~") ? 1 : 2;
  const best = [...list].sort((x, y) => score(y) - score(x) || rank(y) - rank(x)
    || (x.seen_pos ?? 99) - (y.seen_pos ?? 99) || (x.seen ?? 99) - (y.seen ?? 99))[0];
  const out = { ...best };
  // מקורות חלוקים (PR 98): דיווח אחר באותה רמת אמינות, באותה הסכמה ובאותו גיל בערך, יותר מ-5 ק"מ מהנבחר.
  // אין דרך לדעת מי צודק, אז המטוס מסומן ולא מתריע (חוץ ממצוקה)
  // מרווח: 5 ק"מ ועוד 30 שניות טיסה, כי שני המקורות נקראים ברגעים שונים (בסריקה, fi מרווח בשנייה בין קריאות)
  const tol = b => 5 + Math.max(best.gs || 0, b.gs || 0) * 1.852 * 30 / 3600; // המהיר מבין השניים
  const far = (a, b) => { const [la, lo] = at(a), [lb, lob] = at(b), k = 111.13292 - 0.55982 * Math.cos(2 * la * Math.PI / 180); return Math.hypot((la - lb) * k, (((lo - lob + 540) % 360) - 180) * Math.max(5, 111.32 * Math.cos(la * Math.PI / 180))) > tol(a); };
  const rival = list.find(a => a !== best && far(a, best) && score(a) === score(best) && rank(a) === rank(best)
    && Math.abs((a.seen_pos ?? 99) - (best.seen_pos ?? 99)) <= 20 && (a.seen_pos ?? 99) <= 60);
  // מחלוקת שכבר נמצאה בדרך (ב-Vercel, לפני האיחוד מחדש ב-Worker) נשמרת, אלא אם דיווח אחר מסכים עם הנבחר
  if (rival || (score(best) < 2 && list.some(a => a.disputed === 1 && (a.seen_pos ?? 99) <= 60))) out.disputed = 1; else delete out.disputed;
  // ציון אמינות 0-100: גיל מיקום, הסכמת מקורות, MLAT/TIS-B, דיוק נמוך (lq) ומחלוקת/קפיצה (disputed).
  // מתחת ל-40 לא מתריעים (cats.js alertableOf, שרת+לקוח); מצוקה ומעקב ידני עוברים עם אזהרה.
  const ageS = best.seen_pos ?? 25;
  out.rel = Math.max(0, Math.min(100, Math.round(100 - Math.min(50, Math.max(0, ageS - 5))
    - (rank(best) === 0 ? 25 : rank(best) === 1 ? 15 : 0) - (best.lq === 1 ? 20 : 0)
    - (out.disputed === 1 ? 60 : 0) - (list.length > 1 ? 20 * (1 - score(best) / list.length) : 0))));
  delete out.seen;
  const [bla, blo] = at(best), ky = 111.13292 - 0.55982 * Math.cos(2 * bla * Math.PI / 180), kx = Math.max(5, 111.32 * Math.cos(bla * Math.PI / 180));
  for (const f of ["flight", "r", "t", "desc", "category", "gs", "track", "track_rate", "alt_baro", "dbFlags", "ownOp", "squawk", "emergency"]) {
    // הדגם כבר הושלם (t ו-category קודמים ל-gs): מהירות שהוא לא מסוגל לה מפנה מקום לדיווח תקין
    const cap = f === "gs" ? maxGs({ ...out, dbFlags: out.dbFlags ?? list.find(a => a.dbFlags != null)?.dbFlags }) : Infinity;
    if (f === "gs" && out.gs > cap) delete out.gs;
    if (out[f] == null) {
      const donor = list.find(a => a[f] != null && a[f] !== "ground" && !(a[f] > cap) && (a.seen_pos ?? 0) <= (f === "track_rate" ? 15 : 60)
        && Math.hypot((at(a)[0] - bla) * ky, (((at(a)[1] - blo + 540) % 360) - 180) * kx) <= 5);
      if (donor) out[f] = donor[f];
    }
  }
  return out;
}

// בחירת מקורות מקצה לקצה: opts.sources הוא תת-קבוצה של ["adsb.fi","adsb.lol"].
// לא צוין = שני המקורות (תאימות). צוין = רק אלה, גם ב-fallback: סריקת fi-בלבד
// לעולם לא נוגעת ב-adsb.lol, לא ישירות ולא דרך יציאת הגיבוי. שם לא מוכר נזרק,
// ורשימה ריקה אחרי הסינון לא "מתקנת" את עצמה לשני המקורות (זה היה שורף lol בשקט).
export const SOURCE_NAMES = SOURCES.map(s => s.name);
export function pickSources(want, flyKey = "") {
  // בלי רשימה = fi+lol בלבד (תאימות): FlyItalyADSB נכנס רק כשמבקשים אותו במפורש ויש מפתח שרת.
  if (!Array.isArray(want)) return SOURCES.filter(s => s.name !== "FlyItalyADSB" && !srcOff(s.name));
  const names = new Set(want.map(w => w === "fi" ? "adsb.fi" : w === "lol" ? "adsb.lol" : w === "fly" ? "FlyItalyADSB" : w));
  return SOURCES.filter(s => names.has(s.name) && !srcOff(s.name) && (s.name !== "FlyItalyADSB" || flyKey));
}
// adsb.fi מוגבל בקצב בלבד (בערך בקשה לשנייה), לא במכסה יומית. כשמבקשים
// (opts.fiGapMs, סריקת ה-cron), תחילות קריאות fi ישירות מרווחות ביניהן,
// כדי שכל הקבוצות ייסרקו כל דקה בלי להציף את fi ולקבל 429.
let fiChain = Promise.resolve(), lastFiStart = 0;
async function fiGate(gapMs) {
  if (!(gapMs > 0)) return;
  let release;
  const prev = fiChain;
  fiChain = new Promise(r => { release = r; });
  await prev;
  const wait = lastFiStart + gapMs - Date.now();
  if (wait > 0) await new Promise(r => setTimeout(r, wait));
  lastFiStart = Date.now();
  release();
}

// מקורות חיים: adsb.fi + adsb.lol, ובמפורש גם FlyItalyADSB כשיש מפתח שרת.
// opts: { fetcher, key, flyKey, flyGate, sources, fiGapMs } (key = ADSB_LOL_API_KEY,
// flyKey = FLYITALYADSB_API_KEY, שניהם מה-Worker בלבד). flyGate מגן על מכסת
// FlyItaly החינמית (30/דקה, 300K/חודש): סגור = המקור יורד בשקט, לא כשל ולא חלקי.
// ספירה כנה לפי מקור: calls, lolCalls (מכסה יומית), fiCalls, flyCalls.
// מקור בקירור 429 לא נקרא ולא נספר.
// failCode מגבול fallback: רק שמות מבוקשים וקוד HTTP שלם, שום גוף/ערך חופשי החוצה
export const cleanFailCode = (fc, names) => Object.fromEntries((names||[]).filter(n => Number.isInteger(fc?.[n]) && fc[n] >= 100 && fc[n] <= 599).map(n => [n, fc[n]]));
export async function planes(la, lo, opts = {}) {
  opts = { ...opts, key: cleanKey(opts.key), flyKey: cleanKey(opts.flyKey), fallbackKey: cleanKey(opts.fallbackKey) };
  const fetcher = opts.fetcher || fetch;
  let selected = pickSources(opts.sources, opts.flyKey);
  if (opts.flyGate && selected.some(x => x.name === "FlyItalyADSB") && coolingUntil("FlyItalyADSB") <= Date.now()
    && !(await opts.flyGate().catch(() => false))) selected = selected.filter(x => x.name !== "FlyItalyADSB");
  const attempted = selected.filter(s => coolingUntil(s.name) <= Date.now());
  const res = await Promise.allSettled(selected.map(async s => {
    if (s.name === "adsb.fi" && coolingUntil(s.name) <= Date.now()) await fiGate(opts.fiGapMs);
    return fromSource(s, la, lo, fetcher, Date.now(), s.name === "FlyItalyADSB" ? opts.flyKey || "" : opts.key || "");
  }));
  const byHex = new Map(), perSrc = new Map();
  const ok = [], failed = [], failCode = {}, extra = {};
  res.forEach((r, i) => {
    extra[selected[i].name] = Math.max(0, (r.status === "fulfilled" ? r.value?.calls : r.reason?.calls) - 1) || 0;
    if (r.status !== "fulfilled") { failed.push(selected[i].name);
      const m = /HTTP (\d{3})/.exec(String(r.reason?.message || "")); if (m) failCode[selected[i].name] = Number(m[1]); return; }
    ok.push(selected[i].name);
    const mine = new Map();
    for (const raw of Array.isArray(r.value) ? r.value : []) {
      const a = cleanRecord(raw);
      if (!a) continue;
      if (!mine.has(a.hex) || (a.seen_pos ?? 9e9) < (mine.get(a.hex).seen_pos ?? 9e9)) mine.set(a.hex, a);
      if (!byHex.has(a.hex)) byHex.set(a.hex, []);
      byHex.get(a.hex).push(a);
    }
    perSrc.set(selected[i].name, mine);
  });
  const srcStats = {};
  for (const s of selected) {
    const mine = perSrc.get(s.name);
    if (!mine) { srcStats[s.name] = { ok: false, failCode: failCode[s.name] || null, ac: 0, unique: 0, medSeen: null }; continue; }
    const ages = [...mine.values()].map(a => a.seen_pos).filter(Number.isFinite).sort((x, y) => x - y);
    let unique = 0;
    for (const hex of mine.keys()) if ([...perSrc.values()].filter(m => m.has(hex)).length === 1) unique++;
    srcStats[s.name] = { ok: true, ac: mine.size, unique, medSeen: ages.length ? ages[Math.floor(ages.length / 2)] : null };
  }
  return { ac: [...byHex.values()].map(l => slim(bestReport(l))), sources: ok, failed, failCode, srcStats, now: Date.now(),
    requested: selected.map(s => s.name), calls: attempted.length + Object.values(extra).reduce((a, b) => a + b, 0),
    fiCalls: attempted.filter(s => s.name === "adsb.fi").length + (extra["adsb.fi"] || 0),
    lolCalls: attempted.filter(s => s.name === "adsb.lol").length + (extra["adsb.lol"] || 0),
    flyCalls: attempted.filter(s => s.name === "FlyItalyADSB").length + (extra.FlyItalyADSB || 0) }; // בלי פרטי שגיאות מקור החוצה
}

// מטמון תא-מיקום בזיכרון ה-isolate: לקוח ששואל כל 8 שניות וה-cron של הדקה חולקים
// משיכה אחת ל-25 שניות לתא של 0.1 מעלות, כדי לא לשרוף את מכסת adsb.lol/adsb.fi.
// תא גס יותר = פחות תאים פעילים = פחות משיכות מקור לאותם משתמשים (סקייל):
// רדיוס המשיכה 111 ק"מ מכסה את הסטייה מהמרכז (עד ~8 ק"מ) ועדיין רואה 90+ ק"מ.
// המפתח כולל את בחירת המקורות: תוצאת fi-בלבד לא מוגשת למי שביקש העשרת lol ולהפך.
// בקשות מקבילות לאותו תא+מקורות חולקות את אותה משיכה (אין stampede). כשל מלא לא נשמר.
// פגיעת מטמון / הצטרפות למשיכה / בלם כשל מחזירים calls=0: הקריאה נספרה פעם אחת
// אצל מי שבאמת משך, ולא נספרת שוב בכל שימוש חוזר.
export const PLANES_TTL_MS = 25000;
const cellCache = new Map(); // "lat,lon|מקורות" -> { at, data }
const cellFlight = new Map(); // "lat,lon|מקורות" -> Promise
// בלם revalidation: כשל מלא לא מנוסה שוב מול המקורות יותר מפעם ב-20 שניות לתא,
// אחרת retry מהיר של לקוחות בזמן תקלה שורף את מכסת adsb.lol של ה-fallback תוך שעה
export const FAIL_THROTTLE_MS = 20000;
const cellFail = new Map(); // "lat,lon|מקורות" -> { at, data }
export const snapCell = v => (Math.round(v * 10) / 10).toFixed(2);
export function clearPlanesCache() { cellCache.clear(); cellFlight.clear(); cellFail.clear(); lastFiStart = 0; }
const noCalls = data => ({ ...data, calls: 0, fiCalls: 0, lolCalls: 0, flyCalls: 0 });
// stale-while-error (רק כשמבקשים, opts.staleMs — ה-API של הלקוח, לא cron ההתראות):
// כשל מלא של המקורות מגיש את הנתון האחרון עד 120 שניות, מסומן stale עם גיל כן,
// במקום 502 שמציג "אין חיבור" מעל מטוסים תקינים מלפני רגע. מוחל אצל הקורא,
// אחרי המשיכה המשותפת, כדי שקורא בלי staleMs (cron) לא יקבל stale ממי שהתחיל ראשון.
// הספירה ב-stale היא של ניסיון המשיכה שנכשל עכשיו, לא של הנתון הישן מהמטמון.
async function staleOr(p, hit, opts, now) {
  const data = await p;
  const at = Math.max(now, Date.now()); // גיל כן בזמן המסירה, לא בתחילת המשיכה הכושלת
  if (!data.sources.length && hit && opts.staleMs && at - hit.at <= opts.staleMs)
    return { ...hit.data, failed: data.failed, failCode: data.failCode || {}, stale: true, age: Math.round((at - hit.at) / 1000) + (hit.data.age || 0),
      calls: data.calls || 0, fiCalls: data.fiCalls || 0, lolCalls: data.lolCalls || 0, flyCalls: data.flyCalls || 0 };
  return data;
}
export async function planesCached(la, lo, opts = {}) {
  opts = { ...opts, key: cleanKey(opts.key), flyKey: cleanKey(opts.flyKey), fallbackKey: cleanKey(opts.fallbackKey) };
  const requested = pickSources(opts.sources, opts.flyKey).map(s => s.name);
  const cell = snapCell(la) + "," + snapCell(lo);
  const key = cell + "|" + (requested.join("+") || "none"), now = opts.now || Date.now();
  const hit = cellCache.get(key);
  // ממצא 5 (סקירה 23.12): נתון שהגיע כבר ישן (fallback) נשמר רק עד שהגיל הכולל מגיע ל-25 שניות, ולפחות 5 שניות כדי לא למשוך שוב בכל בקשה
  if (hit && now - hit.at < Math.max(5000, PLANES_TTL_MS - (hit.data.age || 0) * 1000))
    return { ...noCalls(hit.data), cached: true, age: Math.round((now - hit.at) / 1000) + (hit.data.age || 0) }; // גיל הנתונים, כדי שהשרת יקדם את המטוסים
  if (cellFlight.has(key)) // מי שהצטרף למשיכה קיימת לא סופר אותה שוב
    return staleOr(cellFlight.get(key).then(noCalls), hit, opts, now);
  const lastFail = cellFail.get(key);
  if (lastFail && now - lastFail.at < FAIL_THROTTLE_MS)
    return staleOr(Promise.resolve(noCalls(lastFail.data)), hit, opts, now); // תשובה מיידית, בלי לשרוף מקורות ובלי לספור שוב
  const p = (async () => {
    const [cla, clo] = cell.split(",");
    let data = await planes(cla, clo, opts);
    // adsb.fi מה-Worker נכשל ברוב הדגימות (נמדד חי 2026-12-19: יציאת Cloudflare
    // נחסמת/מוגבלת), וה-fallback (יציאת Vercel הישנה, opts.fallback/PLANES_API)
    // נושא את העומס. לכן כל מקור מבוקש שנכשל ישירות נמשך דרך ה-fallback עם
    // פרמטר src מפורש — fi-בלבד מבקש src=fi ולא נוגע ב-lol גם שם, העשרת lol
    // שנכשלה מבקשת src=lol ונספרת במכסה. מקור שהצליח ישירות לא נמשך שוב.
    // fi חסר תמיד נמשך מה-fallback (אין מכסה יומית). lol/FlyItaly חסרים נמשכים
    // רק כשאין שום נתון ישיר: העשרה שנכשלה כשמקור אחר ענה לא שורפת קריאה שנייה.
    // data.requested הוא אחרי flyGate: מקור שירד בגלל מכסה לא חוזר דרך ה-fallback.
    const asked = Array.isArray(data.requested) ? data.requested : requested;
    let missing = asked.filter(n => !data.sources.includes(n)
      && (n === "adsb.fi" || !data.sources.length));
    // ניסיון FlyItaly נוסף דרך ה-fallback נספר שוב ב-flyGate, כדי שמכסת 30/דקה
    // ו-300K/חודש תכסה ישיר+גיבוי יחד ולא תיכפל כשהישיר חסום.
    if (missing.includes("FlyItalyADSB") && opts.fallback && opts.flyGate
      && !(await opts.flyGate().catch(() => false))) missing = missing.filter(n => n !== "FlyItalyADSB");
    // תקרה גלובלית על ה-fallback הציבורי (ממצא 7): קריאת cron לא מעבירה
    // gate ולא נחסמת; API ציבורי מעביר gate ב-DO, וכשהוא סגור לא שורפים
    // את יציאת ה-Vercel — מחזירים את תוצאת המקורות הישירים כמו שהיא.
    // ה-gate נבדק רק כשבאמת הולכים ל-fallback (חסר מקור ויש כתובת): בדיקה
    // מוקדמת הייתה שורפת תקציב גלובלי גם כשהמקור הישיר ענה תקין.
    if (missing.length && opts.fallback
      && (!opts.fallbackGate || await opts.fallbackGate().catch(() => false))) {
      const src = missing.length === 2 && missing.includes("adsb.fi") && missing.includes("adsb.lol") ? "both"
        : missing.map(n => n === "adsb.fi" ? "fi" : n === "adsb.lol" ? "lol" : "fly").join(",");
      // ניסיון fallback שורף קריאת מקור ביציאה הישנה לכל מקור חסר, גם כשהוא נכשל:
      // סופרים אותו לפי מקור תמיד, אחרת כשל מתמשך לא נראה בתקציב ה-lol היומי
      let fbCalls = missing.length;
      let fbFi = missing.includes("adsb.fi") ? 1 : 0;
      let fbLol = missing.includes("adsb.lol") ? 1 : 0;
      let fbFly = missing.includes("FlyItalyADSB") ? 1 : 0;
      const base = data;
      const counted = () => ({ ...base, calls: (base.calls || 0) + fbCalls,
        fiCalls: (base.fiCalls || 0) + fbFi, lolCalls: (base.lolCalls || 0) + fbLol,
        flyCalls: (base.flyCalls || 0) + fbFly });
      data = counted();
      try {
        const fetcher = opts.fetcher || fetch;
        const sep = opts.fallback.includes("?") ? "&" : "?";
        const r = await fetcher(`${opts.fallback}${sep}lat=${cla}&lon=${clo}&src=${src}`,
          { headers: { "User-Agent": "SkyAbove/1.0 (+https://github.com/ShiranCohen86/sky-above)", Accept: "application/json",
              ...(opts.fallbackKey ? { "x-sky-key": opts.fallbackKey } : {}) }, // סוד משותף אופציונלי (PLANES_API_KEY בשני הצדדים)
            signal: AbortSignal.timeout(5000) });
        if (!r.ok) { // 502 מה-fallback עדיין נושא failCode מסונן לאבחון (401 מפתח בצד Vercel)
          const j = await r.json().catch(() => null);
          if (j) data = { ...counted(), failCode: { ...cleanFailCode(data.failCode, asked), ...cleanFailCode(j.failCode, missing) } };
        } else {
          let j; try { j = await r.json(); } catch (e) { e.calls = calls; throw e; }
          const fbSources = (Array.isArray(j.sources) ? j.sources : []).filter(n => missing.includes(n));
          if (fbSources.length) {
            // תשובת CDN מהמטמון (x-vercel-cache: HIT) לא שרפה קריאת מקור הפעם
            const cdnHit = /HIT/i.test((r.headers && r.headers.get && r.headers.get("x-vercel-cache")) || "");
            if (cdnHit) { fbCalls = 0; fbFi = 0; fbLol = 0; fbFly = 0; }
            else if (Number.isFinite(j.calls)) { // ספירה כנה מה-fallback עצמו, כשיש
              fbCalls = j.calls;
              fbFi = Number.isFinite(j.fiCalls) ? j.fiCalls : fbFi;
              // fallback ישן שלא מכיר src עלול לשרוף lol גם בבקשת fi: סופרים אותו
              fbLol = Number.isFinite(j.lolCalls) ? j.lolCalls
                : (Array.isArray(j.sources) && j.sources.includes("adsb.lol") ? 1 : fbLol);
              fbFly = Number.isFinite(j.flyCalls) ? j.flyCalls
                : (Array.isArray(j.sources) && j.sources.includes("FlyItalyADSB") ? 1 : fbFly);
            }
            // גיל כן: נתון fallback עלול להיות בן ~30 שניות ממטמון CDN, לא מסתירים את זה
            const fbAge = Math.max(0, Math.min(180, Math.round((Date.now() - (j.now || Date.now())) / 1000)));
            // 2.47.1: הגיל נספר פעם אחת. בלי מקור ישיר הוא חוזר בשדה age (והקורא מוסיף אותו), ולכן לא נכנס גם ל-seen_pos.
            // רק כשמתמזגים עם מקור ישיר (age 0) הגיל נכנס לכל מטוס מה-fallback. נספר פעמיים, מטוסים נראו בני 60+ שניות, דהו ולא נספרו
            const fbAc = (Array.isArray(j.ac) ? j.ac : []).map(cleanRecord).filter(Boolean)
              .map(a => fbAge && data.sources.length ? { ...a, seen_pos: (Number(a.seen_pos) || 0) + fbAge } : a);
            const byHex = new Map();
            for (const a of [...(data.ac || []), ...fbAc]) {
              if (!byHex.has(a.hex)) byHex.set(a.hex, []);
              byHex.get(a.hex).push(a);
            }
            const sources = [...new Set([...data.sources, ...fbSources])];
            const fc = { ...cleanFailCode(data.failCode, asked), ...cleanFailCode(j.failCode, missing) }; sources.forEach(n => delete fc[n]);
            data = { ...counted(), ac: [...byHex.values()].map(l => slim(bestReport(l))),
              sources, failed: asked.filter(n => !sources.includes(n)), failCode: fc,
              now: data.sources.length ? data.now : (j.now || Date.now()), via: "fallback",
              age: data.sources.length ? 0 : fbAge };
          }
        }
      } catch { /* גם הגיבוי נפל: מחזירים את תוצאת המקורות הישירים, עם ספירת הניסיון */ }
    }
    if (!data.sources.length && opts.rescue && coolingUntil("adsb.lol") <= Date.now() && opts.rescueGate && await opts.rescueGate().catch(() => false)) {
      // הצלת חירום: fi ישיר + fallback נפלו, lol בריא — עדיף שמיים דלילים מ"אין חיבור"
      const r = await planes(cla, clo, { ...opts, sources: ["adsb.lol"], fallback: "", rescue: false });
      data = r.sources.length ? { ...r, via: "rescue", calls: (data.calls||0)+r.calls, fiCalls: data.fiCalls||0, lolCalls: (data.lolCalls||0)+r.lolCalls, flyCalls: data.flyCalls||0 } : { ...data, failed: [...new Set([...(data.failed||[]), ...r.failed])], failCode: { ...(data.failCode||{}), ...(r.failCode||{}) }, calls: (data.calls||0)+r.calls, lolCalls: (data.lolCalls||0)+r.lolCalls };
    }
    if (data.sources.length) {
      if (cellCache.size > 200) cellCache.delete(cellCache.keys().next().value);
      cellCache.set(key, { at: now, data });
      cellFail.delete(key);
    } else {
      if (cellFail.size > 200) cellFail.delete(cellFail.keys().next().value);
      cellFail.set(key, { at: now, data });
    }
    return data;
  })();
  cellFlight.set(key, p);
  try { return await staleOr(p, hit, opts, now); } finally { cellFlight.delete(key); }
}
