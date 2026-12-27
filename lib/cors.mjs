// מקורות מורשים בלבד: האפליקציה הרשמית ופיתוח מקומי.
// כתיבות (פוש/תגובות/מנהל) מחוץ למקור רשמי נדחות, כדי ש-preview לא יכתוב ל-production.
export const OFFICIAL_ORIGINS = [
  "https://sky-above.shiranc86.workers.dev",
  "http://localhost:8000", "http://127.0.0.1:8000",
  "http://localhost:3000", "http://127.0.0.1:3000"
];
const LOCAL = /^http:\/\/(localhost|127\.0\.0\.1):\d+$/;
export const allowedOrigin = req => {
  const o = req.headers.get("origin");
  if (!o || !OFFICIAL_ORIGINS.includes(o)) return null;
  // מקור מקומי מתקבל רק כשגם השרת עצמו מקומי (פיתוח), לא בייצור
  if (LOCAL.test(o)) { try { if (!/^(localhost|127\.0\.0\.1)$/.test(new URL(req.url).hostname)) return null; } catch { return null; } }
  return o;
};
// כותרות אבטחה לכל תשובת API/JSON (ממצא 20): _headers חל רק על קבצים
// סטטיים, אז תשובות ה-Worker יצאו בלי CSP/HSTS/nosniff. CSP של JSON:
// שום דבר לא נטען מהתשובה עצמה, גם אם דפדפן מנסה לרנדר אותה כדף.
export const SECURITY_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "Strict-Transport-Security": "max-age=31536000",
  "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "no-referrer"
};
export const corsHeaders = req => {
  // נתוני מטוסים ציבוריים בלי credentials: GET /api/planes קריא מכל origin,
  // כדי שהתקנה מ-origin ישן תוכל ליפול לכתובת הרשמית (2.55.11). כתיבות נשארות רשמיות בלבד.
  let pub = false;
  try { pub = req.method === "GET" && new URL(req.url).pathname === "/api/planes"; } catch {}
  const o = pub ? "*" : allowedOrigin(req);
  return {
    ...SECURITY_HEADERS,
    ...(o ? { "Access-Control-Allow-Origin": o } : {}), Vary: "Origin",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    // גיל התשובה במטמון, כדי שהאפליקציה תמקם מטוסים לפי הזמן האמיתי
    "Access-Control-Expose-Headers": "Age"
  };
};
// כתיבה מהדפדפן חייבת להגיע ממקור רשמי; בקשה בלי Origin (לא דפדפן) גם נדחית לכתיבות
export const writeAllowed = req => !!allowedOrigin(req);
