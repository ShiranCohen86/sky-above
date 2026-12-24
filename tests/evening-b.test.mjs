// תיקוני סריקת הערב 24.12.2026 (DUET-03/06/08/11): בדיקות התנהגות על הקוד עצמו
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const read = f => readFile(new URL("../" + f, import.meta.url), "utf8");

// ---------- DUET-03: "השבוע" הוא 7 ימים בלוח ולא 7 ימי שימוש ----------
const dayKey = back => { const d = new Date(); d.setDate(d.getDate() - back); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
async function load6(LS, planes = []) {
  const modals = [], rects = [], el = () => ({ classList: { toggle() {}, add() {}, remove() {}, contains: () => false }, querySelector: () => null, querySelectorAll: () => [], addEventListener() {}, setAttribute() {}, insertAdjacentHTML() {}, remove() {} });
  const layer = () => ({ addTo() { return this; }, fitBounds() {}, remove() {} });
  const sb = {
    S: { lang: "en", me: [32.08, 34.78], alerts: [] }, DEMO: false, lastDataAt: Date.now(),
    planes: new Map(planes.map(p => [p.hex, p])), EXTRA: new Map(),
    store: { get: (k, d) => k in LS ? LS[k] : d, set: (k, v) => { LS[k] = v; } },
    esc: s => String(s), $: () => null, t: k => k, typeName: () => "A320", label: p => p.call, note() {}, pushSync() {}, loadExtra() {}, OVER_KM: 2, dir: () => "east",
    L: { map: layer, rectangle: b => { rects.push(b); return layer(); }, circleMarker: layer, tileLayer: layer },
    document: { hidden: false, head: { appendChild() {} }, body: el(), createElement: el, querySelector: () => null, querySelectorAll: () => [], addEventListener() {}, documentElement: el() },
    location: { hash: "", search: "", pathname: "/" }, history: { replaceState() {} }, addEventListener() {}, setInterval() {}, setTimeout: fn => { fn(); return 0; },
    URLSearchParams, fetch: async () => ({ ok: false }), AbortSignal: { timeout: () => undefined },
    window: { skyIdeas2: { modal: (title, body) => { const box = { body, querySelector: () => el(), querySelectorAll: () => [], addEventListener() {} }; modals.push(box); return box; } } }
  };
  sb.window.window = sb.window;
  vm.createContext(sb);
  vm.runInContext(await read("ideas6.js"), sb);
  return { I: sb.window.skyIdeas6, modals, rects };
}
const week = (...backs) => Object.fromEntries(backs.map(b => [dayKey(b), { h: [`p${b}a`, `p${b}b`], c: [`C${b}`] }]));
const heatDays = (...backs) => Object.fromEntries(backs.map(b => [dayKey(b), { [`32.${10 + b % 80},34.78`]: 1 }]));

test("DUET-03: the weekly summary counts the last 7 calendar days, not the last 7 days of use", async () => {
  // פתיחה אחת בחודש: רק היום ולפני 6 ימים הם "השבוע"
  const { I } = await load6({ "sky-week": week(0, 6, 7, 30, 60, 90) });
  const s = I.weekStats();
  assert.equal(s.days, 2);
  assert.equal(s.n, 4);
  assert.equal(s.c, 2);
  // שבוע רגיל נספר כמו קודם
  const full = await load6({ "sky-week": week(0, 1, 2, 3, 4, 5, 6) });
  assert.equal(full.I.weekStats().n, 14);
  assert.equal(full.I.weekStats().days, 7);
});

test("DUET-03: the heat map draws only the last 7 calendar days", async () => {
  const { I, rects } = await load6({ "sky-heat": heatDays(0, 1, 2, 3, 4, 20, 40, 60) });
  I.heatmap();
  assert.equal(rects.length, 5);
});

test("DUET-03: collecting drops days older than a week from both stores", async () => {
  const LS = { "sky-heat": heatDays(1, 6, 7, 45), "sky-week": week(1, 6, 7, 45) };
  const { I } = await load6(LS, [{ hex: "abc", call: "ELY1", km: 3, lat: 32.08, lon: 34.79, stale: false }]);
  I.collect();
  for (const k of ["sky-heat", "sky-week"]) assert.deepEqual(Object.keys(LS[k]).sort(), [dayKey(6), dayKey(1), dayKey(0)], k);
});
