// תיבת תגובות: מה שמשתמש כותב נשמר בשרת, ורק המנהל קורא אותו בדף המנהל.
// הקוד לא משתנה מכאן. המנהל קורא ומשפר בעצמו.

const MAX = 1000, PER_HOUR = 5, KEEP = 500;
export const FB_TTL = 180 * 86400000; // תגובות נמחקות אחרי 180 יום

// מנקה את הטקסט. מחזיר null אם אין מה לשמור.
export function cleanText(text) {
  if (typeof text !== "string") return null;
  const clean = text.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "").trim().slice(0, MAX);
  return clean.length < 3 ? null : clean;
}

// עד 5 תגובות בשעה לכל כתובת
export async function allowed(storage, who, now = Date.now()) {
  const k = "fb:" + who, r = (await storage.get(k)) || { n: 0, at: now };
  const cur = now - r.at > 3600000 ? { n: 0, at: now } : r;
  if (cur.n >= PER_HOUR) return false;
  await storage.put(k, { n: cur.n + 1, at: cur.at });
  return true;
}

export async function saveNote(storage, text, lang, now = Date.now()) {
  const id = String(now).padStart(15, "0") + "-" + Math.random().toString(36).slice(2, 8);
  await storage.put("fbm:" + id, { id, at: now, text, lang: lang === "en" ? "en" : "he" });
  const all = await storage.list({ prefix: "fbm:" });
  for (const [k, v] of all) if (now - (v.at || 0) > FB_TTL) await storage.delete(k);
  const left = [...all.keys()].filter(k => now - (all.get(k).at || 0) <= FB_TTL);
  if (left.length > KEEP) await storage.delete(left.slice(0, left.length - KEEP));
  return id;
}

// החדשות קודם
export async function listNotes(storage) {
  const all = await storage.list({ prefix: "fbm:", reverse: true, limit: KEEP });
  return [...all.values()];
}

export async function deleteNote(storage, id) {
  if (typeof id !== "string" || !/^[0-9]{15}-[a-z0-9]{1,8}$/.test(id)) return false;
  return storage.delete("fbm:" + id);
}

export async function hashIp(ip) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("sky-fb:" + (ip || "?")));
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
export async function blocked(storage, who, now = Date.now()) {
  const r = await storage.get("fb:" + who);
  return !!r && now - r.at <= 3600000 && r.n >= PER_HOUR;
}

// ניסיון כניסת מנהל אחד: בדיקת נעילה וספירת כישלון באותה פעולה.
// חשוב שהקורא יריץ את זה בלי הפרעה (blockConcurrencyWhile ב-Durable Object),
// אחרת ניחושים במקביל עוקפים את המונה.
export async function adminAttempt(storage, who, ok, now = Date.now()) {
  if (await blocked(storage, "admin:" + who, now)) return "blocked";
  if (ok) return "ok";
  await allowed(storage, "admin:" + who, now);
  return "wrong";
}
