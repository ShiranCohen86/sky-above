// SCAN-72, 74, 75, H: כלל אחד לכל האפליקציה למטוס שאפשר לראות בעין, ומונים שמתאימים למה שמוצג
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import "../lib/alerts.mjs"; // cats.js
const { elevOf, eyeOk, lookUpOf } = globalThis, read = f => readFileSync(new URL("../" + f, import.meta.url), "utf8");
const cut = (s, a, b) => { const i = s.indexOf(a), j = s.indexOf(b, i); assert.ok(i >= 0 && j > i, a); return s.slice(i, j); };
const now = read("now.js"), i7 = read("ideas7.js"), ui8 = read("ui8.js"), app = read("app.js");
const N = (() => { const sb = { console, OVER_KM: 3, HEX_MAX: 10, elevOf, eyeOk, lookUpOf, alertableOf: p => !p.weak }; sb.window = sb; vm.createContext(sb); vm.runInContext(now, sb); return sb.skyNow; })();
const plane = o => ({ hex: "a1", motionKnown: true, km: 20, bearing: 270, altM: 9000, cpaT: 600, cpaKm: 15, ...o });
test("one rule: under 10 degrees or over 60 km you cannot see it, and an unknown height is not a yes", () => {
  for (const [alt, km] of [[53, 4.7], [69, 4.7], [3000, 44], [800, 10], [11000, 63]]) assert.equal(eyeOk(alt, km), false, `${alt} ${km}`);
  for (const [alt, km] of [[900, 5], [11000, 50], [3000, 1]]) assert.equal(eyeOk(alt, km), true, `${alt} ${km}`);
  assert.equal(eyeOk(null, 3), false);
});
async function go(planes) {
  const el = { innerHTML: "" }, code = cut(i7, "  async function goNow()", "  const o2t =");
  await new Function("M", "tx", "S", "hourly", "me", "rows", "dayKey", "sunAt", "live", "eyeOk", "visible", "nameOf", "mins", "bestHour", "esc", "lab", "typeName", "t", "dir8", code + "return goNow();")
    (() => () => ({ querySelector: () => el }), (k, o) => k + JSON.stringify(o || ""), { me: [32, 34], near: 5 }, async () => ({ cloud_cover: [] }), [32, 34], () => [], () => "", () => 30, () => planes, eyeOk, p => Math.hypot(p.km, p.altM / 1000) <= 15, p => p.hex, s => s, () => null, String, String, () => "", k => k, () => "W");
  return el.innerHTML;
}
test("SCAN-72: the go-out tool never sends you to a plane that is too low to see, now or at its closest", async () => {
  const low = await go([plane({ hex: "LOW", altM: 60, km: 4.7, cpaKm: 4, cpaT: 100 })]); assert.doesNotMatch(low, /LOW/); assert.match(low, /goWait/); assert.match(low, /goVisNone/);
  const ok = await go([plane({ hex: "OK", altM: 3000, km: 9, cpaKm: 2, cpaT: 100 })]); assert.match(ok, /goNow\{"n":"OK"/); assert.match(ok, /data-i7hex="OK"/);
});
test("SCAN-H: the counter, the drawing and the card on Now use the same planes", () => {
  const weak = plane({ weak: true, km: 12 }), low = plane({ altM: 500 }), good = plane({ hex: "good" });
  for (const p of [weak, low, plane({ stale: true }), plane({ gnd: true }), plane({ suspect: true })]) { assert.equal(N.seen(p), false); assert.equal(N.choose([p]), null); }
  assert.equal(N.seen(good), true); assert.equal(N.choose([weak, low, good]).p.hex, "good"); const far = plane({ altM: 3000, km: 30, cpaKm: 1 }), m = N.choose([far]); assert.equal(m.kind, "next"); assert.equal(N.countOf([far].filter(N.seen), m), 0, "on its way, still too low");
  const top = N.choose([plane({ km: 1, altM: null })]); assert.equal(N.countOf([], top), 1); assert.match(now, /near = list\.filter\(seen\)/); assert.match(now, /p === main\?\.p \|\| seen\(p\)/);
});
test("SCAN-75: the next plane that can be seen is the first to pass high enough, not the closest one now", () => {
  const a = plane({ hex: "late", altM: 3000, km: 60, cpaKm: 5, cpaT: 900 }), b = plane({ hex: "soon", altM: 3000, km: 40, cpaKm: 9, cpaT: 400 }), c = plane({ hex: "low", altM: 300, km: 30, cpaKm: 5, cpaT: 100 });
  assert.equal(N.nextSeen([a, c, b]).hex, "soon"); assert.equal(N.nextSeen([c]), null); assert.equal(N.nextSeen([plane({ altM: 3000, km: 60, cpaT: 2400, cpaKm: 1 })]), null, "over half an hour away");
});
const TX = vm.runInNewContext("(" + cut(now, "const TX = {", "\n  };").slice(11) + "\n})"), fill = (s, o = {}) => s.replace(/\{(\w+)\}/g, (_, k) => o[k]);
const empty = (lang, list) => new Function("tx", "esc", "label", "mins", "btn", "nextSeen", "plain", cut(now, "  function emptyCard(list)", "  const plain =") + "return emptyCard;")
  ((k, o) => fill(TX[lang][k], o), String, p => p.hex, s => Math.round(s / 60) + "m", () => "", N.nextSeen, (t, s) => TX[lang][t] + "|" + TX[lang][s])(list).replace(/<[^>]+>|[\u2068\u2069]/g, " ");
test("SCAN-74: no data is not the same as an empty sky, and planes on the map are mentioned", () => {
  assert.match(empty("he", []), /^לא קיבלנו כרגע נתונים על מטוס קרוב\|/); assert.match(empty("en", []), /^We have no data on a nearby plane/);
  const far = [plane({ hex: "x", altM: 3000, km: 44 }), plane({ hex: "NEXT", altM: 3000, km: 40, cpaKm: 4, cpaT: 420 })];
  assert.match(empty("he", far), /2 מטוסים במפה.*NEXT.*7m/); assert.match(empty("en", far.slice(0, 1)), /1 plane on the map/);
  for (const p of [plane({ altM: null, km: 12 }), plane({ weak: true, km: 10 })]) for (const [l, w] of [["he", /חסר לנו נתון/], ["en", /missing data/]]) assert.match(empty(l, [p]), w, "close, and we do not know enough to say it is far or low"); assert.doesNotMatch(empty("he", far), /לא קיבלנו|ריקים/);
  const look = new Function("elevOf", "eyeOk", "tx", "dir", "lookUpOf", "OVER_KM", cut(now, "  const lookTxt =", "\n") + "return lookTxt;")(elevOf, eyeOk, k => k, () => "", lookUpOf, 3);
  assert.equal(look(plane({ altM: 3000, km: 30, cpaKm: 1 })), "tooLow");
  assert.equal(look(plane({ altM: 366, km: 2.9, cpaT: -20, cpaKm: 1 })), "hard", "overhead and leaving: never 'not yet'"); assert.equal(look(plane({ altM: 366, km: 2.4, cpaKm: .5 })), "hard", "overhead and still closing in"); assert.equal(look(plane({ altM: 300, km: 20, cpaKm: 2.9 })), "lowAll", "it will pass, and stay too low"); assert.match(look(plane()), /^look/); assert.equal(look(plane({ altM: null })), "look");
});
test("SCAN-H: with a filter on, the map counter says how many of how many, like the list", () => {
  const ps = new Map([["a", plane({ heli: 1 })], ["b", plane({ hot: 1 })], ["c", plane()], ["d", plane({ stale: true })], ["e", plane({ km: 95 })]].map(x => x));
  const run = (on, only) => { const g = {}; new Function("globalThis", "fltOn", "S", "planes", "passes", "tx", cut(ui8, "  globalThis.cntOf =", "\n"))(g, () => on, { only }, ps, p => !on || p.heli, (k, o) => fill("{n}/{m}", o)); return g.cntOf(3); };
  assert.equal(run(false, false), 3); assert.equal(run(true, false), "1/3"); assert.equal(run(false, true), "1/3"); assert.equal(run(true, true), "0/3");
  assert.match(app, /"countArea", \{ n: globalThis\.cntOf\?\.\(n\) \?\? n \}/);
});
test("MUSE-33: the plane's details say the dotted line is a direction, not a destination; altitude may wrap only before the trend", () => {
  const less = read("less.js"), sheet = less.slice(less.indexOf("  drawSheet = function"), less.indexOf("  drawSheet = function") + 2200);
  assert.match(less, /line: "[^"]*לא היעד"/); assert.match(less, /line: "[^"]*not its destination"/); assert.match(sheet, /querySelector\("\.sdet \.ssec"\)[\s\S]*less-ln/); assert.doesNotMatch(less, /\.less-ln[^}]*display:none/);
  const fix = new Function("n", "tx", sheet.match(/n\.nodeValue = n\.nodeValue[^;]+;/)[0] + "return n.nodeValue;");
  assert.equal(fix({ nodeValue: "3,086 m ▼" }, k => k), "3,086\u00a0m · down"); assert.equal(fix({ nodeValue: "583 m" }, k => k).replace(/\u00a0/, " "), "583 m");
  const stats = read("style.css").match(/^\.stats[^{\n]*\{[^}]*\}/gm); assert.ok(stats.length >= 3); assert.doesNotMatch(stats.filter(r => !r.includes(" span")).join(""), /nowrap/); assert.match(less, /html\.dark\.sky3 input\.sw:indeterminate::after\{background:var\(--bg\)\}/);
});
