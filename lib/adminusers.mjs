// מסך ניהול משתמשים: מטא-נתוני request רגילים בלבד (בלי fingerprinting, בלי IP),
// והקרנה בטוחה של מנויי הפוש למנהל — בלי endpoint, בלי מפתחות, בלי טוקנים.
import { validSub, localTime, inQuiet, quietHours, capFor, DAILY_CAP } from "./pushhub.mjs";

const cleanStr = (v, max = 80) => typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f<>]/g, "").trim().slice(0, max) : "";

// פרסור גס של User-Agent לתוויות מכשיר/דפדפן/מערכת. לא שומרים את ה-UA הגולמי:
// תווית גסה מספיקה לתמיכה, והיא לא מזהה מכשיר יחיד.
export function parseUa(ua) {
  const s = typeof ua === "string" ? ua.slice(0, 512) : "";
  if (!s) return {};
  let device = "", os = "", browser = "";
  if (/iPhone/.test(s)) { device = "iPhone"; os = "iOS"; }
  else if (/iPad/.test(s)) { device = "iPad"; os = "iPadOS"; }
  else if (/Android/.test(s)) { device = /Mobile/.test(s) ? "Android phone" : "Android tablet"; os = "Android"; }
  else if (/Windows/.test(s)) { device = "Windows PC"; os = "Windows"; }
  else if (/Macintosh|Mac OS X/.test(s)) { device = "Mac"; os = "macOS"; }
  else if (/Linux/.test(s)) { device = "Linux"; os = "Linux"; }
  const ver = re => { const m = s.match(re); return m ? " " + m[1] : ""; };
  if (/Edg\//.test(s)) browser = "Edge" + ver(/Edg\/(\d+)/);
  else if (/SamsungBrowser\//.test(s)) browser = "Samsung Internet" + ver(/SamsungBrowser\/(\d+)/);
  else if (/OPR\//.test(s)) browser = "Opera" + ver(/OPR\/(\d+)/);
  else if (/Firefox\//.test(s)) browser = "Firefox" + ver(/Firefox\/(\d+)/);
  else if (/CriOS\//.test(s)) browser = "Chrome" + ver(/CriOS\/(\d+)/);
  else if (/Chrome\//.test(s)) browser = "Chrome" + ver(/Chrome\/(\d+)/);
  else if (/Safari\//.test(s)) browser = "Safari" + ver(/Version\/(\d+)/);
  return { ...(device ? { device } : {}), ...(os ? { os } : {}), ...(browser ? { browser } : {}) };
}

// מה שה-request עצמו מספר לשרת בסנכרון: UA, שפת דפדפן, ומיקום/ספק גסים של
// Cloudflare (request.cf). ה-IP לא נקרא כאן ולא נשמר; נשמרים רק עיר/מדינה/ספק.
export function requestMeta(req, now = Date.now()) {
  const h = req && req.headers, cf = (req && req.cf) || {};
  const get = n => { try { return h && typeof h.get === "function" ? h.get(n) || "" : ""; } catch { return ""; } };
  const lang = (get("accept-language").split(",")[0] || "").trim();
  const meta = {
    ...parseUa(get("user-agent")),
    ...( /^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})?$/.test(lang) ? { acceptLang: lang } : {}),
    ...(cleanStr(cf.city) ? { city: cleanStr(cf.city) } : {}),
    ...(cleanStr(cf.country, 8) ? { country: cleanStr(cf.country, 8) } : {}),
    ...(cleanStr(cf.asOrganization) ? { isp: cleanStr(cf.asOrganization) } : {}),
    at: now
  };
  return meta;
}

// למה המשתמש לא מקבל התראות עכשיו, בקוד אחד (המסך כותב אותו במשפט). null = הכול תקין, פשוט לא עבר מטוס מתאים
// today: המונה של המיקום החי. saved: המונה הגבוה ביותר של מקום שמור. לכל מקום תקרה משלו, ושם המקום לא יוצא לכאן (DUET-11)
export function whyNoAlert(s, now, { valid, paused, watch, today, saved = 0 }) {
  if (!valid) return { code: "invalid" };
  if (paused) return { code: s.pushError === 401 || s.pushError === 403 ? "auth" : "rejected", until: s.disabledUntil };
  if (!watch) return { code: "no-watch" };
  if (today >= DAILY_CAP) return { code: "cap" };
  if (saved >= DAILY_CAP) return { code: "cap", saved: true };
  if (inQuiet(s, now)) { const [from, to] = quietHours(s); return { code: "quiet", from, to }; }
  // התקרה הנמוכה של "ממש מעליך": רק למי שבחר בסוג הזה. סוגים אחרים עדיין נשלחים
  const over = capFor({ cat: "over" });
  if (Array.isArray(s.alerts) && s.alerts.includes("over")) {
    if (today >= over) return { code: "cap-over" };
    if (saved >= over) return { code: "cap-over", saved: true };
  }
  return null;
}
// לא חוסם התראות, אבל כדאי לדעת: מיקום ישן או אפליקציה שלא נפתחה. השרת ממשיך להתריע לפי המקום האחרון עד 45 יום
export function worthNoting(s, now) {
  const DAY = 86400000, locAt = Number.isFinite(s.locAt) ? s.locAt : s.updated;
  if (Number.isFinite(s.updated) && now - s.updated > 14 * DAY) return { code: "away", days: Math.floor((now - s.updated) / DAY) };
  if (Number.isFinite(locAt) && now - locAt > 3 * DAY && s.manual !== true) return { code: "old-loc", days: Math.floor((now - locAt) / DAY) };
  return null;
}
// מיקום מעוגל לכ-1 ק"מ. המדויק יוצא רק בלחיצה, נקודה אחת בכל פעם, ונרשם ביומן (2.49, שיפור 18)
const round2 = n => Math.round(n * 100) / 100;
export async function exactLoc(storage, id) {
  if (typeof id !== "string" || !/^[0-9a-f]{8}$/.test(id)) return null;
  for (const [k, s] of await storage.list({ prefix: "sub:" + id })) if (k.slice(4, 12) === id && validSub(s)) return { lat: s.lat, lon: s.lon };
  return null;
}
// רשימת המשתמשים למנהל. שדות מפורשים אחד-אחד (allowlist): שדה חדש ברשומת
// המנוי לא דולף לכאן בטעות, וסודות (endpoint/keys/tokenHash) לא יוצאים.
export async function adminUsers(storage, now = Date.now()) {
  const subs = await storage.list({ prefix: "sub:" });
  const caps = await storage.list({ prefix: "cap:" });
  const users = [];
  for (const [k, s] of subs) {
    if (!s || typeof s !== "object") continue;
    const id = k.slice(4);
    const valid = validSub(s);
    const paused = !!(s.disabledUntil && now < s.disabledUntil);
    const watch = (Array.isArray(s.alerts) && s.alerts.length) || (Array.isArray(s.flights) && s.flights.length) || (Array.isArray(s.hexes) && s.hexes.length);
    const state = !valid ? "invalid" : paused ? "paused" : !watch ? "no-watch" : inQuiet(s, now) ? "quiet" : "active";
    const day = valid ? localTime(s, now).day : "";
    const today = valid ? caps.get(`cap:${id}:${day}`) || 0 : 0;
    const saved = valid && Array.isArray(s.places) ? Math.max(0, ...s.places.map(p => caps.get(`cap:${id}:${p?.id}:${day}`) || 0)) : 0;
    users.push({
      id: id.slice(0, 8),
      state,
      why: whyNoAlert(s, now, { valid, paused, watch, today, saved }),
      note: valid && watch && !paused ? worthNoting(s, now) : null,
      created: Number.isFinite(s.created) ? s.created : null,
      updated: Number.isFinite(s.updated) ? s.updated : null,
      loc: valid ? { lat: round2(s.lat), lon: round2(s.lon), acc: Number.isFinite(s.acc) ? s.acc : null,
        at: Number.isFinite(s.locAt) ? s.locAt : (Number.isFinite(s.updated) ? s.updated : null),
        exact: s.locExact === true } : null,
      settings: {
        alerts: Array.isArray(s.alerts) ? s.alerts.map(a => cleanStr(a, 20)).filter(Boolean).slice(0, 20) : [],
        flights: Array.isArray(s.flights) ? s.flights.map(f => cleanStr(f, 16)).filter(Boolean).slice(0, 20) : [],
        hexes: Array.isArray(s.hexes) ? s.hexes.length : 0,
        places: Array.isArray(s.places) ? s.places.length : 0, // מספר בלבד: שמות/מיקומי מקומות לא יוצאים לאדמין
        lead: Number.isFinite(s.lead) ? s.lead : null,
        near: Number.isFinite(s.near) ? s.near : null,
        quiet: s.quiet !== false,
        sound: s.sound !== false,
        voice: s.voice === true,
        digest: s.digest === true,
        lang: s.lang === "en" ? "en" : "he",
        zone: cleanStr(s.zone, 64) || null,
        ver: /^\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(s.ver || "") ? s.ver : null
      },
      meta: s.meta && typeof s.meta === "object" ? {
        device: cleanStr(s.meta.device, 40) || null, os: cleanStr(s.meta.os, 40) || null,
        browser: cleanStr(s.meta.browser, 40) || null, acceptLang: cleanStr(s.meta.acceptLang, 20) || null,
        city: cleanStr(s.meta.city) || null, country: cleanStr(s.meta.country, 8) || null,
        isp: cleanStr(s.meta.isp) || null, at: Number.isFinite(s.meta.at) ? s.meta.at : null
      } : null,
      activity: {
        pushes: Number.isFinite(s.pushCount) ? s.pushCount : 0,
        today: Number.isFinite(today) ? today : 0,
        shown: s.shown && [s.shown.n, s.shown.sent, s.shown.at].every(Number.isFinite) ? { n: Math.min(s.shown.n, s.shown.sent), sent: s.shown.sent, at: s.shown.at } : null,
        lastPushAt: Number.isFinite(s.lastPushAt) ? s.lastPushAt : (Number.isFinite(s.lastOkPushAt) ? s.lastOkPushAt : null),
        lastAlert: s.lastAlert && typeof s.lastAlert === "object" && Number.isFinite(s.lastAlert.at)
          ? { at: s.lastAlert.at, cat: cleanStr(s.lastAlert.cat, 20), call: cleanStr(s.lastAlert.call, 16) } : null,
        pushError: Number.isFinite(s.pushError) ? s.pushError : null,
        pushErrorAt: Number.isFinite(s.pushErrorAt) ? s.pushErrorAt : null,
        authStreak: Number.isFinite(s.authStreak) ? s.authStreak : 0,
        pausedUntil: paused ? s.disabledUntil : null
      }
    });
  }
  users.sort((a, b) => (b.updated || 0) - (a.updated || 0));
  // שגיאת הספק האחרונה (בלי endpoint): אותה רשומה ש-/health חושף
  const lpe = await storage.get("pushErrLast");
  const lastPushError = lpe && typeof lpe === "object" && Number.isFinite(lpe.at)
    ? { status: Number.isFinite(lpe.status) ? lpe.status : null, host: cleanStr(lpe.host, 80),
        ttl: Number.isFinite(lpe.ttl) ? lpe.ttl : null, bytes: Number.isFinite(lpe.bytes) ? lpe.bytes : null, at: lpe.at } : null;
  return { users, at: now, lastPushError };
}
