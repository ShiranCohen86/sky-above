// MKT-20: נוסחה אחת למרחק ולכיוון בשרת, זהה לזו של האפליקציה
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as G from "../lib/geo.mjs";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const A = new Function(["const kyAt = ", "const kxAt = ", "const dlon = ", "function distKm("].map(s => { const i = app.indexOf(s); assert.ok(i >= 0, s); return app.slice(i, app.indexOf("\n", i)); }).join("\n") + "\nreturn { kyAt, kxAt, dlon, distKm };")();
const real = (a, b) => { const r = Math.PI / 180, h = Math.sin((b.lat - a.lat) * r / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin((b.lon - a.lon) * r / 2) ** 2; return 2 * 6371.0088 * Math.asin(Math.sqrt(h)); };

test("the server and the app measure the same distance everywhere", () => {
  for (let lat = -88; lat <= 88; lat += 4) for (const lon of [-179.9, -60, 0, 34.8, 179.9]) {
    assert.equal(G.kyAt(lat), A.kyAt(lat)); assert.equal(G.kxAt(lat), A.kxAt(lat));
    for (const [dy, dx] of [[0.3, 0.2], [-0.8, 0.9], [0, 0.4], [0.01, -0.01]]) { const lo = ((lon + dx + 540) % 360) - 180; assert.equal(G.kmBetween({ lat, lon }, { lat: lat + dy, lon: lo }), A.distKm([lat, lon], [lat + dy, lo])); }
  }
});
test("distances match the real globe, also outside Israel and across the date line", () => {
  for (const [a, b] of [[[32.08, 34.78], [32.81, 34.99]], [[32, 34.88], [29.56, 34.96]], [[51.47, -0.45], [51.15, -0.18]], [[-17.7, 179.8], [-17.6, -179.7]], [[64.1, -21.9], [64.5, -21]]]) {
    const o = { lat: a[0], lon: a[1] }, p = { lat: b[0], lon: b[1] }, km = real(o, p); assert.ok(Math.abs(G.kmBetween(o, p) - km) / km < 0.01, a + " " + b);
  }
});
test("east is 90, south is 180 and the sign follows the target", () => {
  const o = { lat: 32, lon: 34.8 }, at = (y, x) => G.bearingOf(...G.offsetKm({ lat: 32 + y, lon: 34.8 + x }, o));
  assert.deepEqual([at(.1, 0), at(0, .1), at(-.1, 0), at(0, -.1)], [0, 90, 180, 270]);
  assert.ok(G.offsetKm({ lat: 0, lon: -179.9 }, { lat: 0, lon: 179.9 })[0] > 0);
});
test("no other server file keeps its own copy of the formula", () => {
  for (const f of ["alerts", "flights", "passcheck", "pushhub"]) assert.doesNotMatch(readFileSync(new URL(`../lib/${f}.mjs`, import.meta.url), "utf8"), /111\.\d|110\.6|\* 94\b/, f);
});
