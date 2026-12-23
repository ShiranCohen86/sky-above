// /api/weather (Open-Meteo דרך השרת): עיגול מיקום, מטמון 15 דק׳, rate limit,
// ונפילה שקטה { ok: false } שלא מפילה מטוסים.
import { test } from "node:test";
import assert from "node:assert/strict";
import { handleApi, clearApiMemCache } from "../lib/api.mjs";
import { parseCurrent, round2 } from "../lib/weather.mjs";

const req = (path, ip) => new Request("https://sky-above.shiranc86.workers.dev" + path,
  { headers: { "cf-connecting-ip": ip, origin: "https://sky-above.shiranc86.workers.dev" } });
const CURRENT = { time: "2026-12-24T00:15", cloud_cover: 40, cloud_cover_low: 30, cloud_cover_mid: 10,
  cloud_cover_high: 5, visibility: 18000, weather_code: 2, is_day: 0, precipitation: 0,
  temperature_2m: 18, dew_point_2m: 10 };
const okFetcher = calls => async url => {
  calls.push(String(url));
  return { ok: true, status: 200, json: async () => ({ current: CURRENT }) };
};

test("weather: rounds to 2 decimals upstream and in cache key, normalizes fields, caches 15 min", async () => {
  clearApiMemCache();
  const calls = [];
  const r = await handleApi(req("/api/weather?lat=32.0849&lon=34.7812", "10.1.0.1"), {}, { cache: null, fetcher: okFetcher(calls) });
  assert.equal(r.status, 200);
  assert.match(r.headers.get("cache-control"), /max-age=900/);
  const j = await r.json();
  assert.deepEqual(j, { ok: true, at: "2026-12-24T00:15", cloudCover: 40, cloudLow: 30, cloudMid: 10,
    cloudHigh: 5, cloudBaseM: 1000, visibilityM: 18000, weatherCode: 2, isDay: false, precipitationMm: 0 });
  assert.equal(calls.length, 1);
  assert.match(calls[0], /api\.open-meteo\.com/);
  assert.match(calls[0], /latitude=32\.08&longitude=34\.78/);
  assert.doesNotMatch(calls[0], /32\.0849|34\.7812/, "exact location never leaves to the third party");
  for (const f of ["cloud_cover", "cloud_cover_low", "cloud_cover_mid", "cloud_cover_high",
    "visibility", "weather_code", "is_day", "precipitation"]) assert.ok(calls[0].includes(f), f);
  // נקודה אחרת באותו תא מעוגל: מטמון, בלי משיכת מקור שנייה
  const r2 = await handleApi(req("/api/weather?lat=32.0811&lon=34.7844", "10.1.0.2"), {}, { cache: null, fetcher: okFetcher(calls) });
  assert.equal((await r2.json()).ok, true);
  assert.equal(calls.length, 1, "same rounded cell is served from server cache");
});

test("weather: upstream failure is a quiet { ok: false }, never an error page", async () => {
  clearApiMemCache();
  const down = async () => ({ ok: false, status: 503, json: async () => ({}) });
  const r = await handleApi(req("/api/weather?lat=31.25&lon=34.79", "10.1.0.3"), {}, { cache: null, fetcher: down });
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), { ok: false });
  assert.match(r.headers.get("cache-control"), /no-store/);
  clearApiMemCache();
  const boom = async () => { throw new Error("timeout"); };
  const r2 = await handleApi(req("/api/weather?lat=31.26&lon=34.79", "10.1.0.3"), {}, { cache: null, fetcher: boom });
  assert.deepEqual(await r2.json(), { ok: false });
  clearApiMemCache();
  const junk = async () => ({ ok: true, status: 200, json: async () => ({ current: { cloud_cover: "x" } }) });
  const r3 = await handleApi(req("/api/weather?lat=31.27&lon=34.79", "10.1.0.3"), {}, { cache: null, fetcher: junk });
  assert.deepEqual(await r3.json(), { ok: false }, "missing cloud cover is not invented");
});

test("weather: invalid input is 400 without upstream, per-IP rate limit is 429", async () => {
  clearApiMemCache();
  const calls = [];
  for (const q of ["", "?lat=32", "?lat=91&lon=34", "?lat=32&lon=181", "?lat=x&lon=34"]) {
    const r = await handleApi(req("/api/weather" + q, "10.1.0.4"), {}, { cache: null, fetcher: okFetcher(calls) });
    assert.equal(r.status, 400, q);
    assert.equal((await r.json()).ok, false);
  }
  assert.equal(calls.length, 0, "validation before upstream spend");
  let last;
  for (let i = 0; i < 61; i++)
    last = await handleApi(req("/api/weather?lat=32.08&lon=34.78", "10.1.0.5"), {}, { cache: null, fetcher: okFetcher(calls) });
  assert.equal(last.status, 429);
  assert.equal((await last.json()).ok, false);
});

test("weather: global upstream budget denial is quiet and not cached as data", async () => {
  clearApiMemCache();
  const calls = [];
  const spent = [];
  const r = await handleApi(req("/api/weather?lat=33.01&lon=35.51", "10.1.0.6"), {},
    { cache: null, fetcher: okFetcher(calls), spend: async e => { spent.push(e); return false; } });
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), { ok: false });
  assert.equal(calls.length, 0, "budget gate runs before upstream");
  assert.deepEqual(spent[0].map(e => e[0]), ["weather-min", "weather-day"]);
});

test("weather parse: clamps percents, missing fields stay null, round2 is ~1 km", () => {
  assert.equal(round2(32.0849), 32.08);
  assert.equal(Object.is(round2(-0.001), -0), false);
  const w = parseCurrent({ cloud_cover: 140, cloud_cover_low: -5, visibility: -1, weather_code: 100, is_day: 2, precipitation: -0.5 });
  assert.equal(w.cloudCover, 100);
  assert.equal(w.cloudLow, 0);
  assert.equal(w.cloudMid, null);
  assert.equal(w.visibilityM, null);
  assert.equal(w.weatherCode, null);
  assert.equal(w.isDay, null);
  assert.equal(w.precipitationMm, null);
  assert.equal(w.cloudBaseM, null, "no low cloud / no dew point means no invented base");
  assert.equal(parseCurrent(null), null);
  assert.equal(parseCurrent({}), null);
});
