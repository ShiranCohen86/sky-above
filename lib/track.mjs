// היסטוריית מסלול אמיתית מ-OpenSky (endpoint ניסיוני /tracks/all), אנונימי בלבד,
// עם מטמון ומגבלת קצב ב-API. קרדיט: OpenSky Network, שימוש לא מסחרי.
export const validHex = h => /^[0-9a-f]{6}$/.test(h || "");
const cache = new Map(); // hex -> {at, data}
// path של OpenSky: [time, lat, lon, baro_altitude_m, true_track, on_ground]
// מחזירים נקודות אוויר בלבד, מדוללות ל-400 לכל היותר, כ-[lat, lon, altM, time]
export function parseTrack(j) {
  const path = (j?.path || []).filter(w => Array.isArray(w) && w[1] != null && w[2] != null && !w[5]);
  if (path.length < 2) return null;
  const step = Math.max(1, Math.ceil(path.length / 400));
  const pts = [];
  for (let i = 0; i < path.length; i += step) pts.push([path[i][1], path[i][2], path[i][3] ?? null, path[i][0]]);
  const last = path[path.length - 1];
  if (pts[pts.length - 1][3] !== last[0]) pts.push([last[1], last[2], last[3] ?? null, last[0]]);
  return { hex: j.icao24 || "", callsign: (j.callsign || "").trim(), start: j.startTime || pts[0][3], end: j.endTime || last[0], points: pts, source: "opensky" };
}
export async function track(hex, fetcher = fetch) {
  if (!validHex(hex)) return null;
  const c = cache.get(hex);
  if (c && Date.now() - c.at < 120000) return c.data;
  const url = `https://opensky-network.org/api/tracks/all?icao24=${hex}&time=0`;
  const r = await fetcher(url, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(8000) });
  if (r.status === 404 || r.status === 429) { // אין מסלול או נגמרו הקרדיטים: לא שגיאה למשתמש
    if (cache.size > 500) cache.delete(cache.keys().next().value);
    cache.set(hex, { at: Date.now(), data: null });
    return null;
  }
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const data = parseTrack(await r.json());
  if (cache.size > 500) cache.delete(cache.keys().next().value);
  cache.set(hex, { at: Date.now(), data });
  return data;
}
