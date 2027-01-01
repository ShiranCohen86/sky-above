// OPS-tile-quota: אומדן האריחים, ההודעות והעצירה לפני חיוב
import "./open-sources.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { addTiles, tileState, tileLimits, tileMode, tileNotice, tileFix, readReport } from "../lib/tilequota.mjs";
import { mapConfig } from "../lib/mapconfig.mjs";
import { assess } from "../lib/adminops.mjs";
import { allow } from "../lib/ratelimit.mjs";
const db = () => { const m = new Map(); return { m, get: async k => m.get(k), put: async (k, v) => { m.set(k, structuredClone(v)); } }; };
const LIM = { carto: 1000, esri: 2000 }, day = (d, h = 0, mo = 0) => Date.UTC(2027, mo, d, h);

test("each threshold is reported once a month, also when a big report jumps over some", async () => {
  const s = db(), at = []; const add = async (n, now = day(5)) => { const r = await addTiles(s, [n, 0, 0], LIM, now); at.push(...r.crossed.filter(c => !c.spike).map(c => c.at)); return r.state.carto; };
  await add(499); assert.deepEqual(at, []); await add(1); assert.deepEqual(at, [50]); await add(100); assert.deepEqual(at, [50]);
  await add(100); assert.deepEqual(at, [50, 70]); let c = await add(149); assert.equal(c.low, false); c = await add(1); assert.deepEqual(at, [50, 70, 85]); assert.equal(c.low, true); assert.equal(c.off, false);
  c = await add(100); assert.deepEqual(at, [50, 70, 85, 95]); assert.equal(c.off, true); await add(500); assert.equal(at.length, 4);
  c = await add(1, day(1, 0, 1)); assert.equal(c.off, false, "a new month starts again"); assert.equal(c.used, 1); await add(700, day(1, 1, 1)); assert.deepEqual(at.slice(4), [70], "only the highest one");
  assert.deepEqual((await s.get("tiles")).prev, { m: "2027-01", n: [1450, 0, 0] });
});
test("the estimate has today, the month and a forecast from the first day counted", async () => {
  const s = db(); await addTiles(s, [100, 10, 5], LIM, day(11, 1)); const { state } = await addTiles(s, [50, 0, 0], LIM, day(12, 23));
  assert.equal(state.carto.today, 50); assert.equal(state.carto.used, 150); assert.equal(state.carto.pct, 15); assert.equal(state.esri.pct, 0.5); assert.equal(state.osm.used, 5); assert.equal(state.osm.limit, null);
  assert.ok(Math.abs(state.carto.forecast - (150 + 150 / (47 / 24) * (31 - 11 - 23 / 24))) < 1);
  const early = (await addTiles(db(), [100, 0, 0], LIM, day(1, 1))).state.carto.forecast; assert.ok(early < 3200, "an hour of use is not multiplied by 744");
});
test("only sums are stored: no location, address or identifier", async () => {
  const s = db(); await addTiles(s, [3, 2, 1], LIM, day(3)); assert.deepEqual([...s.m], [["tiles", { m: "2027-01", d: { 3: [3, 2, 1] }, told: {}, prev: null }]]);
});
test("a stopped provider gets no key, and the admin sees it", async () => {
  const env = { ESRI_API_KEY: "e", CARTO_API_KEY: "c" };
  assert.deepEqual(mapConfig(env), { off: ["Planespotters"], esriKey: "e", cartoKey: "c" }); assert.deepEqual(mapConfig(env, ["carto"]), { off: ["Planespotters"], esriKey: "e", cartoKey: "" }); assert.deepEqual(mapConfig(env, ["carto", "esri"]), { off: ["Planespotters"], esriKey: "", cartoKey: "" });
  const s = db(), { state, crossed } = await addTiles(s, [960, 0, 0], LIM, day(3)); assert.deepEqual(tileMode(state), { off: ["carto"], low: true });
  assert.deepEqual(tileMode(await tileState(s, LIM, day(4))), { off: ["carto"], low: true }); assert.deepEqual(tileMode(null), { off: [], low: false });
  assert.match(tileNotice(crossed[0]).title, /CARTO נעצרו/);
  const h = { via: {}, pushToday: {}, sourceToday: {}, lastRunAgeSec: 1, failStreak: 0 }, set = { pushOn: true, newSubs: true, feedbackOpen: true, aiCheck: true };
  assert.deepEqual(assess({ health: h, settings: set, subs: 0, max: 10, tiles: state }).problems, [{ code: "tiles_off_carto", level: "red" }]);
  assert.deepEqual(assess({ health: h, settings: set, subs: 0, max: 10, tiles: (await addTiles(db(), [0, 1450, 0], LIM, day(3))).state }).problems, [{ code: "tiles_esri", level: "yellow", n: 72 }]);
});
test("limits come from the server settings, and a bad value keeps the free allowance", () => {
  assert.deepEqual(tileLimits({}), { carto: 1e6, esri: 2e6 }); assert.deepEqual(tileLimits({ CARTO_TILES_MONTH: "5000000", ESRI_TILES_MONTH: "x" }), { carto: 5e6, esri: 2e6 }); assert.equal(tileLimits({ CARTO_TILES_MONTH: "0" }).carto, 1e6);
});
test("a report is whole numbers in range", () => {
  assert.deepEqual(readReport({ carto: 5, esri: 0, osm: 1 }), [5, 0, 1]); assert.deepEqual(readReport({ carto: 5 }), [5, 0, 0]);
  for (const b of [null, {}, { carto: 0 }, { carto: -5 }, { carto: 1.5 }, { carto: "5" }, { carto: 2001 }, { carto: 1e9 }, { carto: NaN }]) assert.equal(readReport(b), null, JSON.stringify(b));
  let ok = 0; for (let i = 0; i < 40; i++) if (allow("t-day", 100, 864e5, 1, 20)) ok++; assert.equal(ok, 5); assert.equal(allow("t-day", 100, 864e5, 864e5 + 1, 20), true);
});
test("an unusual day tells the admin once, and the real number from the provider's account can be set, which also brings it back", async () => {
  const s = db(); let r = await addTiles(s, [160, 0, 0], LIM, day(9)); assert.deepEqual(r.crossed.map(c => [c.k, c.spike]), [["carto", true]]); assert.match(tileNotice(r.crossed[0]).title, /שימוש חריג/);
  r = await addTiles(s, [200, 0, 0], LIM, day(10)); assert.equal(r.crossed.length, 0); r = await addTiles(s, [600, 0, 0], LIM, day(10)); assert.equal(r.state.carto.off, true);
  for (const [k, n] of [["osm", 1], ["evil", 1], ["carto", -1], ["carto", 1.5], ["carto", "5"], ["carto", NaN], ["__proto__", 1]]) assert.equal(await tileFix(s, k, n, LIM, day(10)), false, k + n);
  assert.equal(await tileFix(s, "carto", 520, LIM, day(10)), true); let c = (await tileState(s, LIM, day(10))).carto; assert.equal(c.used, 520); assert.equal(c.off, false);
  r = await addTiles(s, [50, 0, 0], LIM, day(11)); assert.equal(r.state.carto.used, 570); assert.equal(r.crossed.length, 0, "50% already passed"); r = await addTiles(s, [140, 0, 0], LIM, day(11)); assert.deepEqual(r.crossed.map(c => c.at), [70]);
  assert.equal((await tileState(s, LIM, day(1, 0, 1))).carto.used, 0, "a correction ends with its month");
});
// ---------- האפליקציה ----------
const read = f => readFileSync(new URL("../" + f, import.meta.url), "utf8"), code = read("tiles.js"), appJs = read("app.js");
function app(answer, { demo = false, layer = "terrain", src = "carto" } = {}) {
  const x = { sent: [], layers: [], notes: [], TILES: {}, win: {}, S: { layer } };
  const get = new Function("DEMO", "S", "TXT", "TILES", "LAYERS", "curLayer", "mapSrc", "anyKey", "note", "t", "setLayer", "fetch", "window", "document", "setTimeout", "setInterval", "let osmMode = false, tilesLow;" + code + "return k => k ? tilesLow : osmMode;")(demo, x.S, { he: {}, en: {} }, x.TILES, { terrain: {} }, null, () => src, () => globalThis.ESRI_KEY || globalThis.CARTO_KEY, k => x.notes.push(k), k => k, (...a) => x.layers.push(a),
    async (u, o) => { x.sent.push([u, JSON.parse(o.body)]); return answer(); }, x.win, { addEventListener() {} }, () => {}, () => {});
  const see = o => { for (const h in o) { const u = "https://" + h + "/{z}/{x}/{y}.png?key=fake"; x.TILES[u] = (x.TILES[u] || 0) + o[h]; } };
  return Object.assign(x, x.win.skyTiles, { osm: get, see });
}
const T = { "{s}.basemaps.cartocdn.com": 1, "static-map-tiles-api.arcgis.com": 1, "ibasemaps-api.arcgis.com": 1, "tile.openstreetmap.org": 1, "example.com": 7 };
test("app: every Leaflet tile layer is counted by its server from the first tile, small maps too", () => {
  const i = appJs.indexOf("const TILES = {};"), hook = appJs.slice(i, appJs.indexOf("\nlet base = null", i)); assert.ok(i > 0 && i < appJs.indexOf("\nconst map0 ="));
  let init; const TILES = new Function("L", hook + "return TILES;")({ TileLayer: { addInitHook: f => { init = f; } } });
  const layer = url => { const l = { _url: url, on: (e, f) => { l[e] = f; } }; init.call(l); return l; }, a = layer("https://{s}.basemaps.cartocdn.com/x/{z}/{x}/{y}.png?key=fake"), b = layer("https://tile.openstreetmap.org/{z}/{x}/{y}.png");
  a.tileloadstart(); a.tileloadstart(); b.tileloadstart(); assert.deepEqual(TILES, { [a._url]: 2, [b._url]: 1 });
  assert.match(appJs, /^setTimeout\(\(\)=>loadJs\("tiles\.js"\)/m, "also with data saver on");
});
test("app: only numbers per provider are sent", async () => {
  const x = app(() => new Response("{}")); await x.send(); assert.equal(x.sent.length, 0, "nothing to report");
  x.see(T); await x.send(); assert.deepEqual(x.sent, [["/api/tiles", { carto: 1, esri: 2, osm: 1 }]]); await x.send(); assert.equal(x.sent.length, 1);
  const d = app(() => new Response("{}"), { demo: true }); d.see(T); await d.send(); assert.equal(d.sent.length, 0);
});
test("app: a report that did not arrive is sent again, and a refused one is dropped", async () => {
  for (const [f, left] of [[() => { throw new Error("offline"); }, 1], [() => new Response("", { status: 503 }), 1], [() => new Response("", { status: 429 }), 1], [() => new Response("", { status: 400 }), 0]]) { const x = app(f); x.see(T); await x.send(); assert.equal(x.sum.carto, left); }
  const x = app(() => new Response("{}")); x.see({ "{s}.basemaps.cartocdn.com": 2500 }); await x.send(); assert.equal(x.sent[0][1].carto, 2000); await x.send(); assert.equal(x.sent[1][1].carto, 500);
});
test("app: at 85% the CARTO map changes to the saving mode, at 95% the provider is dropped without a reload", async () => {
  try {
    globalThis.ESRI_KEY = "e"; globalThis.CARTO_KEY = "c"; const x = app(() => new Response(JSON.stringify({ off: [], low: true }))); x.see(T); await x.send(); assert.equal(x.osm(1), true); assert.equal(x.layers.length, 1); x.apply({ off: [], low: true }); assert.equal(x.layers.length, 1, "once");
    const e = app(() => 0, { src: "esri" }); e.apply({ low: true }); assert.equal(e.layers.length, 0, "an Esri map is not redrawn");
    x.apply({ off: ["carto"], low: true }); assert.equal(globalThis.CARTO_KEY, ""); assert.equal(globalThis.ESRI_KEY, "e"); assert.equal(x.osm(), false); const n = x.layers.length; x.apply({ off: ["carto"], low: true }); assert.equal(x.layers.length, n);
    x.apply({ off: ["carto", "esri"], low: true }); assert.equal(x.osm(), true); assert.equal(x.notes.length, 0); for (const v of [null, {}, { off: "carto" }]) x.apply(v);
    const s = app(() => 0, { layer: "sat" }); s.apply({ off: ["esri"] }); s.apply({ off: ["esri"] }); assert.deepEqual(s.notes, ["satStop"], "whoever chose satellite is told why, once");
  } finally { globalThis.ESRI_KEY = globalThis.CARTO_KEY = ""; }
});
