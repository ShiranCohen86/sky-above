// השמיים מעלינו - תמונת המטוס עצמו להתראה, מ-Planespotters לפי hex, כמו בגיליון המטוס.
// התמונה נטענת מה-CDN שלהם ישירות למכשיר (לא נשמרת אצלנו), ולחיצה על ההתראה
// פותחת את האפליקציה על המטוס, שם התמונה מוצגת עם קרדיט לצלם וקישור, כפי שהם מבקשים.
import { srcOff } from "./licensed.mjs";
const cache = new Map(); // hex -> { at, photo } ; גם "אין תמונה" נשמר, כדי לא לשאול שוב ושוב
const TTL = 24 * 3600000, FAIL_TTL = 10 * 60000; // "אין תמונה" נשמר ליום, תקלה רגעית רק ל-10 דקות

export async function photoFor(hex, fetcher = fetch, now = Date.now()) {
  if (!/^[0-9a-f]{6}$/.test(hex || "") || srcOff("Planespotters")) return null;
  const c = cache.get(hex);
  if (c && now - c.at < (c.failed ? FAIL_TTL : TTL)) return c.photo;
  let photo = null, failed = false;
  try {
    const r = await fetcher(`https://api.planespotters.net/pub/photos/hex/${hex}`, {
      headers: { "User-Agent": "SkyAbove/1.0 (+https://github.com/ShiranCohen86/sky-above)" },
      signal: AbortSignal.timeout(2500) // תמונה לא מעכבת התראה
    });
    if (!r.ok && r.status !== 404) failed = true;
    if (r.ok) {
      const ph = (await r.json())?.photos?.[0];
      const icon = ph?.thumbnail?.src, image = ph?.thumbnail_large?.src || icon;
      const hostOk = u => { try { const x = new URL(u), h = x.hostname; return x.protocol === "https:" && (h.endsWith(".plnspttrs.net") || h.endsWith(".planespotters.net")); } catch { return false; } };
      if (icon && hostOk(icon) && hostOk(image) && /^https:\/\/www\.planespotters\.net\//.test(ph.link || ""))
        photo = { icon, image, by: ph.photographer || "" };
    }
  } catch { photo = null; failed = true; }
  if (cache.size > 500) cache.delete(cache.keys().next().value);
  cache.set(hex, { at: now, photo, failed });
  return photo;
}
