// 2.43.0: תיקוני הסריקה המלאה של 2026-12-22 (ממצאים 1-37).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { run, jumpGuard } from "../lib/pushhub.mjs";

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
