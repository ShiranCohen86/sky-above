// מפתחות המפות הציבוריים נשמרים רק ב-Cloudflare: ESRI_API_KEY (Esri) ו-CARTO_API_KEY (CARTO, הגיבוי למפות שטח, רחובות וכהה).
// הדפדפן חייב לקבל אותם כדי לטעון אריחים, ולכן הם מוגבלים אצל הספק לכתובת האתר. לא רושמים אותם ביומן.
// בלי מפתח חוזר ריק, והספק הזה לא נטען. בלי שניהם המפה היא OpenStreetMap. כך גם נעצר ספק שהמכסה שלו כמעט נגמרה (lib/tilequota.mjs).
import { offList } from "./licensed.mjs";
const clean = v => typeof v === "string" ? v.trim() : "";
// off: המקורות שכובו ב-SOURCES_OFF. ספק מפות כבוי לא מקבל מפתח, וכך גם גרסאות ישנות מפסיקות לפנות אליו בטעינה הבאה
export const mapConfig = (env, full = []) => { const { off } = offList(env), no = (k, n) => full.includes(k) || off.includes(n); return { off, esriKey: no("esri", "Esri") ? "" : clean(env?.ESRI_API_KEY), cartoKey: no("carto", "CARTO") ? "" : clean(env?.CARTO_API_KEY) }; };
