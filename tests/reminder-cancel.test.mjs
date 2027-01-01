// SCAN-D: תזכורת אפשר לבטל מכל מקום, וביטול לא נוגע במצוקה או בסוג שנבחר
import test from "node:test"; import assert from "node:assert/strict"; import { readFileSync } from "node:fs"; import vm from "node:vm"; import "../lib/alerts.mjs";
const src = readFileSync(new URL("../now.js", import.meta.url), "utf8"), { elevOf, eyeOk, lookUpOf } = globalThis;
const sb = { console, Math, OVER_KM: 3, HEX_MAX: 10, elevOf, eyeOk, lookUpOf }; sb.window = sb; vm.createContext(sb); vm.runInContext(src, sb); const N = sb.skyNow;
test("SCAN-D: time left comes from the plane, or from the saved time when it is not seen", () => {
  const now = 1e12, w = { h: "a", till: now + (420 + 600) * 1000 };
  assert.equal(N.remLeft(w, { motionKnown: true, cpaT: 300 }, now), 300); assert.equal(N.remLeft(w, { motionKnown: true, cpaT: -5 }, now), 0);
  for (const p of [undefined, { motionKnown: false, cpaT: 9 }, { motionKnown: true, stale: true, cpaT: 9 }]) assert.equal(N.remLeft(w, p, now), 420); assert.equal(N.remLeft(w, undefined, now + 9e5), 0);
});
const run = ({ p, alerts = [], flights = null, noteText = "REM on" }) => {
  const log = [], w = { h: "abc", n: "Delta", till: Date.now() + 1e6 }, S = { watchHex: [{ h: "fix" }, w], alerts }, note = { textContent: noteText }, open = [{ dataset: { hex: "abc" } }, { dataset: { hex: "zzz" } }];
  const notes = [{ tag: "abc" }, { tag: "abc|home" }, { tag: "zzz" }].map(n => ({ ...n, close: () => log.push("close " + n.tag) }));
  const body = src.slice(src.indexOf("  let undone = null;"), src.indexOf("  function remHtml()"));
  const api = new Function("S", "planes", "$", "tx", "hideNote", "onlyRem", "matchFlight", "EXTRA", "stopAlertSound", "dismissAlert", "swReg", "keep", "tick", "draw", "rems", "HEX_MAX", "note", "t", body + "return { unremind, reremind, reminder };")(
    S, new Map(p ? [["abc", p]] : []), id => id === "note" ? note : { children: open }, k => k === "remOn" ? "REM on" : "REM app", () => log.push("note off"), N.onlyRem, () => flights, new Map(), () => {}, a => log.push("alert off " + a.dataset.hex),
    { getNotifications: async () => notes }, l => { S.watchHex = l; }, () => {}, () => {}, () => {}, 10, () => log.push("full"), k => k);
  return { api, S, log };
};
test("SCAN-D: cancel removes only the reminder, its message and its alert; bring back restores it", async () => {
  const r = run({ p: { call: "DAL1", cats: ["wide"] }, alerts: ["sos"] }); r.api.unremind(); await 0; await 0;
  assert.deepEqual(r.S.watchHex.map(w => w.h), ["fix"]); assert.deepEqual(r.log, ["note off", "alert off abc", "close abc", "close abc|home"]); r.api.reremind(); assert.deepEqual(r.S.watchHex.map(w => w.h), ["fix", "abc"]); assert.ok(r.api.reminder().till);
});
test("SCAN-D: an emergency, a chosen type and a followed flight keep their alert; another message stays", async () => {
  for (const o of [{ p: { sos: "general", cats: ["sos"] } }, { p: { cats: ["wide"] }, alerts: ["wide"] }, { p: { cats: [] }, flights: "DL1" }]) { const r = run({ ...o, noteText: "other" }); r.api.unremind(); await 0; await 0; assert.deepEqual(r.log, [], JSON.stringify(o)); assert.equal(r.S.watchHex.length, 1); }
  const full = run({ p: null }); full.api.unremind(); full.S.watchHex = Array.from({ length: 10 }, (_, i) => ({ h: "f" + i })); full.api.reremind(); assert.equal(full.S.watchHex.length, 10); assert.ok(full.log.includes("full"), "says why it was not brought back");
  const gone = run({ p: null }); gone.api.unremind(); assert.equal(gone.S.watchHex.length, 1, "the plane is no longer seen");
});
test("SCAN-D: the same row is in Now and in the alerts tab, with a cancel button", () => {
  assert.match(src, /for \(const at of \[card, \$\("alerts-sheet-title"\)\]\)/); assert.match(src, /remNo: "לבטל"/); assert.match(src, /remOff: "התזכורת בוטלה", remBack: "להחזיר"/); assert.match(src, /remNo: "Cancel"/); assert.match(src, /String\(label\(p\) \|\| p\.reg/, "the company name, not the registration");
});
