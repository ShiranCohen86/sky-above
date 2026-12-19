// לוח הנחיתות וההמראות של נתב"ג, מהנתונים הפתוחים של רשות שדות התעופה ב-data.gov.il
// (מתעדכן כל 15 דקות, בלי מפתח). מחזירים רק את מה שהאפליקציה מציגה, בחלון זמן סביב עכשיו.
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
  const r = await fetcher(`${URL_BASE}?${q}`, { headers: { "User-Agent": "datagov-external-client", Accept: "application/json" }, signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error("HTTP " + r.status);
  const j = await r.json();
  const recs = j && j.result && Array.isArray(j.result.records) ? j.result.records : [];
  const from = ilTime(now - 90 * 60000), to = ilTime(now + 6 * 3600000);
  const rows = recs.map(slimFlight).filter(f => f && f.est >= from && f.est <= to);
  rows.sort((a, b) => a.est < b.est ? -1 : a.est > b.est ? 1 : 0);
  return { dir, now, flights: mergeCodeshares(rows).slice(0, MAX_ROWS) };
}

// אותה טיסה בכמה מספרים של חברות שותפות (codeshare): שורה אחת, והמספרים הנוספים ב-also
export function mergeCodeshares(rows) {
  const byKey = new Map(), out = [];
  for (const f of rows) {
    const k = [f.sched, f.est, f.city.en, f.terminal].join("|"), first = byKey.get(k);
    if (first) { first.also.push(f.flight); continue; }
    const row = { ...f, also: [] };
    byKey.set(k, row); out.push(row);
  }
  return out;
}
