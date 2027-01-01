// שער 21 ו-23: לא שואלים שוב על מיקום בלי הקשה ("רק הפעם"), ומיקום ישן מוצג עם הגיל שלו
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = f => readFileSync(new URL("../" + f, import.meta.url), "utf8"), app = read("app.js"), ui8 = read("ui8.js"), cut = (s, a, b) => { const i = s.indexOf(a), j = s.indexOf(b, i); assert.ok(i >= 0 && j > i, a); return s.slice(i, j); };
const settle = () => new Promise(r => setImmediate(r));
async function boot({ state, S = { me: [32, 34], meManual: false }, loc = "granted", welcome = false }) {
  const log = [], perms = [], perm = { state, asked: 0, onchange: () => perms.filter(p => p.onchange).forEach(p => { p.state = perm.state; p.onchange(); }) }, doc = { hidden: false, addEventListener: (_, f) => { doc.fire = f; } }, nav = { geolocation: { watchPosition: () => (log.push("watch"), 7), clearWatch() {} }, permissions: state ? { query: async () => { perm.asked++; const p = { state: perm.state }; perms.push(p); return p; } } : undefined };
  const code = cut(app, "var geoHold = 0", " watchId = navigator.geolocation.watchPosition") + " watchId = navigator.geolocation.watchPosition(); }\n" + cut(app, 'document.addEventListener("visibilitychange", () => { if (document.hidden) { if (watchId', "function showLocExplain") + cut(app, "if (S.me && !S.meManual) geoQ", "pushSync();loadJs") + "\nreturn { startWatch, hold: () => geoHold };";
  const r = new Function("S", "navigator", "locate", "showLocExplain", "permAnswers", "welcomeShown", "document", code)(S, nav, () => log.push("ask"), () => log.push("explain"), () => ({ loc }), welcome, doc); await settle(); return { ...r, log, perm, show: async h => { doc.hidden = h; doc.fire(); await settle(); }, change: async s => { perm.state = s; perm.onchange(); await settle(); } };
}
test("a saved location whose permission was for one time is not asked for again without a tap", async () => {
  const r = await boot({ state: "prompt" }); r.startWatch(); assert.deepEqual(r.log, [], "no dialog at opening, and none on return to the app"); assert.equal(r.hold(), 1);
  await r.change("granted"); assert.deepEqual(r.log, ["watch"], "allowed in the browser settings: following starts");
});
test("a one-time permission that ends in the background, or is reset: no dialog on return, and a valid one goes on", async () => {
  for (const told of [true, false]) {
    const r = await boot({ state: "granted" }); r.startWatch(); assert.deepEqual(r.log, ["ask", "watch"]);
    await r.show(true); if (told) await r.change("prompt"); else r.perm.state = "prompt"; await r.show(false);
    assert.deepEqual(r.log, ["ask", "watch"], told ? "the browser said it ended" : "the browser did not say"); assert.ok(r.hold());
  }
  const d = await boot({ state: "denied" }); await d.change("prompt"); assert.deepEqual(d.log, ["ask"]);
  const g = await boot({ state: "granted" }); g.startWatch(); await g.show(true); await g.show(false); assert.deepEqual(g.log, ["ask", "watch", "watch"]);
  const n = await boot({ state: undefined }); n.startWatch(); await n.show(true); await n.show(false); assert.deepEqual(n.log, ["ask", "watch", "watch"], "a browser that cannot be asked: as before");
});
test("many returns and permission changes: one check and one start each time, they do not pile up", async () => {
  const r = await boot({ state: "granted" }); for (let i = 0; i < 5; i++) { await r.show(true); await r.show(false); }
  for (const s of ["prompt", "granted", "prompt", "granted"]) { r.perm.asked = r.log.length = 0; await r.change(s); assert.equal(r.perm.asked, 1); assert.deepEqual(r.log, s === "granted" ? ["watch"] : []); }
});
test("a GPS answer ends the hold even when it is too rough, and the message with the button stays 10 seconds", () => {
  const S = { me: [1, 2] }, r = new Function("S", "navigator", "gpsFake", "note", "t", "let geoHold = 1;" + cut(app, "function locate(fly, done)", "const kyAt") + "return { locate, hold: () => geoHold };")(S, { geolocation: { getCurrentPosition: f => f({ coords: { accuracy: 5000 } }) } }, () => false, () => {}, k => k);
  r.locate(true); assert.equal(r.hold(), 0); assert.deepEqual(S.me, [1, 2]);
  assert.match(app, /querySelector\?\.\("#loc-btn,#loc-new,#retry-btn"\)/);
});
test("the message about an old location goes away when the place changes", () => {
  let hidden = 0, moved = 0, open = true; const w = { moveMe: () => moved++ };
  new Function("window", "moveMe", "$", "hideNote", "let oldTold = true;" + cut(ui8, "  const moveOld = ", "\n"))(w, w.moveMe, () => open, () => hidden++);
  w.moveMe([1, 2]); assert.deepEqual([moved, hidden], [1, 1]); open = false; w.moveMe([1, 2]); assert.deepEqual([moved, hidden], [2, 1]);
});
test("a permission that is still valid refreshes the place at opening, also in a browser that cannot be asked about it", async () => {
  assert.deepEqual((await boot({ state: "granted" })).log, ["ask"]); assert.deepEqual((await boot({ state: undefined })).log, ["ask"]); assert.deepEqual((await boot({ state: "denied" })).log, ["ask"], "no dialog when refused; the answer is a refusal");
});
test("without a saved place: the old rules stay", async () => {
  const none = { me: null }; assert.deepEqual((await boot({ state: "prompt", S: none, loc: null })).log, ["explain"]); assert.deepEqual((await boot({ state: "granted", S: none, loc: null })).log, ["ask"]);
  assert.deepEqual((await boot({ state: "prompt", S: none, loc: "denied" })).log, []); assert.deepEqual((await boot({ state: "prompt", S: none, loc: null, welcome: true })).log, []); assert.deepEqual((await boot({ state: "granted", S: { me: [1, 2], meManual: true } })).log, []);
});
function old(lang, mins, { manual = false, noteOpen = false, geoHold = 1 } = {}) {
  const notes = [], asks = [], timers = [], el = { note: { hidden: !noteOpen, append: (_, b) => { el.btn = b; } }, welcome: { hidden: true } }, S = { me: [32, 34], meManual: manual, meAt: Date.now() - mins * 60000 };
  const words = new Function("return {" + cut(ui8, lang === "he" ? 'locOld: "המיקום' : 'locOld: "Your', "\n") .replace(/gpsAt.*/, "") + "}")();
  const run = new Function("S", "$", "note", "tx", "L8", "safe", "DEMO", "document", "geoHold", "setTimeout", "locate", "hideNote", cut(ui8, "  let oldTold = false;", "  // גם מיקום שנשמר לפני") + "return locOld;")(S, k => el[k], t => notes.push(t), (k, v = {}) => words[k].replace("{t}", v.t), () => words, f => f, false, { hidden: false, createElement: () => ({ addEventListener(_, f) { this.tap = f; } }) }, geoHold, (f, ms) => timers.push(ms), (...a) => asks.push(a), () => {});
  run(); run(); return { notes, asks, el, timers };
}
test("an old location is shown with its age once, and only a tap asks for a new one", () => {
  const r = old("he", 300); assert.deepEqual(r.notes, ["המיקום שלך מלפני 5 שעות. המטוסים וההתראות הם לפי המקום הזה."]); assert.deepEqual(r.asks, []); r.el.btn.tap(); assert.deepEqual(r.asks, [[true]]);
  assert.match(old("he", 45).notes[0], /45 דקות/); assert.match(old("he", 120).notes[0], /מלפני שעתיים/); assert.match(old("he", 2880).notes[0], /מלפני יומיים/); assert.match(old("en", 300).notes[0], /from 5 hours ago/); assert.match(old("en", 4320).notes[0], /3 days ago/);
  assert.deepEqual([old("he", 20).notes, old("he", 300, { manual: true }).notes, old("he", 300, { noteOpen: true }).notes], [[], [], []], "fresh, a chosen town, or another message on the screen");
});
test("a field in the settings does not hide behind the bottom bar", () => { assert.match(read("ui8.css"), /#settings :is\(input,select,textarea,button\)\{scroll-margin-block:140px calc\(92px \+ var\(--sb\)\)\}/); });
