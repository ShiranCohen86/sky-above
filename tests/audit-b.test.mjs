// שלב B של הסריקה (19.12.2026): ממצאים 5,6,7,17,18,19 — התראות ונתונים.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import { pick, plane } from "../lib/alerts.mjs";
import { run, flushTests, agedPlanes, jumpGuardStep, clean, DAILY_CAP, localTime } from "../lib/pushhub.mjs";
import { cleanRecord } from "../lib/flights.mjs";
import { mergeReports } from "../lib/merge.mjs";
import { b64u } from "../lib/webpush.mjs";

const ME = [32.0853, 34.7818];
const NOW = Date.UTC(2026, 11, 19, 12, 0); // 14:00 בישראל, לא שעות שקט
const app = (await readFile(new URL("../app.js", import.meta.url), "utf8")) + "\n" + (await readFile(new URL("../more.js", import.meta.url), "utf8"));
const extractFn = (name, sandbox = {}) => {
  const start = app.indexOf(`function ${name}(`);
  assert.notEqual(start, -1, name);
  return vm.runInNewContext(`${app.slice(start, app.indexOf("\n}\n", start) + 3)}\n${name};`, sandbox);
};
globalThis.window ??= globalThis;
await import("../cats.js");
const { alertNearKm } = globalThis;

const inbound = over => ({ hex: "abc123", flight: "ELY517", t: "B738", lat: ME[0] + 0.2, lon: ME[1],
  track: 180, gs: 400, alt_baro: 10000, seen_pos: 1, ...over });
const sub = (alerts, extra = {}) => ({ lat: ME[0], lon: ME[1], lead: 3, near: 5, alerts, flights: [], lang: "he", ...extra });

function memStorage(seed = {}) {
  const m = new Map(Object.entries(seed));
  return { map: m, get: async k => m.get(k), put: async (k, v) => m.set(k, v),
    delete: async k => (Array.isArray(k) ? k.forEach(x => m.delete(x)) : m.delete(k)),
    list: async ({ prefix } = {}) => new Map([...m].filter(([k]) => k.startsWith(prefix || ""))) };
}
const p256dh = b64u(Uint8Array.from({ length: 65 }, (_, i) => (i === 0 ? 4 : i)));
const auth = b64u(new Uint8Array(16).fill(7));
const pushSub = extra => ({ endpoint: "https://fcm.googleapis.com/fcm/send/x", keys: { p256dh, auth },
  lat: ME[0], lon: ME[1], alerts: ["narrow", "sos"], flights: [], lead: 3, near: 5, lang: "he",
  quiet: false, zone: "Asia/Jerusalem", updated: NOW, ...extra });

// ---------- ממצא 5: SOS לא נבלע ב-cooldown רגיל ----------
test("5: confirmed SOS bypasses a regular alert's cooldown, server pick", () => {
  const sos = inbound({ squawk: "7700" });
  // התראה רגילה נשלחה לפני דקה; ה-SOS אושר רק עכשיו
  const out = pick(sub(["narrow", "sos"]), [sos], () => NOW - 60000, NOW);
  assert.equal(out.length, 1);
  assert.equal(out[0].sosAlert, true);
  assert.equal(out[0].payload.ctx.cat, "sos");
  // בלי SOS אותו cooldown חוסם
  assert.equal(pick(sub(["narrow", "sos"]), [inbound()], () => NOW - 60000, NOW).length, 0);
  // SOS כבוי בהגדרות: כיבוי מפורש נשמר, אין עקיפה
  assert.equal(pick(sub(["narrow"]), [sos], () => NOW - 60000, NOW).length, 0);
  // טיסה שעוקבים אחריה עם SOS: גם היא SOS לכל דבר (עקיפה + פעם ביממה)
  const fol = pick(sub([], { flights: ["LY517"] }), [sos], () => NOW - 60000, NOW);
  assert.equal(fol.length, 1);
  assert.equal(fol[0].sosAlert, true);
  assert.equal(fol[0].payload.ctx.cat, "flight");
});

test("5: server run sends SOS after a regular alert, once a day even for a followed flight", async () => {
  const sosPlane = [inbound({ squawk: "7700" })];
  const s = memStorage({ "sub:t1": pushSub({ flights: ["LY517"] }),
    "sent:t1:abc123": NOW - 60000, "sosseen:abc123": NOW - 120000 });
  let sends = 0;
  const r = await run(s, async () => sosPlane, async () => { sends++; return 201; }, NOW);
  assert.equal(r.pushed, 1);
  assert.ok(s.map.get("sos1:t1:abc123"), "followed SOS is marked once-a-day");
  s.map.delete("sent:t1:abc123");
  await run(s, async () => sosPlane, async () => { sends++; return 201; }, NOW + 3600000);
  assert.equal(sends, 1, "no second SOS the same day");
});

test("5+7: client SOS bypasses cooldown, daily cap blocks and does not burn the SOS once-a-day", () => {
  const mk = (sos, capN) => {
    let shown = 0;
    const storeMap = new Map();
    const p = { hex: "abc123", hot: true, suspect: false, disputed: false, t0: Date.now(),
      alerted: Date.now() - 60000, km: 10, cpaT: 60, cpaKm: 1, kmh: 800, motionKnown: true,
      cats: ["sos", "wide"], sos: sos ? "general" : "" };
    const sandbox = { planes: new Map([["abc123", p]]), S: { lead: 3, near: 5, me: ME, alerts: ["sos", "wide"], quiet: false },
      DEMO: false, CATS: [{ id: "sos" }, { id: "wide" }, { id: "over" }], FLIGHT_CAT: { id: "flight" },
      alertCooldown: () => 20 * 60000, alertDecision: () => "soon",
      nearInfo: () => ({ near: 30, over: 5, sos }), STALE_SEC: 60, DAILY_CAP: 20, SOS_ONCE_MS: 86400000,
      capState: () => ({ day: "x", n: capN }), markAlerted: () => {}, pushSync: () => {},
      store: { get: (k, d) => storeMap.get(k) ?? d, set: (k, v) => storeMap.set(k, v) },
      loadPhoto: () => {}, showAlert: () => shown++, t: k => k, mins: () => "x",
      document: { hidden: false }, canNotify: () => true };
    extractFn("checkAlerts", sandbox)();
    return { shown, storeMap };
  };
  assert.equal(mk(true, 0).shown, 1, "SOS bypasses the regular cooldown");
  assert.equal(mk(false, 0).shown, 0, "regular alert still waits out the cooldown");
  const capped = mk(true, 20);
  assert.equal(capped.shown, 0, "daily cap still applies to SOS, as before");
  assert.equal(capped.storeMap.get("sky-sos1"), undefined, "cap does not burn the once-a-day SOS");
});

// ---------- ממצא 6: נתוני שרת טריים + הגנת קפיצת MLAT בשרת ----------
test("6: CDN cache age is added to report age on the server", async () => {
  const aged = agedPlanes([{ hex: "abc123", seen_pos: 40 }], "30", NOW - 30000, NOW);
  assert.equal(aged[0].seen_pos, 70);
  assert.equal(plane(inbound({ seen_pos: aged[0].seen_pos }), ME, NOW), null, "70s old does not alert");
  assert.equal(agedPlanes([{ seen_pos: 5 }], null, NOW - 20000, NOW)[0].seen_pos, 25);
  assert.equal(agedPlanes([{ seen_pos: 5 }], null, NOW - 300000, NOW)[0].seen_pos, 5, "skewed clock is not corrected");
  const worker = await readFile(new URL("../worker/src/index.js", import.meta.url), "utf8");
  assert.match(worker, /agedPlanes\(j\.ac \|\| \[\], r\.headers\.get\("Age"\), j\.now\)/);
});

test("6: server MLAT jump guard holds a teleporting plane until a second report confirms it", async () => {
  const state = {};
  const far = inbound({ lat: ME[0] + 0.5, seen_pos: 0 });
  const near = inbound({ lat: ME[0], seen_pos: 0 });
  assert.equal(jumpGuardStep(state, [far], NOW).length, 1);
  assert.equal(jumpGuardStep(state, [near], NOW + 60000).length, 0, "55 km jump in a minute is suspect");
  assert.equal(jumpGuardStep(state, [near], NOW + 120000).length, 1, "second consistent report confirms");

  // קצה-לקצה ב-run: קפיצה ליד המשתמש לא שולחת פוש, אישור כן
  const s = memStorage({ "sub:t1": pushSub() });
  let sends = 0;
  const send = async () => { sends++; return 201; };
  await run(s, async () => [far], send, NOW);
  await run(s, async () => [near], send, NOW + 60000);
  assert.equal(sends, 0, "no false push from one MLAT jump");
  await run(s, async () => [near], send, NOW + 120000);
  assert.equal(sends, 1, "confirmed position alerts");
});

// ---------- ממצא 7: תקרה אמיתית, תיאום באנר/פוש, cooldown מתמשך ----------
test("7: the second overhead push is counted in the daily cap, not just checked against it", async () => {
  const s = memStorage({ "sub:t1": pushSub() });
  const day = localTime(pushSub(), NOW).day;
  s.map.set(`cap:t1:${day}`, DAILY_CAP - 2);
  let sends = 0;
  const send = async () => { sends++; return 201; };
  const r = await run(s, async () => [inbound()], send, NOW); // soon: ראשונה + שנייה מתוזמנת
  assert.equal(r.pushed, 1);
  assert.equal(s.map.get(`cap:t1:${day}`), DAILY_CAP, "second alert reserved in the cap at queue time");
  const q = [...s.map.entries()].find(([k]) => k.startsWith("q:"));
  assert.ok(q && q[1].counted === 1);
  await flushTests(s, send, q[1].at + 1000);
  assert.equal(sends, 2, "second alert delivered");
  assert.equal(s.map.get(`cap:t1:${day}`), DAILY_CAP, "and not counted twice");

  // בתקרה מלאה פחות אחת: הראשונה יוצאת, השנייה לא מתוזמנת
  const s2 = memStorage({ "sub:t1": pushSub(), [`cap:t1:${day}`]: DAILY_CAP - 1 });
  await run(s2, async () => [inbound()], async () => 201, NOW);
  assert.equal(s2.map.get(`cap:t1:${day}`), DAILY_CAP);
  assert.ok(![...s2.map.keys()].some(k => k.startsWith("q:")), "no second alert beyond the cap");

  // שנייה ששוריינה ולא נמסרה (מנוי מושהה) מחזירה את המקום בתקרה
  const s3 = memStorage({ "sub:t1": pushSub({ disabledUntil: NOW + 3600000 }),
    "q:t1:abc123": { at: NOW, capKey: `cap:t1:${day}`, counted: 1, p: { title: "t", body: "b", hex: "abc123" } },
    [`cap:t1:${day}`]: DAILY_CAP });
  await flushTests(s3, async () => 201, NOW);
  assert.equal(s3.map.get(`cap:t1:${day}`), DAILY_CAP - 1, "undelivered reservation is refunded");
});

test("7: banner/push coordination — server does not re-push what the app already showed", async () => {
  const s = memStorage({ "sub:t1": pushSub({ seen: { abc123: { at: NOW - 60000 } } }) });
  let sends = 0;
  await run(s, async () => [inbound()], async () => { sends++; return 201; }, NOW);
  assert.equal(sends, 0, "app already banner-alerted this plane");
  // אבל SOS מאושר עדיין יוצא אחרי באנר רגיל, ולא אחרי באנר SOS
  const sosPlane = [inbound({ squawk: "7700" })];
  const s2 = memStorage({ "sub:t1": pushSub({ seen: { abc123: { at: NOW - 60000 } } }), "sosseen:abc123": NOW - 120000 });
  await run(s2, async () => sosPlane, async () => { sends++; return 201; }, NOW);
  assert.equal(sends, 1, "SOS still pushes after a regular banner");
  const s3 = memStorage({ "sub:t1": pushSub({ seen: { abc123: { at: NOW - 60000, sos: 1 } } }), "sosseen:abc123": NOW - 120000 });
  await run(s3, async () => sosPlane, async () => { sends++; return 201; }, NOW);
  assert.equal(sends, 1, "no duplicate SOS push after an SOS banner");
  // ולידציית seen בסנכרון: רק hex תקין וטרי
  const keys = { p256dh, auth };
  const c = clean({ sub: { endpoint: "https://fcm.googleapis.com/fcm/send/x", keys }, lat: 32, lon: 34.8,
    alerts: ["wide"], seen: { abc123: { at: Date.now() }, "~def456": { at: Date.now(), sos: 1 },
      bad: { at: Date.now() }, abc999: { at: Date.now() - 3 * 3600000 } } });
  assert.deepEqual(Object.keys(c.sub.seen).sort(), ["abc123", "~def456"]);
  const sw = await readFile(new URL("../sw.js", import.meta.url), "utf8");
  assert.match(sw, /type: "push-alert"/);
  assert.match(app, /push-alert/);
});

test("7: seen synced from the app expires on the server after two hours", async () => {
  const s = memStorage({ "sub:t1": pushSub({ seen: { abc123: { at: NOW - 3 * 3600000 } } }) });
  await run(s, async () => [], async () => 201, NOW);
  assert.equal(s.map.get("sub:t1").seen, undefined);
});

test("7: client cooldown survives a reload (persisted alerted store)", () => {
  const planes = new Map();
  const kyAt = () => 111, kxAt = () => 94;
  const ingest = extractFn("ingest", { planes, infoFor: () => ({ c: "narrow" }),
    cleanRecord: extractFn("cleanRecord", {}), dlon: (a, b) => ((a - b + 540) % 360) - 180,
    title: s => s || "", tracked: null, DEMO: false, map: { removeLayer() {} }, kyAt, kxAt,
    EXTRA: new Map(), picked: null, extraSweep: () => {}, sosOf: () => "", sosSeen: () => "",
    jumpSuspect: () => false, alertedStore: () => ({ abc123: { at: 123456 } }), STALE_SEC: 60 });
  ingest([inbound()]);
  assert.equal(planes.get("abc123").alerted, 123456);
  assert.doesNotMatch(app, /p\.alerted = 0/, "cooldown is not reset when the plane moves away");
});

// ---------- ממצא 17: overhead עם near=2 ----------
test("17: alertNearKm floors overhead at 3 km and expands SOS/followed to 30", () => {
  assert.deepEqual({ ...alertNearKm({ sos: "" }, 2, ["over"], "") }, { sos: false, near: 3, over: 3 });
  assert.deepEqual({ ...alertNearKm({ sos: "" }, 2, ["narrow"], "") }, { sos: false, near: 2, over: 2 });
  assert.deepEqual({ ...alertNearKm({ sos: "general" }, 2, ["sos"], "") }, { sos: true, near: 30, over: 3 });
  assert.deepEqual({ ...alertNearKm({ sos: "general" }, 2, ["narrow"], "") }, { sos: false, near: 2, over: 2 });
  assert.deepEqual({ ...alertNearKm({ sos: "" }, 5, [], "LY517") }, { sos: false, near: 30, over: 5 });
});

// ---------- ממצא 18: stale בלקוח ורשימת קרובים ----------
test("18: client stale counts cache age, ages without new data, and leaves the closest list", () => {
  const planes = new Map();
  const kyAt = () => 111, kxAt = () => 94;
  const sandbox = { planes, infoFor: () => ({ c: "narrow" }), cleanRecord: extractFn("cleanRecord", {}),
    dlon: (a, b) => ((a - b + 540) % 360) - 180, title: s => s || "", tracked: null, DEMO: false,
    map: { removeLayer() {} }, kyAt, kxAt, EXTRA: new Map(), picked: null, extraSweep: () => {},
    sosOf: () => "", sosSeen: () => "", jumpSuspect: () => false, alertedStore: () => ({}), STALE_SEC: 60 };
  const ingest = extractFn("ingest", sandbox);
  ingest([inbound({ seen_pos: 40 })], 30); // דיווח בן 40 + מטמון בן 30 = 70
  assert.equal(planes.get("abc123").stale, true);
  ingest([inbound({ seen_pos: 0 })]);
  const p = planes.get("abc123");
  assert.equal(p.stale, false);
  p.t0 = Date.now() - 75000; // הזדקן בלי דיווח חדש
  const enrich = extractFn("enrich", { dlon: sandbox.dlon, pos: extractFn("pos", { kyAt, kxAt, STALE_SEC: 60 }),
    me: ME, CATS: [], S: { alerts: [], flights: [], watchHex: [], near: 5, lead: 3 },
    KX: () => 94, KY: () => 111, kyAt, kxAt, matchFlight: () => "", nearFor: () => 5, STALE_SEC: 60 });
  enrich(p);
  assert.equal(p.stale, true, "75s-old plane is not shown as live");
  // הקרנה ממשיכה עד גבול ה-stale, לא קופאת ב-40 שניות
  const pos = extractFn("pos", { kyAt, kxAt, STALE_SEC: 60 });
  const moving = { lat0: ME[0], lon0: ME[1], t0: Date.now() - 50000, trackKnown: true, gsKnown: true, kmh: 720, track: 0 };
  assert.ok(pos(moving)[0] > ME[0] + 0.08, "position still projected at 50s");
  // רשימת קרובים: בלי stale/suspect/disputed, כמו המונה
  const mk = extra => ({ km: 5, motionKnown: false, cpaT: -1, cpaKm: 5, ...extra });
  const list = extractFn("nearestPlanes", { planes: new Map([
    ["a", mk({ hex: "a" })], ["b", mk({ hex: "b", stale: true })],
    ["c", mk({ hex: "c", suspect: true })], ["d", mk({ hex: "d", disputed: true })]]),
    S: { near: 5 } })();
  assert.deepEqual([...list].map(x => x.hex), ["a"]);
});

test("18: closest list refresh preserves scroll instead of jumping to the top", () => {
  const body = { dataset: {}, scrollTop: 120, _html: "",
    set innerHTML(v) { this._html = v; this.scrollTop = 0; }, get innerHTML() { return this._html; } };
  const sheet = { scrollTop: 80 };
  const els = { "nearlist-body": body, nearlist: sheet, "nearlist-title": { textContent: "" } };
  const draw = extractFn("drawNearList", { $: id => els[id], nearestPlanes: () => [],
    t: k => k, S: { me: ME }, DEMO: false, dataState: () => "ready", esc: s => s });
  draw();
  assert.equal(sheet.scrollTop, 80);
  assert.equal(body.scrollTop, 120);
});

// ---------- ממצא 19: איחוד מקורות, hex~, סיווג ----------
test("19: mergeReports is identical in the app (more.js) and on the server (lib/merge.mjs)", () => {
  const clientMerge = extractFn("mergeReports", {});
  const cases = [
    [{ hex: "a", lat: 32.3, lon: 34.85, seen_pos: 5, type: "adsb_icao" },
     { hex: "a", lat: 32.31, lon: 34.86, seen_pos: 8, type: "mlat" },
     { hex: "a", lat: 32.6, lon: 35.3, seen_pos: 0, type: "mlat" }],
    [{ hex: "a", lat: 32, lon: 34.8, seen_pos: 0, type: "adsb_icao" },
     { hex: "a", lat: 32.3, lon: 34.8, seen_pos: 2, type: "adsb_icao" }],
    [{ hex: "a", lat: 32, lon: 34.8, seen_pos: 0, type: "mlat" },
     { hex: "a", lat: 32.3, lon: 34.8, seen_pos: 1, type: "adsb_icao" }],
    [{ hex: "a", lat: 32, lon: 34.8, seen_pos: 50, gs: 800, track: 0, type: "adsb_icao" },
     { hex: "a", lat: 32.2, lon: 34.8, seen_pos: 0, gs: 800, track: 0, t: "B738", type: "adsb_icao" }]
  ];
  for (const c of cases)
    assert.equal(JSON.stringify(clientMerge(c)), JSON.stringify(mergeReports(c)));
});

test("19: two-source disagreement is disputed and does not alert; ADS-B beats MLAT", () => {
  const tie = mergeReports([
    { hex: "abc123", lat: ME[0], lon: ME[1], seen_pos: 0, type: "adsb_icao", t: "B738", flight: "ELY517", gs: 400, track: 180, alt_baro: 10000 },
    { hex: "abc123", lat: ME[0] + 0.3, lon: ME[1], seen_pos: 2, type: "adsb_icao" }]);
  assert.equal(tie.disputed, 1);
  assert.equal(pick(sub(["over", "narrow"]), [tie], () => 0, NOW).length, 0, "no alert on a guessed position");
  const decided = mergeReports([
    { hex: "abc123", lat: ME[0] + 0.3, lon: ME[1], seen_pos: 0, type: "mlat" },
    { hex: "abc123", lat: ME[0], lon: ME[1], seen_pos: 5, type: "adsb_icao" }]);
  assert.equal(decided.lat, ME[0], "ADS-B position wins over a fresher MLAT outlier");
  assert.equal(decided.disputed, undefined);
  // hex עם ~ (TIS-B) עובר ולידציה בשרת ובלקוח
  assert.equal(cleanRecord({ hex: "~ABC123", lat: 32, lon: 34.8, type: "tisb_icao" }).hex, "~abc123");
  assert.equal(extractFn("cleanRecord", {})({ hex: "~ABC123", lat: 32, lon: 34.8 }).hex, "~abc123");
  assert.deepEqual(globalThis.cleanHexes(["~ABC123", "abc123", "bad"]), ["~abc123", "abc123"]);
});

// ---------- תיקוני סקירה עצמאית של PR98 ----------
test("review: fast plane jump confirms by time+speed on server and client", () => {
  // שרת, cron דקה: 450kt = 833 קמ"ש, 13 ק"מ בין דיווחים — אישור ≤5 ק"מ היה בלתי אפשרי
  const state = {};
  const base = inbound({ lat: ME[0] + 0.5, gs: 450, seen_pos: 0 });
  const jump = inbound({ lat: ME[0], gs: 450, seen_pos: 0 });
  const next = inbound({ lat: ME[0] - 0.117, gs: 450, seen_pos: 0 }); // 13 ק"מ דרומה אחרי דקה
  assert.equal(jumpGuardStep(state, [base], NOW).length, 1);
  assert.equal(jumpGuardStep(state, [jump], NOW + 60000).length, 0, "55 km teleport is suspect");
  assert.equal(jumpGuardStep(state, [next], NOW + 120000).length, 1, "13 km in 60 s at 833 km/h confirms");
  // דיווח שני רחוק גם מה-pending לפי זמן+מהירות לא מאשר
  const st2 = {};
  jumpGuardStep(st2, [base], NOW);
  jumpGuardStep(st2, [jump], NOW + 60000);
  assert.equal(jumpGuardStep(st2, [inbound({ lat: ME[0] - 0.36, gs: 450, seen_pos: 0 })], NOW + 120000).length, 0, "40 km from pending in 60 s does not confirm");
  // לקוח: אותו כלל משותף
  const planes = new Map(); let fakeNow = NOW;
  const ingest = extractFn("ingest", { planes, infoFor: () => ({ c: "narrow" }),
    cleanRecord: extractFn("cleanRecord", {}), dlon: (a, b) => ((a - b + 540) % 360) - 180,
    title: s => s || "", tracked: null, DEMO: false, map: { removeLayer() {} },
    kyAt: () => 111, kxAt: () => 94, EXTRA: new Map(), picked: null, extraSweep: () => {},
    sosOf: () => "", sosSeen: () => "", jumpSuspect: globalThis.jumpSuspect, jumpConfirm: globalThis.jumpConfirm,
    alertedStore: () => ({}), STALE_SEC: 60, Date: { now: () => fakeNow } });
  ingest([base]); fakeNow += 60000; ingest([jump]);
  assert.equal(planes.get("abc123").suspect, true);
  fakeNow += 60000; ingest([next]);
  assert.equal(planes.get("abc123").suspect, false, "client confirms fast plane by time+speed");
  assert.ok(Math.abs(planes.get("abc123").lat0 - next.lat) < 1e-9);
});

test("review: SOS confirm window is two hours, server and client", async () => {
  const { confirmSos } = await import("../lib/pushhub.mjs");
  const s = memStorage(); const sos = [inbound({ squawk: "7700" })];
  assert.equal((await confirmSos(s, sos, NOW))[0].squawk, undefined, "first sighting stripped");
  assert.equal((await confirmSos(s, sos, NOW + 90 * 60000))[0].squawk, "7700", "90 min later still confirmed");
  assert.equal((await confirmSos(s, sos, NOW + 3 * 3600000))[0].squawk, undefined, "after 2 h window it must re-confirm");
  assert.match(app, /now - sosFirst\.get\(a\.hex\) > SOS_SEEN_MS/);
});

test("review: disputed SOS alerts with uncertainty, disputed regular does not", () => {
  const sos = inbound({ squawk: "7700", disputed: 1 });
  const out = pick(sub(["sos"]), [sos], () => 0, NOW);
  assert.equal(out.length, 1, "SOS alerts despite source disagreement");
  assert.match(out[0].payload.body, /המיקום לא ודאי/);
  const en = pick(sub(["sos"], { lang: "en" }), [sos], () => 0, NOW);
  assert.match(en[0].payload.body, /Position uncertain/);
  assert.equal(pick(sub(["narrow"]), [inbound({ disputed: 1 })], () => 0, NOW).length, 0);
  // לקוח: hot/checkAlerts מאפשרים disputed רק ל-SOS, עם נוסח אי-ודאות
  assert.match(app, /!p\.disputed \|\| \(p\.sos/);
  assert.match(app, /if \(p\.disputed && !info\.sos\) continue/);
  assert.match(app, /disputedPos: "המיקום לא ודאי/);
  assert.match(app, /disputedPos: "Position uncertain/);
});

test("review: mode_s ranks as MLAT, opensky beats MLAT but loses to direct ADS-B", () => {
  const at = (lat, extra) => ({ hex: "abc123", lat, lon: ME[1], seen_pos: 0, ...extra });
  // mode_s מול adsb_icao חלוקים: ADS-B מנצח, בלי disputed
  let m = mergeReports([at(ME[0] + 0.3, { type: "mode_s" }), at(ME[0], { type: "adsb_icao", seen_pos: 5 })]);
  assert.equal(m.lat, ME[0]); assert.equal(m.disputed, undefined);
  // opensky מול mlat חלוקים: opensky (ADS-B מצטבר) מנצח
  m = mergeReports([at(ME[0] + 0.3, { type: "mlat" }), at(ME[0], { src: "opensky", seen_pos: 5 })]);
  assert.equal(m.lat, ME[0]); assert.equal(m.disputed, undefined);
  // opensky מול adsb_icao חלוקים: הישיר מנצח
  m = mergeReports([at(ME[0] + 0.3, { src: "opensky" }), at(ME[0], { type: "adsb_icao", seen_pos: 5 })]);
  assert.equal(m.lat, ME[0]); assert.equal(m.disputed, undefined);
  // זהות לקוח/שרת גם במקרים האלה
  const clientMerge = extractFn("mergeReports", {});
  for (const c of [[at(ME[0] + 0.3, { type: "mode_s" }), at(ME[0], { type: "adsb_icao" })],
                   [at(ME[0] + 0.3, { type: "mlat" }), at(ME[0], { src: "opensky" })]])
    assert.equal(JSON.stringify(clientMerge(c)), JSON.stringify(mergeReports(c)));
});

test("review: recent alerts seed the persisted cooldown on open", async () => {
  const now = Date.now(); const data = { "sky-recent": [{ hex: "abc123", cat: "narrow", at: now - 600000 }],
    "sky-alerted": {} };
  let synced = 0;
  const seed = extractFn("seedRecent", { DEMO: false, planes: new Map(),
    store: { get: (k, d) => data[k] ?? d, set: (k, v) => { data[k] = v; } },
    alertedStore: () => data["sky-alerted"], pushSync: () => { synced++; },
    caches: { open: async () => ({ match: async () => ({ json: async () => [{ hex: "def456", cat: "sos", at: now - 300000 },
      { hex: "bad", at: now }, { hex: "111111", at: now - 3 * 3600000 }] }) }) } });
  seed();
  await new Promise(r => setTimeout(r, 10));
  assert.equal(data["sky-alerted"].abc123.at, now - 600000, "banner recent seeded");
  assert.equal(data["sky-alerted"].def456.sos, 1, "push recent seeded with SOS mark");
  assert.equal(data["sky-alerted"]["111111"], undefined, "older than 2 h not seeded");
  assert.equal(synced, 1, "server learns what was already shown");
  assert.match(app, /pushSync\(\); seedRecent\(\);/);
});
