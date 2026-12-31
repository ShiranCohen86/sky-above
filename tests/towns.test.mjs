// MKT-33b: חיפוש יישוב לפי שם, בשתי השפות, מתוך רשימה שבטלפון
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { welcome } from "./welcome-live.mjs";
const read = f => readFileSync(new URL("../" + f, import.meta.url), "utf8");
function run(lang = "he") {
  const net = [], sb = { console, S: { lang }, fetch: u => net.push(u) }; sb.window = sb; vm.createContext(sb); vm.runInContext(read("towns.js"), sb);
  return { T: sb.skyTowns, net };
}
const km = (a, b) => Math.hypot((a[0] - b[0]) * 111, (a[1] - b[1]) * 94);

test("a town is found by its Hebrew name, in full and ktiv haser spelling, and lands in the right place", () => {
  const { T, net } = run();
  for (const [q, n, ll] of [["צפת", "צפת", [32.965, 35.496]], ["זכרון", "זיכרון יעקב", [32.571, 34.952]], ["קרית שמונה", "קריית שמונה", [33.207, 35.57]], ["פתח תקוה", "פתח תקווה", [32.087, 34.887]],
    ["חב\"ד", "כפר חב\"ד", [31.99, 34.85]], ["בנימינה גבעת", "בנימינה-גבעת עדה", [32.52, 34.95]], ["גוש חלב", "ג'ש (גוש חלב)", [33.02, 35.45]], ["  אילת ", "אילת", [29.558, 34.948]]]) {
    const r = T.find(q)[0]; assert.equal(r?.n, n, q); assert.ok(km(r.ll, ll) < 4, `${q}: ${r.ll}`);
  }
  assert.deepEqual(net, [], "the search never leaves the phone");
});
test("the same towns by English name, whatever the transliteration", () => {
  const { T } = run("en");
  for (const [q, he] of [["Rishon LeZion", "ראשון לציון"], ["kiryat shmona", "קריית שמונה"], ["PETAH TIKVA", "פתח תקווה"], ["akko", "עכו"], ["tzfat", "צפת"], ["Be'er Sheva", "באר שבע"], ["Kiryat Motzkin", "קריית מוצקין"], ["Zichron", "זיכרון יעקב"]])
    { const r = T.find(q)[0]; assert.ok(r, q); assert.ok(/^[\x20-\x7e]+$/.test(r.n), r.n); assert.equal(T.find(he)[0].ll.join(), r.ll.join(), q); }
});
test("exact name first, then the bigger town, and a short list", () => {
  const { T } = run();
  assert.equal(T.find("רמת").length, 6); assert.equal(T.find("רמת")[0].n, "רמת גן");
  assert.equal(T.find("לוד")[0].n, "לוד"); assert.equal(T.find("יבנה")[0].n, "יבנה");
  for (const q of ["", " ", "-", "קקקקק", "xyzxyz", "<>"]) assert.equal(T.find(q).length, 0, JSON.stringify(q));
});
test("names that belong to another town in the source do not send the user there", () => {
  const { T } = run();
  assert.ok(km(T.find("מתן")[0].ll, [32.158, 34.974]) < 3, "Matan, not Mishmeret");
  assert.ok(!T.find("קציר").some(r => r.n === "קציר"), "Katzir is not in the list, and Tel Katzir does not pose as it");
});
test("every row is a name and a point in the region, with no duplicate names", () => {
  const { T } = run(), seen = new Set();
  assert.ok(T.all.length > 1100);
  for (const { he, en, ll } of T.all) { assert.ok(en[0]); assert.ok(ll[0] > 29.4 && ll[0] < 33.4 && ll[1] > 34.2 && ll[1] < 35.95, en[0]); if (he[0]) { assert.ok(!seen.has(he[0]), he[0]); seen.add(he[0]); } }
});
test("the ten cities of the old list are all in the search, near the same point", () => {
  const { T } = run(), app = read("app.js"), i = app.indexOf("const CITIES = "), list = vm.runInNewContext(app.slice(i + 15, app.indexOf("];", i) + 1));
  for (const [n, la, lo] of list) { const r = T.find(n.split(" · ")[0])[0]; assert.ok(r && km(r.ll, [la, lo]) < 5, n); }
});
test("on the first screen a found town sets the location and moves on, like the city list did", async () => {
  const w = welcome(); await w.start(); await w.tap("welcome-go");
  assert.equal(w.screen().step, 1); assert.ok(w.log.includes("towns"), "the search is loaded for this step");
  w.sb.welcomeTown([32.965, 35.496]); await w.settle();
  assert.deepEqual([...w.S.me], [32.965, 35.496]); assert.equal(w.screen().step, 2);
  w.sb.welcomeTown([29.5, 34.9]); assert.deepEqual([...w.S.me], [32.965, 35.496], "a late tap after the step does not move the user");
});
test("offline: the town file is kept once used, and the sources page credits it", () => {
  assert.match(read("sw.js"), /"towns\.js"/); assert.match(read("sources.js"), /geonames\.org/);
});
