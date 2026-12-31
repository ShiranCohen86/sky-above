// מפתחות המפות הציבוריים נשמרים רק ב-Cloudflare: ESRI_API_KEY (Esri) ו-CARTO_API_KEY (CARTO, הגיבוי למפות שטח, רחובות וכהה).
// הדפדפן חייב לקבל אותם כדי לטעון אריחים, ולכן הם מוגבלים אצל הספק לכתובת האתר. לא רושמים אותם ביומן.
// בלי מפתח חוזר ריק, והספק הזה לא נטען. בלי שניהם המפה היא OpenStreetMap.
const clean = v => typeof v === "string" ? v.trim() : "";
export const mapConfig = env => ({ esriKey: clean(env?.ESRI_API_KEY), cartoKey: clean(env?.CARTO_API_KEY) });
