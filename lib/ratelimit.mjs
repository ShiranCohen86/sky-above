// השמיים מעלינו - הגבלת קצב פשוטה בזיכרון, לכל מופע שרת בנפרד.
// לכל isolate בנפרד, אז זו הגנה בסיסית מפני הצפה ממקור אחד;
// מטמון התא/Cache API הוא ההגנה העיקרית על מקורות הנתונים.
const buckets = new Map(); // key -> { n, at }

export function allow(key, limit = 60, windowMs = 60000, now = Date.now(), cost = 1) {
  const b = buckets.get(key);
  if (!b || now - b.at >= windowMs) {
    if (buckets.size > 5000) buckets.delete(buckets.keys().next().value);
    buckets.set(key, { n: cost, at: now });
    return true;
  }
  if (b.n + cost > limit) return false;
  b.n += cost;
  return true;
}

// כתובת הלקוח: CF-Connecting-IP נקבעת בידי Cloudflare ואי אפשר לזייף אותה דרכו;
// x-forwarded-for רק כגיבוי לפיתוח מקומי, כי לקוח יכול לשלוח אותה בעצמו.
export const clientIp = req =>
  (req.headers.get("cf-connecting-ip") || req.headers.get("x-forwarded-for") || "?").split(",")[0].trim();
// ב-Vercel דווקא CF-Connecting-IP היא כותרת שהלקוח שולח בעצמו; x-real-ip נקבעת בידי Vercel
export const vercelIp = req => (req.headers.get("x-real-ip") || req.headers.get("x-forwarded-for") || "?").split(",")[0].trim();
// IPv6: מכשיר מקבל רשת /64 שלמה, אז מגבלה לפי הכתובת המלאה נעקפת בהחלפת כתובת
export function ipKey(ip) {
  const s = String(ip || "").trim().toLowerCase();
  if (!s.includes(":")) return s;
  const [head, tail = ""] = s.split("::");
  const h = head ? head.split(":") : [], t = s.includes("::") ? (tail ? tail.split(":") : []) : [];
  const full = s.includes("::") ? [...h, ...Array(Math.max(0, 8 - h.length - t.length)).fill("0"), ...t] : h;
  return full.slice(0, 4).map(x => (parseInt(x, 16) || 0).toString(16)).join(":") + "::/64";
}
