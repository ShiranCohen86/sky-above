// טסטים לאמינות הלקוח: הגדרות פגומות, טעינות חופפות וניסיון חוזר למסלול/תמונה.
// הרצה: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
globalThis.window ??= globalThis; await import("../cats.js"); // landSec האמיתי
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const app = (await readFile(new URL("../app.js", import.meta.url), "utf8")) + "\n" + (await readFile(new URL("../more.js", import.meta.url), "utf8"));
const kyAt = lat => 111.13292 - 0.55982 * Math.cos(2 * lat * Math.PI / 180) + 0.00117 * Math.cos(4 * lat * Math.PI / 180);
const kxAt = lat => Math.max(5, 111.32 * Math.cos(lat * Math.PI / 180));
const dlon = (a, b) => ((a - b + 540) % 360) - 180;
// מחלץ פונקציה אחת מ-app.js ומריץ אותה עם תלויות מדומות
// ingest מסיר מטוסים ישנים דרך dropOld (כלל הסרה אחד, ביקורת P3-3): מוציאים גם אותו לאותו הקשר
const withDropOld = (name, sandbox) => {
  if (name !== "ingest") return "";
  const i = app.indexOf("function dropOld(");
  if (!("sosFirst" in sandbox)) sandbox.sosFirst = new Map();
  return app.slice(i, app.indexOf("\n}\n", i) + 3) + "\n";
};
function extractFn(name, sandbox) {
  const start = app.indexOf(`function ${name}(`);
  assert.notEqual(start, -1, `${name} not found`);
  const end = app.indexOf("\n}\n", start) + 3;
  return vm.runInNewContext(`${withDropOld(name, sandbox)}${app.slice(start, end)}\n${name};`, sandbox);
}

test("cleanSettings falls back per-field on corrupt stored settings", () => {
  const DEF = { alerts: ["fighter"], lead: 3, near: 5, sound: true, layer: "terrain", labels: true, only: false, me: null, lang: "he" };
  const clean = extractFn("cleanSettings", { DEF, CATS: [{ id: "fighter" }, { id: "giant" }] });
  assert.deepEqual({ ...clean(null) }, DEF);
  assert.deepEqual({ ...clean("junk") }, DEF);
  const s = clean({ alerts: "fighter", lead: 99, near: "10", sound: "yes", layer: "moon", me: ["x", 1], lang: "fr", pushSent: { at: 1 } });
  assert.deepEqual([...s.alerts], ["fighter"]);
  assert.equal(s.lead, 3);
  assert.equal(s.near, 10);
  assert.equal(s.sound, true);
  assert.equal(s.layer, "terrain");
  assert.equal(s.me, null);
  assert.equal(s.lang, "he");
  assert.equal(s.pushSent, undefined);
  const ok = clean({ alerts: ["giant", "giant", "nope"], lead: 5, me: [32.1, 34.8], lang: "en", only: true });
  assert.deepEqual([...ok.alerts], ["giant"]);
  assert.equal(ok.lead, 5);
  assert.deepEqual([...ok.me], [32.1, 34.8]);
  assert.equal(ok.lang, "en");
  assert.equal(ok.only, true);
});

test("a stale load response does not overwrite a newer one", async () => {
  const ingested = [];
  let resolveFirst;
  let calls = 0;
  const sandbox = {
    DEMO: false, AbortController, lastDataAt: 0,
    fetchLive: () => (++calls === 1 ? new Promise(r => { resolveFirst = r; }) : Promise.resolve({ ac: ["fresh"], now: Date.now(), partial: false })),
    ingest: list => ingested.push(list), noteKind: "",
    $: () => ({ hidden: false }), note: () => {}, t: k => k
  };
  // loadSeq/fails הם let בקובץ; כאן הם בתוך ה-sandbox כמשתנים גלובליים של ההקשר
  const load = vm.runInNewContext(`let loadSeq = 0, fails = 0, loadCtl = null, loadInFlight = false, nextLoadAt = 0, lastDataAt = 0;\n${app.slice(app.indexOf("async function load(force)"), app.indexOf("\n}\n", app.indexOf("async function load(force)")) + 3)}\nload;`, sandbox);
  const first = load(true);
  await load(true); // טעינה כפויה מבטלת את הקודמת
  resolveFirst(["stale"]);
  await first;
  assert.deepEqual(ingested, [["fresh"]]);
});

test("loadExtra retries missing route/photo after a few minutes, not immediately", async () => {
  const fetched = [];
  const EXTRA = new Map();
  const planes = new Map([["abc123", { hex: "abc123", call: "ELY517" }]]);
  const sandbox = {
    planes, EXTRA, DEMO: false, API_URL: "https://api.example.com", picked: "abc123", trailDirty: false,
    drawExtra: () => {}, drawSheet: () => {}, drawTrack: () => {},
    fetch: async url => { fetched.push(url); return { ok: true, json: async () => ({ route: null, photos: [] }) }; }
  };
  sandbox.extraGet = hex => { let x = EXTRA.get(hex); if (!x) { x = { route: null, photo: null, photoAt: 0, routeAt: 0, at: Date.now() }; EXTRA.set(hex, x); } return x; };
  const lazy = await readFile(new URL("../extra.js", import.meta.url), "utf8"), at = lazy.indexOf("function fetchPhoto(");
  sandbox.fetchPhoto = vm.runInNewContext(lazy.slice(at, lazy.indexOf("\n}\n", at) + 3) + "fetchPhoto;", sandbox); sandbox.extra = async () => {};
  sandbox.loadPhoto = extractFn("loadPhoto", sandbox);
  const loadExtra = extractFn("loadExtra", sandbox);
  loadExtra("abc123");
  await new Promise(r => setImmediate(r));
  assert.equal(fetched.length, 2); // תמונה + מסלול
  loadExtra("abc123"); // מיד שוב: לא מנסים שוב
  await new Promise(r => setImmediate(r));
  assert.equal(fetched.length, 2);
  const x = EXTRA.get("abc123");
  x.photoAt -= 6 * 60000; x.routeAt -= 6 * 60000;
  loadExtra("abc123"); // אחרי כמה דקות: מנסים שוב את מה שחסר
  await new Promise(r => setImmediate(r));
  assert.equal(fetched.length, 4);
});

test("infoFor does not default unknown types to narrow; ingest rejects position jumps", () => {
  const infoFor = extractFn("infoFor", { ACINFO: { NG5: { c: "small" } }, TYPES: {}, title: s => s || "" });
  assert.equal(infoFor({ t: "NG5" }).c, "small");
  assert.equal(infoFor({ t: "ZZZZ" }).c, null);
  assert.equal(infoFor({ t: "ZZZZ", category: "A3" }).c, "narrow");

  const planes = new Map();
  const ingest = extractFn("ingest", { landSec: a => globalThis.landSec(a), ghost: new Map(), onGround: () => false, alertedAt: new Map(), planes, infoFor, cleanRecord: extractFn("cleanRecord", {}), dlon, title: s => s || "", tracked: null, DEMO: false, map: { removeLayer() {} }, kyAt, kxAt, EXTRA: new Map(), picked: null, extraSweep: () => {}, sosOf: () => "", sosSeen: () => "" });
  const base = { hex: "abc123", flight: "", t: "NG5", lat: 32.3, lon: 34.85, track: 180, gs: 107, seen_pos: 0 };
  ingest([base]);
  assert.equal(planes.get("abc123").altM, null); // גובה חסר אינו 0
  ingest([{ ...base, lat: 32.3 + 0.005 }]); // תזוזה רגילה מתקבלת
  assert.equal(planes.get("abc123").suspect, false);
  ingest([{ ...base, lat: 32.6, lon: 35.3 }]); // קפיצה לעפולה נדחית
  const p = planes.get("abc123");
  assert.equal(p.suspect, true);
  assert.ok(Math.abs(p.lat0 - 32.305) < 1e-9);
});

test("watchDecision syncs push only on real movement, reloads on big movement", () => {
  const movedKm = extractFn("movedKm", { kyAt, kxAt, dlon });
  const watchDecision = extractFn("watchDecision", { movedKm });
  const me = [32.0853, 34.7818];
  assert.deepEqual({ ...watchDecision(me, me, me, 100000, 0) }, { sync: false, reload: false });
  const halfKm = [me[0] + 0.006, me[1]]; // כ-0.67 ק"מ צפונה
  assert.equal(watchDecision(me, me, halfKm, 100000, 0).sync, true);
  assert.equal(watchDecision(me, me, halfKm, 100000, 90000).sync, false); // פחות מדקה מהסנכרון הקודם
  const far = [me[0] + 0.1, me[1]]; // כ-11 ק"מ
  assert.equal(watchDecision(me, me, far, 100000, 0).reload, true);
});

test("alertCooldown is two hours for slow/hovering, 20 minutes otherwise", () => {
  const alertCooldown = extractFn("alertCooldown", { alertCooldownMin: (k, m) => !m || k < 200 ? 120 : 20 });
  assert.equal(alertCooldown(50, true), 120 * 60000);
  assert.equal(alertCooldown(0, false), 120 * 60000); // בלי תנועה ידועה: שקט ארוך, כמו בשרת
  assert.equal(alertCooldown(700, true), 20 * 60000);
  assert.equal(alertCooldown(700, false), 120 * 60000);
});

test("whatsNewEntries picks versions between seen and current", () => {
  const versionNewer = extractFn("versionNewer", {});
  assert.equal(versionNewer("2.10.0", "2.9.0"), true);
  assert.equal(versionNewer("2.0.0", "2.0.0"), false);
  const CHANGELOG = [{ version: "2.1.0" }, { version: "2.0.0" }, { version: "1.0.0" }];
  const entries = extractFn("whatsNewEntries", { versionNewer, CHANGELOG, APP_VERSION: "2.0.0" });
  assert.deepEqual([...entries("1.0.0")].map(e => e.version), ["2.0.0"]); // לא מעבר לגרסה הנוכחית
  assert.deepEqual([...entries("2.0.0")], []);
  assert.deepEqual([...entries(null)].map(e => e.version), ["2.0.0", "1.0.0"]);
});

test("planeGroup maps types to distinct map groups; labelDetail shows altitude trend and speed", () => {
  const CARGO = new Set(["FDX"]);
  const planeGroup = extractFn("planeGroup", { CARGO });
  const P = (c, extra = {}) => ({ info: { c, ...extra }, pre: "", mil: false });
  assert.equal(planeGroup(P("narrow")), "narrow");
  assert.equal(planeGroup(P("giant")), "wide");
  assert.equal(planeGroup(P("wide", { cargo: 1 })), "cargo");
  assert.equal(planeGroup({ info: { c: "narrow" }, pre: "FDX", mil: false }), "cargo");
  assert.equal(planeGroup(P("fighter")), "mil");
  assert.equal(planeGroup({ info: { c: "heli", mil: 1 }, pre: "", mil: true }), "mil");
  assert.equal(planeGroup(P("heli")), "heli");
  assert.equal(planeGroup(P("prop")), "small");
  assert.equal(planeGroup(P(null)), "unknown");
  const labelDetail = extractFn("labelDetail", {});
  assert.equal(labelDetail({ altM: 10668, vs: 5, vsKnown: true, gsKnown: true, kmh: 796.4 }), "FL350▲ · 796 km/h");
  assert.equal(labelDetail({ altM: 450, vs: -5, vsKnown: true, gsKnown: true, kmh: 180 }), "450m▼ · 180 km/h");
  assert.equal(labelDetail({ altM: null, vs: 0, gsKnown: false, kmh: 0 }), "");
  assert.equal(labelDetail({ altM: 450, vs: 0, vsKnown: true, gsKnown: true, kmh: 180, sos: "general" }), "🆘 · 450m · 180 km/h");
});

test("client: missing track/speed means no invented motion or CPA", () => {
  const planes = new Map();
  const infoFor = extractFn("infoFor", { ACINFO: { B738: { c: "narrow" } }, TYPES: {}, title: s => s || "" });
  const ingest = extractFn("ingest", { landSec: a => globalThis.landSec(a), ghost: new Map(), onGround: () => false, alertedAt: new Map(), planes, infoFor, cleanRecord: extractFn("cleanRecord", {}), dlon, title: s => s || "", tracked: null, DEMO: false, map: { removeLayer() {} }, kyAt, kxAt, EXTRA: new Map(), picked: null, extraSweep: () => {}, sosOf: () => "", sosSeen: () => "" });
  ingest([{ hex: "abc123", flight: "ELY1", t: "B738", lat: 31.9, lon: 34.78, seen_pos: 0 }]);
  const p = planes.get("abc123");
  assert.equal(p.trackKnown, false);
  assert.equal(p.gsKnown, false);
  const pos = extractFn("pos", { kyAt, kxAt });
  assert.deepEqual([...pos(p)], [31.9, 34.78]); // לא זז צפונה
  const geom = extractFn("geom", { REDUCED: false, PREDICT_MAX_S: globalThis.PREDICT_MAX_S, dlon, kxAt, kyAt, cpaOf: () => [-1, 0] });
  const enrich = extractFn("enrich", { EXTRA: new Map(), PREDICT_MAX_S: 60, dlon, pos, geom, alertLocs: () => [{ id: "me", ll: [32.0853, 34.7818] }], me: [32.0853, 34.7818], CATS: [], S: { alerts: [], flights: [], lead: 3 }, KX: () => 94, kyAt, kxAt, KY: () => kyAt(32.0853), matchFlight: () => "", nearFor: () => 5 });
  enrich(p);
  assert.equal(p.motionKnown, false);
  assert.equal(p.cpaT, -1);
});

test("alertWording says over-you only when the pass is really close", () => {
  const t = (k, v = {}) => k + ":" + (v.d ?? "");
  const esc = s => s, typeName = () => "Plane";
  const alertWording = extractFn("alertWording", { t, esc, typeName, OVER_KM: 3 });
  assert.equal(alertWording({ cpaT: 120, cpaKm: 1.2, km: 20 }, "soon", true), "alertLine:");
  assert.equal(alertWording({ cpaT: 120, cpaKm: 14.6, km: 20 }, "soon", true), "alertNear:15");
  assert.equal(alertWording({ cpaT: -5, cpaKm: 0, km: 18 }, "now", false), "alertNear:18");
  // התראת "עכשיו" כשנקודת המעבר רחוקה מה-lead: המרחק האמיתי עכשיו, לא נקודת המעבר העתידית (כמו בשרת)
  assert.equal(alertWording({ cpaT: 900, cpaKm: 0.5, km: 4 }, "now", false), "alertNear:4");
});

test("EXTRA cache is bounded LRU with TTL sweep; latitude constants vary", () => {
  const EXTRA = new Map();
  const sandbox = { EXTRA, picked: "keep00", EXTRA_MAX: 60, EXTRA_TTL: 30 * 60000 };
  const extraGet = extractFn("extraGet", sandbox);
  const extraSweep = extractFn("extraSweep", sandbox);
  for (let i = 0; i < 200; i++) extraGet("h" + String(i).padStart(5, "0"));
  assert.ok(EXTRA.size <= 60, `EXTRA grew to ${EXTRA.size}`);
  const old = extraGet("old000"); old.at = Date.now() - 31 * 60000;
  extraSweep();
  assert.equal(EXTRA.has("old000"), false);
  // ק"מ למעלת אורך: קו המשווה ~111, ישראל ~94, קו 60 ~56
  assert.ok(Math.abs(kxAt(0) - 111.32) < 0.1);
  assert.ok(Math.abs(kxAt(32) - 94.4) < 0.5);
  assert.ok(Math.abs(kxAt(60) - 55.7) < 0.5);
  assert.ok(kyAt(0) < kyAt(60));
});

test("2.11.1: planes are placed by the real age of a cached server answer", () => {
  const cacheAgeSec = extractFn("cacheAgeSec", {});
  const now = 1_700_000_000_000;
  assert.equal(cacheAgeSec("25", now - 999999, now), 25); // כותרת Age קודמת לשעון
  assert.equal(cacheAgeSec("500", now, now), 180);
  assert.equal(cacheAgeSec(null, now - 20000, now), 0); // בלי Age לא מנחשים לפי שעון המכשיר: שעון שמקדים הזיז מטוסים (ממצאים 20-21)
  assert.equal(cacheAgeSec(null, now - 300000, now), 0); // שעון מכשיר לא מדויק: לא מתקנים
  assert.equal(cacheAgeSec(null, now + 5000, now), 0);
  assert.equal(cacheAgeSec(null, undefined, now), 0);
  assert.match(app, /ingest\(res\.ac, res\.age \|\| 0, !res\.stale, res\.lost\)/);
  assert.match(app, /\(\(a\.seen_pos \|\| 0\) \+ recAge\) \* 1000/);
});

test("2.11.1: a short message closes by itself or on a tap, and sits above the plane sheet", async () => {
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
  const css = await readFile(new URL("../style.css", import.meta.url), "utf8");
  assert.match(html, /id="note" role="status" aria-live="polite"/);
  assert.match(app, /const ms=Math\.min\(15000,Math\.max\(5000,text\.length\*70\)\);\s*clearTimeout\(noteTimer\);noteTimer=armTop\(\$\("note"\),ms,45000,\(\)=>hideNote\(\)\)/);
  assert.match(app, /if \(!topTap\(\$\("note"\), e\)\) return; stopAlertSound\(true\); if \(!e\.target\.closest\("button"\) \|\| e\.target\.closest\("\.note-x"\)\) \{ hideNote\(\); return; \}/);
  const z = sel => Number(css.match(new RegExp("\\." + sel + "\\{[^}]*z-index:(\\d+)"))[1]);
  assert.ok(z("note") > z("sheet"));
});

test("2.11.1: a plane in an emergency is explained in words, not only by color", () => {
  assert.match(app, /\$\{p\.sos \? `<b class="alert-sos">\$\{esc\(t\("sos_" \+ p\.sos\)\)\}<\/b> ` : ""\}<bdi>/); // שם מקום בבאנר, גם ב-SOS, בלי אימוג'י
  assert.match(app, /row\(SOS_COLOR, t\("lgSos"\)\)/);
  assert.match(app, /p\.sos \? ", " \+ t\("sos_" \+ p\.sos\)/);
});
