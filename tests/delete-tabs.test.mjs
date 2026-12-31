// מחיקת נתונים בלשונית אחת: לשונית אחרת לא מחזירה את המיקום לטלפון או לשרת
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
const u8 = readFileSync(new URL("../ui8.js", import.meta.url), "utf8"), a = u8.indexOf("  const endReminder =");
function tab(demo = false) {
  const clock = { n: 1e6 }, on = [], S = { me: [32, 34], watchHex: [] }, log = [], session = { "sky-view": "1", other: "2" };
  Object.defineProperty(session, "removeItem", { value: k => { delete session[k]; } });
  const g = { S, DEMO: demo, safe: f => f, save() { log.push("save"); }, pushSync() { log.push("sync"); }, async pushSend() { log.push("send"); }, Date: { now: () => clock.n }, drawFlights() {}, sessionStorage: session, addEventListener: (k, f) => on.push(f), location: { reload: () => log.push("reload " + S.me + " " + S.pushOff) } };
  vm.runInNewContext(u8.slice(a, u8.indexOf("  setTimeout(endReminder", a)), g);
  return { g, clock, S, log, session, fire: e => on.forEach(f => f(e)) };
}
test("ההגדרות נמחקו: המיקום נשכח לפני הטעינה מחדש, ולא נשמר או נשלח", () => {
  const t = tab(); t.fire({ key: "sky-settings", newValue: null });
  assert.deepEqual(t.log, ["reload null true"]); assert.deepEqual(Object.keys(t.session), ["other"]);
});
test("שינוי רגיל, מפתח אחר ומצב דוגמה לא טוענים מחדש", () => {
  const t = tab(), d = tab(true); t.fire({ key: "sky-settings", newValue: "{}" }); t.fire({ key: "sky-theme", newValue: null }); d.fire({ key: "sky-settings", newValue: null });
  assert.deepEqual([t.log, d.log, t.S.me], [[], [], [32, 34]]);
});
test("המחיקה התחילה בלשונית אחרת: כאן לא נרשמים שוב להתראות, ואם היא נכשלה הרישום חוזר", async () => {
  const t = tab(), go = async () => { t.log.length = 0; await t.g.pushSend(true); return t.log.length; };
  assert.equal(await go(), 1); t.fire({ key: "sky-wipe", newValue: "1" }); assert.equal(await go(), 0);
  t.fire({ key: "sky-wipe", newValue: null }); assert.equal(await go(), 1, "המחיקה נכשלה ובוטלה");
  t.fire({ key: "sky-wipe", newValue: "2" }); t.clock.n += 61000; assert.equal(await go(), 1, "הלשונית שמחקה נסגרה באמצע");
  assert.equal(t.S.pushOff, undefined, "ההגדרה של המשתמש לא משתנה");
});
test("wipeData מודיע ללשוניות לפני ביטול הרישום, ומבטל את ההודעה אם הביטול נכשל", async () => {
  const ex = readFileSync(new URL("../extra.js", import.meta.url), "utf8"), i = ex.indexOf("async function wipeData()");
  const run = async fail => {
    const log = [], ls = {}; Object.defineProperties(ls, { setItem: { value: (k, v) => { ls[k] = v; log.push("set " + k); } }, removeItem: { value: k => { delete ls[k]; log.push("del " + k); } } });
    const S = { me: [32, 34] }, g = { S, store: { get: () => null }, localStorage: ls, sessionStorage: {}, caches: { delete: async () => {}, open: async () => ({ keys: async () => [] }) }, location: {}, unsub: async () => { log.push("unsub"); if (fail) throw new Error("503"); } };
    vm.runInNewContext(ex.slice(i, ex.indexOf("\n}\n", i) + 3), g); ls["sky-settings"] = "{}"; let err = ""; await g.wipeData().catch(e => { err = e.message; }); return { log, ls, err, me: S.me };
  };
  const ok = await run(false); assert.deepEqual(ok.log.slice(0, 2), ["set sky-wipe", "unsub"]); assert.deepEqual([Object.keys(ok.ls), ok.me], [[], null]);
  const bad = await run(true); assert.deepEqual([bad.err, Object.keys(bad.ls), bad.me], ["503", ["sky-settings"], [32, 34]]);
});
