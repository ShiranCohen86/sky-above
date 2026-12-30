// השמיים מעלינו - מזג אוויר ואיכות אוויר נוכחיים מ-Open-Meteo (חינמי, בלי מפתח), דרך השרת.
// המיקום מעוגל ל-2 ספרות (~1 ק"מ) לפני שהוא יוצא לצד שלישי, והוא גם מפתח
// המטמון ב-lib/api.mjs. כשל מקור = { ok: false } שקט: המטוסים לא תלויים בזה.
import { srcOff } from "./licensed.mjs";
export const WEATHER_TTL = 900; // שניות מטמון שרת (~15 דק׳, קצב עדכון ה-current של המקור)
export const round2 = n => { const r = Math.round(n * 100) / 100; return r === 0 ? 0 : r; }; // בלי -0.00 במפתח מטמון

const pct = v => Number.isFinite(v) ? Math.max(0, Math.min(100, Math.round(v))) : null;
const nonNeg = v => Number.isFinite(v) && v >= 0 ? v : null;

// איכות אוויר (Open-Meteo air-quality): שדה חסר/פגום/שלילי = null, לא ניחוש.
export function parseAirQuality(c) {
  const q = c && typeof c === "object" ? c : {};
  return { aqiUs: nonNeg(q.us_aqi), pm25: nonNeg(q.pm2_5), pm10: nonNeg(q.pm10), dust: nonNeg(q.dust) };
}

// מנרמל את current של Open-Meteo לצורה שלנו. שדה חסר/פגום = null, לא ניחוש;
// בלי cloud_cover בכלל אין מה להציג ולכן null (הקורא מחזיר ok:false).
export function parseCurrent(c, aq = null) {
  if (!c || typeof c !== "object" || pct(c.cloud_cover) == null) return null;
  const low = pct(c.cloud_cover_low);
  return {
    ok: true,
    at: typeof c.time === "string" ? c.time.slice(0, 16) : null,
    cloudCover: pct(c.cloud_cover),
    cloudLow: low,
    cloudMid: pct(c.cloud_cover_mid),
    cloudHigh: pct(c.cloud_cover_high),
    // בסיס ענן נמוך מוערך (LCL) מטמפרטורה ונקודת טל; קירוב, לא מדידת תקרה.
    // מחושב כאן כדי לא לשלוח ללקוח טמפרטורה/טל שאין בהן שימוש אחר.
    cloudBaseM: low != null && low >= 10 && Number.isFinite(c.temperature_2m) && Number.isFinite(c.dew_point_2m)
      ? Math.round(Math.max(100, Math.min(4000, 125 * (c.temperature_2m - c.dew_point_2m)))) : null,
    visibilityM: nonNeg(c.visibility) != null ? Math.round(c.visibility) : null,
    weatherCode: Number.isInteger(c.weather_code) && c.weather_code >= 0 && c.weather_code <= 99 ? c.weather_code : null,
    isDay: c.is_day === 1 ? true : c.is_day === 0 ? false : null,
    precipitationMm: nonNeg(c.precipitation),
    ...parseAirQuality(aq)
  };
}

export async function fetchWeather(lat, lon, fetcher = fetch) {
  if (srcOff("Open-Meteo")) return { ok: false };
  const la = round2(lat).toFixed(2), lo = round2(lon).toFixed(2);
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${la}&longitude=${lo}` +
    "&timezone=auto&current=cloud_cover,cloud_cover_low,cloud_cover_mid,cloud_cover_high,visibility,weather_code,is_day,precipitation,temperature_2m,dew_point_2m";
  // איכות אוויר מאותו מיקום מעוגל, במקביל; כשל שלה שקט ולא מפיל מזג אוויר.
  const aqUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${la}&longitude=${lo}` +
    "&current=us_aqi,pm2_5,pm10,dust";
  const get = async u => {
    try {
      const r = await fetcher(u, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(5000) });
      return r.ok ? (await r.json())?.current ?? null : null;
    } catch { return null; } // timeout/רשת/JSON פגום: שקט, בלי להפיל כלום אחר
  };
  const [cur, aq] = await Promise.all([get(url), get(aqUrl)]);
  return parseCurrent(cur, aq) || { ok: false };
}
