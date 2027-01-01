// SRC-esri-static: Esri, אחריו CARTO כשיש מפתח, ובסוף OpenStreetMap. אף מפה לא נשארת ריקה, והקרדיט הוא של המפה שמוצגת. מפתחות מזויפים בלבד
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const read = f => readFile(new URL("../" + f, import.meta.url), "utf8");
const app = await read("app.js"), i3 = await read("ideas3.js"), cut = (s, a, b) => s.slice(s.indexOf(a), s.indexOf(b, s.indexOf(a)));
const ESRI_K = "fake-esri-key-000000000", STATIC = /static-map-tiles-api/, SAT = /World_Imagery/, OSM = /tile\.openstreetmap/, CARTO = /basemaps\.cartocdn\.com/;
// הקוד האמיתי של המפה, עם Leaflet מדומה. bad = כתובות שנכשלות
function boot({ esri = ESRI_K, carto = "", layer = "terrain", bad = [], cfg, tiles = 4 } = {}) {
  const made = [], on = new Map(), els = {}, timers = [], waits = [], notes = [], ev = {}, el = i => els[i] ||= { children: [], innerHTML: "" };
  const mk = () => { const live = new Set(); return { live, hasLayer: x => live.has(x), removeLayer: x => live.delete(x) }; }, map = mk();
  const L = { tileLayer: (url, o) => { const h = {}, x = { url, o, options: o, on: (e, f) => { h[e] = f; return x; }, addTo: m => { m.live.add(x); x.m = m; return x; }, fire: e => h[e]?.({}) }; made.push(x); return x; } };
  const S = { layer }, g = { ESRI_KEY: esri, CARTO_KEY: carto };
  const code = cut(app, "const HERE =", "let booted;") + cut(app, "let base = null, over", "const PANELS") + cut(app, "let esriAsked", "globalThis.addEventListener") + cut(app, "const SOURCES=", "\n") + "\n" + cut(i3, "  function smallMap(", "\n  }\n") + "\n  }\n";
  const api = new Function("globalThis", "L", "map", "$", "S", "save", "esc", "t", "addEventListener", "setTimeout", "clearTimeout", "extra", "mapNote", "fetch", "queueMicrotask", code + "return { setLayer, drawInfo, smallMap, loadEsriKey, remap };")
    (g, L, map, el, S, () => {}, x => x, k => k, (e, f) => { ev[e] = f; }, (f, ms) => { waits.push(ms); return timers.push(f); }, () => {}, async () => {}, () => notes.push(1), async () => ({ ok: true, json: async () => cfg }), f => f());
  // כל שכבה שעל המפה נכשלת או נטענת, עד שהמצב יציב
  const settle = m => { for (let i = 0; i < 12; i++) { const x = [...m.live].find(x => !x.done); if (!x) return; if (bad.some(r => r.test(x.url))) { for (let k = 0; k < tiles && m.live.has(x); k++) x.fire("tileerror"); x.fire("load"); if (m.live.has(x)) x.done = 1; } else { x.fire("tileload"); x.fire("load"); x.done = 1; } } };
  return { ...api, notes, waits, g, S, map, ev, bad, made, timers, mk, settle, shown: m => [...(m || map).live].map(x => x.url), credit: () => els.credit.innerHTML.replace(/<[^>]+>/g, "").split(" · ")[0], html: () => els.credit.innerHTML,
    show(id = layer) { api.setLayer(id, false); settle(map); return this; } };
}

test("Esri static refused: each of the three maps moves to its own CARTO map, with the CARTO credit", () => {
  for (const [id, style] of [["terrain", "light_all"], ["street", "rastertiles/voyager"], ["dark", "dark_all"]]) {
    const x = boot({ carto: "fake-carto", layer: id, bad: [STATIC] }).show(), [u] = x.shown();
    assert.equal(u, `https://{s}.basemaps.cartocdn.com/${style}/{z}/{x}/{y}@2x.png?key=fake-carto`); assert.equal(x.shown().length, 1);
    assert.equal(x.credit(), "© OpenStreetMap contributors, © CARTO"); assert.match(x.html(), /href="https:\/\/carto\.com\/attributions"/); assert.match(x.html(), /openstreetmap\.org\/copyright/);
    assert.equal(x.S.layer, id, "the saved choice does not change");
    const n = x.made.length; x.show("street"); assert.ok(!x.made.slice(n).some(m => STATIC.test(m.url)), "the refused address is not asked again");
  }
});
const LABELS = /rastertiles\/voyager_only_labels/;
test("satellite stays with Esri, with CARTO's place names over it, and both are credited", () => {
  const x = boot({ carto: "fake-carto", layer: "terrain", bad: [STATIC] }).show(); x.show("sat");
  assert.deepEqual(x.shown().map(u => SAT.test(u) ? "photo" : LABELS.test(u) ? "names" : u), ["photo", "names"]);
  assert.equal(x.credit(), "Powered by Esri | Maxar, Earthstar Geographics | © OpenStreetMap contributors, © CARTO"); assert.match(x.html(), /href="https:\/\/carto\.com\/attributions"/);
  x.show("terrain"); assert.equal(x.shown().length, 1); assert.doesNotMatch(x.credit(), /Esri/);
});
test("place names refused: Esri's names, then a clean photo; the credit follows, and a street map is never put over the photo", () => {
  const x = boot({ carto: "fake-carto", layer: "sat", bad: [LABELS] }).show(); assert.equal(x.shown().length, 2); assert.match(x.shown()[1], /imagery\/labels\/static/); assert.equal(x.credit(), "Powered by Esri | Maxar, Earthstar Geographics");
  for (const o of [{ carto: "fake-carto", bad: [LABELS, STATIC] }, { bad: [STATIC] }]) { const y = boot({ layer: "sat", ...o }).show(); assert.equal(y.shown().length, 1); assert.match(y.shown()[0], SAT); assert.equal(y.credit(), "Powered by Esri | Maxar, Earthstar Geographics"); assert.ok(!y.made.some(m => OSM.test(m.url))); }
});
test("opening: no OpenStreetMap tile before the map keys arrive; without an answer it still comes up by itself", async () => {
  const start = cut(app, "const map0 =", "\nmoveMe(me);"), go = async wait => { const log = [], t = []; let base = null; const set = () => { base = 1; log.push("map"); };
    new Function("S", "setLayer", "loadEsriKey", "setTimeout", "get", start.replace("base ||", "get() ||"))({ layer: "terrain" }, set, () => wait(set), (f, ms) => t.push([f, ms]), () => base);
    return { log, t }; };
  let done; const slow = await go(() => new Promise(r => { done = r; })); assert.deepEqual(slow.log, [], "waits for the answer"); assert.equal(slow.t[0][1], 2500); slow.t[0][0](); assert.deepEqual(slow.log, ["map"], "a slow server"); done(); await new Promise(r => setTimeout(r)); assert.deepEqual(slow.log, ["map"], "not drawn twice");
  const ok = await go(async set => set()); await new Promise(r => setTimeout(r)); ok.t[0][0](); assert.deepEqual(ok.log, ["map"]);
  const fail = await go(async () => {}); await new Promise(r => setTimeout(r)); assert.deepEqual(fail.log, ["map"], "no keys at all");
});
test("while Esri static works CARTO is never contacted", () => {
  for (const id of ["terrain", "street", "dark"]) { const x = boot({ carto: "fake-carto", layer: id }).show(); assert.ok(!x.made.some(m => CARTO.test(m.url)), id); assert.match(x.credit(), /^Powered by Esri/); }
});
test("no CARTO key, or CARTO stopped by the quota: nothing contacts CARTO, and a street map becomes OpenStreetMap, not satellite", () => {
  const x = boot({ bad: [STATIC] }).show(); assert.ok(!x.made.some(m => CARTO.test(m.url))); assert.match(x.shown()[0], OSM); assert.equal(x.S.layer, "terrain");
  const z = boot({ bad: [SAT], layer: "sat" }).show(); assert.match(z.shown()[0], STATIC); assert.equal(z.S.layer, "sat");
  const y = boot({ bad: [STATIC, SAT] }).show(); assert.ok(OSM.test(y.shown()[0])); assert.equal(y.credit(), "© OpenStreetMap contributors");
});
test("CARTO refused too: OpenStreetMap with its credit, and no flipping back every minute", () => {
  const x = boot({ carto: "fake-carto", bad: [STATIC, CARTO] }).show(); assert.match(x.shown()[0], OSM); assert.equal(x.shown().length, 1); assert.equal(x.credit(), "© OpenStreetMap contributors"); assert.equal(x.timers.length, 0);
  x.setLayer("street"); assert.match(x.shown()[0], CARTO, "picking a map tries again"); x.settle(x.map); assert.match(x.shown()[0], OSM);
});
test("keys arrive from the server: only CARTO's is enough for the three maps, satellite without Esri is OpenStreetMap", async () => {
  const x = boot({ esri: "", cfg: { esriKey: "", cartoKey: "fake-carto" } }); x.show(); assert.match(x.shown()[0], OSM);
  await x.loadEsriKey(); assert.match(x.shown()[0], CARTO); x.show("sat"); assert.match(x.shown()[0], OSM); assert.equal(x.credit(), "© OpenStreetMap contributors");
  const y = boot({ esri: "", cfg: { esriKey: "", cartoKey: "" } }); await y.loadEsriKey(); y.show(); assert.match(y.shown()[0], OSM);
});
test("small maps (my flights, heat map) are never blank, and show the credit of the map on them", () => {
  for (const [carto, bad, want, credit] of [["fake-carto", [STATIC], CARTO, /© OpenStreetMap contributors<\/a>, <a [^>]*>© CARTO/], ["", [STATIC], OSM, /^<a [^>]*openstreetmap[^>]*>© OpenStreetMap contributors<\/a>$/], ["fake-carto", [STATIC, CARTO], OSM, /openstreetmap/], ["fake-carto", [], STATIC, /Powered by Esri/]]) {
    const x = boot({ carto, bad }), m = x.mk(); x.smallMap(m, 8); x.settle(m);
    assert.equal(m.live.size, 1); const [l] = m.live; assert.match(l.url, want); assert.match(l.o.attribution, credit);
  }
  const x = boot({ layer: "sat", carto: "fake-carto", bad: [SAT] }), m = x.mk(); x.smallMap(m, 8); x.settle(m); assert.match(x.shown(m)[0], OSM);
});
test("one or two tiles on screen are enough to notice a refused map, big or small", () => {
  for (const tiles of [1, 2, 3]) for (const [carto, want] of [["fake-carto", CARTO], ["", OSM]]) {
    const x = boot({ carto, tiles, bad: carto ? [STATIC] : [STATIC, SAT] }).show(); assert.match(x.shown()[0], want, `main, ${tiles}`);
    const y = boot({ carto, tiles, bad: [STATIC] }), m = y.mk(); y.smallMap(m, 8); y.settle(m); assert.match(y.shown(m)[0], want, `small, ${tiles}`);
  }
});
test("after a short loss of network the chosen map comes back", () => {
  const x = boot({ carto: "fake-carto", layer: "dark" }).show(); assert.match(x.shown()[0], STATIC);
  x.bad.push(STATIC, CARTO); const [t] = x.map.live; for (let i = 0; i < 9; i++) t.fire("tileerror"); x.settle(x.map); assert.match(x.shown()[0], OSM);
  x.bad.length = 0; x.ev.online(); x.settle(x.map); assert.match(x.shown()[0], STATIC); assert.match(x.credit(), /^Powered by Esri/); assert.equal(x.S.layer, "dark");
  const z = boot({ carto: "fake-carto", layer: "dark" }).show(); z.bad.push(STATIC, CARTO, OSM); const [d] = z.map.live; for (let i = 0; i < 9; i++) d.fire("tileerror"); z.settle(z.map);
  assert.equal(z.timers.length, 1); z.bad.length = 0; z.timers[0](); z.settle(z.map); assert.match(z.shown()[0], STATIC, "also on the timed retry, when the phone never reported being offline");
  const n = x.made.length; x.ev.online(); assert.equal(x.made.length, n, "a working map is left alone");
});
test("the credit follows the tiles on screen, also after a small map moved on, and a closed small map is left alone", () => {
  const x = boot({ carto: "fake-carto" }).show(), m = x.mk(); x.bad.push(STATIC); x.smallMap(m, 8); x.settle(m); assert.match(x.shown(m)[0], CARTO);
  x.drawInfo(); assert.match(x.shown()[0], STATIC); assert.match(x.credit(), /^Powered by Esri/);
  const y = boot({ carto: "fake-carto" }), c = y.mk(); y.smallMap(c, 8); const [t] = c.live; c.live.clear(); for (let i = 0; i < 4; i++) t.fire("tileerror"); assert.equal(c.live.size, 0); assert.equal(y.made.length, 1);
});
test("both small maps use it", async () => { assert.match(i3, /smallMap\(mapObj, 8\);/); assert.match(await read("ideas6.js"), /smallMap\?\.\(heatMap, 13\)/); });
test("the credit on the small maps is not hidden by the styles; the main map has its own credit line", async () => {
  for (const f of ["style.css", "ui8.css", "ideas3.js", "ideas6.js"]) assert.doesNotMatch(await read(f), /leaflet-control-attribution[^{]*\{[^}]*display:none/, f);
  assert.match(i3, /\.leaflet-container \.leaflet-control-attribution\{[^}]*color:var\(--ink\);background:var\(--solid\)/, "strong enough to beat Leaflet's own white background in the dark theme");
  assert.match(app, /L\.map\("map", \{[^}]*attributionControl: false/);
});
test("tiles are allowed by the page policy, never stored by us, and unused map hosts are gone", async () => {
  const h = await read("_headers"), sw = await read("sw.js"); assert.match(h, /img-src [^;]*https:\/\/\*\.basemaps\.cartocdn\.com/);
  assert.doesNotMatch(sw, /cartocdn/, "the service worker does not touch CARTO tiles"); assert.doesNotMatch(h, /server\.arcgisonline/);
  assert.doesNotMatch(await read("config.js"), /_KEY = "[^"]/, "no key in the code");
});
test("85% of the month: the server says so with the keys, and CARTO tiles cover four times the area", async () => {
  for (const low of [true, false]) { const x = boot({ esri: "", cfg: { esriKey: "", cartoKey: "fake-carto", low } }); await x.loadEsriKey(); const [l] = x.map.live; assert.match(l.url, /\{y\}@2x\.png/); assert.equal(l.o.tileSize, low ? 512 : undefined); assert.equal(l.o.zoomOffset, low ? -1 : undefined); }
});
test("street map without another source: OpenStreetMap quietly, and Esri is asked again only after half an hour", () => {
  const x = boot({ bad: [STATIC] }).show(); assert.match(x.shown()[0], OSM); assert.equal(x.notes.length, 0, "the map is fine, nothing to explain"); assert.deepEqual(x.waits, [18e5]);
  const y = boot({ bad: [STATIC, OSM] }).show(); assert.equal(y.waits.at(-1), 6e4, "nothing works: every minute");
});
