// אתגר בין חברים (רעיון 184): טבלת ניקוד משותפת דרך קישור קבוצה.
// בלי חשבון ובלי זהות: לכל חבר מזהה אקראי שנשמר רק בטלפון שלו, ושם תצוגה שהוא בחר.
// נשמרים רק השם והניקוד (חידון, דרכון, "נחש לאן", מדבקות באלבום). קבוצה שלא זזה 90 יום נמחקת.
export const GROUP_TTL = 90 * 86400000, GROUP_MAX = 30;
// סריקה 6: חבר שלא סנכרן 30 יום יוצא מהטבלה (קבוצה לא נתקעת "מלאה" במזויפים), ויצירת קבוצות
// מוגבלת ל-300 ביום לכל השרת (קבוצות ריקות מעל שעה משחררות מקום, ראו groupNew). ניקוד זהה נכתב לאחסון רק פעם ב-6 שעות (מכסת הכתיבות).
import { allowed } from "./feedback.mjs";
export const MEMBER_TTL = 30 * 86400000, GROUPS_PER_DAY = 300, SAME_WRITE_MS = 6 * 3600000;
const GID = /^[a-z0-9]{10}$/, MID = /^[a-z0-9]{12}$/;
const rnd = n => [...crypto.getRandomValues(new Uint8Array(n))].map(b => "abcdefghijklmnopqrstuvwxyz0123456789"[b % 36]).join("");
export const cleanName = s => String(s ?? "").replace(/[\u0000-\u001f\u007f<>\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, "").replace(/\s+/g, " ").trim().slice(0, 20);
const num = v => Number.isFinite(+v) ? Math.max(0, Math.min(10000, Math.round(+v))) : 0;
const KEYS = ["q", "p", "g", "s"];

// סקירת סוכנים 2026-12-22, ממצא 5: כמה משתמשים (או מי שמסובב כתובות) יכלו למצות את התקרה היומית בקבוצות ריקות,
// ואז אף אחד לא יכול לפתוח אתגר עד מחר. כשהתקרה מלאה, קבוצה שאף אחד לא הצטרף אליה תוך שעה נמחקת ומחזירה את מקומה.
export const EMPTY_GROUP_MS = 3600000;
// קבוצה ששוחזרה מגיבוי מחכה לחברים שלה: שבועיים היא לא נמחקת גם כשהיא ריקה
export const RESTORED_MS = 14 * 86400000;
const expired = (g, now) => !waiting(g, now) && now - (g.at || 0) > GROUP_TTL;
const waiting = (g, now) => now - (g.r || 0) < RESTORED_MS;
// גם קבוצה עם חבר אחד שלא היה פעיל 12 שעות מפנה מקום כשהתקרה מלאה. ניקוד זהה נכתב רק כל 6 שעות, ולכן לא פחות מזה
export const LONE_GROUP_MS = 12 * 3600000, NEW_PER_HOUR = 5;
const idle = (g, now) => { const m = Object.values(g.m || {}); return !m.length ? now - (g.at || 0) > EMPTY_GROUP_MS : m.length === 1 && now - Math.max(g.at || 0, m[0]?.at || 0) > LONE_GROUP_MS; };
export async function groupNew(storage, now = Date.now(), who = null) {
  if (who && !(await allowed(storage, "grp:" + who, now, NEW_PER_HOUR))) return { error: "too many" };
  const day = new Date(now).toISOString().slice(0, 10), c = await storage.get("grpday");
  let n = c && c.day === day ? c.n : 0, scanAt = c && c.day === day ? c.scanAt || 0 : 0;
  // הסריקה קוראת את כל רשומות הקבוצות, אז לכל היותר פעם ב-10 דקות: בקשות שנדחות בזמן הצפה לא משלמות עליה כל פעם
  if (n >= GROUPS_PER_DAY && now - scanAt > 600000) {
    let freed = 0;
    scanAt = now;
    for (const [k, g] of await storage.list({ prefix: "grp:" }))
      if (g && typeof g === "object" && idle(g, now) && !waiting(g, now)) { await storage.delete(k); freed++; }
    n = Math.max(0, n - freed);
    if (n >= GROUPS_PER_DAY) { await storage.put("grpday", { day, n, scanAt }); return { error: "too many" }; }
  }
  if (n >= GROUPS_PER_DAY) return { error: "too many" };
  await storage.put("grpday", { day, n: n + 1, ...(scanAt ? { scanAt } : {}) });
  const id = rnd(10);
  await storage.put("grp:" + id, { at: now, m: {} });
  return { ok: true, id };
}
function view(g, mid) {
  return Object.entries(g.m || {}).map(([k, v]) => ({ n: v.n, ...Object.fromEntries(KEYS.map(x => [x, num(v[x])])), me: k === mid })) // בלי זמני סנכרון של אחרים
    .sort((a, b) => (b.q + b.g + b.p * 5 + b.s * 2) - (a.q + a.g + a.p * 5 + a.s * 2));
}
export async function groupScore(storage, id, mid, name, sc, now = Date.now()) {
  if (!GID.test(String(id || "")) || !MID.test(String(mid || ""))) return { error: "bad id" };
  const g = await storage.get("grp:" + id);
  if (!g || typeof g !== "object" || expired(g, now)) return { error: "not found" };
  const n = cleanName(name);
  if (!n) return { error: "bad name" };
  const m = Object.fromEntries(Object.entries(g.m || {}).filter(([k, v]) => k === mid || now - (v?.at || 0) < MEMBER_TTL));
  if (!m[mid] && Object.keys(m).length >= GROUP_MAX) return { error: "full" };
  const row = { n, ...Object.fromEntries(KEYS.map(x => [x, num(sc && sc[x])])) }, old = m[mid];
  const same = old && Object.keys(row).every(k => old[k] === row[k]) && now - (old.at || 0) < SAME_WRITE_MS && Object.keys(m).length === Object.keys(g.m || {}).length;
  if (!same) { m[mid] = { ...row, at: now }; await storage.put("grp:" + id, { at: now, m, ...(waiting(g, now) ? { r: g.r } : {}) }); }
  return { ok: true, members: view({ m }, mid) };
}
export async function groupLeave(storage, id, mid, now = Date.now()) {
  if (!GID.test(String(id || "")) || !MID.test(String(mid || ""))) return { error: "bad id" };
  const g = await storage.get("grp:" + id);
  if (!g || typeof g !== "object") return { ok: true };
  const m = { ...(g.m || {}) }; delete m[mid];
  if (Object.keys(m).length || waiting(g, now)) await storage.put("grp:" + id, { ...g, m }); else await storage.delete("grp:" + id);
  return { ok: true };
}
export async function groupView(storage, id, mid, now = Date.now()) {
  if (!GID.test(String(id || ""))) return { error: "bad id" };
  const g = await storage.get("grp:" + id);
  if (!g || typeof g !== "object" || expired(g, now)) return { error: "not found" };
  return { ok: true, members: view(g, mid) };
}
export async function groupPrune(storage, now = Date.now()) {
  for (const [k, g] of await storage.list({ prefix: "grp:" })) if (!g || typeof g !== "object" || expired(g, now)) await storage.delete(k);
}
// שחזור מגיבוי: קבוצה ריקה עם אותו מזהה. החברים חוזרים אליה בסנכרון הבא של הטלפון שלהם
export async function restoreGroup(storage, row, now = Date.now()) {
  const [id, at] = Array.isArray(row) ? row : [];
  if (!GID.test(String(id || "")) || !Number.isFinite(at) || at > now + 300000 || now - at > GROUP_TTL || await storage.get("grp:" + id)) return false;
  await storage.put("grp:" + id, { at, m: {}, r: now }); return true;
}
