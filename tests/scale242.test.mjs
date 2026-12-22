// תקרת מנויים מוגדרת מה-Worker (MAX_SUBS). מיקומים בזיכרון וסריקה מקבילית הגיעו מ-2.39.5/2.39.6.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { setMaxSubs, maxSubsNow, upsert } from "../lib/pushhub.mjs";

const read = f => readFile(new URL("../" + f, import.meta.url), "utf8");
function memStorage(seed = {}) {
  const m = new Map(Object.entries(seed)), puts = [];
  return { map: m, puts, get: async k => m.get(k), put: async (k, v) => { puts.push(k); m.set(k, v); },
    delete: async k => m.delete(k), list: async ({ prefix }) => new Map([...m].filter(([k]) => k.startsWith(prefix))) };
}
const NOW = Date.UTC(2026, 11, 20, 10, 0);
const TLV = [32.0853, 34.7818], JLM = [31.7683, 35.2137];
const inboundTo = (ll, hex = "abc123") => ({ hex, flight: "ELY517", t: "B738", lat: ll[0] + 0.2, lon: ll[1], track: 180, gs: 400, alt_baro: 10000, seen_pos: 1 });
const sub = ll => ({ endpoint: "https://fcm.googleapis.com/x" + ll[0], keys: { p256dh: "k", auth: "a" },
  lat: ll[0], lon: ll[1], alerts: ["narrow"], lead: 3, near: 5, lang: "he", quiet: false, updated: NOW });

test("MAX_SUBS is configurable and capped", async () => {
  assert.equal(maxSubsNow(), 300);
  assert.equal(setMaxSubs("1000"), 1000);
  assert.equal(setMaxSubs(99999), 5000);
  assert.equal(setMaxSubs("x"), 300);
  setMaxSubs(1);
  const st = memStorage({ "sub:old": sub(TLV) });
  const r = await upsert(st, { sub: { endpoint: "https://fcm.googleapis.com/new", keys: { p256dh: "BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM", auth: "tBHItJI5svbpez7KI4CCXg" } }, lat: 32, lon: 34.8 }, NOW);
  assert.equal(r.error, "full");
  setMaxSubs();
  assert.equal(maxSubsNow(), 300);
});

test("worker wiring: MAX_SUBS from env", async () => {
  const w = await read("worker/src/index.js");
  assert.match(w, /setMaxSubs\(env\?\.MAX_SUBS\)/);
});
