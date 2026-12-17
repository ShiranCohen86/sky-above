// השמיים מעלינו ב-Vercel: GET /api/route?call=ELY5176 מחזיר מאיפה לאן הטיסה טסה.
import { route, validCall } from "../lib/route.mjs";

const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET, OPTIONS" };
const json = (body, status = 200, extra = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...CORS, ...extra } });

export function OPTIONS() { return new Response(null, { headers: CORS }); }

export async function GET(request) {
  const call = (new URL(request.url).searchParams.get("call") || "").trim().toUpperCase();
  if (!validCall(call)) return json({ error: "call is required" }, 400);
  try {
    // מסלול של מספר טיסה כמעט לא משתנה, אז שומרים את התשובה ליום
    return json({ route: await route(call) }, 200, { "Cache-Control": "public, max-age=21600", "CDN-Cache-Control": "max-age=86400" });
  } catch (e) {
    return json({ error: String(e.message || e) }, 502);
  }
}
