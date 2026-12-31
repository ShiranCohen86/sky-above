import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { mapConfig } from "../lib/mapconfig.mjs";
const read = f => readFile(new URL("../" + f, import.meta.url), "utf8");

test("map-config: key comes only from the Worker env, empty without it", () => {
  assert.deepEqual(mapConfig({}), { esriKey: "" });
  assert.deepEqual(mapConfig({ ESRI_API_KEY: "  abc  " }), { esriKey: "abc" });
  assert.deepEqual(mapConfig({ ESRI_API_KEY: 42 }), { esriKey: "" });
  assert.deepEqual(mapConfig(null), { esriKey: "" });
});
test("no key in repo config; client asks the Worker and falls back to OSM", async () => {
  const cfg = await read("config.js"), app = await read("app.js");
  assert.match(cfg, /ESRI_KEY = ""/);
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
test("attribution: Powered by Esri linked with providers, OSM linked in fallback", async () => {
  const app = await read("app.js");
  assert.match(app, /<a href="https:\/\/www\.esri\.com"[^>]*>Powered by Esri<\/a>/);
  assert.match(app, /openstreetmap\.org\/copyright/);
  assert.match(app, /HERE, Garmin/); assert.match(app, /Maxar, Earthstar Geographics/);
});

test("labels overlay failure keeps working imagery base (no OSM fallback)", async () => {
  const app = await read("app.js");
  const line = app.split("\n").find(x => x.includes('over.on("tileerror"'));
  assert.ok(line.includes("map.removeLayer(over)"));
  assert.ok(!line.includes("osmFb"));
});
