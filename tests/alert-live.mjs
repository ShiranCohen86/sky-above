// סביבת בדיקה להתראות שמחכות: הקוד האמיתי של ui8.js ו-app.js, עם מטוס ושעון שזזים.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { makeClient } from "./client-harness.mjs";
const ui8 = readFileSync(new URL("../ui8.js", import.meta.url), "utf8");
const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const seg = (s, a, b) => { const i = s.indexOf(a), j = s.indexOf(b, i); assert.ok(i >= 0 && j > i, a); return s.slice(i, j); };
export const KMLAT = 110.57;

// voice: גם showAlert וההקראה הם הקוד האמיתי מ-app.js, ומה שנאמר נאסף ב-said
export function setup({ voice = false, late = false } = {}) {
  let now = Date.UTC(2026, 11, 23, 12), hidden = false, observers = [], timers = [];
  class FakeDate extends Date { constructor(...a) { a.length ? super(...a) : super(now); } static now() { return now; } }
  const c = makeClient({ Date: FakeDate }), sb = c.sb;
  const box = { children: [], prepend(b) { this.children.unshift(b); }, get firstElementChild() { return this.children[0]; }, get firstChild() { return this.children[0]; }, querySelectorAll: () => [], addEventListener() {} };
  const mk = p => { const txt = { innerHTML: "" }, cls = new Set(); return { dataset: { hex: p.hex }, setAttribute() {}, txt, cls, classList: { toggle: (k, v) => v ? cls.add(k) : cls.delete(k) },
    insertAdjacentHTML() {}, querySelector: q => q === ".alert-txt" ? txt : q === ".u8-mute" ? {} : null }; };
  Object.assign(sb, {
    $: id => id === "alerts" ? box : null, esc: s => String(s), num: s => String(s), fmt: n => String(Math.round(n)), svg: () => "", typeName: p => p.info?.en || p.t || "aircraft",
    dir: b => ["N", "NE", "E", "SE", "S", "SW", "W", "NW"][Math.round(b / 45) % 8], safe: f => f, U: () => ({}),
    t: (k, v) => k === "in" ? "in " + v.t : k, mins: s => Math.round(s / 60) + "m", tx: (k, v) => v ? `${k} ${Object.values(v)[0]}` : k,
    getComputedStyle: b => ({ display: b.hide ?? hidden ? "none" : "flex" }), addEventListener: (ev, f) => observers.push(f), setInterval: f => timers.push(f),
    MutationObserver: class { constructor(f) { observers.push(f); } observe() {} }, showAlert: p => { box.prepend(mk(p)); }
  });
  const said = [];
  if (voice) {
    Object.defineProperty(box, "lastChild", { get: () => box.children.at(-1) });
    Object.assign(sb, { said, clearInterval: i => { timers[i - 1] = () => {}; }, setTimeout: () => 0, planeShape: () => "", ctxOf: () => ({}), alertCtxByHex: new Map(), saveRecent() {}, armTop() {},
      dismissAlert: b => { box.children.splice(box.children.indexOf(b), 1); b.isConnected = false; }, alertWording: () => "", swReg: null, classOn: () => false, voiceLangOf: () => "en", sayTpl: () => null,
      beep: k => said.push({ beep: k }) });
    sb.S.lang = "en"; sb.S.pushOff = true; sb.document.createElement = () => mk({}); sb.t = (k, v) => k === "in" ? "in " + v.t : k + (v ? JSON.stringify(v) : "");
    vm.runInContext(seg(app, "function spokenAlert(", "const sampleSay") + seg(app, "function lookLine(", "function checkAlerts(") + seg(app, "let alertOver", "// פוקוס חוזר בסגירה")
      + "function speak(p, when, soon, g, loc) { said.push({ when, soon, km: g?.km, text: spokenAlert(p, when, soon, g, loc, 'en') }); }", sb);
  }
  sb.document.addEventListener = (ev, f) => observers.push(f); sb.document.body = { classList: { contains: () => false } };
  const loadUi8 = () => vm.runInContext("{" + seg(ui8, "  const single = () =>", '  $("alerts")?.addEventListener("click"') + "}", sb); if (!late) loadUi8(); // late: הקובץ מגיע אחרי ההתראה
  const flush = () => { for (const f of [...observers, ...timers]) f(); };
  const api = {
    c, box, flush, said, loadUi8, hide(window) { hidden = true; sb.document.hidden = !window; flush(); }, show() { hidden = false; sb.document.hidden = false; flush(); }, pass(s) { now += s * 1000; },
    // מטוס מדרום למיקום, km ממנו, טס צפונה. fly: עובר זמן ומגיע דיווח חדש מהמקום שאליו הגיע
    plane({ km = 15, gs = 300, ...x } = {}) { api.at = { km, gs, x }; return api.report(); },
    report(fresh = true) { const { km, gs, x } = api.at; c.ingest([{ hex: "abc123", t: "B738", lat: 32.0853 - km / KMLAT, lon: 34.7818, track: 0, gs, alt_baro: 9000, seen_pos: 0, ...x }], 0, fresh); const p = c.planes.get("abc123"); c.enrich(p); return p; },
    fly(s, x = {}) { while (s > 0) { const d = Math.min(20, s); s -= d; now += d * 1000; const q = api.at, tr = x.track ?? q.x.track ?? 0; q.km -= Math.cos(tr * Math.PI / 180) * (q.x.gs ?? q.gs) * 1.852 / 3600 * d; api.at.x = { ...api.at.x, ...x }; api.report(); } },
    alert(p, stage = "a", loc = { id: "me" }) { const g = loc.id === "me" ? p : c.geom(p, loc.ll), soon = stage !== "over" && stage !== "sos"; sb.showAlert(p, { id: "over" }, soon ? "in " + Math.round(g.cpaT / 60) + "m" : "now", soon, stage, g, loc); flush(); return box.children[0]; }
  };
  return api;
}
