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

// ---------- DUET-08: "יום הטיסה שלי" לא ממליץ לצאת בשעה שכבר עברה ----------
async function myDayText(hoursToTakeoff, lang = "he", drive = 45) {
  const now = new Date(2026, 11, 24, 12, 0).getTime(), pad = n => String(n).padStart(2, "0");
  const d = new Date(now + hoursToTakeoff * 3600000);
  const est = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const out = { textContent: "", innerHTML: "" };
  const el = () => ({ classList: { toggle() {}, add() {}, remove() {}, contains: () => false }, querySelector: () => null, querySelectorAll: () => [], addEventListener() {}, setAttribute() {}, insertAdjacentHTML() {}, remove() {}, appendChild() {} });
  const sb = {
    S: { lang, me: [32.08, 34.78], alerts: [] }, me: [32.08, 34.78], DEMO: false, lastDataAt: now, planes: new Map(), ACINFO: {},
    store: { get: (k, def) => k === "sky-ideas" ? { myday: { f: "LY001", m: drive } } : def, set() {} },
    esc: s => String(s ?? ""), $: () => null, t: k => k, note() {}, pushSync() {}, pick() {}, load: async () => 1, loadPhoto() {}, loadJs: async () => {},
    flightNorm: s => s, matchFlight: (c, l) => l.includes(c), navigator: {},
    document: { hidden: false, head: { appendChild() {} }, body: el(), createElement: el, querySelector: () => null, querySelectorAll: () => [], addEventListener() {}, documentElement: el() },
    location: { hash: "", search: "", pathname: "/", origin: "https://x", href: "https://x/" }, history: { replaceState() {}, state: null },
    addEventListener() {}, setInterval() {}, setTimeout() {}, URLSearchParams, URL, AbortSignal: { timeout: () => undefined },
    Date: class extends Date { constructor(...a) { if (a.length) super(...a); else super(now); } static now() { return now; } },
    fetch: async () => ({ ok: true, json: async () => ({ flights: [{ flight: "LY001", sched: est, est, city: { he: "לונדון", en: "London" } }] }) }),
    skyIdeas2: { modal: () => ({ querySelector: s => s === ".i7-day-st" ? out : null, querySelectorAll: () => [], addEventListener() {} }) }
  };
  sb.window = sb; sb.self = sb; sb.globalThis = sb;
  vm.createContext(sb);
  vm.runInContext(await read("ideas7.js"), sb);
  sb.skyIdeas7.myDay();
  for (let i = 0; i < 20; i++) await Promise.resolve();
  await new Promise(r => setImmediate(r));
  return out.innerHTML;
}

test("DUET-08: a leave time that already passed becomes \"leave now\" with the time left to takeoff", async () => {
  // 5 שעות לפני: 17:00 פחות 3 שעות ו-45 דקות = 13:15, בעתיד
  assert.match(await myDayText(5), /כדאי לצאת מהבית עד 13:15/);
  assert.match(await myDayText(5, "en"), /Leave home by 13:15/);
  // 3 שעות לפני: 11:15 כבר עבר
  const he3 = await myDayText(3);
  assert.doesNotMatch(he3, /11:15/);
  assert.match(he3, /כדאי לצאת עכשיו.*3:00 שעות/);
  assert.match(await myDayText(3, "en"), /Leave now.*3:00 hours/);
  // שעה לפני
  assert.match(await myDayText(1), /כדאי לצאת עכשיו.*1:00 שעות/);
  assert.match(await myDayText(0.5, "en"), /Leave now.*30 min/);
});
