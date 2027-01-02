// השמיים מעלינו - החלטה אילו מטוסים שווים התראה למשתמש, באותו חישוב שהאפליקציה עושה.
import { offsetKm, bearingOf } from "./geo.mjs";
import "./win.mjs";
import "../cats.js";
import "../cats2.js";
import "../data.js";

const { ACINFO, TYPES, CATS, AIRLINES_EN, sosOf, SOS_KM, matchFlight, FLIGHT_CAT, flightNorm, FLIGHTS_MAX, alertCooldownMin, alertStageDue, lookUpOf, cleanHexes, cpaOf, pathOf, alertableOf, landSec } = globalThis;
export const CAT_IDS = CATS.map(c => c.id);

const TXT = {
  he: { lt1: "פחות מדקה", m1: "דקה", mN: "{n} דקות", in: "בעוד {t}", now: "עכשיו", aircraft: "מטוס", dirs: ["צפון", "צפון-מזרח", "מזרח", "דרום-מזרח", "דרום", "דרום-מערב", "מערב", "צפון-מערב"],
    // התראה ידידותית: כותרת אחת שאומרת מה קורה, ושורות קצרות. סימן RLM בתחילת שורה שומר על כיוון עברי גם כשהיא מתחילה בשם באנגלית
    overNow: "{call} מעליך ממש עכשיו", passOver: "{call} יעבור מעליך {when}", passMay: "{call} עשוי לעבור לידך {when}", passNear: "{call} יעבור כ-{d} ק\"מ ממך {when}", nowNear: "{call} עובר עכשיו כ-{d} ק\"מ ממך", closest: "{call} הכי קרוב אליך עכשיו, כ-{d} ק\"מ",
    dist: "עכשיו במרחק {km} ק\"מ", look: "הסתכל לכיוון {d}", up_low: "נמוך, קרוב לאופק", up_mid: "בערך באמצע השמיים", up_high: "גבוה, כמעט מעליך", alt: "גובה {m} מ' · {kmh} קמ\"ש", reason: "בחרת: {c}", route: "\u2068{a}\u2069 ← \u2068{b}\u2069",
    myLoc: "המיקום שלי", disputedPos: "המיקום לא ודאי: המקורות חלוקים", batchMore: "גם בדרך אליך: {list}", followed: "עקבת אחרי טיסה {f}", followedPlane: "ביקשת התראה על המטוס הזה", sos_general: "🆘 משדר קוד חירום (7700)", sos_radio: "🆘 משדר שאין לו קשר רדיו (7600)", sos_hijack: "🆘 משדר קוד מצב חירום (7500)",
    myFlight: "הטיסה שעקבת אחריה, {f}", myPlane: "המטוס שעקבת אחריו, {f}", f_overNow: "{who}: מעליך ממש עכשיו", f_passOver: "{who}: מעליך {when}", f_passMay: "{who}: אולי לידך {when}", f_passNear: "{who}: {when}, במרחק כ-{d} ק\"מ", f_nowNear: "{who}: כ-{d} ק\"מ ממך עכשיו", f_closest: "{who}: בנקודה הקרובה אליך, כ-{d} ק\"מ" },
  en: { lt1: "under a minute", m1: "1 minute", mN: "{n} minutes", in: "in {t}", now: "now", aircraft: "Aircraft", dirs: ["north", "northeast", "east", "southeast", "south", "southwest", "west", "northwest"],
    overNow: "{call} is right above you now", passOver: "{call} passes over you {when}", passMay: "{call} may pass near you {when}", passNear: "{call} passes about {d} km from you {when}", nowNear: "{call} is passing about {d} km from you now", closest: "{call} is closest to you now, about {d} km",
    dist: "{km} km away now", look: "Look {d}", up_low: "low, near the horizon", up_mid: "about halfway up the sky", up_high: "high, almost overhead", alt: "{m} m up · {kmh} km/h", reason: "You chose: {c}", route: "{a} → {b}",
    myLoc: "My location", disputedPos: "position uncertain: sources disagree", batchMore: "Also on the way: {list}", followed: "You follow flight {f}", followedPlane: "You asked for alerts on this plane", sos_general: "🆘 Squawking an emergency (7700)", sos_radio: "🆘 Squawking lost radio contact (7600)", sos_hijack: "🆘 Squawking an emergency code (7500)",
    myFlight: "The flight you follow, {f}", myPlane: "The plane you follow, {f}", f_overNow: "{who}: right above you now", f_passOver: "{who}: over you {when}", f_passMay: "{who}: may pass near you {when}", f_passNear: "{who}: about {d} km from you {when}", f_nowNear: "{who}: about {d} km from you now", f_closest: "{who}: closest to you now, about {d} km" }
};
const tt = (lang, k, v = {}) => (TXT[lang] || TXT.he)[k].replace(/\{(\w+)\}/g, (_, x) => v[x] ?? "");
// בעברית כל שורה פותחת בסימן כיוון מימין לשמאל (לא נראה), כדי ש-"El Al יעבור..." לא יוצג הפוך
export const batchLine = (lang, names) => tt(lang, "batchMore", { list: names.join(", ") });
export const rtl = (lang, s) => lang === "en" || !s ? s : "\u200F" + s;
// כיוון ושפה מפורשים להתראה: בלי dir=rtl אנדרואיד מיישר עברית לשמאל גם עם RLM בכל שורה
export const dirLang = lang => lang === "en" ? { dir: "ltr", lang: "en" } : { dir: "rtl", lang: "he" };
const lines = (lang, arr) => arr.filter(Boolean).map(x => rtl(lang, x)).join("\n");
// "מעליך" רק כשהמעבר באמת קרוב (עד 3 ק"מ), כמו באפליקציה
export const OVER_KM = globalThis.OVER_KM;
// צורת כלי הטיס לסמל ההתראה, כמו הצורה על המפה: icons/n-<shape>.png וסמל שורת המצב icons/b-<shape>.png
export const SHAPES = ["jet", "wide", "fighter", "prop", "heli"];
export const shapeOf = p => globalThis.alertShape(p); // אותו כלל כמו באפליקציה (cats.js)
export const iconsFor = shape => { const s = SHAPES.includes(shape) ? shape : "jet"; return { icon: `icons/n-${s}.png`, badge: `icons/b-${s}.png` }; };
const mins = (lang, s) => s < 60 ? tt(lang, "lt1") : s < 90 ? tt(lang, "m1") : tt(lang, "mN", { n: Math.round(s / 60) });
// "PILATUS PC-12/47E" -> "Pilatus PC-12/47E": מילה עם ספרה או מקף היא קוד דגם ונשארת באותיות גדולות
const title = s => s ? s.split(" ").map(w => /[\d\-/]/.test(w) ? w.toUpperCase() : w.toLowerCase().replace(/^\w/, c => c.toUpperCase())).join(" ") : "";

function infoFor(a) {
  const i = ACINFO[a.t];
  if (i) return i;
  // מטוס לא מוכר אינו "מטוס נוסעים רגיל" כברירת מחדל: בלי סוג/קטגוריה ידועים הוא לא יתאים לאף קטגוריית סוג
  const c = { A1: "small", A2: "biz", A3: "narrow", A4: "narrow", A5: "wide", A7: "heli" }[a.category] || null; // A6 ("ביצועים גבוהים") הוא גם מטוס מנהלים מהיר: בלי דגם מוכר לא קוראים לו קרב (PR 98)
  return { n: TYPES[a.t] || a.t, en: TYPES[a.t] || title(a.desc) || a.t, e: 0, c };
}

// מטוס אחד ביחס למיקום של המשתמש: מרחק, ומתי ובאיזה מרחק יעבור הכי קרוב
export function plane(a, me, now = Date.now()) {
  // מיקום ישן מדי לא שווה התראה: המטוס כבר מזמן לא שם
  if (!a || a.lat == null || a.lon == null || onGround(a) || (a.seen_pos ?? 0) > 60) return null;
  const call = (a.flight || "").trim();
  const p = {
    hex: a.hex, call, reg: a.r || "", t: a.t || "", desc: title(a.desc), pre: call.slice(0, 3), mil: !!(a.dbFlags & 1), info: infoFor(a),
    track: a.track ?? a.true_heading ?? 0, trackKnown: typeof (a.track ?? a.true_heading) === "number", kmh: (a.gs || 0) * 1.852, gsKnown: typeof a.gs === "number",
    altM: typeof a.alt_baro === "number" ? a.alt_baro * .3048 : typeof a.alt_geom === "number" ? a.alt_geom * .3048 : null, // גובה חסר אינו גובה 0
    sos: sosOf(a), rare: !!a.rare,
    vs: (a.baro_rate ?? a.geom_rate) == null ? null : (a.baro_rate ?? a.geom_rate) * .3048 / 60 // מטר לשנייה, לשלב הטיסה
  };
  // כיוון או מהירות חסרים אינם צפון/0: בלי שניהם אין חיזוי מסלול, רק מרחק נוכחי
  p.motionKnown = p.trackKnown && p.gsKnown;
  p.rate = Number.isFinite(a.track_rate) ? Math.max(-3, Math.min(3, a.track_rate)) : 0;
  const age = Math.max(0, Math.min(a.seen_pos || 0, globalThis.PREDICT_MAX_S || 60)); // המטוס המשיך לטוס מאז הדיווח, במסלול מתעקם (cats.js)
  const o = p.motionKnown ? pathOf(p.kmh, p.track, p.rate, age, 5).at(-1) : [0, 0];
  const [x0, y0] = offsetKm(a, { lat: me[0], lon: me[1] }), x = x0 + o[0], y = y0 + o[1];
  p.km = Math.hypot(x, y);
  const hdg = p.track + p.rate * (1 - Math.pow(.94, age)) / .061875;
  [p.cpaT, p.cpaKm, p.lands] = p.motionKnown ? cpaOf(x, y, p.kmh, hdg, p.rate * Math.pow(.94, age), (p.landS = landSec(a)) - age) : [-1, p.km]; // נוחת בדרך: אותו כלל ב-geom שב-app.js
  p.bearing = bearingOf(x, y); // לאיזה כיוון בשמיים להסתכל
  p.cats = CATS.filter(c => c.t(p)).map(c => c.id);
  return p;
}

// שורות המקור והיעד בהתראה, לפי מה שהשרת מצא למספר הטיסה
export function routeLines(lang, r) {
  if (!r || !r.from || !r.to) return [];
  const pl = a => a.city || a.name || a.iata || a.icao || "";
  const a = pl(r.from), b = pl(r.to);
  return a && b ? [rtl(lang, tt(lang, "route", { a, b }))] : [];
}

// אילו התראות לשלוח למנוי: { hex, payload }. sentAt(hex) מחזיר מתי נשלחה התראה אחרונה על המטוס הזה (או 0)
// loc: מיקום אחד להתראה ({ id, name, lat, lon }); בלי loc = המיקום החי/אחרון של המנוי
// diag (אופציונלי): מונה אבחון לשרת — מטוס שהיה נבחר אבל ב-cooldown נספר
// ב-diag.cooldown, כדי ש-health לא יגיד "אין מטוס" כשבעצם כבר התרענו עליו.
export const VIS_KM = 15; // טווח ראייה בעין למטוס נוסעים ביום בהיר, בקירוב
export function pick(sub, list, sentAt, now = Date.now(), loc = null, diag = null) {
  const out = [], me = loc ? [loc.lat, loc.lon] : [sub.lat, sub.lon], lead = sub.lead * 60, lang = sub.lang;
  const place = (loc && loc.name) || tt(lang, "myLoc");
  // 2.47, תיקון 21: שורת המקום רק כשיש למנוי יותר ממקום אחד (מקום שמור, או חי ועוד מקומות). עם מקום אחד "המיקום שלי" רק תופס שורה
  const many = (!!loc && loc.id !== "me") || (Array.isArray(sub.places) && sub.places.length > 0);
  const placeLine = many ? place : "";
  // סריקה 6, 47: מיקום חי לא מדויק (מעל 2 ק"מ) או ישן (מעל 3 ימים: מי שבבית לא מסנכרן כל שעה) לא מספיק כדי לומר "מעליך"; אומרים "כ-N ק"מ ממך"
  // מיקום ידני (sub.manual) לא מתיישן: המשתמש בחר אותו, ו"מעליך" נשאר נכון גם אחרי 3 ימים (סקירת סוכנים 2026-12-22, ממצא 1)
  const coarse = (!loc || loc.id === "me") && (sub.acc > 2000 || (!sub.manual && sub.locAt > 0 && now - sub.locAt > 3 * 864e5));
  for (const a of Array.isArray(list) ? list : []) {
    let p;
    try { p = plane(a, me, now); } catch { continue; } // רשומה אחת פגומה לא עוצרת את כל ההתראות
    if (!p || !p.sos && (a.seen_pos || 0) > Math.max(10, p.landS)) continue; // לפי הדיווח האחרון כבר נחת (לא במצוקה): אותו כלל ב-checkAlerts שבאפליקציה
    // טיסה שהמשתמש עוקב אחריה קודמת לכל קטגוריה
    // מטוס מסוים שעוקבים אחריו (hex) נחשב כמו טיסה שעוקבים אחריה
    const byFlight = matchFlight(p.call, sub.flights), byPlane = Array.isArray(sub.hexes) && sub.hexes.includes(String(p.hex).toLowerCase());
    const followed = byFlight || (byPlane ? (p.call || p.reg || String(p.hex).toUpperCase()) : "");
    // מיקום לא אמין (מחלוקת מקורות/קפיצה או ציון אמינות rel<40, cats.js): לא מתריעים על ניחוש.
    // מצוקה וטיסה או מטוס שעוקבים אחריהם כן, עם אזהרה, כמו באפליקציה.
    const unrel = !alertableOf(a);
    if (unrel && !p.sos && !followed) continue;
    // מועמדות לפי סדר עדיפות, אבל קטגוריה שנבחרה ראשונה לא בולעת קטגוריה
    // אחרת עם רדיוס גדול יותר: קרב ב-CPA 2.5 ק"מ עם near=2 וגם "מעליי"
    // (עד 3) חייב להתריע כ"מעליי", לא לשתוק (קבוצה A ממצא 1). בוחרים את
    // המועמדת הראשונה שבאמת מגיע לה שלב עכשיו, באותו סדר כמו קודם.
    const cands = followed ? [FLIGHT_CAT]
      : CATS.filter(c => p.cats.includes(c.id) && sub.alerts.includes(c.id));
    if (!cands.length) continue;
    if (sub.mute && sub.mute[p.hex] > now && !(p.sos && cands.some(c => c.id === "sos" || c.id === "flight"))) continue; // השתקה מההתראה (160); מצוקה עוברת
    const nearOf = c => c.id === "sos" || c.id === "flight" ? Math.max(sub.near, SOS_KM)
      : c.id === "over" ? Math.max(sub.near, OVER_KM) : sub.near;
    let cat = null, near = sub.near, stage = null;
    for (const c of cands) {
      if (sub.quietNow && c.id !== "sos" && c.id !== "flight") continue; // שעות שקט: רק מצוקה וטיסה במעקב
      const st = alertStageDue(p, lead, nearOf(c), []);
      // מתרחק בתוך הרדיוס המורחב בלבד לא שורף שלב (ממצא 17) — נבדק למועמדת
      if (st && nearOf(c) > sub.near && p.km > sub.near && p.motionKnown && p.cpaT <= 0) continue;
      if (st) { cat = c; near = nearOf(c); stage = st; break; }
    }
    if (!cat) continue;
    // 2.46, רעיון 7: "רק כשרואים בעין" — מטוס רחוק מדי באלכסון (מעבר ל-VIS_KM) לא מתריע. מצוקה וטיסה במעקב תמיד.
    // השרת לא יודע על עננים; האפליקציה הפתוחה מסננת גם לפי עננות
    if (sub.vis && cat.id !== "sos" && cat.id !== "flight" && Math.hypot(stage !== "over" && p.motionKnown ? p.cpaKm : p.km, (p.altM || 0) / 1000) > VIS_KM) continue;
    const last = sentAt(p.hex);
    const sosWanted = p.sos && (cat.id === "sos" || cat.id === "flight");
    const soon = !!stage && stage !== "over";
    // cooldown נבדק אחרי שהשלב באמת מגיע: אותה תוצאה, אבל diag.cooldown
    // סופר רק מטוס שהיה נשלח עכשיו אלמלא כבר התרענו עליו
    if (!sosWanted && now - last < alertCooldownMin(p.kmh, p.motionKnown) * 60000) { if (diag) diag.cooldown = (diag.cooldown || 0) + 1; continue; } // כלל משותף עם האפליקציה (cats.js)
    const name = p.info.en || p.desc || p.t || tt(lang, "aircraft"); // דגם תמיד באנגלית
    const when = soon ? tt(lang, "in", { t: mins(lang, p.cpaT) }) : tt(lang, "now");
    // שם חברת התעופה במקום מספר הטיסה, כשהוא ידוע
    const al = AIRLINES_EN[p.pre]; // שם חברה תמיד באנגלית
    const label = al || p.call || p.reg || (p.info.en && p.info.en !== p.t ? p.info.en : "") || String(p.hex).toUpperCase(); // 46: סוג המטוס לפני קוד hex
    const n = x => Math.round(x).toLocaleString("en-US");
    const passKm = Math.max(1, Math.round(soon ? p.cpaKm : p.km)); // מרחק המעבר האמיתי, לא התקרה
    const over = (soon && p.lands ? p.cpaKm : passKm) <= OVER_KM && !coarse; // נוחת 3.4 ק"מ ממך: לא "מעליך"
    // בפנייה החיזוי לא בטוח (67-75% שגויים ליד נתב"ג): "עשוי לעבור לידך" (ממצא 49)
    const turning = Math.abs(p.rate || 0) > 0.3;
    // SCAN-82: טיסה או מטוס שעוקבים אחריהם נאמרים ככאלה בכותרת, בכל השלבים. במצוקה הכותרת הרגילה
    const mine = cat.id === "flight" && !p.sos, who = mine ? tt(lang, byFlight ? "myFlight" : "myPlane", { f: byFlight || followed }) : "";
    const say = (k, v) => mine ? tt(lang, "f_" + k, { ...v, who }) : tt(lang, k, v);
    const head = soon ? say(turning ? "passMay" : over ? "passOver" : "passNear", { call: label, d: passKm, when }) : say(over ? "overNow" : "nowNear", { call: label, d: passKm });
    const up = lookUpOf(p.altM, p.km); // כמה גבוה להסתכל
    const look = p.km >= 2 ? tt(lang, "look", { d: (TXT[lang] || TXT.he).dirs[Math.round(p.bearing / 45) % 8] }) + (up ? ", " + tt(lang, "up_" + up) : "") : "";
    const kind = name + (p.altM > 0 && p.gsKnown ? " · " + tt(lang, "alt", { m: n(p.altM), kmh: n(p.kmh) }) : "");
    // טיסה שעוקבים אחריה שגם משדרת חירום: שתי הסיבות, כדי שהמצוקה לא תיעלם מההתראה
    const sosLine = p.sos ? tt(lang, "sos_" + p.sos) + (unrel ? " · " + tt(lang, "disputedPos") : "") : "";
    const reason = cat.id === "flight" ? [byFlight ? tt(lang, "followed", { f: p.call || followed }) : tt(lang, "followedPlane"), sosLine || (unrel ? tt(lang, "disputedPos") : "")]
      : cat.id === "sos" ? [sosLine]
      : [tt(lang, "reason", { c: lang === "en" ? cat.en : cat.name })];
    const where = soon && p.km >= 2 ? [tt(lang, "dist", { km: Math.round(p.km) }), look].join(" · ") : look;
    const shape = shapeOf(p);
    // מטוס במצוקה קודם, אחריו טיסה שעוקבים אחריה, ורק אז השאר: כך התראת חירום לא נחתכת בגבול השלוש
    const prio = p.sos && (cat.id === "sos" || cat.id === "flight") ? 0 : cat.id === "flight" ? 1 : 2;
    // שלבים נוספים שהשרת מתזמן: בדקה לפני, וכשממש מעליך. דקה או פחות מראש ומצוקה: בלי שלבים נוספים
    const queue = [];
    if (lead > 60 && cat.id !== "sos" && !p.sos && soon && p.motionKnown && p.kmh >= 50) {
      // ot: כותרת "מעליך עכשיו", כדי שהשרת יוכל להוסיף את השלב הזה אם החיזוי משתפר בדרך (ממצא 46)
      if (stage !== "t60" && p.cpaT > 60) queue.push({ stage: "t60", delay: p.cpaT - 60, title: rtl(lang, say(over ? "passOver" : "passNear", { call: label, d: passKm, when: tt(lang, "in", { t: mins(lang, 60) }) })), ...(coarse ? {} : { ot: rtl(lang, say("overNow", { call: label })) }) });
      if (p.cpaKm <= OVER_KM && !coarse) queue.push({ stage: "over", delay: p.cpaT, title: rtl(lang, say("overNow", { call: label })) });
    }
    // סדר שורות קבוע: מרחק/כיוון, דגם/גובה, מסלול (מוזרק ב-pushhub), סיבה. bodyTop/bodyTail מאפשרים להכניס מסלול באמצע
    const bodyTop = lines(lang, [placeLine, where, kind]), bodyTail = lines(lang, reason);
    const locId = loc?.id || "me";
    out.push({ hex: p.hex, stage, queue, place, locId, call: p.call, cat: cat.id, ...(p.sos && cands.some(c => c.id === "sos" || c.id === "flight") ? { sos: true } : {}), near, over, raw: a, named: !!al || mine, label, shape, prio, order: soon ? p.cpaT : 0, cpaKm: p.cpaKm, bodyTop, bodyTail, overTop: lines(lang, [placeLine, name]), overTail: bodyTail, watchLine: rtl(lang, where || name),
      overTitle: rtl(lang, over ? say("overNow", { call: label }) : say("closest", { call: label, d: passKm })), overBody: lines(lang, [placeLine, name, ...reason]),
      // tag זהה ללקוח: hex לחי, hex|locId למקום שמור (אותו מזהה מקום בשני הצדדים)
      payload: { title: rtl(lang, head), body: [bodyTop, bodyTail].filter(Boolean).join("\n"), hex: p.hex, tag: p.hex + (locId !== "me" ? "|" + locId : ""), st: stage === "over" || stage === "t60" ? stage : "a", ...dirLang(lang), ...iconsFor(shape), ctx: { hex: p.hex, name: label, type: name, cat: cat.id, place, ...(p.sos ? { sos: p.sos } : {}), ...(followed ? { flight: followed } : {}), at: now, km: Math.round(p.km * 10) / 10, cpaKm: coarse ? passKm : Math.round((soon ? p.cpaKm : p.km) * 10) / 10, bearing: Math.round(p.bearing) } } });
  }
  return out.sort((a, b) => a.prio - b.prio || a.order - b.order).slice(0, 3);
}

// רשימת הטיסות שהמשתמש עוקב אחריהן: מנורמלות, בלי כפילויות, עד FLIGHTS_MAX
export const cleanPlaneHexes = v => cleanHexes(v);
export function cleanFlights(v) {
  if (!Array.isArray(v)) return [];
  const out = [];
  for (const x of v) { const f = flightNorm(x); if (/^[A-Z0-9]{3,8}$/.test(f) && !out.includes(f)) out.push(f); if (out.length >= FLIGHTS_MAX) break; }
  return out;
}
