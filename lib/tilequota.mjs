// שומר מכסת האריחים (OPS-tile-quota). האריחים נטענים ישירות מהדפדפן לספק, ולכן השרת יודע רק מה שהאפליקציה מדווחת:
// כמה אריחים ביקשה מכל ספק. מספרים בלבד, בלי מיקום, בלי אזור ובלי מזהה. זו הערכה: אריח מהמטמון של הדפדפן נספר גם הוא,
// וגרסה ישנה או דיווח שלא הגיע לא נספרים. המספר הקובע לחיוב הוא זה שבחשבון אצל הספק.
const KEY = "tiles", DAY = 864e5;
export const KINDS = ["carto", "esri", "osm"], WARN = [50, 70, 85, 95], LOW_AT = 85, STOP_AT = 95, SPIKE = 15;
// CARTO: מיליון אריחים בחודש, התקרה החינמית לשימוש מסחרי. Esri: שני מיליון, לפי המחירון של אריחי הבסיס
const DEF = { carto: 1e6, esri: 2e6 }, ENV = { carto: "CARTO_TILES_MONTH", esri: "ESRI_TILES_MONTH" };
export const MAX_REPORT = 2000, MAX_IP_DAY = 60000;

export function tileLimits(env) {
  return Object.fromEntries(Object.keys(DEF).map(k => { const n = Number(env?.[ENV[k]]); return [k, Number.isFinite(n) && n >= 1000 ? Math.floor(n) : DEF[k]]; }));
}
// דיווח תקין הוא מספרים שלמים בטווח. כל השאר נדחה, ולא נספר חלקית
export function readReport(b) {
  const out = KINDS.map(k => b?.[k] ?? 0);
  return out.every(n => Number.isInteger(n) && n >= 0 && n <= MAX_REPORT) && out.some(n => n) ? out : null;
}
const month = now => new Date(now).toISOString().slice(0, 7);
const load = async (storage, now) => { const r = await storage.get(KEY); return r?.m === month(now) ? r : { m: month(now), d: {}, told: {}, prev: r?.d ? { m: r.m, n: total(r) } : r?.prev || null }; };
const total = r => KINDS.map((_, i) => Math.max(0, Object.values(r.d).reduce((a, x) => a + (x[i] || 0), r.fix?.[i] || 0)));

function view(r, limits, now) {
  const d = new Date(now), days = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  const first = Math.min(d.getUTCDate(), ...Object.keys(r.d).map(Number)), start = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), first);
  const passed = Math.max(1, (now - start) / DAY), left = Math.max(0, days - (now - Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1)) / DAY); // מהיום הראשון שנספר, לא מתחילת החודש
  const sum = total(r), today = r.d[d.getUTCDate()] || [0, 0, 0], out = {};
  KINDS.forEach((k, i) => {
    const used = sum[i], limit = limits[k] || null, pct = limit ? used / limit * 100 : null;
    out[k] = { today: today[i], used, limit, pct: pct == null ? null : Math.floor(pct * 10) / 10, forecast: Math.round(used + used / passed * left), low: pct >= LOW_AT, off: pct >= STOP_AT };
  });
  return out;
}
export const tileState = async (storage, limits, now = Date.now()) => view(await load(storage, now), limits, now);

// מוסיף דיווח ומחזיר את המצב, ואת הספים שנחצו עכשיו. כל סף מדווח פעם אחת בחודש, ורק הגבוה כשנחצו כמה יחד
export async function addTiles(storage, counts, limits, now = Date.now()) {
  const r = await load(storage, now), day = new Date(now).getUTCDate(), cur = r.d[day] || [0, 0, 0], crossed = [];
  r.d = { ...r.d, [day]: cur.map((n, i) => n + counts[i]) }; r.told = { ...r.told };
  const state = view(r, limits, now);
  for (const k of Object.keys(DEF)) {
    const at = WARN.filter(w => state[k].pct >= w).pop() || 0;
    if (at > (r.told[k] || 0)) { r.told[k] = at; crossed.push({ k, at, ...state[k] }); }
    // יום חריג: 15% מהחודש ביום אחד. המנהל משווה למספר שבחשבון אצל הספק
    else if (state[k].today >= state[k].limit * SPIKE / 100 && !r.told[k + "!"]) { r.told[k + "!"] = 1; crossed.push({ k, spike: true, ...state[k] }); }
  }
  await storage.put(KEY, r);
  return { state, crossed };
}
// המנהל מעדכן את הספירה לפי המספר שבחשבון אצל הספק. זה גם מה שמחזיר ספק שנעצר בגלל ספירה גבוהה מדי. בלי הודעה על ספים שכבר עברו
export async function tileFix(storage, k, n, limits, now = Date.now()) {
  const i = KINDS.indexOf(k); if (!Object.hasOwn(DEF, k) || !Number.isInteger(n) || n < 0 || n > 1e9) return false;
  const r = await load(storage, now), fix = [...(r.fix || [0, 0, 0])]; fix[i] = 0;
  fix[i] = n - Object.values(r.d).reduce((a, x) => a + (x[i] || 0), 0); r.fix = fix;
  r.told = { ...r.told, [k]: WARN.filter(w => n / limits[k] * 100 >= w).pop() || 0 };
  await storage.put(KEY, r); return true;
}
const NAME = { carto: "CARTO", esri: "Esri" }, num = n => Math.round(n).toLocaleString("en-US");
export const tileNotice = c => ({ hex: "", url: "admin.html", tag: "tiles-" + c.k,
  title: c.spike ? `🗺️ מפות ${NAME[c.k]}: שימוש חריג היום` : c.at >= STOP_AT ? `⛔ מפות ${NAME[c.k]} נעצרו עד סוף החודש` : `🗺️ מפות ${NAME[c.k]}: נוצלו ${c.at}% מהמכסה החודשית`,
  body: `${num(c.used)} מתוך ${num(c.limit)} אריחים החודש, לפי ההערכה שלנו. ` + (c.spike ? `היום לבד: ${num(c.today)}. כדאי להשוות למספר שבחשבון אצל הספק.` : c.at >= STOP_AT ? "המפה עברה למקור אחר, כדי לא להגיע לחיוב." : `בקצב הזה: ${num(c.forecast)} עד סוף החודש.${c.at >= LOW_AT && c.k === "carto" ? " האפליקציה מבקשת עכשיו פחות אריחים." : ""}`) });

// מה האפליקציה צריכה לדעת: אילו ספקים עצורים, והאם לחסוך
export const tileMode = s => ({ off: Object.keys(DEF).filter(k => s?.[k]?.off), low: Object.keys(DEF).some(k => s?.[k]?.low) });
