// 2.28.0: מצפן מלא "הסתכל כאן" — כיוון טלפון מול אזימוט מטוס, חץ, גובה
// מילולי/זווית, הרשאה רק בלחיצה, fallback כן בלי חיישן/iOS, toggle, Escape/פוקוס.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const read = f => readFile(new URL("../" + f, import.meta.url), "utf8");

// Minimal DOM stub: pointer.js builds one dialog and queries fixed classes.
function harness({ doe, storeData = {} } = {}) {
  const listeners = { window: {}, document: {} };
  const timers = [];
  let now = 100000;
  const storage = new Map(Object.entries(storeData));
  const localStorage = {
    getItem: k => storage.has(k) ? storage.get(k) : null,
    setItem: (k, v) => storage.set(k, String(v)),
    removeItem: k => storage.delete(k),
  };
  class El {
    constructor() {
      this.style = {}; this.attrs = {}; this.kids = {}; this.handlers = {};
      this.hidden = false; this.textContent = ""; this.firstChild = { attrs:{}, style:{}, setAttribute(k,v){this.attrs[k]=v;} };
    }
    setAttribute(k, v) { this.attrs[k] = v; }
    getAttribute(k) { return this.attrs[k]; }
    removeAttribute(k) { delete this.attrs[k]; }
    querySelector(s) { return this.kids[s] ||= new El(); }
    querySelectorAll(s) { if (s && s.includes("text")) return Array.from({length:8},()=>({setAttribute(){},removeAttribute(){}})); return [".sp-retry", ".sp-cal-btn", ".sp-cal-start", ".sp-cal-cancel", ".sp-cal-reset", ".sp-x"].map(c => this.querySelector(c)).filter(b => !b.hidden); }
    addEventListener(t, fn) { (this.handlers[t] ||= []).push(fn); }
    click() { (this.handlers.click || []).forEach(f => f()); }
    focus() { doc.activeElement = this; }
    contains() { return true; } // stub: רק כפתורי הדיאלוג מקבלים פוקוס בטסטים
    remove() { this.removed = true; }
  }
  const doc = {
    activeElement: null, body: new El(),
    createElement: () => new El(),
    addEventListener: (t, fn) => (listeners.document[t] ||= []).push(fn),
    removeEventListener: (t, fn) => { listeners.document[t] = (listeners.document[t] || []).filter(f => f !== fn); },
  };
  doc.body.appendChild = el => { doc.body.el = el; };
  const win = {
    addEventListener: (t, fn) => (listeners.window[t] ||= []).push(fn),
    removeEventListener: (t, fn) => { listeners.window[t] = (listeners.window[t] || []).filter(f => f !== fn); },
  };
  const ctx = vm.createContext({
    window: win, document: doc, screen: { orientation: { angle: 0 } },
    DeviceOrientationEvent: doe, console, localStorage, Date: { now: () => now },
    setInterval: (fn, ms) => { timers.push({ fn, ms, interval: true }); return timers.length; },
    clearInterval: () => {}, clearTimeout: id => { if (timers[id - 1]) timers[id - 1].fn = () => {}; }, setTimeout: fn => { timers.push({ fn }); return timers.length; },
  });
  return { ctx, win, doc, listeners, timers, storage, advance: ms => { now += ms; },
    fire: (t, e) => (listeners.window[t] || []).slice().forEach(f => f(e)),
    key: e => (listeners.document.keydown || []).slice().forEach(f => f({ preventDefault() {}, stopImmediatePropagation() {}, ...e })),
    tick: () => timers.filter(t => t.interval).forEach(t => t.fn()),
    flushTimeouts: () => timers.filter(t => !t.interval).forEach(t => t.fn()) };
}
const target = (over = {}) => () => ({ bearing: 135, elev: 28, km: 12.3, name: "EL AL · ELY315 · Boeing 787-9", ...over });

test("live compass: phone heading vs plane azimuth, arrow, verbal height", async () => {
  const src = await read("pointer.js");
  const h = harness({ doe: function () {} });
  vm.runInContext(src, h.ctx);
  let closed = 0;
  await h.win.openSkyPointer({ target: target(), lang: "en", close: "Close", noSensor: "x",
    permission: Promise.resolve("granted"), onClose: () => closed++ });
  const el = h.doc.body.el;
  assert.equal(el.querySelector(".sp-name").textContent, "EL AL · ELY315 · Boeing 787-9", "English name shown before any sensor event");
  assert.match(el.querySelector(".sp-turn").textContent, /Look southeast \(135°\)/, "static guidance while waiting");
  h.fire("deviceorientationabsolute", { absolute: true, alpha: 270, beta: 120 }); // heading 90 (east), tilt 30
  assert.match(el.querySelector(".sp-turn").textContent, /Turn right 45°/);
  assert.match(el.querySelector(".sp-sub").textContent, /Phone faces east \(90°\) · Plane is southeast \(135°\)/);
  assert.match(el.querySelector(".sp-up").textContent, /halfway up the sky · about 28° above the horizon\nPhone is at just the right height · 12\.3 km away/);
  assert.equal(el.querySelector(".sp-arrow").attrs.transform, "rotate(45.0)");
  assert.equal(el.querySelector(".sp-rose").attrs.transform, "rotate(-90.0)");
  // aligned: green arrow + ahead text
  for (let i = 0; i < 8; i++) h.fire("deviceorientationabsolute", { absolute: true, alpha: 225, beta: 118 });
  assert.match(el.querySelector(".sp-turn").textContent, /this way/);
  // Escape closes once, onClose (focus restore in app) fires once
  h.key({ key: "Escape" });
  assert.equal(closed, 1); assert.ok(el.removed);
  h.key({ key: "Escape" }); assert.equal(closed, 1, "second Escape does nothing");
});

test("honest fallback: no sensor, denied iOS permission, relative alpha never faked", async () => {
  const src = await read("pointer.js");
  // no DeviceOrientationEvent at all (desktop): static north-up guidance
  let h = harness({ doe: undefined });
  vm.runInContext(src, h.ctx);
  await h.win.openSkyPointer({ target: target(), lang: "he", close: "סגירה", noSensor: "x" });
  let el = h.doc.body.el;
  assert.match(el.querySelector(".sp-turn").textContent, /הסתכל לכיוון דרום-מזרח .\(135°\)./);
  assert.match(el.querySelector(".sp-note").textContent, /אין במכשיר או בדפדפן הזה מצפן זמין/);
  assert.match(el.querySelector(".sp-up").textContent, /באמצע השמיים/);
  assert.equal(el.querySelector(".sp-arrow").attrs.transform, "rotate(135)");
  // denied: retry button appears; tapping it re-asks (click only) and can go live
  let asks = 0;
  const doe = function () {};
  doe.requestPermission = async () => (++asks === 1 ? "denied" : "granted");
  h = harness({ doe });
  vm.runInContext(src, h.ctx);
  await h.win.openSkyPointer({ target: target(), lang: "en", close: "Close", noSensor: "x",
    permission: doe.requestPermission() });
  el = h.doc.body.el;
  assert.match(el.querySelector(".sp-note").textContent, /wasn't allowed/);
  assert.equal(el.querySelector(".sp-retry").hidden, false);
  el.querySelector(".sp-retry").click();
  await new Promise(r => setImmediate(r));
  h.fire("deviceorientation", { webkitCompassHeading: 135, webkitCompassAccuracy: 5, beta: 118 });
  assert.match(el.querySelector(".sp-turn").textContent, /this way/, "iOS heading after retry grant");
  // relative (non-absolute) alpha has no north: stays static after timeout
  h = harness({ doe: function () {} });
  vm.runInContext(src, h.ctx);
  await h.win.openSkyPointer({ target: target({ elev: null }), lang: "en", close: "Close", noSensor: "x" });
  el = h.doc.body.el;
  h.fire("deviceorientation", { absolute: false, alpha: 10, beta: 90 });
  h.flushTimeouts();
  assert.match(el.querySelector(".sp-note").textContent, /No compass is available/);
  assert.match(el.querySelector(".sp-up").textContent, /altitude is unknown/, "unknown elevation said honestly, no fake angle");
});

test("gone plane, focus trap, toggle close with notify", async () => {
  const src = await read("pointer.js");
  const h = harness({ doe: undefined });
  vm.runInContext(src, h.ctx);
  let tg = { bearing: 10, elev: 70, km: 1.2, name: "LY315" }, closed = 0;
  await h.win.openSkyPointer({ target: () => tg, lang: "en", close: "Close", noSensor: "x", onClose: () => closed++ });
  const el = h.doc.body.el;
  assert.match(el.querySelector(".sp-up").textContent, /almost right overhead/);
  tg = null; h.tick();
  assert.match(el.querySelector(".sp-turn").textContent, /left the area/, "no stuck screen when the plane leaves");
  // Tab stays inside the dialog
  el.querySelector(".sp-x").focus();
  h.key({ key: "Tab" });
  assert.equal(h.doc.activeElement, el.querySelector(".sp-x"), "only close visible: Tab wraps to it");
  // toggle path: app calls closeSkyPointer(true)
  h.win.closeSkyPointer(true);
  assert.equal(closed, 1); assert.ok(el.removed);
});

test("app wiring: permission in the tap, toggle, fallback for all, English name", async () => {
  const [app, ptr, cl, more] = await Promise.all([read("app.js"), read("pointer.js"), read("changelog.js"), read("more.js")]);
  assert.match(app, /btn\("\.skyptr-btn", t\("ptrShort"\), t\("ptrBtn"\), ptrOpen, !p\);/, "button shown even without sensor (honest fallback)");
  assert.doesNotMatch(app, /skyptr-btn[^\n]*pointer: coarse/, "no longer hidden on desktop");
  const open = app.slice(app.indexOf("function openPointer"), app.indexOf("function togglePlaneWatch"));
  assert.match(open, /if \(ptrOpen\) \{ ptrOpen = false; window\.closeSkyPointer\?\.\(true\); drawSheet\(\); return; \}/, "second tap closes (toggle rule)");
  assert.ok(open.indexOf("requestPermission?.()") < open.indexOf('loadJs("pointer.js")'), "iOS permission requested synchronously in the tap, before lazy load");
  assert.match(open, /elev: p\.altM != null[^}]*: null/, "unknown altitude is null, not 0");
  assert.match(open, /AIRLINES_EN\[p\.pre\][^\n]*typeName\(p\)/, "name/model stay English");
  assert.match(app, /ptrOpen = false; window\.closeSkyPointer\?\.\(\);/, "picking another plane closes the compass");
  assert.doesNotMatch(ptr, /<circle/, "no ring drawn around the plane");
  assert.match(ptr, /aria-modal/); assert.match(ptr, /sp-live" aria-live="polite"/, "SR hears direction buckets, not every degree");
  assert.match(cl, /APP_VERSION = "\d+\.\d+\.\d+"/);
  assert.match(more, /"version": "2\.28\.0"[^}]*מצפן מלא[^}]*Full/); // עבר ל-OLD_NEWS העצל (תקציב shell)
});

test("review fixes: overhead replaces turn line, heading 360→0, gone plane hides retry", async () => {
  const src = await read("pointer.js");
  // elev>=65 live: no contradictory "turn right" — look up instead
  let h = harness({ doe: function () {} });
  vm.runInContext(src, h.ctx);
  await h.win.openSkyPointer({ target: target({ elev: 70 }), lang: "en", close: "Close", noSensor: "x",
    permission: Promise.resolve("granted") });
  let el = h.doc.body.el;
  h.fire("deviceorientationabsolute", { absolute: true, alpha: 270, beta: 160 }); // heading 90, diff 45
  assert.equal(el.querySelector(".sp-turn").textContent, "Look up");
  assert.doesNotMatch(el.querySelector(".sp-turn").textContent, /Turn/);
  // boundary elev=65, Hebrew static fallback
  h = harness({ doe: undefined });
  vm.runInContext(src, h.ctx);
  await h.win.openSkyPointer({ target: target({ elev: 65 }), lang: "he", close: "סגירה", noSensor: "x" });
  el = h.doc.body.el;
  assert.equal(el.querySelector(".sp-turn").textContent, "הסתכל למעלה");
  // just below boundary keeps direction guidance
  h = harness({ doe: undefined });
  vm.runInContext(src, h.ctx);
  await h.win.openSkyPointer({ target: target({ elev: 64 }), lang: "he", close: "סגירה", noSensor: "x" });
  assert.match(h.doc.body.el.querySelector(".sp-turn").textContent, /הסתכל לכיוון/);
  // heading 359.6 rounds to 0, never 360 (bearing likewise)
  h = harness({ doe: function () {} });
  vm.runInContext(src, h.ctx);
  await h.win.openSkyPointer({ target: target({ bearing: 359.6, elev: 28 }), lang: "en", close: "Close", noSensor: "x",
    permission: Promise.resolve("granted") });
  el = h.doc.body.el;
  h.fire("deviceorientationabsolute", { absolute: true, alpha: 0.4, beta: 118 }); // heading 359.6
  assert.match(el.querySelector(".sp-sub").textContent, /Phone faces north \(0°\) · Plane is north \(0°\)/);
  assert.doesNotMatch(el.querySelector(".sp-sub").textContent, /360°/);
  // gone plane hides the enable-compass retry; returning plane restores it in denied mode
  const doe = function () {};
  doe.requestPermission = async () => "denied";
  h = harness({ doe });
  vm.runInContext(src, h.ctx);
  let tg = { bearing: 10, elev: 20, km: 1.2, name: "LY315" };
  await h.win.openSkyPointer({ target: () => tg, lang: "he", close: "סגירה", noSensor: "x",
    permission: doe.requestPermission() });
  el = h.doc.body.el;
  assert.equal(el.querySelector(".sp-retry").hidden, false, "retry visible while denied and plane present");
  tg = null; h.tick();
  assert.match(el.querySelector(".sp-turn").textContent, /כבר לא באזור/);
  assert.equal(el.querySelector(".sp-retry").hidden, true, "gone plane hides enable-compass button");
  tg = { bearing: 10, elev: 20, km: 1.2, name: "LY315" }; h.tick();
  assert.equal(el.querySelector(".sp-retry").hidden, false, "retry returns if plane returns while still denied");
});

// ---------- כיול מצפן: מפנים למטוס נבחר, עוקבים, לומדים סטייה ----------
const ori = heading => ({ absolute: true, alpha: (360 - heading) % 360, beta: 118 });
async function openLive(h, tg, lang = "en") {
  vm.runInContext(await read("pointer.js"), h.ctx);
  await h.win.openSkyPointer({ target: typeof tg === "function" ? tg : () => tg, lang, close: "Close", noSensor: "x", permission: Promise.resolve("granted") });
  return h.doc.body.el;
}
// דגימות יציבות: כיוון גולמי קבוע מול אזימוט קבוע, 5 שניות מדומות
function collectSteady(h, heading, steps = 20) {
  for (let i = 0; i < steps; i++) { h.advance(250); h.fire("deviceorientationabsolute", ori(heading)); }
  h.advance(300); h.tick();
}

test("calibration learns deviation, applies it, saves on device only, reset restores raw", async () => {
  const h = harness({ doe: function () {}, storeData: { "sky-ideas": JSON.stringify({ places: [{ n: "home" }], camOff: { h: 0, p: 7 } }) } });
  const tg = { bearing: 100, elev: 28, km: 12, name: "LY315" };
  const el = await openLive(h, tg);
  for (let i = 0; i < 6; i++) h.fire("deviceorientationabsolute", ori(82)); // מצפן קורא 18° פחות מהאמת
  assert.match(el.querySelector(".sp-turn").textContent, /Turn right 18°/);
  assert.equal(el.querySelector(".sp-cal-btn").hidden, false, "calibrate offered only with a live compass");
  el.querySelector(".sp-cal-btn").click();
  assert.match(el.querySelector(".sp-cal").textContent, /Point the top of the phone at the selected plane/);
  assert.match(el.querySelector(".sp-cal").textContent, /saved on this device only/);
  assert.equal(el.querySelector(".sp-cal-start").hidden, false);
  el.querySelector(".sp-cal-start").click();
  assert.equal(el.querySelector(".sp-calbar").hidden, false, "progress while following");
  collectSteady(h, 82);
  assert.match(el.querySelector(".sp-cal").textContent, /Compass calibrated: a \+18° correction is saved on this device only/);
  assert.match(el.querySelector(".sp-turn").textContent, /this way/, "arrow corrected at once");
  const saved = JSON.parse(h.storage.get("sky-ideas"));
  assert.deepEqual(saved.camOff, { h: 18, p: 7 }, "same camOff as camera mode; pitch offset preserved");
  assert.deepEqual(saved.places, [{ n: "home" }], "other on-device data untouched");
  // פתיחה מחדש: הכיול השמור חל מיד, בלי לכייל שוב
  const h2 = harness({ doe: function () {}, storeData: { "sky-ideas": h.storage.get("sky-ideas") } });
  const el2 = await openLive(h2, tg, "he");
  h2.fire("deviceorientationabsolute", ori(82));
  assert.match(el2.querySelector(".sp-turn").textContent, /בכיוון הזה/);
  assert.match(el2.querySelector(".sp-cal").textContent, /כיול שמור במכשיר: תיקון .\+18°/);
  assert.equal(el2.querySelector(".sp-cal-reset").hidden, false);
  el2.querySelector(".sp-cal-reset").click();
  assert.match(el2.querySelector(".sp-cal").textContent, /הכיול אופס/);
  assert.deepEqual(JSON.parse(h2.storage.get("sky-ideas")).camOff, { h: 0, p: 7 }, "reset zeroes heading, keeps camera pitch");
  assert.match(el2.querySelector(".sp-turn").textContent, /ימינה 18°/, "raw reading back after reset");
});

test("calibration follows a moving plane: bearing and heading move together", async () => {
  const h = harness({ doe: function () {} });
  const tg = { bearing: 100, elev: 30, km: 20, name: "LY315" };
  const el = await openLive(h, tg);
  for (let i = 0; i < 6; i++) h.fire("deviceorientationabsolute", ori(82));
  el.querySelector(".sp-cal-btn").click();
  el.querySelector(".sp-cal-start").click();
  for (let i = 0; i < 20; i++) { // המטוס זז 15° ב-5 שניות, המשתמש עוקב אחריו
    tg.bearing += 0.75; h.advance(250);
    for (let j = 0; j < 3; j++) h.fire("deviceorientationabsolute", ori(tg.bearing - 18));
  }
  h.advance(300); h.tick();
  const saved = JSON.parse(h.storage.get("sky-ideas"));
  assert.ok(saved.camOff.h > 16 && saved.camOff.h < 20, `learned ~+18 while following, got ${saved.camOff.h}`);
  assert.equal(saved.camOff.p, 0);
});

test("cancel, Escape, wild follow, wrong plane, overhead and gone plane never overwrite a saved calibration", async () => {
  const seed = { "sky-ideas": JSON.stringify({ camOff: { h: 10, p: 0 } }) };
  // ביטול באמצע מעקב
  let h = harness({ doe: function () {}, storeData: seed });
  let tg = { bearing: 100, elev: 28, km: 12, name: "LY315" };
  let el = await openLive(h, tg);
  for (let i = 0; i < 6; i++) h.fire("deviceorientationabsolute", ori(130));
  el.querySelector(".sp-cal-btn").click(); el.querySelector(".sp-cal-start").click();
  h.advance(1000); h.fire("deviceorientationabsolute", ori(130));
  el.querySelector(".sp-cal-cancel").click();
  assert.equal(JSON.parse(h.storage.get("sky-ideas")).camOff.h, 10, "cancel keeps previous calibration");
  assert.match(el.querySelector(".sp-cal").textContent, /\+10° correction/);
  // Escape באמצע כיול מבטל רק את הכיול; Escape שני סוגר
  let closed = 0;
  h = harness({ doe: function () {}, storeData: seed });
  vm.runInContext(await read("pointer.js"), h.ctx);
  await h.win.openSkyPointer({ target: () => tg, lang: "en", close: "Close", noSensor: "x", permission: Promise.resolve("granted"), onClose: () => closed++ });
  el = h.doc.body.el;
  h.fire("deviceorientationabsolute", ori(90));
  el.querySelector(".sp-cal-btn").click();
  h.key({ key: "Escape" });
  assert.equal(closed, 0, "first Escape cancels calibration only");
  assert.equal(el.querySelector(".sp-cal-start").hidden, true);
  h.key({ key: "Escape" });
  assert.equal(closed, 1, "second Escape closes the compass");
  // מעקב פראי: סטייה קופצת +40/-40 — לא לומדים רעש
  h = harness({ doe: function () {}, storeData: seed });
  el = await openLive(h, tg);
  for (let i = 0; i < 6; i++) h.fire("deviceorientationabsolute", ori(60));
  el.querySelector(".sp-cal-btn").click(); el.querySelector(".sp-cal-start").click();
  for (let i = 0; i < 20; i++) {
    const heading = i % 2 ? 140 : 60;
    h.advance(100); for (let j = 0; j < 10; j++) h.fire("deviceorientationabsolute", ori(heading)); // התייצבות בלי דגימה
    h.advance(150); h.fire("deviceorientationabsolute", ori(heading)); // דגימה
  }
  h.advance(300); h.tick();
  assert.match(el.querySelector(".sp-cal").textContent, /couldn't learn a reliable calibration/);
  assert.equal(JSON.parse(h.storage.get("sky-ideas")).camOff.h, 10);
  // כיוון למטוס אחר: סטייה 90° נדחית
  h = harness({ doe: function () {}, storeData: seed });
  el = await openLive(h, tg);
  for (let i = 0; i < 6; i++) h.fire("deviceorientationabsolute", ori(10));
  el.querySelector(".sp-cal-btn").click(); el.querySelector(".sp-cal-start").click();
  collectSteady(h, 10);
  assert.match(el.querySelector(".sp-cal").textContent, /too large to trust/);
  assert.equal(JSON.parse(h.storage.get("sky-ideas")).camOff.h, 10);
  // מעל הראש: אי אפשר להתחיל
  h = harness({ doe: function () {}, storeData: seed });
  tg = { bearing: 100, elev: 80, km: 1, name: "LY315" };
  el = await openLive(h, tg);
  h.fire("deviceorientationabsolute", ori(90));
  el.querySelector(".sp-cal-btn").click(); el.querySelector(".sp-cal-start").click();
  assert.match(el.querySelector(".sp-cal").textContent, /almost overhead/);
  assert.equal(el.querySelector(".sp-cal-start").hidden, false, "stays on explanation, can cancel or wait");
  el.querySelector(".sp-cal-cancel").click();
  // מטוס נעלם באמצע מעקב
  h = harness({ doe: function () {}, storeData: seed });
  tg = { bearing: 100, elev: 28, km: 12, name: "LY315" };
  el = await openLive(h, () => tg);
  for (let i = 0; i < 6; i++) h.fire("deviceorientationabsolute", ori(82));
  el.querySelector(".sp-cal-btn").click(); el.querySelector(".sp-cal-start").click();
  h.advance(1000); h.fire("deviceorientationabsolute", ori(82));
  tg = null; h.tick();
  assert.match(el.querySelector(".sp-cal").textContent, /left the area, so calibration was cancelled/);
  assert.equal(JSON.parse(h.storage.get("sky-ideas")).camOff.h, 10);
});

test("no sensor: no calibrate button, but a saved calibration can still be reset; corrupt storage is never overwritten", async () => {
  let h = harness({ doe: undefined, storeData: { "sky-ideas": JSON.stringify({ camOff: { h: 12, p: 0 } }) } });
  let el = await openLive(h, { bearing: 100, elev: 28, km: 12, name: "LY315" });
  assert.equal(el.querySelector(".sp-cal-btn").hidden, true, "nothing to calibrate without a compass");
  assert.equal(el.querySelector(".sp-cal-reset").hidden, false, "reset still available");
  el.querySelector(".sp-cal-reset").click();
  assert.equal(JSON.parse(h.storage.get("sky-ideas")).camOff, undefined, "camOff removed when both offsets are zero");
  // אחסון פגום: הכיול חל למסך הזה בלבד, והנתונים הפגומים לא נדרסים
  h = harness({ doe: function () {}, storeData: { "sky-ideas": "{broken" } });
  el = await openLive(h, { bearing: 100, elev: 28, km: 12, name: "LY315" });
  for (let i = 0; i < 6; i++) h.fire("deviceorientationabsolute", ori(82));
  el.querySelector(".sp-cal-btn").click(); el.querySelector(".sp-cal-start").click();
  collectSteady(h, 82);
  assert.match(el.querySelector(".sp-cal").textContent, /couldn't save the calibration/);
  assert.equal(h.storage.get("sky-ideas"), "{broken", "corrupt on-device data not overwritten");
  assert.match(el.querySelector(".sp-turn").textContent, /this way/, "session-only correction still applied honestly");
});

test("calibration is device-only: pointer never sends, sync body never includes camOff", async () => {
  const [ptr, app] = await Promise.all([read("pointer.js"), read("app.js")]);
  assert.doesNotMatch(ptr, /fetch\(|XMLHttpRequest|sendBeacon|WebSocket/, "no server traffic from the compass");
  const sync = app.slice(app.indexOf("let syncBody"), app.indexOf("let syncBody") + 700);
  assert.doesNotMatch(sync, /camOff/, "calibration is not in the push-sync body");
  assert.match(ptr, /sky-ideas/, "stored with the existing on-device ideas data (wiped by delete-my-data)");
});

test("gone plane mid-calibration returns the close button and focus to it", async () => {
  const seed = { "sky-ideas": JSON.stringify({ camOff: { h: 10, p: 0 } }) };
  for (const phase of ["explain", "collect"]) {
    const h = harness({ doe: function () {}, storeData: seed });
    let tg = { bearing: 100, elev: 28, km: 12, name: "LY315" };
    const el = await openLive(h, () => tg);
    h.fire("deviceorientationabsolute", ori(90));
    el.querySelector(".sp-cal-btn").click();
    if (phase === "collect") el.querySelector(".sp-cal-start").click();
    assert.equal(el.querySelector(".sp-x").hidden, true, `close hidden during ${phase}`);
    tg = null; h.tick();
    assert.match(el.querySelector(".sp-turn").textContent, /left the area/);
    assert.equal(el.querySelector(".sp-x").hidden, false, `gone in ${phase}: close button returns`);
    assert.equal(h.doc.activeElement, el.querySelector(".sp-x"), `gone in ${phase}: focus lands on close, not a hidden button`);
    h.key({ key: "Tab" });
    assert.equal(h.doc.activeElement, el.querySelector(".sp-x"), "Tab trap has somewhere to go");
    assert.equal(JSON.parse(h.storage.get("sky-ideas")).camOff.h, 10, "previous calibration kept");
    // המטוס חוזר: הכיול זמין שוב, הסגירה נשארת
    tg = { bearing: 100, elev: 28, km: 12, name: "LY315" }; h.tick();
    assert.equal(el.querySelector(".sp-x").hidden, false);
    assert.equal(el.querySelector(".sp-cal-btn").hidden, false, "calibrate offered again when the plane returns");
  }
});

test("freshness gate: demo/manual/stale location/stale plane block with an explanation, never save", async () => {
  const reasons = { demo: /demo mode/, manual: /manual location/, loc: /fresh location/, plane: /data isn't fresh/ };
  for (const [block, re] of Object.entries(reasons)) {
    const seed = { "sky-ideas": JSON.stringify({ camOff: { h: 10, p: 0 } }) };
    const h = harness({ doe: function () {}, storeData: seed });
    const tg = { bearing: 100, elev: 28, km: 12, name: "LY315", calBlock: block };
    const el = await openLive(h, tg);
    h.fire("deviceorientationabsolute", ori(90));
    el.querySelector(".sp-cal-btn").click();
    assert.match(el.querySelector(".sp-cal").textContent, re, `${block}: explanation shown, not a silent block`);
    assert.equal(el.querySelector(".sp-cal-start").hidden, true, `${block}: no Start while blocked`);
    assert.equal(h.doc.activeElement, el.querySelector(".sp-cal-cancel"), `${block}: focus on Cancel, not lost to body`);
    el.querySelector(".sp-cal-start").click(); // גם לחיצה ישירה לא עוקפת את השער
    assert.equal(el.querySelector(".sp-calbar").hidden, true, `${block}: collect never starts`);
    assert.match(el.querySelector(".sp-cal").textContent, re);
    assert.equal(JSON.parse(h.storage.get("sky-ideas")).camOff.h, 10, `${block}: saved calibration untouched`);
    // החסימה מתפנה (נתונים התעדכנו): ההסבר חוזר ו"התחל" מופיע בלי לפתוח מחדש
    tg.calBlock = null; h.tick();
    assert.match(el.querySelector(".sp-cal").textContent, /Point the top of the phone/);
    assert.equal(el.querySelector(".sp-cal-start").hidden, false, `${block}: Start returns once fresh`);
  }
  // עברית: ידני
  const h = harness({ doe: function () {} });
  const el = await openLive(h, { bearing: 100, elev: 28, km: 12, name: "LY315", calBlock: "manual" }, "he");
  h.fire("deviceorientationabsolute", ori(90));
  el.querySelector(".sp-cal-btn").click();
  assert.match(el.querySelector(".sp-cal").textContent, /אי אפשר לכייל כשהמיקום ידני/);
  assert.equal(el.querySelector(".sp-cal-start").hidden, true);
});

test("freshness lost mid-collect aborts, explains, keeps previous, focus rescued", async () => {
  const seed = { "sky-ideas": JSON.stringify({ camOff: { h: 10, p: 0 } }) };
  const h = harness({ doe: function () {}, storeData: seed });
  const tg = { bearing: 100, elev: 28, km: 12, name: "LY315", calBlock: null };
  const el = await openLive(h, tg);
  for (let i = 0; i < 6; i++) h.fire("deviceorientationabsolute", ori(82));
  el.querySelector(".sp-cal-btn").click(); el.querySelector(".sp-cal-start").click();
  h.advance(1000); h.fire("deviceorientationabsolute", ori(82));
  tg.calBlock = "plane"; h.tick();
  assert.match(el.querySelector(".sp-cal").textContent, /data isn't fresh/);
  assert.equal(el.querySelector(".sp-calbar").hidden, true, "collect stopped");
  assert.equal(el.querySelector(".sp-x").hidden, false, "close returns after abort");
  assert.equal(h.doc.activeElement, el.querySelector(".sp-cal-btn"), "focus rescued from hidden Cancel");
  assert.equal(JSON.parse(h.storage.get("sky-ideas")).camOff.h, 10, "previous calibration kept");
});

test("camOff cap: oversized saved correction warns and is not applied; reset and save are capped", async () => {
  // שמור פגום (170° מהמצלמה/טעות): אזהרה, חץ לא מסובב, איפוס זמין
  let h = harness({ doe: function () {}, storeData: { "sky-ideas": JSON.stringify({ camOff: { h: 170, p: 90 } }) } });
  let el = await openLive(h, { bearing: 100, elev: 28, km: 12, name: "LY315" });
  h.fire("deviceorientationabsolute", ori(82));
  assert.match(el.querySelector(".sp-turn").textContent, /Turn right 18°/, "170° correction NOT applied");
  assert.match(el.querySelector(".sp-cal").textContent, /too large \(\+170°\) and wasn't applied/);
  assert.equal(el.querySelector(".sp-cal-reset").hidden, false, "reset available for the bad value");
  el.querySelector(".sp-cal-reset").click();
  assert.deepEqual(JSON.parse(h.storage.get("sky-ideas")).camOff, { h: 0, p: 60 }, "reset zeroes heading, pitch capped at 60");
  assert.match(el.querySelector(".sp-cal").textContent, /Calibration reset/);
  // 350° הוא ‎-10° לגיטימי: חל בלי אזהרה
  h = harness({ doe: function () {}, storeData: { "sky-ideas": JSON.stringify({ camOff: { h: 350, p: 0 } }) } });
  el = await openLive(h, { bearing: 100, elev: 28, km: 12, name: "LY315" });
  h.fire("deviceorientationabsolute", ori(110));
  assert.match(el.querySelector(".sp-turn").textContent, /this way/, "350 saved = -10 applied");
  assert.doesNotMatch(el.querySelector(".sp-cal").textContent, /too large/);
  // שמירה חדשה מקבעת גם p פגום קיים
  h = harness({ doe: function () {}, storeData: { "sky-ideas": JSON.stringify({ camOff: { h: 0, p: 90 } }) } });
  el = await openLive(h, { bearing: 100, elev: 28, km: 12, name: "LY315" });
  for (let i = 0; i < 6; i++) h.fire("deviceorientationabsolute", ori(82));
  el.querySelector(".sp-cal-btn").click(); el.querySelector(".sp-cal-start").click();
  collectSteady(h, 82);
  assert.deepEqual(JSON.parse(h.storage.get("sky-ideas")).camOff, { h: 18, p: 60 }, "pitch capped on save");
});

test("app wiring: calBlock thresholds and camera cap", async () => {
  const [app, ideas2] = await Promise.all([read("app.js"), read("ideas2.js")]);
  const open = app.slice(app.indexOf("function openPointer"), app.indexOf("function togglePlaneWatch"));
  assert.match(open, /calBlock:DEMO\?"demo":S\.meManual\?"manual":!S\.me\|\|Date\.now\(\)-\(S\.meAt\|\|0\)>9e5\?"loc":Date\.now\(\)-p\.t0>3e4\?"plane":null/,
    "demo/manual/no-or-stale location (>15min)/stale plane (>30s) gate");
  assert.match(ideas2, /Math\.abs\(h\) > 60 \? 0 : h/, "camera never applies an oversized saved correction");
  assert.match(ideas2, /Math\.abs\(nh\) > 60 \|\| Math\.abs\(np\) > 60/, "camera calibration rejects oversized deviation");
  assert.match(ideas2, /camCalBad/, "camera rejection explains itself he/en");
  assert.match(open, /Number\.isFinite\(p\.bearing \+ p\.km\)/, "plane back from feed before enrich: no NaN direction");
});

test("a permission answer that never comes does not leave the compass waiting, and the direction is said once", async () => {
  const doe = function () {}; doe.requestPermission = () => new Promise(() => {});
  const h = harness({ doe }); vm.runInContext(await read("pointer.js"), h.ctx);
  h.win.openSkyPointer({ target: target(), lang: "he", close: "סגירה", permission: new Promise(() => {}), onClose() {} });
  const el = h.doc.body.el, q = s => el.querySelector(s); await new Promise(r => setImmediate(r));
  assert.match(q(".sp-turn").textContent, /דרום-מזרח/); assert.equal(q(".sp-sub").textContent, "", "not repeated under the headline");
  assert.equal(q(".sp-retry").hidden, true); h.flushTimeouts();
  assert.equal(q(".sp-retry").hidden, false, "can ask again");
  assert.match(q(".sp-note").textContent, /עדיין אין אישור/, "does not claim the phone has no compass");
  for (const w of ["צפון", "מזרח", "דרום", "מערב"]) assert.ok(el.innerHTML.includes(`>${w}</text>`), w); assert.ok(!el.innerHTML.includes(">NE</text>"));
});

test("an old refusal does not override a newer try, and its timer does not cut the new wait short", async () => {
  const doe = function () {}; const asks = []; doe.requestPermission = () => new Promise(r => asks.push(r));
  const h = harness({ doe }); vm.runInContext(await read("pointer.js"), h.ctx); let first; const wait = () => new Promise(r => setImmediate(r));
  h.win.openSkyPointer({ target: target(), lang: "en", close: "Close", permission: new Promise(r => { first = r; }), onClose() {} });
  const q = s => h.doc.body.el.querySelector(s); await wait(); h.flushTimeouts(); q(".sp-retry").click(); await wait();
  const before = q(".sp-note").textContent; first("denied"); await wait(); assert.equal(q(".sp-note").textContent, before); assert.match(before, /Waiting/);
  asks[0]("denied"); await wait(); assert.match(q(".sp-note").textContent, /access|denied|allowed|permission/i); assert.equal(q(".sp-retry").hidden, false);
});

test("permission that arrives after closing does not touch the window of another plane", async () => {
  const doe = function () {}; doe.requestPermission = () => new Promise(() => {}); const h = harness({ doe }); vm.runInContext(await read("pointer.js"), h.ctx); const wait = () => new Promise(r => setImmediate(r)); let first;
  h.win.openSkyPointer({ target: target(), lang: "en", close: "Close", permission: new Promise(r => { first = r; }), onClose() {} });
  h.win.closeSkyPointer(); h.win.openSkyPointer({ target: target({ name: "OTHER" }), lang: "en", close: "Close", permission: new Promise(() => {}), onClose() {} });
  first("granted"); await wait(); assert.equal((h.listeners.window.deviceorientation || []).length, 0);
});
