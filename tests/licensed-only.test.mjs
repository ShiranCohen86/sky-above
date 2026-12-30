// MKT-15: מתג אחד (config.js) מכבה כל מקור שאין לנו אישור אליו, בשרת ובאפליקציה, והאפליקציה נשארת שלמה
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { planesCached, clearPlanesCache } from "../lib/flights.mjs";
import { handleApi } from "../lib/api.mjs";
import { route } from "../lib/route.mjs";
import { photoFor } from "../lib/photo.mjs";
import { fetchWeather } from "../lib/weather.mjs";
const read = f => readFile(new URL("../" + f, import.meta.url), "utf8");
const app = await read("app.js"), cut = (a, b) => app.slice(app.indexOf(a), app.indexOf(b, app.indexOf(a)));
const off = async (fn, key = "") => { globalThis.LICENSED_ONLY = true; globalThis.ESRI_KEY = key; try { return await fn(); } finally { globalThis.LICENSED_ONLY = false; globalThis.ESRI_KEY = ""; clearPlanesCache(); } };
const BLOCKED = /adsb\.fi|adsbdb|planespotters|plnspttrs|open-meteo|opensky|openstreetmap|opentopomap/;
const net = () => { const urls = []; return { urls, f: async u => { urls.push(String(u)); return new Response(JSON.stringify({ ac: [{ hex: "abc123", lat: 32, lon: 34.8, alt_baro: 9000, gs: 400, track: 90, seen_pos: 1 }] }), { status: 200 }); } }; };
const get = (p, f) => handleApi(new Request("https://x.example" + p, { headers: { "CF-Connecting-IP": "10.0.7." + Math.ceil(Math.random() * 250) } }), { FLYITALYADSB_API_KEY: "k", PLANES_API: "https://backup.example/api" }, { cache: null, fetcher: f });

test("the switch is off in the shipped config, and an approved source comes back by deleting its name", async () => {
  const g = {}; new Function("globalThis", "with (globalThis) {" + await read("config.js") + "}")(g);
  assert.equal(g.LICENSED_ONLY, false); assert.equal(g.srcOff("adsb.fi"), false);
  g.LICENSED_ONLY = true; for (const n of ["adsb.fi", "adsbdb", "Planespotters", "Open-Meteo", "Esri"]) assert.equal(g.srcOff(n), true, n);
  for (const n of ["adsb.lol", "FlyItalyADSB", "CelesTrak", "data.gov.il"]) assert.equal(g.srcOff(n), false, n);
  g.NEEDS_OK = g.NEEDS_OK.filter(n => n !== "adsbdb"); assert.equal(g.srcOff("adsbdb"), false);
  g.ESRI_KEY = "k"; assert.equal(g.srcOff("Esri"), false);
});
test("server: planes keep coming from allowed sources only, also through the backup exit", () => off(async () => {
  const a = net(), r = await get("/api/planes?lat=32&lon=34.8", a.f), j = await r.json();
  assert.equal(r.status, 200); assert.equal(j.ac.length, 1); assert.deepEqual(j.sources, ["FlyItalyADSB"]);
  const b = net(), down = async u => { b.urls.push(String(u)); return new Response("", { status: 500 }); };
  clearPlanesCache(); await planesCached(31, 34, { sources: ["adsb.fi", "adsb.lol", "FlyItalyADSB"], flyKey: "k", fallback: "https://backup.example/api", fetcher: down });
  assert.ok(b.urls.some(u => u.startsWith("https://backup.example")));
  for (const u of [...a.urls, ...b.urls]) { assert.doesNotMatch(u, BLOCKED); assert.doesNotMatch(u, /src=(both|[^&]*\bfi\b)/); }
}));
test("server: routes, photos and weather answer empty without calling anyone", () => off(async () => {
  const n = net();
  assert.equal(await route("ELY315", n.f), null); assert.equal(await photoFor("abc123", n.f), null); assert.deepEqual(await fetchWeather(32, 34.8, n.f), { ok: false });
  assert.deepEqual(await (await get("/api/route?call=ELY315", n.f)).json(), { route: null });
  assert.deepEqual(await (await get("/api/weather?lat=32&lon=34.8", n.f)).json(), { ok: false });
  assert.deepEqual(n.urls, []);
}));
test("server: the trail address of old versions answers empty and calls nobody, switch or no switch", async () => {
  const n = net(); assert.deepEqual(await (await get("/api/track?hex=abc123", n.f)).json(), { track: null }); assert.deepEqual(n.urls, []);
});

const layerRun = id => { const made = [], els = {}; // מפעיל את setLayer האמיתי
  const L = { tileLayer: (u, o) => { made.push([u, o]); return { addTo() { return this; }, on() {} }; }, layerGroup: () => ({ addTo() { return this; }, on() {} }) };
  const el = i => els[i] ||= { children: [], innerHTML: "" };
  new Function("L", "map", "$", "S", "save", "esc", "t", "let base = null, over = null, srcList = [], curLayer = null; const autoTried = new Set();" + cut("const ESRI =", "let booted;") + cut("const SOURCES=", "\n") + "\n" + cut("function setLayer(", "const PANELS") + `setLayer("${id}");`)(L, { removeLayer() {} }, el, {}, () => {}, x => x, k => k);
  return { made, els }; };
test("map: every layer comes from Esri; with the switch on there are no tiles until there is a key", async () => {
  for (const id of ["terrain", "street", "sat", "dark"]) { const { made } = layerRun(id); assert.ok(made.length); for (const [u] of made) assert.match(u, /^https:\/\/server\.arcgisonline\.com\//); }
  await off(() => { const { made, els } = layerRun("terrain"); assert.deepEqual(made, []); assert.equal(els["layers-btn"].hidden, true);
    const txt = els.infobox.innerHTML.replace(/<[^>]+>/g, ""); assert.doesNotMatch(txt, /Esri|adsb\.fi/); assert.match(txt, /^adsb\.lol/); });
  await off(() => { for (const id of ["terrain", "street", "sat", "dark"]) { const { made, els } = layerRun(id); assert.ok(made.length); assert.equal(els["layers-btn"].hidden, false);
    for (const [u, o] of made) { assert.match(u, /^https:\/\/(static-map-tiles-api|ibasemaps-api)\.arcgis\.com\/arcgis\/.*\?token=KEY$/); assert.equal(o.tileSize === 512, u.includes("static-map")); } } }, "KEY");
});
test("a layer that was removed falls back to the default map", () => {
  assert.ok(layerRun("topo").made[0][0].includes("World_Topo_Map"));
});
test("card: no photo request, and a drawing of the model instead", () => off(() => {
  const calls = []; new Function("DEMO", "more", cut("\nfunction loadPhoto(", "\n}\n") + "\n}\n" + 'loadPhoto("abc123");')(false, async () => { calls.push("photo"); });
  assert.deepEqual(calls, []);
  const box = { dataset: {}, innerHTML: "" };
  new Function("$", "EXTRA", "picked", "planes", "planeShape", "SELECTED_COLOR", "esc", "label", "t", cut("function drawExtra()", "function unpick()") + "drawExtra();")(() => ({ querySelector: () => box }), new Map(), "abc123", new Map([["abc123", {}]]), () => "<path d='M0 0'/>", "#f00", x => x, () => "", k => k);
  assert.match(box.innerHTML, /<svg[^>]*>.*<path/);
}));
test("card: a flight with no known route is remembered as unknown, and a new flight number asks again", async () => {
  const x = { photoAt: 0, routeAt: 0, route: null }, p = { call: "ELY315" }; let answer = { route: null }, draws = 0;
  const load = new Function("planes", "extraGet", "DEMO", "S", "picked", "drawExtra", "drawSheet", "drawTrackSoon", "loadPhoto", "API_URL", "fetch", "let trailDirty;" + cut("function loadExtra(", "function drawExtra()") + "return loadExtra;")(new Map([["abc123", p]]), () => x, false, {}, "abc123", () => {}, () => { draws++; }, () => {}, () => {}, "/api", async () => ({ ok: true, json: async () => answer }));
  const tick = () => new Promise(r => setTimeout(r));
  load("abc123"); await tick(); assert.equal(x.noRoute, true); assert.equal(draws, 1);
  answer = { route: { from: { iata: "TLV" }, to: { iata: "LHR" } } }; p.call = "ELY316"; load("abc123"); assert.equal(x.noRoute, false); await tick(); assert.equal(x.route.to.iata, "LHR"); assert.equal(x.noRoute, false);
});
test("trail: a plane that drops out for a moment keeps the points the app collected", () => {
  const ctx = { planes: new Map(), ghost: new Map(), sosFirst: new Map(), EXTRA: new Map(), picked: null, map: { removeLayer() {} } };
  const drop = new Function(...Object.keys(ctx), cut("function dropOld(", "function ingest(") + "return dropOld;")(...Object.values(ctx)), pts = [[32, 34, 900], [32.1, 34, 950]];
  ctx.planes.set("a1", { hex: "a1", seen: 0, trail: pts }); ctx.planes.set("b2", { hex: "b2", seen: 0, trail: pts, down: 1 }); drop(1e6, 2e4);
  assert.deepEqual(ctx.ghost.get("a1")?.[4], pts); assert.equal(ctx.ghost.has("b2"), false, "a landed plane starts a new trail");
  const back = new Function("ghost", "planes", "a", "now", "let p;" + cut(" if (!p) { const g = ghost.get(a.hex)", "\n") + "return p;");
  assert.deepEqual(back(ctx.ghost, new Map(), { hex: "a1" }, 1e6 + 6e4).trail, pts); assert.equal(back(ctx.ghost, new Map(), { hex: "a1" }, 1e6 + 6e5).trail, undefined);
});
test("sources and privacy pages list only what is in use", async () => {
  const page = async (files, lang) => { const els = {}, el = id => els[id] ||= { innerHTML: "", textContent: "" };
    for (const f of files) new Function("document", await read(f))({ title: "", documentElement: { lang }, getElementById: el, querySelector: () => ({ setAttribute() {} }) }); return Object.values(els).map(e => e.innerHTML).join(); };
  for (const lang of ["he", "en"]) for (const files of [["sources.js"], ["privacy.js", "privacy-card.js"]]) {
    assert.match(await page(files, lang), /adsb\.fi/);
    const out = await off(() => page(files, lang)); assert.doesNotMatch(out, /adsb\.fi|adsbdb|Planespotters|Open-Meteo|Esri/); assert.match(out, /adsb\.lol/); assert.match(out, /FlyItalyADSB/);
  }
});
test("card: route progress and time left", () => { // עבר לכאן מ-track.test.mjs
  const routeProgress = new Function("distKm", cut("function routeProgress(", "function drawSheet(") + "return routeProgress;")((a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) * 100);
  const r = routeProgress([0, 0], [0, 10], [0, 2.5], 500); assert.equal(r.pct, 25); assert.equal(r.leftKm, 750); assert.equal(Math.round(r.etaSec), 5400);
  assert.equal(routeProgress([0, 0], [0, 10], [0, 2.5], 10).etaSec, null);
});
test("status: one allowed live source is not called a partial answer", async () => {
  const ask = sources => new Function("API_URL", "PUSH_URL", "fetch", "drawInfo", "cleanRecord", "let srcList = [];" + cut("const SOURCES=", "\n") + "\nconst srcOk = {};" + cut("const anySignal", "async function fetchLive(") + "return fetchServer(32, 34.8);")
    ("/api", null, async () => new Response(JSON.stringify({ ac: [], sources, failed: [], now: Date.now() })), () => {}, x => x);
  assert.equal((await ask(["FlyItalyADSB"])).partial, true); assert.equal((await ask(["adsb.fi", "FlyItalyADSB"])).partial, false);
  await off(async () => assert.equal((await ask(["FlyItalyADSB"])).partial, false));
});
