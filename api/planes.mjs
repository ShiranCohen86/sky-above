// יציאת גיבוי בלבד: GET /api/planes?lat=..&lon=..&src=fi|lol|both - ה-Worker פונה
// לכאן כמקור מבוקש נכשל ישירות מ-Cloudflare (בעיקר adsb.fi). האפליקציה עצמה
// פונה ל-/api באותו origin של ה-Worker.
// src קובע אילו מקורות מותר למשוך כאן: fi = רק adsb.fi (בלי לגעת במכסת
// adsb.lol היומית), lol = רק adsb.lol, both = שניהם. בלי src = fi בלבד,
// ברירת המחדל הבטוחה למכסה; העשרת lol חייבת לבקש אותה במפורש.
import { planes } from "../lib/flights.mjs";

import { allow, vercelIp, ipKey } from "../lib/ratelimit.mjs";
import { corsHeaders } from "../lib/cors.mjs";

const json = (req, body, status = 200, extra = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...corsHeaders(req), ...extra } });

export function OPTIONS(request) { return new Response(null, { headers: corsHeaders(request) }); }

export const sourcesForSrc = src =>
  src === "lol" ? ["adsb.lol"] : src === "both" ? ["adsb.fi", "adsb.lol"] : ["adsb.fi"];

export async function GET(request) {
  // סוד משותף אופציונלי: כש-PLANES_API_KEY מוגדר כאן וב-Worker, רק ה-Worker
  // יכול להשתמש ביציאת הגיבוי. לא מוגדר = כמו קודם (הבעלים מגדיר בשני הצדדים).
  const want = globalThis.process?.env?.PLANES_API_KEY || "";
  if (want && request.headers.get("x-sky-key") !== want) return json(request, { error: "forbidden" }, 403);
  if (!allow("planes:" + ipKey(vercelIp(request)), 60)) return json(request, { error: "too many requests" }, 429, { "Retry-After": "60" });
  const u = new URL(request.url);
  const la = Number(u.searchParams.get("lat")), lo = Number(u.searchParams.get("lon"));
  if (!u.searchParams.get("lat") || !u.searchParams.get("lon") || !Number.isFinite(la) || !Number.isFinite(lo) || Math.abs(la) > 90 || Math.abs(lo) > 180)
    return json(request, { error: "lat and lon are required" }, 400);
  // מיקום מוצמד לרשת של 0.05 מעלות (כ-5 ק"מ): קואורדינטות אקראיות לא מייצרות פנייה חדשה למקורות על כל בקשה,
  // ומשתמשים קרובים חולקים את אותה תשובה במטמון. הרדיוס של 92 ק"מ מכסה את ההפרש
  const snap = v => (Math.round(v * 20) / 20).toFixed(2);
  const data = await planes(snap(la), snap(lo), {
    key: (globalThis.process?.env?.ADSB_LOL_API_KEY) || "",
    sources: sourcesForSrc(u.searchParams.get("src"))
  });
  // גם בכשל מחזירים ספירה כנה לפי מקור, כדי שה-Worker יספור lol שנשרף כאן
  if (!data.sources.length) return json(request, { error: "no source", failed: data.failed,
    calls: data.calls, fiCalls: data.fiCalls, lolCalls: data.lolCalls }, 502);
  // מטמון CDN של 30 שניות לתא מיקום+src, כדי לא להציף את המקורות
  return json(request, data, 200, { "Cache-Control": "public, max-age=10", "CDN-Cache-Control": "max-age=30" });
}
