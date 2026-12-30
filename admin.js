// השמיים מעלינו: מסך הניהול (2.49). ארבע לשוניות: סקירה, משתמשים, תגובות, מערכת.
// הסיסמה (או אסימון זמני מכניסה בטביעת אצבע) ב-sessionStorage בלבד, ונמחקת ביציאה.
// כל מה שמשתמש כתב מוצג כטקסט בלבד. הבנייה עם AK (adminkit.js), אותו קובץ כמו ב-Pepe Kids.
const $ = id => document.getElementById(id);
const { h, num, when, date, span, ago, count, confirm: sure, ask, toast, busy } = AK;
const api = (typeof PUSH_URL === "string" && PUSH_URL) ? PUSH_URL.replace(/\/$/, "") : location.origin;
const LIVE = typeof APP_VERSION === "string" ? APP_VERSION : window.APP_VERSION || "";
try { localStorage.removeItem("sky-admin"); } catch {} // מפתח ישן לא נשמר יותר במכשיר
let key = ""; try { key = sessionStorage.getItem("sky-admin") || ""; } catch {}
const ls = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} }, del: k => { try { localStorage.removeItem(k); } catch {} } };

async function call(path, opts = {}, pass = key) {
  return fetch(api + path, { ...opts, cache: "no-store", headers: { "Content-Type": "application/json", Authorization: "Bearer " + pass } });
}
const HUMAN = { "too soon": "כבר נשלחה בדיקה למשתמש הזה ב-10 הדקות האחרונות.", gone: "המכשיר כבר לא רשום, אז המנוי נמחק.", "push failed": "שירות ההתראות לא קיבל את ההודעה. אפשר לנסות שוב בעוד דקה.",
  "not found": "המשתמש כבר לא רשום. כדאי לרענן.", full: "כבר יש 5 מכשירים. צריך להסיר אותם קודם.", unsupported: "המכשיר הזה לא תומך בסוג הכניסה הזה.", expired: "עבר יותר מדי זמן. נסו שוב.", password: "הפעולה הזו דורשת את הסיסמה." };
const human = e => HUMAN[e?.message] || (e?.message === "offline" ? "אין חיבור לשרת. נסו שוב בעוד רגע." : "הפעולה לא הצליחה. נסו שוב בעוד רגע.");
async function get(path) {
  let r; try { r = await call(path); } catch { throw new Error("offline"); }
  if (!r.ok) { const e = new Error("http"); e.status = r.status; throw e; }
  return r.json();
}
async function post(path, body = {}, pass = key) {
  let r; try { r = await call(path, { method: "POST", body: JSON.stringify(body) }, pass); } catch { throw new Error("offline"); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.ok === false) { const e = new Error(j.error || "http"); e.status = r.status; throw e; }
  return j;
}
const act = (fn, done) => busy(async () => {
  try { const r = await fn(); if (r) { if (done) toast(done); await load(true); } }
  catch (e) { if (e.status === 401) return signOut("החיבור פג. צריך להיכנס שוב."); toast(human(e), "bad"); }
});

// ---------- מצב ----------
let data = null, people = [], totals = null, notes = [], audit = [], usage = null, stats = null, lastPushError = null;
let view = "list", uFilter = "all", uQuery = "", nFilter = "open", pushOn = false;
const tabs = AK.tabs($("tabs"), [
  { id: "home", label: "סקירה", icon: "◉" }, { id: "people", label: "משתמשים", icon: "👥" },
  { id: "notes", label: "תגובות", icon: "💬" }, { id: "system", label: "מערכת", icon: "⚙" }], () => draw());

// ---------- מילים ----------
const CAT = { sos: "מצוקה", fighter: "מטוסי קרב", mil: "צבאי", four: "4 מנועים", giant: "ענקים", wide: "רחבי גוף", narrow: "מטוסי נוסעים", cargo: "מטען", prop: "מדחף", small: "קטנים", biz: "מנהלים", heli: "מסוקים", il: "חברות ישראליות",
  low: "טסים נמוך", over: "ממש מעל", land: "נוחתים", up: "ממריאים", special: "טיסות מיוחדות", rare: "אורח נדיר", flight: "טיסה במעקב", digest: "סיכום ערב", pickup: "אוספים מהשדה", check: "בדיקות והפעלה", other: "אחר" };
const cat = c => CAT[c] || c;
const GROUP = { mil: "צבאי", heli: "מסוק", cargo: "מטען", wide: "רחב גוף", biz: "מנהלים", small: "קטן", narrow: "נוסעים רגיל", unknown: "לא ידוע" };
const TOOL = { "i2:pickup": "אוספים מהשדה", "i2:departs": "מי ממריא מעליי", "i2:camera": "מצב מצלמה", "i2:records": "השיאים שלי", "i2:challenge": "אתגר יומי", "i3:busy": "מתי הכי עמוס", "i3:my": "הטיסות שלי", "i4:sky": "השמיים בקרוב", "i6:say": "הקראה",
  "i6:cd": "ספירה לאחור", "i6:guess": "ניחוש לאן", "i6:week": "סיכום שבועי", "i6:mom": "רגעים", "i6:res": "כיבוי וחילוץ", "i6:heat": "מפת חום", "i6:grp": "אתגר חברים", "i7:go": "לצאת עכשיו", "i7:sky": "השמיים עכשיו", "i7:spots": "נקודות תצפית", "i7:day": "היום שלי",
  "i7:year": "סיכום שנה", "i7:iss": "תחנת החלל", "i7:fly": "מטס", "i7:replay": "הילוך חוזר", "i7:wall": "מסך קיר", "i7:link": "שיתוף", "i7:noise": "דוח רעש", kids: "מרכז הילדים", noise: "מה רועש", tlv: "לוח נתב\"ג", album: "אלבום", alerts: "רשימת התראות", near: "הכי קרוב", settings: "הגדרות" };
const tool = t => TOOL[t] || t;
const DEVICE = { "Android phone": "טלפון אנדרואיד", "Android tablet": "טאבלט אנדרואיד", "Windows PC": "מחשב Windows", Mac: "מחשב Mac" };
const dev = d => DEVICE[d] || d;
const region = c => { try { return new Intl.DisplayNames(["he"], { type: "region" }).of(c); } catch { return c; } };
const apt = k => { const [i, c] = k.split("|"); return c ? `${c} (${i})` : i; };
const city = k => { const [c, n] = k.split("|"); return n && n !== "IL" ? `${c}, ${region(n)}` : c; };
const secs = s => s < 60 ? count(Math.max(1, Math.round(s)), "שנייה", "שניות") : count(Math.round(s / 60), "דקה", "דקות");
const PART = [["בוקר (5 עד 12)", 5, 12], ["צהריים (12 עד 17)", 12, 17], ["ערב (17 עד 22)", 17, 22], ["לילה (22 עד 5)", 22, 29]];
const parts = hours => PART.map(([label, a, b]) => ({ label, n: Object.entries(hours || {}).reduce((s, [x, n]) => { const q = Number(x) < 5 ? Number(x) + 24 : Number(x); return q >= a && q < b ? s + n : s; }, 0) })).filter(x => x.n);
const ranks = (rows, f = x => x) => rows.map(x => ({ label: f(x.k), n: x.n }));
const WHY = { waiting: "מחכה למישהו שנוחת או טס", family: "הורה עם ילד", noise: "רעש המטוסים מעל הבית", fan: "חובב תעופה", alerts: "רוצה לדעת מה עבר עכשיו", play: "המשחקים והאתגרים", curious: "סקרנות כללית", new: "עוד מוקדם לדעת" };
const proofText = w => { const p = w.proof || {}; return {
  waiting: [p.pickup && `פתח ${count(p.pickup, "פעם אחת", "פעמים")} את "אוספים מהשדה"`, p.flights && `עקב אחרי ${count(p.flights, "טיסה אחת", "טיסות")}`, p.board && `פתח את לוח הטיסות ${count(p.board, "פעם אחת", "פעמים")}`].filter(Boolean).join(", "),
  family: `פתח את מרכז הילדים ${count(p.kids, "פעם אחת", "פעמים")}`, noise: `פתח את כלי הרעש ${count(p.noise, "פעם אחת", "פעמים")}`,
  fan: `פתח ${num(p.planes)} מטוסים מ-${num(p.types)} דגמים${p.special ? `, ${count(p.special, "אחד צבאי או מסוק", "צבאיים ומסוקים")}` : ""}`,
  alerts: `${num(p.alert)} מתוך ${num(p.visits)} כניסות התחילו מהתראה`, play: `שיחק ${count(p.games, "פעם אחת", "פעמים")}`,
  curious: `${count(p.visits, "כניסה אחת", "כניסות")}, ${count(p.planes, "מטוס אחד", "מטוסים")}, בלי דפוס ברור`, new: `רק ${count(p.visits, "כניסה אחת", "כניסות")} עד עכשיו` }[w.code] || ""; };
const NOALERT = {
  invalid: () => "הרשומה פגומה. היא תתוקן כשהאפליקציה תיפתח אצלו.", auth: w => `שירות ההתראות דחה את המכשיר. ניסיון נוסף ${w.until ? "ב-" + when(w.until) : "בקרוב"}, או כשהאפליקציה תיפתח אצלו.`,
  rejected: w => `התראה נדחתה. ניסיון נוסף ${w.until ? "ב-" + when(w.until) : "בקרוב"}.`, "no-watch": () => "לא נבחרו סוגי מטוסים, טיסות או מטוסים למעקב.",
quiet: w => `עכשיו שעות השקט שלו, ${w.from}:00 עד ${w.to}:00.`,
  "old-loc": w => `המיקום שלו לא התעדכן ${count(w.days, "יום אחד", "ימים")}. ההתראות נשלחות לפי המקום האחרון, אבל "ממש מעל" לא נשלח עד שיתעדכן.`, away: w => `לא פתח את האפליקציה ${count(w.days, "יום אחד", "ימים")}. ההתראות נשלחות לפי המקום האחרון, ונפסקות אחרי 45 ימים.` };
const PROBLEM = {
  push_paused: () => ["ההתראות עצורות", "עצרת אותן במתגי החירום. אף משתמש לא מקבל התראה."], cron_unknown: () => ["עוד לא נרשמה סריקה", "היא רצה כל דקה, אז זה אמור להסתדר לבד."],
  cron_dead: n => [`הסריקה לא רצה כבר ${span(n * 60000)}`, "לא נשלחות התראות. צריך לבדוק ב-Cloudflare את ה-Cron."], push_auth: () => ["שירות ההתראות דוחה את המפתח", "השליחה מנסה שוב לבד. אם זה נמשך, צריך לבדוק את מפתחות ההתראות."],
  push_rejected: n => [`${count(n, "התראה אחת נדחתה", "התראות נדחו")} היום`, "רוב השליחות האחרונות נכשלו."], scan_stopped: () => ["הסריקה עצרה: אין נתוני טיסות", "המקור הראשי נכשל והתקציב של מקור הגיבוי נגמר."],
  source_down: n => [`מקור הטיסות לא עונה כבר ${count(n, "דקה", "דקות")}`, "המפה וההתראות תלויות בו."], nobody_live: () => ["אף מנוי לא פעיל כרגע", "כולם מושהים או בלי סוגי מטוסים."], scan_slow: n => [`הסריקה איטית: כל ${count(n || 2, "דקה", "דקות")}`, "התראות יכולות להתאחר."],
  subs_full: n => [`תקרת המנויים מלאה (${num(n)})`, "משתמשים חדשים לא יכולים להפעיל התראות."], subs_near: n => [`נוצלו ${n}% ממקומות המנויים`, "אפשר להעלות את MAX_SUBS ב-Cloudflare."], source_used: n => [`נוצלו ${n}% מהתקציב היומי של מקור הגיבוי`, "המקור הראשי ממשיך לעבוד."],
  server_errors: n => [`${count(n, "שגיאה אחת", "שגיאות")} בשרת בשעה האחרונה`, "הפירוט ביומן התקלות."], backup_old: n => [n ? `הגיבוי האחרון לפני ${count(n, "יום", "ימים")}` : "עוד לא הורד גיבוי", "בלי גיבוי, תקלה בשרת מוחקת את כל המנויים."],
  shown_gap: n => [`אצל ${count(n, "משתמש אחד", "משתמשים")} רוב ההתראות נשלחו ולא הוצגו`, "כנראה הטלפון חוסם אותן או חוסך בסוללה. הפירוט בכרטיס המשתמש, בשורה \"הוצגו בטלפון\"."],
  subs_closed: () => ["ההרשמה להתראות סגורה", "סגרת אותה במתגי החירום."], feedback_closed: () => ["תיבת התגובות סגורה", "סגרת אותה במתגי החירום."], ai_off: () => ["הבדיקה האוטומטית של תגובות כבויה", "כיבית אותה במתגי החירום."], cards_off: () => ["איסוף כרטיסי השימוש כבוי", "כיבית אותו במתגי החירום."] };
const problem = p => (PROBLEM[p.code] || (() => [p.code, ""]))(p.n);
const isOld = v => !!v && !!LIVE && v !== LIVE;
const verOf = u => u.card?.ver || u.settings?.ver || null, seenAt = u => Math.max(u.updated || 0, u.card?.at || 0);
const stuck = u => u.state === "paused" || u.state === "invalid" || u.state === "no-watch";

// ---------- סקירה ----------
function drawHome() {
  const d = data, items = [], open = notes.filter(n => !n.fixed), heads = open.filter(n => n.g === n.id || !open.some(x => x.id === n.g));
  if (d.notes.urgent) items.push({ icon: "🔧", level: "red", title: count(d.notes.urgent, "תגובה דחופה אחת", "תגובות דחופות"), sub: "הבדיקה האוטומטית סימנה שצריך תיקון", go: () => { nFilter = "open"; tabs.show("notes"); } });
  else if (open.length) items.push({ icon: "💬", title: count(open.length, "תגובה אחת פתוחה", "תגובות פתוחות"), sub: heads.length < open.length ? `${count(heads.length, "נושא אחד", "נושאים")}, אחרי קיבוץ של דומות` : "ממשתמשים", go: () => { nFilter = "open"; tabs.show("notes"); } });
  for (const p of d.problems) { const [title, sub] = problem(p); items.push({ icon: "!", level: p.level, title, sub, go: () => tabs.show("system") }); }
  const bad = people.filter(stuck);
  if (bad.length) items.push({ icon: "🔕", title: count(bad.length, "משתמש אחד לא יכול לקבל התראות", "משתמשים לא יכולים לקבל התראות"), sub: "הסיבה כתובה בכרטיס של כל אחד", go: () => { view = "list"; uFilter = "stuck"; tabs.show("people"); } });
  const hints = usage?.today?.items?.length || 0;
  if (hints) items.push({ icon: "📈", title: count(hints, "הצעה אחת לשיפור מהיום", "הצעות לשיפור מהיום"), sub: "ממי שאישר נתוני שימוש", go: () => { tabs.show("notes"); nFilter = "hints"; draw(); } });
  const main = d.problems.find(p => p.level === d.level), today = d.series.sent[13];
  AK.swap($("p-home"),
    AK.status(d.level, main ? problem(main)[0] + "." : "הסריקה, המקורות וההתראות עובדים כרגיל."),
    AK.section("דורש טיפול", AK.todo(items)),
    AK.section("היום", AK.tiles([
      { label: "מנויים להתראות", value: d.subs.n, sub: d.subs.live == null ? null : `${num(d.subs.live)} פעילים עכשיו` },
      { label: "התראות שנשלחו", value: today, sub: d.series.failed[13] ? `${num(d.series.failed[13])} נכשלו` : null },
      { label: "נכנסו היום", value: totals?.activeByDay?.[13] || 0, sub: "ממי שאישר כרטיס" },
      { label: "גרסה חיה", value: LIVE }])),
    AK.section("14 הימים האחרונים",
      AK.bars({ title: "התראות שנשלחו", days: d.days, values: d.series.sent }),
      AK.bars({ title: "מנויים חדשים", days: d.days, values: d.series.joined }),
      totals?.cards ? AK.bars({ title: "כניסות לאפליקציה", days: totals.days, values: totals.visitsByDay }) : null,
      h("p", { class: "ak-note" }, "ההתראות נספרות לפי שעון UTC, אז היום מתחלף ב-2 או ב-3 בלילה.")));
}

// ---------- משתמשים ----------
const STATE = { active: ["פעיל", "ok"], quiet: ["שעות שקט", ""], paused: ["מושהה", "bad"], "no-watch": ["בלי מעקב", "warn"], invalid: ["רשומה פגומה", "bad"], "no-push": ["בלי התראות", ""] };
const FILTERS = { all: ["הכול", () => true], stuck: ["לא מקבלים התראות", stuck], old: ["גרסה ישנה", u => isOld(verOf(u))], away: ["לא נראו שבועיים", u => Date.now() - seenAt(u) > 14 * 86400000], card: ["עם כרטיס", u => !!u.card] };
const hay = u => [u.nick, u.id, u.meta?.city, u.meta?.device, u.meta?.isp, u.card?.meta?.city, ...(u.settings?.alerts || []).map(cat), ...(u.settings?.flights || []), ...["types", "airlines", "to", "from"].flatMap(k => (u.card?.[k] || []).map(x => x.k)), u.card ? WHY[u.card.why.code] : ""].join(" ").toLowerCase();
const chips = list => h("span", { class: "chips" }, list.map(t => h("span", { class: "chip", dir: "auto" }, t)));
const many = (rows, f = x => x) => rows?.length ? chips(rows.map(x => `${f(x.k)} · ${num(x.n)}`)) : null;
function visitsList(c) {
  const line = s => h("li", {}, h("span", {}, when(s.at) + (s.via === "alert" ? " · מהתראה" : "")), h("b", {}, secs(s.sec)));
  const hidden = c.visits - c.sessions.length;
  return [h("ul", { class: "visits" }, c.sessions.slice(0, 5).map(line)),
    c.sessions.length > 5 ? h("details", { "data-key": "v:" + c.nick }, h("summary", {}, `עוד ${count(c.sessions.length - 5, "כניסה אחת", "כניסות")}`), h("ul", { class: "visits" }, c.sessions.slice(5).map(line)), hidden > 0 ? h("p", { class: "ak-note" }, `ועוד ${num(hidden)} ישנות יותר ב-90 הימים האחרונים.`) : null) : null];
}
function cardPart(c) {
  const w = c.why, first = c.topHours.length ? c.topHours.map(x => x + ":00").join(", ") : null;
  return [
    h("div", { class: "why" }, h("b", {}, "למה הוא כאן: " + (WHY[w.code] || w.code)), h("p", { class: "ak-empty" }, `הערכה. ${proofText(w)}${w.also ? `. אולי גם: ${WHY[w.also]}` : ""}`)),
    AK.kv([["כניסות", `${num(c.visits)} ב-${count(c.days, "יום אחד", "ימים שונים")}, בערך ${num(c.perWeek)} בשבוע`], ["זמן ממוצע", secs(c.avgSec)], ["שעות רגילות", first], ["נכנס מ", Object.entries(c.via).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${{ alert: "התראה", home: "מסך הבית", web: "דפדפן" }[k] || k} ${num(n)}`).join(", ")],
      ["מטוסים שפתח", c.planes ? `${num(c.planes)}, ${count(c.typesN, "דגם אחד", "דגמים")}` : "עוד לא"], ["דגמים", many(c.types)], ["חברות", many(c.airlines)], ["יעדים", many(c.to, apt)], ["הגיעו מ", many(c.from, apt)], ["סוגים", many(Object.entries(c.groups).sort((a, b) => b[1] - a[1]).map(([k, n]) => ({ k, n })), k => GROUP[k] || k)],
      ["כלים", many(Object.entries(c.tools).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, n]) => ({ k, n })), tool)], ["טיסות שעקב", c.tracked.length ? chips(c.tracked.map(f => `${f.f} · ${date(f.at)}`)) : null], ["אישר את הכרטיס", date(c.created)]]),
    h("h3", { class: "sub-h" }, "כניסות אחרונות"), visitsList(c)];
}
function userCard(u) {
  const [label, tone] = STATE[u.state] || [u.state, ""], st = u.settings, m = { ...(u.meta || {}), ...Object.fromEntries(Object.entries(u.card?.meta || {}).filter(([, v]) => v)) }, a = u.activity, v = verOf(u);
  const place = [m.city, m.country && m.country !== "IL" ? region(m.country) : ""].filter(Boolean).join(", ");
  const locOut = h("span", {}, u.loc ? `בערך ${u.loc.lat.toFixed(2)}, ${u.loc.lon.toFixed(2)}${u.loc.at ? " · " + ago(u.loc.at) : ""}${u.loc.acc ? ` · דיוק ${num(Math.round(u.loc.acc))} מ'` : ""}` : "אין");
  const body = [];
  if (st && data && !data.settings.pushOn) body.push(h("div", { class: "why" }, h("b", {}, "למה אין לו התראות עכשיו"), h("p", {}, "ההתראות עצורות לכל המשתמשים, במתגי החירום.")));
  else if (u.why) body.push(h("div", { class: "why" }, h("b", {}, "למה אין לו התראות עכשיו"), h("p", {}, (NOALERT[u.why.code] || (() => u.why.code))(u.why))));
  else if (st) body.push(h("p", { class: "ak-empty" }, `ההתראות עובדות.${a.lastPushAt ? ` האחרונה הייתה ${ago(a.lastPushAt)}.` : ""}`));
  if (u.note) body.push(h("p", { class: "ak-note" }, "כדאי לדעת: " + NOALERT[u.note.code](u.note)));
  if (u.card) body.push(cardPart(u.card)); else body.push(h("p", { class: "ak-note" }, "לא אישר כרטיס שימוש, אז אין כאן כניסות, מטוסים או יעדים."));
  if (st) body.push(h("h3", { class: "sub-h" }, "התראות והגדרות"), AK.kv([
    ["מתריע על", st.alerts.length ? chips(st.alerts.map(cat)) : "כלום כרגע"], ["טיסות במעקב", st.flights.length ? chips(st.flights) : null], ["מטוסים במעקב", st.hexes ? num(st.hexes) : null], ["מקומות שמורים", st.places ? num(st.places) : null],
    ["הגדרות", `${st.lead ?? "?"} דק׳ מראש, עד ${st.near ?? "?"} ק"מ${st.quiet ? ", עם שעות שקט" : ""}${st.digest ? ", סיכום ערב" : ""}${st.voice ? ", הקראה" : ""}${st.sound ? "" : ", בלי צליל"}`], ["אזור זמן", st.zone && st.zone !== "Asia/Jerusalem" ? st.zone : null],
    ["התראות", `${num(a.pushes)} בסך הכול`], ["הוצגו בטלפון", a.shown ? `${num(a.shown.n)} מתוך ${num(a.shown.sent)}, נכון ל-${when(a.shown.at)}` : null], ["אחרונה", a.lastPushAt ? `${when(a.lastPushAt)}${a.lastAlert ? ` · ${[cat(a.lastAlert.cat), a.lastAlert.call].filter(Boolean).join(" ")}` : ""}` : null],
    ["תקלה", a.pushError || a.authStreak ? `קוד ${a.pushError || "?"}${a.pushErrorAt ? " · " + when(a.pushErrorAt) : ""}` : null], ["מיקום", locOut]]));
  body.push(h("h3", { class: "sub-h" }, "מכשיר"), AK.kv([["מכשיר", [dev(m.device), m.browser].filter(Boolean).join(" · ") || "לא ידוע"], ["עיר", place || "לא ידוע"], ["ספק", m.isp], ["שפה", (u.card?.lang || st?.lang) === "en" ? "אנגלית" : "עברית"], ["גרסה", v ? v + (isOld(v) ? " (ישנה)" : "") : "לא ידוע"], ["הצטרף", u.created ? date(u.created) : "לא ידוע"], ["נראה לאחרונה", when(seenAt(u))], ["מזהה", h("span", { dir: "ltr" }, u.id)]]));
  if (st || u.card) body.push(h("div", { class: "ak-actions" },
    u.loc ? h("button", { type: "button", on: { click: busy(async e => {
      const b = e.currentTarget;
      try { const p = await post("/admin/loc", { id: u.id });
        locOut.replaceChildren(h("a", { href: `https://www.openstreetmap.org/?mlat=${p.lat}&mlon=${p.lon}#map=16/${p.lat}/${p.lon}`, target: "_blank", rel: "noopener noreferrer", dir: "ltr" }, `${p.lat.toFixed(5)}, ${p.lon.toFixed(5)}`)); b.hidden = true; toast("המיקום המדויק מוצג למעלה. הצפייה נרשמה ביומן."); }
      catch (x) { toast(human(x), "bad"); } }) } }, "מיקום מדויק") : null,
    st && u.state !== "invalid" ? h("button", { type: "button", on: { click: act(async () => await sure({ title: `לשלוח בדיקה אל ${u.nick}?`, text: "תישלח לו התראה אמיתית לטלפון, שכתוב בה שבדקנו שההתראות מגיעות.", ok: "שליחה" }) && post("/admin/test-push", { id: u.id }), "הבדיקה נשלחה, ושירות ההתראות קיבל אותה") } }, "שליחת בדיקה") : null,
    u.card ? h("button", { type: "button", class: "danger", on: { click: act(async () => await sure({ title: `למחוק את כרטיס השימוש של ${u.nick}?`, text: "הכניסות, המטוסים והיעדים שלו יימחקו מהשרת, ואי אפשר לשחזר. אם הוא לא כיבה את הכרטיס בהגדרות, הכניסה הבאה שלו תפתח כרטיס חדש. ההתראות שלו לא מושפעות.", ok: "מחיקה", danger: true }) && post("/admin/card-drop", { id: u.card.id }), "הכרטיס נמחק") } }, "מחיקת כרטיס השימוש") : null));
  return AK.card({ key: "u:" + u.id, title: u.nick, badges: [AK.badge(label, tone), isOld(v) ? AK.badge("גרסה ישנה", "warn") : null],
    sub: [place, dev(m.device), u.card ? WHY[u.card.why.code] : null, "נראה " + ago(seenAt(u))].filter(Boolean).join(" · "), body });
}
function drawTotals() {
  const t = totals, none = "עוד אין מספיק נתונים. הם מגיעים רק ממי שאישר כרטיס שימוש.";
  return [
    AK.tiles([{ label: "משתמשים מוכרים", value: t.users, sub: `${num(t.cards)} אישרו כרטיס` }, { label: "חזרו ביום אחר", value: t.returning, sub: t.cards ? `מתוך ${num(t.cards)}` : null }, { label: "זמן ממוצע בכניסה", value: t.visits ? secs(t.avgSec) : "אין עדיין", sub: `${num(t.visits)} כניסות` }, { label: "עוקבים אחרי טיסה", value: Math.max(t.followers, t.pushFollowers) }]),
    h("p", { class: "ak-note" }, "מי שנכנס בלי התראות ובלי לאשר כרטיס לא נספר כאן."),
    AK.rank({ title: "למה הם משתמשים", rows: ranks(t.why, k => WHY[k] || k), empty: none, note: "הערכה לפי מה שפתחו. הסיבה כתובה בכל כרטיס." }),
    AK.rank({ title: "מאיפה הם: ערים", rows: ranks(t.cities, city), empty: "עוד לא ידוע.", note: "לפי חיבור האינטרנט, אז לפעמים זו עיר סמוכה." }), t.countries.length > 1 ? AK.rank({ title: "מדינות", rows: ranks(t.countries, region) }) : null,
    AK.rank({ title: "על אילו מטוסים מסתכלים", rows: ranks(t.types), empty: none }), AK.rank({ title: "לאן המטוסים האלה טסים", rows: ranks(t.to, apt), empty: none }), AK.rank({ title: "מאיפה הם מגיעים", rows: ranks(t.from, apt), empty: none }), AK.rank({ title: "חברות תעופה", rows: ranks(t.airlines), empty: none }),
    t.groups.length ? AK.rank({ title: "סוגי מטוסים", rows: ranks(t.groups, k => GROUP[k] || k) }) : null,
    AK.rank({ title: "מתי נכנסים", rows: parts(t.hours), empty: none }), AK.rank({ title: "כלים בשימוש", rows: ranks(t.tools, tool), empty: none }),
    stats && Object.keys(stats.byCat || {}).length ? AK.rank({ title: "על מה ביקשו התראות", rows: Object.entries(stats.byCat).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([k, n]) => ({ label: cat(k), n })) }) : null,
    AK.rank({ title: "מכשירים", rows: ranks(t.devices, dev), empty: "עוד לא ידוע." })];
}
function drawPeople() {
  $("u-search").hidden = view !== "list";
  AK.swap($("peopleTop"), AK.filters({ label: "תצוגה", value: view, change: v => { view = v; drawPeople(); }, options: [["list", `כל המשתמשים (${people.length})`], ["all", "תמונה כללית"]] }));
  if (view === "all") return AK.swap($("users"), totals ? drawTotals() : h("p", { class: "ak-empty" }, "הנתונים לא נטענו. נסו רענון."));
  const q = uQuery.trim().toLowerCase(), shown = people.filter(u => FILTERS[uFilter][1](u) && (!q || hay(u).includes(q)));
  AK.swap($("users"),
    AK.filters({ label: "סינון משתמשים", value: uFilter, change: v => { uFilter = v; drawPeople(); }, options: Object.entries(FILTERS).map(([k, [t, f]]) => [k, `${t} (${people.filter(f).length})`]) }),
    shown.length ? shown.map(userCard) : h("p", { class: "ak-empty" }, people.length ? "אין משתמש שמתאים." : "עוד אין משתמשים."),
    h("p", { class: "ak-note" }, "הכינוי קבוע לכל משתמש ולא קשור לשם שלו. המיקום מעוגל לכקילומטר, ואין היסטוריית מיקומים."));
}

// ---------- תגובות והצעות ----------
const URG = { high: "דחוף", medium: "בינוני", low: "לא דחוף" }, KIND = { bug: "באג", feature: "בקשה", question: "שאלה", praise: "מחמאה", noise: "לא רלוונטי" };
function triageView(t) {
  if (!t || typeof t !== "object") return null;
  const box = document.createElement("div"); box.className = "triage";
  const head = document.createElement("strong"); box.append(head);
  if (t.error) { head.textContent = t.error === "cap" ? "לא נבדקה: נגמרו הבדיקות של היום" : "הבדיקה האוטומטית לא הצליחה"; return box; }
  box.classList.add(t.needsFix ? "fix" : "ok");
  head.textContent = t.needsFix ? `צריך תיקון · ${URG[t.urgency] || ""} · ${KIND[t.kind] || ""}` : `לא צריך תיקון · ${KIND[t.kind] || ""}`;
  for (const [label, text] of [["", t.summary], ["הצעה לבדוק: ", t.fix]]) {
    if (!text) continue;
    const p = document.createElement("p"); p.textContent = label + text; box.append(p);
  }
  return box;
}
const NF = { open: ["פתוחות", n => !n.fixed], fixed: ["תוקנו", n => !!n.fixed], bug: ["באגים", n => n.triage?.kind === "bug"], feature: ["בקשות", n => n.triage?.kind === "feature"], all: ["הכול", () => true] };
function noteCard(n, like) {
  const ids = [n, ...like].map(x => x.id), more = like.length;
  const fix = async ver => post("/admin/fixed", { ids, ver });
  return AK.panel(
    h("p", { class: "ak-text", dir: "auto" }, n.text),
    h("p", {}, n.fixed ? AK.badge("תוקן ב-" + n.fixed, "ok") : null, more ? AK.badge(`+${num(more)} דומות`, "warn") : null, h("small", { class: "ak-empty" }, ` ${when(n.at)}${n.lang === "en" ? " · באנגלית" : ""}`)),
    triageView(n.triage),
    more ? h("details", { "data-key": "g:" + n.id }, h("summary", {}, "התגובות הדומות"), like.map(x => h("p", { dir: "auto" }, x.text, h("br"), h("small", { class: "ak-empty" }, when(x.at))))) : null,
    h("div", { class: "ak-actions" },
      n.fixed ? h("button", { type: "button", on: { click: act(async () => { for (const id of ids) await post("/admin/unfixed", { id }); return true; }, "נפתח מחדש") } }, "פתיחה מחדש")
        : [h("button", { type: "button", class: "primary", on: { click: act(() => fix(LIVE), `סומן כתוקן ב-${LIVE}. מי שכתב יראה את זה`) } }, `תוקן ב-${LIVE}${more ? ` (${num(more + 1)})` : ""}`),
          h("button", { type: "button", on: { click: act(async () => { const v = await ask({ title: "באיזו גרסה זה תוקן?", label: "גרסה, למשל " + LIVE, ok: "סימון" }); if (!v) return null; if (!/^\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(v.trim())) { toast("צריך מספר גרסה כמו " + LIVE, "bad"); return null; } return fix(v.trim()); }, "סומן כתוקן") } }, "גרסה אחרת")],
      h("button", { type: "button", class: "danger", on: { click: act(async () => { if (!await sure({ title: more ? `למחוק ${num(more + 1)} תגובות?` : "למחוק את התגובה?", text: "אי אפשר לשחזר.", ok: "מחיקה", danger: true })) return null; for (const id of ids) await post("/admin/delete", { id }); return true; }, "נמחק") } }, "מחיקה")));
}
function hintPanel(title, rep) {
  const items = rep.items || [];
  return AK.section(title, h("p", { class: "ak-note" }, `${count(rep.sessions || 0, "כניסה אחת", "כניסות")} ממי שאישר נתוני שימוש${rep.hidden ? `, ${count(rep.hidden, "הצעה אחת מוסתרת", "הצעות מוסתרות")}` : ""}.`),
    items.length ? items.map(it => AK.panel(h("p", { dir: "auto" }, it.he), h("div", { class: "ak-actions" },
      h("button", { type: "button", on: { click: act(() => post("/admin/hint", { key: it.key, how: "done", ver: LIVE }), "סומן כטופל. יחזור רק אם יקרה בגרסה חדשה יותר") } }, "טופל"),
      h("button", { type: "button", on: { click: act(() => post("/admin/hint", { key: it.key, how: "ignore" }), "לא יוצג שוב") } }, "להתעלם")))) : AK.panel(h("p", { class: "ak-empty" }, "אין הצעות פתוחות.")),
    rep.leastOpened?.length ? h("p", { class: "ak-note" }, "הכי פחות נפתחו: " + rep.leastOpened.join(", ")) : null);
}
function drawNotes() {
  const top = AK.filters({ label: "סינון תגובות", value: nFilter, change: v => { nFilter = v; drawNotes(); }, options: [...Object.entries(NF).map(([k, [t, f]]) => [k, `${t} (${notes.filter(f).length})`]), ["hints", "הצעות מהשימוש"]] });
  if (nFilter === "hints") return AK.swap($("p-notes"), top, usage ? [hintPanel("היום עד עכשיו", usage.today || {}), ...(usage.reports || []).map(r => hintPanel(date(r.day + "T12:00:00Z"), r)), usage.days ? AK.bars({ title: "כניסות ביום", days: usage.days, values: usage.sessions }) : null] : h("p", { class: "ak-empty" }, "ההצעות לא נטענו. נסו רענון."));
  const shown = notes.filter(NF[nFilter][1]), ids = new Set(shown.map(n => n.id)), like = {};
  const heads = []; for (const n of shown) { if (n.g && n.g !== n.id && ids.has(n.g)) (like[n.g] ||= []).push(n); else heads.push(n); }
  AK.swap($("p-notes"), top, data?.ai ? null : h("p", { class: "ak-note" }, "הבדיקה האוטומטית כבויה: לא הוגדר מפתח AI ב-Cloudflare, אז אין מיון לבאגים ולבקשות."),
    heads.length ? heads.map(n => noteCard(n, like[n.id] || [])) : h("p", { class: "ak-empty" }, nFilter === "open" ? "אין תגובות פתוחות." : "אין כאן תגובות."));
}

// ---------- מערכת ----------
const INC = { server_error: "שגיאה בשרת", scan_failed: "סריקה נכשלה", source_down: "מקור הטיסות לא ענה", scan_stopped: "הסריקה עצרה", push_auth: "שירות ההתראות דחה את המפתח", push_rejected: "התראה נדחתה" };
const SW = { pushOn: ["שליחת התראות", "כל ההתראות נעצרות מיד, גם אלה שכבר בתור", "אף משתמש לא יקבל התראות, גם לא על מצוקה או על טיסה שהוא עוקב אחריה, עד שתדליק שוב."], newSubs: ["הרשמה להתראות", "מכשיר שכבר רשום ממשיך כרגיל. במקרה נדיר, אחרי שהדפדפן שלו התחדש, הוא יצטרך לחכות שתפתח שוב", "משתמשים חדשים לא יוכלו להפעיל התראות."],
  feedbackOpen: ["תיבת התגובות", null, "משתמשים לא יוכלו לשלוח תגובות, ויראו שהשליחה לא הצליחה."], aiCheck: ["בדיקה אוטומטית של תגובות", "עולה כסף לפי שימוש כשמוגדר מפתח AI", "תגובות חדשות יגיעו בלי מיון ובלי הצעה לתיקון."], cardsOn: ["איסוף כרטיסי שימוש", "רק ממי שאישר", "כניסות ומטוסים חדשים לא יישמרו. מה שכבר נשמר נמחק לפי התאריך כרגיל."] };
const NT = { feedback: "תגובה חדשה", fault: "תקלה", quota: "מכסה", usage: "הצעות מהשימוש" }, MODES = [["now", "מיד לטלפון"], ["daily", "בסיכום הערב"], ["off", "בלי"]], MODE = Object.fromEntries(MODES);
const LOG = { login: "כניסה", overview: "צפייה בסקירה", users: "צפייה במשתמשים", notes: "צפייה בתגובות", usage: "צפייה בהצעות", fixed: "תגובה סומנה כתוקנה", unfixed: "תגובה נפתחה מחדש", "delete-note": "תגובה נמחקה", backup: "גיבוי", restore: "שחזור", "restore-pre": "חזרה למצב שלפני השחזור", "passkey-add": "נוסף מכשיר לטביעת אצבע", "passkey-drop": "הוסרו מכשירי טביעת אצבע", "card-drop": "נמחק כרטיס שימוש", "hint:done": "הצעה סומנה כטופלה", "hint:ignore": "הצעה הוסתרה", "hint:show": "הצעה חזרה" };
const logText = a => { const [k, b, c] = String(a.action).split(":"), who = id => people.find(u => u.id === id)?.nick || "משתמש שנמחק";
  return k === "switch" ? `${SW[b]?.[0] || b}: ${c === "on" ? "הופעל" : "כובה"}` : k === "notify" ? `${NT[b] || b}: ${MODE[c] || c}` : k === "exact-loc" ? "מיקום מדויק של " + who(b) : k === "test-push" ? "בדיקה אל " + who(b) : LOG[a.action] || a.action; };
// MKT-09: כמה מהמטוסים שהבטחנו באמת עברו, לכל יום. בלי נתון מספיק לא נכנסים לאחוז
function passPanel(d) {
  const all = (d.pass || []).map((p, i) => ({ p, day: d.days[i] })).filter(x => x.p && x.p.ok + x.p.land + x.p.far + x.p.none).reverse(), n = p => p.ok + p.land + p.far;
  const row = ({ p, day }) => [day === d.days.at(-1) ? "היום" : date(day + "T12:00:00Z"), [n(p) ? `${Math.floor(p.ok / n(p) * 100)}% (${num(p.ok)} מתוך ${num(n(p))})` : "אין מספיק נתונים", p.land ? `נחתו קודם: ${num(p.land)}` : "", p.far ? `לא עברו בטווח ובזמן: ${num(p.far)}` : "", n(p) && p.none ? `בלי מספיק נתונים: ${num(p.none)}` : ""].filter(Boolean).join(" · ")];
  return AK.panel(all.length ? AK.kv(all.map(row)) : h("p", { class: "ak-empty" }, "עוד אין מדידה."),
    h("p", { class: "ak-note" }, "אחרי התראה על מטוס שמתקרב, השרת בודק אם הוא באמת עבר בטווח שכתוב בהתראה (עד 2 ק\"מ סטייה), עד 2 דקות לפני או אחרי הזמן. התראות \"עכשיו\" ומטוסים שנעלמו מהקליטה לא נכנסים לאחוז. לא נשמר מיקום של אף משתמש."));
}
const pct1 = (a, b) => `${num(a)} (${(a / b * 100).toFixed(1)}%)`;
function drawSystem() {
  const d = data, s = d.settings, H = d.health, set = async (patch, done) => { try { await post("/admin/settings", patch); toast(done); } catch (e) { toast(human(e), "bad"); } await load(true); };
  const yes = (ok, text) => AK.badge(text, ok ? "ok" : "warn"), src = H.via.fiPath === "down" ? [false, "לא עונה"] : H.via.fiPath === "fallback-only" ? [true, "עובד דרך הגיבוי"] : [true, "עובד"];
  const vers = {}; for (const u of people) { const v = verOf(u) || "לא ידוע"; vers[v] = (vers[v] || 0) + 1; }
  const vr = Object.entries(vers).sort((a, b) => b[1] - a[1]), old = vr.filter(([v]) => /^\d/.test(v) && v !== LIVE).reduce((a, [, n]) => a + n, 0);
  const cats = Object.entries(d.byCat).sort((a, b) => b[1].ok - a[1].ok), fails = audit.filter(a => !a.ok).length;
  AK.swap($("sys"),
    AK.section("מצב השרת", AK.panel(AK.kv([["סריקה", s.pushOn ? yes(H.scanState === "ok" || H.scanState === "idle", { ok: "כל דקה", idle: "אין מה לסרוק עכשיו", slowed: "איטית", stopped: "עצרה" }[H.scanState] || H.scanState) : yes(false, "עצורה")],
      ["סריקה אחרונה", H.lastRunAgeSec == null ? "עוד לא" : "לפני " + secs(H.lastRunAgeSec)], ["מקור הטיסות", yes(...src)], ["אזורים", H.groups == null ? null : num(H.groups)],
      ["התראה אחרונה", H.lastPushAgeSec == null ? "עוד לא" : "לפני " + span(H.lastPushAgeSec * 1000)], ["בדיקת תגובות ב-AI", yes(d.ai && s.aiCheck, d.ai ? s.aiCheck ? "פעילה" : "כבויה" : "לא מוגדרת")]]))),
    AK.section("מכסות", AK.panel(AK.meter({ label: "מקומות למנויים", used: d.subs.n, cap: d.subs.max }), AK.meter({ label: "מקור הגיבוי היום", used: d.source.used, cap: d.source.daily }), h("p", { class: "ak-note" }, "המקור הראשי בלי מכסה יומית."))),
    AK.section("דיוק ההתראות", passPanel(d)),
    AK.section("איכות המיקומים", AK.panel(d.posq?.n ? AK.kv([["דיווחי מיקום", `${num(d.posq.n)} ב-${count(d.posq.days, "יום אחד", "ימים")}`], ["בדיוק נמוך", d.posq.n > d.posq.est ? pct1(d.posq.low, d.posq.n - d.posq.est) : "אין"], ["בלי דיווח דיוק", pct1(d.posq.est, d.posq.n)], ["נפסלו כקפיצה", pct1(d.posq.jump, d.posq.n)], ["באוויר בלי כיוון או מהירות", d.posq.air ? pct1(d.posq.still, d.posq.air) : null]]) : h("p", { class: "ak-empty" }, "עוד אין מדידה."), h("p", { class: "ak-note" }, "דיוק נמוך: המטוס עצמו מדווח שהמיקום שלו לא אמין, מתוך המטוסים ששידרו מיקום בעצמם. בלי דיווח דיוק: המיקום לא הגיע בשידור הרגיל של המטוס, לרוב תחנות על הקרקע חישבו אותו. זו מדידה בלבד, וההתראות לא משתנות לפיה. מטוס בלי כיוון או מהירות לא מקבל התראה מראש."))),
    AK.section("התראות", AK.rank({ title: "נשלחו ב-14 ימים, לפי סוג", rows: cats.filter(([, v]) => v.ok).map(([k, v]) => ({ label: cat(k), n: v.ok })), empty: "הספירה לפי סוג מתחילה מגרסה 2.49." }),
      cats.some(([, v]) => v.bad) ? AK.rank({ title: "נכשלו ב-14 ימים, לפי סוג", rows: cats.filter(([, v]) => v.bad).map(([k, v]) => ({ label: cat(k), n: v.bad })) }) : null, AK.bars({ title: "התראות שנכשלו", days: d.days, values: d.series.failed }),
      lastPushError ? h("p", { class: "ak-note" }, `הדחייה האחרונה: קוד ${lastPushError.status || "אין תשובה"}, ${when(lastPushError.at)}.`) : null),
    AK.section("גרסאות", AK.panel(AK.kv([["חיה", LIVE], ["על גרסה ישנה", count(old, "משתמש אחד", "משתמשים")]])), vr.length ? AK.rank({ title: "משתמשים לפי גרסה", rows: vr.slice(0, 8).map(([label, n]) => ({ label, n })) }) : null),
    AK.section("מתגי חירום", AK.panel(Object.entries(SW).map(([k, [label, sub, warn]]) => AK.toggle({ label, sub, on: s[k], change: async on => { if (!on && !await sure({ title: `לכבות: ${label}?`, text: warn, ok: "כיבוי", danger: true })) return; await set({ [k]: on }, `${on ? "הופעל" : "כובה"}: ${label}`); } })))),
    AK.section("ההתראות שלך", AK.panel(Object.entries(NT).map(([k, label]) => AK.select({ label, value: s.notify[k], options: MODES, change: v => set({ notify: { [k]: v } }, "עודכן") })),
      h("p", { class: "ak-note" }, `סיכום הערב נשלח אחרי 19:00, רק אם יש מה לעדכן. ${d.adminDevices ? `ההתראות מגיעות ל-${count(d.adminDevices, "מכשיר אחד", "מכשירים")}.` : "עוד אין מכשיר שמקבל אותן."}`),
      h("div", { class: "ak-actions" }, pushOk ? h("button", { type: "button", id: "fb-push", on: { click: busy(flipPush) } }, pushOn ? "להפסיק במכשיר הזה" : "להפעיל במכשיר הזה") : h("p", { class: "ak-note" }, "הדפדפן הזה לא תומך בהתראות.")))),
    AK.section("כניסה בטביעת אצבע", AK.panel(h("p", {}, d.passkeys ? `${count(d.passkeys, "מכשיר אחד יכול", "מכשירים יכולים")} להיכנס בלי הסיסמה.` : "אפשר להיכנס מהטלפון בלי להקליד את הסיסמה."), h("p", { class: "ak-note" }, "טביעת האצבע לא יוצאת מהמכשיר. גיבוי, שחזור והוספת מכשיר עדיין דורשים סיסמה. החלפת הסיסמה מבטלת את כל המכשירים."),
      h("div", { class: "ak-actions" }, canFinger ? h("button", { type: "button", on: { click: busy(addFinger) } }, "הוספת המכשיר הזה") : null,
        d.passkeys ? h("button", { type: "button", class: "danger", on: { click: act(async () => { if (!await sure({ title: "להסיר את כל המכשירים?", text: "מעכשיו הכניסה תהיה רק עם הסיסמה.", ok: "הסרה", danger: true })) return null; const p = await password("הסרת מכשירים"); if (!p) return null; const r = await post("/admin/passkey/drop", {}, p); ls.del("sky-admin-pk"); if (key.startsWith("s.")) { key = p; keepKey(); } return r; }, "כל המכשירים הוסרו") } }, "הסרת כל המכשירים") : null))),
    AK.section("יומן תקלות", AK.panel(d.incidents.length ? d.incidents.slice(0, 12).map(i => h("p", {}, h("b", {}, INC[i.t] || i.t), " ", AK.badge(Date.now() - i.last < 3600000 ? "בשעה האחרונה" : "הסתדרה", Date.now() - i.last < 3600000 ? "bad" : "ok"), h("br"), h("small", { class: "ak-empty" }, `${count(i.n, "פעם אחת", "פעמים")}, לאחרונה ${when(i.last)}${i.d ? ", " + i.d : ""}`))) : h("p", { class: "ak-empty" }, "לא נרשמו תקלות ב-14 הימים האחרונים."))),
    AK.section("יומן ניהול", fails ? h("p", { class: "ak-note" }, `${count(fails, "ניסיון כניסה כושל אחד", "ניסיונות כניסה כושלים")} ב-30 הימים האחרונים.`) : null,
      audit.length ? AK.card({ key: "log", title: `${num(audit.length)} פעולות אחרונות`, sub: `האחרונה ${ago(audit[0].at)}`, body: audit.map(a => h("p", {}, a.ok ? logText(a) : "ניסיון כניסה כושל", a.me ? "" : " · מחיבור אחר", h("br"), h("small", { class: "ak-empty" }, when(a.at)))) }) : AK.panel(h("p", { class: "ak-empty" }, "עוד אין פעולות."))));
  $("restore-pre").hidden = !d.preRestoreAt; $("backup-state").textContent = d.backupAt ? `הגיבוי האחרון: ${when(d.backupAt)}, ${ago(d.backupAt)}.` : "עוד לא הורד גיבוי מאז שהתאריך נרשם.";
}
const DRAW = { home: drawHome, people: drawPeople, notes: drawNotes, system: drawSystem };
function draw() { if (data && DRAW[tabs.current]) DRAW[tabs.current](); }

// ---------- טעינה ורענון שקט ----------
const freshness = () => { $("fresh").textContent = data ? "עודכן " + ago(data.at) : ""; };
const keepKey = () => { try { sessionStorage.setItem("sky-admin", key); } catch {} };
let loading = null;
function load(after = false) {
  if (loading) return after === true ? loading.then(() => load()) : loading;
  loading = (async () => {
    try {
      const at = key, o = await get("/admin/overview");
      const [u, n, g] = await Promise.all([get("/admin/users"), get("/admin/notes"), get("/admin/usage").catch(() => null)]);
      if (key !== at) return; // יצאו באמצע הטעינה
      data = o; people = u.people; totals = u.totals; lastPushError = u.lastPushError; notes = n.notes; audit = n.audit; stats = n.stats; usage = g;
      keepKey(); try { localStorage.setItem("sky-admin-dev", "1"); } catch {};
      $("login").hidden = true; $("msg").textContent = ""; $("app").hidden = false; $("tabs").hidden = false; $("reload").hidden = false;
      tabs.badge("notes", notes.filter(x => !x.fixed).length); tabs.badge("system", o.problems.filter(p => p.level === "red").length); tabs.badge("people", people.filter(stuck).length);
      if (!tabs.current) tabs.show(location.hash.slice(1)); else draw();
      freshness(); pushState();
    } catch (e) {
      if (e.status === 401) return signOut(data ? "החיבור פג. צריך להיכנס שוב." : "הסיסמה לא נכונה.");
      if (e.status === 429 && !data) return signOut("יותר מדי ניסיונות. אפשר לנסות שוב בעוד שעה.");
      if (e.status === 503) return signOut("עוד לא הוגדרה סיסמת מנהל ב-Cloudflare (ADMIN_KEY).");
      if (data) toast(human(e), "bad"); else { $("msg").textContent = human(e); $("login").hidden = !!key; $("reload").hidden = !key; }
    }
  })().finally(() => { loading = null; });
  return loading;
}
function signOut(msg) {
  if (key.startsWith("s.")) post("/admin/logout").catch(() => {});
  key = ""; try { sessionStorage.removeItem("sky-admin"); } catch {}
  data = totals = usage = stats = lastPushError = null; people = []; notes = []; audit = [];
  for (const id of ["p-home", "peopleTop", "users", "p-notes", "sys"]) $(id).replaceChildren();
  for (const x of document.querySelectorAll("dialog[open]")) x.close();
  $("app").hidden = true; $("tabs").hidden = true; $("reload").hidden = true; $("login").hidden = false; $("finger").hidden = !canFinger;
  $("msg").textContent = ""; $("loginMsg").textContent = msg || ""; freshness();
}

// ---------- טביעת אצבע (WebAuthn) ----------
const canFinger = !!(window.PublicKeyCredential && navigator.credentials && window.isSecureContext);
const toB = s => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0)), fromB = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const password = title => ask({ title, text: "הפעולה הזו דורשת את סיסמת המנהל עצמה.", label: "סיסמת מנהל", type: "password", input: { type: "password", label: "סיסמת מנהל", autocomplete: "current-password" }, ok: "המשך" });
async function addFinger() {
  const pass = key.startsWith("s.") ? await password("הוספת מכשיר") : key; if (!pass) return;
  try {
    const { challenge } = await post("/admin/passkey/add-start", {}, pass);
    const c = await navigator.credentials.create({ publicKey: { challenge: toB(challenge), rp: { name: "ניהול השמיים מעלינו" }, user: { id: new TextEncoder().encode("sky-admin"), name: "מנהל", displayName: "מנהל" },
      pubKeyCredParams: [{ type: "public-key", alg: -7 }, { type: "public-key", alg: -257 }], authenticatorSelection: { residentKey: "required", userVerification: "required", authenticatorAttachment: "platform" }, timeout: 120000 } });
    await post("/admin/passkey/add", { id: c.id, alg: c.response.getPublicKeyAlgorithm(), publicKey: fromB(c.response.getPublicKey()), clientDataJSON: fromB(c.response.clientDataJSON) }, pass);
    ls.set("sky-admin-pk", "1"); toast("המכשיר נוסף. בפעם הבאה אפשר להיכנס בטביעת אצבע."); await load(true);
  } catch (e) { if (e.name === "NotAllowedError") return toast("הפעולה בוטלה.", "bad"); toast(e.status === 401 ? "הסיסמה לא נכונה." : human(e), "bad"); }
}
$("finger").addEventListener("click", busy(async () => {
  $("loginMsg").textContent = "";
  try {
    const { challenge } = await post("/admin/passkey/start");
    const c = await navigator.credentials.get({ publicKey: { challenge: toB(challenge), userVerification: "required", timeout: 120000 } });
    const r = await post("/admin/passkey/login", { id: c.id, clientDataJSON: fromB(c.response.clientDataJSON), authenticatorData: fromB(c.response.authenticatorData), signature: fromB(c.response.signature) });
    key = r.token; $("msg").textContent = "טוען…"; await load();
  } catch (e) { $("loginMsg").textContent = e.name === "NotAllowedError" ? "הפעולה בוטלה. אפשר להיכנס עם הסיסמה." : e.status === 429 ? "יותר מדי ניסיונות. אפשר לנסות שוב בעוד שעה." : e.status === 401 ? "המכשיר הזה לא מוכר יותר. צריך להיכנס עם הסיסמה." : human(e); }
}));

// ---------- התראות למכשיר הזה. אותו רישום פוש של האפליקציה, ולא מבטל אותו בכיבוי ----------
const pushOk = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
const keyBytes = k => Uint8Array.from(atob(k.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((k.length + 3) % 4)), c => c.charCodeAt(0));
async function currentSub() {
  const reg = await navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).then(() => navigator.serviceWorker.ready);
  return { reg, sub: await reg.pushManager.getSubscription() };
}
const showPush = () => { const b = $("fb-push"); if (b) b.textContent = pushOn ? "להפסיק במכשיר הזה" : "להפעיל במכשיר הזה"; };
async function turnOn(sub) { await post("/admin/push/on", { sub: sub.toJSON() }); ls.set("sky-admin-push", "1"); return true; }
async function pushState() {
  if (!pushOk) return;
  try {
    const { sub } = await currentSub(); let on = false;
    if (sub && Notification.permission === "granted") {
      on = (await (await call("/admin/push/state", { method: "POST", body: JSON.stringify({ endpoint: sub.endpoint }) })).json()).on === true;
      // הרישום של המכשיר התחלף (למשל אחרי רישום מחדש באפליקציה): נרשמים שוב בשקט
      if (!on && ls.get("sky-admin-push") === "1") on = await turnOn(sub);
    }
    pushOn = on;
  } catch {}
  showPush();
}
async function flipPush() {
  try {
    const { reg, sub } = await currentSub();
    if (pushOn) { if (sub) await call("/admin/push/off", { method: "POST", body: JSON.stringify({ endpoint: sub.endpoint }) }); ls.del("sky-admin-push"); pushOn = false; toast("המכשיר הזה לא יקבל יותר התראות ניהול"); }
    else {
      if (await Notification.requestPermission() !== "granted") return toast("צריך לאשר התראות בדפדפן.", "bad");
      const { key: k } = await (await fetch(api + "/push/key", { cache: "no-store" })).json();
      pushOn = await turnOn(sub || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(k) })); toast("המכשיר הזה יקבל התראות ניהול");
    }
  } catch { toast("לא הצלחתי לשנות את ההתראות. נסו שוב.", "bad"); }
  showPush();
}

// גיבוי מוצפן בסיסמת המנהל (ממצא 6): PBKDF2 + AES-GCM בדפדפן, לפני ההורדה.
// קובץ שדלף בלי הסיסמה לא חושף מפתח פרטי או מיקומים. שחזור קובץ ישן לא
// מוצפן עדיין נתמך, עם אזהרה למחוק אותו.
// בצאנקים של 32K: spread על כל הבייטים בבת אחת קורס ב-RangeError בגיבוי גדול
const b64 = buf => { const u = new Uint8Array(buf); let s = "";
  for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768));
  return btoa(s); };
const unb64 = t => Uint8Array.from(atob(t), c => c.charCodeAt(0));
async function backupKey(salt, pass = key) {
  const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(pass), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "PBKDF2", salt, iterations: 210000, hash: "SHA-256" },
    base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}
async function encryptBackup(plain, pass) {
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await backupKey(salt, pass), new TextEncoder().encode(plain));
  return JSON.stringify({ app: "sky-above", kind: "push-backup-enc", v: 1, kdf: "PBKDF2-SHA256-210k",
    salt: b64(salt), iv: b64(iv), data: b64(ct) });
}
async function decryptBackup(text, pass) {
  const j = JSON.parse(text);
  if (!j || j.kind !== "push-backup-enc") return { plain: text, encrypted: false };
  const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(j.iv) },
    await backupKey(unb64(j.salt), pass), unb64(j.data));
  return { plain: new TextDecoder().decode(pt), encrypted: true };
}
$("backup").addEventListener("click", busy(async () => {
  const pass = key.startsWith("s.") ? await password("הורדת גיבוי") : key; if (!pass) return;
  if (!await sure({ title: "להוריד גיבוי?", text: "הקובץ מוצפן בסיסמת המנהל. בלי הסיסמה אי אפשר לשחזר ממנו, והעותק נשאר אצלך גם אחרי מחיקה מהשרת.", ok: "הורדה" })) return;
  const r = await call("/admin/backup", {}, pass).catch(() => null);
  if (!r || !r.ok) return toast(r?.status === 401 ? "הסיסמה לא נכונה." : "הגיבוי לא הצליח. נסו שוב.", "bad");
  let sealed, left = 0, big = false; try { const plain = await r.text(); const l = JSON.parse(plain).left || {}; left = (l.notes || 0) + (l.groups || 0); big = new Blob([plain]).size > 1000000; sealed = await encryptBackup(plain, pass); } catch { return toast("ההצפנה נכשלה, ולא ירד שום קובץ. נסו שוב.", "bad"); }
  const url = URL.createObjectURL(new Blob([sealed], { type: "application/json" }));
  const a = document.createElement("a"); a.href = url; a.download = `sky-above-backup-${new Date().toISOString().slice(0, 10)}.json`; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  if (big) return toast("הקובץ ירד, אבל הוא גדול ממה שהשחזור מקבל. צריך להגדיל את המגבלה בשרת.", "bad");
  await post("/admin/backup/done", {}, pass).catch(() => {});
  toast(`הקובץ המוצפן ירד. כדאי לשמור אותו במקום בטוח.${left ? ` ${num(left)} תגובות וקבוצות ישנות לא נכנסו, כי הקובץ מלא.` : ""}`); await load(true);
}));
$("restore").addEventListener("change", async e => {
  const f = e.target.files && e.target.files[0]; e.target.value = "";
  if (!f) return;
  const pass = key.startsWith("s.") ? await password("שחזור מגיבוי") : key; if (!pass) return;
  if (!await sure({ title: "לשחזר מהקובץ?", text: "אם המפתחות בקובץ שונים מהנוכחיים, מי שנרשם מאז הגיבוי יצטרך להפעיל התראות מחדש.", ok: "שחזור", danger: true })) return;
  let body, wasEncrypted = true;
  try { const opened = await decryptBackup(await f.text(), pass); body = opened.plain; wasEncrypted = opened.encrypted; }
  catch { return toast("לא הצלחתי לפענח את הקובץ בסיסמה הזו. לא שונה כלום.", "bad"); }
  if (!wasEncrypted && !await sure({ title: "הקובץ לא מוצפן", text: "זה גיבוי ישן. אחרי השחזור כדאי למחוק אותו ולהוריד גיבוי מוצפן.", ok: "לשחזר בכל זאת", danger: true })) return;
  const r = await call("/admin/restore", { method: "POST", body }, pass).catch(() => null);
  // כשל רשת אינו "קובץ פגום": ייתכן שהשחזור כבר בוצע ורק התשובה אבדה
  const say = (t, tone) => { $("backup-state").textContent = t; toast(t, tone); };
  if (!r) return say("החיבור נכשל באמצע השחזור, ולא ידוע אם בוצע. בדוק את המנויים לפני ניסיון חוזר.", "bad");
  const j = await r.json().catch(() => null);
  if (j && j.ok) { await load(true); say(`שוחזר. נוספו ${j.added} מנויים שחסרו${j.rejected ? `, ${j.rejected} נדחו` : ""}${j.notes ? `, ${count(j.notes, "תגובה אחת", "תגובות")}` : ""}${j.groups ? `, ${count(j.groups, "קבוצת חברים אחת", "קבוצות חברים")}` : ""}. ${j.preRestoreSaved === false ? "המפתחות זהים לנוכחיים, אז המצב השמור מלפני השחזור לא השתנה." : "המצב שלפני השחזור נשמר בשרת ל-7 ימים."}`); }
  else if (j && j.error === "bad backup") say("הקובץ לא נראה כמו גיבוי תקין של האפליקציה. לא שונה כלום.", "bad");
  else if (r.status === 401) say("הסיסמה לא נכונה. השחזור לא בוצע.", "bad");
  else if (r.status === 429 || r.status === 503) say("השרת חסם את הבקשה לפני הביצוע. השחזור לא בוצע.", "bad");
  else say("השרת החזיר שגיאה, ולא ידוע אם השחזור בוצע. בדוק את המנויים לפני ניסיון חוזר.", "bad");
});

$("restore-pre").addEventListener("click", busy(async () => {
  const pass = key.startsWith("s.") ? await password("חזרה למצב שלפני השחזור") : key; if (!pass) return;
  if (!await sure({ title: "לחזור למצב שלפני השחזור האחרון?", text: "המפתחות והמנויים יחזרו למצב שנשמר לפני השחזור. מנויים שנוספו אחר כך לא נמחקים.", ok: "חזרה", danger: true })) return;
  const r = await call("/admin/restore-pre", { method: "POST", body: "{}" }, pass).catch(() => null);
  const j = r && await r.json().catch(() => null);
  if (j && j.ok) { await load(true); toast("חזרנו למצב שלפני השחזור."); }
  else toast(r && r.status === 401 ? "הסיסמה לא נכונה." : "אין מצב שמור לחזור אליו, או שהחזרה נכשלה.", "bad");
}));

// ---------- כניסה, יציאה ונעילת חוסר פעילות ----------
$("loginForm").addEventListener("submit", e => { e.preventDefault(); const v = $("key").value.trim(); $("key").value = ""; if (!v) return; key = v; $("loginMsg").textContent = ""; $("msg").textContent = "טוען…"; load(); });
$("reload").addEventListener("click", busy(() => load()));
$("out").addEventListener("click", () => signOut("יצאת ממסך הניהול."));
$("u-search").addEventListener("input", e => { uQuery = e.target.value; if (data) drawPeople(); });
const IDLE_MS = 30 * 60000; let lastActive = Date.now();
for (const ev of ["pointerdown", "keydown", "wheel"]) addEventListener(ev, () => { lastActive = Date.now(); }, { passive: true }); // wheel: קריאה בגלילה היא פעילות
addEventListener("touchmove", () => { lastActive = Date.now(); }, { passive: true });
const typing = () => !!document.querySelector("dialog[open]") || /^(INPUT|SELECT)$/.test(document.activeElement?.tagName || "");
setInterval(() => {
  freshness();
  if (key && Date.now() - lastActive > IDLE_MS) return signOut("נותקת אחרי 30 דקות בלי פעילות.");
  // רענון שקט פעם בדקה, רק כשמישהו באמת מסתכל ולא באמצע הקלדה
  if (key && data && !document.hidden && Date.now() - data.at > 60000 && Date.now() - lastActive < 600000 && !typing()) load();
}, 20000);
// חוזרים לדף (למשל מהתראה): רואים את החדש בלי ללחוץ רענון
document.addEventListener("visibilitychange", () => { if (document.visibilityState !== "visible" || !key) return; if (Date.now() - lastActive > IDLE_MS) return signOut("נותקת אחרי 30 דקות בלי פעילות."); if (!typing()) load(); });
if (key) { $("msg").textContent = "טוען…"; load(); } else signOut("");
