// תקציב גלובלי אמיתי (קבוצה A ממצאים 7/13/17): מונים ב-Durable Object אחד,
// לא בזיכרון isolate. רק קריאות upstream יקרות עוברות כאן (fallback של
// מטוסים, Azure TTS, route/track/tlv) — לא כל בקשת API, כדי לא להפוך את
// ה-DO לצוואר בקבוק של קריאות מטמון. בדיקה-ואז-חיוב לכל הערכים יחד:
// בקשה שנדחית על תקרה אחת לא שורפת את האחרות.
// כל המונים ברשומה אחת (gb): כל חיוב הוא כתיבה אחת, גם כשהוא נוגע בכמה תקרות. המכסה
// החינמית היא 100 אלף כתיבות ביום לכל ה-DO, כולל ההתראות. לא צוברים בזיכרון:
// DO שלא קיבל בקשה 10 שניות מאבד אותו, והתקרות היו מתאפסות (OPS-do-writes).
const KEY = "gb";
const chains = new WeakMap(); // storage -> שרשרת סריאלית, בלי מרוץ בין בקשות

// מכסה יומית שהמנהל צריך לדעת עליה לפני שהיא נגמרת. החציה נמדדת בחיוב עצמו, ולכן כל סף מדווח פעם אחת בחלון, בלי שמירה נוספת
const WATCH = { "weather-day": "Open-Meteo" }, WARN = [50, 70, 85, 100];
// 100 הוא החיוב האחרון שנכנס: אחריו אין מקום לעוד אחד באותו גודל, גם כשהתקרה לא מתחלקת בו
export const crossedOf = (key, before, after, limit) => { const at = Object.hasOwn(WATCH, key) && WARN.filter(w => w === 100 ? 2 * after - before > limit : before < limit * w / 100 && after >= limit * w / 100).pop(); return at ? { key, at, used: after, limit } : null; };
export const budgetNotice = x => ({ hex: "", url: "admin.html", tag: "day-" + x.key,
  title: x.at >= 100 ? "⛔ מזג האוויר נעצר: נגמרה המכסה היומית" : `🌤️ מזג אוויר: נוצלו ${x.at}% מהמכסה היומית`,
  body: `${x.used.toLocaleString("en-US")} מתוך ${x.limit.toLocaleString("en-US")} פניות של השרת ל-${WATCH[x.key]} ב-24 השעות האחרונות. ` + (x.at >= 100 ? "העננות והראות לא יוצגו עד שהחלון יתאפס. המטוסים וההתראות ממשיכים." : "אין צורך לעשות כלום עכשיו.") });
// כמה נוצל בחלון הנוכחי, למסך המנהל
export async function budgetUsed(storage, key, windowMs, now = Date.now()) { const c = (await storage.get(KEY))?.[key]; return c && now - c.at < windowMs && c.at <= now ? c.n : 0; }

export function spendGlobal(storage, entries, now = Date.now(), onCross = null) {
  const run = async () => {
    const saved = await storage.get(KEY), all = saved && typeof saved === "object" ? { ...saved } : {}, crossed = [];
    for (const [key, amount, limit, windowMs] of entries) {
      if (!/^[a-z0-9:-]{1,40}$/.test(key) || !(amount > 0) || !(limit > 0) || !(windowMs > 0)) return false;
      const cur = Object.hasOwn(all, key) ? all[key] : await storage.get("gb:" + key); // השורה הנפרדת מלפני 24.12.2026
      const fresh = !cur || typeof cur !== "object" || !Number.isFinite(cur.at) || now - cur.at >= windowMs || cur.at > now;
      const n = fresh ? 0 : (Number.isFinite(cur.n) ? cur.n : 0);
      if (n + amount > limit) return false;
      const x = onCross && crossedOf(key, n, n + amount, limit); if (x) crossed.push(x);
      all[key] = { n: n + amount, at: fresh ? now : cur.at };
    }
    await storage.put(KEY, all);
    for (const x of crossed) try { onCross(x); } catch {}
    return true;
  };
  const prev = chains.get(storage) || Promise.resolve();
  const p = prev.then(run, run);
  chains.set(storage, p.catch(() => {}));
  return p;
}
