// יציאת גיבוי בלבד: GET /api/planes?lat=..&lon=.. - ה-Worker פונה לכאן רק כשמקורות הטיסות
// חוסמים את יציאת Cloudflare. האפליקציה עצמה פונה ל-/api באותו origin של ה-Worker.
import { planes } from "../lib/flights.mjs";

import { allow, vercelIp, ipKey } from "../lib/ratelimit.mjs";
import { corsHeaders } from "../lib/cors.mjs";

const json = (req, body, status = 200, extra = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...corsHeaders(req), ...extra } });

export function OPTIONS(request) { return new Response(null, { headers: corsHeaders(request) }); }

export async function GET(request) {
  // מפתח משותף עם ה-Worker (PLANES_API_KEY בשני הצדדים): בלעדיו הגיבוי פתוח לכל אחד, ואפשר לשרוף לו מכסה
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
  const data = await planes(snap(la), snap(lo), { key: (globalThis.process?.env?.ADSB_LOL_API_KEY) || "" });
  if (!data.sources.length) return json(request, { error: "no source", failed: data.failed }, 502);
  // מטמון CDN של 8 שניות לתא מיקום (כמו המטמון ב-Worker). עם מפתח: פרטי, כדי שה-CDN לא יגיש בלי בדיקה
  return json(request, data, 200, want ? { "Cache-Control": "private, no-store" } : { "Cache-Control": "public, max-age=8", "CDN-Cache-Control": "max-age=8" });
}
