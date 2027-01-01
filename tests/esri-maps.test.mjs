import "./open-sources.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { mapConfig } from "../lib/mapconfig.mjs";
const read = f => readFile(new URL("../" + f, import.meta.url), "utf8");

test("map-config: key comes only from the Worker env, empty without it", () => {
  assert.deepEqual(mapConfig({}), { off: ["Planespotters"], esriKey: "", cartoKey: "" });
  assert.deepEqual(mapConfig({ ESRI_API_KEY: "  abc  " }), { off: ["Planespotters"], esriKey: "abc", cartoKey: "" });
  assert.deepEqual(mapConfig({ ESRI_API_KEY: 42 }), { off: ["Planespotters"], esriKey: "", cartoKey: "" });
  assert.deepEqual(mapConfig({ CARTO_API_KEY: " fake-carto " }), { off: ["Planespotters"], esriKey: "", cartoKey: "fake-carto" });
  assert.deepEqual(mapConfig(null), { off: ["Planespotters"], esriKey: "", cartoKey: "" });
});
test("no key in repo config; client asks the Worker and falls back to OSM", async () => {
  const cfg = await read("config.js"), app = await read("app.js");
  assert.match(cfg, /ESRI_KEY: ?""/);
  assert.match(app, /fetch\("\/api\/map-config"/);
  assert.match(app, /tile\.openstreetmap\.org/);
  assert.doesNotMatch(app, /server\.arcgisonline\.com[^"]*"\s*\+\s*key/);
});
test("CSP allows OSM fallback and Esri token hosts; SW never caches token tiles", async () => {
  const h = await read("_headers"), sw = await read("sw.js");
  for (const host of ["tile.openstreetmap.org", "static-map-tiles-api.arcgis.com", "ibasemaps-api.arcgis.com"]) assert.ok(h.includes(host), host);
  assert.match(sw, /searchParams\.has\("token"\) \? null/);
  assert.match(sw, /r\.ok && !u\.searchParams\.has\("token"\)/);
});
test("labels overlay failure keeps working imagery base (no OSM fallback)", async () => {
  const app = await read("app.js");
  const line = app.split("\n").find(x => x.includes('o.on("tileerror"'));
  assert.ok(line.includes("map.removeLayer(o)"));
  assert.ok(!line.includes("osmFb"));
});
