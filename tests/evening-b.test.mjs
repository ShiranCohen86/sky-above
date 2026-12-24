// תיקוני סריקת הערב 24.12.2026 (DUET-03/08/11/06): בדיקות התנהגות על הקוד עצמו
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile, writeFile, mkdtemp, cp, rm } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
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
async function myDayText(hoursToTakeoff, lang = "he", drive = 45, status = null) {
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
    fetch: async () => ({ ok: true, json: async () => ({ flights: [{ flight: "LY001", sched: est, est, status, city: { he: "לונדון", en: "London" } }] }) }),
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
  for (const en of ["CANCELED", "DEPARTED"]) for (const h of [5, 2]) assert.doesNotMatch(await myDayText(h, "en", 45, { en }), /Leave/, en);
});

// ---------- DUET-11: מסך הניהול רואה את כל מוני התקרה של היום ----------
test("DUET-11: the admin sees a daily cap reached at a saved place, and the lower overhead cap", async () => {
  const { adminUsers } = await import("../lib/adminusers.mjs");
  const { localTime, DAILY_CAP, TYPE_RESERVE } = await import("../lib/pushhub.mjs");
  const NOW = Date.parse("2026-12-24T10:00:00Z");
  const sub = over => ({ endpoint: "https://fcm.googleapis.com/fcm/send/u1", keys: { p256dh: "BPx", auth: "a" }, lat: 32.08, lon: 34.78, alerts: ["over"], lead: 3, near: 5, lang: "he", quiet: false, zone: "Asia/Jerusalem", updated: NOW, locAt: NOW, places: [{ id: "p1", n: "Grandma secret", lat: 31.7, lon: 35.2, on: true }], ...over });
  const day = localTime(sub(), NOW).day;
  const why = async (caps, over) => {
    const m = new Map([["sub:abcdef0123456789", sub(over)], ...Object.entries(caps)]);
    const st = { get: async k => m.get(k), list: async ({ prefix }) => new Map([...m].filter(([k]) => k.startsWith(prefix))) };
    const [u] = (await adminUsers(st, NOW)).users;
    assert.notEqual(u.state, "invalid");
    assert.doesNotMatch(JSON.stringify(u.why), /Grandma|p1/, "the place is not named");
    return u.why;
  };
  const live = `cap:abcdef0123456789:${day}`, saved = `cap:abcdef0123456789:p1:${day}`, lower = DAILY_CAP - TYPE_RESERVE;
  assert.equal(await why({}), null);
  assert.deepEqual(await why({ [live]: DAILY_CAP }), { code: "cap" });
  assert.deepEqual(await why({ [saved]: DAILY_CAP }), { code: "cap", saved: true });
  assert.deepEqual(await why({ [live]: lower }), { code: "cap-over" });
  assert.deepEqual(await why({ [saved]: lower }), { code: "cap-over", saved: true });
  assert.equal(await why({ [live]: lower }, { alerts: ["heli"] }), null, "the lower cap only limits overhead alerts");
  assert.equal(await why({ [`cap:abcdef0123456789:p1:2020-01-01`]: DAILY_CAP }), null, "an old day doesn't count");
  assert.equal(await why({ [`cap:abcdef0123456789:gone:${day}`]: DAILY_CAP }), null, "a removed place doesn't count");

  // המשפט שהמנהל רואה, מתוך admin.js עצמו
  const src = await read("admin.js");
  const code = src.slice(src.indexOf("const NOALERT = {"), src.indexOf("const PROBLEM = {"));
  const NOALERT = vm.runInNewContext(code + "\nNOALERT", { count: n => String(n), when: x => String(x) });
  assert.match(NOALERT.cap({ code: "cap" }), /במיקום החי/);
  assert.match(NOALERT.cap({ code: "cap", saved: true }), /מקום שמור/);
  assert.match(NOALERT["cap-over"]({ code: "cap-over" }), /ממש מעל.*14/);
  assert.match(NOALERT["cap-over"]({ code: "cap-over", saved: true }), /מקום שמור/);
});

// ---------- DUET-06: "מה חדש" בלי חורים ובלי רשומות ריקות ----------
async function news() {
  const sb = {}; sb.window = sb;
  vm.createContext(sb);
  vm.runInContext(await read("changelog.js"), sb);
  const line = (await read("more.js")).split("\n").filter(l => l.startsWith("window.OLD_NEWS = ") || l.startsWith("if (typeof CHANGELOG"));
  sb.CHANGELOG = sb.window.CHANGELOG;
  vm.runInContext(line.join("\n"), sb);
  return [...sb.CHANGELOG];
}

test("DUET-06: what's new holds the six skipped versions, and no entry that says nothing", async () => {
  const all = await news(), by = new Map(all.map(e => [e.version, e]));
  assert.equal(by.size, all.length, "no version twice");
  for (const v of ["2.17.3", "2.18.0", "2.18.1", "2.39.4", "2.39.5", "2.39.6", "2.53.1", "2.53.2"]) assert.ok(by.has(v), v);
  const empty = /^\P{L}*(תיקון|Fix|Sentry|Clarity( off| כבוי)?|עיצוב|Design|🛠 שיפורים|🛠 Improvements)$/u;
  for (const e of all) for (const s of [...e.he, ...e.en]) assert.doesNotMatch(s, empty, e.version);
});

// מריצים את scripts/check.mjs האמיתי על עותק של הריפו, בלי .git (כמו שכפול רדוד ב-CI)
async function checkOnCopy(change) {
  const dir = await mkdtemp(join(tmpdir(), "sky-check-"));
  try {
    await cp(fileURLToPath(new URL("../", import.meta.url)), dir, { recursive: true, filter: f => !/[\\/](\.git|node_modules)$/.test(f) });
    for (const [file, fn] of Object.entries(change)) await writeFile(join(dir, file), fn(await readFile(join(dir, file), "utf8")));
    return spawnSync(process.execPath, [join(dir, "scripts/check.mjs")], { encoding: "utf8" }).stderr;
  } finally { await rm(dir, { recursive: true, force: true }); }
}
const drop = v => s => { const out = s.replace(new RegExp(`\\{"version": "${v.replaceAll(".", "\\.")}"[^}]*\\},`), ""); assert.notEqual(out, s, "nothing was removed"); return out; };

test("DUET-06: npm run check fails when a shipped version is missing from what's new", async () => {
  const gone = /what's new is missing shipped version/;
  assert.doesNotMatch(await checkOnCopy({}), gone);
  assert.match(await checkOnCopy({ "more.js": drop("2.39.5") }), /missing shipped version 2\.39\.5/);
  // שחרור שמחליף את הרשומה ב-changelog.js ושוכח להעביר את הקודמת ל-OLD_NEWS
  const v = (await read("changelog.js")).match(/APP_VERSION = "([\d.]+)"/)[1];
  const next = await checkOnCopy({ "changelog.js": s => s.replaceAll(`"${v}"`, '"99.0.0"') });
  assert.match(next, new RegExp(`missing shipped version ${v.replaceAll(".", "\\.")}`));
  assert.match(next, /99\.0\.0 is not listed in scripts\/shipped-versions\.txt/);
});
