// גרסה 2.50.0: מנוי שלא פותח את האפליקציה מקבל תזכורת לפני שנמחק, הטלפון מדווח כמה הציג, ו-GPS משובש לא מזיז את המשתמש.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { run, upsert, expiryNotice, noteShown, weeklyCheck, muteHex, flushTests, queueTest } from "../lib/pushhub.mjs";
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
  const d38 = T0 + 38 * DAY; assert.equal(await go(T0 + 30 * DAY), 0); assert.equal(await go(d38 - 9 * 3600000), 0, "morning"); s.map.set(k, { ...s.map.get(k), quiet: true, quietFrom: 16, quietTo: 22 }); assert.equal(await go(d38), 0, "quiet hours"); s.map.set(k, { ...s.map.get(k), quiet: false });
  assert.equal(await go(d38, 500), 1); assert.equal(await go(d38 + 60000), 0, "not every minute"); assert.equal(await go(d38 + DAY), 1); assert.equal(await go(d38 + 2 * DAY), 0);
  assert.match(out.at(-1).title, /Alerts stop in 6 days/); assert.equal(out[0].hex, "");
  assert.equal(await go(d38 + 5 * DAY, 410), 1); assert.equal(s.map.has(k), false);
});
test("every kind of subscriber is warned: evening summary only, and quiet hours all evening; at a sane hour", () => quiet(async () => {
  for (const o of [{ alerts: [], digest: true }, { quiet: true, quietFrom: 16, quietTo: 22 }, { quiet: true, quietFrom: 16, quietTo: 22, alerts: ["sos"] }, { quiet: true, quietFrom: 8, quietTo: 7 }]) {
    const s = mem(), log = []; await upsert(s, body(o), T0);
    for (let h = 36 * 24; h <= 46 * 24; h++) { const at = T0 + h * 3600000; await run(s, async () => [], async (_, p) => { if (p.tag === "expiry") log.push([h / 24, new Date(at + 7200000).getUTCHours()]); return 201; }, at); }
    assert.equal(log.length, 2, JSON.stringify(o)); assert.ok(log[0][0] >= 38 && log[0][0] < 40 && log[1][0] >= 43 && log[1][0] < 45, JSON.stringify(log));
    if (o.quietFrom === 16) assert.ok(log.every(([, h]) => h >= 7 && h < 16), "outside quiet hours and not at night: " + JSON.stringify(log)); assert.equal(subOf(s), undefined);
  }
}));
test("a night worker whose whole day is quiet still gets both reminders, at night, whenever the last sync was", () => quiet(async () => {
  for (const shift of [0, 6, 12, 18]) { const s = mem(), log = [], t0 = T0 + shift * 3600000; await upsert(s, body({ quiet: true, quietFrom: 7, quietTo: 22 }), t0);
    for (let h = 36 * 24; h <= 46 * 24; h++) { const at = t0 + h * 3600000; await run(s, async () => [], async (_, p) => { if (p.tag === "expiry") log.push(new Date(at + 7200000).getUTCHours()); return 201; }, at); }
    assert.equal(log.length, 2, String(shift)); assert.ok(log.every(h => h >= 22 || h < 7), String(log)); }
}));
test("somebody who chose nothing, or whose push is paused, is not told that alerts will stop; a failed one is not retried at night", async () => {
  const at = T0 + 40 * DAY; for (const o of [{ alerts: [] }, { disabledUntil: at + DAY }]) { const s = mem(); await upsert(s, body(), T0); const k = [...s.map.keys()].find(k => k.startsWith("sub:")); s.map.set(k, { ...s.map.get(k), ...o }); let n = 0; await expiryNotice(s, [...s.map].filter(([x]) => x === k), async () => { n++; return 201; }, {}, at); assert.equal(n, 0, JSON.stringify(o)); }
  const s = mem(), hours = []; await upsert(s, body(), T0); for (let h = 38 * 24; h < 44 * 24; h++) { const t = T0 + h * 3600000; await expiryNotice(s, [...s.map].filter(([x]) => x.startsWith("sub:")), async () => { hours.push(new Date(t + 7200000).getUTCHours()); return 500; }, {}, t); }
  assert.ok(hours.length > 3 && hours.every(h => h >= 7 && h <= 21), String(hours));
});
test("an old location stays old after a sync, and a mute is not lost to a report at the same moment", async () => {
  const s = mem(); await upsert(s, body({ locAt: T0 - 50 * DAY }), T0); assert.equal(subOf(s).locAt, T0 - 45 * DAY); await upsert(s, body(), T0); assert.equal(subOf(s).locAt, T0);
  for (let i = 0; i < 20; i++) { const k = [...s.map.keys()].find(k => k.startsWith("sub:")), { shown, mute, ...x } = s.map.get(k); s.map.set(k, x);
    await Promise.all([noteShown(s, ENDPOINT, TOKEN, 1, T0), muteHex(s, ENDPOINT, TOKEN, "abc123", T0)]); assert.ok(subOf(s).mute.abc123 && subOf(s).shown.n === 1); }
});
test("nobody is told that alerts go on when they are about to stop", async () => {
  const s = mem(); await upsert(s, body(), T0); const e = [[...s.map].find(([k]) => k.startsWith("sub:"))]; let n = 0; const send = async () => { n++; return 201; };
  await weeklyCheck(s, e, send, {}, T0 + 30 * DAY); assert.equal(n, 1); await weeklyCheck(s, e, send, {}, T0 + 38 * DAY); assert.equal(n, 1);
});
test("the count the phone reports is kept next to the count we sent, needs the token, and does not extend the subscription", async () => {
  const s = mem(); await upsert(s, body(), T0); const k = [...s.map.keys()].find(k => k.startsWith("sub:")), set = o => s.map.set(k, { ...s.map.get(k), ...o });
  set({ pushCount: 90, planeCount: 41 }); assert.deepEqual(await noteShown(s, ENDPOINT, TOKEN, 1, T0 + DAY), { ok: true });
  set({ pushCount: 140, planeCount: 51 }); assert.equal((await noteShown(s, ENDPOINT, TOKEN, 9, T0 + DAY + 60000)).error, "too soon", "one write an hour at most"); await noteShown(s, ENDPOINT, TOKEN, 7, T0 + 2 * DAY); assert.equal(subOf(s).updated, T0);
  const u = async () => (await adminUsers(s, T0 + 2 * DAY)).users[0].activity.shown; assert.deepEqual(await u(), { n: 8, sent: 11, at: T0 + 2 * DAY });
  await upsert(s, body(), T0 + 3 * DAY); assert.equal((await u()).n, 8, "a sync keeps it");
  assert.equal((await noteShown(s, ENDPOINT, "B".repeat(24), 1)).error, "bad token"); assert.equal((await noteShown(s, "https://fcm.googleapis.com/x", TOKEN, 1)).error, "not subscribed");
  for (const n of [0, -1, 1.5, "3", null]) assert.equal((await noteShown(s, ENDPOINT, TOKEN, n)).error, "bad count"); assert.equal((await u()).n, 8);
});
test("every plane alert is counted as sent, also the later stages from the queue; summaries and tests are not", () => quiet(async () => {
  const s = mem(), N = Date.UTC(2026, 11, 24, 12), hexes = []; await upsert(s, body({ digest: true, lead: 3 }), N - DAY);
  const at = t => [{ ...plane[0], gs: 240, lat: 32.08 - (165 - (t - N) / 1000) * 240 * 1.852 / 3600 / 111.13 }], send = async (_, p) => { hexes.push(p.hex); return 201; };
  for (let t = N; t <= N + 300000; t += 10000) { if ((t - N) % 60000 === 0) await run(s, async () => at(t), send, t); await flushTests(s, send, t); }
  await queueTest(s, ENDPOINT, N + 400000, 1000, TOKEN); await flushTests(s, send, N + 500000);
  const planes = hexes.filter(Boolean).length; assert.ok(planes >= 2, "more than one stage: " + planes); assert.equal(subOf(s).planeCount, planes); assert.ok(hexes.length > planes, "the test push went out too"); assert.ok(subOf(s).pushCount >= planes);
}));
test("the phone counts alerts it showed, sends once a day, and keeps the count when sending fails", async () => {
  const store = new Map(), on = {}, posts = []; let now = T0, ok = true, show = async () => {};
  const self = { addEventListener: (k, f) => { on[k] = f; }, registration: { getNotifications: async () => [], showNotification: () => show(), pushManager: { getSubscription: async () => ({ endpoint: ENDPOINT }) } } };
  const sb = { self, URL, Response, JSON, Math, Object, String, RegExp, Promise, AbortSignal, Date: class extends Date { static now() { return now; } }, fetch: async (u, o) => { posts.push([u, JSON.parse(o.body)]); return { ok }; },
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
  const kept = new Map(); sb.store = { get: (k, d) => kept.get(k) ?? d, set: (k, v) => kept.set(k, v) };
  sb.window = sb; sb.gpsNote = () => asked++; vm.createContext(sb); vm.runInContext(seg(app, "const gpsFake", "function restartWatch") + "\nstartWatch();", sb);
  const at = (la, lo, acc = 12) => ({ coords: { latitude: la, longitude: lo, accuracy: acc } });
  return { S, sync, store: sb.store, asked: () => asked, held: () => sb.gpsHeld, move: (...a) => watch(at(...a)), locate: (...a) => { let r; sb.locate(true, ok => { r = ok; }); get(at(...a)); return r; } };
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
  const r = phone("Asia/Jerusalem"); r.store.set("sky-gps", Date.now() + 1000); r.move(30.1219, 31.4056); assert.deepEqual([...r.S.me], [30.1219, 31.4056]);
});
test("the privacy page names only outside servers that the app may reach", () => {
  const csp = read("_headers"), text = read("privacy.js"); assert.doesNotMatch(csp, /unpkg/); assert.doesNotMatch(text, /unpkg|Leaflet/);
});
test("a sync that arrives while the reminder is being sent is not marked as warned; a held send marks nothing; five at most in a minute", async () => {
  const s = mem(), at = T0 + 38 * DAY; await upsert(s, body(), T0); const subs = () => [...s.map].filter(([k]) => k.startsWith("sub:"));
  await expiryNotice(s, subs(), async () => -1, {}, at); assert.equal(subOf(s).expAt, undefined);
  await expiryNotice(s, subs(), async () => { await upsert(s, body(), at); return 201; }, {}, at); assert.equal(subOf(s).updated, at); assert.equal(subOf(s).expN, undefined);
  const m = mem(), row = { ...subOf(s), updated: T0 }; for (let i = 0; i < 12; i++) m.map.set("sub:" + i, row); let n = 0;
  await expiryNotice(m, [...m.map], async () => { n++; return 201; }, {}, at); assert.equal(n, 5); await expiryNotice(m, [...m.map], async () => { n++; return 201; }, {}, at, () => false); assert.equal(n, 5, "no budget, no send");
});
// הקוד האמיתי של ui8: הסבר, אישור, ניסיון חוזר וחידוש המנוי
function ui({ me = [32.08, 34.78], welcome = false } = {}) {
  const kept = new Map(), notes = [], on = {}, every = [], S = { me, meManual: false, lang: "en" }, note = { kids: [], append(...x) { this.kids.push(...x); } }; let located = 0, synced = 0;
  const sb = { S, DEMO: false, store: { get: (k, d) => kept.get(k) ?? d, set: (k, v) => kept.set(k, v) }, safe: f => f, zoneName: () => "Asia/Jerusalem", $: id => id === "note" ? note : { hidden: !welcome },
    document: { hidden: false, createElement: () => ({ addEventListener(k, f) { this.click = f; } }), addEventListener: (k, f) => { on[k] = f; } }, setInterval: (f, ms) => every.push([f, ms]), note: t => { notes.push(t); note.kids = []; }, hideNote() {}, pushSync: () => synced++,
    tx: (k, v) => k + ":" + (v?.p ?? ""), L8: () => ({ gpsAt: ["Beirut", "Cairo", "Amman"] }), locate: () => { located++; } };
  sb.window = sb; vm.createContext(sb); vm.runInContext(app.match(/const gpsFake = .*/)[0].replace("const", "var") + "\n" + seg(read("ui8.js"), "  let gpsTold = false;", "  // ---------- הפעלה"), sb);
  return { sb, S, kept, notes, on, every, note, fix: (a, o) => sb.gpsFake({ latitude: a, longitude: o }), located: () => located, synced: () => synced };
}
test("the GPS message: once, again after a tap on the location button, honest about a bad saved location, and approval lasts a day", () => {
  const u = ui(); assert.equal(u.fix(33.82, 35.49), true); u.fix(33.82, 35.49); assert.deepEqual(u.notes, ["gpsHeld:Beirut"]);
  u.sb.locate(true); assert.equal(u.located(), 1); u.fix(30.1, 31.4); assert.equal(u.notes[1], "gpsHeld:Cairo");
  u.note.kids.at(-1).click(); assert.equal(u.synced(), 1, "settings changed while the location was held go out"); assert.equal(u.located(), 2); assert.ok(u.kept.get("sky-gps") > Date.now() + 23 * 3600000 && u.kept.get("sky-gps") <= Date.now() + DAY); assert.equal(u.fix(30.1, 31.4), false);
  const bad = ui({ me: [33.82, 35.49] }); bad.fix(33.82, 35.49); assert.deepEqual(bad.notes, ["gpsSaved:Beirut"]);
  const w = ui({ me: null, welcome: true }); w.fix(33.82, 35.49); assert.equal(w.notes.length, 0, "the welcome screen explains by itself"); assert.equal(w.sb.gpsHeld, 1);
});
test("an app that stays open renews the subscription on return and every hour, but not in the background or in the demo", () => {
  const u = ui(); u.on.visibilitychange(); const [f, ms] = u.every.at(-1); assert.equal(ms, 3600000); f(); assert.equal(u.synced(), 2);
  u.sb.document.hidden = true; f(); u.sb.document.hidden = false; u.sb.DEMO = true; f(); assert.equal(u.synced(), 2);
});
test("welcome screen: the button turns into a confirmation, and an approval that brought no location is taken back", () => {
  const more = read("more.js"), kept = new Map(), S = { me: null }; let done, click; const go = { disabled: false, focus() {} };
  const sb = { S, moreOnce: true, welcomeDone: false, welcomeStep: 1, welcomeGoAt: 0, gpsAsked: false, welcomeMsg: "", Date, recordPerm() {}, welcomeLocApplies: () => true, drawWelcome() {}, setWelcomeStep: s => { sb.welcomeStep = s; }, welcomeNext: () => 2, closeWelcome() {},
    store: { set: (k, v) => kept.set(k, v), get: (k, d) => kept.get(k) ?? d }, t: k => k, $: () => ({ ...go, addEventListener: (k, f) => { click = f; } }), locate: (f, d) => { done = d; } };
  sb.window = sb; vm.createContext(sb); vm.runInContext(seg(more, 'if (moreOnce) $("welcome-go").addEventListener("click"', "  // צעד 3: ההסבר") + "});", sb);
  const tap = (held, ok, code) => { sb.welcomeGoAt = 0; click(); if (held) sb.gpsHeld = held; done(ok, code); };
  tap(1, false); assert.equal(sb.welcomeMsg, "gpsAbroad"); assert.equal(sb.gpsAsked, true); assert.equal(kept.get("sky-gps"), undefined);
  tap(0, false, 1); assert.equal(sb.welcomeMsg, "gpsFail"); assert.equal(kept.get("sky-gps"), 0, "denied: not approved"); assert.equal(sb.gpsAsked, false);
  tap(1, false); tap(0, true); assert.ok(kept.get("sky-gps") > Date.now()); assert.equal(sb.welcomeStep, 2);
});
test("on the night the clock moves forward, somebody with one free morning hour is not taken for a night worker", () => quiet(async () => {
  for (const [quietFrom, quietTo] of [[8, 23], [8, 0]]) for (let back = 38; back <= 45; back++) {
    const end = Date.UTC(2027, 2, 25, 22), t0 = end - back * 86400000, s = mem(), log = []; await upsert(s, body({ quiet: true, quietFrom, quietTo }), t0);
    const [k, rec] = [...s.map].find(([k]) => k.startsWith("sub:")); s.map.set(k, { ...rec, expN: 0 });
    for (let h = -2; h <= 5; h++) await run(s, async () => [], async (_, p) => { if (p.tag === "expiry") log.push(h); return 201; }, end + h * 3600000);
    if (45 - back > 0.3) assert.deepEqual(log.filter(h => h >= 0), [], `${quietFrom}-${quietTo}, ${back} days`);
  }
}));
