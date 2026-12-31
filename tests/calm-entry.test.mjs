// כניסה לאפליקציה כשהרבה מטוסים כבר בטווח: התראה אחת קופצת ומשמיעה צליל, ולא אחת לכל מטוס
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
function boot(o = {}) {
  const box = [], recent = [], sounds = [], clock = { n: 1e6 };
  const el = () => ({ dataset: {}, classList: { contains: () => false }, setAttribute() {}, isConnected: true });
  const g = { DEMO: !!o.demo, S: { pushOff: true }, swReg: null, document: { hidden: false, createElement: el }, Date: { now: () => clock.n }, $: () => ({ prepend: b => box.push(b.dataset.hex), children: [] }),
    esc: String, t: k => k, planeShape: () => "", ctxOf: () => ({}), alertCtxByHex: new Map(), saveRecent: p => recent.push(p.hex), armTop() {}, dismissAlert() {}, beep: () => sounds.push(1), speak() {}, setInterval() {}, clearInterval() {}, stopAlertSound() {},
    alertWording: () => "", dirLine: String, lookLine: () => "", reasonLine: () => "", typeName: () => "", label: () => "", dir: () => "", catName: () => "", OVER_KM: 3 };
  g.globalThis = g; vm.createContext(g);
  const a = app.indexOf("let alertOver ="); vm.runInContext(app.slice(a, app.indexOf("\n}\n", app.indexOf("function showAlert(", a)) + 3) + ";globalThis.reopen = () => { calm = Date.now() + 6e4; };", g);
  return { box, recent, sounds, clock, g, show: (hex, x = {}) => g.showAlert({ hex, km: 5, ...x }, { id: "over" }, "now", false, "over") };
}
test("בכניסה: תשעה מטוסים, התראה אחת וצליל אחד, וכולם נשמרים ברשימת ההתראות", () => {
  const c = boot(); for (let i = 0; i < 9; i++) c.show("a" + i);
  assert.deepEqual([c.box, c.sounds.length, c.recent.length], [["a0"], 1, 9]);
  c.clock.n += 11000; c.show("later"); assert.deepEqual(c.box, ["a0", "later"], "מטוס שמגיע אחר כך מתריע כרגיל");
});
test("מצוקה ומטוס במעקב לא מושתקים בכניסה", () => {
  const c = boot(); c.show("a0"); c.show("sos", { sos: "7700" }); c.show("mine", { followed: "LY1" }); c.show("a1");
  assert.deepEqual(c.box, ["a0", "sos", "mine"]);
  c.show("a0"); assert.equal(c.box.at(-1), "a0", "השלב הבא של המטוס שכבר התריע לא נבלע");
});
test("באמצע השימוש כל מטוס מתריע, חזרה לאפליקציה היא שוב כניסה, וברקע ובדוגמה אין השתקה", () => {
  const c = boot(); c.clock.n += 61000; c.show("a"); c.show("b"); assert.deepEqual(c.box, ["a", "b"]);
  c.g.reopen(); c.show("c"); c.show("d"); assert.deepEqual(c.box, ["a", "b", "c"]);
  c.g.document.hidden = true; c.show("e"); assert.equal(c.box.at(-1), "e");
  const d = boot({ demo: true }); d.show("a"); d.show("b"); assert.equal(d.box.length, 2);
});
