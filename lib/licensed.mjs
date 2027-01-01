// מתג המקורות (MKT-15), אחד לאתר ולשרת. הערכים ב-config.js:
//   LICENSED_ONLY = true: רק מקורות שיש לנו אישור מתאים אליהם. מקור כבוי לא מקבל אף פנייה, גם לא דרך יציאת הגיבוי.
//   לפני שמדליקים: (1) מפתח FlyItalyADSB בשרת, (2) משיכה אחת לכל המשתמשים (MKT-11), (3) מפתח Esri.
//     בלי משיכה אחת, הסריקה והמפה חולקות 8,000 קריאות FlyItalyADSB ביום, והמכסה נגמרת באמצע היום בכמה אזורים פעילים.
//   NEEDS_OK: מי שמחכה לאישור. כשמגיע אישור, מוחקים את השם מהרשימה.
//   ROUTE_OUT = true: מותר להוציא מאיפה ולאן (adsbdb) מהאפליקציה: שיתוף מטוס, אירוע ליומן, קובץ ותמונה של יומן הטיסות וסיכום השנה.
//     כבוי עד אישור כתוב מ-adsbdb ומ-David J Taylor. מה שהמשתמש רואה באפליקציה ומה ששמור אצלו בטלפון לא תלוי במתג.
//   CARTO_KEY: מפתח מ-CARTO_API_KEY, אותה דרך. גיבוי לשטח, לרחובות ולכהה כשהאריחים הסטטיים של Esri לא עונים. תנאים: https://carto.com/legal/basemap-terms/
//     חינם עד מיליון אריחים בחודש בשימוש מסחרי ו-5 מיליון בלא מסחרי, קרדיט גלוי על המפה, בלי שמירת אריחים אצלנו (ולכן sw.js לא נוגע בהם).
//   ESRI_KEY: מפתח ציבורי מ-ESRI_API_KEY ב-Cloudflare (GET /api/map-config), מוגבל לכתובת האתר ולהרשאת אריחים בלבד. בלי מפתח המפה נופלת ל-OpenStreetMap.
//     עם מפתח פונים לשרתי Esri לבעלי מפתח (app.js, tiles). שם אריח הוא 512 פיקסלים, ולכן הזום זז באחד.
import "../config.js";
//   SRC_OFF: מה שהשרת כיבה כרגע, לפי המשתנה SOURCES_OFF ב-Worker (שמות מופרדים בפסיק). לא דורש גרסה חדשה. האפליקציה מקבלת אותו מ-/api/map-config.
// Planespotters כבר לא בקוד (SCAN-A). השם נשאר, כי טלפון עם גרסה ישנה פונה לשם אם השרת לא אומר שהוא כבוי
export const SOURCES_ALL = ["adsb.fi", "adsb.lol", "FlyItalyADSB", "adsbdb", "Planespotters", "Open-Meteo", "CelesTrak", "data.gov.il", "Esri", "CARTO", "OpenStreetMap"];
// שם שלא מוכר לא מכבה כלום, ולכן הוא מוחזר בנפרד ומוצג במסך הניהול
//   PLANES_ONE=on (MKT-11): כל המטוסים ממשיכה אחת של FlyItalyADSB (lib/onepull.mjs), ואז שני המקורות האחרים ויציאת הגיבוי ב-Vercel כבויים. בלי מפתח בשרת המתג לא עושה כלום.
export const oneOn = env => env?.PLANES_ONE === "on" && !!env.FLYITALYADSB_API_KEY;
export function offList(env) {
  const names = String(env?.SOURCES_OFF ?? "").split(",").map(x => x.trim()).filter(Boolean), find = n => SOURCES_ALL.find(s => s.toLowerCase() === n.toLowerCase());
  return { off: [...new Set([...names.map(find).filter(Boolean), ...(oneOn(env) ? ["adsb.fi", "adsb.lol", "Vercel"] : [])])], unknown: names.filter(n => !find(n)).map(n => n.slice(0, 40)) };
}
export const useOff = env => { globalThis.SRC_OFF = offList(env).off; };
export const srcOff = name => globalThis.srcOff(name) === true;
