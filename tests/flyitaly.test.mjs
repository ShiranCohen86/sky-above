// FlyItalyADSB (מקור שלישי, מפתח שרת בלבד) + ציון אמינות rel וחסימת התראה לא-אמינה.
// בלי FLYITALYADSB_API_KEY המקור כבוי בשקט: לא נקרא, לא נכשל, לא חלקי.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { planes, planesCached, clearPlanesCache, bestReport, pickSources } from "../lib/flights.mjs";
import { pick } from "../lib/alerts.mjs";
import { handleApi, clearApiMemCache } from "../lib/api.mjs";
import { sourcesForSrc } from "../api/planes.mjs";

const okRes = (body = { ac: [] }) => ({ ok: true, status: 200, headers: { get: () => null },
  json: async () => body, text: async () => "" });
const ME = [32.0853, 34.7818];
const inbound = over => ({ hex: "abc123", flight: "ELY517", t: "B738", lat: ME[0] + 0.2, lon: ME[1],
  track: 180, gs: 400, alt_baro: 10000, seen_pos: 1, ...over });
const sub = alerts => ({ lat: ME[0], lon: ME[1], lead: 3, near: 5, alerts, lang: "he" });

test("FlyItalyADSB is silently off without a server key, even when requested", async () => {
  const urls = [];
  const fetcher = async url => { urls.push(String(url)); return okRes(); };
  const d = await planes(32, 34.8, { fetcher, sources: ["adsb.fi", "FlyItalyADSB"] });
  assert.deepEqual(d.sources, ["adsb.fi"]);
  assert.deepEqual(d.failed, [], "no key is not a failure and not partial");
  assert.equal(d.flyCalls, 0);
  assert.ok(urls.every(u => !u.includes("flyitalyadsb")), urls.join());
  assert.deepEqual(pickSources(["fly"]).map(s => s.name), []);
  assert.deepEqual(pickSources(["fly"], "k").map(s => s.name), ["FlyItalyADSB"]);
  assert.deepEqual(pickSources(undefined, "k").map(s => s.name), ["adsb.fi", "adsb.lol"],
    "default stays fi+lol; FlyItaly only when explicitly requested");
});

test("FlyItalyADSB request: km radius endpoint and X-Api-Key header from the server only", async () => {
  const seen = [];
  const fetcher = async (url, opt) => { seen.push({ url: String(url), headers: opt.headers });
    return okRes({ ac: [{ hex: "abc123", lat: 32.1, lon: 34.8, seen_pos: 1, seen: 0 }] }); };
  const d = await planes(32.05, 34.8, { fetcher, sources: ["FlyItalyADSB"], flyKey: "test-key" });
  assert.equal(seen[0].url, "https://api.flyitalyadsb.com/v2/lat/32.05/lon/34.8/dist/111");
  assert.equal(seen[0].headers["X-Api-Key"], "test-key");
  assert.deepEqual(d.sources, ["FlyItalyADSB"]);
  assert.equal(d.flyCalls, 1); assert.equal(d.lolCalls, 0);
  assert.equal(d.ac[0].seen, undefined, "seen is merge-internal, never sent to the client");
  assert.ok(d.ac[0].rel >= 90, `fresh ADS-B rel=${d.ac[0].rel}`);
  // המפתח לא בקוד הלקוח ולא בשמות המשתנים שלו
  for (const f of ["app.js", "cats.js", "index.html", "config.js"])
    assert.ok(!readFileSync(f, "utf8").includes("FLYITALYADSB_API_KEY"), f);
  assert.ok(readFileSync("app.js", "utf8").includes(
    "Flight data: FlyItalyADSB (flyitalyadsb.com), CC BY-SA 4.0"), "required credit in the client");
});

test("flyGate protects the free quota: closed gate drops the source quietly", async () => {
  let flyHits = 0;
  const fetcher = async url => { if (String(url).includes("flyitalyadsb")) flyHits++; return okRes(); };
  const d = await planes(32, 34.8, { fetcher, sources: ["adsb.fi", "FlyItalyADSB"], flyKey: "k",
    flyGate: async () => false });
  assert.equal(flyHits, 0);
  assert.deepEqual(d.sources, ["adsb.fi"]);
  assert.deepEqual(d.failed, []);
  assert.deepEqual(d.requested, ["adsb.fi"], "gated source does not return via fallback");
});

test("merge: agreement wins, freshest breaks ties (seen_pos then seen), rel scores quality", () => {
  const a = { hex: "abc123", lat: 32.3, lon: 34.85, seen_pos: 5, seen: 4, type: "adsb_icao" };
  const b = { ...a, lat: 32.301, seen_pos: 5, seen: 1 };
  const outlier = { ...a, lat: 32.6, lon: 35.3, seen_pos: 0, seen: 0 };
  const merged = bestReport([outlier, a, b]);
  assert.equal(merged.lat, b.lat, "agreeing pair wins over fresh outlier; seen breaks the tie");
  assert.ok(merged.rel >= 80, `agreeing fresh rel=${merged.rel}`);
  const mlatOld = bestReport([{ ...a, type: "mlat", seen_pos: 45, lq: undefined }]);
  assert.ok(mlatOld.rel < 40, `old MLAT rel=${mlatOld.rel}`);
  const disputed = bestReport([a, { ...a, lat: 32.5, lon: 35.1 }]);
  assert.equal(disputed.disputed, 1);
  assert.ok(disputed.rel < 40, `disputed rel=${disputed.rel}`);
  const freshMlat = bestReport([{ ...a, type: "mlat", seen_pos: 1 }]);
  assert.ok(freshMlat.rel >= 40, "fresh MLAT still alerts (MLAT is included by product rule)");
});

test("unreliable position does not alert on the server; SOS and followed still do", () => {
  assert.equal(pick(sub(["narrow"]), [inbound()], () => 0).length, 1);
  assert.equal(pick(sub(["narrow"]), [inbound({ rel: 20 })], () => 0).length, 0, "rel<40 blocked");
  assert.equal(pick(sub(["narrow"]), [inbound({ disputed: 1 })], () => 0).length, 0);
  const sos = pick(sub(["sos"]), [inbound({ rel: 20, squawk: "7700" })], () => 0);
  assert.equal(sos.length, 1, "emergency passes with a warning");
  assert.match(sos[0].payload.body, /המיקום לא ודאי/);
  const followed = pick({ ...sub([]), flights: ["ELY517"] }, [inbound({ rel: 20 })], () => 0);
  assert.equal(followed.length, 1, "followed flight passes with a warning");
});

test("client shares the same alertable rule via cats.js", () => {
  const cats = readFileSync("cats.js", "utf8"), app = readFileSync("app.js", "utf8");
  assert.match(cats, /alertableOf=x=>!x\?\.dis&&x\?\.disputed!==1&&!\(x\?\.rel<40\)/);
  assert.match(app, /!alertableOf\(p\) && !p\.sos && !p\.followed/);
  assert.match(app, /num\("rel", 0, 100\)/);
});

test("public API uses FlyItaly only with a key and spends the DO gate", async () => {
  clearPlanesCache(); clearApiMemCache();
  const calls = [], spends = [];
  const fetcher = async (url, opt) => { calls.push({ url: String(url), headers: opt.headers }); return okRes(); };
  const req = new Request("https://sky-above.shiranc86.workers.dev/api/planes?lat=32.05&lon=34.80",
    { headers: { "cf-connecting-ip": "10.9.0.1", origin: "https://sky-above.shiranc86.workers.dev" } });
  const r = await handleApi(req, { FLYITALYADSB_API_KEY: "test-key" },
    { cache: null, fetcher, spend: async e => { spends.push(e); return true; } });
  assert.equal(r.status, 200);
  const j = await r.json();
  assert.deepEqual(j.sources, ["adsb.fi", "FlyItalyADSB"]);
  assert.equal(j.flyCalls, 1); assert.equal(j.lolCalls, 0, "public API still never burns lol");
  assert.ok(spends.some(e => e.some(x => x[0] === "fly-min" && x[2] === 20)), "20/min gate");
  assert.ok(spends.some(e => e.some(x => x[0] === "fly-day" && x[2] === 8000)), "8000/day gate");
  assert.ok(!JSON.stringify(j).includes("test-key"), "key never reaches the client");
});

test("fallback src parsing includes fly and keeps old values", () => {
  assert.deepEqual(sourcesForSrc(null), ["adsb.fi"]);
  assert.deepEqual(sourcesForSrc("both"), ["adsb.fi", "adsb.lol"]);
  assert.deepEqual(sourcesForSrc("fi,fly"), ["adsb.fi", "FlyItalyADSB"]);
  assert.deepEqual(sourcesForSrc("fly"), ["FlyItalyADSB"]);
  assert.deepEqual(sourcesForSrc("junk"), ["adsb.fi"]);
});

test("all-direct-fail fallback asks for fly once more through the gate, counted honestly", async () => {
  clearPlanesCache();
  let gates = 0;
  const fetcher = async url => String(url).includes("fallback.example")
    ? okRes({ ac: [{ hex: "abc123", lat: 32.1, lon: 34.8, seen_pos: 1 }],
        sources: ["adsb.fi", "FlyItalyADSB"], failed: [], now: Date.now(), calls: 2, fiCalls: 1, lolCalls: 0, flyCalls: 1 })
    : { ok: false, status: 503, headers: { get: () => null }, json: async () => ({}), text: async () => "" };
  const d = await planesCached(32.05, 34.8, { fetcher, sources: ["adsb.fi", "FlyItalyADSB"], flyKey: "k",
    flyGate: async () => { gates++; return true; }, fallback: "https://fallback.example/api/planes" });
  assert.equal(gates, 2, "direct attempt + fallback attempt both spend the quota gate");
  assert.deepEqual(d.sources, ["adsb.fi", "FlyItalyADSB"]);
  assert.equal(d.flyCalls, 2);
  clearPlanesCache();
});

test("FlyItaly key pasted with whitespace is trimmed, and failure exposes only the HTTP code", async () => {
  let seenKey = null;
  const okFetcher = async (url, o) => { seenKey = o.headers["X-Api-Key"]; return { ok: true, status: 200, headers: { get: () => null }, json: async () => ({ ac: [] }) }; };
  await planes(32, 34.8, { fetcher: okFetcher, sources: ["FlyItalyADSB"], flyKey: "  \"k123\"\n" });
  assert.equal(seenKey, "k123");
  const badFetcher = async () => ({ ok: false, status: 401, headers: { get: () => null }, text: async () => "bad key secret-body" });
  const d = await planes(32, 34.8, { fetcher: badFetcher, sources: ["FlyItalyADSB"], flyKey: "k" });
  assert.deepEqual(d.failed, ["FlyItalyADSB"]);
  assert.equal(d.failCode["FlyItalyADSB"], 401);
  assert.ok(!JSON.stringify(d).includes("secret-body"));
});

test("whitespace-only FlyItaly key is silently off; fallback failCode is sanitized incl. 502", async () => {
  const { planesCached, clearPlanesCache } = await import("../lib/flights.mjs");
  let hits = 0;
  const fetcher = async url => { hits++;
    if (String(url).includes("fallback")) return { ok: false, status: 502, headers: { get: () => null },
      json: async () => ({ failCode: { "FlyItalyADSB": 401, evil: "LEAK", "adsb.fi": "x" } }) };
    return { ok: false, status: 503, headers: { get: () => null }, text: async () => "down" }; };
  clearPlanesCache();
  const off = await planes(32, 34.8, { fetcher, sources: ["FlyItalyADSB"], flyKey: " \n" });
  assert.deepEqual(off.requested, []); assert.equal(hits, 0);
  clearPlanesCache();
  const d = await planesCached(32.31, 34.81, { fetcher, sources: ["adsb.fi", "FlyItalyADSB"], flyKey: "k", fallback: "https://fallback.test/api" });
  assert.equal(d.failCode["FlyItalyADSB"], 401);
  assert.ok(!("evil" in d.failCode) && !JSON.stringify(d).includes("LEAK"));
  clearPlanesCache();
});
