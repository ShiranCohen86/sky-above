// MKT-24: "גלו" מפעיל כל כלי ישירות, בלי כפתור מוסתר. הקוד האמיתי של ui8.js ושל חמשת קובצי ה-ideas
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import { GEO } from "./app-geo.mjs";

const read = f => readFile(new URL("../" + f, import.meta.url), "utf8");
const files = await Promise.all(["ideas2.js", "ideas3.js", "ideas4.js", "ideas6.js", "ideas7.js"].map(read)), ui8 = await read("ui8.js");
const cut = (a, b) => { const i = ui8.indexOf(a); assert.ok(i >= 0, a); return ui8.slice(i, ui8.indexOf(b, i)); };

function load(lang = "he") {
  const did = [], events = [];
  const el = () => new Proxy(function () {}, { get: (o, k) => k in o ? o[k] : k === Symbol.toPrimitive ? () => "" : k === "querySelectorAll" ? () => [] : k === "length" ? 0 : k === "hidden" ? false : k === "isConnected" ? true : el(), set: (o, k, v) => { o[k] = v; return true; }, apply: () => el() });
  const LS = {};
  const sb = { ...GEO, S: { lang, me: [32.08, 34.78], alerts: [], flights: [], near: 3 }, me: [32.08, 34.78], DEMO: false, lastDataAt: Date.now(), picked: null, fails: 0, dataPartial: false,
    planes: new Map(), EXTRA: new Map(), ACINFO: {}, AIRLINES_EN: {}, ISRAELI: new Set(), IATA_ICAO: {}, OVER_KM: 2, API_URL: "https://x.example/api", API_ROOTS: [],
    store: { get: (k, d) => k in LS ? LS[k] : d, set: (k, v) => { LS[k] = v; } }, esc: s => String(s ?? ""), $: () => null, t: k => ({ tlvOpen: "Board", albumOpen: "Album" })[k] || k, mins: s => s + "s", label: p => p.call, typeName: p => p.t, code: p => p.call, dir: () => "east",
    note: m => did.push("note:" + m), sayText: m => did.push("say:" + m), pick: h => did.push("pick:" + h), openTlv: () => did.push("board"), openList: x => did.push("list:" + x), loadJs: async () => {}, load: async () => 1, pushSync() {}, loadExtra() {}, loadPhoto: () => "", phaseOf: () => "",
    flightNorm: s => String(s || ""), matchFlight: () => null, sunAlt: () => 30, navigator: {}, document: { hidden: false, head: el(), body: Object.assign(el(), { appendChild: x => (did.push("page"), x), insertAdjacentHTML: () => did.push("page") }), documentElement: el(), activeElement: null, createElement: el, querySelector: () => null, querySelectorAll: () => [], addEventListener() {}, removeEventListener() {} },
    location: { hash: "", search: "", pathname: "/", origin: "https://x", href: "https://x/" }, history: { replaceState() {}, pushState() {}, state: null }, addEventListener() {}, removeEventListener() {}, dispatchEvent: e => events.push([e.type, e.detail]), CustomEvent, matchMedia: () => ({ matches: false, addEventListener() {} }),
    setInterval: () => 0, clearInterval() {}, setTimeout: (fn, ms) => ms === 400 ? setImmediate(fn) && 0 : 0, clearTimeout() {}, requestAnimationFrame: () => 0, cancelAnimationFrame() {}, fetch: async () => ({ ok: false, json: async () => ({}) }), AbortSignal: { timeout: () => undefined }, URL, URLSearchParams, Blob, TextEncoder, Intl, crypto: globalThis.crypto, L: el(), map: el(), console };
  sb.window = sb.self = sb.globalThis = sb;
  vm.createContext(sb);
  files.forEach((src, i) => {
    vm.runInContext(src, sb);
    if (!i) { assert.equal(typeof sb.skyIdeas2.modal, "function"); sb.skyIdeas2 = { ...sb.skyIdeas2, modal: title => { did.push("modal:" + title); return el(); } }; }
  });
  const items = vm.runInContext("(() => { const issSoon = 0, flySeason = 0, rescueUp = 0;" + cut("  const ITEMS = [", "\n  const SECS") + "\nreturn ITEMS; })()", sb);
  const ui = vm.runInContext("(() => {" + cut("  const OWN = {", "\n  const labelOf") + "\nreturn { tool, useTool }; })()", sb);
  return { sb, did, events, items, ...ui };
}
const names = l => l.items.map(x => x[2]).filter(Boolean).concat("i2:noise", "i7:noise");

test("every tool in Discover has a name in both languages, taken when it is shown", () => {
  const l = load("he"), he = names(l).map(k => l.tool(k)?.label());
  l.sb.S.lang = "en"; const en = names(l).map(k => l.tool(k)?.label());
  names(l).forEach((k, i) => { assert.ok(he[i] && en[i], k); assert.doesNotMatch(en[i], /[א-ת]/, k); if (k.includes(":")) assert.match(he[i], /[א-ת]/, k); });
});
test("choosing a tool in Discover runs it, once, with no button of its own on the page", async () => {
  const quiet = [];
  for (const k of names(load())) {
    const l = load(), hash = l.sb.location.hash; l.did.length = 0;
    try { l.useTool(k); } catch (e) { if (!l.did.length) throw new Error(k + ": " + e.stack); }
    for (let i = 0; i < 20 && !l.did.length; i++) await new Promise(r => setImmediate(r));
    assert.deepEqual(l.events, [["skytool", k]], k);
    if (!l.did.length && l.sb.location.hash === hash) quiet.push(k);
    assert.ok(l.did.filter(x => x.startsWith("modal:")).length <= 1, k + " " + l.did);
  }
  assert.deepEqual(quiet, []);
});
test("the board and the album open directly, and an unknown tool does nothing", () => {
  const l = load(); l.did.length = 0; l.useTool("tlv"); l.useTool("album"); l.useTool("i9:none");
  assert.deepEqual(l.did, ["board", "list:album-sheet"]); assert.equal(l.events.length, 2);
});

// הדרך כולה: לחיצה ב"גלו", במרכז הרעש, על סיכת נתב"ג ובתפריט השכבות
function ui(tools = {}) {
  const log = [], on = {}, els = {}, $ = id => els[id] ||= { focus() {}, setAttribute() {}, addEventListener: (t, f) => { on[id + ":" + t] = f; } }; let pin, hub;
  const sb = { $, safe: f => f, tx: k => k, t: k => k, esc: String, svg: () => "", issSoon: 0, flySeason: 0, rescueUp: 0, map: {}, console, setTimeout: f => f(), closeDisc: () => log.push("discover closed"), watchFocusBack() {}, shutPanels() {},
    openTlv: () => log.push("board"), openList: x => log.push("list " + x), openLegend: () => log.push("legend"), togglePanel: x => () => log.push(x), CustomEvent, dispatchEvent: e => log.push("used " + e.detail),
    L: { divIcon: () => ({}), marker: () => ({ addTo() { return this; }, getElement: () => ({ setAttribute() {}, addEventListener: (t, f) => { on["pin:" + t] = f; } }), on: (t, f) => { pin = f; } }) },
    skyTools: new Proxy(tools, { get: (o, k) => o[k] ?? { label: () => k, run: () => log.push("ran " + k) } }), skyIdeas: { openKids: () => log.push("kids") }, skyIdeas2: { modal: (h, html, click) => { hub = { html, click }; } } };
  sb.window = sb; vm.createContext(sb);
  vm.runInContext("(() => {" + cut("  const ITEMS = [", "\n  const labelOf") + cut("  function runItem(k)", "\n  const drawDisc") + cut("  function noiseHub()", "\n  // ---------- שבבי סינון") + cut("  let tlvPin = null;", "\n  // ---------- רשימת") + cut('  $("layers")?.addEventListener("click", safe(e => {\n    const b = e.target.closest("[data-lx]")', "\n  $(\"layers-btn\")")
    + "Object.assign(globalThis, { runItem, airportPin, ITEMS }); })()", sb);
  return { sb, log, on, hub: () => hub, pin: () => pin };
}
test("a tap on a row in Discover closes it, runs that tool and counts it", () => {
  for (const [k, , id] of ui().sb.ITEMS) {
    const u = ui(); u.sb.runItem(k);
    if (k === "noise") { assert.ok(u.hub()); continue; }
    assert.deepEqual(u.log, ["discover closed", ...(k === "kids" ? ["used kids", "kids"] : id === "tlv" ? ["used tlv", "board"] : id === "album" ? ["used album", "list album-sheet"] : ["used " + id, "ran " + id])], k);
  }
});
test("the noise window opens each of its three tools", () => {
  const real = load().sb.skyTools, u = ui(); u.sb.runItem("noise");
  for (const [k, id] of [["now", "i2:noise"], ["pred", "i4:sky"], ["month", "i7:noise"]]) {
    u.log.length = 0; assert.match(u.hub().html, new RegExp(`data-nz="${k}"`)); assert.ok(real[id], id);
    u.hub().click({ target: { closest: () => ({ dataset: { nz: k } }) } }, null, () => u.log.push("closed"));
    assert.deepEqual(u.log, ["closed", "used " + id, "ran " + id]);
  }
});
test("the airport pin opens the board by tap and by keyboard; the layers menu opens the legend and the map information", () => {
  const u = ui(); u.sb.airportPin(); u.pin()(); u.on["pin:keydown"]({ key: "Enter", preventDefault() {} }); u.on["pin:keydown"]({ key: "a", preventDefault() {} });
  assert.deepEqual(u.log, ["board", "board"]);
  for (const [lx, want] of [["legend", "legend"], ["info", "infobox"]]) { u.log.length = 0; u.on["layers:click"]({ stopPropagation() {}, target: { closest: () => ({ dataset: { lx } }) } }); assert.deepEqual(u.log, [want]); }
});
test("the #tlv shortcut from the app icon opens the board", () => {
  const src = files[0], i = src.indexOf("  function shortcut() {"), log = [], no = () => {};
  new Function("location", "history", "openTlv", "openList", "window", "noise", "camera", "pickup", "departures", src.slice(i, src.indexOf("\n  }\n", i) + 5) + "shortcut();")({ hash: "#tlv" }, { replaceState: (a, b, h) => log.push(h) }, () => log.push("board"), no, {}, no, no, no, no);
  assert.deepEqual(log, ["#home", "board"]);
});
test("usage keeps the names it had: the i2 and i3 tools, only with consent, without the noise tool", async () => {
  const src = await read("usage.js"), i = src.indexOf('  addEventListener("skytool"'), run = (ok, ...ids) => { const got = []; let f; new Function("addEventListener", "on", "add", "let screen;" + src.slice(i, src.indexOf("\n", i)))((t, h) => { if (t === "skytool") f = h; }, () => ok, x => got.push(x.s)); ids.forEach(detail => f({ detail })); return got; };
  assert.deepEqual(run(true, "i2:records", "i3:busy", "i2:noise", "i7:wall", "tlv"), ["i2:records", "i3:busy"]); assert.deepEqual(run(false, "i2:records"), []);
});
