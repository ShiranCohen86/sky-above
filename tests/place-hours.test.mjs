// שעות פעילות למקום שמור: בוחרים צד אחד, ואחר כך את השני
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const src = readFileSync(new URL("../ideas.js", import.meta.url), "utf8"), a = src.indexOf("      const hi = e.target.dataset?.h0"), code = src.slice(a, src.indexOf("      const i = e.target.dataset?.on", a));
test("each side is kept until the other is chosen; empty or equal means all day", () => {
  let list = [{ n: "A", ll: [1, 2], on: true }];
  const set = (k, value) => new Function("e", "places", "setIS", "placesChanged", "drawPlaces", "pushSync", "load", code)({ target: { value, dataset: { [k]: "0" } } }, () => structuredClone(list), (_, l) => { list = l; }, ...Array(4).fill(() => {}));
  const h = () => [list[0].h0, list[0].h1]; set("h0", "8"); assert.equal(list[0].h0, 8); set("h1", "16"); assert.deepEqual(h(), [8, 16]); set("h1", "8"); assert.deepEqual(h(), [undefined, undefined]);
  set("h1", "6"); assert.equal(list[0].h1, 6); set("h0", "0"); assert.deepEqual(h(), [0, 6]); set("h0", ""); assert.deepEqual(h(), [undefined, undefined]);
});
