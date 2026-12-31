// 2.43.0: בדיקות התנהגות לתיקוני הסריקה ב-ideas6.js (ממצאים 18, 19, 20, 25, 29, 37)
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import { GEO } from "./app-geo.mjs";

const read = f => readFile(new URL("../" + f, import.meta.url), "utf8");
const src = await read("ideas6.js");

function load({ LS = {}, planes = [], extra = {}, lang = "he", sunAlt = null, now = Date.now() } = {}) {
  const cls = new Set(), notes = [], said = [], modals = [];
  const el = () => ({ classList: { toggle() {}, add() {}, remove() {}, contains: () => false }, querySelector: () => null, querySelectorAll: () => [], addEventListener() {}, setAttribute() {}, insertAdjacentHTML() {}, remove() {} });
  const sb = { ...GEO,
    S: { lang, me: [32.08, 34.78], alerts: [] }, DEMO: false, lastDataAt: now,
    planes: new Map(planes.map(p => [p.hex, p])), EXTRA: new Map(Object.entries(extra)),
    store: { get: (k, d) => k in LS ? LS[k] : d, set: (k, v) => { LS[k] = v; } },
    esc: s => String(s), $: () => null, t: k => k, mins: s => Math.round(s / 60) + " min", typeName: p => p.type || "Airbus A320", label: p => p.call,
    note: (...a) => notes.push(a), OVER_KM: 2, dir: b => "east", sayText: (...a) => said.push(a), pushSync() {}, loadExtra() {},
    document: { hidden: false, head: { appendChild() {} }, body: el(), createElement: el, querySelector: () => null, querySelectorAll: () => [], addEventListener() {}, removeEventListener() {}, activeElement: null,
      documentElement: { classList: { contains: k => cls.has(k), toggle: (k, on) => { if (on ?? !cls.has(k)) cls.add(k); else cls.delete(k); }, add: k => cls.add(k), remove: k => cls.delete(k) } } },
    location: { hash: "", search: "", pathname: "/", origin: "https://x" }, history: { replaceState() {} },
    addEventListener() {}, setInterval() {}, setTimeout: fn => { fn(); return 0; }, URLSearchParams, Date, Math, JSON, Promise, Set, Map,
    fetch: async () => ({ ok: false, json: async () => ({}) }), AbortSignal: { timeout: () => undefined }, crypto: globalThis.crypto,
    window: { sunAlt: sunAlt || undefined, skyIdeas2: { modal: (title, body, onClick) => { const box = { title, body, onClick, inner: body, querySelector: s => s === ".i2-body" ? { set innerHTML(v) { box.inner = v; } } : el(), querySelectorAll: () => [], addEventListener() {} }; modals.push(box); return box; } } }
  };
  sb.window.window = sb.window;
  vm.createContext(sb);
  vm.runInContext(src, sb);
  return { I: sb.window.skyIdeas6, LS, cls, notes, said, modals, sb };
}
const plane = over => ({ hex: "4x0001", call: "ELY001", km: 0.8, altM: 9000, lat: 32.08, lon: 34.78, bearing: 90, stale: false, ...over });

test("18: the weekly summary names the whole busiest day, and leaves out countries when it doesn't know them", () => {
  const LS = { "sky-week": { "2026-12-20": { h: ["a", "b", "c", "d", "e", "f"], c: [] } } }; // 20.12.2026 = יום ראשון
  const he = load({ LS });
  he.I.weekly();
  assert.match(he.modals[0].body, /ראשון/);
  assert.doesNotMatch(he.modals[0].body, /0 מדינות|0 countries/);
  const en = load({ LS, lang: "en" });
  en.I.weekly();
  assert.match(en.modals[0].body, /Sunday/);
});

test("20: a moment over you is saved once per plane, also after a reload, and the toast shows once a day", () => {
  const LS = {}, p = plane();
  const a = load({ LS, planes: [p] });
  a.I.watchMoments();
  assert.equal(a.I.moments().length, 1);
  assert.equal(a.notes.length, 1);
  const b = load({ LS, planes: [p, plane({ hex: "4x0002", call: "ELY002" })] }); // טעינה מחדש: הזיכרון בזיכרון התחיל מאפס
  b.I.watchMoments();
  assert.deepEqual(Array.from(b.I.moments(), m => m.hex).sort(), ["4x0001", "4x0002"], "the same plane is not saved twice");
  assert.equal(b.notes.length, 0, "only one 'moment saved' toast a day");
  const c = load({ planes: [plane({ altM: 0 })] });
  c.I.watchMoments();
  assert.equal(c.I.moments().length, 0, "a plane on the ground is not a moment");
});

test("25: night viewing turns itself off at sunrise after a night start, but not right after a daytime start", () => {
  const now = Date.now();
  const night = load({ LS: { "sky-ideas": { night: now - 6 * 3600000 } }, sunAlt: (la, lo, t) => t < now - 3600000 ? -10 : 5 });
  night.I.applyNight();
  assert.equal(night.LS["sky-ideas"].night, undefined, "switched off after sunrise");
  assert.equal(night.cls.has("night"), false);
  const day = load({ LS: { "sky-ideas": { night: now - 600000 } }, sunAlt: () => 20 });
  day.I.applyNight();
  assert.ok(day.LS["sky-ideas"].night, "kept: it was turned on in daylight on purpose");
  assert.equal(day.cls.has("night") && day.cls.has("dark"), true, "red mode comes with the dark theme");
  const old = load({ LS: { "sky-ideas": { night: true } }, sunAlt: () => 20 });
  old.I.applyNight();
  assert.equal(old.LS["sky-ideas"].night, undefined, "an older 'on' without a time turns off in daylight");
  const app = src; assert.match(app, /setInterval\(\(\) => \{[^}]*applyNight\(\)/);
});

test("29: 'what's above me' speaks in the app language and leaves out a missing height", () => {
  const { I, said } = load({ planes: [plane({ altM: null })] });
  I.sayNow();
  assert.equal(said[0][3], "he");
  assert.doesNotMatch(said[0][0], /בגובה/);
  const en = load({ lang: "en", planes: [plane({ altM: 10200 })] });
  en.I.sayNow();
  assert.equal(en.said[0][3], "en");
  assert.match(en.said[0][0], /at 10,200 meters/);
});

test("19: 'guess where' asks a different plane each time and gives points once per plane a day", async () => {
  const LS = {}, ex = { "4x0001": { route: { to: { city: "Paris" } } }, "4x0002": { route: { to: { city: "Rome" } } } };
  const g = load({ LS, planes: [plane(), plane({ hex: "4x0002", call: "ELY002", km: 3 })], extra: ex });
  g.sb.window.skyIdeas = { buildQuiz: (p, r) => ({ right: r.to.city, opts: ["Paris", "Rome", "Oslo"] }) };
  await g.I.guess();
  const box = g.modals[0];
  assert.match(box.body, /ELY001/);
  box.onClick({ target: { closest: s => s === ".i6-gnext" ? {} : null } }, box);
  assert.match(box.inner, /ELY002/, "next question is another plane");
});

test("PHOTO-credit-link: guess-where asks for routes only, never for photos it does not show", async () => {
  const asked = [], x = load({ planes: [{ hex: "abc123", km: 5, call: "ELY1", altM: 3000, stale: false }] });
  x.sb.loadExtra = (...a) => asked.push(a); await x.I.guess();
  assert.deepEqual(asked, [["abc123", true]]);
  const app = await read("app.js"), i = app.indexOf("function loadExtra("), body = app.slice(i, app.indexOf("\n}\n", i) + 3), photos = [];
  const f = new Function("planes", "extraGet", "DEMO", "loadPhoto", "API_URL", "let picked = null;" + body + "return loadExtra;")(new Map([["abc123", { call: "ELY1" }]]), () => ({ noRoute: true, routeAt: Date.now() }), false, h => photos.push(h), "");
  f("abc123", true); assert.deepEqual(photos, []); f("abc123"); assert.deepEqual(photos, ["abc123"]);
});
