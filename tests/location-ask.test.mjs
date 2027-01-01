// שער 21 ו-23: לא שואלים שוב על מיקום בלי הקשה ("רק הפעם"), ומיקום ישן מוצג עם הגיל שלו
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = f => readFileSync(new URL("../" + f, import.meta.url), "utf8"), app = read("app.js"), ui8 = read("ui8.js"), cut = (s, a, b) => { const i = s.indexOf(a), j = s.indexOf(b, i); assert.ok(i >= 0 && j > i, a); return s.slice(i, j); };
const settle = () => new Promise(r => setImmediate(r));
async function boot({ state, S = { me: [32, 34], meManual: false }, loc = "granted", welcome = false }) {
  const log = [], perm = { state }, nav = { geolocation: { watchPosition: () => (log.push("watch"), 7), clearWatch() {} }, permissions: state ? { query: async () => perm } : undefined };
  const code = cut(app, "let watchId = null", " watchId = navigator.geolocation.watchPosition") + " watchId = navigator.geolocation.watchPosition(); }\n" + cut(app, "function restartWatch()", "function showLocExplain") + cut(app, "if (S.me && !S.meManual) geoQ", "pushSync();loadJs") + "\nreturn { startWatch, hold: () => geoHold };";
  const r = new Function("S", "navigator", "locate", "showLocExplain", "permAnswers", "welcomeShown", code)(S, nav, () => log.push("ask"), () => log.push("explain"), () => ({ loc }), welcome); await settle(); return { ...r, log, perm };
}
test("a saved location whose permission was for one time is not asked for again without a tap", async () => {
  const r = await boot({ state: "prompt" }); r.startWatch(); assert.deepEqual(r.log, [], "no dialog at opening, and none on return to the app"); assert.equal(r.hold(), 1);
  r.perm.onchange(); assert.deepEqual(r.log, ["watch"], "allowed in the browser settings: following starts");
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
