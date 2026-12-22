// 2.43.0: תיקוני הסריקה המלאה של 2026-12-22 (ממצאים 1-37).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { run, jumpGuard } from "../lib/pushhub.mjs";
import { b64u } from "../lib/webpush.mjs";
// מפתחות בדיקה מלאכותיים (נקודה בצורה תקינה, לא מפתח אמיתי), במקום וקטור הבדיקה של RFC 8291 שסורק הסודות מסמן
const TEST_P256 = b64u(Uint8Array.from({ length: 65 }, (_, i) => (i === 0 ? 4 : i))), TEST_AUTH = b64u(new Uint8Array(16).fill(7));

const read = f => readFile(new URL("../" + f, import.meta.url), "utf8");
const quiet = async fn => { const l = console.log; console.log = () => {}; try { return await fn(); } finally { console.log = l; } };
function memStorage(seed = {}) {
  const m = new Map(Object.entries(seed));
  return { map: m, get: async k => m.get(k), put: async (k, v) => { m.set(k, v); },
    delete: async k => m.delete(k), list: async ({ prefix }) => new Map([...m].filter(([k]) => k.startsWith(prefix))) };
}
const N = Date.UTC(2026, 11, 20, 10, 0);
const HOME = [32.0853, 34.7818], GRANDMA = [31.7683, 35.2137], KY = 111.13, KX = 111.32 * Math.cos(32 * Math.PI / 180);
const sub = over => ({ endpoint: "https://fcm.googleapis.com/x", keys: { p256dh: "k", auth: "a" }, lat: HOME[0], lon: HOME[1],
  alerts: ["over"], flights: [], lead: 3, near: 5, lang: "en", quiet: false, updated: N, ...over });

test("1: one bad position fix is not confirmed by the second location group in the same run", async () => {
  const good = { hex: "4b1805", flight: "XXX123", t: "A320", lat: HOME[0], lon: HOME[1] + 40 / KX, track: 180, gs: 300, alt_baro: 9000, seen_pos: 0 };
  const bad = { ...good, lat: HOME[0] + 0.5 / KY, lon: HOME[1] + 0.3 / KX, type: "mlat" };
  const st = memStorage({ "sub:a": sub({ places: [{ id: "p1", name: "Grandma", lat: GRANDMA[0], lon: GRANDMA[1] }] }) }), sent = [];
  const send = async (s, p) => { sent.push(p.title); return 201; };
  await quiet(() => run(st, async () => [good], send, N, null, null, undefined, { groupCap: 99 }));
  await quiet(() => run(st, async () => [bad], send, N + 60000, null, null, undefined, { groupCap: 99 }));
  assert.deepEqual(sent, []);
});

test("1/round2 #2: the same plane seen by two groups in one run is kept in both, a real jump is still dropped", async () => {
  const st = memStorage(), at = (lat, lon = 34.8) => [{ hex: "abc123", lat, lon, gs: 400, track: 0, seen_pos: 0 }];
  assert.equal((await jumpGuard(st, at(32.0), N)).length, 1);
  assert.equal((await jumpGuard(st, at(32.05), N)).length, 1); // 5.5 ק"מ: גיל נתונים שונה בין התאים
  assert.equal((await jumpGuard(st, at(32.5), N)).length, 0); // קפיצה באותה ריצה
  assert.equal((await jumpGuard(st, at(32.5), N + 1000)).length, 0); // pend מאותה ריצה לא מאשר
  assert.equal((await jumpGuard(st, at(32.12), N + 60000)).length, 1); // תנועה סבירה בדקה הבאה
});

import { makeClient } from "./client-harness.mjs";
test("2: in the app, the same cached bad fix does not confirm itself; a newer consistent report does", () => {
  let T = N;
  class FD extends Date { constructor(...a) { super(...(a.length ? a : [T])); } static now() { return T; } }
  const c = makeClient({ Date: FD, S: { alerts: ["sos", "fighter", "giant", "wide", "heli", "over"] } });
  const ME = c.S.me, ky = 111.13, kx = 111.32 * Math.cos(ME[0] * Math.PI / 180);
  const good = { hex: "4b1804", flight: "XXX123", t: "A320", lat: ME[0] + 10 / ky, lon: ME[1] + 30 / kx, track: 180, gs: 300, alt_baro: 9000, seen_pos: 0 };
  const bad = { ...good, lat: ME[0] + 0.5 / ky, lon: ME[1] + 0.5 / kx, type: "mlat" };
  const poll = (dt, rec, age) => { T = N + dt * 1000; c.ingest([rec], age, true); for (const q of c.planes.values()) c.enrich(q); c.checkAlerts(); return c.planes.get("4b1804"); };
  poll(0, good, 0);
  assert.equal(poll(8, bad, 0).suspect, true);
  assert.equal(poll(16, bad, 8).suspect, true); // אותה דגימה מהמטמון
  assert.deepEqual(c.fired, []);
  assert.equal(poll(24, bad, 0).suspect, false); // דיווח חדש ועקבי מאשר
});

import { upsert, setMaxSubs } from "../lib/pushhub.mjs";
test("5: at the subscriber cap, the same device re-registering with a new endpoint replaces its old record", async () => {
  const keys = { p256dh: TEST_P256, auth: TEST_AUTH };
  const tok = "a".repeat(32), other = "b".repeat(32);
  const st = memStorage();
  setMaxSubs(2);
  try {
    assert.equal((await upsert(st, { sub: { endpoint: "https://fcm.googleapis.com/one", keys }, lat: 32, lon: 34.8, token: tok }, N)).ok, true);
    assert.equal((await upsert(st, { sub: { endpoint: "https://fcm.googleapis.com/two", keys }, lat: 32, lon: 34.8, token: other }, N)).ok, true);
    const r = await upsert(st, { sub: { endpoint: "https://fcm.googleapis.com/one-new", keys }, lat: 32, lon: 34.8, token: tok }, N + 1000);
    assert.equal(r.ok, true, JSON.stringify(r));
    assert.equal([...st.map.keys()].filter(k => k.startsWith("sub:")).length, 2);
    const stranger = await upsert(st, { sub: { endpoint: "https://fcm.googleapis.com/three", keys }, lat: 32, lon: 34.8, token: "c".repeat(32) }, N + 2000);
    assert.equal(stranger.error, "full");
  } finally { setMaxSubs(); }
});

test("6: welcome keeps the type/lead step when notifications are already allowed; the simulator closes overlays like a user", async () => {
  const more = await read("more.js"), sim = await read("scripts/user-sim.mjs");
  assert.match(more, /if \(step === 2 && a\.push && a\.push !== "granted"\) \{ closeWelcome\(\); return; \}/);
  assert.match(sim, /async function clearOverlays\(page\)/);
  assert.match(sim, /intercepts pointer events/);
});

test("4: fewer storage writes — busy accumulator every 60 samples, scan order every 5 minutes", async () => {
  const hub = await read("lib/pushhub.mjs");
  assert.match(hub, /const BUSY_SAVE_EVERY = 60;/);
  assert.match(hub, /SCANAT_WRITE_MS = 300000/);
});

import { queuedStillWanted, flushTests, muteHex } from "../lib/pushhub.mjs";
test("7: 'Don't alert this plane' also stops stages already queued for it; SOS stages still go", async () => {
  const sub0 = { endpoint: "https://fcm.googleapis.com/fcm/send/x", keys: { p256dh: TEST_P256, auth: TEST_AUTH },
    lat: 32.08, lon: 34.78, alerts: ["narrow", "sos"], lead: 3, near: 5, lang: "he", quiet: false, updated: N, mute: { abc123: N + 864e5 } };
  assert.equal(queuedStillWanted(sub0, { cat: "narrow", lat: 32.08, lon: 34.78 }, "abc123", N), false);
  assert.equal(queuedStillWanted(sub0, { cat: "sos", lat: 32.08, lon: 34.78 }, "abc123", N), true);
  const st = memStorage({ "sub:aa": sub0, "pos:abc123": { lat: 32.1, lon: 34.78, at: N - 10000 },
    "q:aa:abc123:over": { at: N - 1000, cat: "narrow", near: 5, call: "ELY1", lat: 32.08, lon: 34.78, locId: "me", p: { title: "ELY1 מעליך ממש עכשיו", body: "x", hex: "abc123" } } });
  const sent = [];
  await quiet(() => flushTests(st, async (s, p) => { sent.push(p.title); return 201; }, N));
  assert.deepEqual(sent, []);
});

test("8: watch mode keeps the emergency line and doesn't repeat the first stage's distance in the 'right above you' push", async () => {
  const st = memStorage({ "sub:a": sub({ watch: true, alerts: ["sos", "over", "wide"], lang: "en" }) });
  // מטוס במצוקה שעובר מעליך בעוד 2 דקות, וטיסה רגילה שתעבור מעל
  const sosP = { hex: "4b1802", flight: "THY1", t: "B77W", lat: HOME[0] + 16 / KY, lon: HOME[1], track: 180, gs: 300, alt_baro: 8000, seen_pos: 0, squawk: "7700", emergency: "general" };
  const sent = [];
  const send = async (s, p) => { sent.push(p); return 201; };
  const ely = { hex: "738077", flight: "ELY1", t: "B789", lat: HOME[0] + 28 / KY, lon: HOME[1], track: 180, gs: 450, alt_baro: 9000, seen_pos: 0 };
  await quiet(() => run(st, async () => [sosP, ely], send, N - 25000, null, null, undefined, { groupCap: 99 }));
  await quiet(() => run(st, async () => [{ ...sosP, lat: sosP.lat - 0.0012 }, { ...ely, lat: ely.lat - 0.06 }], send, N, null, null, undefined, { groupCap: 99 }));
  const sosPush = sent.find(p => /🆘/.test(p.body || ""));
  assert.ok(sosPush, "an SOS push is sent: " + JSON.stringify(sent.map(p => [p.title, p.body])));
  assert.match(sosPush.title, /^🆘 /);
  const overQ = [...st.map].filter(([k]) => k.startsWith("q:") && k.endsWith(":over"));
  assert.ok(overQ.length, "a 'right above you' stage is queued");
  for (const [, v] of overQ) assert.doesNotMatch(v.p.body, /km away/);
});

test("21-33: countdown closes with Back, takeoff promise only with live push, next hour is ahead, mute rule matches the server, settings search, version sort, last visit, buzz, CSV", async () => {
  let [ideas, i6, board, app, i5, ptr, i2, i3] = await Promise.all(["ideas.js", "ideas6.js", "board.js", "app.js", "ideas5.js", "pointer.js", "ideas2.js", "ideas3.js"].map(read));
  ideas += "\n" + await read("back.js"); // 2.47: "חזור" עבר ל-back.js
  assert.match(ideas, /BACK_OVERLAYS = "[^"]*\.i6-cd"/); // 21
  assert.match(i6, /document\.addEventListener\("keydown", onKey, true\)/);
  assert.match(i6, /aria-modal", "true"/);
  assert.match(board, /push = !!pOff && !pOff\.hidden/); // 22
  const keep = new Function("d", "return " + board.match(/\(d => d >= -5 && d <= 60\)/)[0] + "(d)"); // 23
  assert.deepEqual([-30, -5, 0, 45, 61].map(keep), [false, true, true, true, false]);
  assert.match(app, /skyMute\?\.\[p\.hex\] > now && !\(p\.sos && \(S\.alerts\.includes\("sos"\) \|\| p\.followed\)\)/); // 24
  assert.match(i5, /d\.open = true/); assert.match(i5, /id="set-none" role="status"/); assert.match(i5, /top:calc\(64px \+ var\(--st\)\)/); // 28
  assert.match(i5, /versionNewer\(String\(x\), String\(m\)\)/); // 30
  assert.match(i5, /visibilitychange", \(\) => \{ if \(document\.hidden\) store\.set\("sky-last-visit"/); // 31
  assert.match(ptr, /Math\.abs\(diff\) > 20\) onIt = false/); assert.match(i2, /W \* \.2/); // 32
  assert.match(i3, /tx\("csvH"\)\.split\(","\)/); // 33
});
