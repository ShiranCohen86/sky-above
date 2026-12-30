// השוואת מקורות (MKT-10): שבוע של מדידה, כמה מטוסים מעל ישראל רואה כל אחד משני מקורות הטיסות.
// נשמרים סכומים בלבד: בלי מזהי מטוסים, בלי משתמשים ובלי מיקומים. לא משפיע על המפה ועל ההתראות.
// הסיכום נכתב ליומן השרת כל 6 שעות, גם שבועיים אחרי הסוף, ואז הנתונים נמחקים.
import { srcOff } from "./licensed.mjs";

export const FI = "adsb.fi", FLY = "FlyItalyADSB";
export const RUN_MS = 7 * 86400000, KEEP_MS = 14 * 86400000;
// שלוש נקודות, כל אחת פעם ב-5 דקות ובדקה אחרת. כל אזור סופר רק את הפס שלו, כדי שמטוס לא ייספר פעמיים
export const AREAS = [
  { id: "north", at: [32.9, 35.2], lat: [32.4, 90] },
  { id: "center", at: [32, 34.8], lat: [31.4, 32.4] },
  { id: "south", at: [30.6, 34.9], lat: [-90, 31.4] }
];
const RADIUS_KM = 95; // מתוך 111 שנמשכים: מטוס בקצה המעגל לא נספר כ"חסר" רק כי זז בין שתי המשיכות
const FRESH_S = 60; // מיקום ישן יותר לא מציגים כמטוס חי
export const BANDS = ["ground", "0-3k", "3-10k", "10-25k", "25k+", "unknown"]; // רגל
export const AGES = [5, 15, 30, 60]; // שניות, ועוד תא אחרון: בלי גיל
export const NEEDED = ["flight", "t", "r", "gs", "track", "vrate", "alt"];
// המכסה היומית משותפת למשתמשים ולהתראות: המדידה נעצרת כשנוצלו 6,000 מתוך 8,000
export const SPEND = [["fly-min", 1, 12, 60000], ["fly-day", 1, 6000, 86400000]];

export function areaFor(ms) { return srcOff(FI) || srcOff(FLY) ? null : AREAS[Math.floor(ms / 60000) % 5 - 1] || null; }
const hourFmt = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Jerusalem", hour: "2-digit", hourCycle: "h23" });
export const hourOf = ms => Number(hourFmt.format(ms));

const km = (a, la, lo) => Math.hypot((a.lat - la) * 111.1, (a.lon - lo) * 111.32 * Math.cos(la * Math.PI / 180));
const altOf = a => a.alt_baro === "ground" ? "ground" : Number.isFinite(a.alt_baro) ? a.alt_baro : Number.isFinite(a.alt_geom) ? a.alt_geom : null;
export const bandOf = a => { const h = altOf(a); return h === "ground" ? 0 : h == null ? 5 : h < 3000 ? 1 : h < 10000 ? 2 : h < 25000 ? 3 : 4; };
const lacks = (a, f) => f === "alt" ? altOf(a) == null : f === "vrate" ? a.baro_rate == null && a.geom_rate == null : a[f] == null || a[f] === "";
const ageBin = a => { if (!Number.isFinite(a.seen_pos)) return AGES.length; const i = AGES.findIndex(m => a.seen_pos < m); return i < 0 ? AGES.length - 1 : i; };
const real = a => a && /^[0-9a-f]{6}$/.test(a.hex || "") && !/^C/.test(a.category || "") && !(a.seen_pos > FRESH_S); // בלי כתובות זמניות ורכבי שדה

// דגימה אחת: אותו אזור משני המקורות באותו רגע. נתונים חסרים וגיל נמדדים רק במטוסים ששניהם רואים, כדי להשוות אותו דבר
export function compare(fiAc, flyAc, area) {
  const fi = new Map(fiAc.filter(real).map(a => [a.hex, a])), fly = new Map(flyAc.filter(real).map(a => [a.hex, a]));
  const inside = a => a.lat >= area.lat[0] && a.lat < area.lat[1] && km(a, ...area.at) <= RADIUS_KM;
  const bands = BANDS.map(() => [0, 0, 0]), zero = () => ({ miss: NEEDED.map(() => 0), age: Array(AGES.length + 1).fill(0) }), src = { fi: zero(), fly: zero() };
  let both = 0;
  for (const hex of new Set([...fi.keys(), ...fly.keys()])) {
    const a = fi.get(hex), b = fly.get(hex);
    if (!inside(a || b)) continue;
    const known = [a, b].find(x => x && bandOf(x) !== 5) || a || b;
    bands[bandOf(known)][a && b ? 0 : a ? 1 : 2]++; // שניהם, רק הראשון, רק השני
    if (!a || !b) continue;
    both++;
    for (const [k, x] of [["fi", a], ["fly", b]]) { NEEDED.forEach((f, i) => { if (lacks(x, f)) src[k].miss[i]++; }); src[k].age[ageBin(x)]++; }
  }
  return { bands, both, src };
}

// מושך את שני המקורות ומחזיר דגימה. כשל של מקור נספר, ולא נחשב "לא רואה מטוסים"
export async function sample(area, pull) {
  const [f, y] = await Promise.all([FI, FLY].map(n => pull(area.at[0], area.at[1], n).then(d => d && d.sources?.includes(n) && !d.stale ? d.ac || [] : null, () => null)));
  return { fiOk: !!f, flyOk: !!y, ...(f && y ? compare(f, y, area) : {}) };
}

const add = (a, b) => b.map((v, i) => Array.isArray(v) ? add(a?.[i] || [], v) : (a?.[i] || 0) + v);
const key = id => "cmp:" + id;
// לפני משיכה: האם למדוד עכשיו. הפעם הראשונה מתחילה את השבוע
export async function begin(storage, id, spend, now = Date.now()) {
  if (!AREAS.some(a => a.id === id)) return "done";
  const start = await storage.get(key("start"));
  if (start === "off") return "done";
  if (!start) await storage.put(key("start"), now);
  else if (now - start >= RUN_MS) return "done";
  if (await spend(SPEND)) return "go";
  await store(storage, id, { quota: true }, now);
  return "quota";
}
export async function store(storage, id, s, now = Date.now()) {
  if (!AREAS.some(a => a.id === id) || !s) return;
  const d = await storage.get(key(id)) || { n: 0, fiFail: 0, flyFail: 0, quota: 0, both: 0, hours: {}, fi: {}, fly: {} };
  if (s.quota) d.quota++;
  else {
    if (!s.fiOk) d.fiFail++;
    if (!s.flyOk) d.flyFail++;
    if (s.bands) {
      const h = d.hours[hourOf(now)] ||= { n: 0, bands: [] };
      d.n++; h.n++; d.both += s.both; h.bands = add(h.bands, s.bands);
      for (const k of ["fi", "fly"]) for (const f of ["miss", "age"]) d[k][f] = add(d[k][f], s.src[k][f]);
    }
  }
  await storage.put(key(id), d);
}
// שורות הסיכום ליומן: שורה לכל אזור, כדי שאף שורה לא תיחתך
export async function report(storage, now = Date.now()) {
  const start = await storage.get(key("start"));
  if (!start || start === "off") return [];
  if (now - start >= RUN_MS + KEEP_MS) { await storage.delete(AREAS.map(a => key(a.id))); await storage.put(key("start"), "off"); return []; }
  const out = [];
  for (const a of AREAS) { const d = await storage.get(key(a.id)); if (d) out.push({ area: a.id, start, done: now - start >= RUN_MS, ...d }); }
  return out;
}
export const reportDue = ms => Math.floor(ms / 60000) % 360 === 4; // דקה בלי משיכה

// מהריצה המתוזמנת. ההמתנה מרחיקה את המשיכה מסריקת ההתראות, שפונה לאותו מקור בתחילת הדקה
export async function tick(hub, pull, ms, { log = console.log, wait = t => new Promise(r => setTimeout(r, t)) } = {}) {
  if (reportDue(ms)) { for (const r of await hub.cmpReport()) log(JSON.stringify({ event: "source-compare", ...r })); return "report"; }
  const area = areaFor(ms);
  if (!area) return "idle";
  await wait(25000);
  const go = await hub.cmpBegin(area.id);
  if (go !== "go") return go;
  await hub.cmpStore(area.id, await sample(area, pull));
  return "ok";
}
