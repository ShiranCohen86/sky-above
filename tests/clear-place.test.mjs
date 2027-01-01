// ניקוי המיקום: קודם השרת, ואז הטלפון, כולל העותק מלפני העיצוב. נכשל בשרת = כלום לא נמחק
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const ui8 = readFileSync(new URL("../ui8.js", import.meta.url), "utf8"), a = ui8.indexOf("  let locArmed = 0"), code = ui8.slice(a, ui8.indexOf("  const baseWhere", a));
function run({ fail = false, hang = false, controller = {}, busy = 0 } = {}) {
  const log = [], on = {}, late = {}, timers = [], pushed = [], mem = { "sky-heat": { d: { "31.77,35.21": 3 } }, "sky-last-planes": { ac: [31] }, "sky-tab": "x31", "sky-push-token": "tok", "sky-bak-247": { at: 1, o: { "sky-settings": JSON.stringify({ me: [31, 35], meAt: 5, lang: "he" }), "sky-theme": "x" } } }, S = { me: [31, 35], meAt: 5, meAcc: 9, meManual: true, pushSent: { lat: 31 }, lang: "he" };
  const el = {}, $ = id => el[id] ||= { setAttribute() {}, addEventListener(e, f) { this[e] = f; }, insertAdjacentHTML() {} };
  const deps = { S, DEMO: false, pushLive: true, pushSync: f => pushed.push(f), TLV: [32, 34], get pushBusy() { if (busy && !--busy) log.push("sent"); return busy; }, $, tx: k => k, safe: f => f, setTimeout: (f, ms, x) => { if (ms === 250 || ms === 10000 && hang) queueMicrotask(() => f(x)); else timers.push(f); },  addEventListener: (e, f) => { on[e] = f; }, window: { skyWipe: on => log.push("wipe " + on) }, localStorage: { setItem() {}, removeItem: k => { delete mem[k]; } }, navigator: { serviceWorker: { controller } },
    store: { get: (k, d) => mem[k] ?? d, set: (k, v) => { mem[k] = v; } }, unsub: async () => { log.push("server"); if (hang) await new Promise(r => { late.ok = r; }); if (fail) throw new Error("500"); }, dropPushSync: async () => log.push("copy"), note: x => log.push(x), recordPerm: (k, v) => log.push(k + "=" + v),
    save: () => log.push("save me=" + S.me), map: { setView: ll => log.push("map " + ll) }, location: { reload: () => log.push("reload") }, drawWhere() {} };
  const clear = new Function(...Object.keys(deps).filter(k => k !== "pushBusy"), "g", "with (g) {" + code + "\nreturn clearPlace; }")(...Object.keys(deps).filter(k => k !== "pushBusy").map(k => deps[k]), deps); return { clear, log, S, mem, on, late, timers, pushed, deps, off: () => el["push-off"].click() };
}
test("one tap only asks; the second clears the server first and then the phone", async t => {
  t.mock.timers.enable({ apis: ["Date"], now: 1798831313131 }); // שעה שיש בה 31: פעם הטסט נפל כשהשעה האמיתית הכילה את המספר
  const r = run(); await r.clear(); assert.deepEqual(r.S.me, [31, 35]); assert.deepEqual(r.log, []);
  await r.clear(); assert.deepEqual(r.log, ["wipe true", "server", "copy", "loc=city", "save me=null", "wipe false", "map 32,34", "reload"]);
  assert.deepEqual(r.S, { me: null, meManual: false, pushOff: true, lang: "he" }); const { "sky-noplace": at, ...left } = r.mem; assert.equal(Number(at), 1798831313131, "only the time of the clearing"); assert.ok(!JSON.stringify(left).includes("31")); assert.equal(r.mem["sky-bak-247"].o["sky-theme"], "x");
});
test("when the server does not confirm nothing is deleted, and the user is told", async () => {
  const r = run({ fail: true }); await r.clear(); await r.clear(); assert.deepEqual(r.log, ["wipe true", "server", "wipe false", "locFail"]); assert.deepEqual(r.S.me, [31, 35]); assert.ok(r.mem["sky-bak-247"].o["sky-settings"].includes("31"));
});
test("what was open over the map is kept for the refresh, in the order it opens", () => {
  const src = readFileSync(new URL("../ideas5.js", import.meta.url), "utf8"), line = src.split("\n").find(l => l.includes("const opened = "));
  const open = (now, shown) => new Function("document", "$", line + "return opened();")({ body: { classList: { contains: () => now } } }, id => ({ hidden: !shown.includes(id) }));
  assert.deepEqual(open(true, ["alerts-sheet"]), ["nav-closest", "nav-alerts"]); assert.deepEqual(open(false, ["discover"]), ["nav-disc"]); assert.deepEqual(open(false, ["nearlist"]), ["count"]); assert.deepEqual(open(false, []), []);
});
test("a server that never answers, or no way to reach it, is a failure and not a success", async () => {
  for (const o of [{ hang: true }, { controller: null }]) { const r = run(o); await r.clear(); await r.clear(); assert.ok(r.log.includes("locFail"), JSON.stringify(o)); assert.deepEqual(r.S.me, [31, 35]); assert.ok(r.mem["sky-heat"]); assert.ok(!r.log.includes("reload")); }
});
test("a GPS answer that arrives after the clearing is not kept", async () => {
  const r = run(); await r.clear(); await r.clear(); r.S.me = [31, 35]; assert.equal(r.S.me, null); assert.equal(JSON.parse(JSON.stringify(r.S)).me, null);
});
test("a send already on its way ends before the server is asked to forget", async () => { const r = run({ busy: 3 }); await r.clear(); await r.clear(); assert.deepEqual(r.log.slice(0, 3), ["wipe true", "sent", "server"]); assert.equal(r.S.me, null); });
test("another open tab forgets the place too, and starts again", () => {
  const r = run(); r.on.storage({ key: "sky-settings", newValue: "{}" }); assert.deepEqual(r.log, []); r.on.storage({ key: "sky-noplace", newValue: "5" }); assert.equal(r.S.me, null); assert.equal(r.S.pushOff, true); assert.deepEqual(r.log, ["map 32,34", "reload"]);
});
test("a confirmation that comes after we said it failed registers again, so alerts are not off without a word", async () => {
  const r = run({ hang: true }); await r.clear(); await r.clear(); assert.deepEqual(r.pushed, []); r.late.ok(); await new Promise(f => setImmediate(f));
  assert.deepEqual(r.pushed, [true]); assert.equal(r.deps.pushLive, false); assert.equal(r.S.pushSent, undefined); assert.deepEqual(r.S.me, [31, 35]);
  const ok = run(); await ok.clear(); await ok.clear(); await new Promise(f => setImmediate(f)); assert.deepEqual(ok.pushed, []);
});
test("alerts turned off while the late confirmation is on its way stay off", async () => {
  const r = run({ hang: true }); await r.clear(); await r.clear(); r.off(); r.late.ok(); await new Promise(f => setImmediate(f)); assert.deepEqual(r.pushed, []);
  r.S.pushOff = true; r.timers.at(-1)(); assert.deepEqual(r.pushed, [], "the turning off worked"); r.S.pushOff = false; r.timers.at(-1)(); assert.deepEqual(r.pushed, [true], "the turning off failed: registered again");
});
