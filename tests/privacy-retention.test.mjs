// דף הפרטיות מבטיח כמה זמן דברים נשמרים. כאן בודקים שהשרת מקיים את זה גם כשהטלפון לא מסתנכרן.
import test from "node:test";
import assert from "node:assert/strict";
import { trimSubs, noteBusy, flushBusy, run, mutate } from "../lib/pushhub.mjs";
const N = Date.UTC(2026, 11, 24, 12), H = 3600000;
function mem(seed = {}) {
  const m = new Map(Object.entries(seed)), c = v => v === undefined ? v : structuredClone(v); let puts = 0;
  return { map: m, get puts() { return puts; }, get: async k => c(m.get(k)), put: async (k, v) => { puts++; m.set(k, c(v)); }, delete: async k => m.delete(k), getAlarm: async () => null, setAlarm: async () => {}, list: async ({ prefix = "" } = {}) => new Map([...m].filter(([k]) => k.startsWith(prefix)).map(([k, v]) => [k, c(v)])) };
}
const sub = o => ({ endpoint: "https://fcm.googleapis.com/x", keys: { p256dh: "k", auth: "a" }, lat: 32.085312, lon: 34.781799, alerts: ["over"], flights: [], lead: 3, near: 5, lang: "en", quiet: false, updated: N, created: N, ...o });
test("a pickup or takeoff flight goes after 30 hours and a muted plane after a day; what is still valid stays", async () => {
  const s = mem({ "sub:old": sub({ pickup: { f: "LY1", at: N - 31 * H }, takeoff: { f: "LY2", at: N - 31 * H }, mute: { abc123: N - 1, abc124: N + H } }), "sub:new": sub({ pickup: { f: "LY1", at: N - 29 * H }, mute: { abc125: N + H } }), "sub:plain": sub() });
  await trimSubs(s, N); const o = s.map.get("sub:old"); assert.equal(o.pickup, undefined); assert.equal(o.takeoff, undefined); assert.deepEqual(o.mute, { abc124: N + H }); assert.equal(o.updated, N, "not extended");
  assert.deepEqual(s.map.get("sub:new").pickup, { f: "LY1", at: N - 29 * H }); assert.equal(s.puts, 1, "only what changed is written"); await trimSubs(s, N + 2 * H); assert.equal("mute" in s.map.get("sub:old"), false);
});
test("the hourly-average record keeps only a rounded place, old exact ones are rounded, and moving still starts it again", async () => {
  const s = mem({ "sub:a": sub(), "bz:b": { lat: 32.085312, lon: 34.781799, day: "x", s: [], n: [] }, "sub:b": sub(), "bza:b": { lat: 32.085312, lon: 34.78, n: 1 }, "bz:c": { lat: 32.08, lon: 34.781799, s: [], n: [] } });
  for (let i = 0; i < 61; i++) await noteBusy(s, "a", sub(), [], N + i * 1000); await flushBusy(s, "a", sub(), { day: "2026-12-24", h: 14, sum: 5, n: 5 });
  assert.deepEqual([s.map.get("bz:a").lat, s.map.get("bz:a").lon, s.map.get("bza:a").lat], [32.09, 34.78, 32.09]);
  await trimSubs(s, N); assert.equal(s.map.get("bz:b").lat, 32.09); assert.equal(s.map.get("bz:b").lon, 34.78); assert.equal(s.map.get("bza:b").lat, 32.09); assert.equal(s.map.get("bz:c").lon, 34.78, "only the longitude was exact");
  const before = s.map.get("bz:a").n[14]; await flushBusy(s, "a", sub(), { day: "2026-12-25", h: 14, sum: 5, n: 5 }); assert.ok(s.map.get("bz:a").n[14] > before, "same place continues");
  await flushBusy(s, "a", sub({ lat: 32.8, lon: 35 }), { day: "2026-12-26", h: 14, sum: 5, n: 5 }); assert.equal(s.map.get("bz:a").lat, 32.8);
});
test("the daily cleaning runs from the minute check", async () => {
  const s = mem({ "sub:a": sub({ pickup: { f: "LY1", at: N - 40 * H } }) }), l = console.log; console.log = () => {}; try { await run(s, async () => [], async () => 201, N); } finally { console.log = l; }
  assert.equal(s.map.get("sub:a").pickup, undefined);
});
test("the cleaning waits for its turn: a subscriber deleted at the same moment does not come back", async () => {
  const s = mem({ "sub:a": sub({ mute: { abc123: N - 1 } }), "sub:b": sub({ mute: { abc123: N - 1 } }) }); let free; const gate = new Promise(r => { free = r; });
  const slow = { ...s, list: async o => { const r = await s.list(o); if (o.prefix === "sub:") await gate; return r; } };
  const clean = trimSubs(slow, N), gone = mutate(slow, () => s.delete("sub:a")); await new Promise(r => setTimeout(r, 5)); free(); await Promise.all([clean, gone]);
  assert.equal(s.map.has("sub:a"), false); assert.equal("mute" in s.map.get("sub:b"), false);
});
