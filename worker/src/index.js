// השמיים מעלינו - שרת קטן שמושך נתוני טיסות מכל המקורות במקביל ומחזיר אותם לאפליקציה.
// הדפדפן לא יכול לפנות למקורות ישירות (הם חוסמים בקשות מדפדפן), ולכן האפליקציה פונה לכאן.

const NM = 50; // רדיוס במיילים ימיים
const SOURCES = [
  { name: "adsb.fi", url: (la, lo) => `https://opendata.adsb.fi/api/v3/lat/${la}/lon/${lo}/dist/${NM}` },
  { name: "airplanes.live", url: (la, lo) => `https://api.airplanes.live/v2/point/${la}/${lo}/${NM}` },
  { name: "adsb.lol", url: (la, lo) => `https://api.adsb.lol/v2/point/${la}/${lo}/${NM}` }
];
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET, OPTIONS" };

const json = (body, status = 200, extra = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...CORS, ...extra } });

async function fromSource(s, la, lo) {
  const r = await fetch(s.url(la, lo), {
    headers: { "User-Agent": "SkyAbove/1.0 (+https://github.com/ShiranCohen86/sky-above)", Accept: "application/json" },
    signal: AbortSignal.timeout(6000)
  });
  if (!r.ok) throw new Error(`HTTP ${r.status} ${(await r.text()).slice(0, 120).replace(/\s+/g, " ")}`);
  const j = await r.json();
  return j.ac || j.aircraft || [];
}

export async function planes(la, lo) {
  const res = await Promise.allSettled(SOURCES.map(s => fromSource(s, la, lo)));
  const best = new Map();
  const ok = [], failed = [], errors = {};
  res.forEach((r, i) => {
    if (r.status !== "fulfilled") { failed.push(SOURCES[i].name); errors[SOURCES[i].name] = String(r.reason && r.reason.message || r.reason); return; }
    ok.push(SOURCES[i].name);
    for (const a of r.value) {
      if (!a || !a.hex) continue;
      const o = best.get(a.hex);
      if (!o || (a.seen_pos ?? 99) < (o.seen_pos ?? 99)) best.set(a.hex, a);
    }
  });
  return { ac: [...best.values()], sources: ok, failed, errors, now: Date.now() };
}

export default {
  async fetch(req, env, ctx) {
    if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
    const u = new URL(req.url);
    if (u.pathname === "/" ) return json({ ok: true, name: "sky-above-api" });
    if (u.pathname !== "/planes") return json({ error: "not found" }, 404);
    const la = Number(u.searchParams.get("lat")), lo = Number(u.searchParams.get("lon"));
    if (!Number.isFinite(la) || !Number.isFinite(lo) || Math.abs(la) > 90 || Math.abs(lo) > 180)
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
