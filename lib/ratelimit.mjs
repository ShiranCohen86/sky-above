// השמיים מעלינו - הגבלת קצב פשוטה בזיכרון, לכל מופע שרת בנפרד.
// ב-Vercel אין אחסון משותף בלי תשתית חדשה, אז זו הגנה בסיסית מפני הצפה ממקור אחד;
// המטמון ב-CDN הוא ההגנה העיקרית על מקורות הנתונים.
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

// כתובת הלקוח מהכותרות ש-Vercel/Cloudflare מוסיפים
export const clientIp = req =>
  (req.headers.get("x-forwarded-for") || req.headers.get("cf-connecting-ip") || "?").split(",")[0].trim();
