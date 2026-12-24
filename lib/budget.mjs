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

export function spendGlobal(storage, entries, now = Date.now()) {
  const run = async () => {
    const saved = await storage.get(KEY), all = saved && typeof saved === "object" ? { ...saved } : {};
    for (const [key, amount, limit, windowMs] of entries) {
      if (!/^[a-z0-9:-]{1,40}$/.test(key) || !(amount > 0) || !(limit > 0) || !(windowMs > 0)) return false;
      const cur = Object.hasOwn(all, key) ? all[key] : await storage.get("gb:" + key); // השורה הנפרדת מלפני 24.12.2026
      const fresh = !cur || typeof cur !== "object" || !Number.isFinite(cur.at) || now - cur.at >= windowMs || cur.at > now;
      const n = fresh ? 0 : (Number.isFinite(cur.n) ? cur.n : 0);
      if (n + amount > limit) return false;
      all[key] = { n: n + amount, at: fresh ? now : cur.at };
    }
    await storage.put(KEY, all);
    return true;
  };
  const prev = chains.get(storage) || Promise.resolve();
  const p = prev.then(run, run);
  chains.set(storage, p.catch(() => {}));
  return p;
}
