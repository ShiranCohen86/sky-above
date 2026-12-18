// השמיים מעלינו - החלטה אילו מטוסים שווים התראה למשתמש, באותו חישוב שהאפליקציה עושה.
import "./win.mjs";
import "../cats.js";
import "../data.js";

const { ACINFO, TYPES, CATS, AIRLINES_EN } = globalThis;
export const CAT_IDS = CATS.map(c => c.id);

const TXT = {
  he: { lt1: "פחות מדקה", m1: "דקה", mN: "{n} דקות", in: "בעוד {t}", now: "עכשיו", over: "ממש מעליך עכשיו", body: "{call} עכשיו במרחק {km} ק\"מ ממך, יעבור במרחק כ-{near} ק\"מ ממך", reason: "קטגוריה: {c}", look: "הסתכל לכיוון {d}", dirs: ["צפון", "צפון-מזרח", "מזרח", "דרום-מזרח", "דרום", "דרום-מערב", "מערב", "צפון-מערב"], alt: "גובה {m} מ', {kmh} קמ\"ש", from: "מ: {p}", to: "אל: {p}", aircraft: "מטוס" },
  en: { lt1: "under a minute", m1: "1 minute", mN: "{n} minutes", in: "in {t}", now: "now", over: "right above you now", body: "{call} is {km} km away now, will pass about {near} km from you", reason: "Category: {c}", look: "Look {d}", dirs: ["north", "northeast", "east", "southeast", "south", "southwest", "west", "northwest"], alt: "{m} m up, {kmh} km/h", from: "From: {p}", to: "To: {p}", aircraft: "Aircraft" }
};
const tt = (lang, k, v = {}) => (TXT[lang] || TXT.he)[k].replace(/\{(\w+)\}/g, (_, x) => v[x] ?? "");
const mins = (lang, s) => s < 60 ? tt(lang, "lt1") : s < 120 ? tt(lang, "m1") : tt(lang, "mN", { n: Math.round(s / 60) });
const title = s => s ? s.toLowerCase().replace(/\b\w/g, c => c.toUpperCase()) : "";

function infoFor(a) {
  const i = ACINFO[a.t];
  if (i) return i;
  // מטוס לא מוכר אינו "מטוס נוסעים רגיל" כברירת מחדל: בלי סוג/קטגוריה ידועים הוא לא יתאים לאף קטגוריית סוג
  const c = { A1: "small", A2: "biz", A3: "narrow", A4: "narrow", A5: "wide", A6: "fighter", A7: "heli" }[a.category] || null;
  return { n: TYPES[a.t] || a.t, en: TYPES[a.t] || title(a.desc) || a.t, e: 0, c };
}

// מטוס אחד ביחס למיקום של המשתמש: מרחק, ומתי ובאיזה מרחק יעבור הכי קרוב
export function plane(a, me, now = Date.now()) {
  // מיקום ישן מדי לא שווה התראה: המטוס כבר מזמן לא שם
  if (!a || a.lat == null || a.lon == null || a.alt_baro === "ground" || (a.seen_pos ?? 0) > 60) return null;
  const call = (a.flight || "").trim();
  const p = {
    hex: a.hex, call, reg: a.r || "", t: a.t || "", desc: title(a.desc), pre: call.slice(0, 3), mil: !!(a.dbFlags & 1), info: infoFor(a),
    track: a.track ?? a.true_heading ?? 0, trackKnown: typeof (a.track ?? a.true_heading) === "number", kmh: (a.gs || 0) * 1.852, gsKnown: typeof a.gs === "number",
    altM: typeof a.alt_baro === "number" ? a.alt_baro * .3048 : typeof a.alt_geom === "number" ? a.alt_geom * .3048 : null // גובה חסר אינו גובה 0
  };
  const KX = Math.max(5, 111.32 * Math.cos(me[0] * Math.PI / 180));
  const KY = 111.13292 - 0.55982 * Math.cos(2 * me[0] * Math.PI / 180) + 0.00117 * Math.cos(4 * me[0] * Math.PI / 180);
  // כיוון או מהירות חסרים אינם צפון/0: בלי שניהם אין חיזוי מסלול, רק מרחק נוכחי
  p.motionKnown = p.trackKnown && p.gsKnown;
  const v = p.motionKnown ? p.kmh / 3600 : 0, ang = p.track * Math.PI / 180, vx = v * Math.sin(ang), vy = v * Math.cos(ang);
  const age = Math.min(a.seen_pos || 0, 40); // המטוס המשיך לטוס מאז הדיווח
  const x = (((a.lon - me[1] + 540) % 360) - 180) * KX + vx * age, y = (a.lat - me[0]) * KY + vy * age;
  p.km = Math.hypot(x, y);
  const vv = vx * vx + vy * vy, tc = vv > 0 ? -(x * vx + y * vy) / vv : 0;
  p.cpaT = p.motionKnown ? tc : -1; p.cpaKm = tc > 0 ? Math.hypot(x + vx * tc, y + vy * tc) : p.km;
  p.bearing = (Math.atan2(x, y) * 180 / Math.PI + 360) % 360; // לאיזה כיוון בשמיים להסתכל
  p.cats = CATS.filter(c => c.t(p)).map(c => c.id);
  return p;
}

// שורות המקור והיעד בהתראה, לפי מה שהשרת מצא למספר הטיסה
export function routeLines(lang, r) {
  if (!r || !r.from || !r.to) return [];
  const pl = a => [a.city || a.name, a.country].filter(Boolean).join(", ") + (a.iata || a.icao ? ` (${a.iata || a.icao})` : "");
  return [tt(lang, "from", { p: pl(r.from) }), tt(lang, "to", { p: pl(r.to) })];
}

// אילו התראות לשלוח למנוי: { hex, payload }. sentAt(hex) מחזיר מתי נשלחה התראה אחרונה על המטוס הזה (או 0)
export function pick(sub, list, sentAt, now = Date.now()) {
  const out = [], me = [sub.lat, sub.lon], lead = sub.lead * 60, lang = sub.lang;
  for (const a of Array.isArray(list) ? list : []) {
    let p;
    try { p = plane(a, me, now); } catch { continue; } // רשומה אחת פגומה לא עוצרת את כל ההתראות
    if (!p) continue;
    const cat = CATS.find(c => p.cats.includes(c.id) && sub.alerts.includes(c.id) && c.id !== "over") || (sub.alerts.includes("over") && p.cats.includes("over") ? CATS.find(c => c.id === "over") : null);
    if (!cat) continue;
    const last = sentAt(p.hex);
    // מטוס איטי או מסוק מרחף שנשאר קרוב לא מתריע שוב ושוב: שעתיים שקט במקום 20 דקות
    const cooldown = (p.gsKnown && p.kmh < 200 ? 120 : 20) * 60000;
    if (now - last < cooldown) continue;
    const soon = p.motionKnown && p.cpaT > 0 && p.cpaT <= lead && p.cpaKm <= sub.near, overhead = p.km <= sub.near; // כבר בתוך רדיוס ההתראה: מתריעים עכשיו, גם אם נקודת המעבר עוד בעוד יותר מה-lead
    if (!soon && !(overhead && now - last >= cooldown)) continue;
    const name = p.info.en || p.desc || p.t || tt(lang, "aircraft"); // דגם תמיד באנגלית
    const when = soon ? tt(lang, "in", { t: mins(lang, p.cpaT) }) : tt(lang, "now");
    // שם חברת התעופה במקום מספר הטיסה, כשהוא ידוע
    const al = AIRLINES_EN[p.pre]; // שם חברה תמיד באנגלית
    const label = al || p.call || p.reg || String(p.hex).toUpperCase();
    const n = x => Math.round(x).toLocaleString("en-US");
    const passKm = Math.max(1, Math.round(soon ? p.cpaKm : p.km)); // מרחק המעבר האמיתי, לא התקרה
    const look = p.km >= 2 ? " · " + tt(lang, "look", { d: (TXT[lang] || TXT.he).dirs[Math.round(p.bearing / 45) % 8] }) : "";
    const lines = [tt(lang, "body", { call: label, km: Math.round(p.km), near: passKm }), tt(lang, "reason", { c: lang === "en" ? cat.en : cat.name }) + look];
    const overLines = [tt(lang, "body", { call: label, km: passKm, near: passKm }), tt(lang, "reason", { c: lang === "en" ? cat.en : cat.name })];
    if (p.altM > 0 && p.gsKnown) lines.push(tt(lang, "alt", { m: n(p.altM), kmh: n(p.kmh) }));
    out.push({ hex: p.hex, call: p.call, named: !!al, label, order: soon ? p.cpaT : 0, overTitle: `${name} · ${tt(lang, "over")}`, overBody: overLines.join("\n"), payload: { title: `${name} · ${when}`, body: lines.join("\n"), hex: p.hex, ctx: { hex: p.hex, name: label, type: name, cat: cat.id, at: now, km: Math.round(p.km * 10) / 10, cpaKm: passKm, bearing: Math.round(p.bearing) } } });
  }
  return out.sort((a, b) => a.order - b.order).slice(0, 3);
}
