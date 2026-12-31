// המפה: תווית לא נכתבת על סמל של מטוס אחר, וטבעת של כלי שהוסר לא נשארת בעיצוב החדש
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
const read = f => readFileSync(new URL("../" + f, import.meta.url), "utf8"), app = read("app.js"), i6 = read("ideas6.js");
const fn = (src, name, end) => { const a = src.indexOf("function " + name + "("); assert.ok(a > 0, name); return src.slice(a, src.indexOf(end, a) + end.length); };
const cls = () => { const s = new Set(); return { add: x => s.add(x), contains: x => s.has(x), toggle: (x, on) => { on ? s.add(x) : s.delete(x); } }; };
function labels(points, picked = null) {
  const planes = new Map(points.map(([x, y], i) => { const lab = { style: {} }, ac = { classList: cls(), querySelector: () => lab, dataset: {} }; return ["p" + i, { hex: "p" + i, lat: y, lon: x, km: i, hot: true, ac, marker: { getElement: () => ({ firstChild: ac }) } }]; }));
  const g = { planes, picked, S: { labels: true }, label: () => "צבאי", labelDetail: () => "290m · 112 km/h", document: { body: { classList: cls() }, querySelectorAll: () => [] },
    map: { getZoom: () => 11, latLngToContainerPoint: ([y, x]) => ({ x, y }), getSize: () => ({ x: 390, y: 844 }), getContainer: () => ({ getBoundingClientRect: () => ({ left: 0, top: 0 }) }) } };
  vm.runInNewContext(fn(app, "layoutLabels", "\n}\n") + "layoutLabels();", g);
  return [...planes.values()].map((p, i) => p.ac.classList.contains("nolab") ? null : { i, left: p.ac.classList.contains("lab-left") });
}
test("ארבעה מסוקים צמודים: אף תווית לא מכסה סמל של מסוק אחר", () => {
  const pts = [[109, 457], [163, 419], [211, 400], [255, 386]], w = 15 * 7 + 16, out = labels(pts).filter(Boolean);
  assert.ok(out.length >= 1);
  for (const { i, left } of out) { const [x, y] = pts[i], a = left ? x - 11 - w : x + 11; for (const [j, [px, py]] of pts.entries()) if (j !== i) assert.ok(px + 10 <= a || px - 10 >= a + w || py + 16 <= y - 17 || py - 16 >= y + 17, `${i} על ${j}`); }
});
test("מטוס לבד מקבל תווית מימין, ליד מטוס מימין היא עוברת לשמאל, ומטוס שנבחר תמיד עם תווית", () => {
  assert.deepEqual(labels([[200, 300]]), [{ i: 0, left: false }]); assert.deepEqual(labels([[200, 300], [240, 300]])[0], { i: 0, left: true });
  assert.ok(labels([[200, 300], [170, 300], [240, 300]], "p0")[0]);
});
test("הטבעת סביב מסוקים מופיעה רק כשיש איפה לכבות אותה", () => {
  const run = less => { const ac = { dataset: { res: "1" } }, g = { marked: () => true, resKind: () => "resHeli", planes: new Map([["a", { marker: { getElement: () => ({ firstChild: ac }) } }]]), $: () => null, esc: String, tx: String }; g.window = less ? { skyLess: {} } : {}; vm.runInNewContext(fn(i6, "markRescue", "\n  }\n") + "markRescue();", g); return ac.dataset.res; };
  assert.equal(run(false), "1"); assert.equal(run(true), undefined);
});
