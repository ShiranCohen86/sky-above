// MKT-05: דגם מול הציור, במפה, בכרטיס ובהתראה. ציור מטוס קרב רק לדגם קרב מוכר
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { plane, shapeOf, iconsFor } from "../lib/alerts.mjs";

const read = f => readFileSync(new URL("../" + f, import.meta.url), "utf8");
const app = read("app.js"), cut = (a, b) => app.slice(app.indexOf(a), app.indexOf(b));
const c = { Intl, console };
c.window = c.globalThis = c;
vm.createContext(c);
for (const f of ["cats.js", "cats2.js", "data.js"]) vm.runInContext(read(f), c);
vm.runInContext(app.match(/^const title = .*$/m)?.[0] || "const title = s => s || '';", c);
vm.runInContext(cut("function infoFor", "const sosFirst") + cut("const SHAPES = {", "const SIZE =") + "\nthis.infoFor = infoFor; this.SHAPES = SHAPES; this.planeShape = planeShape;", c);

const TABLE = [ // דגם, צבאי, קטגוריית שידור, הציור הצפוי
  ["F16", true, "A6", "fighter"], ["F35", true, "", "fighter"], ["EUFI", false, "", "fighter"], ["F18S", true, "", "fighter"], ["SU27", false, "", "fighter"], ["GRIF", true, "A6", "fighter"],
  ["C130", true, "", "wide"], ["C17", true, "A5", "wide"], ["P8", true, "", "jet"],
  ["ZZZZ", true, "", "jet"], ["", true, "A6", "jet"], ["ZZZZ", true, "A1", "prop"], ["ZZZZ", true, "A7", "heli"],
  ["BE20", true, "", "prop"], ["B200", false, "", "prop"], ["BE9L", true, "", "prop"], ["B350", true, "", "prop"], ["BE30", false, "", "prop"],
  ["A119", true, "", "heli"], ["A119", false, "", "heli"], ["H60", true, "", "heli"], ["EC35", false, "", "heli"],
  ["B738", false, "", "jet"], ["B77W", false, "", "wide"], ["C172", false, "", "prop"]
];

for (const [type, mil, category, want] of TABLE) test(`${type || "(no type)"}${mil ? " military" : ""} ${category}: drawn as ${want}`, () => {
  const a = { hex: "abc123", t: type, category, dbFlags: mil ? 1 : 0, lat: 32.05, lon: 34.8, alt_baro: 9000, gs: 200, track: 0 };
  // מפה (וגם שורת הרשימה וכרטיס ההתראה שבאפליקציה)
  const p = { info: c.infoFor(a), pre: "", mil };
  assert.equal(Object.keys(c.SHAPES).find(k => c.SHAPES[k] === c.planeShape(p)), want, "map");
  // התראה: סמל ההתראה בטלפון, באפליקציה (alertShape) ובשרת
  assert.equal(c.alertShape(p), want, "app notification");
  const s = plane(a, [32, 34.8]);
  assert.equal(iconsFor(shapeOf(s)).icon, `icons/n-${want}.png`, "push");
  // כרטיס: תגית "מטוסי קרב" רק כשגם הציור הוא של מטוס קרב
  const tags = c.CATS.filter(x => x.id === "fighter" && x.t(p));
  assert.equal(tags.length === 1, want === "fighter", "card tag");
});

test("BE20 and A119 are known types with English names", () => {
  assert.match(c.ACINFO.BE20?.en || "", /King Air/);
  assert.match(c.ACINFO.A119?.en || "", /A119/);
});
test("a King Air still counts as a small plane, so its alerts do not change", () => {
  const p = plane({ hex: "abc123", t: "BE20", category: "A1", lat: 32.05, lon: 34.8, alt_baro: 9000, gs: 200, track: 0 }, [32, 34.8]);
  assert.ok(p.cats.includes("small"));
});
