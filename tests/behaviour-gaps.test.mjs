// TEST-behaviour-gaps: הזרימות המרכזיות נשברו בכוונה, אחת בכל פעם. מה שלא נתפס קודם, או נתפס רק בהשוואת נוסח, נבדק כאן בהרצה, בלי להשוות נוסח קוד.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { makeClient } from "./client-harness.mjs";
const read = f => readFileSync(new URL("../" + f, import.meta.url), "utf8"), app = read("app.js");
const seg = (a, b) => { const i = app.indexOf(a), j = app.indexOf(b, i); assert.ok(i >= 0 && j > i, a); return app.slice(i, j); };
const ME = [32.0853, 34.7818], tick = () => new Promise(r => setTimeout(r, 0));
// שעון שאפשר להזיז, גם לשעה בטלפון
function clock(hour = 12) { const o = { now: Date.UTC(2026, 11, 24, 12), hour }; o.Date = class extends Date { constructor(...a) { super(...(a.length ? a : [o.now])); } static now() { return o.now; } getHours() { return o.hour; } }; return o; }
const over = (o = {}) => ({ hex: "abc123", flight: "ELY1", t: "B738", lat: ME[0] + 0.01, lon: ME[1], track: 180, gs: 300, alt_baro: 9000, seen_pos: 0, seen: 0, ...o });
function phone({ hour, S, planes = [over()] } = {}) { const c = clock(hour), k = makeClient({ Date: c.Date, S: { alerts: ["over"], ...S } }); k.ingest(planes, 0, true); for (const p of k.planes.values()) k.enrich(p); return { ...k, c, check: () => { k.checkAlerts(); return k.fired.length; } }; }

test("categories: wide-body includes the giants, low means under 1,000 m, and Israeli airlines leave the air force out", () => {
  const { sb } = phone(), is = (id, p) => !!sb.CATS.find(c => c.id === id).t({ info: { c: "jet" }, pre: "", altM: 5000, ...p });
  assert.equal(is("wide", { info: { c: "wide" } }), true); assert.equal(is("wide", { info: { c: "giant" } }), true); assert.equal(is("wide", {}), false);
  assert.equal(is("low", { altM: 999 }), true); assert.equal(is("low", { altM: 1000 }), false); assert.equal(is("low", { altM: null }), false);
  assert.equal(is("il", { pre: "ELY" }), true); assert.equal(is("il", { pre: "IAF" }), false); assert.equal(is("il", { pre: "ELY", mil: true }), false); assert.equal(is("il", { pre: "AFR" }), false);
});
test("open app: a plane overhead is announced once, but not one with an old position, on the ground, or with a suspicious jump", () => {
  const ok = phone(); assert.equal(ok.check(), 1); assert.equal(ok.check(), 1, "not again");
  const old = phone(); old.c.now += 61000; assert.equal(old.check(), 0, "the position is over a minute old"); const fresh = phone(); fresh.c.now += 30000; assert.equal(fresh.check(), 1);
  for (const k of ["gnd", "suspect"]) { const x = phone(); x.planes.get("abc123")[k] = true; assert.equal(x.check(), 0, k); x.planes.get("abc123")[k] = false; assert.equal(x.check(), 1, k + " over"); }
});
test("open app in the background: quiet hours also hold after midnight and in the middle of the day, and only then", () => {
  const at = (hour, S) => { const x = phone({ hour, S: { quiet: true, ...S } }); x.sb.document.hidden = true; return x.check(); };
  for (const [h, n] of [[23, 0], [3, 0], [6, 0], [7, 1], [22, 1]]) assert.equal(at(h, { quietFrom: 23, quietTo: 7 }), n, "23-7 at " + h);
  for (const [h, n] of [[13, 0], [14, 0], [15, 1], [3, 1]]) assert.equal(at(h, { quietFrom: 13, quietTo: 15 }), n, "13-15 at " + h);
  assert.equal(at(3, { quietFrom: 5, quietTo: 5 }), 1); assert.equal(at(3, { quiet: false, quietFrom: 23, quietTo: 7 }), 1);
});
test("open app: a plane that left and came back is announced again only after the waiting time", () => {
  const x = phone(), p = x.planes.get("abc123"); assert.equal(x.check(), 1); const forget = () => { x.planes.get("abc123").ls.me.stages = []; };
  forget(); x.c.now += 50000; assert.equal(x.check(), 1, "too soon"); forget(); x.c.now += 21 * 60000; p.t0 = x.c.now; assert.equal(x.check(), 2);
});
// מיקום: מריצים את הקוד עצמו עם GPS מדומה
function gps(S0 = {}) {
  const c = clock(), S = { me: ME, meManual: false, ...S0 }, log = { push: 0, load: 0 }; let watch, once;
  const sb = { S, me: S.me || ME, Date: c.Date, Math, console, map: null, store: { get: (k, d) => d, set() {} }, zoneName: () => "Asia/Jerusalem", window: {}, document: { addEventListener() {}, hidden: false },
    navigator: { geolocation: { watchPosition: f => { watch = f; return 1; }, clearWatch() {}, getCurrentPosition: f => { once = f; } } }, save() {}, recordPerm() {}, load: () => log.load++, pushSync: () => log.push++, drawInactive() {}, note() {}, t: k => k, setTimeout: () => 1, clearTimeout() {} };
  vm.createContext(sb); vm.runInContext(seg("const gpsFake", "function restartWatch") + "\nfunction moveMe(ll) { me = ll; }\nvar go = { startWatch, locate };", sb); sb.go.startWatch();
  const fix = (f, lat, lon, accuracy) => f({ coords: { latitude: lat, longitude: lon, accuracy } });
  return { S, log, c, move: (...a) => fix(watch, ...a), ask: (...a) => { let r; sb.go.locate(false, v => { r = v; }); fix(once, ...a); return r; } };
}
test("location while moving: a rough fix (over 1 km) is ignored, a sudden far jump needs a good fix, a real move goes through", () => {
  const g = gps(); g.move(32.2, 34.9, 1500); assert.deepEqual(g.S.me, ME, "too rough");
  g.move(32.09, 34.79, 30); assert.deepEqual([...g.S.me], [32.09, 34.79]); g.c.now += 5000; g.move(32.8, 35.0, 400); assert.deepEqual([...g.S.me], [32.09, 34.79], "80 km in 5 seconds from a weak fix");
  g.move(32.8, 35.0, 20); assert.deepEqual([...g.S.me], [32.8, 35.0], "a good fix is believed"); g.c.now += 61000; g.move(32.09, 34.79, 400); assert.deepEqual([...g.S.me], [32.09, 34.79], "after a minute without movement the jump is possible"); assert.ok(g.log.push > 0 && g.log.load > 0);
});
test("asking for the location: a rough answer doesn't replace a place that is already known, but is used when there is none", () => {
  const g = gps(); assert.equal(g.ask(32.3, 34.9, 3000), true); assert.deepEqual(g.S.me, ME); assert.equal(g.ask(32.3, 34.9, 50), true); assert.deepEqual([...g.S.me], [32.3, 34.9]);
  const none = gps({ me: null }); none.ask(32.3, 34.9, 3000); assert.deepEqual([...none.S.me], [32.3, 34.9]);
});
test("open app: in quiet hours an ordinary alert is still shown on the screen, but silently", () => {
  const x = phone({ hour: 3, S: { quiet: true, quietFrom: 23, quietTo: 7 } }); let hush = []; x.sb.showAlert = (p, cat, when, soon, stage, g, loc, h) => hush.push(h); x.checkAlerts(); assert.deepEqual(hush, [true]);
  const day = phone({ hour: 12, S: { quiet: true, quietFrom: 23, quietTo: 7 } }); hush = []; day.sb.showAlert = (p, cat, when, soon, stage, g, loc, h) => hush.push(h); day.checkAlerts(); assert.deepEqual(hush, [false]);
});
test("a slow answer from the previous request doesn't replace the newer planes", async () => {
  const wait = [], got = [], sb = { DEMO: false, AbortController, Date, Math, planes: new Map(), picked: null, fails: 0, lastDataAt: 0, dataPartial: false, dataStale: false, noteKind: "", $: () => null, t: k => k, note() {}, setTimeout() {}, clearTimeout() {}, ingest: ac => got.push(ac), fetchLive: () => new Promise(r => wait.push(r)) };
  sb.globalThis = sb; vm.createContext(sb); vm.runInContext(seg("let loadSeq = 0", "const KX = ") + "\nvar go = load;", sb);
  const a = sb.go(true), b = sb.go(true); wait[1]({ ac: "new" }); await b; wait[0]({ ac: "old" }); await a; await tick(); assert.deepEqual(got, ["new"]);
});
function pusher({ status = 200, off = false } = {}) {
  const calls = [], S = { me: ME, pushOff: off }, sub = { options: {}, toJSON: () => ({ endpoint: "e" }), unsubscribe: async () => {} };
  const sb = { S, savedFake: () => false, DEMO: false, pushApi: () => "https://api", window: { PushManager: 1 }, canNotify: () => true, movedKm: () => 0, Date, Math, JSON, Error, navigator: { serviceWorker: { ready: Promise.resolve({ pushManager: { getSubscription: async () => sub, subscribe: async () => sub } }) } }, keyBytes: () => [], syncBody: () => ({}), savePushSync: async () => {}, save() {}, pushStatus() {}, pushLive: false, pushFull: false,
    fetch: async (u, o) => { calls.push(u); return u.endsWith("/key") ? { json: async () => ({ key: "k" }) } : { status, ok: status < 300 }; } };
  sb.swR = async () => sb.navigator.serviceWorker.ready; vm.createContext(sb); vm.runInContext(seg("async function pushSend(", '$("push-btn").addEventListener') + "\nvar go = pushSend;", sb); return { sb, S, calls };
}
test("alerts: a full server is told apart from a failure, and a user who turned alerts off is not signed up again", async () => {
  const full = pusher({ status: 503 }); await full.sb.go(true); assert.equal(full.sb.pushFull, true); assert.equal(full.S.pushSent, undefined, "not marked as signed up");
  const ok = pusher(); ok.sb.pushFull = true; await ok.sb.go(true); assert.equal(ok.sb.pushFull, false); assert.ok(ok.S.pushSent.at > 0); assert.equal(ok.sb.pushLive, true);
  await assert.rejects(pusher({ status: 500 }).sb.go(true)); const off = pusher({ off: true }); await off.sb.go(true); assert.deepEqual(off.calls, []);
});
// התראה כשהאפליקציה סגורה: מריצים את sw.js עצמו
function worker({ shown = [], closed = {}, visible = false } = {}) {
  const on = {}, posts = [], notes = [], opened = [], N = Date.UTC(2026, 11, 24, 12), store = new Map([["closed", JSON.stringify(closed)], ["push-sync", JSON.stringify({ url: "https://x.test/push/sub", body: { token: "tok" } })]]), sw = read("sw.js");
  const self = { addEventListener: (k, f) => { on[k] = f; }, clients: { matchAll: async () => visible ? [{ visibilityState: "visible" }] : [], openWindow: async u => { opened.push(u); } }, registration: { scope: "https://x.test/", getNotifications: async ({ tag }) => shown.filter(n => n.tag === tag), showNotification: async (title, o) => { notes.push({ title, ...o }); }, pushManager: { getSubscription: async () => ({ endpoint: "https://fcm.googleapis.com/e" }) } } };
  const sb = { self, URL, Response, JSON, Math, Object, String, RegExp, Promise, AbortSignal, VIB: {}, RECENT: "r", Date: class extends Date { static now() { return N; } }, fetch: async (u, o) => { posts.push([u, JSON.parse(o.body)]); return { ok: true }; },
    caches: { open: async () => ({ match: async k => store.has(k) ? new Response(store.get(k)) : undefined, put: async (k, r) => { store.set(k, await r.text()); } }) } };
  vm.createContext(sb); vm.runInContext(sw.slice(sw.indexOf('self.addEventListener("push"')), sb);
  const fire = async (k, e) => { const w = []; on[k]({ ...e, waitUntil: p => w.push(p) }); await Promise.all(w); };
  return { N, posts, notes, opened, store, push: d => fire("push", { data: { json: () => d } }), click: (action, data) => fire("notificationclick", { action, notification: { data, close() {} } }) };
}
test("closed app: the mute button on an alert mutes that plane on the phone and on the server, and does not open the app", async () => {
  const w = worker(); await w.click("mute", { hex: "abc123" });
  assert.deepEqual(w.posts, [["https://x.test/push/mute", { endpoint: "https://fcm.googleapis.com/e", token: "tok", hex: "abc123" }]]); assert.equal(JSON.parse(w.store.get("mute")).abc123, w.N + 864e5); assert.deepEqual(w.opened, []);
  const open = worker(); await open.click("map", { hex: "abc123" }); assert.deepEqual(open.opened, ["./?focus=abc123"]); assert.equal(open.posts.length, 0);
});
test("minimized/closed: same stage pops for watch even if just dismissed; visible app replaced silently; a new stage makes a sound", async () => {
  const d = { title: "t", hex: "abc123", tag: "abc123", st: "t60" }, N = worker().N, silent = async o => { const w = worker(o); await w.push(d); return !!w.notes[0].silent; };
  assert.equal(await silent(), false); assert.equal(await silent({ shown: [{ tag: "abc123", silent: true, data: { st: "t60" }, timestamp: N - 60000 }] }), false, "minimized, was silent: must pop for watch"); assert.equal(await silent({ shown: [{ tag: "abc123", silent: false, data: { st: "t60" }, timestamp: N - 60000 }] }), true, "minimized, already popped: no duplicate pop"); assert.equal(await silent({ visible: true, shown: [{ tag: "abc123", data: { st: "t60" }, timestamp: N - 60000 }] }), true, "visible: silent"); assert.equal(await silent({ closed: { "abc123|t60": N - 60000 } }), false, "minimized/closed: watch must pop"); assert.equal(await silent({ visible: true, closed: { "abc123|t60": N - 60000 } }), true, "visible+dismissed: silent");
  assert.equal(await silent({ shown: [{ tag: "abc123", data: { st: "t180" }, timestamp: N - 60000 }] }), false, "another stage"); assert.equal(await silent({ closed: { "abc123|t60": N - 6 * 60000 } }), false, "long ago");
});
