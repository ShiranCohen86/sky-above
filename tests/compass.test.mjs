// 2.28.0: מצפן מלא "הסתכל כאן" — כיוון טלפון מול אזימוט מטוס, חץ, גובה
// מילולי/זווית, הרשאה רק בלחיצה, fallback כן בלי חיישן/iOS, toggle, Escape/פוקוס.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const read = f => readFile(new URL("../" + f, import.meta.url), "utf8");

// Minimal DOM stub: pointer.js builds one dialog and queries fixed classes.
function harness({ doe } = {}) {
  const listeners = { window: {}, document: {} };
  const timers = [];
  class El {
    constructor() {
      this.style = {}; this.attrs = {}; this.kids = {}; this.handlers = {};
      this.hidden = false; this.textContent = ""; this.firstChild = { attrs:{}, setAttribute(k,v){this.attrs[k]=v;} };
    }
    setAttribute(k, v) { this.attrs[k] = v; }
    getAttribute(k) { return this.attrs[k]; }
    removeAttribute(k) { delete this.attrs[k]; }
    querySelector(s) { return this.kids[s] ||= new El(); }
    querySelectorAll(s) { if (s && s.includes("text")) return Array.from({length:8},()=>({setAttribute(){},removeAttribute(){}})); return [this.querySelector(".sp-retry"), this.querySelector(".sp-x")].filter(b => !b.hidden); }
    addEventListener(t, fn) { (this.handlers[t] ||= []).push(fn); }
    click() { (this.handlers.click || []).forEach(f => f()); }
    focus() { doc.activeElement = this; }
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
    DeviceOrientationEvent: doe, console,
    setInterval: (fn, ms) => { timers.push({ fn, ms, interval: true }); return timers.length; },
    clearInterval: () => {}, setTimeout: fn => { timers.push({ fn }); return timers.length; },
  });
  return { ctx, win, doc, listeners, timers,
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
  assert.ok(open.indexOf("requestPermission()") < open.indexOf('loadJs("pointer.js")'), "iOS permission requested synchronously in the tap, before lazy load");
  assert.match(open, /elev: p\.altM != null[^}]*: null/, "unknown altitude is null, not 0");
  assert.match(open, /AIRLINES_EN\[p\.pre\][^\n]*typeName\(p\)/, "name/model stay English");
  assert.match(app, /ptrOpen = false; window\.closeSkyPointer\?\.\(\);/, "picking another plane closes the compass");
  assert.doesNotMatch(ptr, /<circle/, "no ring drawn around the plane");
  assert.match(ptr, /aria-modal/); assert.match(ptr, /sp-live" aria-live="polite"/, "SR hears direction buckets, not every degree");
  assert.match(cl, /APP_VERSION = "2.30.1"/);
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
