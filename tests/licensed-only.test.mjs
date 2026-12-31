// MKT-15: מתג אחד (config.js) מכבה כל מקור שאין לנו אישור אליו, בשרת ובאפליקציה, והאפליקציה נשארת שלמה
import test from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { planesCached, clearPlanesCache } from "../lib/flights.mjs";
import { handleApi } from "../lib/api.mjs";
import { route } from "../lib/route.mjs";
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
test("server: routes and weather answer empty without calling anyone", () => off(async () => {
  const n = net();
  assert.equal(await route("ELY315", n.f), null); assert.deepEqual(await fetchWeather(32, 34.8, n.f), { ok: false });
  assert.deepEqual(await (await get("/api/route?call=ELY315", n.f)).json(), { route: null });
  assert.deepEqual(await (await get("/api/weather?lat=32&lon=34.8", n.f)).json(), { ok: false });
  assert.deepEqual(n.urls, []);
}));
test("server: the trail address of old versions answers empty and calls nobody, switch or no switch", async () => {
  const n = net(); assert.deepEqual(await (await get("/api/track?hex=abc123", n.f)).json(), { track: null }); assert.deepEqual(n.urls, []);
});

const layerRun = id => { const made = [], els = {}; // מפעיל את setLayer האמיתי
  const L = { tileLayer: (u, o) => { made.push([u, o]); return { options: o, addTo() { return this; }, on() {} }; }, layerGroup: () => ({ addTo() { return this; }, on() {} }) };
  const el = i => els[i] ||= { children: [], innerHTML: "" };
  new Function("L", "map", "$", "S", "save", "esc", "t", "let base = null, over = null, srcList = [], curLayer = null; const autoTried = new Set(), mapOk = () => autoTried.clear();" + cut("const HERE =", "let booted;") + cut("const SOURCES=", "\n") + "\n" + cut("function setLayer(", "const PANELS") + `setLayer("${id}");`)(L, { removeLayer() {} }, el, {}, () => {}, x => x, k => k);
  return { made, els }; };
test("map: without a key every layer is the OSM fallback, never Esri without a token; with a key, Esri token tiles", async () => {
  for (const id of ["terrain", "street", "sat", "dark"]) { const { made } = layerRun(id); assert.equal(made.length, 1); assert.match(made[0][0], /^https:\/\/tile\.openstreetmap\.org\//); }
  await off(() => { const { made, els } = layerRun("terrain"); assert.match(made[0][0], /tile\.openstreetmap/); assert.equal(els["layers-btn"].hidden, false);
    const txt = els.infobox.innerHTML.replace(/<[^>]+>/g, ""); assert.doesNotMatch(txt, /Powered by Esri|adsb\.fi/); assert.match(txt, /^© OpenStreetMap/); });
  await off(() => { for (const id of ["terrain", "street", "sat", "dark"]) { const { made, els } = layerRun(id); assert.ok(made.length); assert.equal(els["layers-btn"].hidden, false);
    for (const [u, o] of made) { assert.match(u, /^https:\/\/(static-map-tiles-api|ibasemaps-api)\.arcgis\.com\/arcgis\/.*\?token=KEY$/); assert.equal(o.tileSize === 512, u.includes("static-map")); } } }, "KEY");
});
test("a layer that was removed falls back to the default map", () => {
  assert.match(layerRun("topo").made[0][0], /tile\.openstreetmap/); // בלי מפתח גם ברירת המחדל היא OSM
});
test("card: no photo request, and a drawing of the model instead", () => off(() => {
  const calls = []; new Function("DEMO", "extra", "extraGet", cut("\nfunction loadPhoto(", "\n}\n") + "\n}\n" + 'loadPhoto("abc123");')(false, async () => { calls.push("photo"); }, () => ({ photoAt: 0 }));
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
  const T = 1e7; ctx.planes.set("a1", { hex: "a1", call: "ELY1", seen: T - 3e4, trail: pts }); ctx.planes.set("b2", { hex: "b2", seen: T - 3e4, trail: pts, down: 1 }); drop(T, 2e4);
  assert.equal(ctx.ghost.get("a1")?.[4][0], pts); assert.equal(ctx.ghost.has("b2"), false, "a landed plane starts a new trail");
  const back = (now, call = "ELY1") => new Function("ghost", "planes", "a", "now", "call", "let p;" + cut(" if (!p) { const g = ghost.get(a.hex)", "\n") + "return p;")(new Map([["a1", [...ctx.ghost.get("a1")]]]), new Map(), { hex: "a1" }, now, call).trail;
  assert.equal(back(T + 6e4), pts); assert.equal(back(T + 6e4, "ELY2"), undefined, "another flight"); assert.equal(back(T + 6e5), undefined, "too long ago");
  ctx.planes.set("c3", { hex: "c3", call: "ELY1", seen: T - 72e5, trail: pts }); drop(T, 2e4); ctx.ghost.set("a1", ctx.ghost.get("c3")); assert.equal(back(T + 6e4), undefined, "the phone slept: measured from the last report, not from the removal");
});
test("sources and privacy pages list only what is in use, and ask about the map keys where the map asks", async () => {
  const page = async (files, lang, answer) => { const els = {}, asked = [], el = id => els[id] ||= { innerHTML: "", textContent: "" };
    for (const f of files) new Function("document", "fetch", await read(f))({ title: "", documentElement: { lang }, getElementById: el, querySelector: () => ({ setAttribute() {} }) }, async u => { asked.push(u); return answer(); });
    await new Promise(r => setTimeout(r)); return { out: [...Object.values(els).map(e => e.innerHTML).join().matchAll(/<bdi>(.*?)<\/bdi>/g)].map(m => m[1]).join(), asked }; }; // רק שמות הספקים, לא ההסברים
  const cfg = j => () => new Response(JSON.stringify(j)), keep = [globalThis.ESRI_KEY, globalThis.CARTO_KEY];
  for (const lang of ["he", "en"]) for (const files of [["sources.js"], ["privacy.js", "privacy-card.js"]]) {
    const on = await page(files, lang, cfg({})); assert.match(on.out, /adsb\.fi/); assert.match(on.out, /Esri/); assert.equal(on.asked.length, 0, "no request while the switch is off");
    const get = answer => off(async () => { try { return await page(files, lang, answer); } finally { [globalThis.ESRI_KEY, globalThis.CARTO_KEY] = keep; } });
    const no = await get(cfg({ esriKey: "", cartoKey: "" })); assert.doesNotMatch(no.out, /adsb\.fi|adsbdb|Planespotters|Open-Meteo|Esri|CARTO/); assert.match(no.out, /adsb\.lol/); assert.match(no.out, /FlyItalyADSB/); assert.deepEqual(no.asked, ["/api/map-config"]);
    const yes = await get(cfg({ esriKey: "FAKE", cartoKey: "" })); assert.match(yes.out, /Esri/); assert.doesNotMatch(yes.out, /CARTO|FAKE/);
    for (const bad of [() => { throw new Error("offline"); }, () => new Response("", { status: 503 })]) { const r = await get(bad); assert.match(r.out, /Esri/, "not sure: the credit stays"); assert.doesNotMatch(r.out, /adsb\.fi/); }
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
test("card: a late answer for the previous flight number is ignored", async () => {
  const x = { photoAt: 0, routeAt: 0, route: null }, p = { call: "ELY1" }, wait = {};
  const load = new Function("planes", "extraGet", "DEMO", "S", "picked", "drawExtra", "drawSheet", "drawTrackSoon", "loadPhoto", "API_URL", "fetch", "let trailDirty;" + cut("function loadExtra(", "function drawExtra()") + "return loadExtra;")(new Map([["abc123", p]]), () => x, false, {}, "", () => {}, () => {}, () => {}, () => {}, "/api", u => new Promise(r => { wait[u.split("call=")[1]] = route => r({ ok: true, json: async () => ({ route }) }); }));
  const tick = () => new Promise(r => setTimeout(r)); load("abc123"); p.call = "ELY2"; load("abc123");
  wait.ELY2({ from: {}, to: { iata: "LHR" } }); await tick(); wait.ELY1({ from: {}, to: { iata: "JFK" } }); await tick(); assert.equal(x.route.to.iata, "LHR");
  x.route = null; x.routeAt = 0; load("abc123"); p.call = "ELY3"; load("abc123"); wait.ELY2(null); await tick(); assert.equal(x.noRoute, false);
});
test("the small maps (my flights, heat map) go through the same switch", async () => {
  for (const f of (await readdir(new URL("../", import.meta.url))).filter(f => f.endsWith(".js"))) {
    let s = await read(f); if (f === "app.js") s = s.replace(cut("function tiles(", "\n}\n"), ""); assert.doesNotMatch(s, /L\.tileLayer/, f + " must use tiles()");
  }
  const i3 = await read("ideas3.js"), fn = i3.slice(i3.indexOf("function smallMap("), i3.indexOf("// ייצוא היומן"));
  const run = () => { const made = [], lay = () => ({ addTo() { return this; }, on() { return this; }, bindTooltip() {} }), L = { map: () => ({ setView() {}, fitBounds() {} }), tileLayer: (u, o) => { made.push([u, o]); return lay(); }, layerGroup: lay };
    new Function("L", "S", "mine", cut("const HERE =", "let booted;") + fn + "drawMap({ querySelector: () => ({}) });")(L, { layer: "terrain" }, () => []); return made; };
  assert.match(run()[0][0], /tile\.openstreetmap/); assert.match(run()[0][1].attribution, /OpenStreetMap/);
  await off(() => assert.match(run()[0][0], /tile\.openstreetmap/)); await off(() => assert.match(run()[0][0], /token=KEY$/), "KEY");
});
test("map: when every layer fails it goes back to the chosen one, says so once and retries", async () => {
  const notes = [], timers = new Map(), S = { layer: "dark" }, ref = {}, nav = { onLine: true }, wins = {}; let live = null, now = 1e9, id = 0, built = 0;
  const layer = (u, options) => { const h = {}, l = { u, h, options, addTo() { if (!/Reference/.test(u)) { live = l; built++; } return l; }, on(e, f) { h[e] = f; return l; } }; return l; };
  const ex = await read("extra.js"), note = new Function("navigator", "note", "t", "clock", ex.slice(ex.indexOf("var mapDown"), ex.indexOf("// מחיקת כל")) + "return () => mapNote(clock());")(nav, k => notes.push(k), k => k, () => now);
  const go = new Function("L", "map", "$", "S", "save", "esc", "t", "navigator", "extra", "mapNote", "setTimeout", "clearTimeout", "addEventListener", "queueMicrotask", "let base = null, over = null, srcList = [], curLayer = null;" + cut("const autoTried =", "function setLayer(") + cut("const HERE =", "let booted;") + cut("const SOURCES=", "\n") + "\n" + cut("function setLayer(", "const PANELS") + "return setLayer;")
    ({ tileLayer: layer, layerGroup: layer }, { removeLayer() {} }, i => ref[i] ||= { children: [] }, S, () => {}, x => x, k => k, nav, async () => {}, note, f => { timers.set(++id, f); return id; }, i => timers.delete(i), (e, f) => { wins[e] = f; }, f => f());
  const settle = () => new Promise(r => setTimeout(r)), tick = async () => { const f = [...timers.values()][0]; timers.clear(); now += 6e4; f(); };
  const failAll = async cached => { for (let i = 0; i < 60; i++) { if (cached && i < 2) live.h.tileload(); live.h.tileerror(); } await settle(); };
  go("dark"); await failAll(); assert.deepEqual(notes, ["tilesFail"]); assert.equal(timers.size, 1); assert.match(live.u, /tile\.openstreetmap/, "OSM fallback at once");
  for (let i = 0; i < 5; i++) { await tick(); assert.match(live.u, /tile\.openstreetmap/); await failAll(true); assert.equal(timers.size, 1, "still retrying"); }
  assert.equal(notes.length, 1, "one message per outage, also when some tiles are cached"); assert.equal(S.layer, "dark");
  go("street"); assert.equal(timers.size, 0, "a choice by the user cancels the retry"); const b = built; wins.online(); assert.equal(built, b, "a working map is left alone");
  now += 36e5; nav.onLine = false; await failAll(); assert.equal(notes.length, 1, "no message without a network");
  nav.onLine = true; wins.online(); assert.equal(built > b, true, "tries again as soon as the network is back"); await failAll(); assert.equal(notes.length, 2, "and explains when the map is still down");
});
test("after an update an old copy of a lazy file cannot break deletion or photos", async () => {
  const [ex, more, sw] = await Promise.all(["extra.js", "more.js", "sw.js"].map(read));
  for (const f of ["wipeData", "fetchPhoto", "mapNote"]) { assert.match(ex, new RegExp("\\nfunction " + f + "\\(|\\nasync function " + f + "\\(")); assert.ok(!more.includes("function " + f), f + " is not in a file older versions already cached"); }
  assert.match(app, /await extra\(\); await wipeData\(\)/); assert.match(app, /extra\(\)\.then\(\(\) => fetchPhoto/); assert.match(sw, /LAZY = new Set\(\["more\.js", "extra\.js"/);
});
