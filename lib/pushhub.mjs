// השמיים מעלינו - ניהול המנויים להתראות ובדיקה של השמיים לכל מנוי.
// storage: { get, put, delete, list({prefix}) } כמו באחסון של Durable Object.
import { srcOff } from "./licensed.mjs";
import { kmBetween, dlon } from "./geo.mjs";
import { newVapidKeys, sendPush, b64u, unb64u, pushTtl, payloadBytes, pushHost } from "./webpush.mjs";
import { pick, plane, routeLines, CAT_IDS, iconsFor, rtl, dirLang, batchLine, cleanFlights, cleanPlaneHexes } from "./alerts.mjs";
import { ilTime } from "./tlv.mjs";
import { groupPrune, restoreGroup, GROUP_TTL } from "./groups.mjs";
import { listNotes, restoreNote } from "./feedback.mjs";
import { ownPosition } from "./flights.mjs";
import { watchPass, trackPass, settlePass, addPass } from "./passcheck.mjs";
import { CONTACT } from "./contact.mjs";
const { sosOf, SOS, SOS_CONFIRM_MS, SOS_ONCE_MS, AIRLINES_EN, matchFlight, OVER_KM } = globalThis;
// סריאליזציית מוטציות ב-DO (ממצא 8): ה-DO חד-חוטי אבל כל await מאפשר
// interleaving — remove מול notePush החיה מנוי מחוק, שני subscribe עברו את
// תקרת MAX_SUBS, ושני flushTests שלחו אותו שלב פעמיים. שרשרת אחת לכל
// storage (כמו lib/budget) מסדרת מוטציות קצרות; סריקת ה-cron הארוכה לא
// מחזיקה אותה, רק נקודות ה-claim/הכתיבה שלה עוברות דרכה. אסור לקרוא
// ל-mutate מתוך mutate (deadlock) — לכן לפונקציות הפנימיות יש גרסת *Inner.
const mutChains = new WeakMap();
export function mutate(storage, fn) {
  const prev = mutChains.get(storage) || Promise.resolve();
  const p = prev.then(fn, fn);
  mutChains.set(storage, p.catch(() => {}));
  return p;
}
// "אורח נדיר": דגם או חברת תעופה שהשרת לא ראה 30 יום. ההיסטוריה משותפת לכל המנויים (בלי מיקום),
// ומתחילה לסמן רק אחרי שבוע של היסטוריה, כדי שבהתחלה לא הכול ייראה נדיר
const RARE_DAYS = 30, RARE_WARMUP = 7, RARE_HOT_MS = 6 * 3600000;
export async function rareHist(storage, now = Date.now()) {
  const h = await storage.get("rarehist"), day = Math.floor(now / 86400000);
  if (!(h && Number.isFinite(h.since) && h.seen && typeof h.seen === "object")) return { since: day, seen: {}, hot: {}, hits: new Set(), dirty: true };
  const hot = h.hot && typeof h.hot === "object" ? h.hot : {}; let dirty = false;
  // ניקוי: מה שלא נראה 30 יום זהה למה שלא נראה אף פעם, ו"נדיר" נשאר נדיר 6 שעות
  for (const k in h.seen) if (!(day - h.seen[k] <= RARE_DAYS)) { delete h.seen[k]; dirty = true; }
  for (const k in hot) if (!(now - hot[k] < RARE_HOT_MS)) { delete hot[k]; dirty = true; }
  return { since: h.since, seen: h.seen, hot, hits: new Set(), dirty };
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
      // נדיר נשאר נדיר כמה שעות, לא רק בדקה הראשונה: ההתראה מגיעה רק כשהמטוס מתקרב
      if (rh.hits.has(k) || rh.hot?.[k] || (warm && (!(k in rh.seen) || day - rh.seen[k] > RARE_DAYS))) { rare = true; rh.hits.add(k); if (rh.hot && !rh.hot[k]) { rh.hot[k] = now; rh.dirty = true; } }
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
// שורות שהאפליקציה מוסיפה לסיכום: שיאי השבוע והאתגר היומי (טקסט קצר שהאפליקציה כתבה בשפת המשתמש)
const dxLine = v => typeof v === "string" ? v.replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, 120) : "";
export function cleanDx(x) {
  if (!x || typeof x !== "object" || !/^\d{4}-\d{2}-\d{2}$/.test(x.day || "")) return undefined;
  const r = dxLine(x.r), c = dxLine(x.c);
  return r || c ? { day: x.day, r, c } : undefined;
}
export const DIGESTS_PER_RUN = 15;
export async function digests(storage, subs, send, keys, now, spend = () => true) {
  let sentN = 0, tried = 0;
  for (const [k, s] of subs) {
    if (!validSub(s) || !s.digest || (s.disabledUntil && now < s.disabledUntil)) continue;
    const lt = localTime(s, now);
    if (lt.hour !== DIGEST_HOUR) continue;
    const id = k.slice(4), done = "dgs:" + id;
    if ((await storage.get(done)) === lt.day) continue;
    const d = await storage.get("dg:" + id), n = d && d.day === lt.day && d.n > 0 ? d.n : 0;
    const extra = s.dx ? [s.dx.r, s.dx.day === lt.day ? s.dx.c : ""].filter(Boolean) : [];
    if (!n && !extra.length) { await storage.put(done, lt.day); continue; } // פעם אחת ביום גם אם אין מה לספר
    // סריקה 6, 59: עד 15 סיכומים בריצה, כדי שהסריקה של 20:00 לא תישאר בלי תקציב; מי שלא הגיע לתורו (או שהתקציב נגמר)
    // לא מסומן כ"נשלח" ומקבל את הסיכום בדקה הבאה, עד 20:59
    if (tried >= DIGESTS_PER_RUN || !spend()) continue;
    tried++; await storage.put(done, lt.day);
    const base = (DIGEST[s.lang] || DIGEST.he)(n, n ? d.names || [] : []);
    const msg = { title: base.title, body: [n ? base.body : "", ...extra.map(x => (s.lang === "en" ? "" : "\u200F") + x)].filter(Boolean).join("\n") };
    const st = await sendAndNote(storage, send, s, { ...msg, hex: "", tag: "digest", ...dirLang(s.lang), ...iconsFor("wide") }, keys, 3600, now);
    if (st === HELD) { await storage.delete(done); break; }
    if (st >= 200 && st < 300) { sentN++; await notePush(storage, k, now); }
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
// סריקה 6, 76: אות יחס לפני שם באנגלית מקבלת מקף ("ל-London"), לפני שם בעברית לא ("ללונדון")
const hp = (p, c) => /^[A-Za-z0-9]/.test(c) ? p + "-" + c : p + c;
const PICK_TX = {
  he: { soon: (f, c, m, t) => [`🛬 ${f} נוחתת בקרוב`, `\u200F${c ? hp("מ", c) + " · " : ""}בעוד כ-${m} דקות (${t})`], landed: (f, c, t, term) => [`✅ ${f} נחתה`, `\u200F${c ? hp("מ", c) + " · " : ""}${t}${term ? " · טרמינל " + term : ""}`],
    bad: (f, c, st) => [`⚠️ ${f}: ${st}`, `\u200F${c ? hp("מ", c) + " · " : ""}כדאי לבדוק בלוח של נתב"ג`] },
  en: { soon: (f, c, m, t) => [`🛬 ${f} lands soon`, `${c ? "From " + c + " · " : ""}in about ${m} min (${t})`], landed: (f, c, t, term) => [`✅ ${f} has landed`, `${c ? "From " + c + " · " : ""}${t}${term ? " · Terminal " + term : ""}`],
    bad: (f, c, st) => [`⚠️ ${f}: ${st}`, `${c ? "From " + c + " · " : ""}check the Ben Gurion board`] }
};
// התראת המראה מלוח ההמראות (169): לפני ההמראה, כשהמריאה, או כשבוטלה
const TAKE_TX = {
  he: { soon: (f, c, m, t) => [`🛫 ${f} ממריאה בקרוב`, `\u200F${c ? hp("ל", c) + " · " : ""}בעוד כ-${m} דקות (${t})`], landed: (f, c, t) => [`🛫 ${f} המריאה`, `\u200F${c ? hp("ל", c) + " · " : ""}${t}`],
    bad: (f, c, st) => [`⚠️ ${f}: ${st}`, `\u200F${c ? hp("ל", c) + " · " : ""}כדאי לבדוק בלוח של נתב"ג`] },
  en: { soon: (f, c, m, t) => [`🛫 ${f} takes off soon`, `${c ? "To " + c + " · " : ""}in about ${m} min (${t})`], landed: (f, c, t) => [`🛫 ${f} has taken off`, `${c ? "To " + c + " · " : ""}${t}`],
    bad: (f, c, st) => [`⚠️ ${f}: ${st}`, `${c ? "To " + c + " · " : ""}check the Ben Gurion board`] }
};
export const TAKEOFF_SOON_MIN = 20;
const BAD = { CANCELED: ["בוטלה", "cancelled"], CANCELLED: ["בוטלה", "cancelled"], DIVERTED: ["הוסטה לשדה אחר", "diverted"] };
export async function pickups(storage, subs, send, keys, now, fetchBoard, spend = () => true) {
  let sent = 0, fetched = false;
  // סריקה 6, 60: לוח הנחיתות ולוח ההמראות במקביל, כך שלוח איטי מעכב את הסריקה ב-8 שניות לכל היותר ולא 16
  for (const r of await Promise.all(["A", "D"].map(dir => boardAlerts(storage, subs, send, keys, now, fetchBoard, spend, dir)))) { sent += r.sent; fetched = fetched || r.fetched; }
  return { sent, fetched };
}
async function boardAlerts(storage, subs, send, keys, now, fetchBoard, spend, dir) {
  const field = dir === "D" ? "takeoff" : "pickup", TT = dir === "D" ? TAKE_TX : PICK_TX, SOON = dir === "D" ? TAKEOFF_SOON_MIN : PICKUP_SOON_MIN;
  const want = subs.filter(([, s]) => validSub(s) && cleanPickup(s[field], now) && !(s.disabledUntil && now < s.disabledUntil));
  if (!want.length || !fetchBoard) return { sent: 0, fetched: false };
  const bk = dir === "D" ? "pkbD" : "pkb";
  let b = await storage.get(bk), fetched = false;
  if (!b || now - (b.at || 0) >= BOARD_EVERY) {
    if (!spend()) return { sent: 0, fetched: false };
    fetched = true;
    let rows = null;
    try { rows = await fetchBoard(dir); } catch { rows = null; }
    if (Array.isArray(rows)) { b = { at: now, rows: rows.slice(0, 120) }; await storage.put(bk, b); }
  }
  if (!b || !Array.isArray(b.rows)) return { sent: 0, fetched };
  let sentN = 0;
  for (const [k, s] of want) {
    const id = k.slice(4), sk = (dir === "D" ? "pkd:" : "pk:") + id, f = s[field].f;
    // סריקה 6, 44: שורה של אותה טיסה מסבב קודם (נחתה לפני שהאיסוף הוגדר) לא נחשבת; מעדיפים את הקרובה מעכשיו והלאה
    const rows = b.rows.filter(r => r && [r.flight, ...(Array.isArray(r.also) ? r.also : [])].some(x => matchFlight(x, [f])) && !(ilMs(r.est || r.sched, now) < s[field].at - 30 * 60000));
    const row = rows.find(r => ilMs(r.est || r.sched, now) >= now - 30 * 60000) || rows[rows.length - 1];
    if (!row) continue;
    const st0 = await storage.get(sk), st = st0 && st0.f === f && st0.at === s[field].at ? st0 : { f, at: s[field].at };
    const status = String(row.status && row.status.en || "").toUpperCase(), lang = s.lang === "en" ? "en" : "he", T = TT[lang];
    const city = row.city ? (lang === "en" ? row.city.en : row.city.he || row.city.en) : "", hm = String(row.est || "").slice(11, 16);
    let msg = null, kind = "";
    if (dir === "D" ? /DEPARTED/.test(status) : /LANDED/.test(status)) { if (!st.landed) { kind = "landed"; msg = T.landed(row.flight, city, hm, row.terminal); } }
    else if (BAD[status]) { if (!st.bad) { kind = "bad"; msg = T.bad(row.flight, city, BAD[status][lang === "en" ? 1 : 0]); } }
    else if (!st.soon) { const m = Math.round((ilMs(row.est, now) - now) / 60000); if (m > 0 && m <= SOON) { kind = "soon"; msg = T.soon(row.flight, city, m, hm); } }
    if (!msg || !spend()) continue;
    const code = await sendAndNote(storage, send, s, { title: msg[0], body: msg[1], hex: "", tag: field, ...dirLang(lang), ...iconsFor("wide") }, keys, 1800, now);
    if (code >= 200 && code < 300) { sentN++; await storage.put(sk, { ...st, [kind]: now }); await notePush(storage, k, now); }
  }
  return { sent: sentN, fetched };
}
// קוד חירום שנראה רק בבדיקה אחת עוד לא נחשב: מסירים אותו מהרשימה עד שיופיע שוב אחרי 20 שניות לפחות
export async function confirmSos(storage, list, now = Date.now()) {
  if (!Array.isArray(list)) return list;
  const out = [], seen = await storage.list({ prefix: "sosseen:" }); // קריאה אחת לכל הסימונים
  for (const a of list) {
    if (!a || !sosOf(a)) {
      // מטוס שחזר לקוד רגיל: מוחקים את הסימון, כדי שקוד חירום חדש יחכה שוב לאישור שני.
      // רק כשהמקור באמת שלח קוד רגיל: מקור שלא שולח squawk בכלל לא מבטל אישור שבדרך (ממצא 23)
      if (a && a.hex && typeof a.squawk === "string" && seen.has("sosseen:" + String(a.hex).toLowerCase())) await storage.delete("sosseen:" + String(a.hex).toLowerCase());
      out.push(a); continue;
    }
    const k = "sosseen:" + String(a.hex).toLowerCase(), v = seen.get(k);
    // ערך ישן הוא מספר (הראייה הראשונה); חדש שומר גם את הראייה האחרונה
    const first = Number.isFinite(v) ? v : v && Number.isFinite(v.f) ? v.f : NaN, last = v && Number.isFinite(v.l) ? v.l : first;
    // שני סימנים בלתי תלויים באותו דיווח (קוד squawk וגם סטטוס חירום) מאשרים מיד, בלי לחכות לסריקה הבאה (ממצא 52)
    const both = SOS[a.squawk] && a.emergency && a.emergency !== "none";
    // מטוס שנעלם יותר מ-5 דקות וחזר עם קוד חירום: מתחילים אימות מחדש (ממצא 24)
    if (!Number.isFinite(first) || now - first > 3600000 || now - last > 300000) {
      await storage.put(k, { f: now, l: now });
      out.push(both ? a : { ...a, squawk: undefined, emergency: undefined }); continue;
    }
    if (now - last > 30000) await storage.put(k, { f: first, l: now });
    out.push(both || now - first >= SOS_CONFIRM_MS ? a : { ...a, squawk: undefined, emergency: undefined });
  }
  return out;
}


// הגנת קפיצת מיקום בשרת, כמו בלקוח (ממצא 4): דיווח בודד שקופץ רחוק מהמיקום
// האחרון שאושר לא מתריע; דיווח שני עקבי מאשר שהמטוס באמת שם. אישור לא נמדד
// במרחק קבוע מה-pend: בקצב cron של דקה מטוס ב-400kt זז ~12.3 ק"מ בין סריקות,
// אז העקביות היא מהירות×Δt מאז חותמת ה-pend + מרווח 5 ק"מ. בלי זה קפיצת MLAT
// מעל המשתמש יצרה פוש "מעליך" שווא וה-cooldown חסם את האמיתית, ומטוס נע באמת
// לא היה מאושר לעולם כי כל דיווח היה רחוק >5 ק"מ מהקודם.
// מיקומי מטוסים אחרונים בזיכרון ה-DO, עם flush לאחסון כל 10 דקות (סקייל
// 2026-12-21): קודם כל מטוס בכל קבוצה בכל דקה עשה get+put לאחסון —
// 20 מטוסים × 21 קבוצות = 420 כתיבות לדקה, מעל מכסת הכתיבות החינמית של
// DO ביום אחד. עכשיו: טעינה אחת מהאחסון, עדכון בזיכרון, וכתיבה מרוכזת
// כל 10 דקות (פי ~10 פחות שורות). pend של קפיצה עדיין נכתב מיד (נדיר,
// ובטיחותי מול הפעלה מחדש). הפעלה מחדש של ה-DO מאבדת עד 10 דקות מיקומים:
// ההגנה מתאפסת כמו אחרי פער של 5 דקות בלי נתונים, לא גרוע מזה.
const posMem = new WeakMap(); // storage -> { map: hex->rec, dirty:Set, flushedAt }
export const POS_FLUSH_MS = 600000;
async function posState(storage, now) {
  let st = posMem.get(storage);
  if (!st) {
    st = { map: new Map(), dirty: new Set(), flushedAt: now };
    for (const [k, v] of await storage.list({ prefix: "pos:" }))
      if (v && typeof v === "object" && Number.isFinite(v.at) && now - v.at < 600000) st.map.set(k.slice(4), v);
    posMem.set(storage, st);
  }
  return st;
}
// מתי המטוס נראה לאחרונה בסריקה: מהזיכרון קודם (האחסון מתעדכן כל 10 דקות)
export async function posSeenAt(storage, hex, now = Date.now()) {
  const st = posMem.get(storage), rec = st && st.map.get(String(hex || "").toLowerCase());
  const memAt = rec && Number.isFinite(rec.at) ? rec.at : 0;
  if (now - memAt <= 90000) return memAt; // טרי בזיכרון: אין צורך באחסון
  const pos = await storage.get("pos:" + String(hex || "").toLowerCase());
  return Math.max(memAt, pos && Number.isFinite(pos.at) ? pos.at : 0);
}
const SAME_RUN_MS = 20000;
export async function jumpGuard(storage, list, now = Date.now()) {
  const st = await posState(storage, now), out = [];
  for (const a of Array.isArray(list) ? list : []) {
    if (!a || typeof a.hex !== "string" || !Number.isFinite(a.lat) || !Number.isFinite(a.lon)) { out.push(a); continue; }
    const hex = a.hex.toLowerCase(), prev = st.map.get(hex);
    const distTo = q => kmBetween(a, q);
    // אותה ריצה (ממצא סריקה 6, 1 + סבב 2 #2): קבוצה שנייה רואה את אותו מטוס
    // מאותה דקה. מיקום שכבר אושר עכשיו מתקבל עם מרווח לגיל נתונים שונה בין
    // התאים, בלי לעדכן מצב; קפיצה נזרקת. pend מאותה ריצה לא מאשר את עצמו.
    if (prev && Number.isFinite(prev.at) && now - prev.at >= 0 && now - prev.at < SAME_RUN_MS) {
      if (distTo(prev) <= 10) out.push(a);
      continue;
    }
    if (prev && Number.isFinite(prev.at) && now - prev.at < 300000) {
      const dt = Math.max(0, (now - prev.at) / 1000);
      // סריקה 6, 43: כשהמהירות ידועה, מהירות פי 1.15 (מסוק לא עובר 15 ק"מ בדקה); 600 קמ"ש רק כשאין מהירות
      const allowed = (a.gs >= 0 ? Math.max(a.gs * 1.852, prev.kmh || 0) * 1.15 : Math.max(600, prev.kmh || 0)) / 3600 * dt + 5;
      if (distTo(prev) > allowed) {
        const pend = prev.pend, pdt = pend && Number.isFinite(pend.at) ? (now - pend.at) / 1000 : -1;
        const pAllowed = Math.max((a.gs || 0) * 1.852, pend?.kmh || 0) / 3600 * pdt + 5;
        if (pend && Number.isFinite(pend.lat) && Number.isFinite(pend.lon) && pdt >= SAME_RUN_MS / 1000 && pdt < 300 && distTo(pend) <= pAllowed) {
          st.map.set(hex, { lat: a.lat, lon: a.lon, at: now, kmh: (a.gs || 0) * 1.852 });
          st.dirty.add(hex);
          out.push(a);
        } else {
          const rec = { ...prev, pend: { lat: a.lat, lon: a.lon, at: now, kmh: (a.gs || 0) * 1.852 } };
          st.map.set(hex, rec); st.dirty.delete(hex);
          await storage.put("pos:" + hex, rec); // pend מיד: קפיצה לא מאושרת לא הולכת לאיבוד בהפעלה מחדש
        }
        continue;
      }
    }
    st.map.set(hex, { lat: a.lat, lon: a.lon, at: now, kmh: (a.gs || 0) * 1.852 });
    st.dirty.add(hex);
    out.push(a);
  }
  if (now - st.flushedAt >= POS_FLUSH_MS && st.dirty.size) {
    st.flushedAt = now;
    for (const [hex, rec] of st.map) if (now - (rec.at || 0) > 600000) { st.map.delete(hex); st.dirty.delete(hex); }
    for (const hex of st.dirty) { const rec = st.map.get(hex); if (rec) await storage.put("pos:" + hex, rec); }
    st.dirty.clear();
  }
  return out;
}

export const MAX_SUBS = 300, MAX_SUBS_TOP = 5000, STALE = 45 * 86400000, SENT_TTL = 2 * 3600000; // שעתיים, כמו cooldown של מטוס איטי/מרחף
// תקרת מנויים מוגדרת (ריבוי משתמשים): MAX_SUBS ב-Worker, עד 5000. בלי ערך = 300.
let maxSubs = MAX_SUBS;
export function setMaxSubs(v) { const n = Math.round(Number(v)); maxSubs = Number.isFinite(n) && n > 0 ? Math.min(MAX_SUBS_TOP, n) : MAX_SUBS; return maxSubs; }
export const maxSubsNow = () => maxSubs;
// הרשמות חדשות לכל כתובת בשעה, כדי שאי אפשר יהיה למלא את מכסת המנויים במנויים מזויפים
// מקביליות משיכה מוגבלת (ממצא 4): עד 4 קבוצות מושכות במקביל כדי שזמן
// ההמתנה למקור/fallback לא יסדר את כל הקבוצות בטור מעבר לדקה. ריווח
// תחילות adsb.fi (~1.1ש') נשמר ב-fiGate של lib/flights, והעיבוד
// (jumpGuard/בחירה/שליחה) נשאר סריאלי בתוך הריצה כדי לא ליצור מרוצים.
const MAX_NEW_PER_HOUR = 5, HOUSEKEEP_MS = 3600000;
export const GROUP_CONCURRENCY = 4;
// תא קבוצה של 0.3 מעלות (כ-33 ק"מ): משיכה אחת ברדיוס 111 ק"מ מכסה את כל מי שבתא, עם לפחות 90 ק"מ סביב כל מנוי
export const GROUP_DEG = 0.3;
export const groupOf = (lat, lon) => `${(Math.round(lat / GROUP_DEG) * GROUP_DEG).toFixed(2)},${(Math.round(lon / GROUP_DEG) * GROUP_DEG).toFixed(2)}`;
// תקציב יומי לקריאות adsb.lol בלבד מהשרת המתוזמן. המכסה האמיתית של adsb.lol
// היא 500/יום בלי מפתח ו-1,000 עם מפתח (ממצא 2: התקציב הישן 20,000 לא שם לב
// כשהמכסה נשרפה). adsb.fi לא נספר כאן: אין לו מכסה יומית, רק קצב של בערך
// בקשה לשנייה, ולכן כל קבוצה נסרקת ב-fi כל דקה. שומרים מרווח לניסיונות חוזרים.
export const SOURCE_DAILY = 900;
// עקיפת env מאומתת (47): מספר שלם בתחום סביר בלבד; ערך פגום/ענק נופל
// לברירת המחדל במקום לשרוף מכסה או לעצור סריקה בשקט.
export const envInt = (v, lo, hi) => {
  const n = Number(v);
  return Number.isInteger(n) && n >= lo && n <= hi ? n : null;
};
export const sourceDailyFor = (key, override) =>
  envInt(override, 1, 5000) ?? (key ? 900 : 450);
// Pacing יחסי של adsb.lol בלבד: תקציב ה-lol הנותר מתפרס על הדקות שנותרו עד
// חצות UTC. סלוט lol אחד = קריאת lol אחת לקבוצה אחת (העשרה, או חילוץ כש-fi
// נכשל): בלי מפתח 450/יום = סלוט כל ~3.2 דקות, עם מפתח 900 = כל ~1.6 דקות.
// slotIntervalMin = כל כמה דקות סלוט lol; intervalMin = כל כמה דקות קבוצה
// נתונה מקבלת lol ברוטציה הוגנת. סריקת ה-fi עצמה היא כל דקה לכל קבוצה.
export const LOL_RESERVE_FRAC = 0.15; // חלק מהתקציב היומי שמור לחילוץ, לא להעשרה (ממצא 6)
export function pacingFor({ used = 0, daily = SOURCE_DAILY, now = Date.now(), groups = 1, callsPerGroup = 1, reserve = 0 } = {}) {
  const day = new Date(now).toISOString().slice(0, 10);
  const minsLeft = Math.max(1, Math.ceil((Date.parse(day) + 86400000 - now) / 60000));
  const cost = Math.max(1, Number(callsPerGroup) || 1), g = Math.max(1, Math.floor(groups) || 1);
  const remaining = Math.max(0, (Number(daily) || 0) - Math.max(0, Number(used) || 0));
  // reserve: קריאות שמורות לחילוץ כש-fi נופל. ההעשרה מתוקצבת רק ממה שמעל
  // הרזרבה, והרזרבה עצמה דועכת עם היום (הקורא מחשב אותה יחסית לזמן שנותר),
  // כך שבסוף היום לא נשאר תקציב לא מנוצל.
  const held = Math.min(remaining, Math.max(0, Number(reserve) || 0));
  const usable = remaining - held;
  const affordable = Math.floor(usable / cost); // קבוצות שעוד אפשר לסרוק היום בלי לעבור את התקציב
  const groupsPerMin = usable / (minsLeft * cost);
  const slotIntervalMin = groupsPerMin > 0 ? 1 / groupsPerMin : Infinity;
  // קבוצות בדקה הזו כשלא צריך לחכות בין סלוטים; 0 = מחכים לסלוט הבא (לא רצפה)
  const cap = affordable < 1 ? 0 : groupsPerMin >= 1 ? Math.min(g, affordable, Math.floor(groupsPerMin)) : 0;
  return { used: Math.max(0, Number(used) || 0), daily: Number(daily) || 0, remaining, reserve: held, usable, minsLeft,
    callsPerGroup: cost, groups: g, affordable, groupsPerMin, cap,
    slotIntervalMin, intervalMin: slotIntervalMin * g,
    stopped: affordable < 1 };
}
// מסלול של טיסה לא משתנה באמצע הטיסה: נשמר 6 שעות (וגם "לא נמצא" לשעה), כדי לא לשאול את המקור כל דקה
const ROUTE_TTL = 6 * 3600000, ROUTE_MISS_TTL = 3600000;
// רק שירותי הפוש של הדפדפנים
const PUSH_HOSTS = [/^fcm\.googleapis\.com$/, /^updates\.push\.services\.mozilla\.com$/, /^web\.push\.apple\.com$/, /\.push\.apple\.com$/, /\.notify\.windows\.com$/, /^android\.googleapis\.com$/];

const vapidFlight = new WeakMap(); // יצירת מפתחות אחת: שני קוראים במקביל לא דורסים זה את זה (ממצא 8)
export function vapid(storage) {
  if (!vapidFlight.has(storage)) vapidFlight.set(storage, (async () => {
    let v = await storage.get("vapid");
    if (!v) { v = await newVapidKeys(); await storage.put("vapid", v); }
    return v;
  })().finally(() => vapidFlight.delete(storage)));
  return vapidFlight.get(storage);
}

// שגיאת הספק האחרונה, בלי ה-endpoint המלא (הוא סוד של המנוי): status,
// host, ttl כפי שנשלח (שלם), גודל מטען וזמן. בלי זה דחיית 400 היא ניחוש —
// ככה TTL שברי הסתתר (ממצא 1, סריקה כוללת 2026-12-20). נחשף ב-/health
// ובאדמין, כדי שאפשר יהיה להוכיח תיקון: זמן דחייה אחרונה שלא מתקדם.
export async function noteProviderError(storage, sub, payload, ttl, status, now = Date.now()) {
  const rec = { status, host: pushHost(sub?.endpoint), ttl: pushTtl(ttl), bytes: payloadBytes(payload), at: now };
  try { await storage.put("pushErrLast", rec); } catch {} // רישום לא מפיל שליחה
  console.log(JSON.stringify({ event: "push-provider-error", ...rec }));
  return rec;
}
// כל נתיב שליחה עובר כאן: TTL מנורמל לשלם לפני השליחה, וכל תשובה שאינה
// 2xx (או כשל רשת = 0) נרשמת כשגיאת ספק אחרונה. מחזיר status, לא זורק.
// HELD: המנהל עצר את ההתראות באמצע סריקה. לא נשלח ולא נכשל, אז לא נספר ולא נרשם כתקלה
export const HELD = -1;
export async function sendAndNote(storage, send, sub, payload, keys, ttl, now = Date.now()) {
  const t = pushTtl(ttl);
  let status = 0;
  try { status = await send(sub, payload, keys, CONTACT, t); } catch { status = 0; }
  if (status === HELD) return HELD;
  const ok = status >= 200 && status < 300;
  tallyPush(storage, payload, ok);
  if (ok && payload?.hex) { const m = planeSent.get(storage) || new Map(); m.set(sub.endpoint, (m.get(sub.endpoint) || 0) + 1); planeSent.set(storage, m); }
  if (!ok) await noteProviderError(storage, sub, payload, t, status, now);
  return status;
}
// כמה נשלחו וכמה נכשלו לפי סוג, למסך הניהול (2.49). נצבר בזיכרון ונכתב עם מדדי הדקה, בלי כתיבות נוספות
const tallies = new WeakMap(), planeSent = new WeakMap(); // planeSent: התראות על מטוסים (גם מהתור) שעוד לא נרשמו במנוי. נכתבות יחד עם הרישום הבא
const KIND_BY_TAG = { digest: "digest", pickup: "pickup", takeoff: "pickup", "still-on": "check", expiry: "check", "sub-ok": "check", "admin-test": "check" };
function tallyPush(storage, payload, ok) {
  if (!payload || payload.url === "admin.html") return; // התראות למנהל לא נספרות עם אלה של המשתמשים
  const cat = payload.ctx?.cat, k = typeof cat === "string" && /^[a-z0-9]{1,12}$/.test(cat) ? cat : KIND_BY_TAG[payload.tag] || "other";
  let m = tallies.get(storage); if (!m) tallies.set(storage, m = {});
  const r = m[k] || (m[k] = [0, 0]); r[ok ? 0 : 1]++;
}
const takeTally = (storage, into = {}) => {
  const m = tallies.get(storage) || {}, out = { ...into };
  for (const [k, [a, b]] of Object.entries(m)) { const o = Array.isArray(out[k]) ? out[k] : [0, 0]; out[k] = [o[0] + a, o[1] + b]; }
  tallies.delete(storage);
  return out;
};

// כשלי אימות (401/403 = המנוי קשור למפתח VAPID אחר, למשל מהתקנה/מקור ישן): השהיה מדורגת
// 10 דקות -> 30 -> שעתיים -> 6 -> 12 -> 24 שעות. לעולם לא שבוע של שקט מהשליחה הראשונה.
// מנוי נחשב מת רק אחרי הוכחה: 6 כשלים על פני 48 שעות לפחות, והמכשיר לא סנכרן מאז שהכשלים התחילו
// (אם הוא מסנכרן, האימות ב-upsert מרפא אותו או גורם לרישום מחדש, ולא מוחקים אותו).
export const AUTH_PAUSES = [600000, 1800000, 7200000, 21600000, 43200000, 86400000];
export const authPauseMs = streak => AUTH_PAUSES[Math.min(Math.max(streak, 1), AUTH_PAUSES.length) - 1];
export const AUTH_DEAD_STREAK = 6, AUTH_DEAD_MS = 48 * 3600000;
export const authDead = (s, now) => (s?.authStreak || 0) >= AUTH_DEAD_STREAK
  && Number.isFinite(s?.authSince) && now - s.authSince >= AUTH_DEAD_MS
  && (s.updated || 0) < s.authSince;
// רושם כשל אימות אחד: רצף, השהיה מדורגת, ומחיקה רק כשהוכח שהמנוי מת. מחזיר true אם נמחק.
async function noteAuthFailInner(storage, k, status, now = Date.now(), ours = false) {
  const cur = await storage.get(k);
  if (!cur) return false;
  const streak = (cur.authStreak || 0) + 1;
  const next = { ...cur, authStreak: streak, authSince: Number.isFinite(cur.authSince) ? cur.authSince : now,
    // השהיה קיימת ארוכה יותר לא מתקצרת בגלל כשל חדש עם מדרגה נמוכה
    disabledUntil: Math.max(Number.isFinite(cur.disabledUntil) ? cur.disabledUntil : 0, now + authPauseMs(streak)),
    pushError: status, pushErrorAt: now };
  if (!ours && authDead(next, now)) { await storage.delete(k); return true; } // תקלה אצלנו: משהים, לא מוחקים
  await storage.put(k, next);
  return false;
}

// דחיית 400 היא בדרך כלל באג אצלנו (TTL שברי, מטען), לא מנוי מת: ההשהיה
// נועדה לא לשרוף כל דקה, אבל תקרה של 30 דקות — אחרי תיקון בשרת המנוי
// מתאושש לבד גם כשהמסך סגור ואין סנכרון מהמכשיר. בלי תקרה הרצף הגיע
// לשעות של שקט אחרי שהבאג כבר תוקן (2026-12-20).
// מצב סריקה נכתב רק כשהשתנה מאז הכתיבה האחרונה של אותו מופע (ממצא 125). מופע חדש כותב פעם אחת.
const lastPut = new WeakMap();
export async function putIfChanged(storage, k, v) {
  let m = lastPut.get(storage); if (!m) lastPut.set(storage, m = new Map());
  const j = v === undefined ? "-" : JSON.stringify(v);
  if (m.get(k) === j) return;
  if (v === undefined) await storage.delete(k); else await storage.put(k, v);
  m.set(k, j);
}
export const badPauseMs = streak => AUTH_PAUSES[Math.min(Math.max(streak, 1), 2) - 1];
async function noteBadFailInner(storage, k, now = Date.now()) {
  const cur = await storage.get(k);
  if (!cur) return;
  const streak = (cur.badStreak || 0) + 1;
  // max עם הקיים: 400 בבדיקה לא מקצר השעיית auth של 24 שעות ל-10 דקות
  await storage.put(k, { ...cur, pushError: 400, badStreak: streak, pushErrorAt: now,
    disabledUntil: Math.max(Number.isFinite(cur.disabledUntil) ? cur.disabledUntil : 0, now + badPauseMs(streak)) });
}

// מונה פעילות למסך המנהל: כמה התראות נשלחו ומתי האחרונה (קטגוריה/טיסה בלבד, בלי תוכן)
async function notePushInner(storage, k, now = Date.now(), alert = null) {
  const cur = await storage.get(k);
  if (!cur) return;
  const { pushError, pushErrorAt, authStreak, authSince, disabledUntil, badStreak, ...rest } = cur, waiting = planeSent.get(storage), planes = waiting?.get(cur.endpoint) || 0;
  waiting?.delete(cur.endpoint);
  await storage.put(k, { ...rest, pushCount: (Number.isFinite(cur.pushCount) ? cur.pushCount : 0) + 1,
    lastPushAt: now, lastOkPushAt: now,
    ...(planes ? { planeCount: (Number.isFinite(cur.planeCount) ? cur.planeCount : 0) + planes } : {}),
    ...(alert ? { lastAlert: { at: now, cat: String(alert.cat || "").slice(0, 20), call: String(alert.call || "").slice(0, 16) } } : {}) });
}
// עטיפות סריאליות (ממצא 8): קריאה-שינוי-כתיבה של רשומת מנוי לא מתערבבת
// עם remove/upsert של אותו מנוי, אז מנוי שנמחק לא קם לתחייה מ-notePush.
export const noteAuthFail = (storage, k, status, now = Date.now(), ours = false) =>
  mutate(storage, () => noteAuthFailInner(storage, k, status, now, ours));
export const noteBadFail = (storage, k, now = Date.now()) =>
  mutate(storage, () => noteBadFailInner(storage, k, now));
export const notePush = (storage, k, now = Date.now(), alert = null) =>
  mutate(storage, () => notePushInner(storage, k, now, alert));
// הצלחה מוכחת מחוץ לריצת ה-cron (בדיקה/בדיקה מושהית/שלב מתוזמן): מנקה את
// כל מצב השגיאה של המנוי ומעדכנת lastPushAt. גם השעיית auth מתנקה — שליחה
// שהצליחה מוכיחה שהאימות תקין, והשארת ההשעיה הייתה חוסמת התראות אמיתיות
// אחרי שהמשתמש עצמו הוכיח שהכול עובד. מדדי ה-health מתעדכנים גם הם, אחרת
// health נשאר אדום על דחייה ישנה למרות הצלחה מוכחת (רק אם כבר יש מדדים;
// לא יוצרים רשומה חלקית).
export function notePushOk(storage, k, now = Date.now()) {
  return mutate(storage, async () => {
  await notePushInner(storage, k, now);
  try {
    const m = await storage.get("metrics");
    if (m && typeof m === "object") await storage.put("metrics", { ...m, lastPushAt: Math.max(Number.isFinite(m.lastPushAt) ? m.lastPushAt : 0, now) });
  } catch {} // רישום מדדים לא מפיל שליחה שהצליחה
  });
}
const idOf = async endpoint => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(endpoint)))].slice(0, 12).map(b => b.toString(16).padStart(2, "0")).join("");
// טוקן רישום: ה-endpoint לבדו אינו סיסמה. הלקוח מחזיק טוקן אקראי, השרת שומר רק hash.
// מנוי ותיק בלי hash "נתבע" בעדכון הראשון עם טוקן, בלי לאבד את הרישום.
export const validToken = t => typeof t === "string" && /^[A-Za-z0-9_-]{16,128}$/.test(t);
const tokenHash = async t => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode("sky-push:" + t)))].map(b => b.toString(16).padStart(2, "0")).join("");
async function tokenOk(sub, token, auth) {
  // ותיק שטרם נתבע: בעדכון צריך גם את מפתח ה-auth הסודי של הדפדפן, כדי שמי שיודע רק את ה-endpoint לא ישתלט עליו
  if (!sub || !sub.tokenHash) return auth === undefined || (!!sub && sub.keys && auth === sub.keys.auth);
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
  // מנוי ותיק בלי שם אזור, בהפרש של ישראל (חורף או קיץ): לפי שעון ישראל, כדי ששעות השקט לא יזוזו בשעה במעבר (ממצא 54)
  const zone = s && validZone(s.zone) ? s.zone : !s || !Number.isFinite(s.tz) || s.tz === 120 || s.tz === 180 ? "Asia/Jerusalem" : null;
  if (zone) {
    try {
      const parts = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23" }).formatToParts(new Date(now)).map(x => [x.type, x.value]));
      return { hour: +parts.hour % 24, day: `${parts.year}-${parts.month}-${parts.day}` };
    } catch {}
  }
  const d = new Date(now + ((s && Number.isFinite(s.tz)) ? s.tz : 120) * 60000);
  return { hour: d.getUTCHours(), day: d.toISOString().slice(0, 10) };
}
// שעות שקט לבחירת המשתמש (ממצא 159), ברירת מחדל 23:00 עד 07:00
export const quietHours = s => [Number.isInteger(s.quietFrom) && s.quietFrom >= 0 && s.quietFrom < 24 ? s.quietFrom : 23, Number.isInteger(s.quietTo) && s.quietTo >= 0 && s.quietTo < 24 ? s.quietTo : 7];
const quietAt = (s, h) => { if (s.quiet === false) return false; const [f, t] = quietHours(s); return f === t ? false : f > t ? h >= f || h < t : h >= f && h < t; };
export const inQuiet = (s, now) => quietAt(s, localTime(s, now).hour);
export const BATCH_MAX = 3; // BATCH_MAX: כמה מטוסים נוספים לכל היותר בשורה "באותה דקה גם"
// אין מכסת התראות יומית (החלטת בעלים 27.12.2026): מי שמפריע לו מוריד סינונים.
// הגנות טכניות בלבד נשארות: cooldown למטוס, איחוד באותה דקה, תקציב קריאות לריצה + המשך מוגבל.

// בדיקה של מה שהאפליקציה שלחה. מחזיר מנוי תקין או הודעת שגיאה
// מנוי שבחר לפחות קטגוריה אחת או טיסה אחת לעקוב אחריה
const hasWatch = s => (Array.isArray(s.alerts) && s.alerts.length > 0) || (Array.isArray(s.flights) && s.flights.length > 0) || (Array.isArray(s.hexes) && s.hexes.length > 0);
// מקומות שמורים מופעלים (עד 3) במקביל למיקום החי: שם קצר נקי מתווי בקרה/כיוון,
// קואורדינטות ב-4 ספרות (כ-11 מ', כמו שנשמר במכשיר). id יציב מהשם+מיקום למפתחות cooldown/מכסה.
export const PLACES_MAX = 3, DEDUP_KM = 12;
export function cleanPlaces(v) {
  if (!Array.isArray(v)) return [];
  const out = [], seen = new Set();
  for (const x of v) {
    const n = typeof x?.n === "string" ? x.n.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069<>]/g, "").trim().slice(0, 20) : "";
    const lat = Number(x?.lat), lon = Number(x?.lon);
    if (!n || seen.has(n) || !Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) continue;
    seen.add(n);
    const la = +lat.toFixed(4), lo = +lon.toFixed(4);
    let h = 14695981039346656037n; for (const c of n + "|" + la + "|" + lo) { h ^= BigInt(c.codePointAt(0)); h = (h * 1099511628211n) & 18446744073709551615n; } // FNV-1a 64-bit, זהה ללקוח (47)
    // שעות פעילות למקום (רעיון 6): רק זוג שעות תקין ושונה; שווה = כל היום
    const hh = v => Number.isInteger(v) && v >= 0 && v < 24 ? v : null;
    const h0 = hh(x?.h0), h1 = hh(x?.h1);
    out.push({ id: "p" + h.toString(16).padStart(16, "0"), n, lat: la, lon: lo,
      ...(h0 != null && h1 != null && h0 !== h1 ? { h0, h1 } : {}) });
    if (out.length >= PLACES_MAX) break;
  }
  return out;
}
// מקום פעיל עכשיו? בלי שעות = כל היום. חלון שחוצה חצות נתמך (22-6).
export const placeActive = (x, hour) => {
  const { h0, h1 } = x || {};
  if (!Number.isInteger(h0) || !Number.isInteger(h1) || h0 === h1) return true;
  return h0 < h1 ? hour >= h0 && hour < h1 : hour >= h0 || hour < h1;
};
// כל מיקומי ההתראה של מנוי: החי/אחרון קודם, ואז המקומות המופעלים והפעילים
// בשעה המקומית של המנוי (רעיון 6). בלי now = עכשיו.
export const locsOf = (s, now = Date.now()) => [{ id: "me", name: null, lat: s.lat, lon: s.lon },
  ...(Array.isArray(s.places) ? s.places.filter(x => x && x.id && Number.isFinite(x.lat) && Number.isFinite(x.lon)
    && placeActive(x, localTime(s, now).hour)).map(x => ({ id: x.id, name: x.n, lat: x.lat, lon: x.lon })) : [])];
export const locDistKm = kmBetween;

// תזכורת חד-פעמית (MKT-31b): מטוס שעוקבים אחריו רק עד שעבר. בלי התוקף הזה הוא היה מתריע גם בטיסה הבאה, כי רק האפליקציה הפתוחה מנקה אותו
const ONCE_MAX = 3 * 3600000;
// השעון של הטלפון לא תמיד מדויק: at הוא "עכשיו" שלו, ולכן נשמר כאן הזמן שנשאר לפי שעון השרת. בלי at (שחזור מגיבוי) זה כבר שעון השרת
const cleanOnce = (o, at, hexes, now) => {
  const h = String(o?.h || "").toLowerCase(), till = Number(o?.till); if (!hexes.includes(h) || !Number.isFinite(till) || till <= 0) return null;
  return { h, till: now + Math.min(till - (Number.isFinite(at) ? at : now), ONCE_MAX) };
};
export const dropOnce = (s, now) => s?.once && now >= s.once.till ? { ...s, once: undefined, hexes: (Array.isArray(s.hexes) ? s.hexes : []).filter(h => h !== s.once.h) } : s;

export function clean(body, now = Date.now()) {
  const s = body && body.sub, keys = s && s.keys;
  let host = "";
  // port לא-סטנדרטי ו-credentials נדחים. :443 מפורש מנורמל על ידי URL
  // ל-u.port ריק ועובר, וה-endpoint נשמר כפי שנשלח — נרמול שלו היה משנה
  // את זהות המנוי (idOf על המחרוזת הגולמית), אז זה follow-up נפרד.
  try { const u = new URL(s.endpoint);
    if (u.protocol === "https:" && !u.port && !u.username && !u.password) host = u.hostname; } catch {}
  if (!host || !PUSH_HOSTS.some(r => r.test(host)) || s.endpoint.length > 1000) return { error: "bad endpoint" };
  // מפתח p256dh הוא נקודת P-256 לא דחוסה (65 בתים, מתחילה ב-0x04), ו-auth הוא 16 בתים
  let p256dh, auth;
  try { p256dh = unb64u(keys && keys.p256dh); auth = unb64u(keys && keys.auth); } catch { return { error: "bad keys" }; }
  if (p256dh.length !== 65 || p256dh[0] !== 4 || auth.length !== 16) return { error: "bad keys" };
  const lat = Number(body.lat), lon = Number(body.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return { error: "bad location" };
  const alerts = Array.isArray(body.alerts) ? [...new Set(body.alerts.filter(a => CAT_IDS.includes(a)))] : [];
  const lead = +body.lead === 8 ? 5 : [1, 2, 3, 5].includes(+body.lead) ? +body.lead : 3, near = [2, 5, 10, 20].includes(+body.near) ? +body.near : 5;
  const hexes = cleanPlaneHexes(body.hexes), once = cleanOnce(body.once, body.at, hexes, now);
  const pickup = cleanPickup(body.pickup), takeoff = cleanPickup(body.takeoff), dx = cleanDx(body.dx), places = cleanPlaces(body.places);
  // מיקום אחרון מדויק בלבד (6 ספרות, כ-0.1 מ'): נקודה אחת שנדרסת בכל סנכרון,
  // בלי היסטוריה ובלי מסלול. לקוח ישן ששולח 3 ספרות מסומן locExact=false.
  const exact = Math.abs(lat * 1000 - Math.round(lat * 1000)) > 1e-9 || Math.abs(lon * 1000 - Math.round(lon * 1000)) > 1e-9;
  const acc = Number.isFinite(+body.acc) && +body.acc > 0 && +body.acc <= 10000 ? Math.round(+body.acc) : null;
  // מיקום ישן מאוד נשאר ישן, ולא מקבל את התאריך של היום
  const locAt = Number.isFinite(+body.locAt) && +body.locAt > 0 && +body.locAt <= now + 300000 ? Math.max(+body.locAt, now - STALE) : null;
  // מיקום שהמשתמש בחר בעצמו (עיר/נקודה במפה) לא מתיישן: הוא לא מסנכרן כי לא זז (סקירת סוכנים 2026-12-22, ממצא 1)
  return { sub: { ...(places.length ? { places } : {}), ...(body.manual === true ? { manual: true } : {}), ...(body.vis === true ? { vis: true } : {}), digest: body.digest === true, ...(body.watch === true ? { watch: true } : {}), ...(pickup ? { pickup } : {}), ...(takeoff ? { takeoff } : {}), ...(dx ? { dx } : {}), endpoint: s.endpoint, keys: { p256dh: keys.p256dh, auth: keys.auth }, lat: +lat.toFixed(6), lon: +lon.toFixed(6), locExact: exact, ...(acc != null ? { acc } : {}), ...(locAt ? { locAt } : {}), alerts, flights: cleanFlights(body.flights), hexes, ...(once ? { once } : {}), lead, near, lang: body.lang === "en" ? "en" : "he", quiet: body.quiet !== false, ...(Number.isInteger(body.quietFrom) && body.quietFrom >= 0 && body.quietFrom < 24 ? { quietFrom: body.quietFrom } : {}), ...(Number.isInteger(body.quietTo) && body.quietTo >= 0 && body.quietTo < 24 ? { quietTo: body.quietTo } : {}), sound: body.sound !== false, voice: body.voice === true, ...(typeof body.ver === "string" && /^\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(body.ver) ? { ver: body.ver } : {}), tz: Number.isFinite(+body.tz) ? Math.max(-720, Math.min(840, +body.tz)) : 120, ...(validZone(body.zone) ? { zone: body.zone } : {}) } };
}

// who הוא hash של כתובת ה-IP. עדכון של מנוי קיים לא נספר במגבלה, רק הרשמה חדשה.
// verify(sub) שולח התראת "ההתראות פעילות" למכשיר החדש ומחזיר את קוד התשובה של שירות הפוש.
// מינוי מזויף (endpoint שלא נוצר בדפדפן עם המפתח שלנו) נדחה שם, ולא תופס מקום מתוך ה-300.
// מנוי שהאימות שלו לא הצליח ולא נדחה (תקלה רגעית) מקבל מקום זמני: עד 20 כאלה בכל השרת, והם ראשונים לפנות מקום.
// השרת מנסה שוב במרווחים של שעה עד שש (recheckTemp). הצלחה אחת הופכת אותו לרגיל, והוא נמחק רק אחרי יממה של ניסיונות שנכשלו
export const MAX_UNVERIFIED = 20, UNVERIFIED_MS = 86400000, RECHECK_MS = 3600000, RECHECKS = 6;
export const isUnverified = s => Number.isFinite(s?.unv) && !(s.lastOkPushAt >= s.unv);
const tempOver = (s, now) => isUnverified(s) && (now - s.unv > UNVERIFIED_MS && (s.unvN || 0) >= RECHECKS || now - s.unv > 3 * UNVERIFIED_MS);
// אימות חוזר למנויים זמניים, מחוץ לשעות השקט: 5 בדקה במקביל, והמרווח גדל בשעה בכל כישלון עד 6 שעות
export async function recheckTemp(storage, subs, send, keys, now, spend = () => true) {
  let n = 0;
  const due = s => validSub(s) && isUnverified(s) && !inQuiet(s, now) && now - (s.unvAt || s.unv) >= RECHECK_MS * Math.min(6, 1 + (s.unvN || 0)), jobs = [];
  for (const [k, s0] of subs) {
    if (n >= CHECKS_PER_RUN) break;
    if (!due(s0)) continue;
    const s = await storage.get(k);
    if (!due(s)) continue;
    if (!spend()) break;
    n++;
    jobs.push((async () => {
      const status = await sendAndNote(storage, send, s, WELCOME[s.lang] || WELCOME.he, keys, 600, now);
      if (status === HELD) return;
      await mutate(storage, async () => {
        const cur = await storage.get(k);
        if (!cur || !isUnverified(cur)) return;
        const next = { ...cur, unvAt: now, unvN: (cur.unvN || 0) + 1 };
        if (status >= 200 && status < 300) { for (const f of ["unv", "unvAt", "unvN", "pushError", "pushErrorAt"]) delete next[f]; next.lastOkPushAt = now; }
        else if ([400, 404, 410].includes(status) || tempOver(next, now)) return deleteSubDerived(storage, k.slice(4), cur.endpoint);
        await storage.put(k, next);
      });
    })().catch(() => {}));
  }
  await Promise.all(jobs);
  return n;
}
// מפתח שאינו נקודה אמיתית על העקומה לא נוצר בדפדפן, ואי אפשר להצפין אליו: נדחה לפני שמירה
async function realKeys(keys) {
  try { await crypto.subtle.importKey("raw", unb64u(keys.p256dh), { name: "ECDH", namedCurve: "P-256" }, false, []); return unb64u(keys.auth).length === 16; } catch { return false; }
}
const FAKE_STATUS = new Set([400, 401, 403, 404, 410]);
// מטא-נתוני request למסך המנהל: allowlist בלבד, מחרוזות קצרות, בלי IP ובלי UA גולמי
const META_KEYS = ["device", "os", "browser", "acceptLang", "city", "country", "isp"];
export function cleanMeta(meta, now = Date.now()) {
  if (!meta || typeof meta !== "object") return null;
  const out = {};
  for (const k of META_KEYS) {
    const v = typeof meta[k] === "string" ? meta[k].replace(/[\u0000-\u001f\u007f<>]/g, "").trim().slice(0, 80) : "";
    if (v) out[k] = v;
  }
  return Object.keys(out).length ? { ...out, at: now } : null;
}

// פינוי מנויים מתים תחת לחץ תקרה בלבד (ממצא 7): MAX_SUBS לא עולה (החלטת
// בעלים), אבל מקום לא נשמר למנוי שלא יכול לקבל התראה. מפנים רק כשאין מקום
// למנוי חדש, רק כמה שצריך, מהמת ביותר: פגום/פג תוקף, אימות מת מוכח, ואז
// בלי שום מעקב (קטגוריות/טיסות/hex, וגם בלי digest/pickup) שלא סונכרן
// שבועיים ומעלה ומעולם לא קיבל פוש, או חודש ומעלה בכל מקרה. מנוי חי,
// מנוי בלי קטגוריות שסונכרן לאחרונה, ומנוי עם digest/pickup לא מפונים.
export function deadSubRank(s, now = Date.now()) {
  const age = s && Number.isFinite(s.updated) ? now - s.updated : Infinity;
  if (!validSub(s)) return age > 7 * 86400000 ? 0 : -1; // פגום בלי חותמת/ישן: לא יכול לקבל כלום
  let host = ""; try { host = new URL(s.endpoint).hostname; } catch {}
  if (!PUSH_HOSTS.some(r => r.test(host))) return age > 7 * 86400000 ? 0 : -1; // endpoint לא של שירות פוש
  if (isUnverified(s)) return 0;
  if (age > STALE) return 1;
  if (authDead(s, now)) return 2;
  if (!hasWatch(s) && !s.digest && !cleanPickup(s.pickup, now)) {
    if (age > 30 * 86400000) return 3;
    if (age > 14 * 86400000 && !(s.pushCount > 0)) return 4;
  }
  return -1;
}
// מחיקת מנוי וכל הנגזרות שלו, כולל עותק ב-preRestore וסימוני sent בזיכרון
async function deleteSubDerived(storage, id, endpoint) {
  await storage.delete("sub:" + id);
  try {
    const pre = await storage.get("preRestore");
    if (pre && Array.isArray(pre.subs) && pre.subs.some(x => x && x.endpoint === endpoint)) {
      const subs = pre.subs.filter(x => x && x.endpoint !== endpoint);
      if (subs.length) await storage.put("preRestore", { ...pre, subs });
      else await storage.delete("preRestore");
    }
  } catch {}
  for (const p of ["bz:", "bza:", "dg:", "dgs:", "pk:", "pkd:", "bad:", "test:", "testq:", "atest:"]) await storage.delete(p + id);
  busyAcc.delete(id);
  for (const prefix of [`cap:${id}:`, `sent:${id}:`, `q:${id}:`, `sos1:${id}:`]) // cap: ניקוי שרידי המכסה שהוסרה
    for (const [k] of await storage.list({ prefix })) await storage.delete(k);
  const sc = sentMem.get(storage);
  if (sc) for (const k of [...sc.map.keys()]) if (k.startsWith(`sent:${id}:`)) sc.map.delete(k);
}
// מפנה מקומות ממנויים מתים עד שיש מקום ל-oneMore, או שנגמרו המועמדים.
// מחזיר כמה פונו. all מתעדכן במקום. קורא חייב להחזיק את mutate.
export async function evictDeadSubs(storage, all, now = Date.now(), oneMore = 1) {
  let evicted = 0;
  while (all.size + oneMore > maxSubs) {
    const cand = [...all.entries()]
      .map(([k, s]) => [deadSubRank(s, now), Number.isFinite(s?.updated) ? s.updated : 0, k, s])
      .filter(([rank]) => rank >= 0)
      .sort((a, b) => a[0] - b[0] || a[1] - b[1])[0];
    if (!cand) break;
    const [, , k, s] = cand;
    await deleteSubDerived(storage, k.slice(4), s && typeof s.endpoint === "string" ? s.endpoint : "");
    all.delete(k); evicted++;
  }
  return evicted;
}

// closed: המנהל סגר הרשמות חדשות (2.49). מנוי קיים ממשיך להסתנכרן כרגיל, וחדש מקבל את אותה תשובה כמו כשהתקרה מלאה
async function upsertInner(storage, body, now = Date.now(), who = null, verify = null, meta = null, closed = false) {
  let counted = !who;
  const overLimit = async () => {
    if (counted) return false;
    counted = true;
    const rk = "subrl:" + who, r = await storage.get(rk), cur = !r || now - r.at > 3600000 ? { n: 0, at: now } : r;
    if (cur.n >= MAX_NEW_PER_HOUR) return true;
    await storage.put(rk, { n: cur.n + 1, at: cur.at }); return false;
  };
  // המיקום בטלפון משובש: ההגדרות מתעדכנות והמיקום הקודם נשאר. כתובת חדשה מאותו מכשיר מזוהה לפי הטוקן
  if (body?.hold === true) {
    const bad = clean({ ...body, lat: 0, lon: 0 }, now); if (bad.error) return bad;
    let old = await storage.get("sub:" + await idOf(bad.sub.endpoint));
    if (!old && validToken(body.token)) { // אותה מגבלה לכתובת, לפני קריאת כל המנויים. מכמה רשומות של אותו מכשיר לוקחים את העדכנית
      if (await overLimit()) return { error: "too many" };
      const h = await tokenHash(body.token);
      old = [...(await storage.list({ prefix: "sub:" })).values()].filter(s => validSub(s) && s.tokenHash === h).sort((a, b) => (b.locAt || b.updated || 0) - (a.locAt || a.updated || 0))[0];
    }
    if (!validSub(old)) return { error: "no location" };
    body = { ...body, lat: old.lat, lon: old.lon, acc: old.acc, locAt: old.locAt ?? old.updated, manual: old.manual === true };
  }
  const c = clean(body, now);
  if (c.error) return c;
  const id = await idOf(c.sub.endpoint), key = "sub:" + id;
  const existing = await storage.get(key);
  if (existing && !(await tokenOk(existing, body.token, c.sub.keys.auth))) return { error: "bad token" };
  let unverified = false, moved = false;
  if (!existing) {
    // הרשמה שיצאה מהטלפון לפני המחיקה והגיעה אחריה. שני הזמנים מאותו שעון, של הטלפון, ולכן הפעלה מחדש מתקבלת מיד
    const g = validToken(body.token) ? await storage.get("goneat:" + await tokenHash(body.token)) : null;
    if (g && now - g.now < GONE_AT_MS && body.at <= g.at) return { error: "deleted" };
    // סגור רק למי שחדש באמת: מכשיר מוכר שהדפדפן החליף לו כתובת מגיע עם אותו טוקן, ובלי זה ההתראות שלו היו מתות
    if (closed) {
      const h = validToken(body.token) ? await tokenHash(body.token) : null;
      if (!h || ![...(await storage.list({ prefix: "sub:" })).values()].some(s => s && s.tokenHash === h)) return { error: "full" };
    }
    // המגבלה לכתובת נבדקת לפני קריאת כל המנויים, כדי שהצפת הרשמות לא תעלה בקריאות
    if (await overLimit()) return { error: "too many" };
    // סריקה 6, 56: בדיקת הפוש לפני קריאת כל המנויים, כדי ש-endpoint מזויף לא יעלה בקריאת אלפי רשומות
    if (verify) {
      if (!(await realKeys(c.sub.keys))) return { error: "bad endpoint" };
      let st = 0;
      try { st = await verify(c.sub); } catch { st = 0; }
      if (FAKE_STATUS.has(st)) return { error: "bad endpoint" }; // תקלה רגעית בשירות הפוש לא חוסמת משתמש אמיתי
      unverified = !(st >= 200 && st < 300); // נשמר, אבל מאומת שוב בסנכרון הבא
    }
    const all = await storage.list({ prefix: "sub:" });
    // אותו מכשיר נרשם מחדש עם endpoint חדש (אחרי 403/409, החלפת מפתחות או התקנה מחדש):
    // הטוקן שלו נשמר, אז הרשומה הישנה מוחלפת: לא תופסת מקום (סריקה 6, ממצא 5) ולא נשארת עם מיקום ישן (MKT-13)
    if (validToken(body.token)) {
      const h = await tokenHash(body.token);
      for (const [k, s] of all) if (s && s.tokenHash === h) {
        if (validSub(s) && !isUnverified(s) && now - (s.created ?? now) >= UNVERIFIED_MS) moved = true; // מכשיר ותיק שהחליף כתובת מתקבל גם כשהמקום הזמני מלא
        await deleteSubDerived(storage, k.slice(4), typeof s.endpoint === "string" ? s.endpoint : "");
        all.delete(k);
      }
    }
    for (const [k, s] of all) if (tempOver(s, now)) { await deleteSubDerived(storage, k.slice(4), s.endpoint); all.delete(k); }
    if (unverified && !moved && [...all.values()].filter(isUnverified).length >= MAX_UNVERIFIED) return { error: "full" }; // האפליקציה מציגה שההרשמה לא הצליחה, ומנסה שוב
    if (all.size >= maxSubs) await evictDeadSubs(storage, all, now); // מתים לא חוסמים חיים (ממצא 7)
    if (all.size >= maxSubs) return { error: "full" };
  }
  // מנוי קיים ששירות הפוש דחה בעבר (מפתח לא תואם/השהיה): לא מנקים את ההשהיה בעיוורון.
  // מאמתים בשליחה אמיתית; אם עדיין נדחה, הלקוח נרשם מחדש עם endpoint חדש במקום למות בשקט.
  // גם 400 (מטען/endpoint שנדחה) מאומת בסנכרון: אם עדיין נדחה, הלקוח נרשם
  // מחדש (409) במקום לפספס התראות בשקט. הצלחה מנקה את הסימון, אז זה חד-פעמי.
  if (existing && verify && (existing.disabledUntil || existing.authStreak || existing.pushError != null || isUnverified(existing))) {
    let st = 0;
    try { st = await verify(c.sub); } catch { st = 0; }
    if (FAKE_STATUS.has(st)) return { error: "push rejected", status: st };
    unverified = isUnverified(existing) && !(st >= 200 && st < 300); // נשאר זמני עד שאימות מצליח
  }
  const hash = validToken(body.token) ? await tokenHash(body.token) : existing?.tokenHash;
  const m = cleanMeta(meta, now);
  // נשמרים מהרשומה הקודמת: מועד יצירה ומוני פעילות. המיקום נדרס בנקודה האחרונה בלבד.
  const keep = {};
  if (existing) {
    if (Number.isFinite(existing.created)) keep.created = existing.created;
    if (Number.isFinite(existing.pushCount)) keep.pushCount = existing.pushCount;
    if (Number.isFinite(existing.planeCount)) keep.planeCount = existing.planeCount; // התראות על מטוסים בלבד, מול מה שהטלפון הציג
    if (Number.isFinite(existing.lastPushAt)) keep.lastPushAt = existing.lastPushAt;
    if (Number.isFinite(existing.lastOkPushAt)) keep.lastOkPushAt = existing.lastOkPushAt;
    if (Number.isFinite(existing.srcAt)) keep.srcAt = existing.srcAt; // SCAN-39: סנכרון באמצע תקלה לא גורם להודעה שנייה
    if (Number.isFinite(existing.chkAt)) keep.chkAt = existing.chkAt; // בדיקה שבועית: סנכרון לא מאפס אותה (2.46)
    if (existing.lastAlert && typeof existing.lastAlert === "object") keep.lastAlert = existing.lastAlert;
    if (existing.shown && typeof existing.shown === "object") keep.shown = existing.shown;
    if (existing.mute && typeof existing.mute === "object") keep.mute = existing.mute; // "לא להתריע על המטוס הזה" (160)
    if (!m && existing.meta && typeof existing.meta === "object") keep.meta = existing.meta;
  } else keep.created = now;
  // מיקום מונוטוני: סנכרון ישן שמגיע באיחור (למשל boot עם המיקום השמור)
  // לא דורס מיקום חדש יותר; שאר ההגדרות כן מתעדכנות (2.55.10).
  const staleLoc = existing && Number.isFinite(existing.locAt) && Number.isFinite(c.sub.locAt) && c.sub.locAt < existing.locAt;
  const rec = { ...c.sub, ...keep, ...(m ? { meta: m } : {}), ...(c.sub.locAt ? {} : { locAt: now }), ...(hash ? { tokenHash: hash } : {}), ...(unverified ? { pushError: 0, pushErrorAt: now, unv: existing?.unv ?? now, unvAt: existing?.unvAt ?? now, unvN: existing?.unvN || 0 } : {}), updated: now };
  if (staleLoc) { rec.lat = existing.lat; rec.lon = existing.lon; rec.locAt = existing.locAt; rec.locExact = existing.locExact;
    if (existing.acc != null) rec.acc = existing.acc; else delete rec.acc;
    if (existing.manual) rec.manual = true; else delete rec.manual; }
  await storage.put(key, rec); // רישום טרי (מאומת אם היה שבור) מנקה השבתה קודמת
  return { ok: true, id, quietNow: inQuiet(c.sub, now) }; // הלקוח מציג למה אין התראות, לא מנחש
}

// הרשמה/עדכון סריאליים (ממצא 8): בדיקת התקרות (לכתובת ול-MAX_SUBS)
// והכתיבה הן יחידה אחת, אז שני subscribe במקביל לא עוברים את התקרה.
export const upsert = (storage, body, now = Date.now(), who = null, verify = null, meta = null, closed = false) =>
  mutate(storage, () => upsertInner(storage, body, now, who, verify, meta, closed));
export const WELCOME = {
  he: { title: "🔔 ההתראות פעילות", body: "\u200Fנודיע לך לפני שמטוס שבחרת עובר מעליך.", hex: "", tag: "sub-ok", ...dirLang("he"), ...iconsFor("wide") },
  en: { title: "🔔 Alerts are on", body: "We'll tell you before a plane you picked passes over you.", hex: "", tag: "sub-ok", ...dirLang("en"), ...iconsFor("wide") }
};
// בדיקת פוש עצמית שבועית (2.46): מנוי שלא קיבל אף התראה שבוע מקבל פעם בשבוע "ההתראות עדיין פעילות",
// בערב (17-20 בשעון שלו). מנוי שהספק אומר שכבר לא קיים (404/410) נמחק, והאפליקציה נרשמת מחדש בפתיחה הבאה.
// כך התראות שהפסיקו לעבוד בשקט מתגלות, במקום שהמשתמש יחשוב שפשוט לא עברו מטוסים.
export const WEEK_MS = 7 * 86400000, CHECKS_PER_RUN = 5;
export const STILL_ON = {
  he: { title: "✅ ההתראות עדיין פעילות", body: "\u200Fהשבוע לא עבר מעליך מטוס מהסוגים שבחרת. הכל עובד, ונמשיך להודיע.", hex: "", tag: "still-on", ...dirLang("he"), ...iconsFor("wide") },
  en: { title: "✅ Alerts are still on", body: "No plane you picked passed over you this week. Everything works, and we'll keep telling you.", hex: "", tag: "still-on", ...dirLang("en"), ...iconsFor("wide") }
};
export async function weeklyCheck(storage, live, send, keys, now, spend = () => true) {
  let n = 0;
  for (const [k, s0] of live) {
    if (n >= CHECKS_PER_RUN) break;
    if (s0.quietNow) continue;
    // קודם על הרשומה שכבר בזיכרון (בלי קריאת אחסון לכל מנוי בכל דקה), ואז שוב על הטרייה
    const due = x => { const h = localTime(x, now).hour; return now - (x.lastOkPushAt || x.created || x.updated || now) >= WEEK_MS && now - (x.chkAt || 0) >= WEEK_MS && now - (x.created || 0) >= WEEK_MS && daysLeft(x, now) > EXPIRY_DAYS[0] && h >= 17 && h <= 20; };
    if (!due(s0)) continue;
    const s = await storage.get(k);
    if (!validSub(s) || !due(s)) continue;
    if (!spend()) break;
    n++;
    const status = await sendAndNote(storage, send, s, STILL_ON[s.lang] || STILL_ON.he, keys, 3600, now);
    if (status === HELD) break;
    // סקירת סוכנים 2026-12-22 סבב 3, ממצא 4: מחיקה דרך mutate (לא דורסת סנכרון שרץ באותו רגע), ו-401/403 משהה כמו בהתראה רגילה
    if (status === 404 || status === 410) { await mutate(storage, () => storage.delete(k)); continue; }
    // משהים בלבד: מחיקה מחליטה רק הסריקה הראשית, שיודעת אם כל השליחות נכשלו (תקלה אצלנו)
    if (status === 401 || status === 403) await noteAuthFail(storage, k, status, now, true);
    await mutate(storage, async () => { const cur = await storage.get(k); if (cur) await storage.put(k, { ...cur, chkAt: now }); });
  }
  return n;
}
// מנוי בלי עדכון נמחק אחרי 45 יום (הבטחת הפרטיות: מיקום ישן לא נשמר). מי שמקבל התראות ולא פותח את האפליקציה לא ידע מזה,
// ולכן שבוע לפני ויומיים לפני נשלחת תזכורת, בערב שלו. פתיחה אחת מעדכנת את המנוי ומאפסת הכול. התזכורת עצמה לא מאריכה כלום.
export const EXPIRY_DAYS = [7, 2];
const EXPIRY = {
  he: n => ({ title: n === 1 ? "⏳ ההתראות ייפסקו מחר" : `⏳ ההתראות ייפסקו בעוד ${n === 2 ? "יומיים" : n + " ימים"}`, body: "\u200Fלא פתחת את האפליקציה יותר מחודש, ואנחנו לא שומרים מיקום ישן. לחיצה כאן משאירה את ההתראות פעילות.", hex: "", tag: "expiry", ...dirLang("he"), ...iconsFor("wide") }),
  en: n => ({ title: n === 1 ? "⏳ Alerts stop tomorrow" : `⏳ Alerts stop in ${n} days`, body: "You haven't opened the app for over a month, and we don't keep an old location. Tap here to keep your alerts on.", hex: "", tag: "expiry", ...dirLang("en"), ...iconsFor("wide") })
};
const daysLeft = (s, now) => (s.updated + STALE - now) / 86400000;
const expiryStage = (s, now) => EXPIRY_DAYS.filter(d => daysLeft(s, now) <= d).length;
// בערב, מחוץ לשעות השקט. מי ששקט אצלו כל הערב (או שפספסנו ערב) מקבל אחרי יממה בין 7 ל-22, ובחמש השעות האחרונות בכל שעה שאינה שקטה
// עובד לילה: כל השעות 7 עד 22 שקטות אצלו, ולכן שעה סבירה בשבילו היא דווקא בלילה
const quietAllDay = s => { for (let h = 7; h <= 21; h++) if (!quietAt(s, h)) return false; return true; };
const expiryDue = (s, now) => {
  const st = expiryStage(s, now); if (st <= (s.expN || 0)) return false; // קודם הבדיקה הזולה: רץ כל דקה על כל המנויים
  const h = localTime(s, now).hour;
  return !inQuiet(s, now) && now - (s.expAt || 0) >= 6 * 3600000 && (h >= 17 && h <= 20 || daysLeft(s, now) <= EXPIRY_DAYS[st - 1] - 1 && (h >= 7 && h <= 21 || daysLeft(s, now) <= 0.2 || quietAllDay(s)));
};
// subs: כל המנויים שמחכים למשהו, גם סיכום ערב בלבד או בשעות שקט. מי שלא בחר כלום לא מקבל "ההתראות ייפסקו". כולם נמחקים אחרי 45 יום
export async function expiryNotice(storage, subs, send, keys, now, spend = () => true) {
  let n = 0;
  const due = s => validSub(s) && !(s.disabledUntil > now) && (hasWatch(s) || s.digest) && expiryDue(s, now);
  for (const [k, s0] of subs) {
    if (n >= CHECKS_PER_RUN) break;
    if (!due(s0)) continue;
    const s = await storage.get(k);
    if (!due(s)) continue;
    if (!spend()) break;
    n++;
    const status = await sendAndNote(storage, send, s, (EXPIRY[s.lang] || EXPIRY.he)(Math.max(1, Math.ceil(daysLeft(s, now)))), keys, 86400, now);
    if (status === HELD) break;
    if (status === 404 || status === 410) { await mutate(storage, () => storage.delete(k)); continue; }
    if (status === 401 || status === 403) await noteAuthFail(storage, k, status, now, true);
    // נכשל: ניסיון נוסף בעוד 6 שעות. המנוי התעדכן בינתיים: לא מסמנים
    await mutate(storage, async () => { const cur = await storage.get(k); if (cur && cur.updated === s.updated) await storage.put(k, { ...cur, expAt: now, ...(status >= 200 && status < 300 ? { expN: expiryStage(s, now) } : {}) }); });
  }
  return n;
}
// הטלפון מדווח פעם ביום כמה התראות על מטוסים הוא הציג, כדי שהמנהל יראה פער בין "נשלח" ל"הוצג". לא מאריך את המנוי.
export const noteShown = (storage, endpoint, token, n, now = Date.now()) => mutate(storage, async () => {
  if (!Number.isInteger(n) || n < 1) return { error: "bad count" };
  const key = "sub:" + await idOf(String(endpoint || "")), sub = await storage.get(key);
  if (!sub) return { error: "not subscribed" };
  if (!(await tokenOk(sub, token))) return { error: "bad token" };
  if (now - (sub.shown?.at || 0) < 3600000) return { error: "too soon" }; // הטלפון שומר את הספירה ומנסה שוב
  const c = Math.min(n, 500), sent = Number.isFinite(sub.planeCount) ? sub.planeCount : 0, p = sub.shown && Number.isFinite(sub.shown.n) ? sub.shown : { n: 0, base: Math.max(0, sent - c) };
  await storage.put(key, { ...sub, shown: { n: p.n + c, base: p.base, sent: Math.max(0, sent - p.base), at: now } });
  return { ok: true };
});
export const welcome = (storage, send = sendPush) => async sub => sendAndNote(storage, send, sub, WELCOME[sub.lang] || WELCOME.he, await vapid(storage), 600); // TTL ארוך: Doze/אופליין קצר לא מוחק את אישור ההפעלה

// רשומה שנשמרה עלולה להיות פגומה (גרסה ישנה/שחיתות): מבודדים אותה, לא קורסים עליה
// SCAN-39: המקור לא עונה כבר כמה דקות. מי שמחכה להתראות שומע את זה פעם אחת, גם כשהאפליקציה סגורה. שוב רק אחרי שש שעות, ולא בשעות שקט
export const SRC_TOLD_MS = 6 * 3600000, SRC_RETRY_MS = 600000;
const SRC_DOWN = {
  he: { title: "⚠️ מקור המטוסים לא עונה", body: "\u200Fאין כרגע התראות על מטוסים. נמשיך לבד כשהמקור יחזור.", hex: "", tag: "src-off", ...dirLang("he"), ...iconsFor("wide") },
  en: { title: "⚠️ The plane source is not responding", body: "No plane alerts right now. They resume on their own when it is back.", hex: "", tag: "src-off", ...dirLang("en"), ...iconsFor("wide") }
};
export async function sourceDownNotice(storage, send, keys, now = Date.now(), spend = () => true) {
  const due = s => validSub(s) && hasWatch(s) && !isUnverified(s) && !(s.disabledUntil > now) && !inQuiet(s, now) && now - (s.srcAt || 0) >= SRC_TOLD_MS;
  let n = 0;
  for (const [k, s0] of await storage.list({ prefix: "sub:" })) {
    if (!due(s0)) continue;
    const s = await storage.get(k);
    if (!due(s)) continue;
    if (!spend()) break;
    const status = await sendAndNote(storage, send, s, SRC_DOWN[s.lang] || SRC_DOWN.he, keys, 900, now); // TTL קצר: הודעה שמגיעה אחרי שהמקור חזר רק מבלבלת
    if (status === HELD) break;
    n++;
    if (status === 404 || status === 410) { await mutate(storage, () => storage.delete(k)); continue; }
    if (status === 401 || status === 403) await noteAuthFail(storage, k, status, now, true);
    await mutate(storage, async () => { const cur = await storage.get(k); if (cur) await storage.put(k, { ...cur, srcAt: status >= 200 && status < 300 ? now : now - SRC_TOLD_MS + SRC_RETRY_MS }); }); // לא נמסר: ניסיון נוסף בעוד 10 דקות
  }
  return n;
}
export const validSub = s => !!s && typeof s === "object" && typeof s.endpoint === "string"
  && s.keys && typeof s.keys.p256dh === "string" && typeof s.keys.auth === "string"
  && Number.isFinite(s.lat) && Number.isFinite(s.lon) && Math.abs(s.lat) <= 90 && Math.abs(s.lon) <= 180;
export const PRE_RESTORE_TTL = 7 * 86400000; // snapshot לפני שחזור לא נשמר לנצח (ממצא 5)
// כפתור "לא להתריע על המטוס הזה" בהתראה (160): משתיק מטוס אחד ל-24 שעות, עד 50 מטוסים
export const muteHex = (storage, endpoint, token, hex, now = Date.now(), off = false) => mutate(storage, () => muteHexInner(storage, endpoint, token, hex, now, off)); // לא מתערבב עם סנכרון, מחיקה או דיווח
async function muteHexInner(storage, endpoint, token, hex, now, off) {
  const h = String(hex || "").toLowerCase();
  if (!/^~?[0-9a-f]{6}$/.test(h)) return { error: "bad hex" };
  const key = "sub:" + await idOf(String(endpoint || "")), sub = await storage.get(key);
  if (!sub) return { error: "not subscribed" };
  if (!(await tokenOk(sub, token))) return { error: "bad token" };
  const mute = Object.fromEntries(Object.entries(sub.mute && typeof sub.mute === "object" ? sub.mute : {}).filter(([k, t]) => k !== h && t > now).slice(-49));
  if (!off) mute[h] = now + 864e5; // off: ביטול השתקה מהרשימה בהגדרות (סריקה 6, 92)
  await storage.put(key, { ...(await storage.get(key)), mute });
  if (off) return { ok: true };
  // שלבים שכבר בתור למטוס הזה נמחקים מיד (מצוקה וטיסה במעקב נשארים)
  for (const [k, v] of await storage.list({ prefix: "q:" + key.slice(4) + ":" }))
    if (k.split(":").slice(-2, -1)[0] === h && !(v && (v.cat === "sos" || v.cat === "flight"))) await storage.delete(k);
  return { ok: true };
}
// מחיקה (MKT-13): כל הרשומות של המכשיר, גם כאלה מכתובת התראות קודמת (הדפדפן מחליף אותה לפעמים), לפי הטוקן שלו.
// נשאר רק סימן: hash של הכתובת ושל הטוקן עם הזמן, 45 יום, כדי ששחזור מגיבוי ישן לא יחזיר את מי שמחק
async function removeInner(storage, endpoint, token, now, who, at) {
  const ep = String(endpoint || ""), key = "sub:" + await idOf(ep), sub = ep ? await storage.get(key) : null;
  if (sub && !(await tokenOk(sub, token))) return { error: "bad token" };
  const h = validToken(token) ? await tokenHash(token) : null;
  // אין רשומה ואין טוקן: מנקים רק אם הכתובת מופיעה בעותק שלפני השחזור. אחרת אין מה למחוק ולא כותבים כלום
  if (!sub && !h) { const pre = await storage.get("preRestore"); if (!ep || !Array.isArray(pre?.subs) || !pre.subs.some(x => x?.endpoint === ep)) return { ok: true }; }
  // אין רשומה לכתובת הזו (למשל אחרי תקלה, או שהדפדפן החליף אותה): מוגבל לכתובת ולכל השרת, לפני קריאת כל המנויים,
  // כדי שזר לא ישרוף קריאות ולא ימלא את האחסון בסימנים
  if (!sub && h && who) {
    const rk = "gonerl:" + who, l = await storage.get(rk), cur = !l || now - l.at > 3600000 ? { n: 0, at: now } : l;
    const day = new Date(now).toISOString().slice(0, 10), d = await storage.get("goneday"), all = d?.day === day ? d.n : 0;
    if (cur.n >= GONE_PER_HOUR || all >= GONE_PER_DAY) return { error: "too many" };
    await storage.put(rk, { n: cur.n + 1, at: cur.at }); await storage.put("goneday", { day, n: all + 1 });
  }
  const mine = new Map(sub ? [[key, sub]] : []);
  if (h) for (const [k, s] of await storage.list({ prefix: "sub:" })) if (s && s.tokenHash === h) mine.set(k, s);
  for (const [k, s] of mine) {
    // מחיקת נתונים מוחקת גם את עותק המנוי ב-preRestore (ממצא 5) ואת כל הנגזרות. מפתחות ה-VAPID נשארים ל-snapshot
    await deleteSubDerived(storage, k.slice(4), typeof s.endpoint === "string" ? s.endpoint : ep);
    await storage.put("gone:" + k.slice(4), now);
  }
  if (h) {
    await storage.put("gone:t" + h, now);
    if (Number.isFinite(at)) await storage.put("goneat:" + h, { at, now }); // חוסם 10 דקות, ונמחק בניקוי של כל שעה
    const pre = await storage.get("preRestore");
    if (pre && Array.isArray(pre.subs) && pre.subs.some(x => x?.tokenHash === h)) await storage.put("preRestore", { ...pre, subs: pre.subs.filter(x => x?.tokenHash !== h) });
  }
  if (!sub && ep) { await deleteSubDerived(storage, key.slice(4), ep); if (h) await storage.put("gone:" + key.slice(4), now); }
  return { ok: true };
}
const GONE_PER_HOUR = 20, GONE_PER_DAY = 500, GONE_AT_MS = 600000;
export const remove = (storage, endpoint, token, now = Date.now(), who = null, at = null) => mutate(storage, () => removeInner(storage, endpoint, token, now, who, at));

// ההתראות נעצרו במסך הניהול: סריקת המשך ושלבים שבתור נמחקים. בדיקות (testq:) נשארות
export async function dropQueued(storage) {
  if (await storage.get("scanMore")) await storage.delete("scanMore");
  for (const [k] of await storage.list({ prefix: "q:" })) await storage.delete(k);
}
// הניקוי של כל דקה בלי סריקה: רץ גם כשההתראות עצורות, אחרת מה שהבטחנו למחוק היה נשאר
export async function tidy(storage, now = Date.now()) {
  await housekeep(storage, await storage.list({ prefix: "sent:" }), now);
  for (const [k, s] of await storage.list({ prefix: "sub:" })) if (!s || typeof s !== "object" || !Number.isFinite(s.updated) || now - s.updated > STALE) await storage.delete(k);
}
// ניקוי: פעם בדקה רק מה שזול, והשאר פעם בשעה. ריצת המשך באותה דקה מדלגת עליו
async function housekeep(storage, sent, now) {
  const pre = await storage.get("preRestore"); // תפוגת snapshot שחזור (ממצא 5)
  if (pre && (!Number.isFinite(pre.at) || now - pre.at > PRE_RESTORE_TTL)) await storage.delete("preRestore");
  for (const [k, t] of sent) if (!Number.isFinite(t) || now - t > SENT_TTL) { await storage.delete(k); sent.delete(k); }
  // מפתחות מגבלת הקצב (hash של IP) נמחקים כל דקה, כדי שלא יישמרו יותר משעה כמו שכתוב בדף הפרטיות. הם מעטים וזולים לסריקה
  for (const [k, r] of await storage.list({ prefix: "subrl:" })) if (!r || typeof r !== "object" || now - (r.at || 0) > 3600000) await storage.delete(k);
  for (const [k, r] of await storage.list({ prefix: "gonerl:" })) if (!r || now - (r.at || 0) > 3600000) await storage.delete(k);
  for (const [k, r] of await storage.list({ prefix: "fb:" })) if (!r || typeof r !== "object" || now - (r.at || 0) > 3600000) await storage.delete(k);
  // שאר הניקוי פעם בשעה ולא כל דקה: כל סריקה קוראת את כל הרשומות ועולה במכסת הקריאות
  const hk = await storage.get("housekeepAt");
  if (!Number.isFinite(hk) || now - hk >= HOUSEKEEP_MS || hk > now) {
    await storage.put("housekeepAt", now);
    // שרידי מוני המכסה היומית שהוסרה (27.12.2026): מנקים עד שלא יישארו
    for (const [k] of await storage.list({ prefix: "cap:" })) await storage.delete(k);
    for (const [k, at] of await storage.list({ prefix: "test:" })) if (!Number.isFinite(at) || now - at > 3600000) await storage.delete(k);
    for (const [k, at] of await storage.list({ prefix: "atest:" })) if (!Number.isFinite(at) || now - at > 3600000) await storage.delete(k);
    for (const [k, v] of await storage.list({ prefix: "dg:" })) if (!v || typeof v !== "object" || now - Date.parse(v.day) > 3 * 86400000) await storage.delete(k);
    for (const [k, d] of await storage.list({ prefix: "dgs:" })) if (typeof d !== "string" || now - Date.parse(d) > 3 * 86400000) await storage.delete(k);
    for (const [k, v] of await storage.list({ prefix: "pos:" })) if (!v || typeof v !== "object" || now - (v.at || 0) > 600000) await storage.delete(k);
    for (const [k, v] of await storage.list({ prefix: "sosseen:" })) { const at = Number.isFinite(v) ? v : v && Number.isFinite(v.l) ? v.l : NaN; if (!Number.isFinite(at) || now - at > 3600000) await storage.delete(k); }
    for (const [k, at] of await storage.list({ prefix: "sos1:" })) if (!Number.isFinite(at) || now - at > SOS_ONCE_MS) await storage.delete(k);
    for (const [k, at] of await storage.list({ prefix: "adminok:" })) if (!Number.isFinite(at) || now - at > 30 * 86400000) await storage.delete(k);
    for (const [k, at] of await storage.list({ prefix: "gone:" })) if (!Number.isFinite(at) || now - at > STALE) await storage.delete(k);
    for (const [k, v] of await storage.list({ prefix: "goneat:" })) if (!v || now - v.now > GONE_AT_MS) await storage.delete(k);
    for (const [k, v] of await storage.list({ prefix: "rt:" })) if (!v || typeof v !== "object" || now - (v.at || 0) > ROUTE_TTL) await storage.delete(k);
    // מצב "אוספים מהשדה": נמחק כשאין מנוי או שהטיסה כבר לא נבחרה (אחרי 30 שעות היא פגה)
    for (const [k, v] of await storage.list({ prefix: "bz:" })) if (!v || typeof v !== "object" || !(await storage.get("sub:" + k.slice(3)))) await storage.delete(k); // עומס לפי שעה: רק למנוי קיים
    for (const [k, v] of await storage.list({ prefix: "bza:" })) if (!v || typeof v !== "object" || !(await storage.get("sub:" + k.slice(4)))) await storage.delete(k);
    for (const [k, v] of await storage.list({ prefix: "pk:" })) { const s = await storage.get("sub:" + k.slice(3)); if (!v || typeof v !== "object" || !s || !s.pickup || s.pickup.f !== v.f || s.pickup.at !== v.at || !cleanPickup(s.pickup, now)) await storage.delete(k); }
    for (const [k, v] of await storage.list({ prefix: "pkd:" })) { const s = await storage.get("sub:" + k.slice(4)); if (!v || typeof v !== "object" || !s || !s.takeoff || s.takeoff.f !== v.f || s.takeoff.at !== v.at || !cleanPickup(s.takeoff, now)) await storage.delete(k); }
    for (const [k, v] of await storage.list({ prefix: "fbm:" })) if (!v || typeof v !== "object" || now - (v.at || 0) > 180 * 86400000) await storage.delete(k); // תגובות: 180 יום
    { const d = new Date(now).toISOString().slice(0, 10); if ((await storage.get("grpPruned")) !== d) { await storage.put("grpPruned", d); await groupPrune(storage, now); } } // פעם ביום, לא כל שעה (סריקה 6, ממצא 16)
    await trimSubs(storage, now); // כל שעה: הזמנים שבדף הפרטיות
    for (const [k, v] of await storage.list({ prefix: "fbfix:" })) if (!v || typeof v !== "object" || now - (v.at || 0) > 180 * 86400000) await storage.delete(k);
  }
}

// ריצה אחת (כל דקה): מושכים מטוסים לכל מיקום, ושולחים למנויים את מה שמתקרב
// תקציב קריאות חוץ לקריאה אחת לשרת (משיכות, מסלולים, תמונות, שליחות פוש). בחשבון החינמי של Cloudflare
// מותרות 50 קריאות כאלה, והשאר נכשלות בשקט. כשמגיעים לתקציב עוצרים, שומרים מאיזו קבוצה להמשיך,
// והשרת ממשיך מיד בקריאה חדשה עם תקציב חדש (cont). אפשר להגדיל ב-CALL_BUDGET בחשבון בתשלום.
export const CALL_BUDGET = 45;
export const CONT_MAX = 30; // SCAN-34: המשכים באותה דקה כשנשארו התראות לשלוח (45 בכל אחד). בלי התראות שמחכות: 3
// להמשיך? כשמחכות התראות, רק אם ההמשך האחרון הצליח לשלוח משהו: ספק שמסרב לכולם לא מקבל עוד 30 סבבים
export const goOn = (r, n) => !!r?.more && (r.unsent ? r.pushed > 0 && n < CONT_MAX : n < 3);
const failMem = new WeakMap(); // מי שהשליחה אליו נכשלה בדקה הזו: ההמשכים מדלגים עליו, והוא ינוסה בדקה הבאה
export const callBudgetFor = override => envInt(override, 1, 500) ?? CALL_BUDGET;
const PUSH_RESERVE = 2; // משיכת קבוצה רק כשנשאר מקום גם לשליחה
// "מתי הכי עמוס מעליך": כמה מטוסים בממוצע עד 15 ק"מ מהמנוי בכל שעה מקומית. נאסף בזיכרון ונשמר פעם בשעה,
// עם דעיכה יומית (x0.93), כך שהתמונה משקפת בערך את השבועיים האחרונים. מיקום שזז יותר מ-10 ק"מ מתחיל מחדש.
export const BUSY_KM = 15;
const busyAcc = new Map();
const scanAtMem = new WeakMap(), SCANAT_WRITE_MS = 300000;
// צובר השעה נשמר לאחסון רק אחרי 60 דגימות (סריקה 6, ממצא 4): השעה נשמרת ב-bz בסופה,
// והפעלה מחדש באמצע שעה מאבדת לכל היותר את השעה הזו. bza נמחק רק אם נשמר.
const BUSY_SAVE_EVERY = 60;
export function busyCount(list, lat, lon) {
  let c = 0;
  for (const a of Array.isArray(list) ? list : []) if (a && Number.isFinite(a.lat) && Number.isFinite(a.lon) && a.alt_baro !== "ground" && (a.seen_pos ?? 0) <= 60 && kmBetween({ lat, lon }, a) <= BUSY_KM) c++;
  return c;
}
async function noteBusyInner(storage, id, s, list, now = Date.now()) {
  const { hour, day } = localTime(s, now), c = busyCount(list, s.lat, s.lon);
  let acc = busyAcc.get(id);
  // אחרי הפעלה מחדש של השרת הזיכרון ריק: ממשיכים מהשעה שנשמרה, ולא מאבדים עד שעה של דגימות
  if (!acc) { const saved = await storage.get("bza:" + id); if (saved && typeof saved === "object" && Number.isFinite(saved.n)) acc = { ...saved, fromStore: true }; }
  // מנוי שעבר יותר מ-10 ק"מ: הדגימות של המקום הקודם לא שייכות למקום החדש
  if (acc && Number.isFinite(acc.lat) && kmBetween(s, acc) >= 10) { acc = null; await storage.delete("bza:" + id); }
  if (acc && (acc.day !== day || acc.h !== hour)) { await flushBusy(storage, id, s, acc); if (acc.saved || acc.fromStore) await storage.delete("bza:" + id); acc = null; }
  if (!acc) acc = { day, h: hour, sum: 0, n: 0, lat: Math.round(s.lat * 100) / 100, lon: Math.round(s.lon * 100) / 100 };
  busyAcc.set(id, acc);
  acc.sum += c; acc.n++;
  if (acc.n % BUSY_SAVE_EVERY === 0) { acc.saved = true; await storage.put("bza:" + id, { day: acc.day, h: acc.h, sum: acc.sum, n: acc.n, lat: acc.lat, lon: acc.lon }); }
}
export const noteBusy = (storage, id, s, list, now = Date.now()) =>
  mutate(storage, () => noteBusyInner(storage, id, s, list, now)); // לא מחיה bza של מנוי שנמחק (ממצא 8)
// הבטחת הפרטיות: טיסת איסוף או המראה נשמרת עד 30 שעות, והשתקת מטוס יום. בלי סנכרון מהטלפון הן היו נשארות במנוי
export const trimSubs = (storage, now = Date.now()) => mutate(storage, async () => {
  for (const [k, s] of await storage.list({ prefix: "sub:" })) {
    if (!validSub(s)) continue;
    const { pickup, takeoff, mute, dx, ...rest } = s, dxOk = dx && now - Date.parse(dx.day) <= 3 * 86400000, live = mute && typeof mute === "object" ? Object.fromEntries(Object.entries(mute).filter(([, t]) => t > now)) : {};
    const next = { ...rest, ...(pickup && cleanPickup(pickup, now) ? { pickup } : {}), ...(takeoff && cleanPickup(takeoff, now) ? { takeoff } : {}), ...(Object.keys(live).length ? { mute: live } : {}), ...(dxOk ? { dx } : {}) };
    if (!!pickup !== !!next.pickup || !!takeoff !== !!next.takeoff || Object.keys(mute || {}).length !== Object.keys(live).length || !!dx !== !!dxOk) await storage.put(k, next);
  }
  // נקודות מדויקות מלפני העיגול
  for (const p of ["bz:", "bza:"]) for (const [k, v] of await storage.list({ prefix: p })) if (v && [v.lat, v.lon].some(x => Number.isFinite(x) && Math.abs(x * 100 - Math.round(x * 100)) > 1e-6)) await storage.put(k, { ...v, lat: Math.round(v.lat * 100) / 100, lon: Math.round(v.lon * 100) / 100 });
});
export async function flushBusy(storage, id, s, acc) {
  const cur = await storage.get("bz:" + id);
  const same = cur && Array.isArray(cur.s) && cur.s.length === 24 && Array.isArray(cur.n) && kmBetween(s, cur) < 10;
  const b = same ? { ...cur } : { lat: s.lat, lon: s.lon, day: acc.day, s: Array(24).fill(0), n: Array(24).fill(0) };
  const days = Math.round((Date.parse(acc.day) - Date.parse(b.day)) / 86400000);
  if (days > 0) { const f = 0.93 ** Math.min(days, 60); b.s = b.s.map(x => x * f); b.n = b.n.map(x => x * f); b.day = acc.day; }
  b.s = b.s.map((x, i) => Math.round((x + (i === acc.h ? acc.sum : 0)) * 10) / 10);
  b.n = b.n.map((x, i) => Math.round((x + (i === acc.h ? acc.n : 0)) * 10) / 10);
  const near = v => Math.round(v * 100) / 100; // מעוגל לכ-1 ק"מ: צריך רק לדעת אם עברו מקום, והנקודה המדויקת נשמרת במנוי בלבד
  await storage.put("bz:" + id, { lat: near(s.lat), lon: near(s.lon), day: b.day, s: b.s, n: b.n });
}
// נתוני העומס של המנוי, רק עם הטוקן שלו (אחרת אפשר היה לגלות איפה גרים מנויים)
export async function busyOf(storage, endpoint, token) {
  const id = await idOf(String(endpoint || "")), s = await storage.get("sub:" + id);
  if (!s) return { error: "not subscribed" };
  if (!s.tokenHash || !(await tokenOk(s, token))) return { error: "bad token" }; // בלי טוקן שמור אין דרך לדעת שזה המכשיר עצמו
  const b = await storage.get("bz:" + id), acc = busyAcc.get(id) || await storage.get("bza:" + id);
  const out = b && Array.isArray(b.s) ? { s: [...b.s], n: [...b.n] } : { s: Array(24).fill(0), n: Array(24).fill(0) };
  if (acc) { out.s[acc.h] += acc.sum; out.n[acc.h] += acc.n; } // השעה הנוכחית, עוד לא נשמרה
  return { ok: true, ...out };
}
// שלב מתוזמן עדיין רצוי? רשומה ישנה בלי השדות האלה עוברת כמו קודם
export function queuedStillWanted(cur, v, hex, now = Date.now()) {
  if (!(Number(cur.lead) > 1)) return false;
  // "לא להתריע על המטוס הזה" עוצר גם שלבים שכבר תוזמנו (סריקה 6, ממצא 7). רק מצוקה עוברת, כמו ב-pick:
  // טיסה במעקב שהמשתמש השתיק לא שולחת את "בעוד דקה" ו"מעליך" שכבר בתור (סקירת סוכנים 2026-12-22, ממצא 2)
  const mh = String(hex || "").toLowerCase();
  if (cur.mute && cur.mute[mh] > now && v.cat !== "sos" && !v.sos) return false;
  if (v.locId && v.locId !== "me") { // שלב למקום שמור: רק אם המקום עדיין מופעל, פעיל בשעה זו ולא זז
    const pl = (Array.isArray(cur.places) ? cur.places : []).find(x => x && x.id === v.locId);
    if (!pl || locDistKm(pl, v) > 2 || !placeActive(pl, localTime(cur, now).hour)) return false;
  } else if (Number.isFinite(v.lat) && Number.isFinite(v.lon) && kmBetween(v, cur) > 2) return false;
  if (!v.cat) return true;
  if (v.cat === "flight") return !!(matchFlight(v.call, cur.flights) || (Array.isArray(cur.hexes) && cur.hexes.includes(String(hex || "").toLowerCase())));
  return Array.isArray(cur.alerts) && cur.alerts.includes(v.cat);
}
// המטוס עדיין בדרך לכאן, ורק קצב הירידה (לא גישה למסלול) אומר שינחת קודם
const landMem = new WeakMap(); // storage -> Map(מפתח q -> מתי סריקה אחת אמרה "ינחת"). ישן מ-3 דקות: טיסה אחרת
function descentOnly(a, me, now, km) {
  const flat = { ...a, baro_rate: null, geom_rate: null };
  if (globalThis.landSec(a) === Infinity || globalThis.landSec(flat) < Infinity) return false;
  const p = plane(flat, me, now);
  return !!p && p.cpaT > 0 && p.cpaKm <= km;
}
// מעדכנים שלבים מתוזמנים לפי המיקום החדש של המטוס: פנה, האט או כבר לא יעבור מעליך
async function refreshQueued(storage, id, s, list, qAll, now, loc = { id: "me", lat: s.lat, lon: s.lon }) {
  // מפתח חדש q:id:loc:hex:stage; ותיק q:id:hex:stage שייך למיקום החי
  const mine = [...qAll].filter(([k]) => { const p = k.split(":"); return p[0] === "q" && p[1] === id && (p.length >= 5 ? p[2] === loc.id : loc.id === "me"); });
  if (!mine.length) return;
  let landing = landMem.get(storage); if (!landing) landMem.set(storage, landing = new Map());
  if (landing.size > 500) landing.clear();
  for (const a of list) {
    const ks = mine.filter(([k]) => { const p = k.split(":"); return (p.length >= 5 ? p[3] : p[2]) === String(a?.hex || ""); });
    if (!ks.length) continue;
    let p; try { p = plane(a, [loc.lat, loc.lon], now); } catch { continue; }
    if (!p || !p.motionKnown) continue;
    // קצב פנייה: מטוס בפנייה חדה משנה כיוון בין סריקות, אז "מעליך עכשיו" שלו נשלח רק על חיזוי טרי (ממצא 45)
    const tr = Math.abs(Number(a.track_rate) || 0);
    for (const [k, v] of ks) {
      if (!v || typeof v !== "object") continue;
      const over = k.endsWith(":over"), near = Number(v.near) > 0 ? v.near : s.near;
      const gone = over ? p.cpaKm > OVER_KM || p.cpaT <= 0 && p.km > OVER_KM : p.cpaT <= 0 || p.cpaKm > near;
      // קצב ירידה של רגע אחד אומר "ינחת קודם": מבטלים רק אם גם הסריקה הבאה אומרת כך. בגישה סופית למסלול מבטלים מיד
      if (gone && !(now - landing.get(k) < 180000) && descentOnly(a, [loc.lat, loc.lon], now, over ? OVER_KM : near)) { landing.set(k, now); continue; }
      landing.delete(k);
      if (gone) { await storage.delete(k); qAll.delete(k); continue; }
      const at = now + Math.max(0, over ? p.cpaT : p.cpaT - 60) * 1000;
      const turnChanged = over && (tr > TURN_RATE) !== !!v.turn;
      if ((Math.abs(at - v.at) > 5000 || turnChanged || over && v.turn) && !v.tries) { const nv = { ...v, at, rAt: now, turn: tr > TURN_RATE }; await storage.put(k, nv); qAll.set(k, nv); }
      // החיזוי השתפר והמטוס יעבור ממש מעליך: מוסיפים את שלב "מעליך עכשיו" שלא תוזמן בהתחלה (ממצא 46)
      if (!over && v.ot && p.cpaKm <= OVER_KM && p.cpaT > 0) {
        const ok2 = k.replace(/:t60$/, ":over");
        if (ok2 !== k && !qAll.has(ok2)) {
          const nv = { ...v, at: now + p.cpaT * 1000, rAt: now, turn: tr > TURN_RATE, p: { ...v.p, st: "over", title: v.ot } };
          delete nv.ot; delete nv.tries;
          await storage.put(ok2, nv); qAll.set(ok2, nv);
        }
      }
    }
  }
}
export const TURN_RATE = 0.3, TURN_FRESH_MS = 20000, SEEN_MS = 90000;
// קצב פנייה כשהמקור לא שולח אותו: משני דיווחים של כיוון, כמו באפליקציה (בזיכרון, נמחק כשהשרת מתאפס)
const lastTrack = new Map();
export function turnRates(list, now = Date.now()) {
  if (!Array.isArray(list)) return list;
  for (const [h, v] of lastTrack) if (now - v.at > 300000) lastTrack.delete(h);
  return list.map(a => {
    if (!a || typeof a !== "object" || typeof a.track !== "number" || !a.hex) return a;
    const prev = lastTrack.get(a.hex), dt = prev ? (now - prev.at) / 1000 : 0;
    // אותו מטוס בכמה קבוצות באותה ריצה: אותו קצב, בלי לדרוס את ההערכה
    if (prev && dt < 3) return typeof a.track_rate !== "number" && prev.rate != null ? { ...a, track_rate: prev.rate } : a;
    let est = null, out = a;
    if (prev && dt >= 3 && dt <= 90) {
      est = dlon(a.track, prev.track) / dt;
      if (Math.abs(est) > 3) est = null;
      if (typeof a.track_rate !== "number" && est != null && prev.est != null && Math.sign(est) === Math.sign(prev.est)) out = { ...a, track_rate: Math.max(-.5, Math.min(.5, (prev.est + est) / 2)) };
    }
    if (lastTrack.size < 5000 || prev) lastTrack.set(a.hex, { track: a.track, at: now, est, rate: out !== a ? out.track_rate : null });
    return out;
  });
}
const mainSrc = () => ["adsb.fi", "FlyItalyADSB", "adsb.lol"].find(n => !srcOff(n)) || "adsb.fi"; // המקור שסורק כל קבוצה כל דקה
const sentMem = new WeakMap(), SENT_REREAD_MS = 300000;
// ריצת סריקה אחת, לפי השלבים (MKT-21). R = המצב המשותף של הריצה, L = קצב adsb.lol.
// הסדר: מנויים, הודעות שלא תלויות במטוסים, קבוצות, קצב, משיכה, התאמה, שליחה, סיכום.
// מה כל שלב מוסיף ל-R: liveSubs = live, skip, pausedUntil. sideJobs = quotaWarn, digestN, pickupN.
// planGroups = groups, queue, scanAt, scanAtM. run = המונים, diag, pending. settleRun = authFault, authDeadN, left.
// מונים וזמנים שמשתנים תוך כדי הריצה קוראים רק דרך R. או L., לא דרך עותק מקומי.
// שלב 1: מי נסרק עכשיו, ולמה האחרים לא
async function liveSubs(R) {
  const { storage, now, subs } = R;
  const live = [];
  // למה מנוי לא נסרק: בלי זה /health ירוק גם כשאף מנוי לא פעיל ואין התראות
  const skip = { disabled: 0, quiet: 0, noWatch: 0, invalid: 0 };
  // מתי ההשהיה האחרונה מתרוממת (null = אף מנוי לא מושהה): health חושף את זה
  // לצד זמן הדחייה האחרונה, כדי שאפשר יהיה להוכיח שהדחיות נפסקו אחרי תיקון
  const pausedUntil = subs.reduce((mx, [, x]) => x && Number.isFinite(x.disabledUntil) && x.disabledUntil > now ? Math.max(mx || 0, x.disabledUntil) : mx, null);
  for (const [k, s0] of subs) {
    const s = dropOnce(s0, now); // תזכורת שעבר זמנה כבר לא מעקב
    if (!validSub(s)) { // פגום מבודד, אבל גם הוא לא נשמר לנצח: אחרי 45 יום בלי עדכון נמחק כמו מנוי תקין
      if (!s || typeof s !== "object" || !Number.isFinite(s.updated) || now - s.updated > STALE) { await storage.delete(k); continue; }
      R.errors0++; skip.invalid++; continue;
    }
    if (now - (s.updated || 0) > STALE) { await storage.delete(k); continue; }
    if (s.disabledUntil && now < s.disabledUntil) { skip.disabled++; continue; } // שגיאת פוש קבועה: בהשהיה
    // שעות שקט: רק מצוקה וטיסה שעוקבים אחריה עוברות (ממצא 53)
    const q = inQuiet(s, now);
    if (q && !(s.alerts || []).includes("sos") && !(s.flights || []).length && !(s.hexes || []).length) { skip.quiet++; continue; }
    if (hasWatch(s)) live.push([k, q || isUnverified(s) ? { ...s, ...(q ? { quietNow: true } : {}), ...(isUnverified(s) ? { places: [] } : {}) } : s]); else skip.noWatch++; // זמני: רק המיקום הראשי
  }
  Object.assign(R, { live, skip, pausedUntil });
}
// שלב 2: סיכום ערב, בדיקה שבועית, תזכורת ואיסוף מהשדה. לא תלוי במטוסים שמעל המנוי
async function sideJobs(R) {
  const { storage, now, send, subs, live, spend, opts } = R;
  const quotaWarn = subs.length >= maxSubs * 0.8;
  if (quotaWarn) console.log(JSON.stringify({ event: "push-quota", subs: subs.length, limit: maxSubs }));
  // סיכום ערב יוצא גם בלי מטוסים לסרוק עכשיו; רק בריצה הראשונה של הדקה
  const digestN = opts.cont || !subs.some(([, s]) => s && s.digest) ? 0 : await digests(storage, subs, send, await vapid(storage), now, () => spend());
  if (!opts.cont && subs.some(([, s]) => isUnverified(s))) await recheckTemp(storage, subs, send, await vapid(storage), now, () => spend()).catch(() => 0);
  const checkN = opts.cont ? 0 : await weeklyCheck(storage, live, send, await vapid(storage), now, () => spend()).catch(() => 0)
    + await expiryNotice(storage, subs, send, await vapid(storage), now, () => spend()).catch(() => 0);
  // אוספים מהשדה: גם בלי מטוסים לסרוק; לוח הנחיתות (data.gov.il) לא נוגע במכסת adsb.lol
  const pk = opts.cont || !subs.some(([, s]) => s && (s.pickup || s.takeoff)) ? { sent: 0, fetched: false } : await pickups(storage, subs, send, await vapid(storage), now, opts.fetchBoard, () => spend());
  const pickupN = pk.sent;
  Object.assign(R, { quotaWarn, digestN, pickupN });
}
const gKey = g => { let h = 5381; for (const c of g) h = ((h << 5) + h + c.codePointAt(0)) >>> 0; return "g" + h.toString(16); };
const weightOf = members => {
  const subsN = new Set(members.map(([k]) => k)).size;
  const urgent = members.some(([, s]) => (s.flights?.length || s.hexes?.length)
    || (Array.isArray(s.alerts) && (s.alerts.includes("sos") || s.alerts.includes("flight"))));
  return (urgent ? 2 : 1) * Math.min(2, Math.sqrt(subsN));
};
// שלב 3: קבוצות מיקום, והסדר שבו הן נסרקות
async function planGroups(R) {
  const { storage, now, live } = R;
  const groups = new Map();
  // כל מיקום מופעל הוא יעד נפרד; מנוי אחד יכול להיות בכמה קבוצות (חי + מקומות)
  for (const [k, s] of live) for (const loc of locsOf(s, now)) { const g = groupOf(loc.lat, loc.lon); if (!groups.has(g)) groups.set(g, []); groups.get(g).push([k, s, loc]); } // תאים גסים: פחות משיכות מקור
  // קבוצות מיקום מעובדות במקביליות מוגבלת, כדי שמנויים במיקומים רבים לא יציפו את מקורות הנתונים בבת אחת
  // רוטציה הוגנת עם עדיפות: מי שמחכה הכי הרבה (משוקלל בדחיפות ובמספר המנויים) נסרק קודם,
  // כך שקבוצה דחופה נסרקת תכוף יותר אבל אף קבוצה לא מורעבת. scanAt שומר hash של
  // התא בלבד (בלי מיקום), ונמחק אחרי 6 שעות.
  // scanAt בזיכרון, ונכתב לאחסון רק פעם ב-5 דקות (סריקה 6, ממצא 4: מכסת הכתיבות היומית)
  const scanAtM = scanAtMem.get(storage), scanAt0 = scanAtM ? scanAtM.v : await storage.get("scanAt");
  const scanAt = {};
  if (scanAt0 && typeof scanAt0 === "object") for (const k in scanAt0)
    if (Number.isFinite(scanAt0[k]) && now - scanAt0[k] < 6 * 3600000) scanAt[k] = scanAt0[k];
  const queue = [...groups].sort((a, b) => {
    const score = ([g, members]) => Math.min(180, scanAt[gKey(g)] ? (now - scanAt[gKey(g)]) / 60000 : 30) * weightOf(members);
    return score(b) - score(a) || (a[0] < b[0] ? -1 : 1);
  });
  Object.assign(R, { groups, queue, scanAt, scanAtM });
}
// שלב 4: כמה מותר לקרוא היום, ולמי
// סריקת fi: כל קבוצה כל דקה (קצב בלבד, בלי מכסה יומית). groupCap מפורש
// (טסטים) עדיין מגביל קבוצות לדקה; ריצת המשך ממשיכה את מה שנשאר מהדקה.
// adsb.lol: סלוט אחד בכל slotIntervalMin דקות לפי התקציב היומי שנותר
// (450 בלי מפתח = ~3.2 דקות, 900 עם = ~1.6), לקבוצה אחת ברוטציה הוגנת
// (העשרה) או לחילוץ קבוצה ש-fi נכשל לה — מי שמגיע קודם באותה דקה.
// בלי סלוט פנוי אין קריאת lol, גם לא בחילוץ: כך יום שלם של כשל fi עדיין
// מקבל נתוני lol כל ~3.2 דקות במקום לשרוף 450 עד הבוקר ולהישאר בלי כלום.
async function lolPacing(R) {
  const { storage, now, opts, groups, queue } = R;
  const daily = Number.isFinite(opts.daily) ? opts.daily : SOURCE_DAILY;
  const left0 = opts.cont ? Math.min(groups.size, Number((await storage.get("scanLeft")) ?? 0) || 0) : groups.size;
  const cap = Number.isFinite(opts.groupCap) ? opts.groupCap : left0;
  const m0 = await metrics(storage), day0 = new Date(now).toISOString().slice(0, 10);
  const lolUsed0 = m0 && m0.day === day0 ? (m0.upstream ?? m0.vercel ?? 0) : 0;
  // שני קצבי lol (ממצא 6): חילוץ מתוקצב מהתקציב המלא, העשרה רק ממה שמעל
  // רזרבת החילוץ (15% מהיומי, דועכת עם הזמן שנותר). כש-fi כבר נכשל בריצה
  // הקודמת, ה-lol הוא נתון חילוץ ולא העשרה, אז אין רזרבה נגדו.
  const fiTrouble = !!(m0 && m0.day === day0 && (m0.fiMiss > 0 || m0.failStreak > 0));
  const pacing = pacingFor({ used: lolUsed0, daily, now, groups: groups.size, callsPerGroup: 1 });
  const reserve = fiTrouble ? 0 : Math.ceil(daily * LOL_RESERVE_FRAC * pacing.minsLeft / 1440);
  const enrichPacing = pacingFor({ used: lolUsed0, daily, now, groups: groups.size, callsPerGroup: 1, reserve });
  const lolSlotMin = pacing.groupsPerMin > 0 ? 1 / pacing.groupsPerMin : Infinity; // קצב חילוץ
  const enrichSlotMin = enrichPacing.groupsPerMin > 0 ? 1 / enrichPacing.groupsPerMin : Infinity;
  const lolPace0 = await storage.get("lolPace");
  const enrichDueAt = lolPace0 && Number.isFinite(lolPace0.nextAt) ? lolPace0.nextAt : 0;
  const rescueDueAt = lolPace0 && Number.isFinite(lolPace0.nextRescueAt) ? lolPace0.nextRescueAt : enrichDueAt;
  const lolOn = !srcOff("adsb.lol"), enrichSlot = lolOn && !enrichPacing.stopped && now >= enrichDueAt;
  const rescueSlot = lolOn && !pacing.stopped && now >= rescueDueAt;
  const lolAt0 = await storage.get("lolAt");
  const lolAt = {};
  if (lolAt0 && typeof lolAt0 === "object") for (const k in lolAt0)
    if (Number.isFinite(lolAt0[k]) && now - lolAt0[k] < 6 * 3600000) lolAt[k] = lolAt0[k];
  // מועמדת ההעשרה: מבין הקבוצות שייסרקו בדקה הזו, זו שמחכה ל-lol הכי הרבה
  // (משוקלל דחיפות/מנויים כמו תור הסריקה), כדי שאף קבוצה לא תורעב מהעשרה.
  // כש-fi בצרות, ה-lol הולך לקבוצה הדחופה/הממתינה ביותר בתור הסריקה.
  const enrichKey = !enrichSlot ? null : fiTrouble && queue.length ? gKey(queue[0][0])
    : queue.slice(0, Math.max(0, Math.min(cap, left0)))
      .map(([g, members]) => [gKey(g), Math.min(360, lolAt[gKey(g)] ? (now - lolAt[gKey(g)]) / 60000 : 60) * weightOf(members)])
      .sort((a, b) => b[1] - a[1])[0]?.[0];
  // מכאן קוראים את הסלוטים והזמנים רק דרך L
  const L = { daily, left0, cap, lolUsed0, pacing, enrichPacing, reserve, lolSlotMin, enrichSlotMin, enrichDueAt, rescueDueAt, enrichSlot, rescueSlot, enrichKey, lolEnrich: 0, lolRescue: 0, lolClaimed: false }; // lol אחד לדקה, העשרה או חילוץ
  // צריכת סלוט lol: כל קריאת lol דוחה את החילוץ הבא בקצב המלא ואת ההעשרה
  // הבאה בקצב ההעשרה, כך שאין שתי קריאות lol באותה דקה מהעשרה+חילוץ.
  // העדכון סריאלי (mutate) כדי ששחרור סלוט ממטמון לא ידרוס צריכה מקבילה.
  const persistLolPace = () => storage.put("lolPace", { nextAt: L.enrichDueAt, nextRescueAt: L.rescueDueAt,
    slotIntervalMin: Number.isFinite(enrichSlotMin) ? Math.round(enrichSlotMin * 10) / 10 : null, at: now });
  L.consume = (gk, kind) => mutate(storage, async () => {
    lolAt[gk] = now;
    const anchor = (due, ms) => due && now - due < ms ? due : now; // דקת cron מאוחרת לא צוברת דחייה
    if (kind === "enrich") {
      L.enrichSlot = false;
      L.enrichDueAt = Math.round(anchor(L.enrichDueAt, enrichSlotMin * 60000) + enrichSlotMin * 60000);
      L.rescueDueAt = Math.max(L.rescueDueAt, Math.round(now + lolSlotMin * 60000));
    } else {
      L.rescueSlot = false;
      L.rescueDueAt = Math.round(anchor(L.rescueDueAt, lolSlotMin * 60000) + lolSlotMin * 60000);
      L.enrichDueAt = Math.max(L.enrichDueAt, Math.round(now + enrichSlotMin * 60000));
      L.enrichSlot = false; // חילוץ לקח את ה-lol של הדקה הזו
    }
    await persistLolPace();
    await storage.put("lolAt", lolAt);
  });
  // פגיעת מטמון לא שרפה קריאת lol: הסלוט משתחרר לדקה הבאה במקום להיעלם,
  // והקבוצה לא מסומנת כמועשרת (היא נשארת ראשונה בתור ההעשרה).
  L.release = (gk, kind) => mutate(storage, async () => {
    if (lolAt[gk] === now) delete lolAt[gk];
    L.enrichDueAt = Math.min(L.enrichDueAt, now); // לא נשרף כלום: שני הסלוטים חופשיים לדקה הבאה
    L.rescueDueAt = Math.min(L.rescueDueAt, now);
    await persistLolPace();
    await storage.put("lolAt", lolAt);
  });
  return L;
}
function noteVia(R, raw) {
  // נתונים בלי adsb.fi (רק adsb.lol) הם חילוץ, גם כשה-Worker מסמן אותם direct: אחרת fiDownStreak לא עולה
  // כש-fi נופל ישירות וגם דרך Vercel (סקירת סוכנים 2026-12-22, ממצא 4)
  const via = Array.isArray(raw?.sources) && raw.sources.length && !raw.sources.includes(mainSrc()) ? "rescue"
    : raw?.via === "fallback" || raw?.via === "rescue" ? raw.via : "direct";
  R.viaCount[via]++; R.lastVia = via;
}
// ספירה כנה לפי מקור מתוצאת fetchPlanes: lolCalls/fiCalls מפורשים מה-Worker,
// אחרת לפי המקורות שביקשנו (פגיעת מטמון מדווחת 0 ולא נספרת שוב).
function countCalls(R, obj, sources) {
  R.upstream += Number.isFinite(obj?.lolCalls) && obj.lolCalls >= 0 ? obj.lolCalls
    : sources.includes("adsb.lol") && !obj?.cached ? 1 : 0;
  R.fiUpstream += Number.isFinite(obj?.fiCalls) && obj.fiCalls >= 0 ? obj.fiCalls
    : sources.includes("adsb.fi") && !obj?.cached ? 1 : 0;
}
// שלב 5: נתוני המטוסים של קבוצה אחת. null = אף מקור לא ענה
async function fetchGroup(R, L, budgetBack, { la, lo, gk, sources, enrich, subReq }) {
  const { fetchPlanes, budget } = R;
  let list = null, refunded = false;
  try {
    const raw = await fetchPlanes(la, lo, { sources, enrich });
    countCalls(R, raw, sources);
    budgetBack(subReq, raw); refunded = true;
    if (enrich && raw?.lolCalls === 0) { L.lolEnrich--; await L.release(gk, "enrich"); }
    const got = Array.isArray(raw?.sources) ? raw.sources : null;
    if (got && !got.length) throw Object.assign(new Error("no source"), { counted: true });
    if (got && !got.includes(mainSrc())) R.fiMiss++; // נתונים מ-lol בלבד: fi נכשל, הקבוצה בכל זאת נסרקה
    noteVia(R, raw);
    list = raw;
  } catch (e) {
    if (!e?.counted) { countCalls(R, e, sources); budgetBack(subReq, e); } // כשל עדיין שרף קריאות: סופרים לפי מקור
    else if (!refunded) budgetBack(subReq, e);
    R.fiMiss++;
    // חילוץ lol כש-fi נכשל — רק בסלוט חילוץ פנוי, רק אם lol עוד לא נוסה
    // בדקה הזו (העשרה שנתפסה כבר שרפה את ה-lol של הדקה). בלי סלוט:
    // הקבוצה מחכה לדקה הבאה, והתקציב היומי לא נשרף בבוקר.
    if (!enrich && !L.lolClaimed && L.rescueSlot && R.calls + 2 + PUSH_RESERVE <= budget) {
      L.rescueSlot = false; L.enrichSlot = false; L.lolClaimed = true; // claim סינכרוני, לפני ה-await
      R.spend(2); L.lolRescue++;
      await L.consume(gk, "rescue");
      try {
        const raw = await fetchPlanes(la, lo, { sources: ["adsb.lol"], rescue: true });
        countCalls(R, raw, ["adsb.lol"]);
        budgetBack(2, raw);
        if (raw?.lolCalls === 0) { L.lolRescue--; await L.release(gk, "rescue"); }
        if (Array.isArray(raw?.sources) && !raw.sources.length) throw Object.assign(new Error("no source"), { counted: true });
        noteVia(R, raw);
        list = raw;
      } catch (e2) { if (!e2?.counted) { countCalls(R, e2, ["adsb.lol"]); budgetBack(2, e2); } }
    }
    if (!list) { R.errors++; R.fetchFail++; }
  }
  return list;
}
// שלב 6: התאמה והחלטה, אילו מטוסים שווים התראה לכל מנוי בקבוצה
async function matchGroup(R, list, members, deliverSub) {
  const { storage, now, rh, qAll, sent, pending, diag, posq } = R;
  if (!list) return; // כשל משיכה עדיין מתקדם את רצף העיבוד
  const heard = list.length; posq.n += heard; posq.est += list.filter(p => !ownPosition(p)).length; posq.low += list.filter(p => p?.lq === 1).length;
  for (const p of list) if (p && p.alt_baro !== "ground") { posq.air++; if (typeof (p.track ?? p.true_heading) !== "number" || typeof p.gs !== "number") posq.still++; } // בלי כיוון או מהירות אין התראה מקדימה
  list = await jumpGuard(storage, await confirmSos(storage, list, now), now); posq.jump += heard - list.length;
  list = turnRates(markRare(rh, list, now), now); R.fetchOk++;
  const touched = new Set();
  for (const [k, s, loc] of members) {
   try {
    const id = k.slice(4);
    trackPass(storage, id, loc, list, now);
    await refreshQueued(storage, id, s, list, qAll, now, loc);
    if (loc.id === "me") await noteBusy(storage, id, s, list, now); // "מתי עמוס" רק למיקום החי
    // cooldown לכל מיקום; מפתח ותיק בלי מיקום = החי, כדי שעדכון לא יתריע שוב
    const sentAt = hex => sent.get(sentKeyOf(id, loc, hex)) || 0; // מפתח ותיק = החי
    const st = pending.get(id);
    st.seen.add(loc.id); touched.add(st);
    const picks = pick(s, list, sentAt, now, loc, diag);
    for (const a of picks) { st.entries.push({ loc, a }); diag.picked++; }
   } catch { R.errors++; } // מנוי/רשומה פגומים לא עוצרים את שאר הקבוצה
  }
  // מנוי שכל מיקומיו נאספו נשלח עכשיו, בלי לחכות לשאר הקבוצות
  for (const st of touched) if (st.seen.size >= st.total) await deliverSub(st);
}
const sentKeyOf = (id, loc, hex) => loc.id === "me" ? `sent:${id}:${hex}` : `sent:${id}:${loc.id}:${hex}`;
const sosKeyOf = (id, loc, hex) => loc.id === "me" ? `sos1:${id}:${hex}` : `sos1:${id}:${loc.id}:${hex}`;
// מסלול: תוספת להתראה, פעם אחת בכל ריצה
function extrasFor(R) {
  const { storage, now, fetchRoute, spare } = R;
  const routes = new Map(); // מסלול לכל מספר טיסה, פעם אחת בכל ריצה, ובין ריצות מהאחסון
  const routeOf = call => {
    if (!fetchRoute || !call || srcOff("adsbdb")) return null; // גם מסלול שמור לא מוצג כשהמקור כבוי
    if (!routes.has(call)) routes.set(call, (async () => {
      const c = await storage.get("rt:" + call);
      if (c && typeof c === "object" && now - (c.at || 0) < (c.r ? ROUTE_TTL : ROUTE_MISS_TTL)) return c.r || null;
      if (!spare()) return null; // מסלול (adsbdb) לא נוגע במכסת adsb.lol
      let r = null, ok = true;
      try { r = await fetchRoute(call); } catch { ok = false; }
      if (ok) await storage.put("rt:" + call, { at: now, r: r || null });
      return r || null;
    })().catch(() => null));
    return routes.get(call);
  };
  return { routeOf };
}
// שלב 7: שליחה
function delivery(R) {
  const { storage, now, send, budget, spend, sent, v, pushErr, diag, authFails } = R, { routeOf } = extrasFor(R);
  // כל מיקום קרוב למנצח מסומן כ"נשלח" (ובמצוקה גם sos1), כדי שלא יתריע שוב על אותו מטוס.
  // כל locsOf(s) בטווח DEDUP_KM, לא רק entries באשכול: מקום קרוב שהקבוצה שלו נכשלה או
  // נדחתה בריצה הזו לא נכנס לאשכול, ובלי סימון הוא יתריע שוב בריצה הבאה.
  const markSuppressed = async (id, s, loc, a) => {
    for (const o of locsOf(s, now)) {
      if (o.id === loc.id || locDistKm(o, loc) > DEDUP_KM) continue; // המנצח עצמו מסומן בנפרד
      const sk = sentKeyOf(id, o, a.hex);
      await storage.put(sk, now); sent.set(sk, now);
      if (a.payload.ctx?.sos) await storage.put(sosKeyOf(id, o, a.hex), now); // sos1 לפי עצם ה-SOS, גם טיסה במעקב (cat flight)
    }
  };
  // אשכול אחד (ממוין לפי CPA): מנסים מהקרוב ביותר. מחזיר גם מיקומים רחוקים
  // מהמנצח בפועל (שרשרת מקומות) שמגיעה להם התראה משלהם.
  // extra: שורה שמצורפת להתראה (איחוד התראות). silent: המטוס נכלל בשורה של התראה אחרת שכבר נשלחה באותה דקה,
  // אז מסמנים אותו כנשלח (sent, שלבים בתור) בלי פוש נפרד (רעיון 2.46: איחוד התראות)
  async function deliverCluster(st, cluster, extra = null, silent = false, extraN = 0) {
    const { k, s } = st, id = k.slice(4);
    for (let i = 0; i < cluster.length; i++) {
      const { loc, a } = cluster[i];
      const rest = cluster.slice(i + 1);
      const suppressed = rest.filter(o => locDistKm(o.loc, loc) <= DEDUP_KM);
      const leftover = rest.filter(o => locDistKm(o.loc, loc) > DEDUP_KM);
      if (!silent && R.calls >= budget) { R.budgetHit = true; return { stop: true, leftover: [] }; } // סימון שקט לא עולה קריאה: נשאר באותה התראה מאוחדת
      const sentKey = sentKeyOf(id, loc, a.hex);
      const sos1 = a.payload.ctx?.sos ? sosKeyOf(id, loc, a.hex) : null; // מצוקה: פעם ביממה למיקום, גם cat flight (אחרת עקיפת cooldown = פוש בכל סריקה)
      // claim סריאלי (ממצא 8): SOS-פעם-ביום + סימון sent נבדקים
      // ונכתבים ביחידה אחת, אז ריצה חופפת לא שולחת את אותה התראה שוב.
      const claim = await mutate(storage, async () => {
        if (sos1) { const was = (await storage.get(sos1)) || 0; if (was && now - was < SOS_ONCE_MS) return "dup"; }
        // pick() כבר בדק את זמן ההמתנה מול מה שנקרא בתחילת הריצה. כאן רק בודקים שריצה חופפת לא סימנה בינתיים
        if (((await storage.get(sentKey)) || 0) !== (sent.get(sentKey) || 0)) return "dup";
        await storage.put(sentKey, now); sent.set(sentKey, now);
        return "ok";
      });
      if (claim === "dup") { await markSuppressed(id, s, loc, a); return { leftover }; }
      const r = silent ? null : await routeOf(a.call);
      const rl = routeLines(s.lang, r);
      let { title, body } = a.payload, overTitle = a.overTitle, overBody = a.overBody;
      // חברת התעופה מהמסלול כשלא מצאנו אותה לפי מספר הטיסה
      if (!a.named && r && r.airline && a.label) { title = title.replace(a.label, r.airline); overTitle = overTitle.replace(a.label, r.airline); }
      // מסלול אחרי מרחק/דגם ולפני הסיבה, כמו בהתראה המקומית; בלי חלקים (מטען ישן) נופלים לגוף המוכן
      if (a.bodyTop != null) { body = [a.bodyTop, ...rl, a.bodyTail].filter(Boolean).join("\n"); overBody = [a.overTop, ...rl, a.overTail].filter(Boolean).join("\n"); }
      else if (rl.length) { body = [...rl, body].join("\n"); overBody = [...rl, overBody].join("\n"); }
      // מצב שעון (188): שורה אחת לאן להסתכל. הכותרת נשארת "מה ומתי"
      // שלב "מעליך" לא חוזר על המרחק של השלב הראשון, ומצוקה או טיסה במעקב שומרות את הסיבה (סריקה 6, ממצא 8)
      if (s.watch && a.watchLine) {
        const why = a.cat === "sos" || a.cat === "flight" || a.payload.ctx?.sos ? a.bodyTail : "";
        body = [a.watchLine, why].filter(Boolean).join("\n"); overBody = [a.overTop, why].filter(Boolean).join("\n");
        if (a.payload.ctx?.sos && !title.includes("🆘")) { title = "🆘 " + title; overTitle = "🆘 " + overTitle; }
      }
      if (extra) body += "\n" + rtl(s.lang, extra);
      // הסמל הוא צורת כלי הטיס. צילום לא נשלח
      a.payload = { ...a.payload, title, body };
      a.overTitle = overTitle; a.overBody = overBody;
      let status = 0;
      if (!silent && !spend()) { await storage.delete(sentKey); sent.delete(sentKey); return { stop: true, leftover: [] }; } // גם שליחה נספרת בתקציב
      // התראה שלא נמסרה עד שהמטוס עבר כבר לא רלוונטית: הדפדפן לא שומר אותה יותר מזה
      const ttl = pushTtl(600); // רצפת TTL: Doze/אופליין קצר לא מוחק התראה שהשרת ספר כנשלחה // order=cpaT שברי: TTL שלם או 400 מהספק
      status = silent ? 201 : await sendAndNote(storage, send, s, a.payload, v, ttl, now);
      if (status === 404 || status === 410) { pushErr.gone++; diag.failed++; await storage.delete(k); await storage.delete(sentKey); return { stopSub: true, leftover: [] }; }
      if (status === 401 || status === 403) {
        // המנוי קשור למפתח אחר: השהיה מדורגת בסוף הריצה, לא שבוע ולא לנצח בשקט
        R.errors++; pushErr.auth++; diag.failed++; R.failed.add(k); await storage.delete(sentKey);
        authFails.push([k, status]);
        return { stopSub: true, leftover: [] };
      }
      if (status === 400) {
        // בקשה נדחתה (מטען/endpoint): השהיה מדורגת כמו באימות, כדי לא לשרוף
        // כל דקה על אותו כשל, ורצף ש-health והמנהל רואים. סנכרון מהמכשיר
        // מאמת ומרפא (או גורם לרישום מחדש). סימון ה-sent נשאר לאותו מטוס,
        // והמיקומים המדוכאים מסומנים כמו בהצלחה (רב-מיקומים).
        R.errors++; pushErr.bad++; diag.failed++; await markSuppressed(id, s, loc, a);
        await noteBadFail(storage, k, now); // תקרה 30 דקות: תיקון בשרת מתאושש לבד
        return { stopSub: true, leftover: [] };
      }
      if (status >= 200 && status < 300) {
        if (!silent) R.pushed++;
        await markSuppressed(id, s, loc, a);
        // הצלחה מוכחת מנקה היסטוריית כשלים ונספרת במונה הפעילות של מסך המנהל
        if (!silent) { watchPass(storage, id, loc, a, now); await notePush(storage, k, now, { cat: a.cat, call: a.call }); }
        await noteDigest(storage, id, s, a, now);
        // שלבים נוספים דרך שעון השרת: בדקה לפני וכשממש מעליך (cats.js קובע אילו)
        if (sos1) await storage.put(sos1, now);
        // השלב שומר מה צריך לבדוק שוב לפני שליחה: קטגוריה, מיקום המנוי, רדיוס ומספר הטיסה
        const named = t => a.named || !r?.airline || !a.label ? t : t.replace(a.label, r.airline);
        for (const q of a.queue || []) await storage.put(loc.id === "me" ? `q:${id}:${a.hex}:${q.stage}` : `q:${id}:${loc.id}:${a.hex}:${q.stage}`, { at: now + q.delay * 1000, cat: a.cat, near: a.near, call: a.call || "", lat: loc.lat, lon: loc.lon, locId: loc.id, place: a.place, ...(a.sos ? { sos: true } : {}), ...(q.ot ? { ot: named(q.ot) } : {}), p: { ...a.payload, st: q.stage, title: named(q.title), body: a.overBody || a.payload.body } });
        return { leftover, ok: true };
      }
      if (status === HELD) { await storage.delete(sentKey); sent.delete(sentKey); return { stopSub: true, leftover: [] }; }
      R.errors++; diag.failed++;
      // רק כשל חולף (רשת, עומס, 429, שגיאת שרת) מנסים שוב בדקה הבאה. 413 ושאר שגיאות קבועות לא נשלחות כל דקה מחדש.
      // מיקום מדוכא לא מנסה במקום המנצח באותה ריצה: אם השליחה בכל זאת הגיעה, זו כפילות.
      if (status === 0 || status === 408 || status === 429 || status >= 500) { pushErr.transient++; R.failed.add(k); await storage.delete(sentKey); sent.delete(sentKey); }
      else pushErr.bad++;
      return { leftover };
    }
    return { leftover: [] };
  }
  // SCAN-34: התקציב נגמר באמצע קבוצה. הקבוצות של מי שלא קיבל נשארות בראש התור להמשך מיידי (מי שכבר קיבל מסומן ולא יקבל שוב)
  const noteUnsent = st => { for (const loc of locsOf(st.s, now)) R.unsent.add(groupOf(loc.lat, loc.lon)); };
  async function deliverSub(st) {
    if (st.done) return;
    st.done = true;
    if (R.failed.has(st.k)) return;
    if (!st.entries.length) return;
    const byHex = new Map();
    for (const e of st.entries) { if (!byHex.has(e.a.hex)) byHex.set(e.a.hex, []); byHex.get(e.a.hex).push(e); }
    const clusters = [];
    for (const entries of byHex.values()) {
      const rest = [...entries].sort((x, y) => (x.a.cpaKm ?? 1e9) - (y.a.cpaKm ?? 1e9));
      while (rest.length) {
        const cluster = rest.filter(o => locDistKm(o.loc, rest[0].loc) <= DEDUP_KM);
        for (const o of cluster) rest.splice(rest.indexOf(o), 1);
        clusters.push(cluster);
      }
    }
    clusters.sort((x, y) => x[0].a.prio - y[0].a.prio || x[0].a.order - y[0].a.order);
    // איחוד התראות: כמה מטוסים רגילים (לא מצוקה, לא טיסה במעקב) שנבחרו באותה דקה יוצאים בהתראה אחת
    // עם שורה "באותה דקה גם: ...", במקום כמה רטטים ברצף. השלבים "בעוד דקה" ו"מעליך" של כל מטוס נשארים
    const batchable = c => c[0].a.prio >= 2 && !c[0].a.sos && !c[0].a.payload?.ctx?.sos;
    // מצטרף רק מטוס שיקבל אחר כך שלב משלו (בדקה לפני / מעליך), כדי שלא יאבד את ההתראה עם הכיוון
    const joins = e => batchable(e) && e[0].a.stage !== "over" && e[0].a.queue?.length > 0;
    outer: while (clusters.length) {
      const c = clusters.shift();
      const extras = [];
      if (batchable(c)) {
        for (const e of clusters) {
          if (extras.length >= BATCH_MAX) break;
          if (!joins(e) || (e[0].a.locId ?? null) !== (c[0].a.locId ?? null)) continue;
          extras.push(e);
        }
      }
      const line = extras.length ? batchLine(st.s.lang, extras.map(e => e[0].a.label || e[0].a.call || String(e[0].a.hex).toUpperCase())) : null;
      const { stop, stopSub, leftover, ok } = await deliverCluster(st, c, line, false, extras.length);
      if (leftover?.length) clusters.unshift(leftover);
      if (stop) noteUnsent(st);
      if (stop || stopSub) break;
      if (!ok) continue;
      for (const e of extras) {
        clusters.splice(clusters.indexOf(e), 1);
        const r2 = await deliverCluster(st, e, null, true);
        if (r2.leftover?.length) clusters.unshift(r2.leftover);
        if (r2.stop) noteUnsent(st);
        if (r2.stop || r2.stopSub) break outer;
      }
    }
  }
  return deliverSub;
}
// שלבים 5 עד 7 לכל הקבוצות, במקביליות מוגבלת
async function scanGroups(R, L, deliverSub) {
  const { now, budget, opts, queue, scanAt } = R;
  // משיכה מקבילה מוגבלת + עיבוד סריאלי (ממצא 4): עד GROUP_CONCURRENCY
  // קבוצות מושכות במקביל (ריווח fi נשמר ב-fiGate), אבל jumpGuard/בחירה/
  // שליחה רצים אחד-אחד בתור עיבוד, כדי שמצב משותף (sent/pending/rarehist)
  // לא יתערבב. תקציב הקריאות נשמר מראש לפי המקרה הגרוע (fi+fallback),
  // ומה שלא נשרף בפועל (מטמון, fi ישיר שהצליח) מוחזר לתקציב ומעיר
  // קבוצות שמחכות לו — בלי זה קבוצות נחתכו על קריאות שמעולם לא קרו.
  let inflight = 0, waiters = [];
  const notifyBudget = () => { const w = waiters; waiters = []; for (const r of w) r(); };
  const budgetBack = (reserved, obj) => {
    const actual = Number.isFinite(obj?.calls) && obj.calls >= 0 ? obj.calls : null;
    if (actual != null && actual < reserved) { R.calls -= reserved - actual; notifyBudget(); }
  };
  // העיבוד לפי סדר התור, לא לפי סדר סיום המשיכה: אותו מטוס בשתי קבוצות
  // (jumpGuard) חייב להיראות קודם בקבוצה שבראש התור, אחרת הקבוצה השנייה
  // "קופצת" והראשונה נזרקת. כל claim מקבל מספר רצף, והעיבוד מתקדם לפיו.
  let claimSeq = 0, processSeq = 0, draining = false;
  const processWait = new Map();
  const drainProcess = async () => {
    if (draining) return;
    draining = true;
    try {
      while (processWait.has(processSeq)) {
        const item = processWait.get(processSeq);
        processWait.delete(processSeq); processSeq++;
        try { item.resolve(await item.fn()); } catch (e) { item.reject(e); }
      }
    } finally { draining = false; }
  };
  const processGroup = (seq, fn) => new Promise((resolve, reject) => {
    processWait.set(seq, { fn, resolve, reject });
    drainProcess();
  });
  await Promise.all(Array.from({ length: Math.min(GROUP_CONCURRENCY, queue.length) }, async () => {
    while (queue.length) {
    if (R.started >= L.left0) break;
    if (R.started >= L.cap) { R.capHit = true; break; }
    const [g, members] = queue[0];
    // subrequests של Cloudflare: fi ישיר + fallback אפשרי = 2; העשרת lol מוסיפה 1.
    // העשרה שלא נכנסת בתקציב הקריאות לא חוסמת את סריקת ה-fi: יורדים ל-fi-בלבד
    // והסלוט נשמר לקבוצה/דקה הבאה.
    const flyN = opts.fly ? 1 : 0; // FlyItalyADSB כשיש מפתח שרת: קריאה נוספת לקבוצה, מוחזרת אם gate/מטמון חסכו אותה
    const enrich = L.enrichSlot && gKey(g) === L.enrichKey && R.calls + 3 + flyN + PUSH_RESERVE <= budget;
    const subReq = (enrich ? 3 : 2) + flyN;
    if (R.calls + subReq + PUSH_RESERVE > budget) {
      if (!inflight) { R.budgetHit = true; break; } // אין מי שיחזיר תקציב: עוצרים, המשך בקריאה חדשה
      await new Promise(r => waiters.push(r)); // מחכים להחזר ממטמון/מ-fi ישיר
      continue;
    }
    // claim סינכרוני לפני כל await: קבוצה, תקציב וסלוט lol נתפסים ביחידה אחת
    R.spend(subReq); R.started++; queue.shift(); inflight++;
    const seq = claimSeq++;
    let registered = false;
    if (enrich) { L.enrichSlot = false; L.lolClaimed = true; }
    scanAt[gKey(g)] = now; // ניסיון סריקה תופס את התור גם אם המקור נפל
    const [la, lo] = g.split(",");
    const sources = [...(srcOff("adsb.fi") ? [] : ["adsb.fi"]), ...(enrich ? ["adsb.lol"] : []), ...(opts.fly ? ["FlyItalyADSB"] : [])];
    try {
    if (enrich) { L.lolEnrich++; await L.consume(gKey(g), "enrich"); }
    const list = await fetchGroup(R, L, budgetBack, { la, lo, gk: gKey(g), sources, enrich, subReq });
    registered = true;
    await processGroup(seq, () => matchGroup(R, list, members, deliverSub));
    } finally {
      if (!registered) await processGroup(seq, async () => {}).catch(() => {}); // רצף העיבוד לא נתקע על כשל משיכה
      inflight--; notifyBudget();
    }
    }
  }));
}
// שלב 8: השהיות ושמירת מצב הסריקה
async function settleRun(R, L) {
  const { storage, now, live, queue, authFails, pushErr, rh, scanAt, scanAtM } = R, { left0, cap } = L;
  // אם אף שליחה לא הצליחה וכל הכשלים באותו קוד, סביר שהתקלה אצלנו (מפתח VAPID / JWT), לא אצל המנויים.
  // בכל מקרה ההשהיה מדורגת לפי רצף הכשלים של כל מנוי (10 דקות בהתחלה), לא שבוע מהפעם הראשונה:
  // שבוע היה מסתיר מנוי שבור ומונע ממנו להתאושש גם אחרי תיקון בשרת או פתיחת האפליקציה.
  // תקלת שרת רק כשכל המנויים החיים נכשלו באותו קוד ואף שליחה לא הצליחה. אם חלק חיים ולא נבחר להם מטוס
  // בריצה הזו, זו לא הוכחה שהמפתח שבור: המצב degraded, לא auth-fault, ו-health לא מהבהב אדום.
  const authFault = authFails.length > 0 && R.pushed === 0 && authFails.length >= live.length
    && new Set(authFails.map(([, st]) => st)).size === 1;
  let authDeadN = 0;
  // תקלה אצלנו (כמה מנויים, כולם באותו קוד): משהים ולא מוחקים, כדי שתקלת שרת לא תמחק את כל המנויים אחרי 3 ימים
  for (const [k, status] of authFails) if (await noteAuthFail(storage, k, status, now, authFault && authFails.length >= 2)) authDeadN++;
  // דחיות מהריצה הזו (400/אימות) כבר כתבו disabledUntil: קוראים מחדש כדי
  // ש-health של הדקה הזו כבר יראה את ההשהיה, לא רק מהדקה הבאה
  // בלי דחיות בריצה הזו אין מה לקרוא מחדש: חוסכים קריאה של כל המנויים (ממצא 124)
  if (authFails.length || pushErr.bad) R.pausedUntil = [...(await storage.list({ prefix: "sub:" })).values()]
    .reduce((mx, x) => x && Number.isFinite(x.disabledUntil) && x.disabledUntil > now ? Math.max(mx || 0, x.disabledUntil) : mx, null);
  for (const g of R.unsent) delete scanAt[gKey(g)];
  await putIfChanged(storage, "scanCursor", R.unsent.values().next().value ?? (queue.length ? queue[0][0] : undefined));
  if (R.started) {
    const prevW = scanAtM ? scanAtM.w : 0;
    if (!(now - prevW < SCANAT_WRITE_MS && now >= prevW)) { await storage.put("scanAt", scanAt); scanAtMem.set(storage, { v: scanAt, w: now }); }
    else scanAtMem.set(storage, { v: scanAt, w: prevW });
  }
  if (rh.dirty) await storage.put("rarehist", { since: rh.since, seen: rh.seen, hot: rh.hot });
  // להמשך מיידי נשאר רק מה שעוד בתוך מכסת הדקה, לא כל הקבוצות שלא נבדקו
  const left = Math.max(0, Math.min(R.groups.size, Math.min(left0, cap) - R.started + R.unsent.size));
  await putIfChanged(storage, "scanLeft", left);
  Object.assign(R, { authFault, authDeadN, left });
}
function runStats(R, L) {
  const { storage, now, subs, live, groups, scanAt, skip, diag, posq, viaCount, lastVia, pushed, pushErr, errors, errors0, authFault, authDeadN, calls, budgetHit, capHit, upstream, fiUpstream, fiMiss, fetchOk, fetchFail, started, left, quotaWarn, digestN, pickupN, pausedUntil } = R;
  const { daily, cap, lolUsed0, pacing, enrichPacing, reserve, lolSlotMin, enrichSlotMin, enrichDueAt, rescueDueAt, enrichSlot, lolEnrich, lolRescue } = L;
  // more: נשארו קבוצות שלא נבדקו בגלל תקציב הקריאות, ושווה להמשיך מיד בקריאה חדשה.
  // כשהעצירה היא בגלל תקציב המקורות היומי ממשיכים רק בדקה הבאה.
  // מצב סריקה כן: fi כל דקה לכל קבוצה = ok, גם כשסלוט ה-lol הבא בעוד דקות
  // (העשרה מואטת היא לא סריקה מואטת). slowed = קבוצות פספסו דקה (fi נכשל
  // בלי חילוץ פנוי, או תקציב קריאות). stopped = אין שום נתונים ואין דרך
  // להביא: fi נכשל לכולם וגם תקציב ה-lol נגמר (או cap=0 מפורש).
  // מרווח סריקה כן בקנה מידה (ממצא 11): תחילות fi מרוחות ~1.1ש' לקבוצה
  // גם במשיכה מקבילה, אז מעל ~50 קבוצות סריקה מלאה כבר לא נכנסת בדקה; ו-cap
  // מפורש שחתך קבוצות מאריך את המרווח ביחס ישיר. לא "1" קבוע ושקרי.
  // סריקה 6, 58: הקבוצה שחיכתה הכי הרבה זמן קובעת. המשך שבוטל או דקה שדולגה לא נראים מהחישוב לפי מספר הקבוצות
  const oldestScanS = Math.round(Math.max(0, ...[...groups.keys()].map(g => Number.isFinite(scanAt[gKey(g)]) ? now - scanAt[gKey(g)] : 0)) / 1000);
  const scanIntervalMin = Math.max(1, Math.ceil(groups.size / 50),
    capHit ? Math.ceil(groups.size / Math.max(1, started)) : 1, oldestScanS > 90 ? Math.ceil(oldestScanS / 60) : 1);
  const scanState = cap <= 0 || (started > 0 && fetchOk === 0 && pacing.stopped) ? "stopped"
    : capHit || fetchFail > 0 || scanIntervalMin > 1 ? "slowed" : "ok"; // budgetHit עם המשך מיידי הוא לא האטה
  return { subs: subs.length, live: live.length, groups: groups.size, pushed, pushOk: pushed + digestN + pickupN, pushErr, authDead: authDeadN, errors: errors + errors0, calls, upstream, lolCalls: upstream, fiCalls: fiUpstream, lolEnrich, lolRescue, fiMiss, budgetHit, capHit, unsent: R.unsent.size, more: left > 0 && budgetHit && !capHit, quotaWarn, fetchOk, fetchFail, skip, digestN, pickupN,
    cap, scanState, diag, paced: !enrichSlot && !enrichPacing.stopped,
    scanIntervalMin, scanned: started, oldestScanS, // כמה קבוצות באמת נסרקו בריצה הזו
    // סלוט lol בפועל בדקות cron: תקציב שמאפשר יותר מסלוט לדקה עדיין נותן אחד לדקה.
    // slotIntervalMin = קצב העשרה (עם רזרבה), rescueSlotIntervalMin = קצב חילוץ.
    slotIntervalMin: Number.isFinite(enrichSlotMin) ? Math.round(Math.max(1, enrichSlotMin) * 10) / 10 : null,
    rescueSlotIntervalMin: Number.isFinite(lolSlotMin) ? Math.round(Math.max(1, lolSlotMin) * 10) / 10 : null,
    lolReserve: reserve, // קריאות lol שמורות לחילוץ כרגע (ממצא 6)
    lolIntervalMin: Number.isFinite(enrichSlotMin) ? Math.round(Math.max(1, enrichSlotMin) * groups.size * 10) / 10 : null, // העשרת lol לקבוצה נתונה ברוטציה
    nextScanAt: now + 60000,
    nextLolAt: pacing.stopped ? null : Math.min(enrichPacing.stopped ? Infinity : enrichDueAt, rescueDueAt) === Infinity ? null
      : Math.max(now, Math.min(enrichPacing.stopped ? Infinity : enrichDueAt, rescueDueAt)),
    nextEnrichAt: enrichPacing.stopped ? null : Math.max(now, enrichDueAt),
    nextRescueAt: pacing.stopped ? null : Math.max(now, rescueDueAt),
    // נתיב הנתונים של הריצה (ממצא 5): כמה קבוצות הגיעו ישירות, דרך
    // ה-fallback, או בהצלת lol. מספרים בלבד, בלי כתובת/מפתח של ה-fallback.
    via: { ...viaCount }, lastVia,
    fallbackShare: fetchOk ? Math.round(viaCount.fallback / fetchOk * 100) / 100 : null,
    posq, pass: settlePass(storage, now), sourceUsed: lolUsed0 + upstream, sourceDaily: daily, disabledUntil: pausedUntil,
    ...(authFault ? { authFault: true } : {}) };
}
function idleStats(R) {
  const { subs, skip, errors0, calls, upstream, fiUpstream, budgetHit, quotaWarn, digestN, pickupN, pausedUntil } = R;
  return { subs: subs.length, live: 0, groups: 0, pushed: 0, diag: { picked: 0, cooldown: 0, failed: 0, locAge: { lt1h: 0, lt24h: 0, gt24h: 0, unknown: 0 } }, pushOk: digestN + pickupN, pushErr: { auth: 0, bad: 0, transient: 0, gone: 0 }, errors: errors0, calls, upstream, lolCalls: upstream, fiCalls: fiUpstream, budgetHit, quotaWarn, more: false, skip, digestN, pickupN, cap: 0, scanState: "idle", scanIntervalMin: null, slotIntervalMin: null, nextScanAt: null, nextLolAt: null, via: { direct: 0, fallback: 0, rescue: 0 }, lastVia: null, fallbackShare: null, fiMiss: 0, disabledUntil: pausedUntil };
}
export async function run(storage, fetchPlanes, send = sendPush, now = Date.now(), fetchRoute = null, budget = CALL_BUDGET, opts = {}) {
  // upstream = קריאות adsb.lol בלבד (המכסה היומית). fiUpstream לידיעה בלבד.
  const R = { unsent: new Set(), storage, fetchPlanes, send, now, fetchRoute, budget, opts, calls: 0, budgetHit: false, errors0: 0, upstream: 0, fiUpstream: 0 };
  R.spend = (n = 1) => { if (R.calls + n > budget) { R.budgetHit = true; return false; } R.calls += n; return true; };
  // מסלול ותמונה הם תוספת: לוקחים אותם רק כשנשאר מקום לשליחה עצמה
  R.spare = () => R.calls + 1 + PUSH_RESERVE <= budget && R.spend();
  if (!opts.cont || !failMem.has(storage)) failMem.set(storage, new Set());
  R.failed = failMem.get(storage);
  const subs = [...(await storage.list({ prefix: "sub:" })).entries()];
  // סימוני "נשלח" נקראים מהאחסון פעם ב-5 דקות, ובינתיים מהזיכרון (הכתיבות שלנו מעדכנות גם אותו):
  // קריאת כל הרשומות כל דקה הייתה הקריאה הגדולה ביותר במכסת ה-DO
  let sc = sentMem.get(storage);
  if (!sc || now - sc.at > SENT_REREAD_MS || now < sc.at) { sc = { at: now, map: await storage.list({ prefix: "sent:" }) }; sentMem.set(storage, sc); }
  const sent = sc.map;
  if (!opts.cont) await housekeep(storage, sent, now);

  Object.assign(R, { subs, sent });
  await liveSubs(R);
  await sideJobs(R);
  if (!R.live.length) {
    await putIfChanged(storage, "scanCursor", undefined);
    const stats = idleStats(R);
    await recordMetrics(storage, stats, now);
    return stats;
  }
  R.v = await vapid(storage); R.rh = await rareHist(storage, now); R.qAll = await storage.list({ prefix: "q:" });
  await planGroups(R);
  const L = await lolPacing(R);
  Object.assign(R, { pushed: 0, errors: 0, fetchOk: 0, fetchFail: 0, fiMiss: 0, started: 0, capHit: false,
    pushErr: { auth: 0, bad: 0, transient: 0, gone: 0 }, // סוג הכשל, כדי ש-health יבחין בין תקלה חולפת למנוי מת
    authFails: [], // שגיאות 401/403 בריצה הזו. מחליטים על ההשהיה רק בסוף הריצה
    posq: { n: 0, est: 0, low: 0, jump: 0, air: 0, still: 0 }, // כמה דיווחי מיקום הגיעו, כמה חושבו מהקרקע, כמה בדיוק נמוך וכמה נפסלו כקפיצה
    viaCount: { direct: 0, fallback: 0, rescue: 0 }, lastVia: null }); // דרך איזה נתיב הגיעו נתוני הקבוצות (ממצא 5)
  const { live } = R;
  // אבחון כן ל-health: למה לא נשלח בדקה האחרונה, במספרים בלבד (בלי מיקום/זהות).
  // גיל המיקום האחרון בקטגוריות גסות: מסך סגור = מיקום אחרון ידוע, וגיל גדול
  // מסביר התראות "לא במקום" בלי לחשוף איפה.
  const diag = { picked: 0, cooldown: 0, failed: 0, locAge: { lt1h: 0, lt24h: 0, gt24h: 0, unknown: 0 } };
  for (const [, s] of live) {
    const at = Number.isFinite(s.locAt) ? s.locAt : Number.isFinite(s.updated) ? s.updated : null;
    diag.locAge[at == null ? "unknown" : now - at < 3600000 ? "lt1h" : now - at < 86400000 ? "lt24h" : "gt24h"]++;
  }
  // אוספים picks לכל מיקומי המנוי לפני ששולחים: אותו מטוס לשני מיקומים קרובים
  // (אשכול של עד 12 ק"מ) מקבל התראה אחת, מהמיקום שהמטוס יעבור הכי קרוב אליו
  // (CPA קטן ביותר) — כך שלב "מעליך" של הבית לא הולך לאיבוד בגלל המיקום החי.
  const pending = new Map();
  for (const [k, s] of live) pending.set(k.slice(4), { k, s, total: locsOf(s, now).length, seen: new Set(), entries: [], done: false });
  Object.assign(R, { diag, pending });
  const deliverSub = delivery(R);
  await scanGroups(R, L, deliverSub);
  // קבוצות שנדחו (תקציב קריאות/מכסת מקורות) או נכשלו: שולחים מה שנאסף, השאר בריצה הבאה
  for (const st of pending.values()) if (!st.done) await deliverSub(st);
  await settleRun(R, L);
  const stats = runStats(R, L);
  stats.failStreak = await recordMetrics(storage, stats, now);
  console.log(JSON.stringify({ event: "push-run", ...stats }));
  return stats;
}

// מדדים מצטברים בלבד (בלי מיקום/זהות): ריצה אחרונה + מוני יום, כדי ש-/health ידע אם ה-cron חי
// וגם אם הוא באמת מצליח להביא מטוסים. failStreak: כמה ריצות ברצף נכשלה כל משיכה (מוחזר לקורא)
export const daySummary = m => ({ ok: m.pushOk || 0, bad: Object.values(m.pushErr || {}).reduce((a, b) => a + (Number(b) || 0), 0),
  runs: m.runs || 0, src: m.upstream || 0, errors: m.errors || 0, subs: m.subs || 0, byCat: m.byCat || {}, ...(m.posq ? { posq: m.posq } : {}), ...(m.pass ? { pass: m.pass } : {}) });
async function recordMetricsInner(storage, stats, now = Date.now()) {
  try {
    const day = new Date(now).toISOString().slice(0, 10);
    const cur = (await storage.get("metrics")) || {};
    // היום התחלף: סיכום היום הקודם נשמר לגרפים של 14 יום במסך הניהול
    if (cur.day && cur.day !== day) await storage.put("md:" + cur.day, daySummary(cur));
    const d = cur.day === day ? cur : { day, runs: 0, pushed: 0, errors: 0, budgetHits: 0, upstream: 0, fiUpstream: 0, pushOk: 0, pushErr: { auth: 0, bad: 0, transient: 0, gone: 0 } };
    const pe = stats.pushErr || {}, dpe = d.pushErr || { auth: 0, bad: 0, transient: 0, gone: 0 };
    const ok = stats.fetchOk || 0, tried = ok + (stats.fetchFail || 0);
    // בלי מנויים פעילים אין משיכות: לא משנים את מצב המקורות
    const failStreak = !tried ? (cur.failStreak || 0) : ok ? 0 : (cur.failStreak || 0) + 1;
    const lastOkFetchAt = ok ? now : cur.lastOkFetchAt || null;
    // ריצות רצופות שבהן adsb.fi לא הגיע לא ישירות ולא דרך ה-fallback ב-Vercel, והנתונים (אם בכלל) באו רק מחילוץ
    // adsb.lol המוגבל. בלי זה Vercel שנפל נראה ירוק: חילוץ כל ~3 דקות מאפס את failStreak (סקירת סוכנים 2026-12-22, ממצא 4)
    const fiPathOk = (stats.via?.direct || 0) + (stats.via?.fallback || 0);
    const fiDownStreak = !tried ? (cur.fiDownStreak || 0) : fiPathOk ? 0 : (cur.fiDownStreak || 0) + 1;
    const lastPushError = (await storage.get("pushErrLast")) || cur.lastPushError || null;
    await storage.put("metrics", { ...d, byCat: takeTally(storage, d.byCat), runs: d.runs + 1, pushed: d.pushed + (stats.pushed || 0),
      pushOk: (d.pushOk || 0) + (stats.pushOk ?? stats.pushed ?? 0),
      pushErr: { auth: (dpe.auth || 0) + (pe.auth || 0), bad: (dpe.bad || 0) + (pe.bad || 0), transient: (dpe.transient || 0) + (pe.transient || 0), gone: (dpe.gone || 0) + (pe.gone || 0) },
      errors: d.errors + (stats.errors || 0), budgetHits: d.budgetHits + (stats.budgetHit ? 1 : 0),
      upstream: (d.upstream ?? d.vercel ?? 0) + (stats.upstream || 0), // קריאות adsb.lol בלבד, מול המכסה היומית
      fiUpstream: (d.fiUpstream || 0) + (stats.fiCalls || 0), // adsb.fi לידיעה: קצב בלבד, בלי מכסה יומית
      capHits: (d.capHits || 0) + (stats.capHit ? 1 : 0),
      // נתיב נתונים מצטבר ליום + אחרון (ממצא 5): תלות ב-fallback נראית
      // ב-health כחלק מהקבוצות, בלי כתובת או מפתח של ה-fallback.
      viaToday: { direct: (d.viaToday?.direct || 0) + (stats.via?.direct || 0),
        fallback: (d.viaToday?.fallback || 0) + (stats.via?.fallback || 0),
        rescue: (d.viaToday?.rescue || 0) + (stats.via?.rescue || 0) },
      posq: Object.fromEntries(["n", "est", "low", "jump", "air", "still"].map(k => [k, (d.posq?.[k] || 0) + (stats.posq?.[k] || 0)])),
      pass: addPass(d.pass, stats.pass),
      viaLastRun: stats.via || null,
      lastVia: stats.lastVia || cur.lastVia || null,
      lastViaAt: stats.lastVia ? now : cur.lastViaAt || null,
      fiMiss: Number.isFinite(stats.fiMiss) ? stats.fiMiss : (cur.fiMiss || 0),
      lastRunAt: now, subs: stats.subs, live: stats.live, groups: stats.groups, quotaWarn: !!stats.quotaWarn, maxSubs, failStreak, fiDownStreak, lastOkFetchAt,
      cap: Number.isFinite(stats.cap) ? stats.cap : null, scanState: stats.scanState || null,
      scanIntervalMin: Number.isFinite(stats.scanIntervalMin) ? stats.scanIntervalMin : null,
      groups: Number.isFinite(stats.groups) ? stats.groups : null,
      scanned: Number.isFinite(stats.scanned) ? stats.scanned : null,
      slotIntervalMin: Number.isFinite(stats.slotIntervalMin) ? stats.slotIntervalMin : null,
      lolIntervalMin: Number.isFinite(stats.lolIntervalMin) ? stats.lolIntervalMin : null,
      nextScanAt: Number.isFinite(stats.nextScanAt) ? stats.nextScanAt : null,
      nextLolAt: Number.isFinite(stats.nextLolAt) ? stats.nextLolAt : null,
      skip: stats.skip || null, diag: stats.diag || null, lastPushed: stats.pushOk ?? stats.pushed ?? 0, authFault: !!stats.authFault, lastPushAt: (stats.pushOk ?? stats.pushed) ? now : cur.lastPushAt || null,
      lastPushError, disabledUntil: "disabledUntil" in stats ? stats.disabledUntil : cur.disabledUntil || null });
    return failStreak;
  } catch { return 0; }
}
export const recordMetrics = (storage, stats, now = Date.now()) =>
  mutate(storage, () => recordMetricsInner(storage, stats, now)); // מוני יום בלי מרוץ קריאה-כתיבה (ממצא 8)
// כמה סלוטי adsb.lol מותר בדקה הזו בקצב היחסי (תקציב lol נותר / דקות
// נותרות). 0 אינו תקלה ואינו עוצר סריקה: adsb.fi סורק כל קבוצה כל דקה,
// ו-0 רק אומר "סלוט ה-lol הבא עוד לא הגיע" (או שהתקציב היומי נגמר).
export async function groupCap(storage, now = Date.now(), daily = SOURCE_DAILY, callsPerGroup = 1) {
  const m = await metrics(storage), day = new Date(now).toISOString().slice(0, 10);
  const used = m && m.day === day ? (m.upstream ?? m.vercel ?? 0) : 0;
  return pacingFor({ used, daily, now, callsPerGroup }).cap;
}
// /health: ירוק רק כשה-cron חי, המשיכות מצליחות, והסריקה לא עצרה בגלל מכסה.
// סריקה מואטת (pacing) היא degraded גלוי, לא ירוק שקט; עצירה = לא תקין.
export function healthOf(m, now = Date.now(), daily = SOURCE_DAILY) {
  const ageMs = m?.lastRunAt ? now - m.lastRunAt : null;
  const okAgeMs = m?.lastOkFetchAt ? now - m.lastOkFetchAt : null;
  const failStreak = m?.failStreak || 0;
  const skip = m?.skip || null, live = m?.live ?? null;
  const day = new Date(now).toISOString().slice(0, 10);
  const used = m?.day && m.day !== day ? 0 : (m?.upstream ?? m?.vercel ?? 0);
  // מנויים חיים אבל הסריקה עצרה: scanState stopped (fi נכשל לכולם וגם
  // תקציב ה-lol נגמר), cap=0 ישן, או שלא הייתה משיכה מוצלחת הרבה מעבר
  // למרווח סלוט ה-lol. תקציב lol שנגמר לבדו לא עוצר: fi ממשיך כל דקה.
  const slotMin = Number.isFinite(m?.slotIntervalMin) && m.slotIntervalMin > 0 ? m.slotIntervalMin : 1;
  const staleScan = live > 0 && okAgeMs != null && okAgeMs > Math.max(15, 3 * slotMin) * 60000;
  const stopped = live > 0 && (m?.scanState === "stopped"
    || (!m?.scanState && m?.cap === 0) || staleScan);
  const slowed = !stopped && live > 0 && (m?.scanState === "slowed" || (Number.isFinite(m?.scanIntervalMin) && m.scanIntervalMin > 1));
  const scanState = stopped ? "stopped" : slowed ? "slowed" : live === 0 ? "idle" : "ok";
  // מנויים קיימים אבל אף אחד לא נסרק בגלל השהיה/בלי קטגוריות = התראות מתות, לא ירוק.
  // שעות שקט של כולם בלילה זה תקין.
  const dead = (m?.subs || 0) > 0 && live === 0 && skip && skip.quiet === 0 && (skip.disabled > 0 || skip.noWatch > 0 || skip.invalid > 0);
  // חלק מהמנויים מושהים אבל אחרים חיים ומקבלים: השירות עובד, המצב מידרדר ולא מת. health אדום רק כשאף אחד לא מקבל.
  // דחיות 400 הן תקלה נראית, לא ירוק: רוב דחוי היום = לא תקין; מיעוט = מידרדר
  const bad = m?.pushErr?.bad || 0, okPush = m?.pushOk || 0;
  // מצב נוכחי, לא מוני יום: אחרי תיקון והצלחה health חוזר לירוק גם אם
  // בבוקר נדחו יותר משהצליחו (2026-12-20: ok19/bad24 ופוש תקין לפני דקה,
  // ועדיין push-rejected). דחייה נוכחית = אחרי ההצלחה האחרונה ובתוך שעתיים;
  // בלי רישום דחייה (לפני 2.31.2) ובלי הצלחה בשעתיים — עדיין דחוי.
  const lpe0 = m?.lastPushError && typeof m.lastPushError === "object" && Number.isFinite(m.lastPushError.at) ? m.lastPushError : null;
  // רק דחיית 400 היא "push-rejected": כשל חולף (0/5xx) אחרי התאוששות לא
  // מאדים את ה-health. >= בזמן: דחייה באותה ריצה כמו הצלחה (אותו now)
  // לא מוסתרת מאחורי ההצלחה. בלי רישום בכלל (לפני 2.31.2) נשאר הכלל הישן.
  const rejectNow = lpe0 ? lpe0.status === 400 && now - lpe0.at < 7200000 && (!m?.lastPushAt || lpe0.at >= m.lastPushAt)
    : !m?.lastPushAt || now - m.lastPushAt >= 7200000;
  const pushRejected = bad >= 3 && bad >= okPush && rejectNow;
  // סריקה 6, 63: תקרת מנויים מלאה = משתמשים חדשים לא יכולים להפעיל התראות; מידרדר, לא ירוק
  const subsFull = Number.isFinite(m?.maxSubs) && (m?.subs || 0) >= m.maxSubs;
  // נתיב adsb.fi (ישיר + fallback) לא עבד 5 ריצות רצופות: רוב הקבוצות בלי נתונים, גם אם חילוץ lol מחזיק את failStreak נמוך
  const fiDown = (m?.fiDownStreak || 0) >= 5;
  const degraded = !dead && !m?.authFault && ((!!skip && skip.disabled > 0) || (bad >= 3 && rejectNow) || slowed || stopped || subsFull || fiDown);
  const ok = ageMs != null && ageMs < 5 * 60000 && failStreak < 5 && !dead && !m?.authFault && !pushRejected && !stopped && !fiDown;
  const pushState = m?.authFault ? "auth-fault" : dead ? "dead" : pushRejected ? "push-rejected"
    : stopped ? "source-stopped" : degraded ? "degraded" : "ok";
  // שגיאת הספק האחרונה (בלי endpoint): הוכחת תיקון = lastRejectAt לא מתקדם
  const lpe = m?.lastPushError && typeof m.lastPushError === "object" ? m.lastPushError : null;
  const lastPushError = lpe && Number.isFinite(lpe.at) ? { status: Number.isFinite(lpe.status) ? lpe.status : null,
    host: typeof lpe.host === "string" ? lpe.host.slice(0, 80) : "", ttl: Number.isFinite(lpe.ttl) ? lpe.ttl : null,
    bytes: Number.isFinite(lpe.bytes) ? lpe.bytes : null, at: lpe.at } : null;
  return { ok, degraded, pushState, scanState,
    scanIntervalMin: Number.isFinite(m?.scanIntervalMin) ? m.scanIntervalMin : null,
    groups: Number.isFinite(m?.groups) ? m.groups : null,
    scanned: Number.isFinite(m?.scanned) ? m.scanned : null,
    lolIntervalMin: Number.isFinite(m?.lolIntervalMin) ? m.lolIntervalMin : null,
    slotIntervalMin: Number.isFinite(m?.slotIntervalMin) ? m.slotIntervalMin : null,
    nextLolInSec: Number.isFinite(m?.nextLolAt) ? Math.max(0, Math.round((m.nextLolAt - now) / 1000)) : null,
    nextScanInSec: Number.isFinite(m?.nextScanAt) ? Math.max(0, Math.round((m.nextScanAt - now) / 1000)) : null,
    lastRunAgeSec: ageMs == null ? null : Math.round(ageMs / 1000), lastOkFetchAgeSec: okAgeMs == null ? null : Math.round(okAgeMs / 1000), failStreak,
    live, skip, diag: m?.diag || null,
    // למה לא נשלח בריצה האחרונה, במילה אחת. נבחר ונדחה = failed, לא
    // no-plane; ב-cooldown = cooldown; פגום בלבד = invalid, לא no-watch; נבחר ולא נשלח ולא
    // נדחה (SOS פעם-ביום/מרוץ/תקציב) = suppressed.
    lastReason: (m?.lastPushed || 0) > 0 ? "sent" : m?.diag?.failed > 0 ? "failed"
      : skip?.disabled > 0 ? "suspended"
      : skip?.quiet > 0 && live === 0 ? "quiet"
      : live === 0 && skip?.invalid > 0 && !(skip?.noWatch > 0) ? "invalid"
      : (m?.subs || 0) > 0 && live === 0 ? "no-watch"
      : m?.diag?.cooldown > 0 && !(m?.diag?.picked > 0) ? "cooldown"
      : m?.diag?.picked > 0 ? "suppressed" : live > 0 ? "no-plane" : "idle",
    authFault: !!m?.authFault, lastPushAgeSec: m?.lastPushAt ? Math.round((now - m.lastPushAt) / 1000) : null,
    pushToday: { ok: m?.pushOk || 0, ...(m?.pushErr || { auth: 0, bad: 0, transient: 0, gone: 0 }) },
    lastPushError, lastRejectAt: lastPushError ? lastPushError.at : null,
    lastRejectAgeSec: lastPushError ? Math.max(0, Math.round((now - lastPushError.at) / 1000)) : null,
    disabledUntil: Number.isFinite(m?.disabledUntil) && m.disabledUntil > now ? m.disabledUntil : null,
    // נתיב הנתונים (ממצא 5): כמה מהקבוצות שנסרקו היום הגיעו דרך
    // ה-fallback ולא ישירות. תלות מלאה ב-fallback נראית כאן, לא מוסתרת
    // מאחורי ok ירוק. מספרים בלבד, בלי כתובת/מפתח.
    via: (() => {
      const t = m?.viaToday && typeof m.viaToday === "object" ? m.viaToday : null;
      const direct = t?.direct || 0, fallback = t?.fallback || 0, rescue = t?.rescue || 0;
      const total = direct + fallback + rescue;
      return { last: m?.lastVia || null,
        // down = fi לא הגיע 5 ריצות רצופות (גם לא דרך Vercel); fallback-only = היום הכול דרך Vercel, תקין אבל תלוי בו
        fiPath: fiDown ? "down" : !direct && fallback ? "fallback-only" : "ok", fiDownStreak: m?.fiDownStreak || 0,
        lastAgeSec: Number.isFinite(m?.lastViaAt) ? Math.max(0, Math.round((now - m.lastViaAt) / 1000)) : null,
        today: { direct, fallback, rescue },
        fallbackShare: total ? Math.round(fallback / total * 100) / 100 : null,
        lastRun: m?.viaLastRun || null };
    })(),
    // המכסה היומית של adsb.lol: כמה קריאות lol היום (fi לא נספר, קצב בלבד)
    sourceToday: { used, daily, slowedRuns: m?.capHits || 0 } };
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
  he: { title: R + "El Al יעבור מעליך בעוד 3 דקות", body: [R + "עכשיו במרחק 22 ק\"מ · הסתכל לכיוון צפון", R + "Boeing 787-9 · גובה 3,200 מ' · 640 קמ\"ש", R + "\u2068Tel Aviv\u2069 ← \u2068London\u2069", R + "זו התראת בדיקה, ככה תיראה התראה אמיתית"].join("\n"), ...dirLang("he"), ...iconsFor("wide") },
  en: { title: "El Al passes over you in 3 minutes", body: ["22 km away now · Look north", "Boeing 787-9 · 3,200 m up · 640 km/h", "Tel Aviv → London", "This is a test. A real alert looks like this"].join("\n"), ...dirLang("en"), ...iconsFor("wide") }
};
// שעת השליחה כתובת בהתראה עצמה, עד השנייה: כך רואים בצילום של מסך הנעילה או של השעון כמה זמן היא הייתה בדרך
export function testNote(s, now) {
  const base = TEST[s?.lang] || TEST.he, he = base !== TEST.en, off = !validZone(s?.zone) && Number.isFinite(s?.tz) && s.tz !== 120 && s.tz !== 180 ? s.tz : null, zone = validZone(s?.zone) ? s.zone : off == null ? "Asia/Jerusalem" : "UTC"; // מנוי ישן בלי שם אזור: לפי ההפרש ששמור אצלו, כמו ב-localTime
  const at = new Intl.DateTimeFormat("en-GB", { timeZone: zone, hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }).format(now + (off || 0) * 60000);
  return { ...base, body: (he ? R + "בדיקה. נשלחה בשעה " : "Test. Sent at ") + at + "\n" + base.body, hex: "" };
}
export async function test(storage, endpoint, send = sendPush, now = Date.now(), token) {
  const id = await idOf(String(endpoint || ""));
  // claim סריאלי של חלון הבדיקה (ממצא 8): שתי בדיקות במקביל לא עוברות שתיהן
  const claim = await mutate(storage, async () => {
    const s = await storage.get("sub:" + id);
    if (!s) return { error: "not subscribed" };
    if (!(await tokenOk(s, token))) return { error: "bad token" };
    const last = (await storage.get("test:" + id)) || 0;
    if (now - last < 20000) return { error: "too soon" };
    await storage.put("test:" + id, now);
    return { s };
  });
  if (claim.error) return claim;
  const s = claim.s;
  const status = await sendAndNote(storage, send, s, { ...TEST[s.lang] || TEST.he, hex: "" }, await vapid(storage), 600, now); // בדיקת מסך סגור: TTL קצר נמחק ב-Doze ונראה ככשל
  if (status === 404 || status === 410) { await mutate(storage, () => deleteSubDerived(storage, id, s.endpoint)); return { error: "gone", status }; }
  if (status === 400) await noteBadFail(storage, "sub:" + id, now);
  if (status === 401 || status === 403) await noteAuthFail(storage, "sub:" + id, status, now);
  if (status >= 200 && status < 300) await notePushOk(storage, "sub:" + id, now); // הצלחה מנקה שגיאה/השעיה
  return status >= 200 && status < 300 ? { ok: true } : { error: "push failed", status };
}

// בדיקה מושהית: ההתראה יוצאת אחרי כמה שניות, כדי שאפשר יהיה לסגור את האפליקציה ולראות איך היא נראית.
// התראת בדיקה שהמנהל שולח למשתמש אחד (2.49, שיפור 21): פעם ב-10 דקות לכל היותר, בשפה שלו, ובלי טקסט חופשי
const ADMIN_TEST = {
  he: { title: "🔔 בדיקת התראות", body: "\u200Fבדקנו שההתראות של השמיים מעלינו מגיעות אליך. אין צורך לעשות כלום.", ...dirLang("he"), ...iconsFor("wide") },
  en: { title: "🔔 Alert check", body: "We checked that Sky Above alerts reach you. Nothing to do.", ...dirLang("en"), ...iconsFor("wide") }
};
export async function adminTest(storage, id8, send = sendPush, now = Date.now()) {
  if (typeof id8 !== "string" || !/^[0-9a-f]{8}$/.test(id8)) return { error: "bad" };
  const k = [...(await storage.list({ prefix: "sub:" + id8 })).keys()][0]; if (!k) return { error: "not found" };
  const id = k.slice(4);
  const s = await mutate(storage, async () => {
    const cur = await storage.get(k), last = (await storage.get("atest:" + id)) || 0;
    if (!validSub(cur)) return null;
    if (now - last < 600000) return "soon";
    await storage.put("atest:" + id, now); return cur;
  });
  if (!s) return { error: "not found" }; if (s === "soon") return { error: "too soon" };
  const status = await sendAndNote(storage, send, s, { ...ADMIN_TEST[s.lang] || ADMIN_TEST.he, hex: "", tag: "admin-test" }, await vapid(storage), 3600, now);
  if (status === 404 || status === 410) { await mutate(storage, () => deleteSubDerived(storage, id, s.endpoint)); return { error: "gone" }; }
  if (status === 400) await noteBadFail(storage, k, now);
  if (status === 401 || status === 403) await noteAuthFail(storage, k, status, now);
  if (status >= 200 && status < 300) { await notePushOk(storage, k, now); return { ok: true }; }
  return { error: "push failed", status };
}
export const TEST_DELAY = 10000;
export async function queueTest(storage, endpoint, now = Date.now(), delay = TEST_DELAY, token) {
  const id = await idOf(String(endpoint || ""));
  return mutate(storage, async () => {
  const sub = await storage.get("sub:" + id);
  if (!sub) return { error: "not subscribed" };
  if (!(await tokenOk(sub, token))) return { error: "bad token" };
  const last = (await storage.get("test:" + id)) || 0;
  if (now - last < 20000) return { error: "too soon" };
  await storage.put("test:" + id, now);
  await storage.put("testq:" + id, now + delay);
  return { ok: true, at: now + delay };
  });
}
// שולח את הבדיקות שהגיע זמנן. מחזיר את הזמן של הבדיקה הבאה שעוד מחכה, או null.
export async function flushTests(storage, send = sendPush, now = Date.now()) {
  let next = null;
  const later = at => { next = next == null ? at : Math.min(next, at); };
  const deliver = async (id, payload) => {
    const s = await storage.get("sub:" + id);
    if (!validSub(s)) return 410;
    const status = await sendAndNote(storage, send, s, payload(s), await vapid(storage), 300, now); // שלב מתוזמן: 60 שניות נמחק ב-Doze
    if (status === 404 || status === 410) await mutate(storage, () => deleteSubDerived(storage, id, s.endpoint));
    // הצלחת בדיקה מושהית/שלב מנקה שגיאה/השעיה ומעדכנת lastPushAt, כמו בריצה
    if (status >= 200 && status < 300) await notePushOk(storage, "sub:" + id, now);
    return status;
  };
  for (const [k, at] of await storage.list({ prefix: "testq:" })) {
    if (!Number.isFinite(at)) { await storage.delete(k); continue; }
    if (at > now) { later(at); continue; }
    // claim סריאלי (ממצא 8): שני flush במקביל — רק אחד מוחק ושולח
    const claimed = await mutate(storage, async () => {
      const curAt = await storage.get(k);
      if (!Number.isFinite(curAt) || curAt > now) return false;
      await storage.delete(k); return true;
    });
    if (!claimed) continue;
    const st = await deliver(k.slice(6), s => testNote(s, Date.now()));
    console.log(JSON.stringify({ event: "push-test", status: st, late: Math.max(0, Date.now() - at) })); // בלי מזהה: כדי להשוות את שעת השליחה לצילום מסך
    if (st === 400) await noteBadFail(storage, "sub:" + k.slice(6), now);
    if (st === 401 || st === 403) await noteAuthFail(storage, "sub:" + k.slice(6), st, now);
  }
  // התראות "ממש מעליך" שתוזמנו לרגע שבו המטוס הכי קרוב.
  // לא מוחקים לפני השליחה: דוחים בדקה כסימון "בשליחה", ובכשל חולף מנסים עוד פעם אחת.
  for (const [k, v] of await storage.list({ prefix: "q:" })) {
    if (!v || typeof v !== "object" || !Number.isFinite(v.at) || !v.p) { await storage.delete(k); continue; }
    if (v.at > now) { later(v.at); continue; }
    const due = v.due || v.at;
    if (now - due > 180000) { await storage.delete(k); continue; } // התפספס יותר מדי, כבר לא רלוונטי
    const parts = k.split(":"), sid = parts[1], qhex = parts.length >= 5 ? parts[3] : parts[2], cur = await storage.get("sub:" + sid);
    // התראה שנייה עוברת את אותם כללים כמו הראשונה: מנוי שכבה, השהה או נכנס לשעות שקט לא מקבל אותה.
    // וגם: הסוג עדיין נבחר, המנוי לא זז, ועדיין ביקש התראה מראש. התקרה כבר נספרה בשלב הראשון.
    // שעות שקט לא מוחקות שלב של טיסה במעקב/מצוקה (ממצא 10): אותן קטגוריות
    // שעוברות שקט בשלב הראשון (pick) עוברות גם בשלב המתוזמן. רשומה ותיקה
    // בלי cat נחסמת בשקט כמו קודם.
    const qCat = v.cat || v.p?.ctx?.cat;
    if (!validSub(cur) || !hasWatch(cur) || (cur.disabledUntil && now < cur.disabledUntil)
      || (inQuiet(cur, now) && qCat !== "flight" && qCat !== "sos")
      || !queuedStillWanted(cur, v, qhex, now)) {
      await storage.delete(k);
      // שלב שנמחק לא חוסם התראה חדשה על אותו מטוס ב-cooldown של שלב שלא נשלח
      const sk = "sent:" + parts.slice(1, -1).join(":");
      await storage.delete(sk); sentMem.get(storage)?.map.delete(sk);
      continue;
    }
    // שלב מתוזמן רק כשהמטוס נראה בסריקה האחרונה (בהפסקת נתונים הוא כבר לא בהכרח שם, ממצא 44),
    // ו"מעליך עכשיו" בפנייה רק על חיזוי מ-20 השניות האחרונות (ממצא 45)
    const seenAt = await posSeenAt(storage, qhex, now); // מהזיכרון: האחסון מתעדכן כל 10 דקות
    if (now - seenAt > SEEN_MS) {
      await storage.delete(k);
      // מטוס שנעלם לפני השלב הבא: ההתראה הבאה עליו כשיחזור לא נחסמת בהמתנה (ממצא 22)
      if (k.endsWith(":t60")) {
        const sk = "sent:" + parts.slice(1, -1).join(":");
        await storage.delete(sk); sentMem.get(storage)?.map.delete(sk);
      }
      continue;
    }
    if (k.endsWith(":over") && v.turn && now - (v.rAt || 0) > TURN_FRESH_MS) { await storage.delete(k); continue; }
    // claim סריאלי של השלב (ממצא 8): קוראים מחדש בתוך הנעילה, ורק מי
    // שהעלה את tries שולח. flush שני רואה at עתידי ומדלג, בלי כפילות.
    const claim = await mutate(storage, async () => {
      const curV = await storage.get(k);
      if (!curV || typeof curV !== "object" || !Number.isFinite(curV.at) || curV.at > now || !curV.p) return null;
      if (!validSub(await storage.get("sub:" + sid))) { await storage.delete(k); return null; }
      const tries = (curV.tries || 0) + 1;
      await storage.put(k, { ...curV, due: curV.due || curV.at, at: now + 60000, tries });
      return { v: curV, tries };
    });
    if (!claim) continue;
    const status = await deliver(sid, () => claim.v.p);
    if (status === 400) await noteBadFail(storage, "sub:" + sid, now);
    if (status === 401 || status === 403) await noteAuthFail(storage, "sub:" + sid, status, now);
    if ((status >= 200 && status < 300) || status === 400 || status === 404 || status === 410 || status === 401 || status === 403 || claim.tries >= 2)
      await mutate(storage, async () => { // מוחקים רק את ה-claim שלנו, לא רשומה שהתחדשה בינתיים
        const curV = await storage.get(k);
        if (curV && curV.tries === claim.tries) await storage.delete(k);
      }); // 400 לא יתוקן בניסיון חוזר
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

// גיבוי למנהל: מפתחות הפוש וכל המנויים בקובץ אחד. בלי המפתחות האלה כל המשתמשים יצטרכו להפעיל התראות מחדש.
// גם התגובות, ומזהי קבוצות החברים בלי השמות והניקוד: אחרי שחזור כל טלפון מסנכרן את שלו לקבוצה הקיימת.
// כרטיסי שימוש ומכשירי טביעת אצבע נשארים בחוץ בכוונה (OPS.md).
// מקומות שמורים (שם+מיקום) לא יוצאים בגיבוי: הם נמחקים בשרת בכיבוי/מחיקה, ועותק בקובץ היה שורד את המחיקה.
// השחזור מקבל בקשה עד RESTORE_MAX. המנויים והמפתח תמיד נכנסים, ואחריהם קבוצות ותגובות מהחדשה לישנה כל עוד יש מקום:
// הצפה של תגובות ארוכות לא יכולה להפוך את הקובץ לכזה שאי אפשר לשחזר. left אומר כמה נשארו בחוץ
export const RESTORE_MAX = 1000000;
const sizeOf = x => new TextEncoder().encode(JSON.stringify(x)).length + 1;
const fit = (rows, room) => { let used = 0, n = 0; for (const r of rows) { used += sizeOf(r); if (used > room) break; n++; } return rows.slice(0, n); };
// המיקום בקובץ מעוגל לכ-1 ק"מ: הקובץ יוצא למנהל. אחרי שחזור הנקודה המדויקת חוזרת בפתיחה הבאה של האפליקציה
const km1 = n => Math.round(n * 100) / 100;
export async function backup(storage, now = Date.now()) {
  const subs = [...(await storage.list({ prefix: "sub:" })).values()].filter(validSub)
    .map(({ places, acc, ...rest }) => ({ ...rest, lat: km1(rest.lat), lon: km1(rest.lon), locExact: false }));
  const out = { app: "sky-above", kind: "push-backup", v: 1, at: now, vapid: await vapid(storage), subs,
    opsSettings: (await storage.get("ops:settings")) || null,
    adminSubs: [...(await storage.list({ prefix: "adminsub:" })).values()].filter(s => s && typeof s.endpoint === "string") };
  const allNotes = await listNotes(storage), allGroups = [...(await storage.list({ prefix: "grp:" }))].filter(([, g]) => g && now - (g.at || 0) <= GROUP_TTL && Object.keys(g.m || {}).length)
    .map(([k, g]) => [k.slice(4), g.at]).sort((a, b) => b[1] - a[1]);
  const room = RESTORE_MAX - 1000 - sizeOf(out), groups = fit(allGroups.slice(0, 5000), room), notes = fit(allNotes, room - sizeOf(groups));
  return { ...out, notes, groups, left: { notes: allNotes.length - notes.length, groups: allGroups.length - groups.length } };
}
// זוג VAPID מגיבוי תקין רק אם הציבורי הוא 0x04||x||y של הפרטי וגם d באמת
// חותם מול x/y (חתימה ובדיקה). זוג לא תואם היה דורס מפתחות טובים וכל
// הפושים היו נדחים בשקט (ממצא 8).
// מהגיבוי נשמרים רק שדות ה-JWK שצריך לחתימה. שדות נוספים (ext, key_ops,
// kid או כל דבר אחר שהקובץ נושא) לא נכנסים לאחסון ולא משפיעים על האימות.
const cleanJwk = jwk => jwk && typeof jwk === "object"
  ? { kty: jwk.kty, crv: jwk.crv, x: jwk.x, y: jwk.y, d: jwk.d } : null;
async function validVapidPair(v) {
  const jwk = cleanJwk(v && v.privateJwk);
  if (!v || typeof v.publicKey !== "string" || !jwk || typeof jwk !== "object"
    || jwk.kty !== "EC" || jwk.crv !== "P-256"
    || typeof jwk.x !== "string" || typeof jwk.y !== "string" || typeof jwk.d !== "string") return false;
  try {
    const x = unb64u(jwk.x), y = unb64u(jwk.y), d = unb64u(jwk.d);
    if (x.length !== 32 || y.length !== 32 || d.length !== 32) return false;
    const pub = new Uint8Array(65); pub[0] = 4; pub.set(x, 1); pub.set(y, 33);
    if (b64u(pub) !== v.publicKey) return false;
    const alg = { name: "ECDSA", namedCurve: "P-256" };
    const priv = await crypto.subtle.importKey("jwk", jwk, alg, false, ["sign"]);
    const pubKey = await crypto.subtle.importKey("jwk", { kty: "EC", crv: "P-256", x: jwk.x, y: jwk.y }, alg, false, ["verify"]);
    const msg = new TextEncoder().encode("sky-above restore vapid check");
    const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, priv, msg);
    return await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, pubKey, sig, msg);
  } catch { return false; }
}
// שחזור מקובץ גיבוי (ממצא 8): קודם מאמתים את זוג ה-VAPID — גיבוי פגום
// נדחה בלי לגעת במצב הקיים. אחר כך שומרים גיבוי-לפני (preRestore, בלי
// מקומות שמורים, כמו בגיבוי שיוצא), ורק אז דורסים מפתחות. כל מנוי עובר
// את אותה ולידציה כמו הרשמה (clean: allowlist של שירותי פוש בלי
// port/credentials, מפתחות, מיקום, מקומות רב-מיקומים), הסך לא עובר
// MAX_SUBS, ולא מוחקים מנויים שכבר קיימים. שדות היסטוריה מוכרים נשמרים
// (tokenHash, מונים, meta נקי) בתוך גבולות שפויים; מצב דחייה/השהיה ישן
// לא חוזר — תחת המפתחות המשוחזרים מתחילים נקי, והסנכרון הבא מאמת כמו תמיד.
// שחזור חוזר של אותו קובץ לא דורס את preRestore במצב שאחרי השחזור הראשון:
// כשהמפתח הנכנס זהה לנוכחי וכבר יש snapshot, הוא נשאר כמו שהוא.
async function restoreInner(storage, data, now = Date.now()) {
  if (!data || data.kind !== "push-backup" || !Array.isArray(data.subs)
    || !(await validVapidPair(data.vapid))) return { error: "bad backup" };
  const existing = await storage.list({ prefix: "sub:" });
  const cur = await vapid(storage);
  const pre0 = await storage.get("preRestore");
  const keepPre = cur.publicKey === data.vapid.publicKey && !!(pre0 && Number.isFinite(pre0.at) && now - pre0.at <= PRE_RESTORE_TTL);
  if (!keepPre) await storage.put("preRestore", { at: now, vapid: cur,
    subs: [...existing.values()].filter(validSub).map(({ places, acc, ...rest }) => ({ ...rest, lat: km1(rest.lat), lon: km1(rest.lon) })),
    opsSettings: (await storage.get("ops:settings")) || null,
    adminSubs: [...(await storage.list({ prefix: "adminsub:" })).values()] });
  await storage.put("vapid", { publicKey: data.vapid.publicKey, privateJwk: cleanJwk(data.vapid.privateJwk) });
  // חותמות היסטוריה מהקובץ הן קלט לא אמין: רק [0, now+5min] (כמו סבילות
  // השעון של locAt). עתיד רחוק היה הופך מנוי לבן-אלמוות מול ניקוי ה-stale,
  // ושלילי שובר תצוגת גיל. מחוץ לטווח — השדה נזרק, לא מומצא.
  const histAt = v => Number.isFinite(v) && v >= 0 && v <= now + 300000 ? v : null;
  let added = 0, rejected = 0, skipped = 0, total = existing.size;
  const live = new Set([...existing.values()].map(s => s?.tokenHash).filter(Boolean));
  // מהחדשה לישנה: מכמה רשומות של אותו מכשיר (כתובת שהוחלפה) חוזרת רק האחרונה
  for (const s of [...data.subs].sort((a, b) => (histAt(b?.updated) ?? 0) - (histAt(a?.updated) ?? 0))) {
    const c = s && typeof s === "object" ? clean({ ...s, sub: { endpoint: s.endpoint, keys: s.keys } }, now) : { error: 1 };
    if (c.error) { rejected++; continue; }
    const key = "sub:" + await idOf(c.sub.endpoint);
    if (await storage.get(key)) { skipped++; continue; }
    // נמחק אחרי שהרשומה שבקובץ עודכנה, או שהמכשיר כבר רשום עם כתובת חדשה
    const seen = histAt(s.updated) ?? 0;
    if (await storage.get("gone:" + key.slice(4)) >= seen || await storage.get("gone:t" + s.tokenHash) >= seen || (s.tokenHash && live.has(s.tokenHash))) { skipped++; continue; }
    if (total >= maxSubs) { // מתים מפנים מקום גם בשחזור, התקרה לא עולה (ממצא 7)
      await evictDeadSubs(storage, existing, now, total - existing.size + 1);
      total = existing.size + added;
    }
    if (total >= maxSubs) { rejected++; continue; }
    const keep = {};
    if (typeof s.tokenHash === "string" && /^[0-9a-f]{64}$/.test(s.tokenHash)) keep.tokenHash = s.tokenHash;
    if (histAt(s.created) != null) keep.created = s.created;
    if (Number.isFinite(s.pushCount) && s.pushCount >= 0) keep.pushCount = Math.floor(s.pushCount);
    for (const f of ["lastPushAt", "lastOkPushAt"])
      if (histAt(s[f]) != null) keep[f] = s[f];
    if (isUnverified(s)) keep.unv = keep.unvAt = now; // זמני נשאר זמני, והיממה שלו מתחילה מהשחזור
    if (!c.sub.locAt && histAt(s.locAt) != null) keep.locAt = s.locAt; // גיל מיקום כן, לא מתאפס לשחזור
    const m = cleanMeta(s.meta, histAt(s.meta?.at) ?? now);
    if (m) keep.meta = m;
    if (s.lastAlert && typeof s.lastAlert === "object" && histAt(s.lastAlert.at) != null)
      keep.lastAlert = { at: s.lastAlert.at, cat: String(s.lastAlert.cat || "").slice(0, 20), call: String(s.lastAlert.call || "").slice(0, 16) };
    await storage.put(key, { ...c.sub, ...keep, updated: histAt(s.updated) ?? now });
    if (keep.tokenHash) live.add(keep.tokenHash);
    added++; total++;
  }
  // תגובות וקבוצות: רק מה שחסר ועוד לא פג. קובץ ישן בלי השדות האלה משוחזר כמו קודם
  let notes = 0, groups = 0;
  for (const n of Array.isArray(data.notes) ? data.notes.slice(0, 1000) : []) if (await restoreNote(storage, n, now)) notes++;
  for (const g of Array.isArray(data.groups) ? data.groups.slice(0, 5000) : []) if (await restoreGroup(storage, g, now)) groups++;
  if (data.opsSettings && typeof data.opsSettings === "object" && !Array.isArray(data.opsSettings)) {
    const o = data.opsSettings, cleanOps = { notify: {} };
    for (const k of ["pushOn", "newSubs", "feedbackOpen", "aiCheck"]) if (typeof o[k] === "boolean") cleanOps[k] = o[k];
    for (const k of ["feedback", "fault", "quota", "usage"]) if (["now", "daily", "off"].includes(o.notify?.[k])) cleanOps.notify[k] = o.notify[k];
    if (Number.isFinite(o.resumedAt) && o.resumedAt <= now) cleanOps.resumedAt = o.resumedAt;
    await storage.put("ops:settings", cleanOps);
  }
  let adminSubs = 0;
  const adminId = async ep => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode("admin:" + ep)))].slice(0, 12).map(b => b.toString(16).padStart(2, "0")).join("");
  const existingAdmin = await storage.list({ prefix: "adminsub:" });
  for (const s of Array.isArray(data.adminSubs) ? data.adminSubs.slice(0, 20) : []) {
    const c = s && typeof s === "object" ? clean({ sub: { endpoint: s.endpoint, keys: s.keys }, lat: 0, lon: 0 }, now) : { error: 1 };
    if (c.error) continue;
    const k = "adminsub:" + await adminId(c.sub.endpoint);
    if (!existingAdmin.has(k) && existingAdmin.size + adminSubs >= 5) continue;
    await storage.put(k, { endpoint: c.sub.endpoint, keys: c.sub.keys, at: now }); adminSubs++;
  }
  return { ok: true, added, rejected, skipped, notes, groups, adminSubs, preRestoreSaved: !keepPre };
}
export const restore = (storage, data, now = Date.now()) => mutate(storage, () => restoreInner(storage, data, now));
// שחזור המצב שלפני השחזור האחרון (preRestore) בלי עריכת אחסון ידנית.
export const restorePre = (storage, now = Date.now()) => mutate(storage, async () => {
  const pre = await storage.get("preRestore");
  if (!pre || !Number.isFinite(pre.at) || now - pre.at > PRE_RESTORE_TTL) return { error: "no preRestore" };
  const r = await restoreInner(storage, { kind: "push-backup", vapid: pre.vapid, subs: pre.subs || [], opsSettings: pre.opsSettings, adminSubs: pre.adminSubs }, now);
  if (r.ok) await storage.delete("preRestore"); // חזרה אחת, לא toggle
  return r;
});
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
