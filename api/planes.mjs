// השמיים מעלינו ב-Vercel: GET /api/planes?lat=..&lon=.. מחזיר את המטוסים סביב המיקום.
import { planes } from "../lib/flights.mjs";

import { allow, clientIp } from "../lib/ratelimit.mjs";
import { corsHeaders } from "../lib/cors.mjs";

const json = (req, body, status = 200, extra = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...corsHeaders(req), ...extra } });

export function OPTIONS(request) { return new Response(null, { headers: corsHeaders(request) }); }

export async function GET(request) {
  if (!allow("planes:" + clientIp(request), 300)) return json(request, { error: "too many requests" }, 429, { "Retry-After": "60" });
  const u = new URL(request.url);
  const la = Number(u.searchParams.get("lat")), lo = Number(u.searchParams.get("lon"));
  if (!u.searchParams.get("lat") || !u.searchParams.get("lon") || !Number.isFinite(la) || !Number.isFinite(lo) || Math.abs(la) > 90 || Math.abs(lo) > 180)
    return json(request, { error: "lat and lon are required" }, 400);
  const data = await planes(la.toFixed(2), lo.toFixed(2));
  if (!data.sources.length) return json(request, { error: "no source", failed: data.failed }, 502);
  // המטמון של Vercel שומר את התשובה ל-30 שניות לתא מיקום, כדי לא להציף את המקורות
  return json(request, data, 200, { "Cache-Control": "public, max-age=10", "CDN-Cache-Control": "max-age=30" });
}
