// MKT-02: מטוס שנוחת לפני שהוא מגיע לא "יעבור מעליך". אותם קלטים לשרת (lib/alerts.mjs) ולאפליקציה (app.js).
import test from "node:test";
import assert from "node:assert/strict";
import { pick, plane } from "../lib/alerts.mjs";
import { makeClient } from "./client-harness.mjs";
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
