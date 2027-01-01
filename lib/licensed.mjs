// מתג המקורות (MKT-15), אחד לאתר ולשרת. הערכים ב-config.js:
//   LICENSED_ONLY = true: רק מקורות שיש לנו אישור מתאים אליהם. מקור כבוי לא מקבל אף פנייה, ויציאת הגיבוי ב-Vercel ירדה (SCAN-B).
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
//   PLANES_ONE=on (MKT-11): כל המטוסים ממשיכה אחת של FlyItalyADSB (lib/onepull.mjs), ואז שני המקורות האחרים כבויים גם אם נפתחו ב-SOURCES_ON. בלי מפתח בשרת המתג לא עושה כלום.
export const oneOn = env => env?.PLANES_ONE === "on" && !!env.FLYITALYADSB_API_KEY;
//   ברירת מחדל סגורה (SCAN-B): מה שכתוב ב-SRC_OFF שב-config.js אין לו אישור, ולכן הוא כבוי גם כשחסרה הגדרה בשרת.
//     אחרי אישור כתוב פותחים אותו במשתנה SOURCES_ON, או מוחקים אותו מהרשימה ב-config.js. SOURCES_OFF ו-PLANES_ONE גוברים על SOURCES_ON.
//     Planespotters רק כאן: השם לא מופיע יותר באפליקציה, ומי שפתח גרסה ישנה עדיין צריך לשמוע שהוא כבוי.
export const CLOSED = [...globalThis.SRC_OFF, "Planespotters"];
export function offList(env) {
  const list = v => String(v ?? "").split(",").map(x => x.trim()).filter(Boolean), find = n => SOURCES_ALL.find(s => s.toLowerCase() === n.toLowerCase());
  const names = list(env?.SOURCES_OFF), on = list(env?.SOURCES_ON), open = on.map(find);
  return { off: [...new Set([...names.map(find).filter(Boolean), ...CLOSED.filter(n => !open.includes(n)), ...(oneOn(env) ? ["adsb.fi", "adsb.lol"] : [])])], unknown: [...names, ...on].filter(n => !find(n)).map(n => n.slice(0, 40)) };
}
export const useOff = env => { globalThis.SRC_OFF = offList(env).off; };
export const srcOff = name => globalThis.srcOff(name) === true;
