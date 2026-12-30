// MKT-02: מטוס שנוחת לפני שהוא מגיע לא "יעבור מעליך". אותם קלטים לשרת (lib/alerts.mjs) ולאפליקציה (app.js).
import test from "node:test";
import assert from "node:assert/strict";
import { pick, plane } from "../lib/alerts.mjs";
import { makeClient } from "./client-harness.mjs";
import { setup } from "./alert-live.mjs";
import { run } from "../lib/pushhub.mjs";
import { cleanRecord } from "../lib/flights.mjs";

const NOW = Date.now(), APT = [32.0114, 34.8867];
// נקודה במרחק km מהשדה, בכיוון deg ממנו
const from = (km, deg, o = APT) => [o[0] + km * Math.cos(deg * Math.PI / 180) / 111, o[1] + km * Math.sin(deg * Math.PI / 180) / 94.4];
const rec = (ll, o) => ({ hex: "738abc", flight: "ELY001", t: "B738", lat: ll[0], lon: ll[1], gs: 145, seen_pos: 0, dbFlags: 0, ...o });
function both(a, home, lead = 3) {
  const sub = { lat: home[0], lon: home[1], alerts: ["narrow", "over"], flights: [], hexes: [], lead, near: 3, lang: "he", acc: 10, locAt: NOW };
  const s = pick(sub, [a], () => 0, NOW), sp = plane(a, home, NOW);
  const c = makeClient({ S: { alerts: sub.alerts, lead, near: 3, me: home } });
  c.ingest([a]); const p = c.planes.get(a.hex); c.enrich(p); c.checkAlerts();
  assert.ok(Math.abs(p.cpaT - sp.cpaT) < 2 && Math.abs(p.cpaKm - sp.cpaKm) < .1, `client ${p.cpaT}/${p.cpaKm} and server ${sp.cpaT}/${sp.cpaKm} agree`);
  assert.equal(s.length, c.fired.length, "client and server decide the same");
  return { alerted: s.length > 0, p, c, stage: s[0]?.stage };
}
const M = 1 / .3048;

test("landing from the east: no alert for a home behind the airport", () => {
  // 4 ק"מ לפני השדה, 191 מ', הבית 12 ק"מ מערבית לשדה: 16 ק"מ מהמטוס
  const a = rec(from(4, 78), { track: 258, alt_baro: 191 * M, baro_rate: -700 });
  const r = both(a, from(12, 258), 4);
  assert.equal(r.alerted, false);
  assert.equal(r.p.cats.includes("over"), false, "not 'right over me'");
  assert.ok(r.p.cpaKm > 10, "the closest point is where it lands, so \"next plane\" and \"good time to go out\" skip it");
});
test("landing from the north: no alert for a home south of the airport", () => {
  assert.equal(both(rec(from(8, 26), { track: 206, alt_baro: 460 * M, baro_rate: -720 }), from(4, 206)).alerted, false);
});
test("a landing that is not at Ben Gurion: height over descent rate", () => {
  const o = [31.2, 34.9];
  assert.equal(both(rec(from(9, 90, o), { track: 270, alt_baro: 200 * M, baro_rate: -800 }), o).alerted, false, "on the ground in 49 s, here in 120 s");
});
test("under the landing path: still alerted, from the east and from the north", () => {
  for (const [away, brg, homeKm] of [[14, 78, 6], [12, 26, 4], [10, 78, 2]])
    assert.equal(both(rec(from(away, brg), { track: (brg + 180) % 360, alt_baro: (away * 52 + 40) * M, baro_rate: -750 }), from(homeKm, brg)).alerted, true, `${away} km out, home ${homeKm} km out`);
  // קצב ירידה רגעי חד לא מעלים את ההתראה למי שגר בנתיב
  assert.equal(both(rec(from(12, 78), { track: 258, alt_baro: 664 * M, baro_rate: -1500 }), from(1.8, 78)).alerted, true, "steep for a moment");
});
test("takeoff and go-around: alerted", () => {
  const home = from(12, 258);
  assert.equal(both(rec(from(3, 258), { track: 258, alt_baro: 500 * M, baro_rate: 2000 }), home).alerted, true, "takeoff");
  assert.equal(both(rec(from(1, 78), { track: 258, alt_baro: 250 * M, baro_rate: 1800, gs: 160 }), home).alerted, true, "go-around");
  assert.equal(both(rec(from(3, 258), { track: 258, alt_baro: 500 * M }), home).alerted, true, "takeoff without a rate");
});
test("a high plane that starts to descend: alerted", () => {
  const o = [31.2, 34.9];
  assert.equal(both(rec(from(30, 90, o), { track: 270, alt_baro: 11000 * M, baro_rate: -1800, gs: 440 }), o).alerted, true);
});
test("descent rate missing: low and lined up with a runway is landing, anything else is not", () => {
  const home = from(12, 258);
  assert.equal(both(rec(from(4, 78), { track: 258, alt_baro: 250 * M }), home, 4).alerted, false, "on final");
  assert.equal(both(rec(from(4, 78), { track: 258, alt_baro: 3000 * M }), home, 4).alerted, true, "too high to land");
  assert.equal(both(rec(from(4, 78), { track: 240, alt_baro: 250 * M }), from(12, 236), 4).alerted, true, "not a runway heading");
  assert.equal(both(rec(from(11, 78), { track: 258, alt_baro: 610 * M }), from(5, 78)).alerted, true, "lives under the path");
});
test("a rate that flickers does not alert twice; a real go-around keeps the alert", () => {
  const home = from(14, 258), a = rec(from(4, 78), { track: 258, alt_baro: 191 * M, gs: 200 });
  const c = makeClient({ S: { alerts: ["narrow", "over"], lead: 3, near: 3, me: home } });
  for (const baro_rate of [0, -700, 0, -700, 0]) { c.ingest([{ ...a, baro_rate }]); c.enrich(c.planes.get(a.hex)); c.checkAlerts(); }
  assert.equal(c.fired.length, 1);
});

// נחיתה לנתב"ג ממזרח, דקה אחרי דקה, עד הנגיעה במסלול (1.5 ק"מ לפני מרכז השדה)
const final = (start, thr = 1.5) => { const v = 145 * 1.852 / 60, out = [];
  for (let d = start; d > -3; d -= v) out.push(d > thr ? rec(from(d, 78), { track: 258, alt_baro: ((d - thr) * 52 + 40) * M, baro_rate: -750 }) : rec(from(Math.max(d, 0), 78), { track: 258, gs: 30, alt_baro: "ground" }));
  return out; };
function mem(seed) { const m = new Map(Object.entries(seed)), c = v => v === undefined ? v : structuredClone(v);
  return { map: m, get: async k => c(m.get(k)), put: async (k, v) => { m.set(k, c(v)); }, delete: async k => m.delete(k), getAlarm: async () => null, setAlarm: async () => {}, list: async ({ prefix = "" } = {}) => new Map([...m].filter(([k]) => k.startsWith(prefix)).map(([k, v]) => [k, c(v)])) }; }
async function pushes(home, o, recs, each) {
  const s = mem({ "sub:aaaaaaaaaaaa": { endpoint: "https://fcm.googleapis.com/x", keys: { p256dh: "k", auth: "a" }, lat: home[0], lon: home[1], alerts: ["narrow", "over"], flights: [], lead: 3, near: 5, lang: "en", quiet: false, updated: NOW, locAt: NOW, created: NOW, ...o } }), sent = [], log = console.log; console.log = () => {};
  try { for (const [i, a] of recs.entries()) { await run(s, async () => [cleanRecord(a)].filter(Boolean), async (_, p) => { sent.push(p.title); return 201; }, NOW + i * 60000); each?.(s, i); } } finally { console.log = log; }
  return sent;
}
const clientHears = (home, S, recs) => recs.filter(a => a.alt_baro !== "ground").some(a => { const c = makeClient({ S: { lead: 3, near: 5, me: home, ...S } }); c.sosFirst.set(a.hex, Date.now() - 60000); /* קוד החירום כבר אושר */ c.ingest([a]); c.enrich(c.planes.get(a.hex)); c.checkAlerts(); return c.fired.length; });
test("a flight you follow, or an emergency, that lands before you: one alert, without 'over you'", async () => {
  for (const [name, home, o, recs] of [["followed", from(10, 258), { alerts: ["over"], flights: ["ELY001"] }, final(30)], ["followed, lead 5", from(14, 258), { alerts: ["over"], flights: ["ELY001"], lead: 5 }, final(30)],
    ["emergency", from(10, 258), { alerts: ["sos", "over"] }, final(30).map(a => ({ ...a, squawk: "7700" }))]]) {
    const sent = await pushes(home, o, recs); assert.equal(sent.length, 1, name); assert.doesNotMatch(sent[0], /over you|above you/i, name);
    assert.equal(clientHears(home, o, recs), true, name + " in the app");
  }
});
test("touching down inside the user's radius still alerts ahead of time", async () => {
  for (let s = 18; s < 22.5; s += .75) {
    const sent = await pushes(from(2, 258), {}, final(s)); assert.ok(sent.length > 0 && / in /.test(sent[0]), `start ${s}: ${sent}`);
  }
});
test("no 'over you' when it touches down 3.5 km or more away", async () => {
  for (let s = 18; s < 22.5; s += .75) for (const t of await pushes(from(3, 258), {}, final(s))) assert.doesNotMatch(t, /over you|above you/i);
});
test("one steep reading keeps the queued stages; two in a row cancel them", async () => {
  const o = [31.2, 34.9], v = 200 * 1.852 / 60, at = (i, rate) => rec([o[0] + (4.6 * v - i * v) / 111.13, o[1]], { track: 180, gs: 200, alt_baro: 4500 - i * 780, baro_rate: rate });
  const queued = async rates => { const n = []; await pushes(o, { lead: 5 }, rates.map((r, i) => at(i, r)), s => n.push([...s.map.keys()].filter(k => k.startsWith("q:")).length)); return n; };
  const steady = await queued([-780, -780, -780]); assert.ok(steady[0] > 0);
  assert.deepEqual(await queued([-780, -1900, -780]), steady); assert.equal((await queued([-780, -1900, -2600]))[2], 0);
});
test("below sea level, away from an airport, is not 'on the ground'", () => {
  const o = [31.3, 35.45]; assert.equal(both(rec(from(9, 90, o), { track: 270, alt_baro: -600, baro_rate: -250 }), o).alerted, true);
});
test("the open app does not say 'over you' about a plane that already landed", () => {
  // הדיווח האחרון 0.4 ק"מ לפני הנגיעה, והאפליקציה ממשיכה את המטוס קדימה בין הדיווחים
  let now = NOW; class D extends Date { static now() { return now; } }
  const home = from(2, 258), a = rec(from(1.9, 78), { track: 258, alt_baro: 61 * M, baro_rate: -750 });
  const c = makeClient({ Date: D, S: { alerts: ["over"], lead: 3, near: 3, me: home } });
  c.sb.REDUCED = false; c.ingest([a]); now += 20000; const p = c.planes.get(a.hex); c.enrich(p); c.checkAlerts();
  assert.ok(p.km < 3.5, "drawn past the touchdown point"); assert.equal(c.fired.length, 0);
});
test("reduced motion: the plane is not moved, so its path does not end early", () => {
  let now = NOW; class D extends Date { static now() { return now; } }
  const home = from(2, 78), a = rec(from(7, 78), { track: 258, alt_baro: 330 * M, baro_rate: -750 });
  const c = makeClient({ Date: D, S: { alerts: ["over"], lead: 3, near: 2, me: home } });
  c.ingest([a]); now += 45000; c.enrich(c.planes.get(a.hex)); assert.ok(c.planes.get(a.hex).cpaKm < .5); c.checkAlerts(); assert.equal(c.fired.length, 1);
});
test("landing 3.4 km away is not titled 'over you'", () => {
  const home = from(1.9, 258), a = rec(from(6, 78), { track: 258, alt_baro: 275 * M, baro_rate: -750 }), sub = { lat: home[0], lon: home[1], alerts: ["narrow"], flights: [], hexes: [], lead: 3, near: 5, lang: "en", acc: 10, locAt: NOW };
  const [x] = pick(sub, [a], () => 0, NOW); assert.ok(x.cpaKm > 3 && x.cpaKm < 3.5, String(x.cpaKm)); assert.doesNotMatch(x.payload.title, /over you/);
});
test("a report older than the time to touchdown: the push server is silent too", () => {
  const home = from(1.9, 78), sub = { lat: home[0], lon: home[1], alerts: ["over"], flights: [], hexes: [], lead: 3, near: 3, lang: "en", acc: 10, locAt: NOW };
  const sent = age => pick(sub, [rec(from(1.9, 78), { track: 258, alt_baro: 61 * M, baro_rate: -750, seen_pos: age })], () => 0, NOW).length;
  assert.equal(sent(0), 1); assert.equal(sent(20), 0);
});
test("a steep reading from an earlier flight does not cancel the next flight's stages", async () => {
  const o = [31.2, 34.9], v = 200 * 1.852 / 60, at = (i, rate) => cleanRecord(rec([o[0] + (4.6 * v - i * v) / 111.13, o[1]], { track: 180, gs: 200, alt_baro: 4500 - i * 780, baro_rate: rate }));
  const m = new Map([["sub:aaaaaaaaaaaa", { endpoint: "https://fcm.googleapis.com/x", keys: { p256dh: "k", auth: "a" }, lat: o[0], lon: o[1], alerts: ["over", "narrow"], flights: [], lead: 5, near: 5, lang: "en", quiet: false, updated: NOW, locAt: NOW, created: NOW }]]), c = x => x === undefined ? x : structuredClone(x);
  const st = { get: async k => c(m.get(k)), put: async (k, x) => { m.set(k, c(x)); }, delete: async k => m.delete(k), getAlarm: async () => null, setAlarm: async () => {}, list: async ({ prefix = "" } = {}) => new Map([...m].filter(([k]) => k.startsWith(prefix)).map(([k, x]) => [k, c(x)])) };
  const qs = () => [...m.keys()].filter(k => k.startsWith("q:")), step = (min, a) => run(st, async () => a ? [a] : [], async () => 201, NOW + min * 60000);
  await step(0, at(0, -780)); await step(1, at(1, -1900)); for (let i = 2; i < 9; i++) await step(i, null);
  qs().forEach(k => m.delete(k));
  await step(60, at(0, -780)); const n = qs().length; assert.ok(n > 0);
  await step(61, at(1, -1900)); assert.equal(qs().length, n);
});
test("an emergency is never silenced as 'already landed', nor is a low flight with a fresh report", () => {
  const o = [31.2, 34.9], S = { alerts: ["sos", "over"], lead: 3, near: 5, me: o }, sub = { ...S, lat: o[0], lon: o[1], flights: [], hexes: [], lang: "en", acc: 10, locAt: NOW };
  const heard = a => { const c = makeClient({ S }); c.sosFirst.set(a.hex, Date.now() - 60000); c.ingest([a]); c.enrich(c.planes.get(a.hex)); c.checkAlerts(); return [c.fired.length, pick(sub, [a], () => 0, NOW).length]; };
  for (const seen_pos of [0, 45, 59]) assert.deepEqual(heard(rec(from(2, 0, o), { track: 180, alt_baro: 1500, baro_rate: -2500, squawk: "7700", seen_pos })), [1, 1], `age ${seen_pos}`);
  const city = from(12, 300); S.me = city; [sub.lat, sub.lon] = city;
  assert.deepEqual(heard(rec(from(1, 0, city), { track: 180, gs: 90, alt_baro: 120, baro_rate: -300, seen_pos: 5 })), [1, 1]);
});
test("spoken: landing 3.4 km away is 'near you', not 'over you'", () => {
  const { c } = setup({ voice: true }), p = c.planes.get("738abc") || (c.ingest([rec([32, 34.8], { track: 0, alt_baro: 900 })]), c.planes.get("738abc"));
  const say = g => c.sb.spokenAlert(p, "in 3m", true, { km: 9, bearing: 0, cpaT: 180, ...g }, null, "en");
  assert.match(say({ cpaKm: 3.4, lands: 1 }), /pnNearIn/); assert.match(say({ cpaKm: 3.4 }), /pnOverIn/); assert.match(say({ cpaKm: 2.6, lands: 1 }), /pnOverIn/);
});
