// ה-API ב-Cloudflare Worker (lib/api.mjs): אותם endpoints וצורת תשובה כמו קודם,
// עם מטמון תא, rate-limit, sources/failed ו-track_rate שעובר מהמקור ללקוח.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { handleApi, clearApiMemCache } from "../lib/api.mjs";
import { clearPlanesCache } from "../lib/flights.mjs";

const req = (path, ip, method = "GET") => new Request("https://sky-above.shiranc86.workers.dev" + path,
  { method, headers: { "cf-connecting-ip": ip, origin: "https://sky-above.shiranc86.workers.dev" } });
const jsonRes = (body, status = 200) => ({ ok: status < 300, status, headers: { get: () => null }, json: async () => body, text: async () => "" });

// מקור מזויף: adsb.fi בלי track_rate, adsb.lol עם - המיזוג חייב לשמור אותו
const planeFi = { hex: "abc123", flight: "ELY1", t: "B738", lat: 32.05, lon: 34.8, alt_baro: 10000, gs: 400, track: 90, seen_pos: 1 };
const planeLol = { ...planeFi, track_rate: 0.5, seen_pos: 2 };
function sourceFetcher(calls, { fiOk = true, lolOk = true } = {}) {
  return async (url, opt) => {
    calls.push({ url: String(url), headers: opt.headers });
    if (String(url).includes("adsb.fi")) return fiOk ? jsonRes({ ac: [planeFi] }) : jsonRes({}, 503);
    if (String(url).includes("adsb.lol")) return lolOk ? jsonRes({ ac: [planeLol] }) : jsonRes({}, 503);
    if (String(url).includes("adsbdb")) return jsonRes({ response: { flightroute: {
      airline: { name: "El Al" },
      origin: { iata_code: "TLV", icao_code: "LLBG", name: "Ben Gurion", municipality: "Tel Aviv", country_name: "Israel", country_iso_name: "IL", latitude: 32.01, longitude: 34.89 },
      destination: { iata_code: "LHR", icao_code: "EGLL", name: "Heathrow", municipality: "London", country_name: "United Kingdom", country_iso_name: "GB", latitude: 51.47, longitude: -0.45 }
    } } });
    if (String(url).includes("opensky")) return jsonRes({}, 404);
    if (String(url).includes("data.gov.il")) return jsonRes({ result: { records: [] } });
    throw new Error("unexpected " + url);
  };
}
const memCache = () => {
  const m = new Map();
  return { map: m, match: async k => m.get(k)?.clone(), put: async (k, r) => { m.set(k, r); } };
};

test("api/planes is fi-only by default: public clients never burn the lol quota", async () => {
  clearPlanesCache(); clearApiMemCache();
  const calls = [];
  const r = await handleApi(req("/api/planes?lat=32.05&lon=34.80", "10.0.0.1"), {}, { cache: null, fetcher: sourceFetcher(calls) });
  assert.equal(r.status, 200);
  const j = await r.json();
  assert.deepEqual(j.sources, ["adsb.fi"]);
  assert.deepEqual(j.failed, []);
  assert.equal(j.ac.length, 1);
  assert.equal(j.lolCalls, 0);
  assert.equal(calls.length, 1, "one fi request, no lol");
  assert.ok(calls[0].url.includes("adsb.fi"));
});

test("api/planes never calls adsb.lol, even with a key in the Worker env", async () => {
  clearPlanesCache(); clearApiMemCache();
  const calls = [];
  await handleApi(req("/api/planes?lat=31.05&lon=34.80", "10.0.0.2"), { ADSB_LOL_API_KEY: "test-key" },
    { cache: null, fetcher: sourceFetcher(calls) });
  assert.ok(!calls.some(c => c.url.includes("adsb.lol")), "lol enrichment is cron-only, budgeted there");
  assert.ok(calls.every(c => !("x-api-key" in c.headers)), "the lol key never leaves via the public API");
});

test("api/planes reports fi failure honestly and 502s only when fi (and fallback) fail", async () => {
  clearPlanesCache(); clearApiMemCache();
  const partial = await handleApi(req("/api/planes?lat=30.05&lon=34.80", "10.0.0.3"), {},
    { cache: null, fetcher: sourceFetcher([], { lolOk: false }) });
  assert.equal(partial.status, 200, "lol being down is irrelevant to the fi-only public API");
  const pj = await partial.json();
  assert.deepEqual(pj.sources, ["adsb.fi"]);
  assert.deepEqual(pj.failed, []);
  clearPlanesCache(); clearApiMemCache();
  const dead = await handleApi(req("/api/planes?lat=29.05&lon=34.80", "10.0.0.4"), {},
    { cache: null, fetcher: sourceFetcher([], { fiOk: false, lolOk: false }) });
  assert.equal(dead.status, 502, "502 only when every source fails");
  assert.deepEqual((await dead.json()).failed, ["adsb.fi"]);
  clearPlanesCache(); clearApiMemCache();
  const rescued = await handleApi(req("/api/planes?lat=28.05&lon=34.80", "10.0.0.4"), {},
    { cache: null, fetcher: sourceFetcher([], { fiOk: false, lolOk: true }), spend: async () => true });
  assert.equal(rescued.status, 200, "budgeted lol rescue instead of אין חיבור");
  const rj = await rescued.json(); assert.equal(rj.via, "rescue"); assert.deepEqual(rj.sources, ["adsb.lol"]);
});

test("api/planes validates input, method and unknown routes", async () => {
  const f = sourceFetcher([]);
  assert.equal((await handleApi(req("/api/planes", "10.0.0.5"), {}, { cache: null, fetcher: f })).status, 400);
  assert.equal((await handleApi(req("/api/planes?lat=999&lon=34", "10.0.0.5"), {}, { cache: null, fetcher: f })).status, 400);
  assert.equal((await handleApi(req("/api/route?call=!", "10.0.0.5"), {}, { cache: null, fetcher: f })).status, 400);
  assert.equal((await handleApi(req("/api/track?hex=xyz", "10.0.0.5"), {}, { cache: null, fetcher: f })).status, 400);
  assert.equal((await handleApi(req("/api/planes?lat=32&lon=34", "10.0.0.5", "POST"), {}, { cache: null, fetcher: f })).status, 405);
  assert.equal((await handleApi(req("/api/nope", "10.0.0.5"), {}, { cache: null, fetcher: f })).status, 404);
  assert.equal(await handleApi(req("/health", "10.0.0.5"), {}, { cache: null, fetcher: f }), null, "non-api paths pass through");
});

test("api cache: nearby clients share one upstream fetch per cell", async () => {
  clearPlanesCache(); clearApiMemCache();
  const calls = [], cache = memCache(), fetcher = sourceFetcher(calls);
  const a = await handleApi(req("/api/planes?lat=32.041&lon=34.841", "10.0.0.6"), {}, { cache, fetcher });
  const b = await handleApi(req("/api/planes?lat=32.011&lon=34.811", "10.0.0.7"), {}, { cache, fetcher });
  assert.equal(a.status, 200); assert.equal(b.status, 200);
  assert.equal(calls.length, 1, "second client in the same cell is served from cache");
  assert.equal(cache.map.size, 1);
});

test("api/route, /api/track and /api/tlv keep their response shapes", async () => {
  const fetcher = sourceFetcher([]);
  const route = await (await handleApi(req("/api/route?call=ely1", "10.0.0.8"), {}, { cache: memCache(), fetcher })).json();
  assert.equal(route.route.from.iata, "TLV");
  assert.equal(route.route.to.iata, "LHR");
  const track = await (await handleApi(req("/api/track?hex=abc123", "10.0.0.8"), {}, { cache: null, fetcher })).json();
  assert.deepEqual(track, { track: null });
  const tlv = await (await handleApi(req("/api/tlv?dir=D", "10.0.0.8"), {}, { cache: memCache(), fetcher })).json();
  assert.equal(tlv.dir, "D");
  assert.deepEqual(tlv.flights, []);
});

test("api rate limit stops a flooding IP", async () => {
  const fetcher = sourceFetcher([]);
  let last;
  for (let i = 0; i < 62; i++)
    last = await handleApi(req("/api/track?hex=def456", "10.9.9.9"), {}, { cache: null, fetcher });
  assert.equal(last.status, 429);
});

test("client and worker point at the same-origin API, no Vercel dependency", async () => {
  const read = p => readFile(new URL("../" + p, import.meta.url), "utf8");
  assert.match(await read("config.js"), /var API_URL = "\/api";/);
  assert.doesNotMatch(await read("_headers"), /vercel/);
  assert.match(await read("wrangler.jsonc"), /PLANES_API/, "fallback egress stays until sources allow Cloudflare");
  const worker = await read("worker/src/index.js");
  assert.match(worker, /handleApi\(req, env, \{ spend:/);
  assert.match(worker, /planesCached\(la, lo, \{ sources: want\.sources/);
  assert.match(worker, /fallback: env\.PLANES_API/, "cron falls back when sources block Cloudflare egress");
});

test("api/planes falls back to the old egress with src=fi when direct fi fails", async () => {
  clearPlanesCache(); clearApiMemCache();
  const calls = [];
  const fetcher = async (url, opt) => {
    calls.push(String(url));
    if (String(url).includes("fallback.example"))
      return jsonRes({ ac: [{ ...planeLol }], sources: ["adsb.fi", "adsb.lol"], failed: [], now: Date.now() });
    return jsonRes({}, 403); // המקורות חוסמים את יציאת Cloudflare
  };
  const r = await handleApi(req("/api/planes?lat=28.05&lon=34.80", "10.0.0.9"),
    { PLANES_API: "https://fallback.example/api/planes" }, { cache: null, fetcher });
  assert.equal(r.status, 200);
  const j = await r.json();
  assert.equal(j.via, "fallback");
  assert.deepEqual(j.sources, ["adsb.fi"], "fallback was asked for fi only");
  assert.equal(j.lolCalls, 0);
  assert.equal(j.ac[0].track_rate, 0.5, "track_rate survives the fallback too");
  const fb = calls.filter(u => u.includes("fallback.example"));
  assert.equal(fb.length, 1);
  assert.ok(fb[0].includes("src=fi"), fb[0]);
  assert.ok(!calls.some(u => u.includes("adsb.lol")), "lol untouched direct and fallback");
});
