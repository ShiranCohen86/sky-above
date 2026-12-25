// קבוצה E (ממצא 6, חלקי 47) על 2.30.6 -> 2.30.7: באנרים מתחת למונה,
// לפני עמודת הכפתורים, clamp 2 שורות, פוקוס חוזר בסגירה. רב-מיקומים
// (שם מקום בבאנר), קול ו-SOS נשמרים.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const read = f => readFile(new URL("../" + f, import.meta.url), "utf8");
const [app, css, cl, more, ui8js] = await Promise.all(["app.js", "style.css", "changelog.js", "more.js", "ui8.js"].map(read));
const rule = sel => css.match(new RegExp(sel.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\{([^}]*)\\}"))?.[1] || "";

test("banner lane: pinned to the top edge, clear of the fab column, clicks pass through gaps", () => {
  const alerts = rule(".alerts");
  assert.match(alerts, /top:calc\(8px \+ var\(--st\)\)/, "מתחת למונה, עדיין למעלה");
  assert.match(alerts, /inset-inline:10px 70px/, "לא על עמודת layers/legend/locate/noise/kids");
  assert.match(alerts, /pointer-events:none/, "רווחים בין באנרים לא חוסמים מפה");
  assert.match(rule(".alert"), /pointer-events:auto/, "הבאנר עצמו לחיץ");
  assert.match(rule(".alert-txt"), /-webkit-line-clamp:4/, "עד 4 שורות: מקום, זמן וכיוון לא נחתכים (קבוצה B)");
  assert.match(rule(".alert-txt"), /max-height:5\.4em/);
  // SOS: תווית החירום היא שורה בפני עצמה וגולשת בנתיב הצר — clamp 4 כדי שמקום+מטוס ייראו
  assert.match(css, /\.alert\.sos \.alert-txt\{-webkit-line-clamp:4;max-height:5\.4em\}/);
  // שם מקום ארוך נחתך חזותית ולא בולע את פרטי המטוס (הטקסט המלא נשאר לקורא מסך)
  assert.match(css, /\.alert-txt bdi\{overflow-wrap:anywhere\}/);
  // פס עדכון מתקפל לשתי שורות במקום לחתוך את הטקסט
  assert.match(css, /\.updatebar\{[^}]*flex-wrap:wrap/);
  assert.match(css, /\.updatebar span\{flex:1 1 100%\}/);
  const note = rule(".note");
  assert.match(note, /top:calc\(8px \+ var\(--st\) \+ var\(--alerth,0px\)\)/, "טוסט מתחת לערימת הבאנרים");
  assert.match(note, /inset-inline:10px 70px/, "טוסט באותו נתיב, לא על הכפתורים");
  assert.match(css, /\.updatebar\{position:fixed;top:calc\(8px \+ var\(--st\) \+ var\(--alerth,0px\) \+ var\(--noteh,0px\)\);bottom:auto;inset-inline-start:10px;max-width:calc\(100vw - 122px\)/,
    "פס עדכון מתחת לבאנרים+טוסט ולא נכנס לעמודת הכפתורים");
  assert.match(css, /\.areanote\{[^}]*top:calc\(168px \+ var\(--st\)\)/,
    "הערת אזור קבועה מתחת ל-HUD ולא זזה כשהתראה מופיעה");
  assert.doesNotMatch(css, /\.areanote\{[^}]*--(?:alerth|noteh|updh)/, "הערת אזור לא תלויה בגובה הערימה");
  // בלי הזזת אלמנטים: HUD/תפריט/מקרא קבועים, אין topoff
  assert.match(css, /\.hud\{[^}]*top:calc\(12px \+ var\(--st\)\)\}/);
  assert.match(css, /\.menu\{top:calc\(120px \+ var\(--st\)\);/);
  assert.match(css, /\.legend\{top:calc\(172px \+ var\(--st\)\);/);
  assert.doesNotMatch(css, /topoff/);
  // חומרה בצבע נשמרת: רגיל/מעליך/SOS
  assert.match(css, /\.alert\{--k:var\(--warn-tx\)/);
  assert.match(css, /\.alert\.over\{--k:var\(--err-tx\)\}/);
  assert.match(css, /\.alert\.sos\{--k:var\(--sos-deep\);background:var\(--sos\);color:var\(--on-strong\)\}/);
});

// DOM מזויף מינימלי להרצת עוזרי הסגירה וה-handler האמיתי מהקוד
function bannerSandbox() {
  const rec = { focused: [], stopped: 0, picked: [] };
  const el = (name, kids = []) => ({
    name, kids, hidden: false, removed: false,
    contains(x) { return x === this || this.kids.some(k => k.contains(x)); },
    remove() { this.removed = true; },
    focus() { rec.focused.push(name); },
    querySelector(sel) { return kids.find(k => k.sel === sel) || null; },
  });
  const count = el("count"), note = el("note"), updateBar = el("update-bar");
  const mkBanner = id => {
    const main = el(id + "-main"); main.sel = ".alert-main";
    const x = el(id + "-x");
    const b = el(id, [main, x]); b.dataset = { hex: id };
    return { b, main, x };
  };
  const alertsBox = el("alerts");
  alertsBox.children = [];
  Object.defineProperty(alertsBox, "firstChild", { get: () => alertsBox.children.find(c => !c.removed) || null });
  const main = el("main"), navSettings = el("nav-settings");
  const byId = { count, note, "update-bar": updateBar, alerts: alertsBox, main, "nav-settings": navSettings };
  const handlers = {};
  const sandbox = {
    document: { activeElement: null },
    $: id => Object.assign(byId[id], { addEventListener: (ev, fn) => { handlers[id + ":" + ev] = fn; } }),
    stopAlertSound: () => { rec.stopped++; }, topTap: () => true,
    pick: (hex, ctx) => rec.picked.push([hex, ctx]),
    alertCtxByHex: new Map([["a1", { loc: "home" }]]),
    location: { hash: "#home" },
  };
  const seg = (from, to) => app.slice(app.indexOf(from), app.indexOf(to, app.indexOf(from)));
  const code = seg("// פוקוס חוזר בסגירה", '$("alerts").addEventListener') +
    seg('$("alerts").addEventListener', "\nlet noteKind") +
    "\n({ dropTop, dismissAlert, hideNote });";
  const api = vm.runInNewContext(code, sandbox);
  return { rec, sandbox, handlers, count, note, updateBar, alertsBox, main, mkBanner, ...api };
}

test("dismissing the focused banner moves focus to the next banner, then to the counter", () => {
  const { rec, sandbox, alertsBox, mkBanner, dismissAlert } = bannerSandbox();
  const a = mkBanner("a1"), b = mkBanner("a2");
  alertsBox.children = [a.b, b.b];
  sandbox.document.activeElement = a.x; // פוקוס על כפתור הסגירה של הבאנר העליון
  dismissAlert(a.b);
  assert.equal(a.b.removed, true);
  assert.deepEqual(rec.focused, ["a2-main"], "פוקוס לבאנר הבא, לא ל-body");
  sandbox.document.activeElement = b.main;
  dismissAlert(b.b);
  assert.deepEqual(rec.focused, ["a2-main", "count"], "אין עוד באנר: פוקוס למונה");
});

test("dismissing an unfocused banner (Escape from elsewhere) never steals focus", () => {
  const { rec, sandbox, alertsBox, mkBanner, dismissAlert, count } = bannerSandbox();
  const a = mkBanner("a1");
  alertsBox.children = [a.b];
  sandbox.document.activeElement = count; // המשתמש במקום אחר
  dismissAlert(a.b);
  assert.equal(a.b.removed, true);
  assert.deepEqual(rec.focused, [], "הפוקוס נשאר איפה שהיה");
});

test("alert-x click stops the sound, dismisses and refocuses; alert-main still picks the plane", () => {
  const { rec, sandbox, handlers, alertsBox, mkBanner } = bannerSandbox();
  const a = mkBanner("a1");
  alertsBox.children = [a.b];
  sandbox.document.activeElement = a.x;
  const ev = target => ({ target: { closest: sel => sel === ".alert" ? a.b : sel === ".alert-x" ? a.x : null } });
  handlers["alerts:click"](ev());
  assert.equal(rec.stopped, 1, "צליל עוצר מיד באישור");
  assert.equal(a.b.removed, true);
  assert.deepEqual(rec.focused, ["count"]);
  assert.deepEqual(rec.picked, [], "סגירה לא פותחת מטוס");
  // לחיצה על גוף הבאנר: פותחת את המטוס עם ההקשר (שם מקום/סיבה)
  const c = mkBanner("a1");
  alertsBox.children = [c.b];
  handlers["alerts:click"]({ target: { closest: sel => sel === ".alert" ? c.b : null } });
  assert.deepEqual(rec.picked, [["a1", { loc: "home" }]]);
  assert.equal(c.b.removed, true);
  assert.equal(rec.stopped, 1, "alert-main: handler does not stop; pick() stops only current (stopAlertSound(true), regex-checked in alerts-top)");
});

test("dismissing an SOS banner over settings returns focus to the settings tab, not the hidden counter", () => {
  const { rec, sandbox, alertsBox, main, mkBanner, dismissAlert } = bannerSandbox();
  const a = mkBanner("a1");
  alertsBox.children = [a.b];
  main.hidden = true; // מסך הגדרות פתוח, המונה בתוך main מוסתר
  sandbox.document.activeElement = a.x;
  dismissAlert(a.b);
  assert.deepEqual(rec.focused, ["nav-settings"]);
});

test("note and update bar return focus to the counter only when they held it", () => {
  const { rec, sandbox, note, updateBar, count, hideNote, dropTop } = bannerSandbox();
  const retry = { name: "retry-btn", contains: x => x === retry };
  note.kids = [retry];
  sandbox.document.activeElement = retry;
  hideNote();
  assert.equal(note.hidden, true);
  assert.deepEqual(rec.focused, ["count"]);
  // טוסט נסגר כשהפוקוס במקום אחר: לא גונבים
  note.hidden = false; sandbox.document.activeElement = count;
  hideNote();
  assert.equal(note.hidden, true);
  assert.deepEqual(rec.focused, ["count"], "בלי גניבת פוקוס");
  // פס עדכון: כפתור הסגירה החזיק פוקוס
  const dismiss = { name: "update-dismiss", contains: x => x === dismiss };
  updateBar.kids = [dismiss];
  sandbox.document.activeElement = dismiss;
  dropTop(updateBar, () => { updateBar.hidden = true; });
  assert.equal(updateBar.hidden, true);
  assert.deepEqual(rec.focused, ["count", "count"]);
});

test("showAlert keeps the (long) place name and SOS label in the clamped banner; trim refocuses", () => {
  const dismissed = [];
  const mk = () => {
    const el = { className: "", dataset: {}, innerHTML: "", attrs: {}, badge: "", contains: () => false,
      remove() {}, setAttribute(k, v) { this.attrs[k] = v; }, insertAdjacentHTML(pos, html) { this.badge = html; } };
    const old1 = { id: "old1" }, old2 = { id: "old2" };
    const box = { children: [old1, old2], prepend() { this.children.unshift(el); },
      get lastChild() { return this.children.at(-1); },
      get firstElementChild() { return this.children[0] || null; },
      querySelectorAll: () => [] };
    const sandbox = {
      document: { hidden: false, createElement: () => el },
      $: () => box, esc: s => s, t: k => k,
      alertShape: () => "jet", shapeFor: () => "<path/>", planeShape: () => "<path/>", dir: () => "north", alertWording: () => "Boeing 787-9 passes over you now", lookLine: () => "Look north",
      ctxOf: () => ({}), alertCtxByHex: new Map(),
      saveRecent: () => {}, beep: () => {}, speak: () => {},
      dismissAlert: b => { dismissed.push(b.id); box.children.pop(); }, armTop: () => 0,
      DEMO: true, S: {}, setTimeout: () => 0, tx: (k, v) => k + " " + v.n,
    };
    sandbox.window = sandbox;
    const start = app.indexOf("let alertOver");
    const syncSeg = ui8js.slice(ui8js.indexOf("window.syncAlertMore"), ui8js.indexOf("const reveal"));
    const fn = vm.runInNewContext(app.slice(start, app.indexOf("\n}\n", start) + 3) + syncSeg + "\nshowAlert;", sandbox);
    return { el, fn, box };
  };
  const { el, fn } = mk();
  const longPlace = "הבית של סבתא בשכונת רמת החייל בתל אביב";
  fn({ hex: "a1", km: 1, sos: "7700" }, { id: "sos", icon: "!" }, "now", false, "over",
    { km: 1 }, { id: "p1", name: longPlace });
  assert.equal(el.className, "alert sos");
  assert.match(el.innerHTML, /alert-sos/, "תווית SOS נשמרת");
  assert.ok(el.innerHTML.includes(longPlace), "שם מקום ארוך בבאנר (רב-מיקומים)");
  assert.match(el.innerHTML, /class="alert-txt"/, "טקסט בתוך clamp של 2 שורות");
  assert.deepEqual(dismissed, ["old2"], "באנר שלישי דוחק את הישן דרך dismissAlert (פוקוס לא נופל)");
  assert.match(el.badge, /alert-more" role="status" aria-label="[^"]*">\+1</, "הנדחק נספר ב-+1 עם role=status, לא נעלם בשקט");
});

test("2.31.2 changelog entry moved to head of lazy OLD_NEWS (2.31.3)", () => {
  assert.match(more, /OLD_NEWS = \[(?:\{[^}]*\},)*?\{"version": "2\.41\.0"[^}]*\},\{"version": "2\.40\.0"[^}]*\},\{"version": "2\.39\.7"[^}]*\},\{"version": "2\.39\.3"[^}]*\},\{"version": "2\.39\.2"[^}]*קול עברית[^}]*Hebrew\/Arabic[^}]*\},\{"version": "2\.39\.1"[^}]*קול עברי[^}]*Hebrew voice[^}]*\},\{"version": "2\.39\.0"[^}]*כיול מצפן[^}]*Compass calibration[^}]*\},\{"version": "2\.38\.0"[^}]*לוח שמיים[^}]*Sky board[^}]*\},\{"version": "2\.37\.1"[^}]*עברית[^}]*Hebrew[^}]*\},\{"version": "2\.37\.0"[^}]*חלון[^}]*Window[^}]*\},\{"version": "2\.36\.0"[^}]*צרפתית[^}]*French[^}]*\},\{"version": "2\.35\.0"[^}]*מעליי[^}]*Overhead[^}]*\},\{"version": "2\.34\.1"[^}]*קול מגדל[^}]*tower radio[^}]*\},\{"version": "2\.34\.0"[^}]*שעות שקט[^}]*quiet hours[^}]*\},\{"version": "2\.33\.0"[^}]*\},\{"version": "2\.32\.0"[^}]*\},\{"version": "2\.31\.3"[^}]*מסך סגור[^}]*Closed-screen/);
});
