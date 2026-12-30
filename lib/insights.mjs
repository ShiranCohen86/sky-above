// משתמשים למסך הניהול: כינוי קבוע וסיכומים מתוך המנויים בלבד.
// כרטיס השימוש האישי (2.49) הוסר ב-2.59 (MKT-13): לא נשמר ולא מוצג כלום. מה שכבר נשמר נמחק כשהאפליקציה נפתחת
// במכשיר (forgetCard), והשאר אחרי 90 יום כמו שהובטח (pruneCards). כשלא נשארו כרטיסים אפשר למחוק גם את זה.
import { mutate } from "./pushhub.mjs";

export const CARD_DAYS = 90;
const DAY = 86400000, WEEK = 7 * DAY, PRE = "card:";
const validId = id => typeof id === "string" && /^[0-9a-f]{32}$/.test(id);
const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("");
export const cardKey = async id => PRE + hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode("sky-card:" + id))).slice(0, 24);

// כינוי קבוע וידידותי במקום מזהה. נגזר מהמזהה, אז הוא לא משתנה ולא אומר כלום על האדם
const BIRDS = ["נשר", "עיט", "בז", "דרור", "סנונית", "חסידה", "שקנאי", "עגור", "דוכיפת", "שחף", "ינשוף", "סיס", "יונה", "אנפה", "תוכי", "קורא"];
const LOOKS = ["כחול", "זהוב", "כסוף", "לבן", "ירוק", "סגול", "אדום", "כתום", "שקט", "מהיר", "סקרן", "חרוץ", "נודד", "עליז", "רגוע", "אמיץ"];
const FEM = new Set(["סנונית", "חסידה", "דוכיפת", "יונה", "אנפה"]);
const FEM_LOOK = { "כחול": "כחולה", "זהוב": "זהובה", "כסוף": "כסופה", "לבן": "לבנה", "ירוק": "ירוקה", "סגול": "סגולה", "אדום": "אדומה", "כתום": "כתומה", "שקט": "שקטה", "מהיר": "מהירה", "סקרן": "סקרנית", "חרוץ": "חרוצה", "נודד": "נודדת", "עליז": "עליזה", "רגוע": "רגועה", "אמיץ": "אמיצה" };
export function nickOf(id) {
  const n = parseInt(String(id).replace(/[^0-9a-f]/gi, "").slice(0, 8) || "0", 16);
  const b = BIRDS[n % 16], l = LOOKS[(n >>> 4) % 16];
  return `${b} ${FEM.has(b) ? FEM_LOOK[l] : l} ${(n >>> 8) % 90 + 10}`;
}

// מוחק מהרשומה כל מה שעברו עליו 90 יום. מחזיר null כשלא נשאר כלום
export function pruneCard(c, now = Date.now()) {
  const from = now - CARD_DAYS * DAY;
  const s = (c.s || []).filter(x => Array.isArray(x) && x[0] * 1000 >= from);
  const w = Object.fromEntries(Object.entries(c.w || {}).filter(([k]) => Number(k) * WEEK >= from));
  const f = (c.f || []).filter(x => x && x.at >= from);
  if (!s.length && !(c.at >= from)) return null;
  return { ...c, s, w, f };
}

export async function forgetCard(storage, id) {
  if (!validId(id)) return { error: "bad" };
  const key = await cardKey(id);
  await mutate(storage, () => storage.delete(key));
  return { ok: true };
}
// פעם ביום: מוחק ימים ישנים מכל כרטיס, וכרטיסים שלא נגעו בהם 90 יום
export async function pruneCards(storage, now = Date.now()) {
  let gone = 0;
  for (const k of [...(await storage.list({ prefix: PRE })).keys()]) await mutate(storage, async () => {
    const c = await storage.get(k); if (c === undefined) return;
    const p = c && typeof c === "object" ? pruneCard(c, now) : null;
    if (!p) { await storage.delete(k); gone++; }
    else if (JSON.stringify(p) !== JSON.stringify(c)) await storage.put(k, p);
  });
  return gone;
}


// ---------- תצוגה למנהל ----------
const top = (o, n) => Object.entries(o).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, n).map(([k, c]) => ({ k, n: c }));
const bump = (o, k) => { if (k) o[k] = (o[k] || 0) + 1; };
export function people(users) {
  const out = users.map(u => ({ ...u, nick: nickOf(u.id) })).sort((a, b) => (b.updated || 0) - (a.updated || 0));
  const cities = {}, countries = {}, devices = {}, langs = {};
  for (const u of out) { const m = u.meta || {}; bump(cities, m.city ? m.city + (m.country ? "|" + m.country : "") : ""); bump(countries, m.country); bump(devices, m.device); bump(langs, u.settings?.lang); }
  return { people: out, totals: { users: out.length, followers: out.filter(u => u.settings?.flights?.length).length, cities: top(cities, 8), countries: top(countries, 8), devices: top(devices, 6), langs: top(langs, 2) } };
}
