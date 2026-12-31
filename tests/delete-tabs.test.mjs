// מחיקת נתונים בלשונית אחת: לשונית אחרת לא מחזירה את המיקום לטלפון או לשרת
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
const u8 = readFileSync(new URL("../ui8.js", import.meta.url), "utf8"), a = u8.indexOf("  const endReminder =");
function tab(demo = false) {
  const on = [], S = { me: [32, 34], watchHex: [] }, log = [], session = { "sky-view": "1", other: "2" };
  Object.defineProperty(session, "removeItem", { value: k => { delete session[k]; } });
  const g = { S, DEMO: demo, safe: f => f, save() { log.push("save"); }, pushSync() { log.push("sync"); }, drawFlights() {}, sessionStorage: session, addEventListener: (k, f) => on.push(f), location: { reload: () => log.push("reload " + S.me + " " + S.pushOff) } };
  vm.runInNewContext(u8.slice(a, u8.indexOf("  setTimeout(endReminder", a)), g);
  return { S, log, session, fire: e => on.forEach(f => f(e)) };
}
test("ההגדרות נמחקו: המיקום נשכח לפני הטעינה מחדש, ולא נשמר או נשלח", () => {
  const t = tab(); t.fire({ key: "sky-settings", newValue: null });
  assert.deepEqual(t.log, ["reload null true"]); assert.deepEqual(Object.keys(t.session), ["other"]);
});
test("שינוי רגיל, מפתח אחר ומצב דוגמה לא טוענים מחדש", () => {
  const t = tab(), d = tab(true); t.fire({ key: "sky-settings", newValue: "{}" }); t.fire({ key: "sky-theme", newValue: null }); d.fire({ key: "sky-settings", newValue: null });
  assert.deepEqual([t.log, d.log, t.S.me], [[], [], [32, 34]]);
});
