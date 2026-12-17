// השמיים מעלינו - שרת קטן שמושך נתוני טיסות מכל המקורות במקביל ומחזיר אותם לאפליקציה.
// הדפדפן לא יכול לפנות למקורות ישירות (הם חוסמים בקשות מדפדפן), ולכן האפליקציה פונה לכאן.

import { planes } from "../../lib/flights.mjs";

const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET, OPTIONS" };
const json = (body, status = 200, extra = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...CORS, ...extra } });

export default {
  async fetch(req, env, ctx) {
    if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
    const u = new URL(req.url);
    if (u.pathname === "/" ) return json({ ok: true, name: "sky-above-api" });
    if (u.pathname !== "/planes") return json({ error: "not found" }, 404);
    const la = Number(u.searchParams.get("lat")), lo = Number(u.searchParams.get("lon"));
    if (!u.searchParams.get("lat") || !u.searchParams.get("lon") || !Number.isFinite(la) || !Number.isFinite(lo) || Math.abs(la) > 90 || Math.abs(lo) > 180)
      return json({ error: "lat and lon are required" }, 400);
    // מעגלים את המיקום כדי שמשתמשים קרובים יחלקו את אותה תשובה, ושומרים אותה ל-5 שניות
    const rla = la.toFixed(2), rlo = lo.toFixed(2);
    const key = new Request(`https://cache.sky-above/planes/${rla}/${rlo}`);
    const cache = typeof caches !== "undefined" ? caches.default : null;
    if (cache) { const hit = await cache.match(key); if (hit) return hit; }
    const data = await planes(rla, rlo);
    if (!data.sources.length) return json({ error: "no source", failed: data.failed, errors: data.errors }, 502);
    const resp = json(data, 200, { "Cache-Control": "public, max-age=5" });
    if (cache) ctx.waitUntil(cache.put(key, resp.clone()));
    return resp;
  }
};
