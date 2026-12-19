// השמיים מעלינו - הגבלת קצב פשוטה בזיכרון, לכל מופע שרת בנפרד.
// לכל isolate בנפרד, אז זו הגנה בסיסית מפני הצפה ממקור אחד;
// מטמון התא/Cache API הוא ההגנה העיקרית על מקורות הנתונים.
const buckets = new Map(); // key -> { n, at }

export function allow(key, limit = 60, windowMs = 60000, now = Date.now()) {
  const b = buckets.get(key);
  if (!b || now - b.at >= windowMs) {
    if (buckets.size > 5000) buckets.delete(buckets.keys().next().value);
    buckets.set(key, { n: 1, at: now });
    return true;
  }
  if (b.n >= limit) return false;
  b.n++;
  return true;
}

// כתובת הלקוח: CF-Connecting-IP נקבעת בידי Cloudflare ואי אפשר לזייף אותה דרכו;
// x-forwarded-for רק כגיבוי לפיתוח מקומי, כי לקוח יכול לשלוח אותה בעצמו.
export const clientIp = req =>
  (req.headers.get("cf-connecting-ip") || req.headers.get("x-forwarded-for") || "?").split(",")[0].trim();
