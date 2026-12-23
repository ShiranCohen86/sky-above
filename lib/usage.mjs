// השמיים מעלינו - מעקב שימוש לשיפור (רעיון 57).
// רק בהסכמה, בלי מיקום ובלי מזהה קבוע: שגיאות, לחיצות שלא עשו כלום, טעינות איטיות וחלונות שנסגרו מיד.
// הנתונים נצברים כמונים לכל יום (ug:YYYY-MM-DD), נשמרים 14 יום, ופעם ביום נבנה מהם דוח ממוצא ממוספר (ur:YYYY-MM-DD).

export const USAGE_DAYS = 14, MAX_KEYS = 600, MAX_EVENTS = 60;
const KINDS = new Set(["err", "dead", "rage", "slow", "fail", "open", "quick", "long", "session"]);
// טקסט חופשי מנוקה: בלי כתובות, מספרים ארוכים או מיילים, כדי שלא ייכנס שום פרט מזהה
export const scrub = s => String(s ?? "").replace(/https?:\/\/\S+/g, "<url>").replace(/-?\d+\.\d{2,}/g, "<n>").replace(/\|/g, "/").replace(/\S+@\S+/g, "<mail>").replace(/\d{4,}/g, "<n>").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, 140);
const tok = s => String(s ?? "").replace(/[^\w:#.\-\u0590-\u05FF]/g, "").slice(0, 60);
export const dayOf = now => new Date(now).toISOString().slice(0, 10);

// אירוע אחד מהאפליקציה למפתח קצר: kind|target|detail
export function keyOf(e) {
  if (!e || typeof e !== "object" || !KINDS.has(e.k)) return null;
  if (e.k === "err") return `err|${tok(e.f) || "?"}:${Math.max(0, Math.min(99999, Number(e.l) || 0))}|${scrub(e.m)}`;
  if (e.k === "slow" || e.k === "fail") return `${e.k}|${tok(e.u)}|${e.k === "slow" ? (Number(e.ms) >= 8000 ? "8s+" : "4-8s") : tok(e.c)}`;
  if (e.k === "long") return `long|${tok(e.s) || "?"}|${Number(e.ms) >= 1000 ? "1s+" : "200ms+"}`;
  if (e.k === "session") return `session|${tok(e.dev)}|${tok(e.br)}`;
  return `${e.k}|${tok(e.t || e.s)}|`;
}
const ctxOk = c => c && typeof c === "object";
// מנה אחת מהדפדפן: נבדקת, נחתכת ונצברת למונים של היום
// mem (אופציונלי): צבירה בזיכרון של השרת וכתיבה לאחסון לכל היותר פעם ב-5 דקות, כדי לא לשרוף את מכסת הכתיבות
export const USAGE_FLUSH_MS = 300000;
export async function addUsage(storage, batch, now = Date.now(), mem = null) {
  if (!batch || typeof batch !== "object" || !Array.isArray(batch.e)) return { error: "bad" };
  const c = ctxOk(batch.c) ? batch.c : {};
  const v = /^\d+\.\d+\.\d+$/.test(c.v) ? c.v : "?", lang = c.lang === "en" ? "en" : "he";
  const k = "ug:" + dayOf(now);
  if (mem && mem.k && mem.k !== k) await flushUsage(storage, mem, now, true);
  const cur = mem && mem.k === k && mem.cur ? mem.cur : (await storage.get(k)) || { n: {}, v: {}, lang: {}, sess: 0 };
  let added = 0;
  for (const e of batch.e.slice(0, MAX_EVENTS)) {
    const key = keyOf(e);
    if (!key) continue;
    if (e.k === "session") cur.sess++; // כניסות נספרות גם כשרשימת הסוגים של היום מלאה
    if (!(key in cur.n) && Object.keys(cur.n).length >= MAX_KEYS) continue;
    const row = cur.n[key] || (cur.n[key] = { c: 0, v: [] });
    row.c++; if (!row.v.includes(v) && row.v.length < 4) row.v.push(v);
    added++;
  }
  cur.v[v] = (cur.v[v] || 0) + 1; cur.lang[lang] = (cur.lang[lang] || 0) + 1;
  if (mem) { mem.k = k; mem.cur = cur; mem.dirty = true; await flushUsage(storage, mem, now); }
  else await storage.put(k, cur);
  return { ok: true, added };
}
export async function flushUsage(storage, mem, now = Date.now(), force = false) {
  if (!mem || !mem.dirty || !mem.k || (!force && now - (mem.at || 0) < USAGE_FLUSH_MS)) return false;
  await storage.put(mem.k, mem.cur); mem.dirty = false; mem.at = now;
  return true;
}
// ניקוי: רק 14 הימים האחרונים
export async function pruneUsage(storage, now = Date.now()) {
  for (const p of ["ug:", "ur:"]) for (const [k] of await storage.list({ prefix: p })) if (now - Date.parse(k.slice(3)) > USAGE_DAYS * 86400000) await storage.delete(k);
}

const NAMES = { "nearlist": "רשימת הכי קרוב", "alerts-sheet": "רשימת ההתראות", "sheet": "חלון המטוס", "settings": "ההגדרות", "feedback-modal": "חלון התגובות", "album-sheet": "האלבום" };
const nice = t => NAMES[t] || (t.startsWith("i2:") || t.startsWith("i3:") ? `הכפתור "${t.slice(3)}"` : t ? `"${t}"` : "מקום לא מזוהה");
// דוח יומי ממוספר מהמונים. סף: לא מדווחים על משהו שקרה פעם אחת
export function buildReport(day, ug) {
  if (!ug || !ug.n) return { day, items: [], sessions: 0 };
  const rows = Object.entries(ug.n).map(([key, r]) => [key.split("|"), r.c, r.v]);
  const items = [];
  for (const [[k, a, b], c, v] of rows.sort((x, y) => y[1] - x[1])) {
    if (k === "err" && c >= 1) items.push({ sev: c >= 5 ? "high" : "med", he: `שגיאה בקוד ב-${a}: "${b}" (${c} פעמים, גרסה ${v.join(", ")})`, key: `err|${a}|${b}`, v });
    else if (k === "dead" && c >= 3) items.push({ sev: "med", he: `לחיצה בלי תגובה על ${nice(a)} (${c} פעמים)`, key: `dead|${a}`, v });
    else if (k === "rage" && c >= 2) items.push({ sev: "med", he: `לחיצות רצופות ומהירות על ${nice(a)}, כנראה מתוסכלות (${c} פעמים)`, key: `rage|${a}`, v });
    else if (k === "slow" && c >= 3) items.push({ sev: b === "8s+" ? "high" : "low", he: `טעינה איטית של ${a} (${b === "8s+" ? "יותר מ-8 שניות" : "4 עד 8 שניות"}, ${c} פעמים)`, key: `slow|${a}|${b}`, v });
    else if (k === "fail" && c >= 3) items.push({ sev: "med", he: `בקשה ל-${a} נכשלה (${b || "בלי תשובה"}, ${c} פעמים)`, key: `fail|${a}|${b}`, v });
    else if (k === "quick" && c >= 3) items.push({ sev: "low", he: `${nice(a)} נפתח ונסגר מיד בלי שימוש (${c} פעמים). אולי נפתח בטעות או לא ברור מה עושים בו`, key: `quick|${a}`, v });
    else if (k === "long" && c >= 5) items.push({ sev: b === "1s+" ? "med" : "low", he: `המסך נתקע ${b === "1s+" ? "יותר משנייה" : "לרגע"} בזמן ${nice(a)} (${c} פעמים)`, key: `long|${a}|${b}`, v });
  }
  const order = { high: 0, med: 1, low: 2 };
  items.sort((x, y) => order[x.sev] - order[y.sev] || (x.key.startsWith("err") ? 0 : 1) - (y.key.startsWith("err") ? 0 : 1)); // שגיאות בקוד קודם
  // מה שהכי פחות נפתח: רמז לדברים שקשה למצוא
  const opens = rows.filter(([[k]]) => k === "open").map(([[, a], c]) => [a, c]).sort((x, y) => x[1] - y[1]);
  return { day, sessions: ug.sess || 0, items: items.slice(0, 30), leastOpened: opens.slice(0, 3).map(([a, c]) => `${nice(a)} (${c})`) };
}
// פעם ביום: הדוח של אתמול נשמר, והמנהל מקבל התראה כשיש בו משהו
const ilHour = now => Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Jerusalem", hour: "2-digit", hourCycle: "h23" }).format(now));
export async function dailyUsageReport(storage, now = Date.now(), notify = null) {
  const y = dayOf(now - 86400000);
  if ((await storage.get("ur-done")) === y) return null;
  if (ilHour(now) < 10) return null; // הדוח מגיע אחרי 10 בבוקר, לא באמצע הלילה
  const rep = buildReport(y, await storage.get("ug:" + y));
  await storage.put("ur:" + y, rep);
  await pruneUsage(storage, now);
  const hide = (await storage.get("usagehide")) || {}, fresh = rep.items.filter(i => !hidden(hide[i.key], i));
  if (fresh.length && notify) { const errs = fresh.filter(i => i.key.startsWith("err|")).length;
    await notify({ hex: "", url: "admin.html", tag: "usage-report", title: `📈 ${fresh.length} הצעות לשיפור מהשימוש של אתמול`, body: errs ? `מתוכן ${errs} שגיאות בקוד. הפרטים בדף המנהל.` : "הפרטים בדף המנהל." }); }
  await storage.put("ur-done", y); // רק אחרי שהדוח נשמר וההתראה יצאה, כדי שכשל ינוסה שוב
  return rep;
}
// לדף המנהל: הדוחות האחרונים והיום עד עכשיו
// הצעה שטופלה או שלא רוצים לראות (2.49, שיפור 24). "טופל" חוזר רק אם זה קורה שוב בגרסה חדשה יותר; "להתעלם" לא חוזר
const cmpVer = (a, b) => { const x = a.split(".").map(Number), y = b.split(".").map(Number); return x[0] - y[0] || x[1] - y[1] || x[2] - y[2]; };
export async function hideHint(storage, key, how, ver, now = Date.now()) {
  if (typeof key !== "string" || !key || key.length > 300 || !["done", "ignore", "show"].includes(how) || (how === "done" && !/^\d+\.\d+\.\d+$/.test(ver || ""))) return false;
  const all = Object.fromEntries(Object.entries((await storage.get("usagehide")) || {}).sort((a, b) => b[1].at - a[1].at).slice(0, 199));
  if (how === "show") delete all[key]; else all[key] = { how, at: now, ...(how === "done" ? { ver } : {}) };
  await storage.put("usagehide", all);
  return true;
}
const hidden = (h, it) => !!h && (h.how === "ignore" || !(it.v || []).some(v => /^\d+\.\d+\.\d+$/.test(v) && cmpVer(v, h.ver) > 0));
export async function usageView(storage, now = Date.now()) {
  const hide = (await storage.get("usagehide")) || {}, seen = r => ({ ...r, hidden: (r.items || []).filter(i => hidden(hide[i.key], i)).length, items: (r.items || []).filter(i => !hidden(hide[i.key], i)) });
  const reports = [...(await storage.list({ prefix: "ur:" })).values()].filter(r => r && r.day).sort((a, b) => b.day.localeCompare(a.day)).slice(0, 7);
  const days = Array.from({ length: 14 }, (_, i) => dayOf(now - (13 - i) * 86400000)), sessions = [];
  for (const d of days) sessions.push((await storage.get("ug:" + d))?.sess || 0);
  return { today: seen(buildReport(dayOf(now), await storage.get("ug:" + dayOf(now)))), reports: reports.map(seen), days, sessions };
}
