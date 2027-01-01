// MKT-11: משיכה משותפת של FlyItalyADSB. כבויה עד PLANES_ONE=on. אותו מספר משיכות למשתמש אחד ול-500
import "./open-sources.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { onePull, oneCopy, covers, near, outGate, GAP_MS, RADIUS_KM } from "../lib/onepull.mjs";
import { oneOn, offList, useOff } from "../lib/licensed.mjs";
import { handleApi, clearApiMemCache } from "../lib/api.mjs";
import { clearPlanesCache } from "../lib/flights.mjs";
import { spendGlobal } from "../lib/budget.mjs";

const ON = { PLANES_ONE: "on", FLYITALYADSB_API_KEY: "fake" }, yes = async () => true;
const plane = (i, lat, lon) => ({ hex: (0x738000 + i).toString(16), flight: "ELY" + i, lat, lon, alt_baro: 9000, gs: 400, track: 90, seen_pos: 1, seen: 1 });
const SKY = [plane(1, 32.1, 34.8), plane(2, 29.6, 35), plane(3, 33.2, 35.6), plane(4, 31.2, 34.7)];
const CITIES = [[33.28, 35.57], [32.8, 35], [32.08, 34.78], [31.77, 35.21], [31.25, 34.79], [30.6, 34.8], [29.55, 34.95]];
function rig({ sky = SKY, spend = yes, status = 200 } = {}) {
  const x = { t: 1e12, urls: [], heads: [], sky, status };
  x.now = () => x.t;
  x.hub = onePull({ key: "fake", spend, now: x.now, fetcher: async (u, o) => { x.urls.push(String(u)); x.heads.push(o.headers); if (x.hang) await x.hang; return new Response(JSON.stringify({ ac: x.sky }), { status: x.status }); } });
  x.copy = oneCopy(x.now); x.asks = 0; x.one = (c = x.copy) => c(() => { x.asks++; return x.hub.get(); });
  return x;
}
const ask = (la, lo, one, env = ON, fetcher = async () => { throw new Error("no direct call"); }, spend = yes, ip = "10.1.1.1") =>
  handleApi(new Request(`https://x.example/api/planes?lat=${la}&lon=${lo}`, { headers: { "CF-Connecting-IP": ip } }), env, { cache: null, fetcher, spend, one });

test("off by default: without the switch, or without a key, nothing changes", () => {
  for (const e of [{}, null, { PLANES_ONE: "on" }, { PLANES_ONE: "true", FLYITALYADSB_API_KEY: "k" }, { FLYITALYADSB_API_KEY: "k" }]) { assert.equal(oneOn(e), false); assert.deepEqual(offList(e).off, ["Planespotters"]); }
  assert.equal(oneOn(ON), true); assert.deepEqual(offList({ ...ON, SOURCES_OFF: "adsb.fi, CelesTrak" }).off, ["adsb.fi", "CelesTrak", "Planespotters", "adsb.lol"]);
  assert.doesNotMatch(readFileSync(new URL("../wrangler.jsonc", import.meta.url), "utf8"), /PLANES_ONE/, "the switch is the owner's, in Cloudflare");
});
test("1, 50 and 500 users in different cities for two minutes: the same number of pulls, and a few requests to the hub", async () => {
  const runs = [];
  for (const users of [1, 50, 500]) {
    const x = rig(); clearApiMemCache();
    for (let s = 0; s < 120; s += 5) { x.t = 1e12 + s * 1000; await Promise.all(Array.from({ length: users }, async (_, i) => { const r = await ask(...CITIES[i % 7], () => x.one(), ON, undefined, yes, "10.2." + (i >> 8) + "." + (i & 255)); assert.equal(r.status, 200); await r.text(); })); }
    runs.push(x.urls.length); assert.ok(x.asks <= 12, "hub: " + x.asks);
  }
  assert.equal(new Set(runs).size, 1, runs.join()); assert.ok(runs[0] <= 10 && runs[0] >= 8, runs.join());
});
test("the real quota: a full month of pulls fits, and one address with the whole country is asked", async () => {
  assert.ok(31 * 86400000 / GAP_MS < 300000 * .8); assert.ok(86400000 / GAP_MS < 8000); assert.ok(RADIUS_KM <= 500);
  const x = rig(); await x.one(); assert.deepEqual(x.urls, ["https://api.flyitalyadsb.com/v2/lat/31.4/lon/34.9/dist/350"]); assert.equal(x.heads[0]["X-Api-Key"], "fake");
});
test("each user gets only the planes around them, with the age of the data, from one source", async () => {
  const x = rig(), get = async c => (await ask(...c, () => x.one())).json();
  assert.deepEqual((await get([29.55, 34.95])).ac.map(a => a.flight), ["ELY2"]); assert.deepEqual((await get([33.28, 35.57])).ac.map(a => a.flight), ["ELY3"]);
  x.t += 7000; const r = await ask(32.08, 34.78, () => x.one()), j = await r.json(); assert.deepEqual([j.sources, j.age, r.headers.get("Age"), j.failed], [["FlyItalyADSB"], 7, "7", []]); assert.ok(!JSON.stringify(j).includes("fake"));
  assert.equal(x.urls.length, 1); for (const c of CITIES) assert.ok(covers(...c), c.join()); assert.ok(!covers(40.6, -73.8)); assert.ok(!covers(34.9, 33.6));
});
test("requests at the same moment wait for the same pull, and only one counts it", async () => {
  const x = rig(); let go; x.hang = new Promise(r => { go = r; }); const all = Array.from({ length: 30 }, () => x.hub.get()); await new Promise(r => setTimeout(r, 5)); go();
  const r = await Promise.all(all); assert.equal(x.urls.length, 1); assert.equal(r.reduce((n, v) => n + v.calls, 0), 1); assert.ok(r.every(v => v.ac.length === 4));
});
test("the source stops answering: the last planes stay for two minutes marked old, then an honest 'no source', and no storm of retries", async () => {
  const x = rig(); await x.one(); x.status = 503;
  x.t += 13000; let v = await x.one(); assert.deepEqual([v.ac.length, v.stale, v.failed], [4, undefined, ["FlyItalyADSB"]]);
  x.t += 13000; v = await x.one(); assert.equal(v.stale, true); for (let i = 0; i < 20; i++) { x.t += 500; await x.one(); } assert.equal(x.urls.length, 3);
  x.t += 120000; assert.equal((await ask(32.08, 34.78, () => x.one())).status, 502);
  x.status = 200; x.t += 13000; v = await x.one(); assert.deepEqual([v.ac.length, v.failed, v.stale, v.age], [4, [], undefined, 0]);
});
test("an empty answer right after many planes is a fault, and really empty skies are not", async () => {
  const x = rig(); await x.one(); x.sky = []; x.t += 13000; assert.equal((await x.one()).ac.length, 4); x.t += 121000; const v = await x.one(); assert.deepEqual([v.ac.length, v.sources], [0, ["FlyItalyADSB"]]);
});
test("quota used up: no call at all, and an honest answer", async () => {
  const x = rig({ spend: async () => false }), v = await x.one(); assert.deepEqual([x.urls.length, v.sources, v.failed], [0, [], ["FlyItalyADSB"]]); assert.deepEqual(x.hub.stats(), { pulls: 0, fails: 0, gated: 1, retries: 0, planes: 0, ageS: null });
});
test("the hub does not answer: the copy already here is used for a while, marked old", async () => {
  const x = rig(); await x.one(); x.t += 13000; const v = await x.copy(async () => { throw new Error("x"); }); assert.deepEqual([v.ac.length, v.age, v.stale], [4, 13, undefined]);
  assert.deepEqual(v.failed, ["FlyItalyADSB"]);
  let asks = 0; const down = async () => { asks++; throw new Error("x"); }; for (let i = 0; i < 20; i++) { x.t += 100; await x.copy(down); } assert.equal(asks, 0, "waits before asking again");
  x.t += 120000; assert.deepEqual((await x.copy(down)).sources, []); await x.copy(down); assert.equal(asks, 1);
  const y = oneCopy(x.now), z = await y(async () => { throw new Error("x"); }); assert.deepEqual(z.sources, []);
});
test("the hub restarts and forgets while the source is down: the map keeps the last planes for two minutes, then says so", async () => {
  const x = rig(), fresh = (ac, status) => onePull({ key: "fake", spend: yes, now: x.now, fetcher: async () => new Response(JSON.stringify({ ac }), { status }) }); await x.one();
  x.t += 13000; let v = await x.copy(() => fresh([], 503).get()); assert.deepEqual([v.ac.length, v.age, v.stale, v.failed], [4, 13, undefined, ["FlyItalyADSB"]]);
  x.t += 12000; v = await x.copy(() => fresh([], 200).get()); assert.deepEqual([v.ac.length, v.age, v.stale], [4, 25, true], "an empty answer from a hub that does not remember the planes");
  x.t += 100000; v = await x.copy(() => fresh([], 503).get()); assert.deepEqual([v.ac.length, v.sources], [0, []]);
  x.t += 5000; v = await x.copy(() => fresh(SKY, 200).get()); assert.deepEqual([v.ac.length, v.stale, v.failed, v.age], [4, undefined, [], 0]);
});
test("places outside the country never use up the room of the shared pull", async () => {
  const m = new Map(), st = { get: async k => m.get(k), put: async (k, v) => { m.set(k, v); } }, T = 1e12, at = t => e => spendGlobal(st, e, t); let out = 0;
  while (await outGate(at(T), 8000)()) out++; assert.equal(out, 12);
  for (let i = 0; i < 5; i++) assert.equal(await at(T + i * GAP_MS)([["fly-min", 1, 20, 60000], ["fly-day", 1, 8000, 86400000]]), true);
});
test("outside the country: FlyItalyADSB only, with a small ceiling of its own, never the backup exit", async () => {
  useOff(ON); clearPlanesCache(); clearApiMemCache();
  try {
    const m = new Map(), st = { get: async k => m.get(k), put: async (k, v) => { m.set(k, v); } }, urls = [];
    const r = await ask(51.5, -0.1, async () => { throw new Error("not used"); }, { ...ON, PLANES_API: "https://backup.example/api" }, async u => { urls.push(String(u)); return new Response("{}", { status: 503 }); }, e => spendGlobal(st, e));
    assert.equal(r.status, 502); assert.equal(urls.length, 1); assert.match(urls[0], /^https:\/\/api\.flyitalyadsb\.com\//); assert.equal(m.get("gb")["fly-out-day"].n, 1);
    let n = 0; while (await outGate(e => spendGlobal(st, e.filter(x => x[0] !== "fly-min")), 8000)()) n++; assert.equal(n, 499);
  } finally { useOff({}); clearPlanesCache(); clearApiMemCache(); }
});
test("alerts read the same pull", () => {
  const w = readFileSync(new URL("../worker/src/index.js", import.meta.url), "utf8");
  assert.match(w, /one && covers\(la, lo\) \? near\(await this\.onePull\(\)\.get\(\), la, lo\) : await planesCached/); assert.match(w, /one: oneOn\(env\) \? \(\) => planesCopy\(\(\) => hub\(env\)\.planesAll\(\)\) : null/); assert.doesNotMatch(w, /fallback: /);
  assert.deepEqual(near({ ac: SKY, sources: ["FlyItalyADSB"] }, 31.25, 34.79).ac.map(a => a.flight), ["ELY1", "ELY4"]);
});
