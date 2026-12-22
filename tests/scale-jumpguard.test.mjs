// סקייל (2026-12-21): jumpGuard לא כותב לאחסון לכל מטוס בכל קבוצה בכל דקה.
import { test } from "node:test";
import assert from "node:assert/strict";
import { jumpGuard, posSeenAt, POS_FLUSH_MS } from "../lib/pushhub.mjs";

const NOW = Date.parse("2026-12-21T10:00:00Z");
const counting = seed => {
  const m = new Map(Object.entries(seed || {}));
  const st = { _m: m, puts: 0, gets: 0,
    get: async k => { st.gets++; return m.get(k); },
    put: async (k, v) => { st.puts++; m.set(k, v); },
    delete: async k => m.delete(k),
    list: async ({ prefix }) => new Map([...m].filter(([k]) => k.startsWith(prefix))) };
  return st;
};
const planes = n => Array.from({ length: n }, (_, j) => ({
  hex: "abc1" + String(j).padStart(2, "0"), lat: 32 + j * 0.01, lon: 34.8, gs: 400, track: 180, seen_pos: 1 }));

test("scale: 21 groups x 20 planes write nothing to storage, flush after 10 minutes", async () => {
  const st = counting();
  for (let g = 0; g < 21; g++) assert.equal((await jumpGuard(st, planes(20), NOW + g * 1000)).length, 20);
  assert.equal(st.puts, 0, "accepted positions live in memory, not one DO write per plane per group");
  assert.equal(await posSeenAt(st, "abc100", NOW), NOW + 20000, "queued-stage freshness reads memory");
  await jumpGuard(st, planes(20), NOW + POS_FLUSH_MS + 60000);
  assert.equal(st.puts, 20, "one batched flush writes each plane once");
});

test("scale: a jump pend is still persisted immediately", async () => {
  const st = counting();
  await jumpGuard(st, [{ hex: "abc123", lat: 31.82, lon: 34.8, gs: 400, seen_pos: 0 }], NOW);
  assert.equal(st.puts, 0);
  const jump = [{ hex: "abc123", lat: 32.0, lon: 34.8, gs: 400, seen_pos: 0 }];
  assert.equal((await jumpGuard(st, jump, NOW + 60000)).length, 0, "lone jump dropped");
  assert.equal(st._m.get("pos:abc123").pend.at, NOW + 60000, "pend persisted at once");
  assert.equal((await jumpGuard(st, jump, NOW + 120000)).length, 1, "consistent second report confirms");
});
