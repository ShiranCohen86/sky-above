// כרטיס שימוש אישי (2.49): רק למי שאישר בנפרד. מה שנשמר: מתי נכנס ולכמה זמן, אילו דגמים, חברות ויעדים פתח,
// באילו כלים השתמש, איזו טיסה התחיל לעקוב אחריה, וסוג מכשיר ועיר משוערת מהבקשה (Cloudflare, בלי כתובת IP).
// מה שלא נשמר: שם, מיקום מדויק, היסטוריית מיקומים וטקסט שנכתב. הכול נמחק אחרי 90 יום, ומיד כשמכבים.
// הרשומה נשמרת לפי hash של מזהה אקראי שנוצר במכשיר, אז מי שרואה את מסך הניהול לא יכול לכתוב או למחוק בשם המשתמש.
import { mutate, subIdByToken, cleanMeta } from "./pushhub.mjs";
import { allowed } from "./feedback.mjs";

export const CARD_DAYS = 90, MAX_CARDS = 1000, MAX_SESSIONS = 900, MAX_KEYS = 40, MAX_SESSION_S = 6 * 3600;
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

// ---------- קלט: כל ערך נבדק ונחתך ----------
const TOOLS = /^(i[2-7]:[a-z0-9]{1,12}|kids|noise|tlv|album|alerts|near|settings|search|share)$/;
const word = (v, max) => typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f<>|\u202a-\u202e\u2066-\u2069\u200e\u200f]/g, "").trim().slice(0, max) : "";
const place = v => { // "LHR|London|United Kingdom" → קוד בלבד או קוד ועיר
  if (!v || typeof v !== "object") return "";
  const iata = /^[A-Z]{3}$/.test(v.i) ? v.i : "";
  return iata ? [iata, word(v.c, 30), word(v.n, 30)].join("|").replace(/\|+$/, "") : "";
};
const GROUPS = new Set(["mil", "heli", "cargo", "wide", "biz", "small", "narrow", "unknown"]);
const VIA = new Set(["alert", "home", "web"]);
const num = (v, lo, hi) => { const n = Math.round(Number(v)); return Number.isFinite(n) && n >= lo && n <= hi ? n : null; };
const weekOf = t => Math.floor(t / WEEK);
const bump = (o, k, n = 1) => { if (!k) return; if (!(k in o) && Object.keys(o).length >= MAX_KEYS) return; o[k] = (o[k] || 0) + n; };
const blank = () => ({ n: 0, t: {}, a: {}, to: {}, fr: {}, g: {}, u: {}, h: {} });

// מוחק מהרשומה כל מה שעברו עליו 90 יום. מחזיר null כשלא נשאר כלום
export function pruneCard(c, now = Date.now()) {
  const from = now - CARD_DAYS * DAY;
  const s = (c.s || []).filter(x => Array.isArray(x) && x[0] * 1000 >= from);
  const w = Object.fromEntries(Object.entries(c.w || {}).filter(([k]) => Number(k) * WEEK >= from));
  const f = (c.f || []).filter(x => x && x.at >= from);
  if (!s.length && !(c.at >= from)) return null;
  return { ...c, s, w, f };
}

// המאגר מלא: מוותרים על הכרטיס הישן ביותר עם כניסה אחת בלבד (לפחות יום), כדי שזר לא יוכל לחסום משתמשים אמיתיים
async function makeRoom(storage, all, now) {
  const [k] = [...all].filter(([, c]) => !c || typeof c !== "object" || ((c.s || []).length <= 1 && now - (c.at || 0) > DAY)).sort((a, b) => (a[1]?.at || 0) - (b[1]?.at || 0))[0] || [];
  if (!k) return false;
  await storage.delete(k); return true;
}
export const NEW_CARDS_PER_HOUR = 10;
export async function saveVisit(storage, body, meta = null, now = Date.now(), who = null) {
  if (!body || typeof body !== "object" || !validId(body.id)) return { error: "bad" };
  const start = num(body.s, now - DAY, now + 300000), dur = num(body.d, 0, MAX_SESSION_S);
  if (start == null || dur == null) return { error: "bad" };
  const key = await cardKey(body.id);
  // חיבור להתראות רק עם הטוקן של אותו מכשיר, כדי שאף אחד לא יוכל להצמיד כרטיס למישהו אחר
  const sub = body.link && typeof body.link === "object" ? await subIdByToken(storage, body.link.endpoint, body.link.token) : null;
  return mutate(storage, async () => {
    let c = await storage.get(key);
    if (!c || typeof c !== "object") {
      if (who && !(await allowed(storage, "card:" + who, now, NEW_CARDS_PER_HOUR))) return { error: "full" };
      const all = await storage.list({ prefix: PRE });
      if (all.size >= MAX_CARDS && !(await makeRoom(storage, all, now))) return { error: "full" };
      c = { created: now, nick: nickOf(sub || key.slice(PRE.length)), s: [], w: {}, f: [] };
    }
    c = pruneCard({ ...c, at: now }, now);
    c.at = now;
    if (sub) c.sub = sub; else if (body.link === null) delete c.sub;
    if (/^\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(body.v || "")) c.ver = body.v;
    c.lang = body.lang === "en" ? "en" : "he";
    if (typeof body.inst === "boolean") c.inst = body.inst;
    const m = cleanMeta(meta, now); if (m) { delete m.isp; delete m.acceptLang; c.meta = m; }
    const sec = Math.floor(start / 1000), old = c.s.find(x => x[0] === sec);
    const fresh = !old;
    if (old) old[1] = Math.max(old[1], dur);
    else { c.s.push([sec, dur, VIA.has(body.via) ? body.via : "web"]); c.s.sort((a, b) => a[0] - b[0]); if (c.s.length > MAX_SESSIONS) c.s = c.s.slice(-MAX_SESSIONS); }
    const wk = String(weekOf(now)), w = c.w[wk] = { ...blank(), ...(c.w[wk] || {}) };
    if (fresh) { const h = num(body.h, 0, 23); if (h != null) bump(w.h, String(h)); }
    for (const p of (Array.isArray(body.p) ? body.p : []).slice(0, 40)) {
      if (!p || typeof p !== "object") continue;
      w.n++; bump(w.t, word(p.t, 40)); bump(w.a, word(p.a, 40)); bump(w.to, place(p.to)); bump(w.fr, place(p.fr));
      if (GROUPS.has(p.g)) bump(w.g, p.g);
    }
    for (const u of (Array.isArray(body.u) ? body.u : []).slice(0, 40)) if (typeof u === "string" && TOOLS.test(u)) bump(w.u, u);
    for (const f of (Array.isArray(body.f) ? body.f : []).slice(0, 5)) {
      const code = word(f, 20).toUpperCase();
      if (/^(?=.*\d)(?=.*[A-Z])[A-Z0-9]{3,8}$/.test(code)) c.f = [...c.f.filter(x => x.f !== code), { f: code, at: now }].slice(-20);
    }
    await storage.put(key, c);
    return { ok: true };
  });
}
export async function forgetCard(storage, id) {
  if (!validId(id)) return { error: "bad" };
  const key = await cardKey(id);
  await mutate(storage, () => storage.delete(key));
  return { ok: true };
}
// מחיקה מהמסך, לפי ה-hash: מי שביקש מהמנהל למחוק לו
export async function dropCard(storage, id) {
  if (typeof id !== "string" || !/^[0-9a-f]{24}$/.test(id) || !(await storage.get(PRE + id))) return false;
  await mutate(storage, () => storage.delete(PRE + id)); return true;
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
const add = (o, x) => { for (const [k, n] of Object.entries(x || {})) o[k] = (o[k] || 0) + n; return o; };
const top = (o, n = 5) => Object.entries(o).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, n).map(([k, c]) => ({ k, n: c }));
const ilDay = t => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jerusalem", year: "numeric", month: "2-digit", day: "2-digit" }).format(t);
const median = a => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y), i = s.length >> 1; return s.length % 2 ? s[i] : (s[i - 1] + s[i]) / 2; };

// למה הוא כאן: הערכה בלבד, תמיד עם הסיבה. כלל שמתקיים מקבל ניקוד, והגבוה מנצח
export function whyHere(v) {
  if (v.visits < 3) return { code: "new", proof: { visits: v.visits } };
  const u = v.tools, n = k => u[k] || 0, out = [];
  const put = (code, score, proof) => { if (score > 0) out.push({ code, score, proof }); };
  const wait = n("i2:pickup") * 3 + v.flights * 2 + n("tlv") + n("i2:departs");
  put("waiting", n("i2:pickup") || v.flights ? wait : 0, { pickup: n("i2:pickup"), flights: v.flights, board: n("tlv") + n("i2:departs") });
  put("family", n("kids") >= 2 ? n("kids") * 3 : 0, { kids: n("kids") });
  put("noise", n("noise") + n("i7:noise") >= 2 ? (n("noise") + n("i7:noise")) * 3 : 0, { noise: n("noise") + n("i7:noise") });
  const special = (v.groups.mil || 0) + (v.groups.heli || 0), hobby = n("album") + n("i2:records") + n("i7:spots") + n("i2:camera") + n("i6:week");
  put("fan", v.planes >= 10 && v.typesN >= 5 ? v.planes / 4 + v.typesN + special + hobby * 2 : 0, { planes: v.planes, types: v.typesN, special });
  const alert = v.via.alert || 0;
  put("alerts", alert >= 3 && alert / v.visits >= 0.5 ? alert * 1.5 : 0, { alert, visits: v.visits });
  put("play", n("i6:guess") + n("i2:challenge") >= 3 ? (n("i6:guess") + n("i2:challenge")) * 2 : 0, { games: n("i6:guess") + n("i2:challenge") });
  if (!out.length) return { code: "curious", proof: { planes: v.planes, visits: v.visits } };
  out.sort((a, b) => b.score - a.score);
  return { code: out[0].code, proof: out[0].proof, ...(out[1] && out[1].score >= out[0].score * 0.6 ? { also: out[1].code } : {}) };
}

// full: הכול, לסיכומים. בלי full: רק מה שמוצג בכרטיס
export function cardView(c, now = Date.now(), full = false) {
  const most = full ? Infinity : 6;
  const p = pruneCard(c, now); if (!p) return null;
  const all = blank(); for (const w of Object.values(p.w)) { all.n += w.n || 0; for (const k of ["t", "a", "to", "fr", "g", "u", "h"]) add(all[k], w[k]); }
  const durs = p.s.map(x => x[1]), via = {}; for (const x of p.s) bump(via, x[2] || "web");
  const days = new Set(p.s.map(x => ilDay(x[0] * 1000)));
  const first = p.s.length ? p.s[0][0] * 1000 : now, weeks = Math.max(1, Math.min(CARD_DAYS / 7, (now - first) / WEEK));
  const v = { nick: p.nick, created: p.created, at: p.at, ver: p.ver || null, lang: p.lang, inst: p.inst === true, sub: p.sub || null,
    meta: p.meta ? { device: p.meta.device || null, os: p.meta.os || null, browser: p.meta.browser || null, city: p.meta.city || null, country: p.meta.country || null } : null,
    visits: p.s.length, days: days.size, perWeek: Math.round(p.s.length / weeks * 10) / 10,
    avgSec: durs.length ? Math.round(durs.reduce((a, b) => a + b, 0) / durs.length) : 0, medSec: Math.round(median(durs)), totalSec: durs.reduce((a, b) => a + b, 0),
    hours: all.h, topHours: top(all.h, 3).map(x => Number(x.k)).sort((a, b) => a - b), via,
    planes: all.n, typesN: Object.keys(all.t).length, types: top(all.t, most), airlines: top(all.a, most), to: top(all.to, most), from: top(all.fr, most),
    groups: all.g, tools: all.u, flights: p.f.length, tracked: p.f.slice(-5).reverse(),
    sessions: p.s.slice(full ? 0 : -60).reverse().map(([s, d, w]) => ({ at: s * 1000, sec: d, via: w || "web" })) };
  v.why = whyHere(v);
  return v;
}

// הכול יחד: כרטיסים מצורפים למנויים (לפי החיבור שהמכשיר אישר), ומי שבלי התראות מופיע לבד
export async function people(storage, users, now = Date.now()) {
  const cards = [], byId = new Map(users.map(u => [u.id, u]));
  const raw = [...(await storage.list({ prefix: PRE })).entries()].filter(([, c]) => c && typeof c === "object");
  const out = users.map(u => ({ ...u, nick: nickOf(u.id) })), idx = new Map(out.map((u, i) => [u.id, i]));
  for (const [k, c] of raw) {
    const v = cardView(c, now); if (!v) continue;
    const { sub, ...card } = v; card.id = k.slice(PRE.length); cards.push(cardView(c, now, true));
    const i = sub ? idx.get(sub.slice(0, 8)) : undefined;
    if (i != null && byId.has(sub.slice(0, 8)) && !out[i].card) out[i] = { ...out[i], nick: card.nick, card };
    else out.push({ id: "c" + k.slice(PRE.length, PRE.length + 8), nick: card.nick, state: "no-push", created: card.created, updated: card.at, loc: null, settings: null, meta: card.meta, activity: null, why: null, card });
  }
  out.sort((a, b) => Math.max(b.updated || 0, b.card?.at || 0) - Math.max(a.updated || 0, a.card?.at || 0));
  return { people: out, totals: totals(out, cards, now) };
}
export function totals(list, cards, now = Date.now()) {
  const where = {}, countries = {}, devices = {}, langs = {}, why = {};
  for (const u of list) {
    const m = u.card?.meta || u.meta || {};
    bumpAll(where, m.city ? m.city + (m.country ? "|" + m.country : "") : ""); bumpAll(countries, m.country); bumpAll(devices, m.device);
    bumpAll(langs, u.card?.lang || u.settings?.lang);
    if (u.card) bumpAll(why, u.card.why.code);
  }
  const t = { t: {}, a: {}, to: {}, fr: {}, g: {}, u: {}, h: {} }; let planes = 0, visits = 0, sec = 0, followers = 0;
  const days = Array.from({ length: 14 }, (_, i) => ilDay(now - (13 - i) * DAY)), byDay = Object.fromEntries(days.map(d => [d, 0])), active = Object.fromEntries(days.map(d => [d, new Set()]));
  cards.forEach((c, i) => {
    planes += c.planes; visits += c.visits; sec += c.totalSec; if (c.flights) followers++;
    for (const x of c.sessions) { const d = ilDay(x.at); if (d in byDay) { byDay[d]++; active[d].add(i); } }
    for (const [k, l] of [["t", c.types], ["a", c.airlines], ["to", c.to], ["fr", c.from]]) for (const x of l) t[k][x.k] = (t[k][x.k] || 0) + x.n;
    add(t.g, c.groups); add(t.u, c.tools); add(t.h, c.hours);
  });
  return { users: list.length, cards: cards.length, planes, visits, avgSec: visits ? Math.round(sec / visits) : 0, followers,
    pushFollowers: list.filter(u => u.settings && u.settings.flights?.length).length,
    returning: cards.filter(c => c.days >= 2).length,
    cities: top(where, 8), countries: top(countries, 8), devices: top(devices, 6), langs: top(langs, 2), why: top(why, 8),
    types: top(t.t, 10), airlines: top(t.a, 10), to: top(t.to, 10), from: top(t.fr, 10), groups: top(t.g, 8), tools: top(t.u, 12), hours: t.h,
    days, visitsByDay: days.map(d => byDay[d]), activeByDay: days.map(d => active[d].size) };
}
function bumpAll(o, k) { if (k) o[k] = (o[k] || 0) + 1; }
