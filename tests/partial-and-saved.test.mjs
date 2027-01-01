// DATA-partial-drop, LOC-saved-disrupted, DATA-motion-known, PUSH-shown-gap, OPS-weather-budget, OPS-sentry-cap
import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFileSync } from "node:fs";
import { makeClient } from "./client-harness.mjs";
import { cleanRecord } from "../lib/flights.mjs";
import { run, upsert } from "../lib/pushhub.mjs";
import { overview, assess, shownGap } from "../lib/adminops.mjs";
import { handleApi, clearApiMemCache } from "../lib/api.mjs";
import { captureBrowser, workerCapOk } from "../lib/sentry.mjs";
const app = readFileSync(new URL("../app.js", import.meta.url), "utf8"), ui8 = readFileSync(new URL("../ui8.js", import.meta.url), "utf8");
const seg = (s, a, b) => { const i = s.indexOf(a), j = s.indexOf(b, i); assert.ok(i >= 0 && j > i, a); return s.slice(i, j); };

function sky(alerts = ["narrow", "over"]) {
  let now = Date.UTC(2026, 11, 30, 12); class D extends Date { static now() { return now; } }
  const c = makeClient({ Date: D, S: { alerts, near: 5, lead: 3 } });
  const a = hex => ({ hex, flight: "ELY1", t: "B738", lat: 32.2, lon: 34.7818, track: 180, gs: 250, alt_baro: 9000, seen_pos: 0 });
  return { c, a, go: s => { now += s * 1000; }, see: () => [...c.planes.keys()].sort() };
}
test("a source failed: a plane it used to report stays, marked old, and causes no alert", () => {
  const { c, a, go, see } = sky(); c.ingest([a("aaa111"), a("bbb222")]);
  go(25); c.ingest([a("bbb222")], 0, true, true);
  assert.deepEqual(see(), ["aaa111", "bbb222"]); const p = c.planes.get("aaa111"); assert.equal(p.stale, true); assert.equal(c.planes.get("bbb222").stale, false);
  for (const x of c.planes.values()) c.enrich(x); c.checkAlerts(); assert.deepEqual([...new Set(c.fired.map(f => f.hex))], ["bbb222"]);
  go(10); c.ingest([a("aaa111"), a("bbb222")]); assert.equal(p.stale, false, "back to normal when it is reported again");
  go(95); c.ingest([a("bbb222")], 0, true, true); assert.deepEqual(see(), ["bbb222"], "not kept for ever");
});
test("a full answer without the plane: removed after 20 seconds as before, also when an earlier answer was partial", () => {
  const { c, a, go, see } = sky(); c.ingest([a("aaa111"), a("bbb222")]);
  go(15); c.ingest([a("bbb222")]); assert.equal(see().length, 2); go(10); c.ingest([a("bbb222")], 0, true, true); assert.equal(see().length, 2);
  go(5); c.ingest([a("bbb222")]); assert.deepEqual(see(), ["bbb222"]);
});
test("a plane reported on the ground isn't kept because another source failed", () => {
  const { c, a, go, see } = sky(), down = { ...a("aaa111"), alt_baro: "ground" }; c.ingest([a("aaa111"), a("bbb222")]);
  for (let i = 0; i < 3; i++) { go(15); c.ingest([down, a("bbb222")], 0, true, true); } assert.deepEqual(see(), ["bbb222"]);
});
test("an emergency plane that is missing during a failure and comes back is announced once", () => {
  const { c, a, go } = sky(["sos"]), sos = { ...a("aaa111"), squawk: "7700" }, step = (l, lost) => { c.ingest(l, 0, true, lost); for (const x of c.planes.values()) c.enrich(x); c.checkAlerts(); };
  for (let i = 0; i < 4; i++) { step([sos]); go(15); } for (let i = 0; i < 3; i++) { step([a("bbb222")], true); go(15); } step([sos]); go(5); step([sos]);
  assert.equal(c.fired.filter(f => f.hex === "aaa111" && f.cat === "sos").length, 1);
});
test("only a source that was asked and failed counts, not a source that isn't used", async () => {
  const ask = async (srcOk, ...bodies) => {
    const sb = { srcOk, API_URL: "/api", PUSH_URL: "", location: { origin: "" }, SOURCES: [{ name: "fi" }, { name: "lol" }], srcsOn: () => [1, 2], srcList: [], drawInfo() {}, cleanRecord: x => x, cacheAgeSec: () => 0, anySignal: () => null, Date, Math, Number, Set, Map, Object, Error, Promise, S: { me: [32, 34.8] }, me: [32, 34.8],
      alertLocs: () => bodies.map((_, i) => ({ ll: [32 + i, 34.8] })), fetch: async () => { const b = bodies.shift(); if (!b) throw new TypeError("net"); return { ok: true, headers: { get: () => null }, json: async () => b }; } };
    vm.createContext(sb); vm.runInContext(seg(app, "async function fetchServer(", "const title = ") + "\nvar go = fetchLive;", sb); return !!(await sb.go()).lost;
  };
  assert.equal(await ask({}, { ac: [], sources: ["fi"], failed: [] }), false); assert.equal(await ask({ lol: Date.now() - 30000 }, { ac: [], sources: ["fi"], failed: ["lol"] }), true);
  assert.equal(await ask({}, { ac: [], sources: ["fi"], failed: ["lol"] }), false, "a source that never worked isn't a new failure"); assert.equal(await ask({ lol: Date.now() - 130000 }, { ac: [], sources: ["fi"], failed: ["lol"] }), false, "failing for a long time");
  assert.equal(await ask({}, { ac: [], sources: ["fi"] }, null), true, "one of the areas didn't load");
});

// פתיחה אמיתית: gpsFake ו-pushSend מ-app.js, וההסבר מ-ui8.js
const SB = { endpoint: "https://fcm.googleapis.com/fcm/send/abc", keys: { p256dh: "BA" + "a".repeat(85), auth: "a".repeat(22) } };
async function open(S0, ok = 0, full) {
  const S = { me: [33.82, 35.49], meManual: false, pushOff: false, flights: [], watchHex: [], ...S0 }, calls = [], notes = [], sub = { options: {}, toJSON: () => SB, unsubscribe: async () => {} }; let posted, cached;
  const sb = { S, DEMO: false, store: { get: (k, d) => k === "sky-gps" ? ok : k === "sky-push-token" ? "T".repeat(24) : d, set() {} }, safe: f => f, zoneName: () => "Asia/Jerusalem", $: id => id === "note" ? { append() {} } : { hidden: true }, Date, Math, JSON, Error, note: t => notes.push(t), hideNote() {}, pushSync() {}, setInterval() {}, locate() {},
    document: { createElement: () => ({ addEventListener() {} }), addEventListener() {} }, tx: (k, v) => k + ":" + (v?.p ?? ""), L8: () => ({ gpsAt: ["Beirut", "Cairo", "Amman"] }), PushManager: 1, pushApi: () => "https://api", canNotify: () => true, movedKm: () => 9, keyBytes: () => [], dropPushSync: async () => {}, APP_VERSION: "2.58.0", caches: { open: async () => ({ put: async (k, r) => { cached = JSON.parse(await r.text()); } }) }, Response,
    navigator: { serviceWorker: { ready: Promise.resolve({ pushManager: { getSubscription: async () => sub, subscribe: async () => sub } }) } }, pushStatus() {}, save() {}, pushLive: false, pushFull: false, pushSrv: null,
    fetch: async (u, o) => { calls.push(u); if (o?.body) posted = JSON.parse(o.body); return u.endsWith("/key") ? { json: async () => ({ key: "k" }) } : { status: 200, ok: true, json: async () => ({}) }; } };
  sb.swR = async () => sb.navigator.serviceWorker.ready; sb.window = sb; vm.createContext(sb);
  vm.runInContext(seg(app, "const gpsFake", "function locate(").replaceAll("const ", "var ") + seg(app, "const syncPlaces", "const pushApi") + seg(app, "async function pushSend(", '$("push-btn").addEventListener') + "\nvar go = pushSend;" + seg(ui8, "  let gpsTold = false;", "  // ---------- הפעלה"), sb);
  await Promise.resolve(sb.go(true)).catch(() => {}); return { sent: calls.some(u => /\/push\/sub/.test(u)), notes, ...(full ? { posted, cached, S } : {}) };
}
test("a saved location in a disrupted area isn't sent to the server, and the reason is explained when the app opens", async () => {
  assert.deepEqual(await open({}), { sent: false, notes: ["gpsSaved:Beirut"] });
  assert.deepEqual(await open({ meManual: true }), { sent: true, notes: [] }, "a place the user picked");
  assert.deepEqual(await open({}, Date.now() + 60000), { sent: true, notes: [] }, "approved: I'm really there");
  assert.deepEqual(await open({ me: [32.08, 34.78] }), { sent: true, notes: [] }, "a normal place");
  assert.deepEqual(await open({ me: null }), { sent: false, notes: [] });
});

test("while the location is held, changed settings still reach the server, and the last good place stays", async () => {
  const s = mem(), T = Date.now(), good = { sub: SB, token: "T".repeat(24), lat: 32.0853, lon: 34.7818, acc: 9, locAt: T - 60000, alerts: ["narrow"], flights: [], lead: 3, near: 5, lang: "en", quiet: false, places: [{ n: "work", lat: 32.3, lon: 34.9 }] };
  await upsert(s, good, T - 60000); const rec = () => [...s.map].find(([k]) => k.startsWith("sub:"))[1];
  const x = await open({ alerts: ["heli"], flights: [], watchHex: [], lead: 3, near: 5, lang: "en", pushSent: { at: T, lat: 32.0853, lon: 34.7818 } }, 0, true);
  for (const b of [x.posted, x.cached.body]) { assert.equal(b.hold, true); assert.doesNotMatch(JSON.stringify(b), /33\.8|35\.4|"lat"|"lon"/); }
  assert.equal((await upsert(s, x.posted, T)).ok, true); const r = rec(); assert.deepEqual([r.alerts, r.places, r.lat, r.lon, r.locAt], [["heli"], undefined, 32.0853, 34.7818, T - 60000]); assert.equal(r.updated, T);
  const back = await open({ me: [32.09, 34.78], alerts: ["heli"], flights: [], watchHex: [], pushSent: x.S.pushSent }, 0, true); assert.equal(back.posted.lat, 32.09, "a good place is sent as soon as it returns");
  // הדפדפן החליף כתובת: אותו מכשיר לפי הטוקן. מכשיר לא מוכר לא נרשם בלי מיקום
  const moved = { ...x.posted, sub: { ...SB, endpoint: SB.endpoint + "2" } };
  assert.equal((await upsert(s, moved, T)).ok, true); assert.equal([...s.map.values()].find(v => v?.endpoint === moved.sub.endpoint).lat, 32.0853);
  assert.equal((await upsert(mem(), x.posted, T)).error, "no location"); assert.equal((await upsert(s, { ...moved, token: "Z".repeat(24) }, T)).error, "bad token");
});

test("held location: every later opening of the app still sends the settings, up to turning everything off", async () => {
  const load = S => { const sb = { raw: JSON.parse(JSON.stringify(S)) }; vm.createContext(sb); vm.runInContext("var s = {};" + seg(app, "const ps = raw.pushSent;", "return s;"), sb); return sb.s.pushSent; };
  let pushSent = { at: Date.now(), lat: 32.0853, lon: 34.7818 };
  for (const alerts of [["heli"], ["fighter"], []]) { const x = await open({ alerts, lang: "en", pushSent }, 0, true); assert.deepEqual(x.posted?.alerts, alerts); pushSent = load(x.S); assert.ok(pushSent, "kept after saving and loading"); }
});
test("held location, new address: the newest place of the device is used, and the hourly limit comes before reading all the subscribers", async () => {
  const s = mem(), T = Date.now(), tok = "T".repeat(24), at = (i, lat, locAt) => ({ sub: { ...SB, endpoint: SB.endpoint + i }, token: tok, lat, lon: 34.8, locAt, alerts: ["heli"], flights: [], lead: 3, near: 5, lang: "en", quiet: false });
  for (let i = 0; i < 6; i++) await upsert(s, at("o" + i, 31.25, T - 30 * 864e5 + i), T - 1000); await upsert(s, at("new", 32.0853, T - 5000), T - 900);
  const hold = i => ({ ...at(i, 0, 0), lat: undefined, lon: undefined, locAt: undefined, hold: true });
  assert.equal((await upsert(s, hold("x"), T, "ip")).ok, true); assert.equal([...s.map.values()].find(v => v?.endpoint === SB.endpoint + "x").lat, 32.0853);
  let scans = 0; const list = s.list; s.list = o => { if (o?.prefix === "sub:") scans++; return list(o); };
  for (let i = 0; i < 40; i++) await upsert(s, { ...hold("z" + i), token: "Q".repeat(24) }, T, "ip"); assert.ok(scans <= 10, scans + " scans");
  assert.equal((await upsert(s, { ...hold("w"), sub: { endpoint: "https://evil.example/x", keys: SB.keys } }, T, "ip2")).error, "bad endpoint");
});

const N = Date.UTC(2026, 11, 24, 12), SUB = { endpoint: "https://fcm.googleapis.com/x", keys: { p256dh: "k", auth: "a" }, lat: 32.08, lon: 34.78, alerts: ["over"], flights: [], lead: 3, near: 5, lang: "en", quiet: false, updated: N, locAt: N, created: N };
function mem(seed = {}) {
  const m = new Map(Object.entries(seed)), c = v => v === undefined ? v : structuredClone(v); let puts = 0;
  return { map: m, get puts() { return puts; }, get: async k => c(m.get(k)), put: async (k, v) => { puts++; m.set(k, c(v)); }, delete: async k => m.delete(k), getAlarm: async () => null, setAlarm: async () => {}, list: async ({ prefix = "" } = {}) => new Map([...m].filter(([k]) => k.startsWith(prefix)).map(([k, v]) => [k, c(v)])) };
}
const quiet = async f => { const l = console.log; console.log = () => {}; try { return await f(); } finally { console.log = l; } };
test("planes in the air without a direction or a speed are counted; planes on the ground aren't", async () => {
  const p = (hex, o) => cleanRecord({ hex, flight: "X1", t: "B738", lat: 33.2, lon: 34.78, track: 0, gs: 300, alt_baro: 9000, seen_pos: 0, type: "adsb_icao", nic: 8, nac_p: 10, ...o });
  const list = [p("a00001"), p("a00002", { track: undefined }), p("a00003", { gs: undefined }), p("a00004", { track: undefined, true_heading: 90 }), p("a00005", { alt_baro: "ground", track: undefined, gs: undefined })].filter(Boolean);
  const s = mem({ "sub:aaaaaaaaaaaa": SUB }); await quiet(() => run(s, async () => list, async () => 201, N));
  const { air, still } = (await overview(s, { daily: 900, now: N })).posq; assert.deepEqual({ air, still }, { air: 4, still: 2 });
  assert.equal((await overview(mem({ "md:2026-12-23": { posq: { n: 5, est: 0, low: 0, jump: 0 } } }), { daily: 900, now: N })).posq.air, 0, "days from before the count");
});
test("sent but not shown: a warning only for a big gap, enough alerts and a recent report", async () => {
  const w = (n, sent, ago = 3600000) => shownGap({ shown: { n, sent, at: N - ago } }, N);
  assert.equal(w(5, 40), true); assert.equal(w(30, 40), false, "small gap"); assert.equal(w(1, 10), false, "few alerts"); assert.equal(w(5, 40, 3 * 864e5), false, "old report"); assert.equal(shownGap({}, N), false, "a device that doesn't report");
  const row = (n, i) => ({ ...SUB, endpoint: SUB.endpoint + i, shown: n == null ? undefined : { n, sent: 40, base: 0, at: N - 3600000 } });
  const o = await overview(mem({ "sub:1": row(5, 1), "sub:2": row(38, 2), "sub:3": row(null, 3) }), { daily: 900, now: N });
  assert.deepEqual(o.problems.filter(p => p.code === "shown_gap"), [{ code: "shown_gap", level: "yellow", n: 1 }]);
});
test("weather: the budget is charged for every call that really goes out", async () => {
  clearApiMemCache(); const out = [], spent = [];
  await handleApi(new Request("https://x/api/weather?lat=31.5&lon=34.5", { headers: { "CF-Connecting-IP": "10.9.9.9" } }), {}, { cache: null, fetcher: async u => { out.push(u); return new Response(JSON.stringify({ current: { cloud_cover: 10 } })); }, spend: async e => { spent.push(...e); return true; } });
  assert.equal(out.length, 2); for (const [k, n] of spent) assert.equal(n, out.length, k);
});
test("Sentry: the same server fault is reported once a day, and a flood from browsers doesn't hide it", async () => {
  const T = Date.UTC(2027, 0, 2), env = { SENTRY_DSN: `https://${"a".repeat(32)}@o1.ingest.sentry.io/1`, SENTRY_UNTIL: new Date(Date.now() + 864e5).toISOString() }; let sent = 0;
  for (let i = 0; i < 70; i++) await captureBrowser(env, { name: "E" + i }, async () => { sent++; return { ok: true, status: 200 }; }, T);
  assert.equal(sent, 60, "browser cap");
  assert.equal(Array.from({ length: 10 }, (_, i) => workerCapOk("sched:Error", T + i * 60000)).filter(Boolean).length, 1);
  assert.equal(workerCapOk("sched:Error", T + 864e5 + 1), true, "a fault that is still there tomorrow is reported again");
  assert.equal((await captureBrowser(env, { name: "E1" }, async () => ({ ok: true, status: 200 }), T + 864e5 + 1)).sent, true);
});
