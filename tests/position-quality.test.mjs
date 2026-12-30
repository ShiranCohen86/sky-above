// DATA-position-quality: כמה דיווחי מיקום הגיעו בדיוק נמוך וכמה נפסלו כקפיצה. מדידה בלבד.
import test from "node:test";
import assert from "node:assert/strict";
import { cleanRecord } from "../lib/flights.mjs";
import { run } from "../lib/pushhub.mjs";
import { overview } from "../lib/adminops.mjs";
const N = Date.UTC(2026, 11, 24, 12), DAY = 864e5, ME = [32.08, 34.78];
const raw = (hex, o = {}) => ({ hex, flight: "ELY1", t: "B738", lat: 32.3, lon: 34.78, track: 180, gs: 300, alt_baro: 9000, seen_pos: 0, type: "adsb_icao", nic: 8, nac_p: 10, ...o });
function mem(seed = {}) {
  const m = new Map(Object.entries(seed)), c = v => v === undefined ? v : structuredClone(v); let puts = 0;
  return { map: m, get puts() { return puts; }, get: async k => c(m.get(k)), put: async (k, v) => { puts++; m.set(k, c(v)); }, delete: async k => m.delete(k), getAlarm: async () => null, setAlarm: async () => {}, list: async ({ prefix = "" } = {}) => new Map([...m].filter(([k]) => k.startsWith(prefix)).map(([k, v]) => [k, c(v)])) };
}
const sub = { endpoint: "https://fcm.googleapis.com/x", keys: { p256dh: "k", auth: "a" }, lat: ME[0], lon: ME[1], alerts: ["over"], flights: [], lead: 3, near: 5, lang: "en", quiet: false, updated: N, locAt: N, created: N };
const go = async (planesAt, times) => { const s = mem({ "sub:aaaaaaaaaaaa": sub }), sent = [], l = console.log; console.log = () => {}; try { for (const [i, t] of times.entries()) await run(s, async () => planesAt(i).map(cleanRecord).filter(Boolean), async (_, p) => { sent.push(p.title); return 201; }, t); } finally { console.log = l; } return { s, sent }; };

test("only a plane that reports a poor position is marked, and the mark survives a second cleaning", () => {
  const q = o => cleanRecord(raw("abc123", o)).lq;
  assert.equal(q({}), undefined); for (const o of [{ nic: 0 }, { nac_p: 4 }, { nic: 4, nac_p: 9 }]) assert.equal(q(o), 1, JSON.stringify(o));
  assert.equal(q({ nic: 5, nac_p: 5 }), undefined, "5 is still fine"); assert.equal(q({ type: "adsr_icao", nic: 0 }), 1);
  for (const type of ["mlat", "tisb_icao", "mode_s", undefined]) assert.equal(q({ type, nic: 0, nac_p: 0 }), undefined, type + ": worked out on the ground, 0 means unknown");
  assert.equal(q({ nic: undefined, nac_p: undefined }), undefined, "not reported is not poor"); assert.equal(q({ nic: "0", nac_p: -1 }), undefined);
  assert.equal(cleanRecord(cleanRecord(raw("abc123", { nic: 0 }))).lq, 1, "through the fallback"); assert.equal(q({ lq: 5 }), undefined); assert.equal("nic" in cleanRecord(raw("abc123")), false);
});
test("reports are counted for each day and shown to the admin for a week; the alerts and the number of writes do not change", async () => {
  const fleet = bad => i => [raw("abc123", { lat: 32.3 - i * 0.08, ...(bad ? { nic: 0 } : {}) }), raw("abc124", { lat: 33, track: 0 }), raw("abc125", { lat: i === 1 ? 34 : 32.9, track: 0, gs: 0 })];
  const t = [N, N + 60000, N + 120000], good = await go(fleet(false), t), bad = await go(fleet(true), t);
  assert.ok(good.sent.length > 0); assert.deepEqual(bad.sent, good.sent, "the same alerts"); assert.equal(bad.s.puts, good.s.puts, "no extra writes");
  assert.deepEqual((await bad.s.get("metrics")).posq, { n: 9, est: 0, low: 3, jump: 1, air: 9, still: 0 }); assert.deepEqual((await good.s.get("metrics")).posq, { n: 9, est: 0, low: 0, jump: 1, air: 9, still: 0 });
  await (async () => { const l = console.log; console.log = () => {}; try { await run(bad.s, async () => [cleanRecord(raw("abc126", { nac_p: 0 })), cleanRecord(raw("abc127", { type: "mlat", nic: 0 }))], async () => 201, N + DAY); } finally { console.log = l; } })();
  const o = await overview(bad.s, { daily: 900, now: N + DAY }); assert.deepEqual(o.posq, { days: 2, n: 11, est: 1, low: 4, jump: 1, air: 11, still: 0 });
  assert.deepEqual((await overview(mem(), { daily: 900, now: N })).posq, { days: 0, n: 0, est: 0, low: 0, jump: 0, air: 0, still: 0 });
  const q = { n: 10, est: 0, low: 1, jump: 0 }, s = mem(Object.fromEntries(Array.from({ length: 9 }, (_, i) => ["md:" + new Date(N - i * DAY).toISOString().slice(0, 10), { posq: q }])));
  assert.deepEqual((await overview(s, { daily: 900, now: N })).posq, { days: 7, n: 70, est: 0, low: 7, jump: 0, air: 0, still: 0 }, "a week, not more");
});
