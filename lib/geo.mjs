// MKT-20: מרחק וכיוון במקום אחד לכל השרת. אותן נוסחאות כמו kyAt, kxAt ו-dlon שב-app.js, ו-tests/geo.test.mjs בודק שהן זהות.
// קואורדינטות במעלות, תוצאות בק"מ. מדויק לטווחים של התראה וסריקה (עד כמה מאות ק"מ)
export const kyAt = lat => 111.13292 - 0.55982 * Math.cos(2 * lat * Math.PI / 180) + 0.00117 * Math.cos(4 * lat * Math.PI / 180); // ק"מ למעלת רוחב
export const kxAt = lat => Math.max(5, 111.32 * Math.cos(lat * Math.PI / 180)); // ק"מ למעלת אורך. לא יורד לאפס ליד הקוטב
export const dlon = (a, b) => ((a - b + 540) % 360) - 180; // הפרש אורך בדרך הקצרה, גם מעל קו התאריך
// כמה p מזרחה וצפונה מ-o. קנה המידה לפי o
export const offsetKm = (p, o) => [dlon(p.lon, o.lon) * kxAt(o.lat), (p.lat - o.lat) * kyAt(o.lat)];
export const kmBetween = (o, p) => Math.hypot(...offsetKm(p, o)); // הראשונה היא נקודת הייחוס
export const bearingOf = (x, y) => (Math.atan2(x, y) * 180 / Math.PI + 360) % 360;
