// מסלול תחנת החלל (TLE) מ-CelesTrak, לפי כללי השימוש שלהם (https://celestrak.org/usage-policy.php):
// פנייה אחת לכל היותר בשעתיים לכל המערכת, גם אחרי כישלון, ועצירה אחרי כל תשובה שאינה 200.
// 500 ו-503 הם תקלה זמנית אצלם: מחכים לפנייה הבאה. אחרי כל השאר (403, 404, הפניה) רק המנהל מפעיל מחדש.
// רק הריצה המתוזמנת פונה למקור. בקשה של משתמש מקבלת את מה ששמור.
import { srcOff } from "./licensed.mjs";
import { UA } from "./contact.mjs";

export const TLE_GAP = 2 * 3600e3, TLE_MAX_MS = 30 * 864e5; // מסלול בן יותר מ-30 יום כבר לא חוזה נכון. הטלפון מציג את הגיל
const ASK = "tle:ask"; // { at: הפנייה האחרונה, code: התשובה שלה, stop: נעצר }

// בודקים כל 10 דקות אם עברו שעתיים, ולא פעם בשעתיים: ריצה שהקדימה בשנייה הייתה מדלגת על סבב שלם
export const tleDue = ms => Math.floor(ms / 60000) % 10 === 7;

// ---------- הצד של ה-Durable Object: מונה אחד לכל המערכת ----------
// התור נרשם לפני הפנייה, כך שגם פנייה שלא חזרה נספרת
export async function tleTurn(storage, now = Date.now()) {
  const a = await storage.get(ASK), last = a?.at ?? (await storage.get("tle"))?.at;
  if (a?.stop || (Number.isFinite(last) && now - last < TLE_GAP)) return false;
  await storage.put(ASK, { at: now, code: null, stop: false });
  return true;
}
export async function tleDone(storage, code, stop) {
  await storage.put(ASK, { ...(await storage.get(ASK)), code, stop });
}
export async function tleState(storage) {
  const a = await storage.get(ASK), t = await storage.get("tle");
  return { asked: a?.at ?? null, code: a?.code ?? null, stopped: !!a?.stop, saved: t?.at ?? null };
}
// הפעלה מחדש לא מקצרת את ההמתנה: הפנייה הבאה עדיין שעתיים אחרי הקודמת
export async function tleResume(storage) {
  const a = await storage.get(ASK);
  if (!a?.stop) return false;
  await storage.put(ASK, { ...a, stop: false });
  return true;
}

// ---------- הפנייה עצמה ----------
// store: { turn, done, put }. מחזיר את המסלול, או null כשלא התור או כשנכשל
export async function refreshTle(store, fetcher = fetch, now = Date.now()) {
  if (srcOff("CelesTrak") || !await store.turn()) return null;
  let r;
  try {
    r = await fetcher("https://celestrak.org/NORAD/elements/gp.php?CATNR=25544&FORMAT=TLE",
      { headers: { Accept: "text/plain", "User-Agent": UA }, redirect: "manual", signal: AbortSignal.timeout(8000) });
  } catch (e) { await store.done(e?.name || "Error", false); return null; }
  if (r.status !== 200) {
    const stop = r.status !== 500 && r.status !== 503, save = () => store.done(r.status, stop);
    await save().catch(e => { if (stop) return save(); throw e; }); // עצירה שלא נשמרה הייתה מאפשרת פנייה נוספת
    return null;
  }
  const tle = parseTle(await r.text().catch(() => ""));
  await store.done(tle ? 200 : "bad", false);
  if (tle) await store.put({ ...tle, at: now });
  return tle;
}
// שתי שורות TLE של תחנת החלל (NORAD 25544). רק שורות בפורמט התקני עוברות הלאה
export function parseTle(text) {
  const lines = String(text).split(/\r?\n/).map(x => x.trimEnd());
  const l1 = lines.find(x => /^1 25544U .{60}/.test(x)), l2 = lines.find(x => /^2 25544 .{60}/.test(x));
  return l1 && l2 ? { name: "ISS", l1: l1.slice(0, 69), l2: l2.slice(0, 69) } : null;
}
