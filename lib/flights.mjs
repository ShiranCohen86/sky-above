// השמיים מעלינו - משיכת נתוני טיסות מכל המקורות במקביל ואיחוד התשובות. משותף ל-Vercel ול-Cloudflare.

const NM = 50; // רדיוס במיילים ימיים
const SOURCES = [
  { name: "adsb.fi", url: (la, lo) => `https://opendata.adsb.fi/api/v3/lat/${la}/lon/${lo}/dist/${NM}` },
  { name: "adsb.lol", url: (la, lo) => `https://api.adsb.lol/v2/point/${la}/${lo}/${NM}` }
];
const SOURCE_MS = 3500;
// airplanes.live סגר את ה-API החינמי באוגוסט 2026 (403 בלי מפתח), אז הוא הוסר.
// adsb.lol: מפתח חינמי (בקשה באתר) מכפיל את המכסה היומית; מוגדר ב-Vercel כ-ADSB_LOL_API_KEY.
const env = () => (globalThis.process && globalThis.process.env) || {};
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
export async function fromSource(s, la, lo, fetcher = fetch, now = Date.now()) {
  if (coolingUntil(s.name) > now) throw new Error("HTTP 429 cooling down");
  const r = await fetcher(s.url(la, lo), {
    headers: { "User-Agent": "SkyAbove/1.0 (+https://github.com/ShiranCohen86/sky-above)", Accept: "application/json",
      ...(s.name === "adsb.lol" && env().ADSB_LOL_API_KEY ? { "x-api-key": env().ADSB_LOL_API_KEY } : {}) },
    signal: AbortSignal.timeout(SOURCE_MS) // מקור תקוע לא מעכב את כל התשובה (allSettled מחכה לכולם)
  });
  if (r.status === 429) cool.set(s.name, now + retryAfterMs(r.headers && r.headers.get && r.headers.get("Retry-After"), now));
  if (!r.ok) throw new Error(`HTTP ${r.status} ${(await r.text()).slice(0, 120).replace(/\s+/g, " ")}`);
  const j = await r.json();
  return j.ac || j.aircraft || [];
}

// ---------- OpenSky ----------
// עובד רק כשמוגדרים OPENSKY_CLIENT_ID ו-OPENSKY_CLIENT_SECRET במשתני הסביבה של Vercel.
// לחשבון רגיל יש 4,000 קריאות ביום, אז התשובה נשמרת 30 שניות לכל אזור.
const OS_TOKEN_URL = "https://auth.opensky-network.org/auth/realms/opensky-network/protocol/openid-connect/token";
const OS_CAT = { 2: "A1", 3: "A2", 4: "A3", 5: "A4", 6: "A5", 7: "A6", 8: "A7", 9: "B1", 10: "B2", 11: "B3", 12: "B4", 14: "B6" };
let osToken = null;
const osCache = new Map();
export const openskyOn = () => !!(env().OPENSKY_CLIENT_ID && env().OPENSKY_CLIENT_SECRET);
async function osAuth(fetcher, force) {
  if (!force && osToken && osToken.exp > Date.now() + 60000) return osToken.v;
  const r = await fetcher(OS_TOKEN_URL, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "client_credentials", client_id: env().OPENSKY_CLIENT_ID, client_secret: env().OPENSKY_CLIENT_SECRET }),
    signal: AbortSignal.timeout(6000) });
  if (!r.ok) throw new Error(`token HTTP ${r.status}`);
  const j = await r.json();
  osToken = { v: j.access_token, exp: Date.now() + (j.expires_in || 1800) * 1000 };
  return osToken.v;
}
export function fromOpenSkyStates(states, nowSec) {
  const out = [];
  for (const v of states || []) {
    if (!v || v[5] == null || v[6] == null || v[8]) continue; // בלי מיקום או על הקרקע
    const alt = v[7] ?? v[13];
    out.push({ hex: String(v[0] || "").toLowerCase(), flight: (v[1] || "").trim(), lat: v[6], lon: v[5],
      alt_baro: alt == null ? undefined : Math.round(alt * 3.28084), gs: v[9] == null ? undefined : v[9] * 1.94384,
      track: v[10] ?? undefined, baro_rate: v[11] == null ? undefined : Math.round(v[11] * 196.85),
      squawk: v[14] || undefined, category: OS_CAT[v[17]], seen_pos: v[3] ? Math.max(0, nowSec - v[3]) : 30, src: "opensky" });
  }
  return out;
}
async function fromOpenSky(la, lo, fetcher = fetch) {
  const key = `${(+la).toFixed(1)},${(+lo).toFixed(1)}`, c = osCache.get(key);
  if (c && Date.now() - c.at < 30000) return c.ac;
  const dLa = NM / 60, dLo = NM / 60 / Math.max(.2, Math.cos(la * Math.PI / 180));
  const q = new URLSearchParams({ lamin: (+la - dLa).toFixed(3), lamax: (+la + dLa).toFixed(3), lomin: (+lo - dLo).toFixed(3), lomax: (+lo + dLo).toFixed(3), extended: "1" });
  const get = async tok => fetcher(`https://opensky-network.org/api/states/all?${q}`, { headers: { Authorization: `Bearer ${tok}`, Accept: "application/json" }, signal: AbortSignal.timeout(4000) });
  let r = await get(await osAuth(fetcher));
  if (r.status === 401) r = await get(await osAuth(fetcher, true));
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const j = await r.json(), ac = fromOpenSkyStates(j.states, j.time || Math.floor(Date.now() / 1000));
  osCache.set(key, { at: Date.now(), ac });
  if (osCache.size > 200) osCache.delete(osCache.keys().next().value);
  return ac;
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
// האחרים מנצח על פני הדיווח הטרי ביותר. בשוויון: לא-OpenSky קודם, ואז הטרי ביותר.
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
    || (x.src === "opensky") - (y.src === "opensky")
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

export async function planes(la, lo) {
  const list = openskyOn() ? [...SOURCES, { name: "opensky", get: fromOpenSky }] : SOURCES;
  const res = await Promise.allSettled(list.map(s => s.get ? s.get(la, lo) : fromSource(s, la, lo)));
  const byHex = new Map();
  const ok = [], failed = [], errors = {};
  res.forEach((r, i) => {
    if (r.status !== "fulfilled") { failed.push(list[i].name); errors[list[i].name] = String(r.reason && r.reason.message || r.reason); return; }
    ok.push(list[i].name);
    for (const raw of Array.isArray(r.value) ? r.value : []) {
      const a = cleanRecord(raw);
      if (!a) continue;
      if (!byHex.has(a.hex)) byHex.set(a.hex, []);
      byHex.get(a.hex).push(a);
    }
  });
  return { ac: [...byHex.values()].map(l => slim(bestReport(l))), sources: ok, failed, now: Date.now() }; // בלי פרטי שגיאות מקור החוצה
}
