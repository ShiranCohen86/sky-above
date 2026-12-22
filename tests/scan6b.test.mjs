// 2.44.0: בדיקות התנהגות לתיקוני הסריקה, ממצאים 38-97.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { plane, pick } from "../lib/alerts.mjs";
import { route } from "../lib/route.mjs";
import { jumpGuard, capFor, TYPE_RESERVE, DIGESTS_PER_RUN } from "../lib/pushhub.mjs";

const read = f => readFile(new URL("../" + f, import.meta.url), "utf8");
function memStorage(seed = {}) {
  const m = new Map(Object.entries(seed));
  return { map: m, get: async k => m.get(k), put: async (k, v) => { m.set(k, v); },
    delete: async k => m.delete(k), list: async ({ prefix }) => new Map([...m].filter(([k]) => k.startsWith(prefix))) };
}
const N = Date.UTC(2026, 11, 22, 10, 0), ME = [32.0853, 34.7818];
const sub = over => ({ endpoint: "https://x", lat: ME[0], lon: ME[1], alerts: ["over", "heli"], flights: [], lead: 3, near: 5, lang: "en", quiet: false, updated: N, ...over });

test("38: a plane on the ground (taxiing) never alerts, a low slow helicopter still does", () => {
  const taxi = { hex: "aaa111", t: "A320", lat: ME[0], lon: ME[1], gs: 15, alt_baro: 100, track: 90 };
  assert.equal(plane(taxi, ME, N), null);
  assert.equal(plane({ ...taxi, alt_baro: "ground" }, ME, N), null);
  const heli = { hex: "bbb222", t: "A139", category: "A7", lat: ME[0], lon: ME[1], gs: 20, alt_baro: 800, track: 90 };
  assert.ok(plane(heli, ME, N));
});

test("47: a rough live location says 'near', not 'over you', and queues no overhead stage", () => {
  const a = [{ hex: "ccc333", flight: "ELY1", t: "B738", lat: ME[0], lon: ME[1], gs: 0, alt_baro: 9000, track: 0 }];
  const exact = pick(sub(), a, () => 0, N), rough = pick(sub({ acc: 5000 }), a, () => 0, N);
  assert.match(exact[0].payload.title, /above you/i);
  assert.doesNotMatch(rough[0].payload.title, /above you/i);
  assert.ok(!rough[0].queue.some(q => q.stage === "over"));
  const stale = pick(sub({ locAt: N - 4 * 864e5 }), a, () => 0, N);
  assert.doesNotMatch(stale[0].payload.title, /above you/i);
});

test("46: with no airline, call or registration the label is the type, not the hex", () => {
  const a = [{ hex: "ddd444", t: "B738", lat: ME[0], lon: ME[1], gs: 0, alt_baro: 9000, track: 0 }];
  const r = pick(sub(), a, () => 0, N);
  assert.doesNotMatch(r[0].label, /DDD444/);
});

test("43: a slow plane gets a tighter jump allowance than the 600 km/h floor", async () => {
  const st = memStorage(), at = (lon, gs) => [{ hex: "eee555", lat: 32, lon, gs, track: 90, seen_pos: 0 }];
  assert.equal((await jumpGuard(st, at(34.8, 60), N)).length, 1);
  assert.equal((await jumpGuard(st, at(34.8 + 12 / 94.4, 60), N + 60000)).length, 0); // 12 ק"מ בדקה במהירות 60 קשר
  const st2 = memStorage();
  assert.equal((await jumpGuard(st2, at(34.8, 60), N)).length, 1);
  assert.equal((await jumpGuard(st2, at(34.8 + 2 / 94.4, 60), N + 60000)).length, 1); // 2 ק"מ בדקה: סביר
});

test("52: the overhead category keeps a reserve of the daily cap for picked types", () => {
  assert.equal(TYPE_RESERVE, 6);
  assert.equal(capFor({ cat: "over" }), 14);
  assert.equal(capFor({ cat: "heli" }), 20);
  assert.equal(DIGESTS_PER_RUN, 15);
});

test("48: the route lookup returns the ticket flight number when it differs from the radio call", async () => {
  const fake = async () => ({ ok: true, status: 200, json: async () => ({ response: { flightroute: {
    callsign_iata: "FR8452", airline: { name: "Ryanair" }, origin: { iata_code: "TLV" }, destination: { iata_code: "STN" } } } }) });
  assert.equal((await route("RYR8VJ", fake)).iataCall, "FR8452");
  const noIata = async () => ({ ok: true, status: 200, json: async () => ({ response: { flightroute: { origin: { iata_code: "TLV" }, destination: { iata_code: "STN" } } } }) });
  assert.equal((await route("ELY1", noIata)).iataCall, undefined);
});

test("2.44.0: the new types file is lazy, cached by the service worker, and loaded by the server", async () => {
  const [sw, alerts, i5] = await Promise.all([read("sw.js"), read("lib/alerts.mjs"), read("ideas5.js")]);
  assert.match(sw, /cats2\.js/);
  assert.match(alerts, /cats2\.js/);
  assert.match(i5, /cats2\.js/);
});
