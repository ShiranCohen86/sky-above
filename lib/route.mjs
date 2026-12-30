// מאיפה לאן טסה טיסה, לפי מספר הטיסה (מתוך adsbdb). משותף לשרתים.
import { srcOff } from "./licensed.mjs";
const UA = "SkyAbove/1.0 (+https://github.com/ShiranCohen86/sky-above)";
const place = a => a && {
  iata: a.iata_code || "", icao: a.icao_code || "", name: a.name || "", city: a.municipality || "", country: a.country_name || "", cc: /^[A-Z]{2}$/.test(a.country_iso_name || "") ? a.country_iso_name : "",
  lat: Number.isFinite(+a.latitude) ? +a.latitude : null, lon: Number.isFinite(+a.longitude) ? +a.longitude : null
};
export const validCall = c => /^[A-Z0-9]{3,8}$/.test(c || "");
export async function route(call, fetcher = fetch) {
  if (srcOff("adsbdb")) return null;
  const r = await fetcher(`https://api.adsbdb.com/v0/callsign/${encodeURIComponent(call)}`, {
    headers: { "User-Agent": UA, Accept: "application/json" }, signal: AbortSignal.timeout(6000)
  });
  if (r.status === 404 || r.status === 400) return null;
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const fr = (await r.json())?.response?.flightroute;
  if (!fr || !fr.origin || !fr.destination) return null;
  // סריקה 6, 48: מספר הטיסה של הכרטיס (FR8452) כשאות הקריאה ברדיו שונה (RYR8VJ), כדי שטיסה במעקב תימצא
  const iataCall = /^[A-Z0-9]{3,8}$/.test(fr.callsign_iata || "") ? fr.callsign_iata : "";
  return { airline: fr.airline?.name || "", from: place(fr.origin), to: place(fr.destination), ...(iataCall ? { iataCall } : {}) };
}
