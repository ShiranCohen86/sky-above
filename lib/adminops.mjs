// מצב התפעול של מסך הניהול (2.49): מתגי חירום, איך המנהל מקבל כל סוג הודעה, יומן תקלות, וסיכום ערב.
// מספרים, קודים ושמות שגיאה בלבד: בלי טקסט של משתמשים ובלי מיקומים.
import { healthOf, maxSubsNow, metrics, daySummary, validSub } from "./pushhub.mjs";
import { listNotes } from "./feedback.mjs";
import { notifyAdmins } from "./triage.mjs";
import { tleState } from "./tle.mjs";
import { tileState, tileLimits } from "./tilequota.mjs";
import { budgetUsed } from "./budget.mjs";
import { limitState, NEAR, DAYS } from "./cflimits.mjs";

const DAY = 86400000;
export const SWITCHES = ["pushOn", "newSubs", "feedbackOpen", "aiCheck"];
export const NOTIFY_KINDS = ["feedback", "fault", "quota", "usage"], NOTIFY_MODES = ["now", "daily", "off"];
const DEFAULTS = { pushOn: true, newSubs: true, feedbackOpen: true, aiCheck: true, notify: { feedback: "now", fault: "now", quota: "now", usage: "now" } };
const normal = v => {
  const out = { ...DEFAULTS, notify: { ...DEFAULTS.notify } };
  for (const k of SWITCHES) if (typeof v?.[k] === "boolean") out[k] = v[k];
  for (const k of NOTIFY_KINDS) if (NOTIFY_MODES.includes(v?.notify?.[k])) out.notify[k] = v.notify[k];
  if (Number.isFinite(v?.resumedAt)) out.resumedAt = v.resumedAt;
  return out;
};
// ההגדרות נקראות בכל דקה ובכל בקשה, אז הן נשמרות בזיכרון של ה-Durable Object (מופע אחד בלבד)
const mem = new WeakMap();
export const forgetOps = storage => mem.delete(storage);
export async function opsSettings(storage) {
  if (!mem.has(storage)) mem.set(storage, normal(await storage.get("ops:settings")));
  return mem.get(storage);
}
// רק שדות מוכרים, ורק מה שהשתנה. ערך לא מוכר נדחה ולא נבלע. מחזיר גם מה השתנה, ליומן
export async function saveOps(storage, patch, now = Date.now()) {
  if (!patch || typeof patch !== "object") return { error: "bad" };
  const cur = normal(await storage.get("ops:settings")), next = normal(cur), changed = [];
  for (const [k, v] of Object.entries(patch)) {
    if (SWITCHES.includes(k) && typeof v === "boolean") { if (cur[k] !== v) { next[k] = v; changed.push(`switch:${k}:${v ? "on" : "off"}`); } }
    else if (k === "notify" && v && typeof v === "object") {
      for (const [n, m] of Object.entries(v)) {
        if (!NOTIFY_KINDS.includes(n) || !NOTIFY_MODES.includes(m)) return { error: "bad" };
        if (cur.notify[n] !== m) { next.notify[n] = m; changed.push(`notify:${n}:${m}`); }
      }
    } else return { error: "bad" };
  }
  if (changed.includes("switch:pushOn:on")) next.resumedAt = now;
  if (changed.length) { await storage.put("ops:settings", next); mem.set(storage, next); }
  return { ok: true, settings: next, changed };
}

// אחרי עצירה יזומה הסריקה האחרונה נראית ישנה עד הדקה הבאה. זו לא תקלה: הגיל נמדד מרגע ההדלקה
export async function liveMetrics(storage) {
  const m = await metrics(storage), at = (await opsSettings(storage)).resumedAt;
  return m && at ? { ...m, lastRunAt: Math.max(m.lastRunAt || 0, at), ...(m.lastOkFetchAt ? { lastOkFetchAt: Math.max(m.lastOkFetchAt, at) } : {}) } : m;
}

// ---------- הודעות למנהל: מיד, בסיכום הערב, או בלי ----------
export async function tellAdmin(storage, kind, payload, send, keys, now = Date.now()) {
  const mode = (await opsSettings(storage)).notify[kind] || "now";
  if (mode === "off") return 0;
  if (mode === "now") return notifyAdmins(storage, payload, send, keys, now);
  const q = (await storage.get("ops:digest")) || {};
  await storage.put("ops:digest", { ...q, n: { ...(q.n || {}), [kind]: ((q.n || {})[kind] || 0) + 1 } });
  return 0;
}
const il = t => {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jerusalem", hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit" }).formatToParts(t).map(x => [x.type, x.value]));
  return { day: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour) };
};
export const EVENING = 19;
const many = (n, one, more) => n === 1 ? one : `${n} ${more}`;
const LINES = { feedback: n => many(n, "תגובה חדשה אחת", "תגובות חדשות"), fault: n => many(n, "תקלה אחת", "תקלות"), quota: n => many(n, "אזהרת מכסה אחת", "אזהרות מכסה"), usage: n => many(n, "דוח שימוש אחד", "דוחות שימוש") };
export async function eveningDigest(storage, send, keys, now = Date.now()) {
  const q = await storage.get("ops:digest");
  if (!q || !q.n || !Object.keys(q.n).length) return 0;
  const { day, hour } = il(now);
  if (hour < EVENING || q.sent === day) return 0;
  const body = NOTIFY_KINDS.filter(k => q.n[k]).map(k => LINES[k](q.n[k])).join(", ") + ".";
  const sent = await notifyAdmins(storage, { hex: "", url: "admin.html", tag: "evening", title: "📋 סיכום הערב", body }, send, await keys(), now);
  // לא נמסר לאף מכשיר: מנסים שוב עד 22:00, ואז מוותרים להיום והמספרים נשארים לסיכום של מחר
  if (sent) await storage.put("ops:digest", { sent: day, n: {} });
  else if (hour >= 22) await storage.put("ops:digest", { ...q, sent: day });
  return sent;
}

// ---------- יומן תקלות: שורה אחת לכל סוג לכל שעה, 14 יום ----------
export const INC_DAYS = 14, INC_GAP_MS = 60000;
const incMem = new WeakMap();
export async function incident(storage, type, detail = "", now = Date.now(), count = 1) {
  const safe = (v, n) => String(v || "").replace(/[^\w.:-]/g, "").slice(0, n), t = safe(type, 30), d = safe(detail, 40);
  if (!t) return;
  let m = incMem.get(storage); if (!m) incMem.set(storage, m = new Map());
  const k = `inc:${new Date(now).toISOString().slice(0, 13)}:${t}:${d}`; let w = m.get(k);
  if (!w) m.set(k, w = { t, d, n: 0, at: 0, first: now });
  w.n += Number.isInteger(count) && count > 0 ? Math.min(count, 1e6) : 1; w.last = now;
  // קודם שורות שכבר נכתבו; אם שום דבר לא נכתב, תקרה קשיחה
  if (m.size > 200) for (const [x, v] of m) if (!v.n || m.size > 1000) { m.delete(x); break; }
  // תקלה שחוזרת כל רגע נצברת בזיכרון ונכתבת לכל היותר פעם בדקה, כדי לא לשרוף את מכסת הכתיבות
  if (now - w.at >= INC_GAP_MS) await saveIncident(storage, k, w, now);
}
async function saveIncident(storage, k, w, now) {
  const { n, at } = w; w.n = 0; w.at = now; // מאפסים לפני הכתיבה: תקלה שמגיעה בזמן הכתיבה נספרת לכתיבה הבאה
  try {
    const cur = await storage.get(k);
    await storage.put(k, { t: w.t, d: w.d, at: cur?.at || w.first, last: Math.max(cur?.last || 0, w.last), n: (cur?.n || 0) + n });
  } catch (e) { w.n += n; w.at = at; throw e; }
}
// מה שנצבר בזיכרון ועוד לא נכתב. נקרא בכל דקה ולפני שמסך הניהול קורא, כי אחרי רצף שנפסק אין תקלה נוספת שתכתוב אותו
export async function flushIncidents(storage, now = Date.now()) {
  let err; for (const [k, w] of incMem.get(storage) || []) if (w.n) await saveIncident(storage, k, w, now).catch(e => { err = e; });
  if (err) throw err;
}
export async function pruneOps(storage, now = Date.now()) {
  for (const [k, v] of await storage.list({ prefix: "inc:" })) if (!v || !Number.isFinite(v.last) || now - v.last > INC_DAYS * DAY) await storage.delete(k);
  for (const [k] of await storage.list({ prefix: "md:" })) { const t = Date.parse(k.slice(3)); if (!Number.isFinite(t) || now - t > 30 * DAY) await storage.delete(k); }
}

// ---------- מה ירוק, מה צהוב ומה אדום: מקום אחד שמחליט ----------
export const BACKUP_OLD_MS = 30 * DAY;
// התראות שנשלחו ולא הוצגו: רק מכשיר שדיווח ביומיים האחרונים ונשלחו אליו לפחות 20, ופחות מחצי מהן הוצגו
export const shownGap = (s, now = Date.now()) => { const w = s?.shown; return !!w && [w.n, w.sent, w.at].every(Number.isFinite) && now - w.at <= 2 * DAY && w.sent >= 20 && w.n < w.sent / 2; };
export function assess({ health: h, settings: s, subs, max, backupAt, incidents = [], gap = 0, tle = null, tiles = null, cf = null, now = Date.now() }) {
  const out = [], add = (code, level, n = null) => out.push({ code, level, ...(n == null ? {} : { n }) });
  if (!s.pushOn) add("push_paused", "red");
  else {
    if (h.lastRunAgeSec == null) add("cron_unknown", "yellow");
    else if (h.lastRunAgeSec > 300) add("cron_dead", "red", Math.round(h.lastRunAgeSec / 60));
    else if (h.authFault) add("push_auth", "red");
    else if (h.pushState === "push-rejected") add("push_rejected", "red", h.pushToday.bad);
    else if (h.scanState === "stopped") add("scan_stopped", "red");
    else if (h.via.fiPath === "down" || h.failStreak >= 5) add("source_down", "red", Math.max(h.failStreak, h.via.fiDownStreak));
    else if (h.pushState === "dead") add("nobody_live", "yellow");
    else if (h.scanState === "slowed") add("scan_slow", "yellow", h.scanIntervalMin);
  }
  if (max && subs >= max) add("subs_full", "red", subs); else if (max && subs >= max * 0.8) add("subs_near", "yellow", Math.round(subs / max * 100));
  const src = h.sourceToday;
  if (src.daily && src.used >= src.daily) add("source_used", "yellow", 100); else if (src.daily && src.used >= src.daily * 0.8) add("source_used", "yellow", Math.round(src.used / src.daily * 100));
  if (gap) add("shown_gap", "yellow", gap);
  for (const k of ["carto", "esri"]) if (tiles?.[k]?.off) add("tiles_off_" + k, "red"); else if (tiles?.[k]?.pct >= 70) add("tiles_" + k, "yellow", Math.floor(tiles[k].pct));
  if (cf?.hit) add("cf_hit", "red"); else if (cf?.over >= DAYS) add("cf_often", "yellow", cf.over); else if (cf?.top.pct >= NEAR) add("cf_near", "yellow", cf.top.pct);
  if (tle?.stopped) add("tle_stopped", "yellow", tle.code);
  const errs = incidents.filter(i => i.t === "server_error" && now - i.last < 3600000).reduce((a, i) => a + i.n, 0);
  if (errs) add("server_errors", errs >= 5 ? "red" : "yellow", errs);
  if (subs > 0 && (!backupAt || now - backupAt > BACKUP_OLD_MS)) add("backup_old", "yellow", backupAt ? Math.floor((now - backupAt) / DAY) : 0);
  for (const [k, c] of [["newSubs", "subs_closed"], ["feedbackOpen", "feedback_closed"], ["aiCheck", "ai_off"]]) if (!s[k]) add(c, "yellow");
  const level = out.some(p => p.level === "red") ? "red" : out.length ? "yellow" : "green";
  return { level, problems: out.sort((a, b) => (b.level === "red") - (a.level === "red")) };
}

// תמונת המצב לסקירה ולמערכת. מפתחות וכתובות לא יוצאים
export async function overview(storage, { daily, ai = false, paid = false, limits = tileLimits(), weatherDay = 8000, now = Date.now() } = {}) {
  const m = await liveMetrics(storage), health = healthOf(m, now, daily), settings = await opsSettings(storage);
  const all = [...(await storage.list({ prefix: "sub:" })).values()], subs = all.filter(validSub), max = maxSubsNow();
  const days = Array.from({ length: 14 }, (_, i) => new Date(now - (13 - i) * DAY).toISOString().slice(0, 10)), today = days[13];
  const past = Object.fromEntries([...(await storage.list({ prefix: "md:" }))].map(([k, v]) => [k.slice(3), v]));
  if (m?.day) past[m.day] = daySummary(m);
  const at = d => past[d] || {}, byCat = {};
  for (const d of days) for (const [k, v] of Object.entries(at(d).byCat || {})) { const o = byCat[k] || (byCat[k] = { ok: 0, bad: 0, today: 0 }); o.ok += v[0]; o.bad += v[1]; if (d === today) o.today = v[0]; }
  const joined = Object.fromEntries(days.map(d => [d, 0]));
  for (const s of subs) if (Number.isFinite(s.created)) { const d = new Date(s.created).toISOString().slice(0, 10); if (d in joined) joined[d]++; }
  const versions = {}; for (const s of subs) { const v = /^\d+\.\d+\.\d+$/.test(s.ver || "") ? s.ver : "?"; versions[v] = (versions[v] || 0) + 1; }
  await flushIncidents(storage, now).catch(() => {});
  const incidents = [...(await storage.list({ prefix: "inc:" })).values()].filter(i => i && i.t).sort((a, b) => b.last - a.last).slice(0, 40);
  const backupAt = (await storage.get("ops:backupAt")) || null;
  const notes = await listNotes(storage), open = notes.filter(n => !n.fixed);
  const tle = await tleState(storage), tiles = await tileState(storage, limits, now), cf = paid ? null : await limitState(storage, now);
  const v = assess({ health, settings, subs: all.length, max, backupAt, incidents, gap: subs.filter(s => shownGap(s, now)).length, tle, tiles, cf, now });
  return { at: now, ...v, tle, tiles, cf, weather: { used: await budgetUsed(storage, "weather-day", DAY, now), cap: weatherDay }, health, settings, days, series: { sent: days.map(d => at(d).ok || 0), failed: days.map(d => at(d).bad || 0), joined: days.map(d => joined[d]) },
    byCat, pass: days.map(d => { const q = at(d).pass; return q ? { ok: q.ok || 0, land: q.land || 0, far: q.far || 0, none: q.none || 0 } : null; }), posq: days.slice(-7).reduce((o, d) => { const q = at(d).posq; if (q) { o.days++; o.n += q.n; o.est += q.est || 0; o.low += q.low; o.jump += q.jump; o.air += q.air || 0; o.still += q.still || 0; } return o; }, { days: 0, n: 0, est: 0, low: 0, jump: 0, air: 0, still: 0 }), subs: { n: all.length, live: health.live, max }, source: health.sourceToday, versions, incidents, backupAt, preRestoreAt: await storage.get("preRestore").then(p => p && Date.now() - p.at <= 7 * 86400000 ? p.at : null), ai,
    adminDevices: (await storage.list({ prefix: "adminsub:" })).size, passkeys: ((await storage.get("ops:passkeys")) || []).length,
    notes: { open: open.length, urgent: open.filter(n => n.triage && !n.triage.error && n.triage.needsFix && n.triage.urgency === "high").length, oldest: open.length ? Math.min(...open.map(n => n.at)) : null } };
}
