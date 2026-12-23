// גרסה 2.50.0: מנוי שלא פותח את האפליקציה מקבל תזכורת לפני שנמחק, הטלפון מדווח כמה הציג, ו-GPS משובש לא מזיז את המשתמש.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { run, upsert, expiryNotice, noteShown, weeklyCheck } from "../lib/pushhub.mjs";
import { adminUsers } from "../lib/adminusers.mjs";
const read = f => readFileSync(new URL("../" + f, import.meta.url), "utf8");
const seg = (s, a, b) => { const i = s.indexOf(a), j = s.indexOf(b, i); assert.ok(i >= 0 && j > i, a); return s.slice(i, j); };
const DAY = 864e5, T0 = Date.UTC(2026, 11, 1, 16, 30), b64 = x => Buffer.from(x).toString("base64url"), TOKEN = "A".repeat(24); // 18:30 בישראל
function mem() {
  const m = new Map(), c = v => v === undefined ? v : structuredClone(v);
  return { map: m, get: async k => c(m.get(k)), put: async (k, v) => { m.set(k, c(v)); }, delete: async k => m.delete(k), getAlarm: async () => null, setAlarm: async () => {},
    list: async ({ prefix = "", limit } = {}) => new Map([...m].filter(([k]) => k.startsWith(prefix)).sort().slice(0, limit).map(([k, v]) => [k, c(v)])) };
}
const kp = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]), p256dh = b64(await crypto.subtle.exportKey("raw", kp.publicKey));
const ENDPOINT = "https://fcm.googleapis.com/fcm/send/abc", body = (o = {}) => ({ sub: { endpoint: ENDPOINT, keys: { p256dh, auth: b64(new Uint8Array(16)) } }, token: TOKEN, lat: 32.08, lon: 34.78, alerts: ["over"], flights: [], lead: 3, near: 5, lang: "he", quiet: false, zone: "Asia/Jerusalem", ...o });
const plane = [{ hex: "abc123", t: "B738", flight: "ELY1", lat: 32.0, lon: 34.78, track: 0, gs: 300, alt_baro: 9000, seen: 0, seen_pos: 0 }];
const quiet = async f => { const l = console.log; console.log = () => {}; try { return await f(); } finally { console.log = l; } };
const subOf = s => [...s.map].find(([k]) => k.startsWith("sub:"))?.[1];

test("a user who gets alerts every day but never opens the app is warned a week and two days before, then removed", () => quiet(async () => {
  const s = mem(), log = []; await upsert(s, body(), T0);
  for (let d = 1; d <= 46; d++) await run(s, async () => plane, async (_, p) => { if (p.tag === "expiry") log.push([d, p.title]); return 201; }, T0 + d * DAY);
  assert.deepEqual(log.map(x => x[0]), [38, 43]); assert.match(log[0][1], /7 ימים/); assert.match(log[1][1], /יומיים/); assert.equal(subOf(s), undefined, "the privacy promise is kept");
}));
test("opening the app after the warning keeps the alerts and starts the count again", () => quiet(async () => {
  const s = mem(), log = []; await upsert(s, body(), T0); const send = d => async (_, p) => { if (p.tag === "expiry") log.push(d); return 201; };
  for (let d = 1; d <= 90; d++) { if (d === 39) await upsert(s, body(), T0 + d * DAY - 3600000); await run(s, async () => [], send(d), T0 + d * DAY); }
  assert.deepEqual(log, [38, 77, 82]); assert.ok(subOf(s) === undefined || subOf(s).updated === T0 + 39 * DAY - 3600000);
}));
test("the warning comes only in the evening, not in quiet hours, once for each stage; a failed one is tried again", async () => {
  const s = mem(); await upsert(s, body({ lang: "en" }), T0); const [k] = [...s.map].find(([k]) => k.startsWith("sub:")), out = [];
  const go = async (now, status = 201, extra = {}) => { const n = out.length; await expiryNotice(s, [[k, { ...s.map.get(k), ...extra }]], async (_, p) => { out.push(p); return status; }, {}, now); return out.length - n; };
  const d38 = T0 + 38 * DAY; assert.equal(await go(T0 + 30 * DAY), 0); assert.equal(await go(d38 - 9 * 3600000), 0, "morning"); assert.equal(await go(d38, 201, { quietNow: true }), 0);
  assert.equal(await go(d38, 500), 1); assert.equal(await go(d38 + 60000), 0, "not every minute"); assert.equal(await go(d38 + DAY), 1); assert.equal(await go(d38 + 2 * DAY), 0);
  assert.match(out.at(-1).title, /Alerts stop in 6 days/); assert.equal(out[0].hex, "");
  assert.equal(await go(d38 + 5 * DAY, 410), 1); assert.equal(s.map.has(k), false);
});
test("nobody is told that alerts go on when they are about to stop", async () => {
  const s = mem(); await upsert(s, body(), T0); const e = [[...s.map].find(([k]) => k.startsWith("sub:"))]; let n = 0; const send = async () => { n++; return 201; };
  await weeklyCheck(s, e, send, {}, T0 + 30 * DAY); assert.equal(n, 1); await weeklyCheck(s, e, send, {}, T0 + 38 * DAY); assert.equal(n, 1);
});
test("the count the phone reports is kept next to the count we sent, needs the token, and does not extend the subscription", async () => {
  const s = mem(); await upsert(s, body(), T0); const k = [...s.map.keys()].find(k => k.startsWith("sub:")), set = o => s.map.set(k, { ...s.map.get(k), ...o });
  set({ pushCount: 41 }); assert.deepEqual(await noteShown(s, ENDPOINT, TOKEN, 1, T0 + DAY), { ok: true });
  set({ pushCount: 51 }); await noteShown(s, ENDPOINT, TOKEN, 7, T0 + 2 * DAY); assert.equal(subOf(s).updated, T0);
  const u = async () => (await adminUsers(s, T0 + 2 * DAY)).users[0].activity.shown; assert.deepEqual(await u(), { n: 8, sent: 11, at: T0 + 2 * DAY });
  await upsert(s, body(), T0 + 3 * DAY); assert.equal((await u()).n, 8, "a sync keeps it");
  assert.equal((await noteShown(s, ENDPOINT, "B".repeat(24), 1)).error, "bad token"); assert.equal((await noteShown(s, "https://fcm.googleapis.com/x", TOKEN, 1)).error, "not subscribed");
  for (const n of [0, -1, 1.5, "3", null]) assert.equal((await noteShown(s, ENDPOINT, TOKEN, n)).error, "bad count"); assert.equal((await u()).n, 8);
});
test("the phone counts alerts it showed, sends once a day, and keeps the count when sending fails", async () => {
  const store = new Map(), on = {}, posts = []; let now = T0, ok = true, show = async () => {};
  const self = { addEventListener: (k, f) => { on[k] = f; }, registration: { getNotifications: async () => [], showNotification: () => show(), pushManager: { getSubscription: async () => ({ endpoint: ENDPOINT }) } } };
  const sb = { self, URL, Response, JSON, Math, Object, String, RegExp, Promise, Date: class extends Date { static now() { return now; } }, fetch: async (u, o) => { posts.push([u, JSON.parse(o.body)]); return { ok }; },
    caches: { open: async () => ({ match: async k => store.has(k) ? new Response(store.get(k)) : undefined, put: async (k, r) => { store.set(k, await r.text()); } }) }, VIB: {}, RECENT: "r" };
  vm.createContext(sb); vm.runInContext(seg(read("sw.js"), 'self.addEventListener("push"', 'self.addEventListener("notificationclose"'), sb);
  store.set("push-sync", JSON.stringify({ url: "https://x.test/push/sub", body: { token: TOKEN } }));
  const push = async d => { const w = []; on.push({ data: { json: () => d }, waitUntil: p => w.push(p) }); await Promise.all(w); };
  await push({ hex: "abc123" }); assert.deepEqual(posts, [["https://x.test/push/shown", { endpoint: ENDPOINT, token: TOKEN, n: 1 }]]);
  await Promise.all([push({ hex: "abc124" }), push({ hex: "abc125" }), push({ hex: "", tag: "digest" })]); assert.equal(posts.length, 1);
  show = async () => { throw new Error("denied"); }; await push({ hex: "abc126" }).catch(() => {}); show = async () => {};
  now += 21 * 3600000; ok = false; await push({ hex: "abc127" }); assert.equal(posts[1][1].n, 3); await push({ hex: "abc128" }); assert.equal(posts.length, 2, "not again at once");
  now += 2 * 3600000; ok = true; await push({ hex: "abc129" }); assert.equal(posts[2][1].n, 5); assert.equal(JSON.parse(store.get("shown")).n, 0);
});
const app = read("app.js");
function phone(zone, me = [32.08, 34.78]) {
  let watch, get, asked = 0; const S = { me, meManual: false }, sync = [];
  const sb = { S, me, Date, Math, zoneName: () => zone, document: { hidden: false, addEventListener() {} }, navigator: { geolocation: { watchPosition: f => { watch = f; return 1; }, getCurrentPosition: f => { get = f; }, clearWatch() {} } },
    save() {}, moveMe(l) { sb.me = l; }, load() {}, pushSync: () => sync.push([...S.me]), setTimeout: () => 1, recordPerm() {}, drawInactive() {}, note() {}, t: k => k };
  sb.window = sb; sb.gpsNote = () => asked++; vm.createContext(sb); vm.runInContext(seg(app, "const gpsFake", "function restartWatch") + "\nstartWatch();", sb);
  const at = (la, lo, acc = 12) => ({ coords: { latitude: la, longitude: lo, accuracy: acc } });
  return { S, sync, asked: () => asked, held: () => sb.gpsHeld, move: (...a) => watch(at(...a)), locate: (...a) => { let r; sb.locate(true, ok => { r = ok; }); get(at(...a)); return r; } };
}
test("disrupted GPS that shows Beirut, Cairo or Amman does not move a phone with Israel's clock", () => {
  for (const [i, p] of [[33.8209, 35.4884], [30.1219, 31.4056], [31.7226, 35.9932]].entries()) {
    const a = phone("Asia/Jerusalem"); a.move(...p); assert.deepEqual(a.S.me, [32.08, 34.78]); assert.equal(a.sync.length, 0); assert.equal(a.asked(), 1); assert.equal(a.held(), i + 1);
    assert.equal(a.locate(...p), false); assert.deepEqual(a.S.me, [32.08, 34.78]);
    const first = phone("Asia/Jerusalem", null); assert.equal(first.locate(...p), false); assert.equal(first.S.me, null, "not on a first visit either");
  }
});
test("real places are accepted: all of Israel, abroad with the local clock, and when the user says it is real", () => {
  for (const p of [[33.28, 35.58], [33.31, 35.78], [29.55, 34.95], [31.77, 35.21], [32.5, 35.55], [32.8, 35.0], [34.68, 33.04], [37.94, 23.95]]) { const a = phone("Asia/Jerusalem"); a.move(...p); assert.deepEqual([...a.S.me], p); assert.equal(a.sync.length, 1, "sent to the alert server"); }
  const c = phone("Africa/Cairo"); c.move(30.1219, 31.4056); assert.deepEqual([...c.S.me], [30.1219, 31.4056]);
  const r = phone("Asia/Jerusalem"); r.S.gpsOk = Date.now() + 1000; r.move(30.1219, 31.4056); assert.deepEqual([...r.S.me], [30.1219, 31.4056]);
});
test("the privacy page names only outside servers that the app may reach", () => {
  const csp = read("_headers"), text = read("privacy.js"); assert.doesNotMatch(csp, /unpkg/); assert.doesNotMatch(text, /unpkg|Leaflet/);
});
