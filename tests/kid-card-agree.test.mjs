// MKT-07: מצב ילדים והכרטיס הרגיל אומרים אותו דבר על ראות; שמות דגמים תמיד באנגלית
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import "../lib/alerts.mjs"; // טוען cats.js, cats2.js ו-data.js

const read = f => readFileSync(new URL("../" + f, import.meta.url), "utf8");
const app = read("app.js"), cut = (s, a, b) => s.slice(s.indexOf(a), s.indexOf(b, s.indexOf(a)));
const UP = { low: "נמוך, קרוב לאופק", mid: "בערך באמצע השמיים", high: "גבוה, כמעט מעליך" };
const NOON = Date.UTC(2026, 5, 21, 9, 40);

function load(planes, extra = {}) {
  const store = { get: (k, d) => d, set() {} };
  class D extends Date { constructor(...a) { super(...(a.length ? a : [NOON])); } static now() { return NOON; } }
  const sb = { S: { lang: "he", me: [32.08, 34.78] }, me: [32.08, 34.78], store, planes: new Map(), ACINFO: globalThis.ACINFO, AIRLINES_EN: globalThis.AIRLINES_EN, lookUpOf: globalThis.lookUpOf, eyeOk: globalThis.eyeOk, mins: s => Math.round(s / 60) + " דק׳",
    OVER_KM: 3, DEMO: false, fetch: () => new Promise(() => {}), API_URL: "", AbortSignal, EXTRA: new Map(), picked: null, esc: s => String(s), Date: D, Intl,
    nearestPlanes: () => planes, planeGroup: () => "narrow", groupColor: () => "#000", planeShape: () => "", typeName: p => p.info.en || p.t, dir: () => "צפון",
    t: (k, v) => k === "look" ? "הסתכל לכיוון " + v.d : UP[k.slice(3)],
    KIDFACT: {}, KIDFACT_EN: {}, KIDFACT_TYPE: {}, KIDFACT_TYPE_EN: {},
    $: () => null, document: { hidden: false, createElement: () => ({}), head: { appendChild() {} }, addEventListener() {} },
    location: { hash: "" }, setInterval() {}, MutationObserver: class { observe() {} }, ...extra };
  sb.window = sb; sb.globalThis = sb;
  vm.createContext(sb);
  vm.runInContext(read("ideas.js") + "\n" + cut(app, "function lookLine", "function checkAlerts") + "\nthis.lookLine = lookLine;", sb);
  return sb;
}
const plane = (t, km, altM) => ({ hex: "abc", t, km, altM, bearing: 0, track: 0, info: globalThis.ACINFO[t] });
const kidSmall = w => w.skyIdeas.kidCards().match(/<\/bdi><\/b><small>(.*?)<\/small>/)[1];

for (const [name, p] of [
  ["small far plane", plane("C172", 34, 1500)], ["big far plane", plane("A388", 34, 8000)], ["big far high plane", plane("A388", 34, 11000)],
  ["near plane", plane("B738", 2.5, 3000)], ["plane 70 km away", plane("B77W", 70, 11000)]
]) test(`${name}: kid mode agrees with the card`, () => {
  const w = load([p]), kid = kidSmall(w);
  const see = w.seeLine(p).replace(/<[^>]+>/g, ""), card = [w.lookLine(p), see].join(" ");
  assert.doesNotMatch(kid, /קל לראות/, "the card never promises this: " + card);
  if (see) assert.ok(kid.includes(see), `kid: ${kid} | card: ${card}`);
  else assert.doesNotMatch(kid, /קשה לראות|רחוק מדי/);
  const lvl = globalThis.lookUpOf(p.altM, p.km);
  if (p.km >= 2) assert.ok(card.includes(UP[lvl]));
  assert.ok(kid.includes({ low: "נמוך", mid: "באמצע השמיים", high: "גבוה מאוד" }[lvl]), `height ${lvl}: ${kid}`);
});

test("a plane low on the horizon is never 'right above you', also when it is close", () => {
  const kid = kidSmall(load([plane("B407", 2.5, 300)])); assert.doesNotMatch(kid, /ממש מעליך/); assert.match(kid, /נמוך/); assert.doesNotMatch(kid, /קרוב לאופק.*נמוך מדי/, "said once");
  assert.match(kidSmall(load([plane("B738", 2.5, 3000)])), /ממש מעליך/);
});
test("unknown altitude: kid mode says nothing about height or visibility", () => {
  assert.doesNotMatch(kidSmall(load([plane("B738", 10, null)])), /נמוך|גבוה|שמיים|לראות/);
});

test("cloud line from the card is the one kid mode shows", () => {
  const w = load([plane("B738", 5, 3000)], { skyCloudText4: () => "☁️ מעל העננים", skyCloud4: () => "seeHiddenLow" });
  assert.match(kidSmall(w), /☁️ מעל העננים/);
  assert.match(read("ideas4.js"), /window\.skyCloudText4 =/); // חוזה: הקובץ שמנסח את שורת העננים חושף אותה
});

test("kid card and read-aloud name the model in English in Hebrew too", () => {
  const p = plane("B738", 5, 3000), said = [];
  const w = load([p], { planes: new Map([["abc", p]]), sayText: s => said.push(s) });
  w.planes.set("abc", p);
  assert.match(w.skyIdeas.kidCards(), /<bdi>Boeing 737-800<\/bdi>/);
  assert.doesNotMatch(w.skyIdeas.kidCards(), /בואינג/);
  w.skyIdeas.kidSay("abc");
  assert.match(said[0], /Boeing 737-800/);
});

test("album stickers name the model in English in Hebrew too", () => {
  const box = {};
  const sb = { S: { lang: "he" }, ACINFO: globalThis.ACINFO, albumGet: () => ({ B738: { n: 1 } }), $: () => box, t: k => k, esc: s => String(s), planeGroup: () => "narrow", planeShape: () => "", GROUPS: { narrow: { color: "#000" } } };
  vm.createContext(sb);
  vm.runInContext(cut(read("more.js"), "function drawAlbum", "// ---------- עקבות") + "\ndrawAlbum();", sb);
  assert.match(box.innerHTML, /<bdi>Boeing 737-800<\/bdi>/);
});
test("SCAN-75: three low planes closer by do not hide the one that can be seen, and no arrow when none can", () => {
  const lows = [8, 10, 11].map(k => plane("C172", k, 300)), high = { ...plane("B738", 14, 6000), bearing: 180 };
  const h = load([...lows, high]).skyIdeas.kidCards(); assert.match(h, /kid-arrow/); assert.match(h, /rotate\(180\)/); assert.match(h.slice(h.indexOf("kid-row")), /^kid-row[\s\S]*?737/, "its card comes first"); assert.equal(h.match(/class="kid-row"/g).length, 3);
  const none = load(lows).skyIdeas.kidCards(); assert.doesNotMatch(none, /kid-arrow/); assert.match(none, /אין מטוס שאפשר לראות/);
});
