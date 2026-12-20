// השמיים מעלינו - שליחת Web Push (VAPID + הצפנת aes128gcm לפי RFC 8291), רק עם WebCrypto.
// עובד ב-Cloudflare Workers וב-Node 18 ומעלה.

const enc = new TextEncoder();
const subtle = () => globalThis.crypto.subtle;

export const b64u = buf => {
  let s = ""; for (const b of new Uint8Array(buf)) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
export const unb64u = str => {
  const s = atob(String(str).replace(/-/g, "+").replace(/_/g, "/") + "===".slice((String(str).length + 3) % 4));
  return Uint8Array.from(s, c => c.charCodeAt(0));
};
const cat = (...parts) => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
};
async function hmac(key, data) {
  const k = await subtle().importKey("raw", key, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await subtle().sign("HMAC", k, data));
}

// זוג מפתחות VAPID חדש: { publicKey (base64url, 65 בתים), privateJwk }
export async function newVapidKeys() {
  const kp = await subtle().generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  return { publicKey: b64u(await subtle().exportKey("raw", kp.publicKey)), privateJwk: await subtle().exportKey("jwk", kp.privateKey) };
}

async function vapidHeader(endpoint, vapid, subject) {
  const aud = new URL(endpoint).origin;
  const head = b64u(enc.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const body = b64u(enc.encode(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: subject })));
  const key = await subtle().importKey("jwk", vapid.privateJwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const sig = await subtle().sign({ name: "ECDSA", hash: "SHA-256" }, key, enc.encode(`${head}.${body}`));
  return `vapid t=${head}.${body}.${b64u(sig)}, k=${vapid.publicKey}`;
}

// הצפנת התוכן למנוי מסוים (RFC 8291)
export async function encrypt(payload, p256dh, auth) {
  const ua = unb64u(p256dh), secret = unb64u(auth);
  const uaKey = await subtle().importKey("raw", ua, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const eph = await subtle().generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const as = new Uint8Array(await subtle().exportKey("raw", eph.publicKey));
  const shared = new Uint8Array(await subtle().deriveBits({ name: "ECDH", public: uaKey }, eph.privateKey, 256));
  const prkKey = await hmac(secret, shared);
  const ikm = await hmac(prkKey, cat(enc.encode("WebPush: info\0"), ua, as, new Uint8Array([1])));
  const salt = globalThis.crypto.getRandomValues(new Uint8Array(16));
  const prk = await hmac(salt, ikm);
  const cek = (await hmac(prk, cat(enc.encode("Content-Encoding: aes128gcm\0"), new Uint8Array([1])))).slice(0, 16);
  const nonce = (await hmac(prk, cat(enc.encode("Content-Encoding: nonce\0"), new Uint8Array([1])))).slice(0, 12);
  const key = await subtle().importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
  const data = typeof payload === "string" ? enc.encode(payload) : payload;
  const ct = new Uint8Array(await subtle().encrypt({ name: "AES-GCM", iv: nonce }, key, cat(data, new Uint8Array([2]))));
  const header = new Uint8Array(21); header.set(salt, 0); new DataView(header.buffer).setUint32(16, 4096); header[20] = as.length;
  return cat(header, as, ct);
}

// תקרה בטוחה למטען: שירותי פוש דוחים גוף מוצפן מעל ~4KB ב-400/413 (ממצא 1:
// יותר מחצי מהפושים נדחו ב-400, כנראה מטען גדול). חותכים לפני ההצפנה: קודם
// התמונה, אחר כך שורות גוף מהסוף, ולבסוף כותרת/גוף — שדות זהות (hex/tag/ctx
// קצר) נשמרים כדי שההקשה על ההתראה עדיין תפתח את המטוס הנכון.
export const PUSH_MAX_BYTES = 3500;
const bytesOf = o => enc.encode(JSON.stringify(o)).length;
export function fitPayload(payload) {
  if (!payload || typeof payload !== "object" || bytesOf(payload) <= PUSH_MAX_BYTES) return payload;
  const out = { ...payload };
  delete out.image;
  if (bytesOf(out) <= PUSH_MAX_BYTES) return out;
  if (out.ctx && typeof out.ctx === "object") { // ctx ארוך (שם/סוג) מקוצר, לא נזרק
    out.ctx = { ...out.ctx };
    for (const k of ["name", "type"]) if (typeof out.ctx[k] === "string") out.ctx[k] = out.ctx[k].slice(0, 60);
  }
  while (typeof out.body === "string" && out.body.includes("\n") && bytesOf(out) > PUSH_MAX_BYTES)
    out.body = out.body.slice(0, out.body.lastIndexOf("\n"));
  const clip = (s, max) => { // חיתוך לפי בתים, בלי לשבור תו רב-בתי
    let t = String(s || "");
    while (t && enc.encode(t).length > max) t = t.slice(0, Math.floor(t.length * 0.9));
    return t;
  };
  if (bytesOf(out) > PUSH_MAX_BYTES && typeof out.body === "string") out.body = clip(out.body, 600);
  if (bytesOf(out) > PUSH_MAX_BYTES && typeof out.title === "string") out.title = clip(out.title, 200);
  if (bytesOf(out) > PUSH_MAX_BYTES) { delete out.ctx; out.body = clip(out.body, 300); }
  return out;
}

// TTL של פוש הוא מספר שלם של שניות (RFC 8030). TTL שברי (order=cpaT שברי
// + 120) נדחה ב-400 על ידי הספק, המנוי הושהה ושלבי t60/over לא נוצרו
// (ממצא 1, סריקה כוללת 2026-12-20). מנרמלים כאן, בקו האחרון לפני הרשת,
// כדי שאף נתיב שליחה לא יוכל לשלוח שבר: ceil (לא לקצר חיי התראה),
// clamp ל-[0, 28 יום] (תקרה מקובלת אצל ספקי הפוש), לא-סופי = ברירת מחדל.
export const PUSH_TTL_MAX = 28 * 86400;
export function pushTtl(ttl) {
  const n = Number(ttl);
  return Number.isFinite(n) ? Math.min(PUSH_TTL_MAX, Math.max(0, Math.ceil(n))) : 600;
}
// גודל המטען כפי שהוא נשלח (אחרי fitPayload, לפני הצפנה) ו-host של הספק
// בלבד — לרישום שגיאת ספק בלי ה-endpoint המלא (הוא סוד של המנוי).
export const payloadBytes = payload => bytesOf(fitPayload(payload));
export const pushHost = endpoint => { try { return new URL(endpoint).hostname; } catch { return ""; } };

// Topic (RFC 8030) אטום: שלבי אותו מטוס/מקום שמחכים בתור הספק כשהטלפון
// כבוי/בלי רשת מתמוטטים להודעה האחרונה בלבד, במקום פרץ התראות ישנות עם
// רטט כפול כשחוזר החיבור. ה-tag עצמו (hex + locId, שהוא hash של שם מקום
// וקואורדינטות) לא יוצא לספק: HMAC-SHA256 עם חומר המפתח הפרטי של VAPID
// שכבר בידינו (לא נחשף ולא נרשם; הפרדת תחום בהודעה), חתוך ל-32 תווי
// base64url. אותו tag = אותו Topic (שלבים קורסים), מטוס/מקום אחר = Topic
// אחר. SOS מובחן מרגיל כדי שלא יקרוס לתוך שלב "מעליך" (ולהפך); שלב
// (a/t60/over) בכוונה לא בהודעה, אחרת שלבים לא יקרסו זה לתוך זה.
async function topicOf(payload, vapid) {
  const tag = String(payload?.tag || payload?.hex || "");
  if (!tag) return "";
  let key;
  try { key = unb64u(vapid?.privateJwk?.d || ""); } catch { key = new Uint8Array(0); }
  if (!key.length) key = enc.encode(String(vapid?.privateJwk?.d || vapid?.publicKey || ""));
  const kind = payload?.ctx?.sos ? "sos" : "std";
  return b64u(await hmac(key, enc.encode(`sky-topic\0${kind}\0${tag}`))).slice(0, 32);
}

// שליחה של הודעה אחת. מחזיר את קוד התשובה של שירות הפוש (201 = נשלח, 404/410 = המנוי כבר לא קיים)
// TTL חייב להיות מספר שלם: "245.8" נדחה ב-400 (סריקה 4: 7 מתוך 10 פושים נדחו כך)
export async function sendPush(sub, payload, vapid, subject, ttl = 600) {
  const body = await encrypt(JSON.stringify(fitPayload(payload)), sub.keys.p256dh, sub.keys.auth);
  const topic = await topicOf(payload, vapid);
  const r = await fetch(sub.endpoint, {
    method: "POST",
    headers: { Authorization: await vapidHeader(sub.endpoint, vapid, subject), "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream", TTL: String(pushTtl(ttl)), Urgency: "high", ...(topic ? { Topic: topic } : {}) },
    body,
    // בלי זה שירות פוש תקוע יכול להחזיק ריצת cron מעבר לדקה הבאה וליצור התראות כפולות
    signal: AbortSignal.timeout(5000)
  });
  return r.status;
}
