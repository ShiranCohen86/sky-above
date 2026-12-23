// כניסה למסך הניהול בטביעת אצבע (2.49, WebAuthn). הסיסמה נשארת: רק איתה מוסיפים מכשיר, מגבים ומשחזרים.
// בשרת נשמר רק המפתח הציבורי של המכשיר. טביעת האצבע עצמה לא יוצאת מהטלפון. כניסה מוצלחת נותנת אסימון זמני ל-8 שעות.
// החלפת סיסמת המנהל מבטלת את כל המכשירים והכניסות (kh).
import { OFFICIAL_ORIGINS } from "./cors.mjs";

export const MAX_PASSKEYS = 5, SESSION_MS = 8 * 3600000, CHALLENGE_MS = 180000;
const K = "ops:passkeys", SK = "ops:sessions";
const enc = t => new TextEncoder().encode(t);
const sha = async b => new Uint8Array(await crypto.subtle.digest("SHA-256", b));
export const b64u = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
export const unb64u = s => { if (typeof s !== "string" || s.length > 4000 || !/^[A-Za-z0-9_-]*$/.test(s)) throw new Error("b64"); return Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0)); };
const hex = b => [...b].map(x => x.toString(16).padStart(2, "0")).join("");
const keyMark = async adminKey => hex(await sha(enc("sky-admin-mark:" + adminKey))).slice(0, 32);
const same = (a, b) => { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i]; return d === 0; };

// אתגר הוא מספר אקראי וזמן ההנפקה, חתומים במפתח אקראי שנשמר רק בשרת. לכן לא צריך לזכור אתגרים פתוחים.
// תקף 3 דקות ולסוג אחד (כניסה או הוספת מכשיר). המפתח לא נגזר מסיסמת המנהל, כדי שאתגר לא יגלה עליה כלום.
const CK = "ops:passkey-seal", seals = new WeakMap();
function seal(storage) {
  if (!seals.has(storage)) {
    const job = (async () => {
      let k = await storage.get(CK); if (typeof k !== "string") await storage.put(CK, k = b64u(crypto.getRandomValues(new Uint8Array(32))));
      return crypto.subtle.importKey("raw", unb64u(k), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
    })();
    seals.set(storage, job); job.catch(() => seals.delete(storage));
  }
  return seals.get(storage);
}
const sealed = (kind, body) => new Uint8Array([...enc(kind + ":"), ...body]);
export async function challenge(storage, kind, now = Date.now()) {
  const body = crypto.getRandomValues(new Uint8Array(24)); new DataView(body.buffer).setFloat64(16, now);
  return b64u([...body, ...new Uint8Array(await crypto.subtle.sign("HMAC", await seal(storage), sealed(kind, body)))]);
}
// "ok", "expired" (אתגר אמיתי שעבר זמנו), או null (לא שלנו, או מהסוג השני)
async function checkChallenge(storage, c, kind, now) {
  let b; try { b = unb64u(c); } catch { return null; }
  if (b.length !== 56 || !await crypto.subtle.verify("HMAC", await seal(storage), b.subarray(24), sealed(kind, b.subarray(0, 24)))) return null;
  return now - new DataView(b.buffer).getFloat64(16) <= CHALLENGE_MS ? "ok" : "expired";
}
function clientData(raw, type, origin) {
  const d = JSON.parse(new TextDecoder().decode(raw));
  if (d.type !== type || d.origin !== origin || d.crossOrigin === true || !OFFICIAL_ORIGINS.includes(origin)) return null;
  return d;
}
const ALGS = { "-7": { name: "ECDSA", namedCurve: "P-256" }, "-257": { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" } };
const importKey = (spki, alg) => crypto.subtle.importKey("spki", spki, ALGS[alg], false, ["verify"]);
// WebAuthn שולח חתימת ECDSA בפורמט DER; WebCrypto מצפה ל-r||s באורך 64
export function derToRaw(der) {
  if (der[0] !== 0x30 || der[1] !== der.length - 2) throw new Error("der");
  let i = 2; const out = new Uint8Array(64);
  for (const at of [0, 32]) {
    if (der[i] !== 0x02) throw new Error("der");
    const len = der[i + 1]; let v = der.subarray(i + 2, i + 2 + len); i += 2 + len;
    while (v.length > 32 && v[0] === 0) v = v.subarray(1);
    if (!v.length || v.length > 32) throw new Error("der");
    out.set(v, at + 32 - v.length);
  }
  if (i !== der.length) throw new Error("der");
  return out;
}
const listKeys = async (storage, mark) => { const a = await storage.get(K); return Array.isArray(a) ? a.filter(p => p && p.kh === mark) : []; };

// רישום מכשיר: הקורא כבר אימת את הסיסמה באותה בקשה
export async function addPasskey(storage, b, origin, adminKey, now = Date.now()) {
  try {
    const raw = unb64u(b.clientDataJSON), d = clientData(raw, "webauthn.create", origin);
    if (!d || await checkChallenge(storage, d.challenge, "add", now) !== "ok") return { error: "expired" };
    const id = b64u(unb64u(b.id)), alg = String(b.alg);
    if (!id || id.length > 1400 || !ALGS[alg]) return { error: "unsupported" };
    const spki = unb64u(b.publicKey); await importKey(spki, alg);
    const mark = await keyMark(adminKey), cur = (await listKeys(storage, mark)).filter(p => p.id !== id);
    if (cur.length >= MAX_PASSKEYS) return { error: "full" };
    await storage.put(K, [...cur, { id, spki: b64u(spki), alg, at: now, n: 0, name: String(b.name || "").replace(/[^\w .\-\u0590-\u05ff]/g, "").slice(0, 30), kh: mark }]);
    return { ok: true, n: cur.length + 1 };
  } catch { return { error: "bad" }; }
}
export async function dropPasskeys(storage) { await storage.delete(K); await storage.delete(SK); return { ok: true }; }

// כניסה: חתימה תקינה על אתגר חי, מהמקור הרשמי, עם זיהוי של בעל המכשיר (UV).
// מחזיר אסימון, "expired" כשרק הזמן עבר, או null לכל כישלון אחר
export async function loginPasskey(storage, b, origin, adminKey, now = Date.now()) {
  try {
    const raw = unb64u(b.clientDataJSON), d = clientData(raw, "webauthn.get", origin);
    const live = d && await checkChallenge(storage, d.challenge, "login", now);
    if (live !== "ok") return live || null;
    const mark = await keyMark(adminKey), all = await listKeys(storage, mark), p = all.find(x => x.id === b.id);
    if (!p) return null;
    const used = (p.u || []).filter(x => now - x.at <= CHALLENGE_MS); if (used.some(x => x.c === d.challenge)) return null; // כל אתגר לכניסה אחת
    const auth = unb64u(b.authenticatorData), sig = unb64u(b.signature);
    if (auth.length < 37 || !same(auth.subarray(0, 32), await sha(enc(new URL(origin).hostname))) || (auth[32] & 5) !== 5) return null;
    const signed = new Uint8Array([...auth, ...await sha(raw)]), ec = p.alg === "-7";
    if (!await crypto.subtle.verify(ec ? { name: "ECDSA", hash: "SHA-256" } : ALGS["-257"], await importKey(unb64u(p.spki), p.alg), ec ? derToRaw(sig) : sig, signed)) return null;
    const n = new DataView(auth.buffer, auth.byteOffset + 33, 4).getUint32(0);
    if ((p.n || n) && n <= p.n) return null; // מונה שלא התקדם: ייתכן שהמפתח הועתק
    p.n = n; p.used = now; p.u = [...used, { c: d.challenge, at: now }]; await storage.put(K, all);
    const token = "s." + b64u(crypto.getRandomValues(new Uint8Array(32)));
    const open = ((await storage.get(SK)) || []).filter(s => s.exp > now && s.kh === mark).slice(-4);
    await storage.put(SK, [...open, { h: hex(await sha(enc(token))), exp: now + SESSION_MS, kh: mark }]);
    return token;
  } catch { return null; }
}
export const isSession = key => typeof key === "string" && /^s\.[\w-]{43}$/.test(key);
export async function sessionOk(storage, token, adminKey, now = Date.now()) {
  if (!isSession(token) || token.length > 100) return false;
  const h = hex(await sha(enc(token))), mark = await keyMark(adminKey);
  return ((await storage.get(SK)) || []).some(s => s.h === h && s.kh === mark && s.exp > now);
}
export async function endSession(storage, token) {
  if (!isSession(token)) return;
  const h = hex(await sha(enc(token)));
  await storage.put(SK, ((await storage.get(SK)) || []).filter(s => s.h !== h));
}
