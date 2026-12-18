// היסטוריית מסלול אמיתית מ-OpenSky (endpoint ניסיוני /tracks/all).
// עם הרשאות OPENSKY_* אם הוגדרו ב-Vercel, אחרת אנונימי עם מטמון ומגבלת קצב ב-API.
// קרדיט: OpenSky Network. בלי מפתחות חדשים ובלי לעבור על תנאי השימוש (שימוש לא מסחרי).
const env = () => (globalThis.process && globalThis.process.env) || {};
const OS_TOKEN_URL = "https://auth.opensky-network.org/auth/realms/opensky-network/protocol/openid-connect/token";
export const validHex = h => /^[0-9a-f]{6}$/.test(h || "");
let osToken = null;
const cache = new Map(); // hex -> {at, data}
async function osAuth(fetcher, force) {
  if (!env().OPENSKY_CLIENT_ID || !env().OPENSKY_CLIENT_SECRET) return null;
  if (!force && osToken && osToken.exp > Date.now() + 60000) return osToken.v;
  const r = await fetcher(OS_TOKEN_URL, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "client_credentials", client_id: env().OPENSKY_CLIENT_ID, client_secret: env().OPENSKY_CLIENT_SECRET }),
    signal: AbortSignal.timeout(6000) });
  if (!r.ok) throw new Error(`token HTTP ${r.status}`);
  const j = await r.json();
  osToken = { v: j.access_token, exp: Date.now() + (j.expires_in || 1800) * 1000 };
  return osToken.v;
}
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
  const get = tok => fetcher(url, { headers: { Accept: "application/json", ...(tok ? { Authorization: `Bearer ${tok}` } : {}) }, signal: AbortSignal.timeout(8000) });
  let r = await get(await osAuth(fetcher));
  if (r.status === 401) r = await get(await osAuth(fetcher, true));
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
