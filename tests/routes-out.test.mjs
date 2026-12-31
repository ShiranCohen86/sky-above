// SRC-routes-export: מאיפה ולאן (adsbdb), וגם שם חברה שידוע רק משם, לא יוצאים מהאפליקציה עד שיש אישור. מתג אחד: ROUTE_OUT ב-config.js
import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFile } from "node:fs/promises";
import { GEO } from "./app-geo.mjs";
const read = f => readFile(new URL("../" + f, import.meta.url), "utf8");
const [app, more, i3, i4, i7] = await Promise.all(["app.js", "more.js", "ideas3.js", "ideas4.js", "ideas7.js"].map(read));
const fn = (src, name) => { const i = src.indexOf(`function ${name}(`), a = src.slice(i - 6, i) === "async " ? i - 6 : i; assert.notEqual(i, -1, name); return src.slice(a, src.indexOf("\n}\n", i) + 3); };
const line = start => { const i = app.indexOf(start); assert.notEqual(i, -1, start); return app.slice(i, app.indexOf("\n", i) + 1); };
const ME = [32.08, 34.78], LEAK = /Tel Aviv|TLV|London|LHR|Zyx Airways|Israel|United Kingdom/;
const ROUTE = { airline: "Zyx Airways", from: { iata: "TLV", city: "Tel Aviv", country: "Israel", lat: 32, lon: 34.9 }, to: { iata: "LHR", city: "London", country: "United Kingdom", lat: 51.5, lon: -0.45 } };
const P = { hex: "abc123", call: "ZYX77", pre: "ZYX", reg: "G-ZYXA", t: "B738", km: 3, altM: 900, kmh: 700, gsKnown: true, motionKnown: true, trackKnown: true, track: 90, lat: ME[0], lon: ME[1], cpaT: -1, cpaKm: 3, stale: false, info: { c: "narrow" }, cats: [] };

// הפונקציות האמיתיות של האפליקציה, והקבצים שיוצאים ממנה
function boot(on) {
  const files = [], shared = [], drawn = [], LS = {}, boxes = [];
  const ctx = new Proxy({}, { get: (o, k) => k in o ? o[k] : k === "measureText" ? () => ({ width: 10 }) : k === "createLinearGradient" ? () => ({ addColorStop() {} }) : k === "fillText" ? t => drawn.push(String(t)) : () => {}, set: (o, k, v) => { o[k] = v; return true; } });
  const el = () => ({ style: {}, dataset: {}, classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, getContext: () => ctx, toBlob: cb => cb(new Blob(["png"])), click() {}, remove() {}, setAttribute() {}, addEventListener() {}, appendChild() {}, querySelector: () => null, querySelectorAll: () => [] });
  const sb = { ...GEO, console, Blob, File, URL: { createObjectURL: b => { files.push(b); return "blob:x"; }, revokeObjectURL() {} }, URLSearchParams, TextEncoder, Path2D: class {}, setTimeout() {}, setInterval() {}, clearInterval() {},
    ROUTE_OUT: on, S: { lang: "en", me: ME, alerts: [], near: 3, watchHex: [] }, me: ME, DEMO: false, planes: new Map([["abc123", P]]), picked: "abc123", lastDataAt: Date.now(), okAt: Date.now(), dataPartial: false, dataStale: false, fails: 0,
    EXTRA: new Map([["abc123", { route: ROUTE }]]), AIRLINES_EN: { ELY: "El Al" }, ACINFO: { B738: { en: "Boeing 737-800" } }, SHAPES: { jet: "" }, planeShape: () => ' d="M0 0"', routeProgress: () => ({ pct: 5 }),
    t: (k, v = {}) => k + Object.values(v).join(","), typeName: () => "Boeing 737-800", dirLine: s => s, esc: s => String(s ?? ""), $: () => null, note() {}, sunAlt: () => 30, loadExtra() {}, phaseOf: () => "", flightNorm: s => String(s || ""), matchFlight: () => "",
    store: { get: (k, d) => k in LS ? LS[k] : d, set: (k, v) => { LS[k] = JSON.parse(JSON.stringify(v)); } }, location: { origin: "https://x", pathname: "/", hash: "", search: "", href: "https://x/" }, history: { replaceState() {} }, addEventListener() {}, fetch: async () => ({ ok: false }), AbortSignal: { timeout() {} },
    navigator: { canShare: () => true, share: async d => { shared.push(d); } }, document: { title: "Sky", hidden: false, createElement: el, head: el(), body: el(), documentElement: el(), addEventListener() {}, querySelector: () => null, querySelectorAll: () => [] },
    skyIdeas2: { modal: (title, body, onClick) => { const b = { ...el(), title, body, onClick, querySelector: () => el() }; boxes.push(b); return b; } } };
  sb.window = sb.self = sb; vm.createContext(sb);
  vm.runInContext(line("const airline =") + line("const code =") + line("const label ="), sb);
  vm.runInContext(["shareText", "shareCardData", "drawShareCard", "canvasBlob", "sharePlane"].map(n => fn(more, n)).join(""), sb);
  for (const s of [i3, i4, i7]) vm.runInContext(s, sb);
  sb.skyIdeas4 = { ...sb.skyIdeas4, dbAt: () => 80 };
  const press = (sel, box) => box.onClick({ target: { closest: s => s === sel ? {} : null } }, box);
  return { sb, files, shared, drawn, LS, boxes, press, tick: () => new Promise(r => setImmediate(r)) };
}

test("sharing a plane: the text, the title and the picture carry the flight number and no route", async () => {
  const off = boot(false); await off.sb.sharePlane("abc123");
  const s = off.shared[0], all = [s.title, s.text, ...off.drawn].join("\n");
  assert.doesNotMatch(all, LEAK); assert.match(s.title, /ZYX77/); assert.equal(off.drawn.join("\n").split("ZYX77").length, 2, "the flight number appears once");
  const on = boot(true); await on.sb.sharePlane("abc123");
  assert.equal(on.shared[0].title, "Zyx Airways"); assert.match(on.shared[0].text, /Tel Aviv,London/); assert.ok(on.drawn.includes("TLV") && on.drawn.includes("LHR"));
});

test("a calendar event is a plain follow-up, not a landing time worked out from the destination", async () => {
  for (const flag of [false, true]) {
    const x = boot(flag); await x.sb.skyIdeas4.icsPicked();
    const ics = await x.shared[0].files[0].text();
    if (flag) { assert.match(ics, /TLV → LHR/); continue; }
    assert.doesNotMatch(ics + x.shared[0].title, LEAK); assert.match(ics, /ZYX77/); assert.doesNotMatch(ics, /LOCATION:/);
    const start = /DTSTART:(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)Z/.exec(ics).slice(1).map(Number); start[1]--;
    assert.ok(Math.abs(Date.UTC(...start) - Date.now() - 900000) < 5000, "in 15 minutes, like a flight with no known route");
  }
});

test("flight log: the file and picture buttons are hidden, and the log itself stays", () => {
  const LOG = [{ id: "a", f: "LY1", date: "2026-12-01", from: ROUTE.from, to: ROUTE.to }];
  for (const flag of [false, true]) {
    const x = boot(flag); x.LS["sky-myflights"] = LOG; x.sb.skyIdeas3.myFlights();
    const html = x.boxes[0].body;
    assert.equal(/id="i3-csv"/.test(html), flag); assert.equal(/id="i3-share"/.test(html), flag);
    assert.match(html, /Tel Aviv \(TLV\)/, "the route is still on the user's own screen"); assert.deepEqual(x.LS["sky-myflights"], LOG);
  }
});

test("year picture and noise file: an airline known only from the route is replaced by the flight number", async () => {
  for (const flag of [false, true]) {
    const x = boot(flag); x.sb.skyIdeas7.collect(); x.sb.skyIdeas7.noiseRec();
    assert.equal(x.LS["sky-year7"].near.n, "Zyx Airways", "inside the app nothing changes"); assert.equal(x.LS["sky-noise7"][0].n, "Zyx Airways");
    x.LS["sky-year7"].days = { "12-01": 9 };
    x.sb.skyIdeas7.yearView(); x.press(".i7-ycard", x.boxes[0]); await x.tick(); await x.tick();
    x.sb.skyIdeas7.noiseReport(); x.press(".i7-csv", x.boxes[1]);
    const csv = await x.files.at(-1).text(), pic = x.drawn.join("\n");
    for (const out of [csv, pic]) { assert.equal(/Zyx Airways/.test(out), flag); assert.equal(/ZYX77/.test(out), !flag); }
  }
});

test("a record saved while the switch was on goes out without the route's airline once it is off again", async () => {
  const x = boot(true); x.sb.skyIdeas7.noiseRec(); x.sb.ROUTE_OUT = false;
  x.sb.skyIdeas7.noiseReport(); x.press(".i7-csv", x.boxes[0]); const csv = await x.files.at(-1).text();
  assert.doesNotMatch(csv, LEAK); assert.match(csv, /ZYX77/);
});

test("records saved before this version: a known airline or a flight number goes out, an unknown name does not", async () => {
  const x = boot(false), t = Date.now();
  x.LS["sky-noise7"] = [{ t, n: "El Al", ty: "", db: 80, km: 1, m: 500 }, { t, n: "ABC12", ty: "", db: 80, km: 1, m: 500 }, { t, n: "Zyx Airways", ty: "", db: 80, km: 1, m: 500 }, { t, n: "748 Zyx Airways", ty: "", db: 80, km: 1, m: 500 }];
  x.LS["sky-year7"] = { y: new Date().getFullYear(), days: { "12-01": 9 }, types: {}, seen: [], near: { km: 1, n: "Zyx Airways", at: t } };
  x.sb.skyIdeas7.noiseReport(); x.press(".i7-csv", x.boxes[0]);
  const csv = await x.files.at(-1).text();
  assert.match(csv, /"El Al"/); assert.match(csv, /"ABC12"/); assert.doesNotMatch(csv, LEAK); assert.equal(csv.trim().split("\n").length, 5, "every pass is still counted");
  x.sb.skyIdeas7.yearView(); assert.match(x.boxes[1].body, /Zyx Airways/); x.press(".i7-ycard", x.boxes[1]); await x.tick();
  assert.doesNotMatch(x.drawn.join("\n"), LEAK); assert.equal(x.LS["sky-year7"].near.n, "Zyx Airways", "nothing saved is changed");
});

test("the switch is off in the shipped config, and an old cached config also means off", async () => {
  const g = {}; new Function("globalThis", "with (globalThis) {" + await read("config.js") + "}")(g); assert.equal(g.ROUTE_OUT, false);
  const x = boot(undefined); await x.sb.sharePlane("abc123"); assert.doesNotMatch(x.shared[0].text, LEAK);
});
