// מפתח המפות הציבורי של Esri נשמר רק במשתנה ESRI_API_KEY ב-Cloudflare.
// הוא מוגבל בחשבון Esri לכתובת האתר ולהרשאת אריחי מפה בלבד, ולכן מותר
// למסור אותו ללקוח האתר; בלי משתנה חוזר ריק והמפה נופלת ל-OpenStreetMap.
export const mapConfig = env => ({ esriKey: typeof env?.ESRI_API_KEY === "string" ? env.ESRI_API_KEY.trim() : "" });
