// תיקוני הערב, 24.12.2026 (2.53.3): מיקום שמור משובש, ותשובה חלקית מהמקורות.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { makeClient } from "./client-harness.mjs";
const read = f => readFileSync(new URL("../" + f, import.meta.url), "utf8"), app = read("app.js");
const seg = (s, a, b) => { const i = s.indexOf(a), j = s.indexOf(b, i); assert.ok(i >= 0 && j > i, a); return s.slice(i, j); };
const BEIRUT = [33.8209, 35.4884], TLV = [32.08, 34.78];
// פתיחת האפליקציה עם מיקום שמור: ההסבר האמיתי מ-ui8 והשליחה האמיתית מ-app.js
async function open({ me = BEIRUT, manual = false, approved = 0, zone = "Asia/Jerusalem", demo = false } = {}) {
  const kept = new Map(approved ? [["sky-gps", approved]] : []), notes = [], posts = [], S = { me, meManual: manual, lang: "en", alerts: ["over"], flights: [], watchHex: [] }, note = { append() {} };
  const subn = { endpoint: "https://fcm.googleapis.com/a", toJSON: () => ({ endpoint: "https://fcm.googleapis.com/a", keys: {} }), options: {} };
  const sb = { S, DEMO: demo, console, URL, Date, Math, JSON, Uint8Array, String, Number, Object, Array, AbortSignal, Response, atob, store: { get: (k, d) => kept.get(k) ?? d, set: (k, v) => kept.set(k, v) }, safe: f => f, zoneName: () => zone, $: id => id === "note" ? note : { hidden: true },
    document: { hidden: false, createElement: () => ({ addEventListener() {} }), addEventListener() {} }, setInterval() {}, note: t => notes.push(t), hideNote() {}, tx: (k, v) => k + ":" + (v?.p ?? ""), L8: () => ({ gpsAt: ["Beirut", "Cairo", "Amman"] }), locate() {},
    canNotify: () => true, pushApi: () => "https://x.test", movedKm: () => 99, PushManager: class {}, navigator: { serviceWorker: { ready: Promise.resolve({ pushManager: { getSubscription: async () => { posts.push("reached"); throw new Error("stop"); } } }) } }, pushLive: false };
  sb.window = sb; sb.globalThis = sb; vm.createContext(sb);
  vm.runInContext(app.match(/const gpsFake = .*/)[0].replace("const", "var") + "\nfunction pushSync(){}\n" + seg(read("ui8.js"), "  let gpsTold = false;", "  // ---------- הפעלה") + "\n" + seg(app, "async function pushSend(force) {", "\n}\n") + "\n}", sb);
  await vm.runInContext("pushSend(true)", sb).catch(() => {});
  return { notes, sent: posts.length > 0 };
}
test("a disrupted location saved by an older version is explained on opening and not sent to the server", async () => {
  assert.deepEqual(await open(), { notes: ["gpsSaved:Beirut"], sent: false });
  assert.deepEqual(await open({ me: [30.1219, 31.4056] }), { notes: ["gpsSaved:Cairo"], sent: false });
});
test("a place picked by hand, an approval that is still valid, a normal place and a local clock are sent as before, with no message", async () => {
  for (const o of [{ manual: true }, { approved: Date.now() + 60000 }, { me: TLV }, { zone: "Asia/Beirut" }]) assert.deepEqual(await open(o), { notes: [], sent: true }, JSON.stringify(o));
  assert.equal((await open({ approved: Date.now() - 1 })).sent, false, "an approval that ended"); assert.deepEqual((await open({ demo: true })).notes, []);
});

const N = Date.UTC(2026, 11, 24, 12), ac = (hex, o = {}) => ({ hex, flight: "ELY1", t: "B738", lat: 32.3, lon: 34.78, track: 180, gs: 300, alt_baro: 9000, seen_pos: 0, category: "A3", ...o });
function client() { let now = N; const c = makeClient({ Date: class extends Date { constructor(...a) { super(...(a.length ? a : [now])); } static now() { return now; } } }); return { ...c, at: s => { now = N + s * 1000; } }; }
test("a partial answer keeps a plane it does not contain, marked old, for 90 seconds; a full answer removes it as before", () => {
  const c = client(), far = ac("abc999", { lat: 33 }); c.ingest([ac("abc123"), far]);
  c.at(15); c.ingest([far], 0, true, true); assert.equal(c.planes.get("abc123").stale, false, "15 seconds is still normal");
  c.at(30); c.ingest([far], 0, true, true); assert.equal(c.planes.get("abc123").stale, true); assert.equal(c.planes.get("abc999").stale, false);
  c.at(45); c.ingest([ac("abc123", { lat: 32.24 }), far], 0, true, true); assert.equal(c.planes.get("abc123").stale, false, "back");
  c.at(140); c.ingest([far], 0, true, true); assert.equal(c.planes.has("abc123"), false, "not forever");
  const f = client(); f.ingest([ac("abc123"), far]); f.at(30); f.ingest([far]); assert.equal(f.planes.has("abc123"), false);
});
test("a plane kept only by a partial answer never alerts", () => {
  const go = partial => { const c = client(); c.ingest([ac("abc123", { lat: 32.085 + 0.25 })]); c.at(30); c.ingest(partial ? [] : [ac("abc123", { lat: 32.085 + 0.208 })], 0, true, partial); for (const p of c.planes.values()) c.enrich(p); c.checkAlerts(); return c.fired.length; };
  assert.equal(go(false), 1, "the same plane, reported again, does alert"); assert.equal(go(true), 0);
});
test("the card of an old plane says when it was last seen, and does not tell where to look", () => {
  const p = { hex: "abc123", seen: Date.now() - 30000, ageS: 5, km: 11, cpaT: 60, cpaKm: 1, stale: true }, u = { className: "", dataset: {}, set innerHTML(v) { this.html = v; }, get innerHTML() { return this.html; } }, top = {};
  const sh = { querySelector: q => q === ".live .skyline" ? {} : q === ":scope > .top" ? top : null, querySelectorAll: () => [], insertBefore() {} };
  const sb = { planes: new Map([["abc123", p]]), picked: "abc123", solo: null, window: { skyUi8Debug: true }, console, Math, Number, Date, $: () => sh, document: { createElement: () => u }, t: k => k, mins: x => x, lookLine: () => "LOOK", svg: () => "", esc: x => x, tx: (k, v) => k + ":" + v.s, ago: x => x };
  vm.createContext(sb); vm.runInContext("var drawSheet = () => {};\n" + read("ui8.js").match(/const ageOf = .*/)[0] + "\n" + seg(read("ui8.js"), "  const baseSheet = drawSheet;", "  const basePick = pick;"), sb);
  sb.drawSheet(); assert.match(u.dataset.u8, /^seen:3[56]$/); p.stale = false; sb.drawSheet(); assert.match(u.dataset.u8, /LOOK/);
});
test("the closest list gives no arrival time for an old plane", () => {
  const js = read("ui8.js"), sb = { t: (k, v) => k + (v?.t ?? ""), mins: x => x, esc: x => x, tx: (k, v) => k + v.s, ago: x => x, typeName: () => "T", dir: () => "N", Math, Number, Date };
  vm.createContext(sb); vm.runInContext(js.match(/const ageOf = .*/)[0] + "\n" + js.match(/const num = s => .*/)[0] + "\n" + seg(js, "  function rowText(p) {", "  function renderRows("), sb);
  const p = { stale: true, seen: Date.now() - 30000, ageS: 0, km: 5, bearing: 0, motionKnown: true, cpaT: 196 }; assert.doesNotMatch(sb.rowText(p), /196/); assert.match(sb.rowText(p), /seen3/); assert.match(sb.rowText({ ...p, stale: false }), /in196/);
});
test("alert status and the test button explain a disrupted saved location, and go back to normal without one", () => {
  const el = { textContent: "" }, on = [], S = { me: BEIRUT, meManual: false }, sb = { S, DEMO: false, store: { get: (k, d) => d }, zoneName: () => "Asia/Jerusalem", canNotify: () => true, Date, L8: () => ({ gpsAt: ["Beirut"] }), tx: (k, v) => k + ":" + v.p, $: id => id === "push-status" ? el : { addEventListener: (k, f, c) => on.push([f, c]) } };
  sb.window = sb; vm.createContext(sb); vm.runInContext(app.match(/const gpsFake = .*/)[0].replace("const", "var") + '\nfunction pushStatus() { $("push-status").textContent = "on"; }\n' + seg(read("ui8.js"), "  const heldText =", "  // ---------- שיבוש GPS"), sb);
  assert.equal(el.textContent, "gpsPush:Beirut"); let stopped = 0; const tap = () => on[0][0]({ stopImmediatePropagation: () => stopped++ }); assert.equal(on[0][1], true, "before the button's own handler"); tap(); assert.equal(stopped, 1);
  S.meManual = true; sb.pushStatus(); assert.equal(el.textContent, "on"); tap(); assert.equal(stopped, 1);
});
