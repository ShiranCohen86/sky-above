// לוח הנחיתות וההמראות של נתב"ג, מהנתונים הפתוחים של רשות שדות התעופה ב-data.gov.il
// (מתעדכן כל 15 דקות, בלי מפתח). מחזירים רק את מה שהאפליקציה מציגה, בחלון זמן סביב עכשיו.
import { srcOff } from "./licensed.mjs";
const RESOURCE = "e83f763b-b7d7-479e-b172-ae981ddc6de5";
const URL_BASE = "https://data.gov.il/api/3/action/datastore_search";
const MAX_ROWS = 80;

// "YYYY-MM-DDTHH:MM" בשעון ישראל, כמו בשדות CHSTOL/CHPTOL
export function ilTime(ms) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jerusalem", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
    .formatToParts(new Date(ms)).map(x => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}
const str = v => typeof v === "string" ? v.trim().slice(0, 60) : "";
const hhmm = v => /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(v || "") ? v.slice(0, 16) : "";

// רשומה גולמית -> שורה בלוח. בלי זמן תקין או מספר טיסה: לא מציגים
export function slimFlight(r) {
  if (!r || typeof r !== "object") return null;
  const sched = hhmm(r.CHSTOL), est = hhmm(r.CHPTOL) || sched;
  const flight = (str(r.CHOPER) + str(r.CHFLTN)).replace(/\s+/g, "");
  if (!sched || !/^[A-Z0-9]{3,8}$/.test(flight)) return null;
  const en = str(r.CHLOC1T) || str(r.CHLOC1D) || str(r.CHLOC1);
  return {
    flight, airline: str(r.CHOPERD), sched, est,
    city: { en, he: str(r.CHLOC1TH) || en }, country: str(r.CHLOCCT),
    status: { en: str(r.CHRMINE), he: str(r.CHRMINH) || str(r.CHRMINE) },
    terminal: str(String(r.CHTERM ?? ""))
  };
}

// dir: "A" נחיתות, "D" המראות. חלון: משעה וחצי אחורה ועד 6 שעות קדימה, לפי הזמן המעודכן
export async function tlvBoard(dir, now = Date.now(), fetcher = fetch) {
  if (dir !== "A" && dir !== "D") throw new Error("bad dir");
  const q = new URLSearchParams({ resource_id: RESOURCE, limit: "1000", filters: JSON.stringify({ CHAORD: dir }), sort: "CHSTOL asc" });
  if (srcOff("data.gov.il")) throw new Error("off");
  const r = await fetcher(`${URL_BASE}?${q}`, { headers: { "User-Agent": "datagov-external-client", Accept: "application/json" }, signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error("HTTP " + r.status);
  const j = await r.json();
  const recs = j && j.result && Array.isArray(j.result.records) ? j.result.records : [];
  const from = ilTime(now - 90 * 60000), to = ilTime(now + 6 * 3600000);
  const rows = recs.map(slimFlight).filter(f => f && f.est >= from && f.est <= to);
  rows.sort((a, b) => a.est < b.est ? -1 : a.est > b.est ? 1 : 0);
  return { dir, now, flights: mergeCodeshares(rows).slice(0, MAX_ROWS) };
}

// אותה טיסה בכמה מספרים של חברות שותפות (codeshare): שורה אחת, והמספרים הנוספים ב-also.
// הלוח לא אומר מי מטיסה, וסדר השורות שמגיע ממנו מקרי. הכלל: מספר של שותפה הוא כמעט תמיד בן 4 ספרות
// (DL7001 על LY316), ולכן מספר יחיד של עד 3 ספרות הוא של המטיסה. אין כזה, או יש כמה: unsure, והאפליקציה מראה
// את כל המספרים בלי לבחור. מטוס חי עם אחד המספרים קודם לכלל הזה (operatedBy ב-board.js).
// names: שם החברה של כל מספר, באותו סדר כמו [flight, ...also]
const flightDigits = f => /^(?:[A-Z]{3}|[A-Z0-9]{2})(\d{1,4})[A-Z]?$/.exec(f)?.[1].length || 9;
// חברות שלא מוכרות מושבים של אחרות: אותה דקה ואותו יעד הם מקרה, לא אותה טיסה
const SOLO = /^(?:W[469Z]|5W|FR|RK|U2|EC)\d/;
export function mergeCodeshares(rows) {
  const byKey = new Map();
  for (const f of rows) {
    const k = [f.sched, f.est, f.city.en, f.terminal, SOLO.test(f.flight) ? f.flight : ""].join("|"), g = byKey.get(k);
    if (!g) byKey.set(k, [f]); else if (!g.some(x => x.flight === f.flight)) g.push(f);
  }
  return [...byKey.values()].map(g => {
    if (g.length === 1) return { ...g[0], also: [] };
    g.sort((a, b) => flightDigits(a.flight) - flightDigits(b.flight) || (a.flight < b.flight ? -1 : 1)); // לא תלוי בסדר ההגעה
    const sure = flightDigits(g[0].flight) <= 3 && flightDigits(g[1].flight) > 3;
    return { ...g[0], also: g.slice(1).map(x => x.flight), names: g.map(x => x.airline), ...(sure ? {} : { unsure: true }) };
  });
}
