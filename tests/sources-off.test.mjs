// SRC-off-everywhere: מקור שכובה בשרת (SOURCES_OFF) לא מקבל פניות, גם מאפליקציה שכבר פתוחה
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { offList, useOff, SOURCES_ALL } from "../lib/licensed.mjs";
import { mapConfig } from "../lib/mapconfig.mjs";
import { handleApi } from "../lib/api.mjs";
import { planesCached, clearPlanesCache } from "../lib/flights.mjs";
import { refreshTle } from "../lib/tle.mjs";
import { tlvBoard } from "../lib/tlv.mjs";
import { route } from "../lib/route.mjs";
import { fetchWeather } from "../lib/weather.mjs";
const read = f => readFileSync(new URL("../" + f, import.meta.url), "utf8"), app = read("app.js"), ui8 = read("ui8.js"), cut = (s, a, b) => { const i = s.indexOf(a), j = s.indexOf(b, i); assert.ok(i >= 0 && j > i, a); return s.slice(i, j); };
const withOff = async (names, fn) => { useOff({ SOURCES_OFF: names }); clearPlanesCache(); try { return await fn(); } finally { useOff({}); clearPlanesCache(); } };
const net = () => { const urls = []; return { urls, f: async u => { urls.push(String(u)); return new Response(JSON.stringify({ ac: [{ hex: "abc123", lat: 32, lon: 34.8, alt_baro: 9000, gs: 400, track: 90, seen_pos: 1 }] })); } }; };
const get = (p, f, deps = {}) => handleApi(new Request("https://x.example" + p, { headers: { "CF-Connecting-IP": "10.9.7." + Math.ceil(Math.random() * 250) } }), { FLYITALYADSB_API_KEY: "k", PLANES_API: "https://backup.example/api" }, { cache: null, fetcher: f, ...deps });

test("names: any letter case, a wrong name turns nothing off and is reported", () => {
  assert.deepEqual(offList({ SOURCES_OFF: " planespotters, OPEN-METEO,,adsbd b, Esri,esri" }), { off: ["Planespotters", "Open-Meteo", "Esri"], unknown: ["adsbd b"] });
  for (const e of [{}, null, { SOURCES_OFF: "" }]) assert.deepEqual(offList(e), { off: [], unknown: [] });
});
test("server: one source off is not called, also through the backup exit, and the others go on", async () => {
  const ask = async off => withOff(off, async () => { const n = net(); await planesCached(31, 34, { sources: ["adsb.fi", "adsb.lol", "FlyItalyADSB"], flyKey: "k", fallback: "https://backup.example/api", fetcher: async u => { n.urls.push(String(u)); return new Response("", { status: 500 }); } }); return n.urls.join(" "); });
  const all = await ask(""); for (const h of [/adsb\.fi/, /adsb\.lol/, /flyitalyadsb/]) assert.match(all, h);
  const fi = await ask("adsb.fi"); assert.doesNotMatch(fi, /adsb\.fi|src=(both|[^& ]*\bfi\b)/); assert.match(fi, /adsb\.lol/);
  const lol = await ask("adsb.lol"); assert.doesNotMatch(lol, /adsb\.lol|src=(both|[^& ]*\blol\b)/); assert.match(lol, /adsb\.fi/);
  const fly = await ask("FlyItalyADSB"); assert.doesNotMatch(fly, /flyitalyadsb|src=[^& ]*\bfly\b/); assert.match(fly, /adsb\.fi/);
});
test("server: route, weather, flight board and space station: nobody is called, and the app gets its usual no-data answer", () => withOff("adsbdb,Open-Meteo,data.gov.il,CelesTrak", async () => {
  const n = net(); let turns = 0, read = 0;
  assert.equal(await route("ELY315", n.f), null); assert.deepEqual(await fetchWeather(32, 34.8, n.f), { ok: false }); await assert.rejects(tlvBoard("A", Date.now(), n.f));
  assert.equal(await refreshTle({ turn: async () => (turns++, true), done: async () => {}, put: async () => {} }, n.f), null); assert.equal(turns, 0);
  assert.equal((await get("/api/tlv?dir=A", n.f)).status, 502); assert.equal((await get("/api/iss", n.f, { tle: { get: async () => { read++; return { at: Date.now(), l1: "1", l2: "2" }; } } })).status, 502);
  assert.deepEqual(n.urls, []); assert.equal(read, 0);
}));
test("server: a map provider that is off gets no key, also for old versions, and the list goes to the app", () => {
  assert.deepEqual(mapConfig({ ESRI_API_KEY: "e", CARTO_API_KEY: "c", SOURCES_OFF: "carto, Planespotters" }), { off: ["CARTO", "Planespotters"], esriKey: "e", cartoKey: "" });
  const w = read("worker/src/index.js"); assert.equal(w.match(/useOff\(env\);/g).length, 3, "every request, the scheduled run and the hub");
});
test("app: the list is read at opening, kept for the next one, and OpenStreetMap is not asked when it is off", async () => {
  const saved = {}, g = { ESRI_KEY: "", CARTO_KEY: "" }; globalThis.SRC_OFF = [];
  const load = new Function("globalThis", "fetch", "AbortSignal", "store", "anyKey", "setLayer", "S", "let esriAsked = false, tilesLow, osmMode, curLayer;" + cut(app, "async function loadEsriKey()", "\nglobalThis.addEventListener") + "return loadEsriKey;"), drawn = [];
  const run = body => load(g, async () => new Response(JSON.stringify(body)), {}, { set: (k, v) => { saved[k] = v; } }, () => 0, () => drawn.push(1), {})();
  try { await run({ off: ["OpenStreetMap"] }); assert.deepEqual(saved["sky-off"], ["OpenStreetMap"]); assert.deepEqual(globalThis.SRC_OFF, ["OpenStreetMap"]);
    assert.equal(drawn.length, 1, "drawn again although no provider gave a key"); await run({}); assert.deepEqual(globalThis.SRC_OFF, ["OpenStreetMap"], "an old server: nothing changes"); assert.equal(drawn.length, 1);
    const made = []; new Function("L", cut(app, "const HERE =", "let booted;") + 'tiles(LAYERS.terrain);')({ Util: { emptyImageUrl: "EMPTY" }, tileLayer: u => { made.push(u); } }); assert.deepEqual(made, ["EMPTY"], "an empty picture that loads, so it is not counted as a map failure");
  } finally { globalThis.SRC_OFF = []; }
  const line = app.split("\n").find(l => l.startsWith("globalThis.SRC_OFF =")); for (const [bad, want] of [[{}, false], ["x", false], [["Esri"], true]]) { const g2 = {}; new Function("globalThis", "store", line)(g2, { get: () => bad }); assert.equal(g2.SRC_OFF.includes("Esri"), want); }
});
function open(answer) { // אפליקציה פתוחה: מריץ את הבדיקה של ui8 עצמה
  let now = 1e9, asked = 0; const doc = { hidden: false, addEventListener(_, f) { doc.back = f; } }, saved = {}, log = [], notes = [], w = { srcOff: n => w.SRC_OFF.includes(n), SRC_OFF: [], ESRI_KEY: "e", CARTO_KEY: "c" };
  new Function("window", "safe", "DEMO", "document", "Date", "fetch", "AbortSignal", "store", "S", "anyKey", "setLayer", "drawExtra", "setInterval", "extra", "mapNote", "mapSrc", "setTimeout", "let osmMode, carto, tilesLow; const lowNote = () => {};" + cut(ui8, "  let srcAt = ", "  const moveOld")).call(null, w, f => f, false, doc, { now: () => now }, async () => { asked++; return answer(); }, {}, { set: (k, v) => { saved[k] = v; } }, { layer: "sat" }, () => w.ESRI_KEY || w.CARTO_KEY, id => log.push(id), () => log.push("card"), () => {}, async () => {}, () => notes.push(1), () => w.ESRI_KEY || w.CARTO_KEY ? "esri" : "osm", () => {});
  return { w, saved, log, notes, doc, asked: () => asked, later: async ms => { now += ms; await doc.back(); } };
}
test("an app that stays open: on return the source stops, comes back later, and a short trip or a failure changes nothing", async () => {
  let body = { off: ["CARTO", "Planespotters"], esriKey: "e", cartoKey: "" }; const a = open(() => new Response(JSON.stringify(body)));
  await a.later(6e4); assert.equal(a.asked(), 0); await a.later(3e5); assert.deepEqual([a.w.SRC_OFF, a.saved["sky-off"], a.w.CARTO_KEY, a.w.ESRI_KEY, a.log], [body.off, body.off, "", "e", ["sat", "card"]]);
  await a.later(3e5); assert.equal(a.log.length, 2, "same list: the map is not redrawn");
  body = { off: [], esriKey: "e", cartoKey: "c2" }; await a.later(3e5); assert.deepEqual([a.w.SRC_OFF, a.w.CARTO_KEY], [[], "c2"]);
  for (const bad of [() => { throw new Error("offline"); }, () => new Response("", { status: 500 }), () => new Response("<html>"), () => new Response("{}")]) { const b = open(bad); await b.later(3e5); assert.deepEqual([b.w.SRC_OFF, b.log], [[], []]); }
  const q = open(() => new Response(JSON.stringify({ off: ["Esri"], esriKey: "", cartoKey: "" }))); await q.later(3e5); assert.deepEqual([q.w.ESRI_KEY, q.w.CARTO_KEY], ["", ""], "a provider the quota guard stopped does not come back through the old key");
  const s = open(() => new Response(JSON.stringify({ off: [], esriKey: "e", cartoKey: "" }))); await s.later(3e5); assert.deepEqual([s.w.CARTO_KEY, s.log.length], ["", 2], "stopped by the quota alone");
  const h = open(() => new Response("{}")); h.doc.hidden = true; await h.later(3e5); assert.equal(h.asked(), 0);
});
test("card: a photo that was already loaded is not shown after the source is off", () => {
  const draw = off => { globalThis.SRC_OFF = off; const box = { dataset: {}, innerHTML: "" };
    try { new Function("$", "EXTRA", "picked", "planes", "planeShape", "SELECTED_COLOR", "esc", "label", "t", cut(app, "function drawExtra()", "function unpick()") + "drawExtra();")(() => ({ querySelector: () => box }), new Map([["a", { photo: { src: "https://t.plnspttrs.net/1.jpg", link: "l", by: "b" } }]]), "a", new Map([["a", {}]]), () => "<path/>", "#f00", x => x, () => "", k => k); } finally { globalThis.SRC_OFF = []; } return box.innerHTML; };
  assert.match(draw([]), /plnspttrs/); assert.doesNotMatch(draw(["Planespotters"]), /plnspttrs/); assert.match(draw(["Planespotters"]), /<svg/);
});
test("sources and privacy pages drop a source that is off, every one of them", async () => {
  for (const files of [["sources.js"], ["privacy.js", "privacy-card.js"]]) { const els = {}, keep = [globalThis.ESRI_KEY, globalThis.CARTO_KEY], el = id => els[id] ||= { innerHTML: "", textContent: "" };
    try { for (const f of files) new Function("document", "fetch", read(f))({ title: "", documentElement: { lang: "he" }, getElementById: el, querySelector: () => ({ setAttribute() {} }) }, async () => new Response(JSON.stringify({ off: SOURCES_ALL.filter(n => n !== "adsb.lol") })));
      await new Promise(r => setTimeout(r)); const names = [...Object.values(els).map(e => e.innerHTML).join().matchAll(/<bdi>(.*?)<\/bdi>/g)].map(m => m[1]).join(); assert.match(names, /adsb\.lol/);
      for (const n of SOURCES_ALL) if (n !== "adsb.lol") assert.ok(!names.includes(n), n + " in " + files);
    } finally { [globalThis.ESRI_KEY, globalThis.CARTO_KEY] = keep; globalThis.SRC_OFF = []; } }
});
test("no map provider left: the app says so, and only then", async () => {
  const a = open(() => new Response(JSON.stringify({ off: ["Esri", "CARTO", "OpenStreetMap"], esriKey: "", cartoKey: "" }))); await a.later(3e5); assert.equal(a.notes.length, 1);
  const b = open(() => new Response(JSON.stringify({ off: ["OpenStreetMap"], esriKey: "e", cartoKey: "c" }))); await b.later(3e5); assert.equal(b.notes.length, 0);
});
test("quiz: no photo from a source that is off, also one that was loaded before", () => assert.match(read("ideas.js"), /ph = noPhotos \? null : EXTRA\.get\(p\.hex\)\?\.photo/));
test("a plane source that comes back gets its credit at once", async () => {
  globalThis.SRC_OFF = ["adsb.fi"]; const drawn = [];
  try { const f = new Function("API_URL", "PUSH_URL", "fetch", "drawInfo", "cleanRecord", "let srcList = [];" + cut(app, "const SOURCES=", "\n") + "\nconst srcOk = {};" + cut(app, "const anySignal", "async function fetchLive(") + "return async () => { const r = await fetchServer(32, 34.8); return [r.partial, srcList.map(x => x.name).join()]; };")("/api", null, async () => new Response(JSON.stringify({ ac: [], sources: drawn.length ? ["adsb.fi", "FlyItalyADSB"] : ["FlyItalyADSB"], failed: [], now: Date.now() })), () => drawn.push(1), x => x);
    assert.deepEqual(await f(), [false, "FlyItalyADSB"]); globalThis.SRC_OFF = []; assert.deepEqual(await f(), [false, "adsb.fi,FlyItalyADSB"]); } finally { globalThis.SRC_OFF = []; }
});

test("space station off: no card in Discover and no request, also with a pass saved from yesterday", () => {
  assert.match(ui8, /const have = it\[0\] === "iss" && issOff\(\) \? false :/);
  const urls = [], run = off => new Function("window", "U", "S", "day", "loadJs", "fetch", "setU", "drawDisc", "let issChecked = false;" + cut(ui8, "  const issOff = ", "  const issSoon") + cut(ui8, "  async function issCheck()", "\n  }\n") + "\n  }\nreturn issCheck();")({ srcOff: n => off && n === "CelesTrak" }, () => ({}), { me: [32, 34] }, () => 1, async () => {}, async u => { urls.push(u); return { ok: false }; }, () => {}, () => {});
  return run(true).then(() => { assert.equal(urls.length, 0); return run(false); }).then(() => assert.equal(urls.length, 1));
});
test("space station link while it is off: says so, without a request", () => {
  const i7 = read("ideas7.js"), body = cut(i7, "  async function iss()", "\n  }\n"); assert.ok(body.indexOf('srcOff?.("CelesTrak")') > 0 && body.indexOf('srcOff?.("CelesTrak")') < body.indexOf("fetch(")); assert.equal(i7.match(/issOff: "/g).length, 2);
});
test("place names lost in a short fault come back with the network, and nothing is redrawn while they are there", () => {
  const ev = {}, drawn = [], code = cut(ui8, "  let nameTry = 3;", "  const heldOld = "); let tick, st;
  const go = (over, key, layer = "sat") => { drawn.length = 0; st = { over, hidden: false }; new Function("window", "safe", "document", "curLayer", "st", "mapSrc", "satNames", "drawInfo", "addEventListener", "setTimeout", "setInterval", "with (st) {" + code + "}")({ CARTO_KEY: key }, f => f, st, layer, st, () => "esri", k => drawn.push(k), () => {}, (e, f) => { ev[e] = f; }, f => f(), f => { tick = f; }); };
  const ticks = n => { for (let i = 0; i < n; i++) tick(); };
  go(null, "k"); ev.online(); assert.deepEqual(drawn, ["carto"]); ticks(9); assert.equal(drawn.length, 4, "three more tries, not forever");
  st.over = {}; tick(); st.over = null; ticks(9); assert.equal(drawn.length, 7, "the names came back once, so a later fault gets its own tries");
  go(null, "k"); st.hidden = true; ticks(9); assert.equal(drawn.length, 0); st.hidden = false; tick(); assert.equal(drawn.length, 1, "time in the background uses up no try");
  for (const a of [[{}, "k"], [null, ""], [null, "k", "terrain"]]) { go(...a); ev.online(); tick(); assert.equal(drawn.length, 0); }
});
test("opening from an alert before the distances are known: the plane is measured first, so its sheet does not fail", () => {
  const line = app.split("\n").find(l => l.includes("if (planes.has(hex)) { pendingFocus = null;") && l.includes("c || undefined")); assert.ok(line.indexOf("enrich(planes.get(hex))") > 0 && line.indexOf("enrich(") < line.indexOf("pick("));
});
