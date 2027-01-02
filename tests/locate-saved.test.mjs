// כוונת כשנבחר מקום ידנית: קודם המקום שנבחר, ו-GPS רק בלחיצה נוספת
import { test } from "node:test"; import assert from "node:assert/strict"; import { readFileSync } from "node:fs"; import vm from "node:vm";
const less = readFileSync(new URL("../less.js", import.meta.url), "utf8");
function boot({ manual = true, gps = false } = {}) {
  let click, capture, now = 1e9; const log = [], from = less.indexOf("  let picked = 0;"), code = less.slice(from, less.indexOf("}), true);", from) + "}), true);".length);
  assert.ok(from > 0, "the crosshair handler exists");
  vm.runInNewContext(code, { document: { addEventListener: (_, f, c) => { click = f; capture = c; } }, safe: f => f, tx: k => k, S: { me: [32, 34], meManual: manual }, me: [32, 34], map: { getZoom: () => 11, setView: () => log.push("saved") }, note: k => log.push(k), locate: (_, done) => { log.push("gps"); done(gps); }, $: id => id === "gps-ok" ? null : {}, Date: { now: () => now } });
  const tap = (wait = 1000) => { now += wait; let stopped = false; log.length = 0; click({ target: { closest: s => s === "#locate" }, stopPropagation: () => { stopped = true; } }); return { log: [...log], stopped }; };
  return { tap, capture: () => capture };
}
test("first tap: the saved place, no GPS question and no error", () => {
  const x = boot(); assert.equal(x.capture(), true); assert.deepEqual(x.tap(), { log: ["saved", "atPick"], stopped: true });
});
test("second tap asks for GPS; without it we stay on the saved place and say so", () => {
  const x = boot(); x.tap(); assert.deepEqual(x.tap().log, ["gps", "saved", "noGps"]);
  const y = boot({ gps: true }); y.tap(); assert.deepEqual(y.tap().log, ["gps"]);
});
test("a tap long after the first one starts over, and a GPS location keeps the usual behaviour", () => {
  const x = boot(); x.tap(); assert.deepEqual(x.tap(11000).log, ["saved", "atPick"]);
  assert.deepEqual(boot({ manual: false }).tap(), { log: [], stopped: false });
});
test("both languages have the two sentences", () => { for (const k of ["atPick", "noGps"]) assert.equal(less.split(k + ': "').length, 3); });
