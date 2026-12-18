// מקורות מורשים בלבד: האפליקציה הרשמית ופיתוח מקומי.
// כתיבות (פוש/תגובות/מנהל) מחוץ למקור רשמי נדחות, כדי ש-preview לא יכתוב ל-production.
export const OFFICIAL_ORIGINS = [
  "https://sky-above.shiranc86.workers.dev",
  "http://localhost:8000", "http://127.0.0.1:8000",
  "http://localhost:3000", "http://127.0.0.1:3000"
];
export const allowedOrigin = req => {
  const o = req.headers.get("origin");
  return o && OFFICIAL_ORIGINS.includes(o) ? o : null;
};
export const corsHeaders = req => {
  const o = allowedOrigin(req);
  return {
    ...(o ? { "Access-Control-Allow-Origin": o } : {}), Vary: "Origin",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    // גיל התשובה במטמון, כדי שהאפליקציה תמקם מטוסים לפי הזמן האמיתי
    "Access-Control-Expose-Headers": "Age"
  };
};
// כתיבה מהדפדפן חייבת להגיע ממקור רשמי; בקשה בלי Origin (לא דפדפן) גם נדחית לכתיבות
export const writeAllowed = req => !!allowedOrigin(req);
