// רענון לא מאבד את המקום: המפה, המטוס הפתוח, ההגדרות והטיוטה. ורחובות ולילה זמינים בתפריט
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = f => readFileSync(new URL("../" + f, import.meta.url), "utf8"), i5 = read("ideas5.js");
const code = i5.slice(i5.indexOf('  const VIEW = "sky-view"'), i5.indexOf('  addEventListener("pagehide", keepView);'));
const box = seed => { const o = { ...seed }; return { o, getItem: k => o[k] ?? null, setItem: (k, v) => { o[k] = v; }, removeItem: k => { delete o[k]; } }; };
const phone = box({ "sky-settings": "{}" });
function tab({ ses = box(), local = phone, list = false, view = [[32, 34], 9], picked = null, hash = "", search = "", open = [], ready = { v: true }, nav = "", touched = false, planes = new Map(), now = 1e9, demo = false } = {}) {
  const els = { sheet: { cls: new Set(), classList: { contains: c => els.sheet.cls.has(c), toggle: (c, on) => { on ? els.sheet.cls.add(c) : els.sheet.cls.delete(c); } } }, "fb-text": { value: "", dispatchEvent() { els.fired = true; } }, "set-search": { value: "" } };
  const det = ["alerts", "map", "app"].map(k => ({ id: "", dataset: { u8g2: k }, open: false, querySelector: () => null }));
  const x = { ses, els, det, clock: now, view, picked, timers: [], scrolled: null, y: 0, win: {}, act: 0 };
  const map = { getCenter: () => ({ lat: x.view[0][0], lng: x.view[0][1] }), getZoom: () => x.view[1], setView: (c, z) => { x.view = [c, z]; } };
  Object.assign(x, new Function("DEMO", "sessionStorage", "localStorage", "map", "$", "document", "location", "planes", "pick", "filterSettings", "scrollTo", "setTimeout", "Date", "window", "Event", "g",
    "with (g) {" + code + "return { keepView, backView }; }")(demo, ses, local, map, i => i === "nav-disc" && !ready.v ? null : els[i] || { hidden: !list && !open.includes({ discover: "nav-disc", "alerts-sheet": "nav-alerts", nearlist: "count" }[i]), click: () => { x.click?.(); open.push(i); } }, { body: { classList: { contains: () => open.includes("nav-closest") } }, querySelector: q => q === ".tlvboard" ? x.board || null : ready.v ? {} : null, querySelectorAll: s => s.includes(".tlvboard") ? x.boxes || [] : /\[open\]/.test(s) ? det.filter(d => d.open) : det }, { hash, search }, planes,
    h => { x.picked = h; }, () => { x.filtered = true; }, (a, b) => { x.scrolled = b; }, (f, ms, n) => x.timers.push(() => f(n)), { now: () => x.clock }, x.win, class {}, { hash0: nav, acted: touched, get picked() { return x.picked; }, get scrollY() { return x.y; }, get lastAct() { return x.act; }, me: [31.5, 34.6], at0: [32, 34], LISTS: ["nearlist"], addEventListener: (e, f) => { x[e] = f; } }));
  x.run = n => { for (let i = 0; i < n; i++) x.timers.splice(0).forEach(f => f()); };
  return x;
}
test("a refresh returns to the same place, zoom and open plane, also when the planes arrive late", () => {
  const a = tab(); a.view = [[31.5, 35], 13]; a.picked = "abc123"; a.els.sheet.cls.add("min"); a.els["fb-text"].value = "half a thought"; a.keepView();
  const planes = new Map(), b = tab({ ses: a.ses, planes, now: 1e9 + 3000 }); b.backView();
  assert.deepEqual(b.view, [[31.5, 35], 13]); assert.equal(b.picked, null); assert.equal(b.els["fb-text"].value, "half a thought"); assert.equal(b.els.fired, true);
  planes.set("abc123", {}); b.run(1); assert.equal(b.picked, null, "not before its distance is known"); planes.set("abc123", { km: 3 }); b.run(1); assert.equal(b.picked, "abc123"); assert.ok(b.els.sheet.cls.has("min")); assert.deepEqual(b.view, [[31.5, 35], 13]);
  assert.equal(b.ses.getItem("sky-view"), null, "used once");
});
test("settings come back open where they were, with the search", () => {
  const a = tab({ hash: "#settings" }); a.det[1].open = true; a.y = 640; a.els["set-search"].value = "קול"; a.keepView();
  const b = tab({ ses: a.ses, hash: "#settings" }); b.backView(); assert.deepEqual(b.det.map(d => d.open), [false, true, false]); assert.equal(b.scrolled, 640); assert.equal(b.els["set-search"].value, "קול"); assert.ok(b.filtered);
  b.run(30); assert.equal(b.timers.length, 0, "stops trying");
});
test("a touch wins over the restore, and a link to a plane wins over the saved place", () => {
  const a = tab(); a.view = [[31, 35], 12]; a.picked = "abc123"; a.keepView(); const raw = a.ses.getItem("sky-view"), planes = new Map();
  const b = tab({ ses: a.ses, planes }); b.backView(); b.act = b.clock + 1; planes.set("abc123", { km: 3 }); b.run(3); assert.equal(b.picked, null);
  for (const search of ["?focus=abc123", "?f=LY1", "?group=x", "?demo=1"]) { const c = tab({ ses: box({ "sky-view": raw }), search }); c.backView(); assert.deepEqual(c.view, [[32, 34], 9], search); }
});
test("nothing is kept after a deletion, in the demo, or for more than half an hour", () => {
  for (const o of [{ local: box() }, { demo: true }]) { const a = tab(o); a.keepView(); assert.equal(a.ses.getItem("sky-view"), null); }
  const w = tab(); w.win.skyGone = true; w.keepView(); assert.equal(w.ses.getItem("sky-view"), null);
  for (const f of ["extra.js", "ui8.js"]) assert.match(read(f), /window\.skyGone = true;[^]{0,80}S\.me = null/);
  const a = tab(); a.view = [[31, 35], 12]; a.keepView(); const b = tab({ ses: a.ses, now: 1e9 + 18e5 + 1 }); b.backView(); assert.deepEqual(b.view, [[32, 34], 9]);
});
test("Streets and Night can be picked, and no map lowers the zoom", () => {
  assert.doesNotMatch(read("less.js"), /data-id=(street|dark)|"street"|"dark"/);
  const app = read("app.js"), L = { tileLayer: (u, o) => o }, tiles = new Function("L", app.slice(app.indexOf("const HERE ="), app.indexOf("let booted;")) + "osmMode = false; return Object.values(LAYERS).map(l => tiles(l));");
  for (const [e, c] of [["k", ""], ["k", "c"], ["", "c"]]) { globalThis.ESRI_KEY = e; globalThis.CARTO_KEY = c; try { for (const o of tiles(L)) assert.equal(o.maxZoom, 19); } finally { globalThis.ESRI_KEY = globalThis.CARTO_KEY = ""; } }
});
test("data deleted while this tab was on the privacy page: the old place and draft do not come back", () => {
  const local = box({ "sky-settings": "{}" }), a = tab({ local }); a.view = [[31, 35], 15]; a.els["fb-text"].value = "SECRET"; a.keepView();
  for (const k of Object.keys(local.o)) delete local.o[k]; local.o["sky-settings"] = "{}";
  const b = tab({ ses: a.ses, local }); b.backView(); assert.deepEqual(b.view, [[32, 34], 9]); assert.equal(b.els["fb-text"].value, ""); assert.equal(a.ses.getItem("sky-view"), null);
  b.keepView(); const c = tab({ ses: a.ses, local }); c.view = [[31.2, 35], 9]; assert.ok(local.o["sky-tab"]);
});
test("a map that already moved, a plane already picked or an open list are left alone", () => {
  const a = tab(); a.view = [[31, 35], 15]; a.picked = "abc123"; a.keepView(); const raw = a.ses.getItem("sky-view"), planes = new Map([["abc123", { km: 3 }]]);
  for (const o of [{ view: [[31.7, 35.2], 9] }, { view: [[32, 34], 11] }, { picked: "ffffff" }, { list: true }]) {
    const b = tab({ ses: box({ "sky-view": raw }), planes, ...o }); b.backView(); b.run(5); assert.deepEqual(b.view, o.view || [[32, 34], 9], JSON.stringify(o)); assert.equal(b.picked, o.picked || null);
  }
});
test("a settings group the user opens right after the refresh stays open, and after a touch the scroll is not pulled back", () => {
  const a = tab({ hash: "#settings" }); a.det[1].open = true; a.y = 640; a.keepView();
  const b = tab({ ses: a.ses, hash: "#settings" }); b.y = 640; b.backView(); b.det[0].open = true; b.det[1].open = false; b.run(1); b.click(); b.scrolled = null; b.run(30);
  assert.deepEqual(b.det.map(d => d.open), [true, false, false]); assert.equal(b.scrolled, null);
  const c = tab({ ses: box({ "sky-view": JSON.stringify({ ...JSON.parse(a.ses.getItem("sky-view") || "{}") }) }), hash: "#settings" }); c.backView(); assert.deepEqual(c.det.map(d => d.open), [false, false, false], "the saved place is used once");
});
test("a refresh brings back what was open over the map, once, unless the user already touched something", () => {
  for (const open of [["nav-closest"], ["nav-disc"], ["nav-alerts"], ["count"], ["nav-closest", "nav-alerts"]]) {
    const a = tab({ open: [...open] }); a.keepView(); const raw = a.ses.getItem("sky-view"), o1 = [], b = tab({ ses: a.ses, open: o1 }); b.backView(); b.run(30); assert.deepEqual(o1, open);
    const o2 = [], c = tab({ ses: box({ "sky-view": raw }), open: o2, search: "?focus=abc123" }); c.backView(); c.run(3); assert.deepEqual(o2, [], "an alert link comes first");
  }
});
test("the open screen waits for late files, and gives way to a touch, a shortcut or something already open", () => {
  const a = tab({ open: ["nav-closest"] }); a.keepView(); const raw = a.ses.getItem("sky-view"), back = o => { const open = [], b = tab({ ses: box({ "sky-view": raw }), open, ...o }); b.backView(); return { b, open }; };
  const ready = { v: false }, l = back({ ready }); l.b.run(4); assert.deepEqual(l.open, []); ready.v = true; l.b.run(1); assert.deepEqual(l.open, ["nav-closest"]);
  const r2 = { v: false }, m = back({ ready: r2 }); m.b.click(); r2.v = true; m.b.run(30); assert.deepEqual(m.open, [], "touched while waiting");
  assert.deepEqual(back({ touched: true }).open, [], "touched before this file loaded");
  for (const k of ["kid", "tlv", "near", "moments"]) assert.deepEqual(back({ nav: "#" + k }).open, [], k);
  for (const k of ["", "#home", "#settings"]) assert.deepEqual(back({ nav: k }).open, ["nav-closest"], k);
  const busy = ["nav-alerts"]; back({ open: busy }); assert.deepEqual(busy, ["nav-alerts"]);
});
test("SCAN-3: the open tool comes back after a refresh, by its name, when its file is ready; a closed one, a camera and a touch do not", () => {
  const box1 = () => ({ isConnected: true, hidden: false });
  const open = (id, x) => { const a = tab(); a.boxes = []; a.skytool({ detail: id }); a.timers.splice(0).forEach(f => f()); a.boxes = x ? [x] : []; a.run(3); return a; };
  const back = (a, o = {}) => { a.keepView(); const got = [], b = tab({ ses: a.ses, ...o }); let ready = false; b.win.skyUi8 = { openTool: id => ready && (got.push(id), true) }; b.backView(); b.run(2); assert.deepEqual(got, []); ready = true; b.run(30); return got; };
  for (const id of ["i3:my", "kids", "noise", "i7:go"]) assert.deepEqual(back(open(id, box1())), [id]);
  const shut = box1(), a = open("i3:my", shut); shut.isConnected = false; assert.deepEqual(back(a), [], "closed before the refresh");
  assert.deepEqual(back(open("i2:camera", box1())), [], "a camera never opens by itself");
  assert.deepEqual(back(open("i3:my", box1()), { touched: true }), [], "the user already touched something");
  const b = tab(); b.board = {}; assert.deepEqual(back(b), ["tlv"], "the board, also from its other buttons"); const c = tab({ open: [] }); c.els["album-sheet"] = { hidden: false }; assert.deepEqual(back(c), ["album"]);
});
test("SCAN-3: a tool that opens no window does not take the name of the next one, and the voice never starts by itself", () => {
  const a = tab(), x = { isConnected: true, hidden: false }; a.boxes = []; a.skytool({ detail: "i7:go" }); a.run(2); a.skytool({ detail: "i3:my" }); a.run(1); a.boxes = [x]; a.run(30); a.keepView();
  assert.equal(JSON.parse(a.ses.getItem("sky-view")).tool, "i3:my");
  const b = tab(); b.boxes = []; b.skytool({ detail: "i6:say" }); b.run(1); b.boxes = [x]; b.run(30); b.keepView(); assert.equal(JSON.parse(b.ses.getItem("sky-view")).tool, "");
});
test("MUSE-34: closing the card removes the plane's lines at once, and they do not come back on the next tick", () => {
  const app = readFileSync(new URL("../app.js", import.meta.url), "utf8"), more = readFileSync(new URL("../more.js", import.meta.url), "utf8");
  const line = (s, a) => { const i = s.indexOf(a); return s.slice(i, s.indexOf("\n", i)); };
  const on = new Set(["a", "b", "c"]), map = { removeLayer: l => on.delete(l) };
  const run = new Function("map", "$", "document", "globalThis", "on", `let picked = "x", tracked = "x", alertCtx = {}, pendingFocus = {}, following = true, trailDirty = false, trackLayer = "a", liveSeg = "b", predLine = "c", tickN = 5;
    ${line(more, "function clearTrack()")}
    globalThis.clearTrack = clearTrack; const checkArea = () => {}, drawTrackSoon = () => on.add("back"), tick = () => { ${line(app, " if (tracked && (picked || tickN % 5 == 0)) drawTrackSoon()")} };
    ${line(app, "function unpick()")}
    unpick(); tick(); return [picked, tracked];`);
  assert.deepEqual(run(map, () => ({}), { body: { classList: { remove() {} } } }, {}, on), [null, null]); assert.deepEqual([...on], []);
});
