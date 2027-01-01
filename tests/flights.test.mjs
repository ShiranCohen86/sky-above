// טסטים לסינון שדות נתוני הטיסות. הרצה: npm test
import "./open-sources.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { slim, bestReport, fromSource, planes, planesCached, clearPlanesCache } from "../lib/flights.mjs";

test("slim keeps only the fields the app and server read", () => {
  const raw = {
    hex: "abc123", flight: "ELY517 ", r: "4X-EDA", t: "B789", desc: "BOEING 787-9", category: "A5",
    dbFlags: 0, lat: 32.1, lon: 34.8, alt_baro: 10000, alt_geom: 10100, gs: 430, track: 90,
    true_heading: 91, baro_rate: 0, geom_rate: 10, seen_pos: 2, ownOp: "EL AL",
    squawk: "1234", emergency: "none",
    // שדות גולמיים שאף אחד לא קורא
    nic: 8, rc: 186, version: 2, nac_p: 10, sil: 3, mlat: [], tisb: [], messages: 999, seen: 1, rssi: -10
  };
  const out = slim(raw);
  assert.equal(out.hex, "abc123");
  assert.equal(out.ownOp, "EL AL");
  assert.equal(out.squawk, "1234"); // קוד משדר נשמר, בשביל התראה על מטוס במצוקה
  assert.equal(out.emergency, undefined, "emergency none is dropped");
  for (const dropped of ["nic", "rc", "version", "nac_p", "sil", "mlat", "tisb", "messages", "seen", "rssi"]) {
    assert.equal(out[dropped], undefined, dropped);
  }
  assert.equal(Object.keys(out).length, 19);
});

test("slim omits undefined fields instead of sending nulls", () => {
  assert.deepEqual(slim({ hex: "abc123", lat: 1, lon: 2 }), { hex: "abc123", lat: 1, lon: 2 });
});

test("bestReport prefers the position sources agree on over a fresher outlier", () => {
  const near = { hex: "abc123", lat: 32.30, lon: 34.85, seen_pos: 5 };
  const near2 = { hex: "abc123", lat: 32.31, lon: 34.86, seen_pos: 8 };
  const outlier = { hex: "abc123", lat: 32.60, lon: 35.30, seen_pos: 0 }; // למשל MLAT שגוי בעפולה
  assert.equal(bestReport([outlier, near, near2]).lat, near.lat);
  // בלי מחלוקת: הטרי ביותר
  assert.equal(bestReport([near, near2]).lat, near.lat);
});

test("bestReport age-normalizes: stale agreeing reports do not beat a fresh one", () => {
  // מטוס מהיר טס צפונה: דיווחים בני 50-55 שניות מאחור, דיווח טרי 22 ק"מ קדימה
  const stale1 = { hex: "abc123", lat: 32.0, lon: 34.8, gs: 800, track: 0, seen_pos: 50 };
  const stale2 = { hex: "abc123", lat: 31.99, lon: 34.8, gs: 800, track: 0, seen_pos: 55 };
  const fresh = { hex: "abc123", lat: 32.2, lon: 34.8, gs: 800, track: 0, seen_pos: 0, t: "B738" };
  const out = bestReport([stale1, stale2, fresh]);
  assert.equal(out.lat, 32.2);
  assert.equal(out.t, "B738");
});

test("cleanRecord drops malformed records and wrong-typed fields", async () => {
  const { cleanRecord } = await import("../lib/flights.mjs");
  assert.equal(cleanRecord(null), null);
  assert.equal(cleanRecord({ hex: "abc123", lat: "32", lon: 34 }), null);
  assert.equal(cleanRecord({ hex: "xyz", lat: 32, lon: 34 }), null);
  assert.equal(cleanRecord({ hex: "abc123", lat: 999, lon: 34 }), null);
  const out = cleanRecord({ hex: "ABC123", lat: 32, lon: 34, gs: "fast", flight: 7, alt_baro: "ground", evil: "<script>" });
  assert.deepEqual(out, { hex: "abc123", lat: 32, lon: 34, alt_baro: "ground" });
});

// airplanes.live סגר את ה-API החינמי (403 בלי מפתח) והוסר; adsb.lol מקבל x-api-key רק כשמוגדר
test("no airplanes.live source anywhere, adsb.lol key header only when configured", async () => {
  const { readFileSync } = await import("node:fs");
  for (const f of ["lib/flights.mjs", "app.js", "privacy.js", "_headers"])
    assert.ok(!readFileSync(f, "utf8").includes("api.airplanes.live"), f);
  const seen = [];
  const fetcher = async (url, opt) => { seen.push(opt.headers); return { ok: true, status: 200, headers: { get: () => null }, json: async () => ({ ac: [] }), text: async () => "" }; };
  const lol = { name: "adsb.lol", url: () => "https://api.adsb.lol/v2/point/32/34/50" };
  await fromSource(lol, 32, 34, fetcher);
  assert.ok(!("x-api-key" in seen[0]), "no key configured in the Worker env");
  await fromSource(lol, 32, 34, fetcher, Date.now(), "test-key");
  assert.equal(seen[1]["x-api-key"], "test-key");
});

test("planesCached shares one fetch per cell and never caches a total failure", async () => {
  clearPlanesCache();
  let calls = 0;
  const fetcher = async () => { calls++; return { ok: true, status: 200, headers: { get: () => null }, json: async () => ({ ac: [] }), text: async () => "" }; };
  await planesCached(32.041, 34.841, { fetcher });
  await planesCached(32.011, 34.811, { fetcher }); // אותו תא
  assert.equal(calls, 2, "two sources, once, for both callers");
  await planesCached(33.05, 34.80, { fetcher }); // תא אחר
  assert.equal(calls, 4);
  clearPlanesCache();
  let dead = 0;
  const down = async () => { dead++; return { ok: false, status: 503, headers: { get: () => null }, json: async () => ({}), text: async () => "" }; };
  const t0 = Date.now();
  const r1 = await planesCached(32.05, 34.80, { fetcher: down, now: t0 });
  assert.deepEqual(r1.failed, ["adsb.fi", "adsb.lol"]);
  await planesCached(32.05, 34.80, { fetcher: down, now: t0 + 2000 });
  assert.equal(dead, 2, "immediate retry is throttled server-side, sources not burned");
  await planesCached(32.05, 34.80, { fetcher: down, now: t0 + 21000 });
  assert.equal(dead, 4, "after the throttle window the failure is retried, not cached forever");
});

test("rejected adsb.lol key retries once without key, counts both calls, cleans pasted whitespace", async () => {
  const seen=[];
  const fetcher=async(url,opt)=>{seen.push(opt.headers); const keyed='x-api-key' in opt.headers;
    return {ok:!keyed,status:keyed?401:200,headers:{get:()=>null},json:async()=>({ac:[{hex:"abc123",lat:32,lon:34}]}),text:async()=>"invalid api key"};};
  const r=await planes(32,34,{fetcher,sources:["adsb.lol"],key:' "bad key\n" '});
  assert.deepEqual(r.sources,["adsb.lol"]); assert.equal(r.ac.length,1);
  assert.equal(seen[0]["x-api-key"],"badkey"); assert.ok(!("x-api-key" in seen[1]));
  assert.equal(r.lolCalls,2); assert.equal(r.calls,2);
});
