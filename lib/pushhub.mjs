// השמיים מעלינו - ניהול המנויים להתראות ובדיקה של השמיים לכל מנוי.
// storage: { get, put, delete, list({prefix}) } כמו באחסון של Durable Object.
import { newVapidKeys, sendPush, unb64u } from "./webpush.mjs";
import { pick, routeLines, CAT_IDS, iconsFor, rtl, cleanFlights, cleanPlaneHexes } from "./alerts.mjs";
import { ilTime } from "./tlv.mjs";
const { sosOf, SOS_CONFIRM_MS, SOS_ONCE_MS, SOS_SEEN_MS, AIRLINES_EN, cacheAgeSec, jumpSuspect, jumpConfirm } = globalThis;
// "אורח נדיר": דגם או חברת תעופה שהשרת לא ראה 30 יום. ההיסטוריה משותפת לכל המנויים (בלי מיקום),
// ומתחילה לסמן רק אחרי שבוע של היסטוריה, כדי שבהתחלה לא הכול ייראה נדיר
const RARE_DAYS = 30, RARE_WARMUP = 7;
export async function rareHist(storage, now = Date.now()) {
  const h = await storage.get("rarehist"), day = Math.floor(now / 86400000);
  return h && Number.isFinite(h.since) && h.seen && typeof h.seen === "object" ? { since: h.since, seen: h.seen, hits: new Set(), dirty: false } : { since: day, seen: {}, hits: new Set(), dirty: true };
}
export function markRare(rh, list, now = Date.now()) {
  if (!Array.isArray(list)) return list;
  const day = Math.floor(now / 86400000), warm = day - rh.since >= RARE_WARMUP;
  return list.map(a => {
    if (!a || typeof a !== "object") return a;
    const pre = String(a.flight || "").trim().slice(0, 3).toUpperCase(), keys = [];
    if (a.t) keys.push("t:" + a.t);
    if (/^[A-Z]{3}$/.test(pre) && AIRLINES_EN && AIRLINES_EN[pre]) keys.push("a:" + pre);
    let rare = false;
    for (const k of keys) {
      // נדיר אם לא נראה 30 יום לפני הריצה הזו; באותה ריצה הוא נשאר נדיר לכל הקבוצות
      if (rh.hits.has(k) || (warm && (!(k in rh.seen) || day - rh.seen[k] > RARE_DAYS))) { rare = true; rh.hits.add(k); }
      if (rh.seen[k] !== day) { rh.seen[k] = day; rh.dirty = true; }
    }
    return rare ? { ...a, rare: true } : a;
  });
}
// סיכום ערב (אופציונלי): ב-20:00 המקומית, כמה מטוסים שבחרת עברו לידך היום
export const DIGEST_HOUR = 20;
const DIGEST = {
  he: (n, names) => ({ title: "🌙 הסיכום של היום", body: `\u200Fהיום עברו לידך ${n === 1 ? "מטוס אחד" : n + " מטוסים"} שבחרת${names.length ? ": " + names.join(", ") : ""}.` }),
  en: (n, names) => ({ title: "🌙 Today's summary", body: `${n === 1 ? "One plane" : n + " planes"} you picked passed near you today${names.length ? ": " + names.join(", ") : ""}.` })
};
async function noteDigest(storage, id, s, a, now) {
  if (!s.digest) return;
  const day = localTime(s, now).day, k = "dg:" + id, cur = await storage.get(k);
  const d = cur && cur.day === day ? cur : { day, n: 0, names: [] };
  const name = a.payload?.ctx?.type || a.label || "";
  await storage.put(k, { day, n: d.n + 1, names: name && !d.names.includes(name) ? [...d.names, name].slice(0, 5) : d.names });
}
export async function digests(storage, subs, send, keys, now, spend = () => true) {
  let sentN = 0;
  for (const [k, s] of subs) {
    if (!validSub(s) || !s.digest || (s.disabledUntil && now < s.disabledUntil)) continue;
    const lt = localTime(s, now);
    if (lt.hour !== DIGEST_HOUR) continue;
    const id = k.slice(4), done = "dgs:" + id;
    if ((await storage.get(done)) === lt.day) continue;
    await storage.put(done, lt.day); // פעם אחת ביום גם אם אין מה לספר
    const d = await storage.get("dg:" + id);
    if (!d || d.day !== lt.day || !(d.n > 0) || !spend()) continue;
    const msg = (DIGEST[s.lang] || DIGEST.he)(d.n, d.names || []);
    let st = 0;
    try { st = await send(s, { ...msg, hex: "", tag: "digest", ...iconsFor("wide") }, keys, SUBJECT, 3600); } catch { st = 0; }
    if (st >= 200 && st < 300) sentN++;
  }
  return sentN;
}
// "אוספים מהשדה": טיסה אחת שנוחתת בנתב"ג. פוש כחצי שעה לפני הנחיתה, וכשנחתה (או בוטלה/הוסטה).
// הלוח נמשך פעם ב-4 דקות לכל היותר, ורק כשיש מנוי עם טיסה כזו. טיסה נשמרת עד 30 שעות.
export const PICKUP_TTL = 30 * 3600000, PICKUP_SOON_MIN = 30, BOARD_EVERY = 4 * 60000;
export function cleanPickup(x, now = Date.now()) {
  const f = globalThis.flightNorm ? flightNorm(x && x.f) : "";
  return /^[A-Z0-9]{3,8}$/.test(f) && Number.isFinite(x.at) && x.at <= now + 300000 && now - x.at < PICKUP_TTL ? { f, at: x.at } : undefined;
}
// "YYYY-MM-DDTHH:MM" בשעון ישראל -> ms
export const ilMs = (v, now = Date.now()) => { const m0 = now - now % 60000; return Date.parse(v + ":00Z") - (Date.parse(ilTime(m0) + ":00Z") - m0); };
const PICK_TX = {
  he: { soon: (f, c, m, t) => [`🛬 ${f} נוחתת בקרוב`, `\u200F${c ? "מ" + c + " · " : ""}בעוד כ-${m} דקות (${t})`], landed: (f, c, t, term) => [`✅ ${f} נחתה`, `\u200F${c ? "מ" + c + " · " : ""}${t}${term ? " · טרמינל " + term : ""}`],
    bad: (f, c, st) => [`⚠️ ${f}: ${st}`, `\u200F${c ? "מ" + c + " · " : ""}כדאי לבדוק בלוח של נתב"ג`] },
  en: { soon: (f, c, m, t) => [`🛬 ${f} lands soon`, `${c ? "From " + c + " · " : ""}in about ${m} min (${t})`], landed: (f, c, t, term) => [`✅ ${f} has landed`, `${c ? "From " + c + " · " : ""}${t}${term ? " · Terminal " + term : ""}`],
    bad: (f, c, st) => [`⚠️ ${f}: ${st}`, `${c ? "From " + c + " · " : ""}check the Ben Gurion board`] }
};
const BAD = { CANCELED: ["בוטלה", "cancelled"], CANCELLED: ["בוטלה", "cancelled"], DIVERTED: ["הוסטה לשדה אחר", "diverted"] };
export async function pickups(storage, subs, send, keys, now, fetchBoard, spend = () => true) {
  const want = subs.filter(([, s]) => validSub(s) && cleanPickup(s.pickup, now) && !(s.disabledUntil && now < s.disabledUntil));
  if (!want.length || !fetchBoard) return { sent: 0, fetched: false };
  let b = await storage.get("pkb"), fetched = false;
  if (!b || now - (b.at || 0) >= BOARD_EVERY) {
    if (!spend()) return { sent: 0, fetched: false };
    fetched = true;
    let rows = null;
    try { rows = await fetchBoard(); } catch { rows = null; }
    if (Array.isArray(rows)) { b = { at: now, rows: rows.slice(0, 120) }; await storage.put("pkb", b); }
  }
  if (!b || !Array.isArray(b.rows)) return { sent: 0, fetched };
  let sentN = 0;
  for (const [k, s] of want) {
    const id = k.slice(4), sk = "pk:" + id, f = s.pickup.f;
    const row = b.rows.find(r => r && [r.flight, ...(Array.isArray(r.also) ? r.also : [])].some(x => matchFlight(x, [f])));
    if (!row) continue;
    const st0 = await storage.get(sk), st = st0 && st0.f === f && st0.at === s.pickup.at ? st0 : { f, at: s.pickup.at };
    const status = String(row.status && row.status.en || "").toUpperCase(), lang = s.lang === "en" ? "en" : "he", T = PICK_TX[lang];
    const city = row.city ? (lang === "en" ? row.city.en : row.city.he || row.city.en) : "", hm = String(row.est || "").slice(11, 16);
    let msg = null, kind = "";
    if (/LANDED/.test(status)) { if (!st.landed) { kind = "landed"; msg = T.landed(row.flight, city, hm, row.terminal); } }
    else if (BAD[status]) { if (!st.bad) { kind = "bad"; msg = T.bad(row.flight, city, BAD[status][lang === "en" ? 1 : 0]); } }
    else if (!st.soon) { const m = Math.round((ilMs(row.est, now) - now) / 60000); if (m > 0 && m <= PICKUP_SOON_MIN) { kind = "soon"; msg = T.soon(row.flight, city, m, hm); } }
    if (!msg || !spend()) continue;
    let code = 0;
    try { code = await send(s, { title: msg[0], body: msg[1], hex: "", tag: "pickup", ...iconsFor("wide") }, keys, SUBJECT, 1800); } catch { code = 0; }
    if (code >= 200 && code < 300) { sentN++; await storage.put(sk, { ...st, [kind]: now }); }
  }
  return { sent: sentN, fetched };
}
// קוד חירום שנראה רק בבדיקה אחת עוד לא נחשב: מסירים אותו מהרשימה עד שיופיע שוב אחרי 20 שניות לפחות
export async function confirmSos(storage, list, now = Date.now()) {
  if (!Array.isArray(list)) return list;
  const out = [];
  for (const a of list) {
    if (!a || !sosOf(a)) { out.push(a); continue; }
    const k = "sosseen:" + String(a.hex).toLowerCase(), first = await storage.get(k);
    // חלון אישור SOS: שעתיים (לא שעה באמצע אירוע, לא יממה)
    if (!Number.isFinite(first) || now - first > SOS_SEEN_MS) { await storage.put(k, now); out.push({ ...a, squawk: undefined, emergency: undefined }); continue; }
    out.push(now - first >= SOS_CONFIRM_MS ? a : { ...a, squawk: undefined, emergency: undefined });
  }
  return out;
}

// גיל תשובת ה-API (מטמון CDN עד 30 שניות) נוסף לגיל של כל דיווח, כמו בלקוח:
// בלי זה השרת התריע על מיקומים בני עד ~90 שניות כאילו הם טריים (ממצא 6)
export function agedPlanes(list, ageHeader, serverNow, now = Date.now()) {
  const age = cacheAgeSec(ageHeader, serverNow, now);
  if (!age || !Array.isArray(list)) return list;
  return list.map(a => a && typeof a === "object" ? { ...a, seen_pos: (a.seen_pos || 0) + age } : a);
}
// הגנת קפיצת MLAT בשרת, כמו בלקוח: מיקום שקפץ לא סביר מהדיווח הקודם לא מתריע
// עד שדיווח שני עקבי מאשר אותו. המצב נשמר באחסון בין ריצות cron (מפתח אחד)
export function jumpGuardStep(state, list, now = Date.now()) {
  if (!Array.isArray(list)) return list;
  const ky = la => 111.13292 - 0.55982 * Math.cos(2 * la * Math.PI / 180), kx = la => Math.max(5, 111.32 * Math.cos(la * Math.PI / 180));
  const dist = (la, lo, lb, lob) => Math.hypot((la - lb) * ky(la), (((lo - lob + 540) % 360) - 180) * kx(la));
  const out = [];
  for (const a of list) {
    if (!a || typeof a !== "object" || !Number.isFinite(a.lat) || !Number.isFinite(a.lon)) { out.push(a); continue; }
    const hex = String(a.hex || "").toLowerCase();
    if (!hex) { out.push(a); continue; }
    const t0 = now - (a.seen_pos || 0) * 1000, prev = state[hex];
    if (prev && Number.isFinite(prev.lat) && jumpSuspect(dist(a.lat, a.lon, prev.lat, prev.lon), Math.max(0, (t0 - prev.t) / 1000), Math.max(prev.kmh || 0, (a.gs || 0) * 1.852))) {
      if (prev.p && jumpConfirm(dist(a.lat, a.lon, prev.p[0], prev.p[1]), (t0 - (prev.pt || t0)) / 1000, Math.max(prev.kmh || 0, (a.gs || 0) * 1.852))) {
        state[hex] = { lat: a.lat, lon: a.lon, t: t0, kmh: (a.gs || 0) * 1.852 }; // אושר בזמן+מהירות (מטוס מהיר בדקת cron)
        out.push(a);
      } else { prev.p = [a.lat, a.lon]; prev.pt = t0; } // חשוד: לא מתריעים ולא מעדכנים את המיקום המאושר
      continue;
    }
    state[hex] = { lat: a.lat, lon: a.lon, t: t0, kmh: (a.gs || 0) * 1.852 };
    out.push(a);
  }
  for (const h in state) if (!state[h] || now - (state[h].t || 0) > 600000) delete state[h]; // לא צוברים מטוסים שעזבו
  return out;
}

const SUBJECT = "https://github.com/ShiranCohen86/sky-above";
const MAX_SUBS = 300, STALE = 45 * 86400000, SENT_TTL = 2 * 3600000; // שעתיים, כמו cooldown של מטוס איטי/מרחף
// הרשמות חדשות לכל כתובת בשעה, כדי שאי אפשר יהיה למלא את מכסת המנויים במנויים מזויפים
// 2 קבוצות במקביל: adsb.fi מרשה בערך בקשה לשנייה, וכל קבוצה פונה לכל המקורות דרך Vercel
const MAX_NEW_PER_HOUR = 5, GROUP_CONCURRENCY = 2, HOUSEKEEP_MS = 3600000;
// תא קבוצה של 0.3 מעלות (כ-33 ק"מ): משיכה אחת ברדיוס 92 ק"מ מכסה את כל מי שבתא, עם לפחות 70 ק"מ סביב כל מנוי
export const GROUP_DEG = 0.3;
export const groupOf = (lat, lon) => `${(Math.round(lat / GROUP_DEG) * GROUP_DEG).toFixed(2)},${(Math.round(lon / GROUP_DEG) * GROUP_DEG).toFixed(2)}`;
// מכסת קריאות יומית ל-Vercel מהשרת המתוזמן (משיכות מטוסים ומסלולים). בחשבון החינמי יש מיליון בחודש,
// וחלק צריך להישאר לאפליקציה עצמה. כשמתקרבים למכסה כל קבוצה נבדקת פחות פעמים, במקום שהפרויקט ייעצר.
export const VERCEL_DAILY = 20000;
// מסלול של טיסה לא משתנה באמצע הטיסה: נשמר 6 שעות (וגם "לא נמצא" לשעה), כדי לא לשאול את Vercel כל דקה
const ROUTE_TTL = 6 * 3600000, ROUTE_MISS_TTL = 3600000;
// רק שירותי הפוש של הדפדפנים
const PUSH_HOSTS = [/^fcm\.googleapis\.com$/, /^updates\.push\.services\.mozilla\.com$/, /^web\.push\.apple\.com$/, /\.push\.apple\.com$/, /\.notify\.windows\.com$/, /^android\.googleapis\.com$/];

export async function vapid(storage) {
  let v = await storage.get("vapid");
  if (!v) { v = await newVapidKeys(); await storage.put("vapid", v); }
  return v;
}

const idOf = async endpoint => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(endpoint)))].slice(0, 12).map(b => b.toString(16).padStart(2, "0")).join("");
// טוקן רישום: ה-endpoint לבדו אינו סיסמה. הלקוח מחזיק טוקן אקראי, השרת שומר רק hash.
// מנוי ותיק בלי hash "נתבע" בעדכון הראשון עם טוקן, בלי לאבד את הרישום.
export const validToken = t => typeof t === "string" && /^[A-Za-z0-9_-]{16,128}$/.test(t);
const tokenHash = async t => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode("sky-push:" + t)))].map(b => b.toString(16).padStart(2, "0")).join("");
async function tokenOk(sub, token) {
  if (!sub || !sub.tokenHash) return true; // ותיק שטרם נתבע
  return validToken(token) && (await tokenHash(token)) === sub.tokenHash;
}

// אזור הזמן של המנוי בשמו (Asia/Jerusalem), כדי ששעות השקט והמכסה היומית יזוזו לבד במעבר לשעון חורף/קיץ.
// בלי שם תקין משתמשים בהפרש הדקות ששלחה האפליקציה בסנכרון האחרון.
export function validZone(z) {
  if (typeof z !== "string" || z.length > 64 || !/^[A-Za-z_]+(\/[A-Za-z0-9_+-]+){0,2}$/.test(z)) return false;
  try { new Intl.DateTimeFormat("en-US", { timeZone: z }); return true; } catch { return false; }
}
// השעה והתאריך המקומיים של המנוי
export function localTime(s, now) {
  if (s && validZone(s.zone)) {
    try {
      const parts = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: s.zone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23" }).formatToParts(new Date(now)).map(x => [x.type, x.value]));
      return { hour: +parts.hour % 24, day: `${parts.year}-${parts.month}-${parts.day}` };
    } catch {}
  }
  const d = new Date(now + ((s && Number.isFinite(s.tz)) ? s.tz : 120) * 60000);
  return { hour: d.getUTCHours(), day: d.toISOString().slice(0, 10) };
}
export const inQuiet = (s, now) => { if (s.quiet === false) return false; const h = localTime(s, now).hour; return h >= 23 || h < 7; };
export const DAILY_CAP = globalThis.DAILY_CAP || 20; // אותו מספר כמו באפליקציה (cats.js)
const capKeyOf = (id, s, now) => `cap:${id}:${localTime(s, now).day}`;

// בדיקה של מה שהאפליקציה שלחה. מחזיר מנוי תקין או הודעת שגיאה
// מנוי שבחר לפחות קטגוריה אחת או טיסה אחת לעקוב אחריה
const hasWatch = s => (Array.isArray(s.alerts) && s.alerts.length > 0) || (Array.isArray(s.flights) && s.flights.length > 0) || (Array.isArray(s.hexes) && s.hexes.length > 0);
export function clean(body) {
  const s = body && body.sub, keys = s && s.keys;
  let host = "";
  try { const u = new URL(s.endpoint); if (u.protocol === "https:") host = u.hostname; } catch {}
  if (!host || !PUSH_HOSTS.some(r => r.test(host)) || s.endpoint.length > 1000) return { error: "bad endpoint" };
  // מפתח p256dh הוא נקודת P-256 לא דחוסה (65 בתים, מתחילה ב-0x04), ו-auth הוא 16 בתים
  let p256dh, auth;
  try { p256dh = unb64u(keys && keys.p256dh); auth = unb64u(keys && keys.auth); } catch { return { error: "bad keys" }; }
  if (p256dh.length !== 65 || p256dh[0] !== 4 || auth.length !== 16) return { error: "bad keys" };
  const lat = Number(body.lat), lon = Number(body.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return { error: "bad location" };
  const alerts = Array.isArray(body.alerts) ? [...new Set(body.alerts.filter(a => CAT_IDS.includes(a)))] : [];
  const lead = [1, 2, 3, 5, 8].includes(+body.lead) ? +body.lead : 3, near = [2, 5, 10, 20].includes(+body.near) ? +body.near : 5;
  const pickup = cleanPickup(body.pickup);
  // התראות שהאפליקציה כבר הראתה (באנר/מכשיר) בשעתיים האחרונות: השרת לא שולח עליהן פוש כפול
  const seen = {};
  if (body.seen && typeof body.seen === "object" && !Array.isArray(body.seen))
    for (const [h, v] of Object.entries(body.seen).slice(0, 80)) {
      const hex = String(h).toLowerCase();
      if (!/^~?[0-9a-f]{6}$/.test(hex) || !v || typeof v !== "object" || !Number.isFinite(v.at)) continue;
      if (Date.now() - v.at > 2 * 3600000 || v.at > Date.now() + 300000) continue;
      seen[hex] = { at: v.at, ...(v.sos ? { sos: 1 } : {}) };
      if (Object.keys(seen).length >= 40) break;
    }
  return { sub: { digest: body.digest === true, ...(pickup ? { pickup } : {}), ...(Object.keys(seen).length ? { seen } : {}), endpoint: s.endpoint, keys: { p256dh: keys.p256dh, auth: keys.auth }, lat: +lat.toFixed(3), lon: +lon.toFixed(3), alerts, flights: cleanFlights(body.flights), hexes: cleanPlaneHexes(body.hexes), lead, near, lang: body.lang === "en" ? "en" : "he", quiet: body.quiet !== false, tz: Number.isFinite(+body.tz) ? Math.max(-720, Math.min(840, +body.tz)) : 120, ...(validZone(body.zone) ? { zone: body.zone } : {}) } };
}

// who הוא hash של כתובת ה-IP. עדכון של מנוי קיים לא נספר במגבלה, רק הרשמה חדשה.
// verify(sub) שולח התראת "ההתראות פעילות" למכשיר החדש ומחזיר את קוד התשובה של שירות הפוש.
// מינוי מזויף (endpoint שלא נוצר בדפדפן עם המפתח שלנו) נדחה שם, ולא תופס מקום מתוך ה-300.
const FAKE_STATUS = new Set([400, 401, 403, 404, 410]);
export async function upsert(storage, body, now = Date.now(), who = null, verify = null) {
  const c = clean(body);
  if (c.error) return c;
  const id = await idOf(c.sub.endpoint), key = "sub:" + id;
  const existing = await storage.get(key);
  if (existing && !(await tokenOk(existing, body.token))) return { error: "bad token" };
  if (!existing) {
    const all = await storage.list({ prefix: "sub:" });
    if (all.size >= MAX_SUBS) return { error: "full" };
    if (who) {
      const rk = "subrl:" + who, r = await storage.get(rk);
      const cur = !r || now - r.at > 3600000 ? { n: 0, at: now } : r;
      if (cur.n >= MAX_NEW_PER_HOUR) return { error: "too many" };
      await storage.put(rk, { n: cur.n + 1, at: cur.at });
    }
    if (verify) {
      let st = 0;
      try { st = await verify(c.sub); } catch { st = 0; }
      if (FAKE_STATUS.has(st)) return { error: "bad endpoint" }; // תקלה רגעית בשירות הפוש לא חוסמת משתמש אמיתי
    }
  }
  const hash = validToken(body.token) ? await tokenHash(body.token) : existing?.tokenHash;
  await storage.put(key, { ...c.sub, ...(hash ? { tokenHash: hash } : {}), updated: now }); // רישום טרי מנקה השבתה קודמת
  return { ok: true, id };
}

export const WELCOME = {
  he: { title: "🔔 ההתראות פעילות", body: "\u200Fנודיע לך לפני שמטוס שבחרת עובר מעליך.", hex: "", tag: "sub-ok", ...iconsFor("wide") },
  en: { title: "🔔 Alerts are on", body: "We'll tell you before a plane you picked passes over you.", hex: "", tag: "sub-ok", ...iconsFor("wide") }
};
export const welcome = (storage, send = sendPush) => async sub => send(sub, WELCOME[sub.lang] || WELCOME.he, await vapid(storage), SUBJECT, 60);

// רשומה שנשמרה עלולה להיות פגומה (גרסה ישנה/שחיתות): מבודדים אותה, לא קורסים עליה
export const validSub = s => !!s && typeof s === "object" && typeof s.endpoint === "string"
  && s.keys && typeof s.keys.p256dh === "string" && typeof s.keys.auth === "string"
  && Number.isFinite(s.lat) && Number.isFinite(s.lon) && Math.abs(s.lat) <= 90 && Math.abs(s.lon) <= 180;
export async function remove(storage, endpoint, token) {
  const key = "sub:" + (await idOf(String(endpoint || "")));
  const sub = await storage.get(key);
  if (sub && !(await tokenOk(sub, token))) return { error: "bad token" };
  await storage.delete(key);
  return { ok: true };
}

// ניקוי: פעם בדקה רק מה שזול, והשאר פעם בשעה. ריצת המשך באותה דקה מדלגת עליו
async function housekeep(storage, sent, now) {
  for (const [k, t] of sent) if (!Number.isFinite(t) || now - t > SENT_TTL) { await storage.delete(k); sent.delete(k); }
  // מפתחות מגבלת הקצב (hash של IP) נמחקים כל דקה, כדי שלא יישמרו יותר משעה כמו שכתוב בדף הפרטיות. הם מעטים וזולים לסריקה
  for (const [k, r] of await storage.list({ prefix: "subrl:" })) if (!r || typeof r !== "object" || now - (r.at || 0) > 3600000) await storage.delete(k);
  for (const [k, r] of await storage.list({ prefix: "fb:" })) if (!r || typeof r !== "object" || now - (r.at || 0) > 3600000) await storage.delete(k);
  // שאר הניקוי פעם בשעה ולא כל דקה: כל סריקה קוראת את כל הרשומות ועולה במכסת הקריאות
  const hk = await storage.get("housekeepAt");
  if (!Number.isFinite(hk) || now - hk >= HOUSEKEEP_MS || hk > now) {
    await storage.put("housekeepAt", now);
    // מוני המכסה היומית: אחרי יומיים כבר לא צריך אותם
    for (const [k] of await storage.list({ prefix: "cap:" })) { const d = Date.parse(k.slice(-10)); if (!Number.isFinite(d) || now - d > 2 * 86400000) await storage.delete(k); }
    for (const [k, at] of await storage.list({ prefix: "test:" })) if (!Number.isFinite(at) || now - at > 3600000) await storage.delete(k);
    for (const [k, v] of await storage.list({ prefix: "dg:" })) if (!v || typeof v !== "object" || now - Date.parse(v.day) > 3 * 86400000) await storage.delete(k);
    for (const [k, d] of await storage.list({ prefix: "dgs:" })) if (typeof d !== "string" || now - Date.parse(d) > 3 * 86400000) await storage.delete(k);
    for (const [k, at] of await storage.list({ prefix: "sosseen:" })) if (!Number.isFinite(at) || now - at > SOS_SEEN_MS) await storage.delete(k);
    for (const [k, at] of await storage.list({ prefix: "sos1:" })) if (!Number.isFinite(at) || now - at > SOS_ONCE_MS) await storage.delete(k);
    for (const [k, at] of await storage.list({ prefix: "adminok:" })) if (!Number.isFinite(at) || now - at > 30 * 86400000) await storage.delete(k);
    for (const [k, v] of await storage.list({ prefix: "rt:" })) if (!v || typeof v !== "object" || now - (v.at || 0) > ROUTE_TTL) await storage.delete(k);
    for (const [k, v] of await storage.list({ prefix: "fbm:" })) if (!v || typeof v !== "object" || now - (v.at || 0) > 180 * 86400000) await storage.delete(k); // תגובות: 180 יום
    // seen מהאפליקציה (מה כבר הוצג) נשמר רק שעתיים, כמו sent:
    for (const [k, sub] of await storage.list({ prefix: "sub:" })) {
      if (!sub || typeof sub !== "object" || !sub.seen) continue;
      const seen = Object.fromEntries(Object.entries(sub.seen).filter(([, v]) => v && now - (v.at || 0) <= 2 * 3600000));
      if (Object.keys(seen).length !== Object.keys(sub.seen).length)
        await storage.put(k, { ...sub, ...(Object.keys(seen).length ? { seen } : { seen: undefined }) });
    }
  }
}

// ריצה אחת (כל דקה): מושכים מטוסים לכל מיקום, ושולחים למנויים את מה שמתקרב
// תקציב קריאות חוץ לקריאה אחת לשרת (משיכות, מסלולים, תמונות, שליחות פוש). בחשבון החינמי של Cloudflare
// מותרות 50 קריאות כאלה, והשאר נכשלות בשקט. כשמגיעים לתקציב עוצרים, שומרים מאיזו קבוצה להמשיך,
// והשרת ממשיך מיד בקריאה חדשה עם תקציב חדש (cont). אפשר להגדיל ב-CALL_BUDGET בחשבון בתשלום.
export const CALL_BUDGET = 45;
const PUSH_RESERVE = 2; // משיכת קבוצה רק כשנשאר מקום גם לשליחה
export async function run(storage, fetchPlanes, send = sendPush, now = Date.now(), fetchRoute = null, fetchPhoto = null, budget = CALL_BUDGET, opts = {}) {
  let calls = 0, budgetHit = false, errors0 = 0, vercel = 0;
  const spend = (n = 1) => { if (calls + n > budget) { budgetHit = true; return false; } calls += n; return true; };
  // מסלול ותמונה הם תוספת: לוקחים אותם רק כשנשאר מקום לשליחה עצמה
  const spare = () => calls + 1 + PUSH_RESERVE <= budget && spend();
  const routes = new Map(); // מסלול לכל מספר טיסה, פעם אחת בכל ריצה, ובין ריצות מהאחסון
  const routeOf = call => {
    if (!fetchRoute || !call) return null;
    if (!routes.has(call)) routes.set(call, (async () => {
      const c = await storage.get("rt:" + call);
      if (c && typeof c === "object" && now - (c.at || 0) < (c.r ? ROUTE_TTL : ROUTE_MISS_TTL)) return c.r || null;
      if (!spare()) return null;
      vercel++;
      let r = null, ok = true;
      try { r = await fetchRoute(call); } catch { ok = false; }
      if (ok) await storage.put("rt:" + call, { at: now, r: r || null });
      return r || null;
    })().catch(() => null));
    return routes.get(call);
  };
  const photos = new Map(); // תמונת מטוס לכל hex, פעם אחת בכל ריצה; כשל לא מפיל שליחה
  const photoOf = hex => { if (!fetchPhoto) return null; if (!photos.has(hex)) { if (!spare()) return null; photos.set(hex, Promise.resolve().then(() => fetchPhoto(hex)).catch(() => null)); } return photos.get(hex); };
  const subs = [...(await storage.list({ prefix: "sub:" })).entries()];
  const sent = await storage.list({ prefix: "sent:" });
  if (!opts.cont) await housekeep(storage, sent, now);

  const live = [];
  // למה מנוי לא נסרק: בלי זה /health ירוק גם כשאף מנוי לא פעיל ואין התראות
  const skip = { disabled: 0, quiet: 0, noWatch: 0, invalid: 0 };
  for (const [k, s] of subs) {
    if (!validSub(s)) { errors0++; skip.invalid++; continue; } // פגום מבודד, לא מוחקים נתוני משתמש בלי ודאות
    if (now - (s.updated || 0) > STALE) { await storage.delete(k); continue; }
    if (s.disabledUntil && now < s.disabledUntil) { skip.disabled++; continue; } // שגיאת פוש קבועה: בהשהיה
    if (inQuiet(s, now)) { skip.quiet++; continue; } // שעות שקט מקומיות
    if (hasWatch(s)) live.push([k, s]); else skip.noWatch++;
  }
  const quotaWarn = subs.length >= MAX_SUBS * 0.8;
  if (quotaWarn) console.log(JSON.stringify({ event: "push-quota", subs: subs.length, limit: MAX_SUBS }));
  // סיכום ערב יוצא גם בלי מטוסים לסרוק עכשיו; רק בריצה הראשונה של הדקה
  const digestN = opts.cont || !subs.some(([, s]) => s && s.digest) ? 0 : await digests(storage, subs, send, await vapid(storage), now, () => spend());
  // אוספים מהשדה: גם בלי מטוסים לסרוק; לוח הנחיתות נמשך דרך Vercel ונספר במכסה
  const pk = opts.cont || !subs.some(([, s]) => s && s.pickup) ? { sent: 0, fetched: false } : await pickups(storage, subs, send, await vapid(storage), now, opts.fetchBoard, () => spend());
  if (pk.fetched) vercel++;
  const pickupN = pk.sent;
  if (!live.length) {
    await storage.delete("scanCursor");
    const stats = { subs: subs.length, live: 0, groups: 0, pushed: 0, errors: errors0, calls, budgetHit, quotaWarn, more: false, skip, digestN, pickupN };
    await recordMetrics(storage, stats, now);
    return stats;
  }
  const v = await vapid(storage), rh = await rareHist(storage, now);
  const guard0 = await storage.get("posguard");
  const guard = guard0 && typeof guard0 === "object" && !Array.isArray(guard0) ? guard0 : {};
  const groups = new Map();
  for (const [k, s] of live) { const g = groupOf(s.lat, s.lon); if (!groups.has(g)) groups.set(g, []); groups.get(g).push([k, s]); } // תאים גסים: פחות משיכות מקור
  let pushed = 0, errors = 0, fetchOk = 0, fetchFail = 0;
  const authFails = []; // שגיאות 400/401/403 בריצה הזו. מחליטים על ההשהיה רק בסוף הריצה
  // קבוצות מיקום מעובדות במקביליות מוגבלת, כדי שמנויים במיקומים רבים לא יציפו את מקורות הנתונים בבת אחת
  // ממשיכים מהקבוצה שבה הריצה הקודמת עצרה, כך שכל הקבוצות נבדקות לפי התור גם כשאין מקום לכולן בדקה אחת
  const queue = [...groups].sort((a, b) => (a[0] < b[0] ? -1 : 1));
  const cur = await storage.get("scanCursor");
  if (typeof cur === "string") { const i = queue.findIndex(([g]) => g >= cur); if (i > 0) queue.push(...queue.splice(0, i)); }
  const cap = Number.isFinite(opts.groupCap) ? opts.groupCap : await groupCap(storage, now);
  // כמה קבוצות עוד לא נבדקו בדקה הזו: ריצת המשך לא חוזרת לקבוצה שכבר נבדקה
  const left0 = opts.cont ? Math.min(groups.size, Number((await storage.get("scanLeft")) ?? 0) || 0) : groups.size;
  let started = 0, capHit = false;
  await Promise.all(Array.from({ length: Math.min(GROUP_CONCURRENCY, queue.length) }, async () => {
    while (queue.length) {
    if (started >= left0) break;
    if (started >= cap) { capHit = true; break; }
    if (calls + 1 + PUSH_RESERVE > budget) { budgetHit = true; break; }
    spend(); started++; vercel++;
    const [g, members] = queue.shift();
    let list;
    try { const [la, lo] = g.split(","); list = markRare(rh, await confirmSos(storage, jumpGuardStep(guard, await fetchPlanes(la, lo), now), now), now); fetchOk++; } catch { errors++; fetchFail++; continue; }
    for (const [k, s] of members) {
     try {
      const id = k.slice(4);
      const capKey = capKeyOf(id, s, now); // תקרה יומית למנוי, לפי היום המקומי שלו
      if (((await storage.get(capKey)) || 0) >= DAILY_CAP) continue;
      // cooldown נספר גם מהתראה שהאפליקציה כבר הראתה, כדי שבאנר ופוש לא יכפילו זה את זה
      const picks = pick(s, list, hex => Math.max(sent.get(`sent:${id}:${hex}`) || 0, s.seen?.[String(hex).toLowerCase()]?.at || 0), now);
      for (const a of picks) {
        if (calls >= budget) { budgetHit = true; break; }
        if (((await storage.get(capKey)) || 0) >= DAILY_CAP) break; // כמה התראות באותה ריצה לא עוברות את התקרה
        // מסמנים לפני השליחה, כדי שריצת cron חופפת לא תשלח את אותה התראה שוב. בכשל חולף הסימון נמחק.
        const sentKey = `sent:${id}:${a.hex}`;
        const sos1 = a.sosAlert ? `sos1:${id}:${a.hex}` : null; // מטוס במצוקה: פעם אחת ביממה, גם בטיסה שעוקבים אחריה
        if (sos1) { const was = await storage.get(sos1); if (Number.isFinite(was) && now - was < SOS_ONCE_MS) continue; }
        if (a.sosAlert && s.seen?.[String(a.hex).toLowerCase()]?.sos && now - s.seen[String(a.hex).toLowerCase()].at < SOS_ONCE_MS) continue; // האפליקציה כבר התריעה SOS
        // pick() כבר בדק את זמן ההמתנה מול מה שנקרא בתחילת הריצה. כאן רק בודקים שריצה חופפת לא סימנה בינתיים
        if (((await storage.get(sentKey)) || 0) !== (sent.get(sentKey) || 0)) continue;
        await storage.put(sentKey, now);
        const [r, photo] = await Promise.all([routeOf(a.call), photoOf(a.hex)]); // במקביל, לא מעכבים שליחה בטור
        const rl = routeLines(s.lang, r);
        let { title, body } = a.payload, overTitle = a.overTitle, overBody = a.overBody;
        // חברת התעופה מהמסלול כשלא מצאנו אותה לפי מספר הטיסה
        if (!a.named && r && r.airline && a.label) { title = title.replace(a.label, r.airline); overTitle = overTitle.replace(a.label, r.airline); }
        if (rl.length) { body = [...rl, body].join("\n"); overBody = [...rl, overBody].join("\n"); }
        if (photo?.by) body += "\n" + rtl(s.lang, `${s.lang === "en" ? "Photo" : "צילום"}: ${photo.by}`);
        // הסמל הקטן הוא צורת כלי הטיס, ותמונת המטוס עצמו (כשיש) מוצגת בגדול כשפותחים את ההתראה
        a.payload = { ...a.payload, title, body, ...(photo ? { image: photo.image } : {}) };
        a.overTitle = overTitle; a.overBody = overBody;
        let status = 0;
        if (!spend()) { await storage.delete(sentKey); break; } // גם שליחה נספרת בתקציב
        // התראה שלא נמסרה עד שהמטוס עבר כבר לא רלוונטית: הדפדפן לא שומר אותה יותר מזה
        const ttl = a.order > 0 ? Math.min(600, a.order + 120) : 180;
        try { status = await send(s, a.payload, v, SUBJECT, ttl); } catch { status = 0; }
        if (status === 404 || status === 410) { await storage.delete(k); await storage.delete(sentKey); break; }
        if (status === 400 || status === 401 || status === 403) {
          // שגיאה קבועה (מפתח/הרשאה): משביתים לשבוע במקום לנסות כל דקה לנצח
          errors++; await storage.delete(sentKey);
          authFails.push([k, status]);
          break;
        }
        if (status >= 200 && status < 300) {
          pushed++;
          await storage.put(capKey, ((await storage.get(capKey)) || 0) + 1);
          await noteDigest(storage, id, s, a, now);
          // התראה שנייה בדיוק כשהמטוס הכי קרוב, דרך השעון של השרת
          if (sos1) await storage.put(sos1, now);
          // ההתראה השנייה לרגע המעבר נספרת בתקרה כבר בתזמון (שריון), לא רק נבדקת מולה:
          // אחרת תקרה של 20 הייתה בפועל עד 40. בלי מקום בתקרה לא מתזמנים אותה
          if (a.order > 0 && !sos1) {
            const capNow = (await storage.get(capKey)) || 0;
            if (capNow < DAILY_CAP) {
              await storage.put(capKey, capNow + 1);
              await storage.put(`q:${id}:${a.hex}`, { at: now + a.order * 1000, capKey, counted: 1, p: { ...a.payload, title: a.overTitle, body: a.overBody || a.payload.body } });
            }
          }
        } else {
          errors++;
          // רק כשל חולף (רשת, עומס, 429, שגיאת שרת) מנסים שוב בדקה הבאה. 413 ושאר שגיאות קבועות לא נשלחות כל דקה מחדש
          if (status === 0 || status === 408 || status === 429 || status >= 500) await storage.delete(sentKey);
        }
      }
     } catch { errors++; } // מנוי/רשומה פגומים לא עוצרים את שאר הקבוצה
    }
    }
  }));
  try { await storage.put("posguard", guard); } catch {} // מצב הגנת הקפיצות לריצה הבאה
  // אם אף שליחה לא הצליחה וכל הכשלים באותו קוד, סביר שהתקלה אצלנו (מפתח VAPID / JWT), לא אצל המנויים.
  // אז משהים רק ל-10 דקות, כדי שתיקון בשרת יחזיר את כולם מהר. אחרת זו בעיה של המנוי עצמו: השהיה לשבוע.
  const authFault = authFails.length > 0 && pushed === 0 && new Set(authFails.map(([, st]) => st)).size === 1;
  const pause = authFault ? 600000 : 7 * 86400000; // תקלה אצלנו: ניסיון חוזר בעוד 10 דקות, לא שעה של שקט
  for (const [k, status] of authFails) {
    const cur = await storage.get(k); // קוראים שוב: המנוי אולי עדכן מיקום/הגדרות בזמן הריצה
    if (cur) await storage.put(k, { ...cur, disabledUntil: now + pause, pushError: status });
  }
  if (queue.length) await storage.put("scanCursor", queue[0][0]); else await storage.delete("scanCursor");
  if (rh.dirty) await storage.put("rarehist", { since: rh.since, seen: rh.seen });
  const left = Math.max(0, left0 - started);
  await storage.put("scanLeft", left);
  // more: נשארו קבוצות שלא נבדקו בגלל תקציב הקריאות, ושווה להמשיך מיד בקריאה חדשה.
  // כשהעצירה היא בגלל מכסת Vercel היומית ממשיכים רק בדקה הבאה.
  const stats = { subs: subs.length, live: live.length, groups: groups.size, pushed, errors: errors + errors0, calls, vercel, budgetHit, capHit, more: left > 0 && budgetHit && !capHit, quotaWarn, fetchOk, fetchFail, skip, digestN, pickupN, ...(authFault ? { authFault: true } : {}) };
  stats.failStreak = await recordMetrics(storage, stats, now);
  console.log(JSON.stringify({ event: "push-run", ...stats }));
  return stats;
}

// מדדים מצטברים בלבד (בלי מיקום/זהות): ריצה אחרונה + מוני יום, כדי ש-/health ידע אם ה-cron חי
// וגם אם הוא באמת מצליח להביא מטוסים. failStreak: כמה ריצות ברצף נכשלה כל משיכה (מוחזר לקורא)
export async function recordMetrics(storage, stats, now = Date.now()) {
  try {
    const day = new Date(now).toISOString().slice(0, 10);
    const cur = (await storage.get("metrics")) || {};
    const d = cur.day === day ? cur : { day, runs: 0, pushed: 0, errors: 0, budgetHits: 0, vercel: 0 };
    const ok = stats.fetchOk || 0, tried = ok + (stats.fetchFail || 0);
    // בלי מנויים פעילים אין משיכות: לא משנים את מצב המקורות
    const failStreak = !tried ? (cur.failStreak || 0) : ok ? 0 : (cur.failStreak || 0) + 1;
    const lastOkFetchAt = ok ? now : cur.lastOkFetchAt || null;
    await storage.put("metrics", { ...d, runs: d.runs + 1, pushed: d.pushed + (stats.pushed || 0),
      errors: d.errors + (stats.errors || 0), budgetHits: d.budgetHits + (stats.budgetHit ? 1 : 0), vercel: (d.vercel || 0) + (stats.vercel || 0),
      lastRunAt: now, subs: stats.subs, live: stats.live, groups: stats.groups, quotaWarn: !!stats.quotaWarn, failStreak, lastOkFetchAt,
      skip: stats.skip || null, authFault: !!stats.authFault, lastPushAt: stats.pushed ? now : cur.lastPushAt || null });
    return failStreak;
  } catch { return 0; }
}
// כמה קבוצות מותר למשוך בדקה הזו כדי לא לעבור את מכסת Vercel היומית: מה שנשאר היום חלקי הדקות שנשארו.
// אם הבוקר היה עמוס, ההמשך של היום נבדק לאט יותר ולא נעצר. לפחות 3, כדי שתמיד תהיה בדיקה.
export async function groupCap(storage, now = Date.now(), daily = VERCEL_DAILY) {
  const m = await metrics(storage), day = new Date(now).toISOString().slice(0, 10);
  const used = m && m.day === day ? m.vercel || 0 : 0;
  const minsLeft = Math.max(1, Math.ceil((Date.parse(day) + 86400000 - now) / 60000));
  return Math.max(3, Math.floor((daily - used) / minsLeft));
}
// /health: ירוק רק כשה-cron חי וגם המשיכות מצליחות (או שאין כרגע מה למשוך)
export function healthOf(m, now = Date.now()) {
  const ageMs = m?.lastRunAt ? now - m.lastRunAt : null;
  const okAgeMs = m?.lastOkFetchAt ? now - m.lastOkFetchAt : null;
  const failStreak = m?.failStreak || 0;
  const skip = m?.skip || null, live = m?.live ?? null;
  // מנויים קיימים אבל אף אחד לא נסרק בגלל השהיה/בלי קטגוריות = התראות מתות, לא ירוק.
  // שעות שקט של כולם בלילה זה תקין.
  const dead = (m?.subs || 0) > 0 && live === 0 && skip && skip.quiet === 0 && (skip.disabled > 0 || skip.noWatch > 0 || skip.invalid > 0);
  const ok = ageMs != null && ageMs < 5 * 60000 && failStreak < 5 && !dead && !m?.authFault;
  return { ok, lastRunAgeSec: ageMs == null ? null : Math.round(ageMs / 1000), lastOkFetchAgeSec: okAgeMs == null ? null : Math.round(okAgeMs / 1000), failStreak,
    live, skip, authFault: !!m?.authFault, lastPushAgeSec: m?.lastPushAt ? Math.round((now - m.lastPushAt) / 1000) : null };
}
// אחרי 10 דקות ברצף בלי אף משיכה מוצלחת: התראה אחת למנהל (לא כל דקה)
export const FAIL_ALERT_RUNS = 10;
export async function metrics(storage) {
  const m = await storage.get("metrics");
  return m && typeof m === "object" ? m : null;
}
// התראת בדיקה למכשיר אחד, רק אם הוא כבר רשום. לכל היותר פעם ב-20 שניות.
const R = "\u200F"; // כיוון עברי בתחילת שורה שמתחילה בשם באנגלית
const TEST = {
  he: { title: R + "El Al יעבור מעליך בעוד 3 דקות", body: [R + "Tel Aviv ← London", R + "עכשיו במרחק 22 ק\"מ · הסתכל לכיוון צפון", R + "Boeing 787-9 · גובה 3,200 מ' · 640 קמ\"ש", R + "זו התראת בדיקה, ככה תיראה התראה אמיתית"].join("\n"), ...iconsFor("wide") },
  en: { title: "El Al passes over you in 3 minutes", body: ["Tel Aviv → London", "22 km away now · Look north", "Boeing 787-9 · 3,200 m up · 640 km/h", "This is a test. A real alert looks like this"].join("\n"), ...iconsFor("wide") }
};
export async function test(storage, endpoint, send = sendPush, now = Date.now(), token) {
  const id = await idOf(String(endpoint || "")), s = await storage.get("sub:" + id);
  if (!s) return { error: "not subscribed" };
  if (!(await tokenOk(s, token))) return { error: "bad token" };
  const last = (await storage.get("test:" + id)) || 0;
  if (now - last < 20000) return { error: "too soon" };
  await storage.put("test:" + id, now);
  let status = 0;
  try { status = await send(s, { ...TEST[s.lang] || TEST.he, hex: "" }, await vapid(storage), SUBJECT, 60); } catch { status = 0; }
  if (status === 404 || status === 410) { await storage.delete("sub:" + id); return { error: "gone", status }; }
  return status >= 200 && status < 300 ? { ok: true } : { error: "push failed", status };
}

// בדיקה מושהית: ההתראה יוצאת אחרי כמה שניות, כדי שאפשר יהיה לסגור את האפליקציה ולראות איך היא נראית.
export const TEST_DELAY = 10000;
export async function queueTest(storage, endpoint, now = Date.now(), delay = TEST_DELAY, token) {
  const id = await idOf(String(endpoint || ""));
  const sub = await storage.get("sub:" + id);
  if (!sub) return { error: "not subscribed" };
  if (!(await tokenOk(sub, token))) return { error: "bad token" };
  const last = (await storage.get("test:" + id)) || 0;
  if (now - last < 20000) return { error: "too soon" };
  await storage.put("test:" + id, now);
  await storage.put("testq:" + id, now + delay);
  return { ok: true, at: now + delay };
}
// שולח את הבדיקות שהגיע זמנן. מחזיר את הזמן של הבדיקה הבאה שעוד מחכה, או null.
export async function flushTests(storage, send = sendPush, now = Date.now()) {
  let next = null;
  const later = at => { next = next == null ? at : Math.min(next, at); };
  const deliver = async (id, payload) => {
    const s = await storage.get("sub:" + id);
    if (!validSub(s)) return 410;
    let status = 0;
    try { status = await send(s, payload(s), await vapid(storage), SUBJECT, 60); } catch { status = 0; }
    if (status === 404 || status === 410) await storage.delete("sub:" + id);
    return status;
  };
  for (const [k, at] of await storage.list({ prefix: "testq:" })) {
    if (!Number.isFinite(at)) { await storage.delete(k); continue; }
    if (at > now) { later(at); continue; }
    await storage.delete(k);
    await deliver(k.slice(6), s => ({ ...TEST[s.lang] || TEST.he, hex: "" }));
  }
  // התראות "ממש מעליך" שתוזמנו לרגע שבו המטוס הכי קרוב.
  // לא מוחקים לפני השליחה: דוחים בדקה כסימון "בשליחה", ובכשל חולף מנסים עוד פעם אחת.
  // התראה שנייה ששוריינה בתקרה בתזמון ולא נמסרה מחזירה את המקום בתקרה
  const refund = async v => {
    if (v && v.counted && typeof v.capKey === "string") {
      const n = (await storage.get(v.capKey)) || 0;
      if (n > 0) await storage.put(v.capKey, n - 1);
    }
  };
  for (const [k, v] of await storage.list({ prefix: "q:" })) {
    if (!v || typeof v !== "object" || !Number.isFinite(v.at) || !v.p) { await refund(v); await storage.delete(k); continue; }
    if (v.at > now) { later(v.at); continue; }
    const due = v.due || v.at;
    if (now - due > 180000) { await refund(v); await storage.delete(k); continue; } // התפספס יותר מדי, כבר לא רלוונטי
    const sid = k.split(":")[1], cur = await storage.get("sub:" + sid);
    // התראה שנייה עוברת את אותם כללים כמו הראשונה: מנוי שכבה, השהה או נכנס לשעות שקט לא מקבל אותה.
    // תקרה: מי ששוריינה בתזמון כבר נספרה; ישנה שלא נספרה נבדקת ונספרת במסירה
    if (!validSub(cur) || !hasWatch(cur) || (cur.disabledUntil && now < cur.disabledUntil) || inQuiet(cur, now)
      || (!v.counted && ((await storage.get(capKeyOf(sid, cur, now))) || 0) >= DAILY_CAP)) { await refund(v); await storage.delete(k); continue; }
    const tries = (v.tries || 0) + 1;
    await storage.put(k, { ...v, due, at: now + 60000, tries });
    const status = await deliver(sid, () => v.p);
    if (status >= 200 && status < 300) {
      if (!v.counted) { const ck = capKeyOf(sid, cur, now); await storage.put(ck, ((await storage.get(ck)) || 0) + 1); }
      await storage.delete(k);
    } else if (status === 404 || status === 410 || tries >= 2) { await refund(v); await storage.delete(k); }
    else later(now + 60000);
  }
  return next;
}
// מתי ההתראה המתוזמנת הבאה, או null
export async function nextDue(storage) {
  let next = null;
  for (const [, at] of await storage.list({ prefix: "testq:" })) if (Number.isFinite(at)) next = next == null ? at : Math.min(next, at);
  for (const [, v] of await storage.list({ prefix: "q:" })) if (v && Number.isFinite(v.at)) next = next == null ? v.at : Math.min(next, v.at);
  return next;
}

// גיבוי למנהל: מפתחות הפוש וכל המנויים בקובץ אחד. בלי המפתחות האלה כל המשתמשים יצטרכו להפעיל התראות מחדש
export async function backup(storage, now = Date.now()) {
  const subs = [...(await storage.list({ prefix: "sub:" })).values()].filter(validSub);
  return { app: "sky-above", kind: "push-backup", v: 1, at: now, vapid: await vapid(storage), subs };
}
// שחזור מקובץ גיבוי: מחליף את המפתחות ומחזיר מנויים שחסרים. לא מוחק מנויים שכבר קיימים
export async function restore(storage, data) {
  const v = data && data.vapid;
  if (!data || data.kind !== "push-backup" || !v || typeof v.publicKey !== "string" || !v.privateJwk || typeof v.privateJwk !== "object" || !Array.isArray(data.subs)) return { error: "bad backup" };
  await storage.put("vapid", v);
  let added = 0;
  for (const s of data.subs.slice(0, MAX_SUBS)) {
    if (!validSub(s)) continue;
    const key = "sub:" + await idOf(s.endpoint);
    if (await storage.get(key)) continue;
    await storage.put(key, s); added++;
  }
  return { ok: true, added };
}
// מספרים בלבד, בלי מיקום או זהות: כמה מנויים בחרו כל קטגוריה, כדי לדעת מה באמת משמש אנשים
export async function stats(storage) {
  const byCat = {}; let subs = 0, flights = 0, hexes = 0;
  for (const s of (await storage.list({ prefix: "sub:" })).values()) {
    if (!validSub(s)) continue;
    subs++;
    for (const a of Array.isArray(s.alerts) ? s.alerts : []) byCat[a] = (byCat[a] || 0) + 1;
    if (Array.isArray(s.flights) && s.flights.length) flights++;
    if (Array.isArray(s.hexes) && s.hexes.length) hexes++;
  }
  return { subs, byCat, flights, hexes };
}
