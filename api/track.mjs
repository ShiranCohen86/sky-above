// השמיים מעלינו ב-Vercel: GET /api/track?hex=abc123 מחזיר היסטוריית מסלול מ-OpenSky, אם יש.
import { track, validHex } from "../lib/track.mjs";
import { allow, clientIp } from "../lib/ratelimit.mjs";
import { corsHeaders } from "../lib/cors.mjs";

let CORS = {};
const json = (body, status = 200, extra = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...CORS, ...extra } });

export function OPTIONS(request) { return new Response(null, { headers: corsHeaders(request) }); }

export async function GET(request) {
  CORS = corsHeaders(request);
  if (!allow("track:" + clientIp(request), 60)) return json({ error: "too many requests" }, 429, { "Retry-After": "60" });
  const hex = (new URL(request.url).searchParams.get("hex") || "").trim().toLowerCase();
  if (!validHex(hex)) return json({ error: "hex is required" }, 400);
  try {
    const t = await track(hex);
    // מסלול חי מתעדכן לאט; מטמון קצר חוסך קרדיטים של OpenSky
    return json({ track: t }, 200, { "Cache-Control": "public, max-age=60", "CDN-Cache-Control": "max-age=60" });
  } catch (e) {
    return json({ track: null, error: String(e.message || e) }, 200);
  }
}
