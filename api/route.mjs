// השמיים מעלינו ב-Vercel: GET /api/route?call=ELY5176 מחזיר מאיפה לאן הטיסה טסה.
import { route, validCall } from "../lib/route.mjs";

import { allow, clientIp } from "../lib/ratelimit.mjs";
import { corsHeaders } from "../lib/cors.mjs";

let CORS = {};
const json = (body, status = 200, extra = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...CORS, ...extra } });

export function OPTIONS(request) { return new Response(null, { headers: corsHeaders(request) }); }

export async function GET(request) {
  CORS = corsHeaders(request);
  if (!allow("route:" + clientIp(request), 120)) return json({ error: "too many requests" }, 429, { "Retry-After": "60" });
  const call = (new URL(request.url).searchParams.get("call") || "").trim().toUpperCase();
  if (!validCall(call)) return json({ error: "call is required" }, 400);
  try {
    // מסלול של מספר טיסה כמעט לא משתנה, אז שומרים אותו ליום. תשובה ריקה נשמרת רק 5 דקות,
    // כדי שמסלול שיתווסף למקור יופיע בקרוב ולא ייחסם במטמון.
    const r = await route(call);
    const cache = r ? { "Cache-Control": "public, max-age=21600", "CDN-Cache-Control": "max-age=86400" }
      : { "Cache-Control": "public, max-age=300", "CDN-Cache-Control": "max-age=300" };
    return json({ route: r }, 200, cache);
  } catch (e) {
    return json({ error: String(e.message || e) }, 502);
  }
}
