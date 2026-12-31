// ניקוי המיקום: קודם השרת, ואז הטלפון, כולל העותק מלפני העיצוב. נכשל בשרת = כלום לא נמחק
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const ui8 = readFileSync(new URL("../ui8.js", import.meta.url), "utf8"), a = ui8.indexOf("  let locArmed = 0"), code = ui8.slice(a, ui8.indexOf('  addEventListener("storage"', a));
function run({ fail = false, controller = {} } = {}) {
  const log = [], mem = { "sky-bak-247": { at: 1, o: { "sky-settings": JSON.stringify({ me: [31, 35], meAt: 5, lang: "he" }), "sky-theme": "x" } } }, S = { me: [31, 35], meAt: 5, meAcc: 9, meManual: true, pushSent: { lat: 31 }, lang: "he" };
  const el = {}, $ = id => el[id] ||= { setAttribute() {}, addEventListener() {}, insertAdjacentHTML() {} };
  const deps = { S, DEMO: false, TLV: [32, 34], pushBusy: 0, $, tx: k => k, safe: f => f, setTimeout() {}, window: { skyWipe: on => log.push("wipe " + on) }, localStorage: { setItem() {}, removeItem() {} }, navigator: { serviceWorker: { controller } },
    store: { get: (k, d) => mem[k] ?? d, set: (k, v) => { mem[k] = v; } }, unsub: async () => { log.push("server"); if (fail) throw new Error("500"); }, dropPushSync: async () => log.push("copy"), note: x => log.push(x), recordPerm: (k, v) => log.push(k + "=" + v),
    save: () => log.push("save me=" + S.me), map: { setView: ll => log.push("map " + ll) }, location: { reload: () => log.push("reload") }, drawWhere() {} };
  const clear = new Function(...Object.keys(deps), code + "\nreturn clearPlace;")(...Object.values(deps)); return { clear, log, S, mem };
}
test("one tap only asks; the second clears the server first and then the phone", async () => {
  const r = run(); await r.clear(); assert.deepEqual(r.S.me, [31, 35]); assert.deepEqual(r.log, []);
  await r.clear(); assert.deepEqual(r.log, ["wipe true", "server", "copy", "loc=city", "save me=null", "wipe false", "map 32,34", "reload"]);
  assert.deepEqual(r.S, { me: null, meManual: false, pushOff: true, lang: "he" }); assert.ok(!JSON.stringify(r.mem).includes("31")); assert.equal(r.mem["sky-bak-247"].o["sky-theme"], "x");
});
test("when the server does not confirm nothing is deleted, and the user is told", async () => {
  const r = run({ fail: true }); await r.clear(); await r.clear(); assert.deepEqual(r.log, ["wipe true", "server", "wipe false", "locFail"]); assert.deepEqual(r.S.me, [31, 35]); assert.ok(r.mem["sky-bak-247"].o["sky-settings"].includes("31"));
});
test("what was open over the map is kept for the refresh, in the order it opens", () => {
  const src = readFileSync(new URL("../ideas5.js", import.meta.url), "utf8"), line = src.split("\n").find(l => l.includes("const opened = "));
  const open = (now, shown) => new Function("document", "$", line + "return opened();")({ body: { classList: { contains: () => now } } }, id => ({ hidden: !shown.includes(id) }));
  assert.deepEqual(open(true, ["alerts-sheet"]), ["nav-closest", "nav-alerts"]); assert.deepEqual(open(false, ["discover"]), ["nav-disc"]); assert.deepEqual(open(false, ["nearlist"]), ["count"]); assert.deepEqual(open(false, []), []);
});
