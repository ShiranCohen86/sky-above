// SRC-fly-fields: האם FlyItalyADSB מוסרים קוד חירום (squawk, emergency), לעומת adsb.fi. זמני, נמחק יחד עם MKT-10.
// נספר מתוך המשיכות של MKT-10 (srccompare.mjs), בלי פניות נוספות ובלי לשנות אותן. סכומים בלבד: בלי מזהי מטוסים ובלי מיקומים.
import { FI, FLY, RUN_MS, KEEP_MS } from "./srccompare.mjs";

const has = v => typeof v === "string" && v.trim() !== "";
// מתוך התשובה הגולמית, לפני cleanRecord: שם emergency:"none" עדיין קיים. [מטוסים, עם squawk, עם emergency]
export const rawFields = list => [list.length, list.filter(a => has(a.squawk)).length, list.filter(a => has(a.emergency)).length];
const sos = a => /^7[567]00$/.test(a.squawk || "") || has(a.emergency); // אחרי הניקוי emergency קיים רק כשהוא חירום

// דגימה: מה שני המקורות מסרו באותו רגע. null כשאחד מהם לא ענה
export function fieldSample(got) {
  const f = got[FI], y = got[FLY];
  if (!f?.sources?.includes(FI) || !y?.sources?.includes(FLY) || f.stale || y.stale) return null;
  // דרך יציאת הגיבוי הנתונים כבר נוקו: סופרים רק squawk, ו-emergency לא נכנס לא למונה ולא למכנה
  const one = (d, n) => { const r = d.srcStats?.[n]?.fields; if (r) return [...r, r[0]]; const [k, s] = rawFields(d.ac || []); return [k, s, 0, 0]; };
  const fly = new Map((y.ac || []).map(a => [a.hex, a])), both = [0, 0, 0], alarm = [0, 0, 0, 0, 0], seen = new Set((f.ac || []).map(a => a.hex));
  for (const b of y.ac || []) if (!seen.has(b.hex) && sos(b)) alarm[4]++; // המקור השני לא רואה את המטוס בכלל
  for (const a of f.ac || []) {
    const b = fly.get(a.hex); if (!b) { if (sos(a)) alarm[3]++; continue; }
    both[0]++; if (has(a.squawk)) both[1]++; if (has(b.squawk)) both[2]++;
    const A = sos(a), B = sos(b); if (A || B) alarm[A && B ? 0 : A ? 1 : 2]++;
  }
  return { n: [1], fi: one(f, FI), fly: one(y, FLY), both, alarm };
}
export const FIELD_COLS = { src: ["planes", "squawk", "emergency", "ofPlanes"], both: ["planes", "fiSquawk", "flySquawk"], alarm: ["both", "fiOnly", "flyOnly", "fiPlaneUnseenByFly", "flyPlaneUnseenByFi"] };
const sum = (a, b) => Object.fromEntries(Object.entries(b).map(([k, v]) => [k, v.map((x, i) => x + (a?.[k]?.[i] || 0))]));

// הסכומים נצברים בזיכרון ונכתבים פעם ב-12 דגימות (כ-20 דקות) ולפני כל דוח. פריסה באמצע מאבדת לכל היותר את מה שביניהן
const KEY = "srcfields", EVERY = 12;
export function fieldTally(storage) {
  let mem = null;
  const flush = async now => {
    if (!mem) return; const add = mem; mem = null;
    const d = await storage.get(KEY); await storage.put(KEY, { start: d?.start || now, ...sum(d, add) });
  };
  return {
    async add(s, now = Date.now()) { if (!s?.n) return; mem = sum(mem, s); if (mem.n[0] >= EVERY) await flush(now); },
    async report(now = Date.now()) {
      await flush(now); const d = await storage.get(KEY); if (!d) return null;
      if (now - d.start >= RUN_MS + KEEP_MS) { await storage.delete(KEY); return null; }
      return { ...d, cols: FIELD_COLS };
    }
  };
}
// עוטף את הריצה של MKT-10: אותן משיכות, ואחריהן הספירה. כשל כאן לא נוגע בה
export async function withFields(run, pull, hub, log = console.log) {
  const got = {}, res = await run(async (la, lo, n) => (got[n] = await pull(la, lo, n)));
  try {
    if (res === "ok") { const s = fieldSample(got); if (s) await hub.fieldsAdd(s); }
    if (res === "report") { const r = await hub.fieldsReport(); if (r) log(JSON.stringify({ event: "source-fields", ...r })); }
  } catch (e) { log(JSON.stringify({ event: "source-fields-failed", error: String(e?.name || "Error") })); }
  return res;
}
