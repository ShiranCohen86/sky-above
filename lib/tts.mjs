// קול מגדל פיקוח מהשרת: Azure Speech REST, משפט אחד לבקשה (הלקוח מקשש בין
// משפטים ומעבד רדיו ב-Web Audio). בלי AZURE_SPEECH_KEY+AZURE_SPEECH_REGION
// כ-secrets ב-Worker מחזירים 501 כן, והלקוח נופל לקול המכשיר. המפתח לעולם
// לא מגיע ללקוח ולא לקוד. מטמון לפי hash של טקסט+שפה: דוגמה/חזרות לא
// שורפות מכסת F0 (0.5M תווים/חודש, 20 בקשות/דקה).
import { corsHeaders, writeAllowed } from "./cors.mjs";
import { allow } from "./ratelimit.mjs";
import { ttsShapeOk } from "./saytpl.mjs";

export const TTS_MAX_CHARS = 120; // משפט הכרזה ארוך ביותר; מעבר לזה לא שלנו
// תקציב תווים נגד שריפת מכסת F0 (0.5M/חודש) דרך פרוקסי ציבורי: IP אחד לא
// יכול לשרוף חודש בשעות, וגם כלל המשתמשים מוגבל ליום. מטמון פטור. המונה
// בזיכרון ה-isolate (לא מתמיד בין isolates/הפעלות) — לכן חובה F0 בלבד,
// שם התקרה הכספית היא אפס והכשל הוא fallback למכשיר, לא חשבון.
export const TTS_LIMITS = { ipMinReq: 12, globalMinReq: 18, ipMinChars: 700,
  globalMinChars: 1500, ipDayChars: 1500, globalDayChars: 16000 }; // סריקה 6, 57: IP אחד לא יותר מעשירית היום (כ-12 הכרזות), ורק משפטי הכרזה (saytpl.mjs)
const charBuckets = new Map(); // מפתחות IP -> { n, at }, מפונים מעל 5000
// מונים גלובליים במפה נפרדת שלא מפונה לעולם: הצפת מפתחות IP לא מאפסת
// את תקרת היום/דקה הגלובלית (זו ההגנה על מכסת F0 מול סיבוב כתובות).
const globalBuckets = new Map();
const bucketMap = key => key === "gr" || key === "gm" || key === "gd" ? globalBuckets : charBuckets;
// בדיקה-ואז-חיוב אטומיים לכל התקציבים יחד: בקשה שנדחית על תקציב אחד לא
// שורפת את האחרים (אחרת תוקף בתקרת היום מרוקן את תקציב הדקה של כולם).
function checkAll(entries, now) {
  for (const [key, amount, limit, windowMs] of entries) {
    const b = bucketMap(key).get(key);
    if ((!b || now - b.at >= windowMs) ? amount > limit : b.n + amount > limit) return false;
  }
  return true;
}
function spendAll(entries, now) { // entries: [key, amount, limit, windowMs]
  if (!checkAll(entries, now)) return false;
  for (const [key, amount, , windowMs] of entries) {
    const map = bucketMap(key), b = map.get(key);
    if (!b || now - b.at >= windowMs) {
      if (map === charBuckets && map.size > 5000) map.delete(map.keys().next().value);
      map.set(key, { n: amount, at: now });
    } else b.n += amount;
  }
  return true;
}
// רעיון 30: קול מגדל גם בצרפתית/רוסית/ערבית (קהל ישראלי רב־לשוני), כולם
// קולות גבריים של Azure; בלי secret הלקוח נופל לקול מכשיר באותה שפה,
// ואם גם כזה אין — לשפת הממשק (app.js/voice.js).
const VOICES = { he: ["he-IL", "he-IL-AvriNeural"], en: ["en-US", "en-US-ChristopherNeural"],
  fr: ["fr-FR", "fr-FR-HenriNeural"], ru: ["ru-RU", "ru-RU-DmitryNeural"], ar: ["ar-EG", "ar-EG-ShakirNeural"] };
const mem = new Map(); // hash -> ArrayBuffer, קטן ומוגבל; Cache API הוא העיקרי

export const xmlEsc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
  .replace(/"/g, "&quot;").replace(/'/g, "&apos;");

// SSML בטוח: הטקסט תמיד escaped, הקול/שפה מרשימה סגורה. טון מעט נמוך וקצב
// ATC מתון; עיבוד הרדיו האמיתי (bandpass/compressor/רחש) בלקוח.
export function ssml(text, lang) {
  const [locale, voice] = VOICES[lang];
  return `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="${locale}">` +
    `<voice name="${voice}"><prosody pitch="-6%" rate="+2%">${xmlEsc(text)}</prosody></voice></speak>`;
}

export const cleanTtsText = s => typeof s === "string"
  ? s.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim() : "";

async function hashOf(text, lang) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(VOICES[lang][1] + "|-6%|+2%\n" + lang + "\n" + text));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("");
}

const json = (req, body, status, extra = {}) => new Response(JSON.stringify(body),
  { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...corsHeaders(req), ...extra } });
const audio = (req, buf, hit) => new Response(buf, { status: 200, headers: {
  "Content-Type": "audio/mpeg", "Cache-Control": "public, max-age=86400",
  "X-TTS-Cache": hit ? "hit" : "miss", ...corsHeaders(req) } });

// POST /api/tts { text, lang } -> audio/mpeg (משפט אחד).
// deps לטסטים: { cache, fetcher }.
export async function handleTts(req, env = {}, deps = {}, ip = "?") {
  if (!writeAllowed(req)) return json(req, { error: "origin not allowed" }, 403);
  const key = env.AZURE_SPEECH_KEY, region = String(env.AZURE_SPEECH_REGION || "").toLowerCase();
  if (!key || !/^[a-z0-9-]+$/.test(region))
    return json(req, { error: "tts not configured" }, 501); // כן: הלקוח נופל למכשיר
  if (Number(req.headers.get("content-length")) > 4096)
    return json(req, { error: "body too large" }, 400);
  let body;
  try { body = JSON.parse(await readBody(req)); }
  catch { return json(req, { error: "json body required" }, 400); }
  const text = cleanTtsText(body && body.text), lang = body && body.lang;
  if (typeof lang !== "string" || !Object.hasOwn(VOICES, lang)) return json(req, { error: "lang must be he, en, fr, ru or ar" }, 400);
  if (!text || text.length > TTS_MAX_CHARS)
    return json(req, { error: `text must be 1-${TTS_MAX_CHARS} chars` }, 400);
  // סריקה 6, 57: רק משפטי הכרזה או שם קצר, לא שירות הקראה חופשי (הלקוח עובר לקול המכשיר)
  if (!ttsShapeOk(text)) return json(req, { error: "text is not an announcement" }, 400);

  // תקרה על עצם הבקשות, גם פגיעות מטמון: פטור תווים לא פטור מהצפה
  if (!allow("tts:" + ip, 60, 60000, deps.now || Date.now()))
    return json(req, { error: "too many requests" }, 429, { "Retry-After": "60" });
  const cache = deps.cache !== undefined ? deps.cache
    : (globalThis.caches && globalThis.caches.default) || null;
  const hash = await hashOf(text, lang), cacheKey = "https://tts-cache.invalid/" + hash;
  if (mem.has(hash)) return audio(req, mem.get(hash).slice(0), true);
  if (cache) {
    try {
      const hit = await cache.match(cacheKey);
      if (hit) { const buf = await hit.arrayBuffer(); memSet(hash, buf); return audio(req, buf.slice(0), true); }
    } catch { /* מטמון הוא בונוס, לא תנאי */ }
  }

  // קצב: הכרזה ~6 משפטים. 12/דקה ל-IP (2 הכרזות), תקרה גלובלית ל-isolate
  // שומרת על מכסת Azure F0 (20/דקה) גם מכמה משתמשים; מעבר לזה 429 והלקוח
  // נופל לקול מכשיר בלי לאבד את ההכרזה. מטמון נבדק לפני, אז חזרות לא נספרות.
  const now = deps.now || Date.now(), L = { ...TTS_LIMITS, ...(deps.limits || {}) };
  const chars = text.length;
  const ipEntries = [["ipr:" + ip, 1, L.ipMinReq, 60000],
    ["ipm:" + ip, chars, L.ipMinChars, 60000],
    ["ipd:" + ip, chars, L.ipDayChars, 86400000]];
  // בדיקה לפני חיוב: דחייה גלובלית לא שורפת תקציב IP ולהפך (אטומיות)
  if (!checkAll(ipEntries, now))
    return json(req, { error: "too many requests" }, 429, { "Retry-After": "60" });
  // תקרה גלובלית אמיתית ב-DO (ממצא 13): מונה isolate מתאפס בכל isolate
  // חדש, אז סיבוב isolates/כתובות היה שורף את מכסת F0. בלי deps.spend
  // (טסטים/מקומי) נשארים מוני ה-isolate הישנים כגיבוי.
  const globalOk = deps.spend
    ? await deps.spend([["tts-min-req", 1, L.globalMinReq, 60000],
        ["tts-min-chars", chars, L.globalMinChars, 60000],
        ["tts-day-chars", chars, L.globalDayChars, 86400000]]).catch(() => false)
    : spendAll([["gr", 1, L.globalMinReq, 60000], ["gm", chars, L.globalMinChars, 60000],
        ["gd", chars, L.globalDayChars, 86400000]], now);
  if (!globalOk) return json(req, { error: "too many requests" }, 429, { "Retry-After": "60" });
  spendAll(ipEntries, now); // כבר נבדק; חיוב אחרי שהגלובלי אישר

  const fetcher = deps.fetcher || fetch;
  let r;
  try {
    r = await fetcher(`https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`, {
      method: "POST",
      headers: {
        "Ocp-Apim-Subscription-Key": key,
        "Content-Type": "application/ssml+xml",
        "X-Microsoft-OutputFormat": "audio-24khz-48kbitrate-mono-mp3",
        "User-Agent": "sky-above"
      },
      body: ssml(text, lang),
      signal: AbortSignal.timeout ? AbortSignal.timeout(8000) : undefined
    });
  } catch { return json(req, { error: "tts upstream unavailable" }, 502); }
  if (!r.ok) return json(req, { error: "tts upstream " + r.status }, r.status === 429 ? 429 : 502,
    r.status === 429 ? { "Retry-After": "60" } : {});
  const buf = await r.arrayBuffer(), u8 = new Uint8Array(buf);
  const mp3 = u8.length > 3 && ((u8[0] === 0x49 && u8[1] === 0x44 && u8[2] === 0x33) ||
    (u8[0] === 0xff && (u8[1] & 0xe0) === 0xe0));
  if (!mp3 || buf.byteLength > 524288) return json(req, { error: "tts bad audio" }, 502);
  memSet(hash, buf);
  if (cache) {
    try {
      await cache.put(cacheKey, new Response(buf.slice(0), {
        headers: { "Content-Type": "audio/mpeg", "Cache-Control": "public, s-maxage=604800" } }));
    } catch { /* לא מפיל תשובה טובה */ }
  }
  return audio(req, buf, false);
}

function memSet(hash, buf) {
  if (mem.size >= 64) mem.delete(mem.keys().next().value);
  mem.set(hash, buf.slice(0));
}
export const clearTtsCache = () => { mem.clear(); charBuckets.clear(); globalBuckets.clear(); };

// גוף עם תקרה זורמת: לא קוראים JSON ענק לזיכרון לפני בדיקת גודל
async function readBody(req) {
  if (!req.body || !req.body.getReader) {
    const t = await req.text();
    if (t.length > 4096) throw new Error("body too large");
    return t;
  }
  const reader = req.body.getReader(), dec = new TextDecoder();
  let out = "", total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > 4096) { try { await reader.cancel(); } catch {} throw new Error("body too large"); }
    out += dec.decode(value, { stream: true });
  }
  return out + dec.decode();
}
