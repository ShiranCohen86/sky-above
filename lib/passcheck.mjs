// MKT-09: אחרי התראה על מטוס שמתקרב, האם הוא באמת עבר? בודקים על אותם נתונים שהסריקה מביאה ממילא.
// הכול בזיכרון: בלי כתיבה לאחסון, בלי מיקום המשתמש ובלי זהות. ליומן היום נכנסים רק המספרים.
// הפעלה מחדש של השרת באמצע מעבר: אותה התראה פשוט לא נספרת.
import { OVER_KM } from "./alerts.mjs";
export const PASS_SLACK_MS = 120000; // "בזמן": עד 2 דקות לפני או אחרי הזמן שהובטח
const GAP_MS = 180000, LAND_S = 240, MOVED_KM = 2, KEEP_MS = 600000;
export const PASS_KEYS = ["ok", "land", "far", "none"]; // עבר, נחת, לא עבר בטווח ובזמן, אין מספיק נתונים
const mem = new WeakMap(); // storage -> Map(מנוי|מיקום|מטוס -> מעקב)
const xy = (p, loc) => [(((p.lon - loc.lon + 540) % 360) - 180) * Math.max(5, 111.32 * Math.cos(loc.lat * Math.PI / 180)), (p.lat - loc.lat) * 111.13];
// המרחק הקטן ביותר בין שני דיווחים, רק בחלק שבתוך החלון
function nearest([x0, y0], [x1, y1], from, to) {
  const dx = x1 - x0, dy = y1 - y0, len = dx * dx + dy * dy, t = len ? Math.min(to, Math.max(from, -(x0 * dx + y0 * dy) / len)) : from;
  return Math.hypot(x0 + dx * t, y0 + dy * t);
}
function sample(w, a, loc, now) {
  if (w.moved || !a || !Number.isFinite(a.lat) || !Number.isFinite(a.lon)) return;
  const t = now - Math.max(0, a.seen_pos || 0) * 1000, prev = w.last;
  if (prev && t <= prev.t) return;
  // המשתמש זז בינתיים: ההבטחה הייתה למקום אחר, אז אין מה לבדוק
  if (prev && Math.abs(Math.hypot(...xy(prev, loc)) - prev.km) > MOVED_KM) { w.moved = true; return; }
  if (globalThis.onGround(a)) { w.landed = true; return; }
  const here = xy(a, loc);
  if (prev && t - prev.t <= GAP_MS) {
    const span = t - prev.t, from = (w.due - PASS_SLACK_MS - prev.t) / span, to = (w.due + PASS_SLACK_MS - prev.t) / span;
    if (from <= 1 && to >= 0) {
      if (nearest(xy(prev, loc), here, Math.max(0, from), Math.min(1, to)) <= w.limit) w.ok = true;
      if (prev.t <= w.due && t >= w.due) w.seen = true;
    }
  }
  w.last = { t, lat: a.lat, lon: a.lon, km: Math.hypot(...here), landS: globalThis.landSec(a) };
}
// נשלחה התראה "יעבור בעוד N דקות". התראת "עכשיו" לא נמדדת: המטוס כבר בטווח, והיא רק הייתה מנפחת את האחוז
export function watchPass(storage, id, loc, a, now) {
  if (!a || !a.raw || !(a.order > 0)) return;
  let m = mem.get(storage); if (!m) mem.set(storage, m = new Map());
  // הטווח שהובטח: 3 ק"מ כשכתבנו "מעליך", אחרת הרדיוס של ההתראה. חצי ק"מ: כמו העיגול בכותרת
  const w = { due: now + a.order * 1000, limit: (a.over ? OVER_KM : a.near) + .5 };
  sample(w, a.raw, loc, now);
  m.set(`${id}|${loc.id}|${a.hex}`, w);
}
export function trackPass(storage, id, loc, list, now) {
  const m = mem.get(storage), pre = `${id}|${loc.id}|`;
  if (m) for (const [k, w] of m) if (k.startsWith(pre)) sample(w, list.find(p => p && p.hex === k.slice(pre.length)), loc, now);
}
export function settlePass(storage, now) {
  const out = Object.fromEntries(PASS_KEYS.map(k => [k, 0]));
  const m = mem.get(storage);
  if (m) for (const [k, w] of m) {
    if (!w.ok && !w.moved && !w.landed && now < w.due + PASS_SLACK_MS) continue;
    // נעלם מהקליטה נמוך ובירידה לפני הזמן: נחת. נעלם באוויר: לא יודעים, ולכן לא נכנס לאחוז
    const gone = !w.seen && w.last && w.last.landS <= LAND_S;
    out[w.ok ? "ok" : w.moved || now > w.due + KEEP_MS ? "none" : w.landed || gone ? "land" : w.seen ? "far" : "none"]++;
    m.delete(k);
  }
  return out;
}
export const addPass = (a, b) => Object.fromEntries(PASS_KEYS.map(k => [k, (a?.[k] || 0) + (b?.[k] || 0)]));
