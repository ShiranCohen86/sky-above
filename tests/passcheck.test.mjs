// MKT-09: אחרי כל התראה השרת בודק לבד אם המטוס באמת עבר. מריצים את הסריקה האמיתית דקה אחרי דקה.
import test from "node:test";
import assert from "node:assert/strict";
import { cleanRecord } from "../lib/flights.mjs";
import { run } from "../lib/pushhub.mjs";
import { overview } from "../lib/adminops.mjs";
const N = Date.UTC(2026, 11, 24, 12), DAY = 864e5, MIN = 60000, ME = [31.25, 34.79]; // רחוק מנתב"ג
function mem(seed) {
  const m = new Map(Object.entries(seed)), c = v => v === undefined ? v : structuredClone(v); const log = [];
  return { map: m, log, get: async k => c(m.get(k)), put: async (k, v) => { log.push(k); m.set(k, c(v)); }, delete: async k => m.delete(k), getAlarm: async () => null, setAlarm: async () => {}, list: async ({ prefix = "" } = {}) => new Map([...m].filter(([k]) => k.startsWith(prefix)).map(([k, v]) => [k, c(v)])) };
}
const sub = o => ({ endpoint: "https://fcm.googleapis.com/x", keys: { p256dh: "k", auth: "a" }, lat: ME[0], lon: ME[1], alerts: ["over"], flights: [], lead: 3, near: 3, lang: "en", quiet: false, updated: N, locAt: N, created: N, ...o });
// km מצפון למשתמש, טס דרומה 8 ק"מ בדקה
const at = (km, o = {}) => ({ hex: "abc123", flight: "ELY1", t: "B738", lat: ME[0] + km / 111.13, lon: ME[1], track: 180, gs: 259, alt_baro: 9000, baro_rate: 0, seen_pos: 0, type: "adsb_icao", nic: 8, nac_p: 10, ...o });
async function fly(minutes, { o = {}, each = null } = {}) {
  const s = mem({ "sub:aaaaaaaaaaaa": sub(o) }), sent = [], log = console.log; console.log = () => {};
  try { for (const [i, recs] of minutes.entries()) { if (each) await each(s, i); await run(s, async () => { if (recs === "down") throw new Error("source"); return (Array.isArray(recs) ? recs : recs ? [recs] : []).map(cleanRecord).filter(Boolean); }, async (_, p) => { sent.push(p.title); return 201; }, N + i * MIN); } } finally { console.log = log; }
  return { s, sent, pass: (await s.get("metrics")).pass };
}
const P = o => ({ ok: 0, land: 0, far: 0, none: 0, ...o });

test("a plane that came when the alert said counts as right", async () => {
  const r = await fly([at(20), at(12), at(4), at(-4), at(-12), at(-20)]);
  assert.match(r.sent[0], /in 2 minutes/); assert.deepEqual(r.pass, P({ ok: 1 }), "once, not every minute");
});
test("a plane that landed first counts as wrong, also when it only disappears low and descending", async () => {
  const down = { alt_baro: 4000, baro_rate: -400 };
  assert.deepEqual((await fly([at(20), at(14, down), at(11, { alt_baro: "ground", gs: 60 }), null, null, null, null])).pass, P({ land: 1 }));
  assert.deepEqual((await fly([at(20), at(14, { alt_baro: 900, baro_rate: -900 }), null, null, null, null, null])).pass, P({ land: 1 }));
});
test("a plane that turned away, or came much later, counts as wrong", async () => {
  const away = km => at(km, { track: 0 });
  assert.deepEqual((await fly([at(20), at(13), away(18), away(26), away(34), away(42), away(50)])).pass, P({ far: 1 }));
  const wait = km => at(km, { track: 90, gs: 60 });
  assert.deepEqual((await fly([at(20), at(14), wait(14), wait(14), wait(14), wait(14), wait(14), at(8), at(0), at(-8)])).pass.far, 1);
});
test("missing data is not guessed: kept apart from the percentage", async () => {
  assert.deepEqual((await fly([at(20), at(12), null, null, null, null, null])).pass, P({ none: 1 }), "vanished high up");
  assert.deepEqual((await fly([at(20), "down", "down", "down", "down", "down", "down"])).pass, P({ none: 1 }), "the source is down");
  assert.deepEqual((await fly([at(20), at(12), null, at(-4), at(-12), at(-20)])).pass, P({ ok: 1 }), "one missing minute in the middle is bridged");
});
test("the distance in the alert counts, not the radius the user chose", async () => {
  const side = { lon: ME[1] + 5 / 94.4 }, away = km => at(km, { track: 0, ...side });
  for (const near of [6, 20]) assert.deepEqual((await fly([at(24, side), at(16, side), away(14), away(22), away(30), away(38), away(46)], { o: { near, alerts: ["narrow"] } })).pass, P({ far: 1 }), "near " + near);
});
test("the source goes down over a landing plane: unknown, not 'landed'", async () => {
  assert.deepEqual((await fly([at(12, { alt_baro: 2200, baro_rate: -700 }), "down", "down", "down", "down", "down", "down"])).pass, P({ none: 1 }));
});
test("the user moved sideways: also not counted", async () => {
  const move = async (s, i) => { if (i === 1) { const x = await s.get("sub:aaaaaaaaaaaa"); await s.put("sub:aaaaaaaaaaaa", { ...x, lon: x.lon + 6 / 94.4 }); } };
  assert.deepEqual((await fly([at(20), at(12), at(4), at(-4), at(-12), at(-20)], { each: move })).pass, P({ none: 1 }));
});
test("an alert about a plane already here is not counted, so the percentage is not inflated", async () => {
  const r = await fly([at(1), at(-7), at(-15), at(-23), at(-31)]); assert.equal(r.sent.length, 1); assert.deepEqual(r.pass, P({}));
});
test("the user moved: the promise was for another place, so it is not counted as wrong", async () => {
  const move = async (s, i) => { if (i === 2) await s.put("sub:aaaaaaaaaaaa", { ...(await s.get("sub:aaaaaaaaaaaa")), lat: ME[0], lon: ME[1] + 0.3 }); };
  assert.deepEqual((await fly([at(20), at(12), at(4), at(-4), at(-12), at(-20)], { each: move })).pass, P({ none: 1 }));
});
test("no extra writes, and nothing about the user or the plane is stored for the check", async () => {
  const mins = [at(20), at(12), at(4), at(-4), at(-12), at(-20)], r = await fly(mins);
  assert.deepEqual(Object.keys((await r.s.get("metrics")).pass), ["ok", "land", "far", "none"]);
  const quiet = await fly(mins, { o: { lead: 1 } }); // אותם מטוסים, התראה אחת מאוחרת: בלי מעקב נוסף
  assert.equal(r.s.log.filter(k => k === "metrics").length, mins.length, "one summary write a minute, as before");
  const kinds = x => [...new Set(x.s.log.map(k => k.split(":")[0]))].sort().filter(k => k !== "q");
  assert.deepEqual(kinds(r), kinds(quiet), "no new kind of record"); assert.ok(Object.values((await r.s.get("metrics")).pass).every(Number.isFinite));
});
test("the admin screen gets one figure for each day, and the day before stays after midnight", async () => {
  const r = await fly([at(20), at(12), at(4), at(-4), at(-12), at(-20)]), log = console.log; console.log = () => {};
  try { await run(r.s, async () => [], async () => 201, N + DAY); } finally { console.log = log; }
  const o = await overview(r.s, { daily: 900, now: N + DAY });
  assert.equal(o.pass.length, o.days.length); assert.deepEqual(o.pass.at(-2), P({ ok: 1 })); assert.deepEqual(o.pass.at(-1), P({}));
  assert.equal((await overview(mem({}), { daily: 900, now: N })).pass.every(x => x === null), true);
});
