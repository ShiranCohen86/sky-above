// מחיקת נתונים בלשונית אחת: לשונית אחרת לא מחזירה את המיקום לטלפון או לשרת
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
const app = readFileSync(new URL("../app.js", import.meta.url), "utf8"), u8 = readFileSync(new URL("../ui8.js", import.meta.url), "utf8"), a = u8.indexOf("  const endReminder =");
function tab(demo = false, ls = { "sky-settings": {} }) {
  const clock = { n: 1e6 }, on = [], timers = [], S = { me: [32, 34], watchHex: [] }, log = [], session = { "sky-view": "1", other: "2" };
  Object.defineProperty(session, "removeItem", { value: k => { delete session[k]; } });
  const g = { setTimeout: (fn, ms) => timers.push([clock.n + ms, fn]), clearTimeout: i => { if (i) timers[i - 1] = null; }, S, DEMO: demo, safe: f => f, save() { log.push("save"); }, pushSync() { log.push("sync"); }, async pushSend() { g.body?.(); log.push("send"); }, store: { get: (k, d) => k in (g.ls ?? ls) ? (g.ls ?? ls)[k] : d }, Date: { now: () => clock.n }, drawFlights() {}, sessionStorage: session, addEventListener: (k, f) => on.push(f), location: { reload: () => log.push("reload " + S.me + " " + S.pushOff) } };
  g.window = g; vm.createContext(g);
  // ההגדרה כמו ב-app.js: const היה מפיל את ui8.js כשהוא עוטף אותה
  vm.runInContext(app.match(/^(const|let|var) syncBody = /m)[0] + "() => ({});", g); vm.runInContext(u8.slice(a, u8.indexOf("  setTimeout(endReminder", a)) + "\nglobalThis.body = () => syncBody();", g);
  return { g, clock, S, log, session, fire: e => on.forEach(f => f(e)), pass(ms) { clock.n += ms; timers.forEach((x, i) => { if (x && x[0] <= clock.n) { timers[i] = null; x[1](); } }); } };
}
test("ההגדרות נמחקו: המיקום נשכח לפני הטעינה מחדש, ולא נשמר או נשלח", () => {
  const t = tab(); t.fire({ key: "sky-settings", newValue: null });
  assert.deepEqual(t.log, ["reload null true"]); assert.deepEqual(Object.keys(t.session), ["other"]);
});
test("שינוי רגיל, מפתח אחר ומצב דוגמה לא טוענים מחדש", () => {
  const t = tab(), d = tab(true); t.fire({ key: "sky-settings", newValue: "{}" }); t.fire({ key: "sky-theme", newValue: null }); d.fire({ key: "sky-settings", newValue: null });
  assert.deepEqual([t.log, d.log, t.S.me], [[], [], [32, 34]]);
});
const send = async t => { t.log.length = 0; try { await t.g.pushSend(true); } catch (e) { return e.message; } return t.log.join(); };
test("המחיקה התחילה בלשונית אחרת: כאן לא נרשמים שוב להתראות, ואם היא נכשלה מה שחיכה נשלח", async () => {
  const t = tab(); assert.equal(await send(t), "send"); t.fire({ key: "sky-wipe", newValue: "1" }); assert.equal(await send(t), "wipe");
  t.log.length = 0; t.fire({ key: "sky-wipe", newValue: null }); assert.deepEqual(t.log, ["sync"], "המחיקה נכשלה: השינוי שחיכה נשלח"); assert.equal(await send(t), "send");
  t.fire({ key: "sky-wipe", newValue: "2" }); t.clock.n += 61000; assert.equal(await send(t), "send", "הלשונית שמחקה נסגרה באמצע");
  assert.equal(t.S.pushOff, undefined, "ההגדרה של המשתמש לא משתנה");
});
test("שליחה שכבר התחילה נעצרת לפני שהמיקום יוצא, ולשונית שנפתחת באמצע המחיקה מוגנת", async () => {
  const t = tab(); t.fire({ key: "sky-wipe", newValue: "1" }); assert.throws(() => t.g.body(), /wipe/);
  assert.equal(await send(tab(false, { "sky-settings": {}, "sky-wipe": 1e6 - 5000 })), "wipe"); assert.equal(await send(tab(false, { "sky-wipe": 1e6 - 70000 })), "send", "סימן ישן לא חוסם");
});
test("המחיקה הצליחה: ההגנה לא מוסרת כשהסימן נמחק יחד עם ההגדרות", async () => {
  const t = tab(); t.fire({ key: "sky-wipe", newValue: "1" }); t.g.ls = {}; t.log.length = 0; t.fire({ key: "sky-wipe", newValue: null }); assert.deepEqual(t.log, []); assert.equal(await send(t), "wipe");
});
test("wipeData מגן גם על הלשונית שלו לפני ביטול הרישום, ומסיר את ההגנה אם הביטול נכשל", async () => {
  const ex = readFileSync(new URL("../extra.js", import.meta.url), "utf8"), i = ex.indexOf("async function wipeData()");
  const run = async (fail, stall = 0, freeze = 0) => {
    let n = 1e6, tick;
    const log = [], ls = { "sky-settings": "{}" }; Object.defineProperties(ls, { setItem: { value: (k, v) => { ls[k] = v; log.push("set " + k); } }, removeItem: { value: k => { delete ls[k]; } } });
    const S = { me: [32, 34] }, g = { S, pushBusy: 1, setInterval: f => { tick = f; return 1; }, clearInterval: () => log.push("stop"), setTimeout: f => { log.push("wait"); g.pushBusy = 0; f(); }, skyWipe: on => log.push("guard " + on), store: { get: () => null }, localStorage: ls, sessionStorage: {}, Date: { now: () => n }, caches: { delete: async k => { log.push("cache " + k); }, open: async () => { n += stall; stall = 0; return { keys: async () => [] }; } }, location: {}, unsub: async () => { log.push("unsub"); if (fail) throw new Error("503"); if (freeze) { n += freeze; freeze = 0; tick(); } } };
    g.window = g; vm.runInNewContext(ex.slice(i, ex.indexOf("\n}\n", i) + 3), g); let err = ""; await g.wipeData().catch(e => { err = e.message; }); return { log, ls, err, me: S.me };
  };
  const ok = await run(false); assert.deepEqual(ok.log, ["guard true", "set sky-wipe", "wait", "unsub", "cache sky-recent", "stop"]); assert.deepEqual([Object.keys(ok.ls), ok.me], [[], null]);
  const bad = await run(true); assert.deepEqual(bad.log.slice(3), ["unsub", "guard false", "stop"]); assert.deepEqual([bad.err, Object.keys(bad.ls), bad.me], ["503", ["sky-settings"], [32, 34]]);
  // הדף נתקע אחרי האישור או בזמן ההמתנה לו: מבטלים ומנקים שוב, כי לשונית אחרת כבר יכלה להירשם ולשמור עותק
  for (const args of [[false, 55000], [false, 0, 55000]]) { const slow = await run(...args); assert.equal(slow.log.filter(x => x === "unsub").length, 2); assert.deepEqual(slow.log.slice(-5), ["guard true", "set sky-wipe", "unsub", "cache sky-recent", "stop"]); assert.deepEqual([Object.keys(slow.ls), slow.me], [[], null]); }
});
test("הלשונית המוחקת נסגרה באמצע: כשההגנה פגה השינוי שחיכה נשלח בכוח, ורק אם חיכה משהו", async () => {
  for (const t of [tab(), tab(false, { "sky-settings": {}, "sky-wipe": 1e6 - 5000 })]) { t.fire({ key: "sky-wipe", newValue: "1" }); assert.equal(await send(t), "wipe"); t.log.length = 0; t.pass(40000); t.fire({ key: "sky-wipe", newValue: "2" }); t.pass(40000); assert.deepEqual(t.log, [], "המחיקה עוד רצה"); t.pass(30000); assert.deepEqual(t.log, ["sync"]); }
  const late = tab(false, { "sky-settings": {}, "sky-wipe": 1e6 - 5000 }); assert.equal(await send(late), "wipe"); late.log.length = 0; late.pass(62000); assert.deepEqual(late.log, ["sync"]);
  const idle = tab(); idle.fire({ key: "sky-wipe", newValue: "1" }); idle.pass(70000); assert.deepEqual(idle.log, []);
});
test("סימן מהעתיד (השעון הוזז אחורה) לא חוסם התראות", async () => {
  assert.equal(await send(tab(false, { "sky-settings": {}, "sky-wipe": 1e6 + 9e6 })), "send");
});
