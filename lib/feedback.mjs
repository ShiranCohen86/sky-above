// תיבת תגובות: מה שמשתמש כותב נשמר בשרת, ורק המנהל קורא אותו בדף המנהל.
// הקוד לא משתנה מכאן. המנהל קורא ומשפר בעצמו.

const MAX = 1000, PER_HOUR = 5, KEEP = 500;
export const FB_TTL = 180 * 86400000; // תגובות נמחקות אחרי 180 יום

// מנקה את הטקסט. מחזיר null אם אין מה לשמור.
export function cleanText(text) {
  if (typeof text !== "string") return null;
  // גם תווי כיוון בלתי נראים (RLO וכו'), שיכולים להפוך טקסט בדף המנהל ולהסתיר מה נכתב
  const clean = text.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069\u200e\u200f\u061c]/g, "").trim().slice(0, MAX);
  return clean.length < 3 ? null : clean;
}

// עד 5 תגובות בשעה לכל כתובת
export async function allowed(storage, who, now = Date.now(), limit = PER_HOUR) {
  const k = "fb:" + who, r = (await storage.get(k)) || { n: 0, at: now };
  const cur = now - r.at > 3600000 ? { n: 0, at: now } : r;
  if (cur.n >= limit) return false;
  await storage.put(k, { n: cur.n + 1, at: cur.at });
  return true;
}

// תקרה יומית לכל השרת, נוסף לתקרה השעתית: הצפה לא ממלאת את כל המקום ביום אחד
export const NOTES_PER_DAY = 100;
export async function dayRoom(storage, now = Date.now(), cap = NOTES_PER_DAY) {
  const day = new Date(now).toISOString().slice(0, 10), d = await storage.get("fbday"), n = d?.day === day ? d.n : 0;
  if (n >= cap) return false;
  await storage.put("fbday", { day, n: n + 1 });
  return true;
}
// כשאין מקום יוצאות קודם תגובות שסומנו כרעש, אחר כך כאלה שטופלו או שלא דורשות תיקון, ואז הישנות
const dropRank = v => v.triage?.kind === "noise" ? 0 : v.fixed || v.triage?.needsFix === false ? 1 : v.triage?.needsFix ? 3 : 2;
export async function saveNote(storage, text, lang, now = Date.now()) {
  const id = String(now).padStart(15, "0") + "-" + Math.random().toString(36).slice(2, 8);
  await storage.put("fbm:" + id, { id, at: now, text, lang: lang === "en" ? "en" : "he" });
  const all = await storage.list({ prefix: "fbm:" });
  for (const [k, v] of all) if (!v || typeof v !== "object" || now - (v.at || 0) > FB_TTL) await storage.delete(k);
  const left = [...all.keys()].filter(k => { const v = all.get(k); return v && typeof v === "object" && now - (v.at || 0) <= FB_TTL; });
  if (left.length > KEEP) await storage.delete(left.filter(k => k !== "fbm:" + id).sort((a, b) => dropRank(all.get(a)) - dropRank(all.get(b)) || (a < b ? -1 : 1)).slice(0, left.length - KEEP));
  return id;
}

// החדשות קודם
export async function listNotes(storage) {
  const all = await storage.list({ prefix: "fbm:", reverse: true, limit: KEEP });
  return [...all.values()].filter(v => v && typeof v === "object" && typeof v.text === "string");
}

// "תוקן בגרסה X" (175): המנהל מסמן, ומי שכתב את התגובה רואה את זה בפתיחה הבאה. נשמר בנפרד מהתגובה,
// כדי שמחיקת התגובה מהרשימה לא תעלים את הבשורה. רק מזהה התגובה והגרסה, בלי טקסט ובלי זהות.
export const KINDS = ["bug", "feature", "question", "praise", "noise"], URGENCY = ["high", "medium", "low", "none"];
const NOTE_ID = /^[0-9]{15}-[a-z0-9]{1,8}$/, VER = /^\d{1,3}\.\d{1,3}\.\d{1,3}$/, FIX_TTL = 180 * 86400000;
export async function markFixed(storage, id, ver, now = Date.now()) {
  if (typeof id !== "string" || !NOTE_ID.test(id) || typeof ver !== "string" || !VER.test(ver)) return false;
  await storage.put("fbfix:" + id, { ver, at: now });
  const n = await storage.get("fbm:" + id);
  if (n && typeof n === "object") await storage.put("fbm:" + id, { ...n, fixed: ver });
  return true;
}
// מבטל סימון "תוקן": התגובה חוזרת לפתוחות, ומי שכתב לא יראה את הבשורה
export async function unmarkFixed(storage, id) {
  if (typeof id !== "string" || !NOTE_ID.test(id)) return false;
  await storage.delete("fbfix:" + id);
  const n = await storage.get("fbm:" + id);
  if (n && typeof n === "object") { const { fixed, ...rest } = n; await storage.put("fbm:" + id, rest); }
  return true;
}
// שחזור תגובה מגיבוי: רק אם היא חסרה ועוד לא עברו 180 יום. הקובץ הוא קלט לא אמין, ולכן כל שדה מנוקה ונבנה מחדש
export async function restoreNote(storage, n, now = Date.now()) {
  const text = cleanText(n?.text), at = n?.at;
  if (!text || typeof n.id !== "string" || !NOTE_ID.test(n.id) || !Number.isFinite(at) || Number(n.id.slice(0, 15)) !== at || at > now + 300000 || now - at > FB_TTL || await storage.get("fbm:" + n.id)) return false;
  const t = n.triage, str = (v, max) => typeof v === "string" ? (cleanText(v) || "").slice(0, max) : "";
  const triage = t && typeof t === "object" && typeof t.needsFix === "boolean" && KINDS.includes(t.kind) && URGENCY.includes(t.urgency) ? { needsFix: t.needsFix, kind: t.kind, urgency: t.urgency, summary: str(t.summary, 300), fix: str(t.fix, 400), at: Number.isFinite(t.at) && t.at >= at && t.at <= now + 300000 ? t.at : at } : null, fixed = typeof n.fixed === "string" && VER.test(n.fixed) ? n.fixed : "";
  await storage.put("fbm:" + n.id, { id: n.id, at, text, lang: n.lang === "en" ? "en" : "he", ...(fixed ? { fixed } : {}), ...(triage ? { triage } : {}) });
  if (fixed && !await storage.get("fbfix:" + n.id)) await storage.put("fbfix:" + n.id, { ver: fixed, at: now }); // גם מי שכתב יראה "תוקן"
  return true;
}
// תגובות דומות מקובצות (2.49, שיפור 17): לפחות חצי מהמילים המשמעותיות משותפות. g = מזהה התגובה הראשונה בקבוצה
const STOP = new Set(["את", "של", "על", "לא", "זה", "יש", "אני", "גם", "כל", "אם", "עם", "או", "כי", "the", "and", "is", "it", "to", "of", "in", "not", "on", "my"]);
const words = t => new Set(String(t || "").toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/).filter(w => w.length > 1 && !STOP.has(w)));
// "ההתראות" ו"התראות" הן אותה מילה: אות שימוש אחת בהתחלה לא נחשבת הבדל
const PRE = "והבלמש";
const has = (set, a) => set.has(a) || (a.length > 4 && PRE.includes(a[0]) && set.has(a.slice(1))) || (a.length > 3 && [...PRE].some(p => set.has(p + a)));
export function groupNotes(notes) {
  const heads = [];
  return notes.map(n => {
    const w = words(n.text);
    const h = w.size < 2 ? null : heads.find(x => x.open === !n.fixed && (() => { let c = 0; for (const a of w) if (has(x.w, a)) c++; return c >= 2 && c / (w.size + x.w.size - c) >= 0.5; })());
    if (h) return { ...n, g: h.id };
    if (w.size >= 2) heads.push({ id: n.id, w, open: !n.fixed });
    return { ...n, g: n.id };
  });
}
export async function fixedOf(storage, ids, now = Date.now()) {
  const ok = (Array.isArray(ids) ? ids : []).filter(id => typeof id === "string" && NOTE_ID.test(id)).slice(0, 20);
  const out = {};
  if (!ok.length) return out;
  for (const id of ok) { const v = await storage.get("fbfix:" + id); if (v && VER.test(v.ver || "") && now - (v.at || 0) < FIX_TTL) out[id] = v.ver; }
  return out;
}
export async function deleteNote(storage, id) {
  if (typeof id !== "string" || !/^[0-9]{15}-[a-z0-9]{1,8}$/.test(id)) return false;
  return storage.delete("fbm:" + id);
}

// IPv6: כל מכשיר מקבל רשת /64 שלמה ויכול להחליף כתובת בתוכה, אז מגבלות קצב סופרות לפי ה-/64
export function ipGroup(ip) {
  const s = String(ip || "").trim().toLowerCase();
  if (!s.includes(":")) return s;
  const [head, tail = ""] = s.split("::");
  const h = head ? head.split(":") : [], t = s.includes("::") ? (tail ? tail.split(":") : []) : [];
  const full = s.includes("::") ? [...h, ...Array(Math.max(0, 8 - h.length - t.length)).fill("0"), ...t] : h;
  return full.slice(0, 4).map(x => (parseInt(x, 16) || 0).toString(16)).join(":") + "::/64";
}
// עם מפתח סודי (IP_HASH_SECRET) זה HMAC: בלי המפתח אי אפשר לנחש את הכתובת גם בניסיון של כל כתובות ה-IPv4.
// בלי מפתח (התקנה ישנה) נשאר ה-hash הקודם, כדי שמגבלות הקצב לא יתאפסו
export async function hashIp(ip, secret) {
  const data = new TextEncoder().encode("sky-fb:" + (ipGroup(ip) || "?"));
  let d;
  // מפתח קצר עדיין עדיף על בלי מפתח: לא נופלים בשקט ל-hash הפשוט, ומזהירים פעם אחת ביומן (ממצא 130)
  if (typeof secret === "string" && secret) {
    if (secret.length < 16 && !hashIp.warned) { hashIp.warned = true; console.warn("IP_HASH_SECRET is shorter than 16 characters; use a longer random value"); }
    const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    d = await crypto.subtle.sign("HMAC", k, data);
  } else d = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(d)].slice(0, 8).map(b => b.toString(16).padStart(2, "0")).join("");
}

// השוואת סיסמת מנהל בזמן קבוע
export async function sameKey(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || !a || !b) return false;
  const h = async s => new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
  const [x, y] = await Promise.all([h(a), h(b)]);
  let d = 0; for (let i = 0; i < x.length; i++) d |= x[i] ^ y[i];
  return d === 0;
}

// האם הכתובת כבר מיצתה את הניסיונות בשעה האחרונה (בלי לספור ניסיון חדש)
export async function blocked(storage, who, now = Date.now(), limit = PER_HOUR) {
  const r = await storage.get("fb:" + who);
  return !!r && typeof r === "object" && now - r.at <= 3600000 && r.n >= limit;
}
// כתובת שכבר נכנסה בהצלחה ב-30 הימים האחרונים היא "מוכרת": תקרת הכשלונות הגלובלית לא נועלת אותה,
// ויש לה יותר ניסיונות, כדי שזרים (או מישהו על אותה כתובת סלולרית) לא ינעלו את המנהל בחוץ
export const TRUST_MS = 30 * 86400000, TRUSTED_FAILS = 20;
export const NOTES_PER_HOUR = 30; // כל הכתובות יחד: הצפה מכתובות רבות לא דוחקת את התגובות האמיתיות

// ניסיון כניסת מנהל אחד: בדיקת נעילה וספירת כישלון באותה פעולה.
// חשוב שהקורא יריץ את זה בלי הפרעה (blockConcurrencyWhile ב-Durable Object),
// אחרת ניחושים במקביל עוקפים את המונה.
// יומן ביקורת קטן: 50 פעולות מנהל אחרונות (hash של כתובת בלבד, בלי סיסמה)
export async function auditLog(storage, who, ok, action = "login", now = Date.now()) {
  const cur = await storage.get("audit");
  const log = Array.isArray(cur) ? cur.filter(e => e && typeof e === "object" && now - (e.at || 0) <= AUDIT_MS) : []; // 30 יום, כמו בדף הפרטיות
  log.unshift({ at: now, who, ok: !!ok, action });
  await storage.put("audit", log.slice(0, 50));
}
export const AUDIT_MS = 30 * 86400000, VIEWS = new Set(["overview", "users", "notes", "usage"]);
export const listAudit = async (storage, now = Date.now()) => { const a = await storage.get("audit"); return Array.isArray(a) ? a.filter(e => e && typeof e === "object" && now - (e.at || 0) <= AUDIT_MS) : []; };
let blockedMem = null;
// גישות מוצלחות למסך המשתמשים ביומן נפרד וגדול יותר: רענונים תכופים לא ידחקו
// ראיות של ניסיונות כניסה כושלים מהיומן הראשי (50 האחרונות).
export async function auditUsersLog(storage, who, now = Date.now(), action = "users") {
  const cur = await storage.get("audit-users");
  // TTL כמו היומן הראשי (ממצא 19): בלי זה רשומות גישה חיו לנצח, בניגוד לפרטיות
  const log = Array.isArray(cur) ? cur.filter(e => e && typeof e === "object" && now - (e.at || 0) <= AUDIT_MS) : [];
  log.unshift({ at: now, who, ok: true, action });
  // היומן מלא: קודם יוצאות רשומות צפייה ישנות, ורק אחר כך פעולות (מיקום מדויק, מתגים, מכשירים)
  while (log.length > 200) { const i = log.findLastIndex(e => VIEWS.has(e.action)); log.splice(i < 0 ? log.length - 1 : i, 1); }
  await storage.put("audit-users", log);
}
export const listUsersAudit = async (storage, now = Date.now()) => { const a = await storage.get("audit-users"); return Array.isArray(a) ? a.filter(e => e && typeof e === "object" && now - (e.at || 0) <= AUDIT_MS) : []; };
const ADMIN_GLOBAL_FAILS = 50; // תקרה גלובלית לשעה, גם מניחוש מבוזר
export async function adminAttempt(storage, who, ok, now = Date.now()) {
  const g = await storage.get("fb:admin-global"), seen = await storage.get("adminok:" + who);
  const trusted = Number.isFinite(seen) && now - seen < TRUST_MS;
  // התקרה הגלובלית עוצרת רק ניחושים: הסיסמה הנכונה עוברת גם כשזרים מילאו אותה (הנעילה לכתובת עדיין חלה)
  const globalHit = !trusted && !ok && g && now - g.at <= 3600000 && g.n >= ADMIN_GLOBAL_FAILS;
  if (globalHit) await allowed(storage, "admin:" + who, now);
  if (globalHit || await blocked(storage, "admin:" + who, now, trusted ? TRUSTED_FAILS : PER_HOUR)) {
    // חסימות נספרות בזיכרון ונכתבות רק בראשונה ובכל עשירית, כדי שהצפה של ניסיונות לא תהפוך להצפת כתיבות
    const cur = !blockedMem || now - blockedMem.at > 3600000 ? (blockedMem = { n: 0, at: now }) : blockedMem;
    cur.n++;
    if (cur.n === 1 || cur.n % 10 === 0) await storage.put("fb:blocked-count", { n: cur.n, at: cur.at });
    return "blocked";
  }
  if (ok) {
    await storage.delete("fb:admin:" + who); // הצלחה מאפסת את מונה הכשלונות של הכתובת
    // כניסה מוצלחת נרשמת ביומן הנפרד (פעם בשעה לכתובת), כדי שלא תדחק ראיות כשל מהיומן הראשי
    if (!(Number.isFinite(seen) && now - seen < 3600000)) await auditUsersLog(storage, who, now, "login");
    await storage.put("adminok:" + who, now);
    return "ok";
  }
  await allowed(storage, "admin:" + who, now, trusted ? TRUSTED_FAILS : PER_HOUR);
  await allowed(storage, "admin-global", now, ADMIN_GLOBAL_FAILS);
  await auditLog(storage, who, false, "login", now);
  return "wrong";
}
