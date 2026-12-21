// תקציב גלובלי אמיתי (קבוצה A ממצאים 7/13/17): מונים ב-Durable Object אחד,
// לא בזיכרון isolate. רק קריאות upstream יקרות עוברות כאן (fallback של
// מטוסים, Azure TTS, route/track/tlv) — לא כל בקשת API, כדי לא להפוך את
// ה-DO לצוואר בקבוק של קריאות מטמון. בדיקה-ואז-חיוב לכל הערכים יחד:
// בקשה שנדחית על תקרה אחת לא שורפת את האחרות.
const chains = new WeakMap(); // storage -> שרשרת סריאלית, בלי מרוץ בין בקשות

export function spendGlobal(storage, entries, now = Date.now()) {
  const run = async () => {
    const rows = [];
    for (const [key, amount, limit, windowMs] of entries) {
      if (!/^[a-z0-9:-]{1,40}$/.test(key) || !(amount > 0) || !(limit > 0) || !(windowMs > 0)) return false;
      const cur = await storage.get("gb:" + key);
      const fresh = !cur || typeof cur !== "object" || !Number.isFinite(cur.at) || now - cur.at >= windowMs || cur.at > now;
      const n = fresh ? 0 : (Number.isFinite(cur.n) ? cur.n : 0);
      if (n + amount > limit) return false;
      rows.push([key, { n: n + amount, at: fresh ? now : cur.at }]);
    }
    for (const [key, v] of rows) await storage.put("gb:" + key, v);
    return true;
  };
  const prev = chains.get(storage) || Promise.resolve();
  const p = prev.then(run, run);
  chains.set(storage, p.catch(() => {}));
  return p;
}
