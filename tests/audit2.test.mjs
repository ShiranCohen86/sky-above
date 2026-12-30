// טסטי רגרסיה לביקורת החוזרת (A2): שחזור לפני תיקון, הוכחה אחריו.
import { test } from "node:test";
import assert from "node:assert/strict";
globalThis.window ??= globalThis; await import("../cats.js"); // landSec האמיתי
import { readFile } from "node:fs/promises";
import { pick } from "../lib/alerts.mjs";
import { bestReport } from "../lib/flights.mjs";
import { run, validSub, metrics } from "../lib/pushhub.mjs";
import { adminAttempt, listAudit, listNotes } from "../lib/feedback.mjs";
import { corsHeaders } from "../lib/cors.mjs";
import vm from "node:vm";

const dlon = (a, b) => ((a - b + 540) % 360) - 180;
const app = (await readFile(new URL("../app.js", import.meta.url), "utf8")) + "\n" + (await readFile(new URL("../more.js", import.meta.url), "utf8"));
// ingest מסיר מטוסים ישנים דרך dropOld (כלל הסרה אחד, ביקורת P3-3): מוציאים גם אותו לאותו הקשר
const withDropOld = (name, sandbox) => {
  if (name !== "ingest") return "";
  const i = app.indexOf("function dropOld(");
  if (!("sosFirst" in sandbox)) sandbox.sosFirst = new Map();
  return app.slice(i, app.indexOf("\n}\n", i) + 3) + "\n";
};
const extractFn = (name, sandbox) => {
  const start = app.indexOf(`function ${name}(`);
  assert.notEqual(start, -1, `${name} not found`);
  return vm.runInNewContext(`${withDropOld(name, sandbox)}${app.slice(start, app.indexOf("\n}\n", start) + 3)}\n${name};`, sandbox);
};

test("A2-01 no inline script in any page (CSP blocks it)", async () => {
  for (const f of ["index.html", "privacy.html", "admin.html"]) {
    const html = await readFile(new URL("../" + f, import.meta.url), "utf8");
    assert.doesNotMatch(html, /<script(?![^>]*\bsrc=)[^>]*>/, f);
  }
  const privacy = await readFile(new URL("../privacy.html", import.meta.url), "utf8");
  assert.match(privacy, /src="privacy\.js"/);
});

test("A2-02 approaching alert fires once over 10 ticks, not every second", () => {
  let shown = 0;
  const p = { hex: "abc123", hot: true, suspect: false, t0: Date.now(), alerted: 0, km: 30, cpaT: 150, cpaKm: 2, kmh: 800, gsKnown: true, motionKnown: true, cats: ["wide"] };
  const sandbox = {
    alertedAt: new Map(), planes: new Map([["abc123", p]]), S: { lead: 3, near: 5, me: [32, 34.8], alerts: ["wide"] }, DEMO: false,
    CATS: [{ id: "wide" }, { id: "over" }],
    alertCooldown: () => 20 * 60000,
    alertableOf: x => !x?.dis && x?.disputed !== 1 && !(x?.rel < 40), alertDecision: () => "soon", alertStageDue: (p, l, n, done) => done.length ? null : "t180", nearFor: () => 5, alertLocs: () => [{ id: "me", name: "me", ll: [32, 34.8] }], geom: p => p, movedKm: () => 99, FLIGHT_CAT: { id: "flight" }, store: { get: () => ({}), set: () => {} }, SOS_ONCE_MS: 86400000,
    loadPhoto: () => {}, showAlert: () => shown++, t: k => k, mins: () => "x", $: () => ({ hidden: true }), document: { hidden: false }, canNotify: () => true
  };
  const check = extractFn("checkAlerts", sandbox);
  for (let i = 0; i < 10; i++) check();
  assert.equal(shown, 1);
});

test("A2-06 no location: no alerts at all", () => {
  let shown = 0;
  const p = { hex: "abc123", hot: true, suspect: false, t0: Date.now(), alerted: 0, km: 1, cpaT: 10, cpaKm: 0, kmh: 800, gsKnown: true, motionKnown: true, cats: ["wide"] };
  const sandbox = {
    alertedAt: new Map(), planes: new Map([["abc123", p]]), S: { lead: 3, near: 5, me: null, alerts: ["wide"] }, DEMO: false,
    CATS: [{ id: "wide" }, { id: "over" }], alertCooldown: () => 0,
    alertableOf: x => !x?.dis && x?.disputed !== 1 && !(x?.rel < 40), alertDecision: () => "soon", alertStageDue: () => "t180", nearFor: () => 5, alertLocs: () => [], geom: p => p, movedKm: () => 99, FLIGHT_CAT: { id: "flight" }, store: { get: () => ({}), set: () => {} }, SOS_ONCE_MS: 86400000, loadPhoto: () => {}, showAlert: () => shown++, t: k => k, mins: () => "x", $: () => ({ hidden: true }), document: { hidden: false }, canNotify: () => true
  };
  extractFn("checkAlerts", sandbox)();
  assert.equal(shown, 0);
});

test("A2-13 trail gradient is mirrored in RTL", async () => {
  const css = await readFile(new URL("../style.css", import.meta.url), "utf8");
  assert.match(css, /\[dir=rtl\] \.trailkey \.grad\{background:linear-gradient\(-90deg/);
});

test("every shipped JS file parses (CI syntax gate, locally too)", async () => {
  const { readdir } = await import("node:fs/promises");
  const files = ["app.js", "cats.js", "data.js", "lang.js", "config.js", "changelog.js", "privacy.js", "admin.js", "sw.js"];
  for (const d of ["lib", "worker/src", "scripts"]) {
    for (const f of await readdir(new URL("../" + d, import.meta.url))) if (/\.m?js$/.test(f)) files.push(d + "/" + f);
  }
  const { execFileSync } = await import("node:child_process");
  for (const f of files) execFileSync(process.execPath, ["--check", new URL("../" + f, import.meta.url).pathname]);
});

test("A2-03/21 cleanRecord drops malformed, normalizes case, bounds sanity", () => {
  const clean = extractFn("cleanRecord", {});
  assert.equal(clean({ hex: "ABC123", flight: 123, lat: 32, lon: 34, t: "b738", gs: 9999, track: 370 }).flight, undefined);
  const c = clean({ hex: "ABC123", flight: " ely1 ", lat: 32, lon: 34, t: "b738", gs: 400, track: 370 });
  assert.equal(c.hex, "abc123"); assert.equal(c.flight, "ELY1"); assert.equal(c.t, "B738"); assert.equal(c.track, 10);
  assert.equal(clean({ hex: "x", lat: 32, lon: 34 }), null);
  assert.equal(clean(null), null);
});

test("A2-04/20/21 ingest: jump needs confirmation, stale flagged, missing vs unknown", () => {
  const planes = new Map();
  const kyAt = () => 111, kxAt = () => 94;
  const ingest = extractFn("ingest", { landSec: a => globalThis.landSec(a), alertedAt: new Map(), planes, cleanRecord: extractFn("cleanRecord", {}), dlon,
    infoFor: () => ({ name: "x", cats: [] }), title: s => s || "", tracked: null, DEMO: false,
    map: { removeLayer() {} }, kyAt, kxAt, EXTRA: new Map(), picked: null, extraSweep: () => {}, sosOf: () => "", sosSeen: () => "", ghost: new Map(), onGround: () => false });
  const base = { hex: "abc123", flight: "ELY1", lat: 32, lon: 34.8, gs: 400, track: 90, alt_baro: 10000, seen_pos: 0 };
  ingest([base, { hex: "bad", lat: "x" }, null]);
  const p = planes.get("abc123");
  assert.equal(p.vsKnown, false); assert.equal(p.vs, null);
  ingest([{ ...base, lat: 33.5, seen_pos: 300 }]); // קפיצה + ישן: נדחה, לא מתקבל אחרי זמן
  assert.equal(p.lat0, 32); assert.equal(p.suspect, true);
  ingest([{ ...base, lat: 33.51, seen_pos: 300 }]); // אותו רגע דיווח שוב (מטמון): לא מאשר (סריקה 6, ממצא 2)
  assert.equal(p.lat0, 32);
  ingest([{ ...base, lat: 33.51, seen_pos: 290 }]); // דיווח חדש יותר ועקבי מאשר
  assert.equal(p.lat0, 33.51); assert.equal(p.stale, true);
});

test("A2-22/28 date line distance and consensus donor rules", () => {
  const sub = { lat: 0, lon: 179.95, near: 20, lead: 3, alerts: ["wide"], lang: "en" };
  const a = { hex: "abc123", flight: "ELY1", t: "B77W", lat: 0, lon: -179.95, gs: 400, track: 270, alt_baro: 35000, seen_pos: 0 };
  const got = pick(sub, [a], () => 0);
  assert.ok(got.length && /passes over you/.test(got[0].payload.title), JSON.stringify(got));
  const best = { hex: "abc123", lat: 32, lon: 34.8, seen_pos: 0 };
  const groundDonor = { hex: "abc123", lat: 32, lon: 34.8, alt_baro: "ground", t: "B738", seen_pos: 0 };
  const farDonor = { hex: "abc123", lat: 32.5, lon: 35.3, flight: "XXX1", seen_pos: 0 };
  const out = bestReport([best, groundDonor, farDonor]);
  assert.equal(out.alt_baro, undefined); // תורם "על הקרקע" לא מסתיר מטוס
  assert.equal(out.flight, undefined); // תורם רחוק לא תורם זהות
});

const memStore = seed => {
  const m = new Map(Object.entries(seed || {}));
  return { get: async k => m.get(k), put: async (k, v) => m.set(k, v), delete: async k => m.delete(k),
    list: async ({ prefix }) => new Map([...m].filter(([k]) => k.startsWith(prefix))), _m: m };
};
const A2_NOW = Date.parse("2026-12-20T10:00:00Z"); // זמן קבוע: הטסט לא תלוי בשעת ההרצה (שעות שקט 23–07)
const goodSub = { endpoint: "https://fcm.googleapis.com/x", keys: { p256dh: "k", auth: "a" },
  lat: 32, lon: 34.8, alerts: ["wide"], lead: 3, near: 20, lang: "en", quiet: false, updated: A2_NOW };
const inbound = [{ hex: "abc123", flight: "ELY1", t: "B77W", lat: 32.1, lon: 34.8, gs: 400, track: 180, alt_baro: 35000, seen_pos: 0 }];

test("A2-05/10/17 corrupt record isolated, metrics recorded, permanent error disables", async () => {
  const st = memStore({ "sub:good": goodSub, "sub:bad": "garbage", "q:x": { at: "soon" }, "fbm:y": 42 });
  let sends = 0;
  const stats = await run(st, async () => inbound, async () => { sends++; return 403; }, A2_NOW);
  assert.equal(sends, 1); // המנוי התקין קיבל ניסיון למרות הרשומות הפגומות
  assert.ok(st._m.get("sub:good").disabledUntil > A2_NOW); // 403 קבוע: השבתה, לא ניסיון כל דקה
  const m = await metrics(st);
  assert.ok(m && m.lastRunAt && m.runs >= 1);
  assert.equal(validSub("garbage"), false);
  assert.deepEqual(await listNotes(st), []);
});

test("A2-14/15 CORS vary always; audit log keeps failures, not successes/blocked spam", async () => {
  const req = o => ({ headers: { get: h => h.toLowerCase() === "origin" ? o : null } });
  assert.equal(corsHeaders(req("https://evil.example")).Vary, "Origin");
  assert.equal(corsHeaders(req("https://sky-above.shiranc86.workers.dev"))["Access-Control-Allow-Origin"],
    "https://sky-above.shiranc86.workers.dev");
  const st = memStore();
  await adminAttempt(st, "a", false);
  for (let i = 0; i < 60; i++) await adminAttempt(st, "b", true);
  const log = await listAudit(st);
  assert.equal(log.length, 1); assert.equal(log[0].ok, false);
});

test("A2-30/31/36 manual location + quiet hours wired; static check passes in tests", async () => {
  assert.match(app, /setManual/); assert.match(app, /CITIES/); assert.match(app, /use-center/);
  assert.match(app, /S\.quiet/);
  const hub = await readFile(new URL("../lib/pushhub.mjs", import.meta.url), "utf8");
  assert.match(hub, /cap:/); assert.match(hub, /AUTH_PAUSES/); // השהיית אימות מדורגת, לא שבוע
  const { execFileSync } = await import("node:child_process");
  execFileSync(process.execPath, ["scripts/check.mjs"], { cwd: new URL("..", import.meta.url).pathname });
});
