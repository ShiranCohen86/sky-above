// יציאת גיבוי בלבד: GET /api/planes?lat=..&lon=..&src=fi|lol|both - ה-Worker פונה
// לכאן כמקור מבוקש נכשל ישירות מ-Cloudflare (בעיקר adsb.fi). האפליקציה עצמה
// פונה ל-/api באותו origin של ה-Worker.
// src קובע אילו מקורות מותר למשוך כאן: fi = רק adsb.fi (בלי לגעת במכסת
// adsb.lol היומית), lol = רק adsb.lol, both = שניהם. בלי src = fi בלבד,
// ברירת המחדל הבטוחה למכסה; העשרת lol חייבת לבקש אותה במפורש.
import { planesCached, snapCell } from "../lib/flights.mjs";

import { allow, vercelIp, ipKey } from "../lib/ratelimit.mjs";
import { corsHeaders } from "../lib/cors.mjs";

const json = (req, body, status = 200, extra = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...corsHeaders(req), ...extra } });

export function OPTIONS(request) { return new Response(null, { headers: corsHeaders(request) }); }

// השוואה בזמן קבוע, כדי שזמן התשובה לא יסגיר כמה תווים של המפתח נכונים
export function sameKey(a, b) {
  let d = a.length ^ b.length;
  for (let i = 0; i < b.length; i++) d |= (a.charCodeAt(i) || 0) ^ b.charCodeAt(i);
  return d === 0;
}

export const sourcesForSrc = src => {
  if (src === "both") return ["adsb.fi", "adsb.lol"];
  const map = { fi: "adsb.fi", lol: "adsb.lol", fly: "FlyItalyADSB" };
  const list = String(src || "").split(",").map(x => map[x.trim()]).filter(Boolean);
  return list.length ? [...new Set(list)] : ["adsb.fi"];
};

export async function GET(request) {
  // סוד משותף אופציונלי: כש-PLANES_API_KEY מוגדר כאן וב-Worker, רק ה-Worker
  // יכול להשתמש ביציאת הגיבוי. לא מוגדר = כמו קודם (הבעלים מגדיר בשני הצדדים).
  const want = String(globalThis.process?.env?.PLANES_API_KEY || "").trim();
  const keyed = !!want && sameKey(request.headers.get("x-sky-key") || "", want);
  if (want && !keyed) return json(request, { error: "forbidden" }, 403);
  // ולידציה לפני הדליים: בקשה פגומה לא שורפת תקציב IP/גלובלי של בקשות תקינות
  const u = new URL(request.url);
  const latRaw = (u.searchParams.get("lat") || "").trim(), lonRaw = (u.searchParams.get("lon") || "").trim();
  const la = Number(latRaw), lo = Number(lonRaw);
  if (!latRaw || !lonRaw || !Number.isFinite(la) || !Number.isFinite(lo) || Math.abs(la) > 90 || Math.abs(lo) > 180)
    return json(request, { error: "lat and lon are required" }, 400);
  // ה-Worker עם המפתח יוצא מכתובות משותפות של Cloudflare, אז המגבלה לפי כתובת חלה רק על בקשה בלי מפתח
  if (!keyed && !allow("planes:" + ipKey(vercelIp(request)), 60)) return json(request, { error: "too many requests" }, 429, { "Retry-After": "60" });
  // גם עם מפתח: תקרה למופע על קריאות מקור (ממצא 7). ה-Worker כבר מגביל
  // גלובלית ב-DO; כאן זה בלם שני, ומטמון התא למטה חותך את רוב הקריאות.
  if (!allow("planes:global", 90)) return json(request, { error: "too many requests" }, 429, { "Retry-After": "60" });
  // מיקום מוצמד לאותה רשת תאים כמו ה-Worker (snapCell, 0.1 מעלות):
  // קואורדינטות אקראיות לא מייצרות פנייה חדשה למקורות על כל בקשה,
  // ומשתמשים קרובים חולקים את אותה תשובה במטמון. הרדיוס של 111 ק"מ מכסה את ההפרש
  const data = await planesCached(snapCell(la), snapCell(lo), {
    key: (globalThis.process?.env?.ADSB_LOL_API_KEY) || "",
    flyKey: (globalThis.process?.env?.FLYITALYADSB_API_KEY) || "",
    flyGate: async () => allow("fly:global", 20), // בלם isolate על מכסת FlyItaly החינמית (30/דקה)
    sources: sourcesForSrc(u.searchParams.get("src"))
  });
  // גם בכשל מחזירים ספירה כנה לפי מקור, כדי שה-Worker יספור lol שנשרף כאן
  if (!data.sources.length) return json(request, { error: "no source", failed: data.failed, failCode: data.failCode || {},
    calls: data.calls, fiCalls: data.fiCalls, lolCalls: data.lolCalls, flyCalls: data.flyCalls }, 502);
  // מטמון CDN של 30 שניות לתא מיקום+src, כדי לא להציף את המקורות
  // 2.47.1: המטמון בזיכרון (עד 25 שניות) ועוד 30 שניות CDN הגיעו לנתון בן כמעט דקה. ה-CDN שומר רק עד שהגיל הכולל מגיע ל-30 שניות
  return json(request, data, 200, { "Cache-Control": "public, max-age=10", "CDN-Cache-Control": `max-age=${Math.max(1, 30 - (Number(data.age) || 0))}` });
}
