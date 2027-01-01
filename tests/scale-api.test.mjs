// סקייל (2026-12-21): פגיעת מטמון לא שורפת תקציב גלובלי, וסיבוב תאים כן נעצר.
// לפני התיקון התקרה הגלובלית (90/דקה ל-isolate) נבדקה לפני המטמון, אז
// המשתמש הפתוח ה-13 בערך (7.5 בקשות/דקה) קיבל 429 גם על תשובה מהמטמון.
import "./open-sources.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { handleApi, clearApiMemCache } from "../lib/api.mjs";
import { clearPlanesCache, snapCell } from "../lib/flights.mjs";

const req = (path, ip) => new Request("https://sky-above.shiranc86.workers.dev" + path,
  { headers: { "cf-connecting-ip": ip, origin: "https://sky-above.shiranc86.workers.dev" } });
const plane = { hex: "abc123", flight: "ELY1", t: "B738", lat: 32.05, lon: 34.8, alt_baro: 10000, gs: 400, track: 90, seen_pos: 1 };
const memCache = () => {
  const m = new Map();
  return { map: m, match: async k => m.get(k)?.clone(), put: async (k, r) => { m.set(k, r); } };
};

test("scale: 150 cache hits in one cell all succeed, one upstream fetch", async () => {
  clearPlanesCache();
  let calls = 0;
  const fetcher = async () => { calls++; return { ok: true, status: 200, headers: { get: () => null },
    json: async () => ({ ac: [plane] }), text: async () => "" }; };
  const cache = memCache();
  for (let i = 0; i < 150; i++) {
    const r = await handleApi(req("/api/planes?lat=32.04&lon=34.84", "10.1.0." + (i % 250)), {}, { cache, fetcher });
    assert.equal(r.status, 200, "request " + i + " served, not rate-limited by cache hits");
  }
  assert.equal(calls, 1, "one upstream fetch for the whole cell");
});

test("scale: without Cache API (workers.dev) memory cache still serves 150 hits", async () => {
  clearPlanesCache(); clearApiMemCache();
  let calls = 0;
  const fetcher = async () => { calls++; return { ok: true, status: 200, headers: { get: () => null },
    json: async () => ({ ac: [plane] }), text: async () => "" }; };
  for (let i = 0; i < 150; i++) {
    const r = await handleApi(req("/api/planes?lat=31.54&lon=34.84", "10.3.0." + (i % 250)), {}, { cache: null, fetcher });
    assert.equal(r.status, 200, "request " + i + " served from isolate memory, not rate-limited");
  }
  assert.equal(calls, 1, "one upstream fetch without Cache API");
  clearApiMemCache();
});

test("scale: long-TTL route entries cannot evict planes from the memory cache", async () => {
  clearPlanesCache(); clearApiMemCache();
  let routeCalls = 0, planeCalls = 0;
  const fetcher = async url => {
    if (String(url).includes("adsbdb")) { routeCalls++; return { ok: true, status: 200, headers: { get: () => null },
      json: async () => ({ response: { flightroute: { airline: { name: "El Al" },
        origin: { iata_code: "TLV", municipality: "Tel Aviv" }, destination: { iata_code: "JFK", municipality: "New York" } } } }), text: async () => "" }; }
    planeCalls++; return { ok: true, status: 200, headers: { get: () => null },
      json: async () => ({ ac: [plane] }), text: async () => "" };
  };
  for (let i = 0; i < 500; i++)
    await handleApi(req("/api/route?call=ELY" + (1000 + i), "10.4." + (i >> 8) + "." + (i & 255)), {}, { cache: null, fetcher });
  assert.equal(routeCalls, 500);
  for (let i = 0; i < 20; i++) {
    const r = await handleApi(req("/api/planes?lat=31.54&lon=34.84", "10.5.0." + i), {}, { cache: null, fetcher });
    assert.equal(r.status, 200);
  }
  assert.equal(planeCalls, 1, "planes cell cached despite a full route cache (LRU eviction)");
  clearApiMemCache();
});

test("scale: snapCell shares a 0.1-degree cell", () => {
  assert.equal(snapCell(32.04), "32.00");
  assert.equal(snapCell(32.01), "32.00");
  assert.equal(snapCell(34.84), "34.80");
});

test("scale: rotating distinct cells still hits the global miss cap", async () => {
  clearPlanesCache();
  const fetcher = async () => ({ ok: true, status: 200, headers: { get: () => null },
    json: async () => ({ ac: [plane] }), text: async () => "" });
  let ok = 0, limited = 0;
  for (let i = 0; i < 120; i++) {
    const lat = (10 + i * 0.1).toFixed(2); // תא חדש בכל בקשה = משיכת מקור חדשה
    const r = await handleApi(req(`/api/planes?lat=${lat}&lon=34.80`, "10.2.0." + (i % 250)), {}, { cache: memCache(), fetcher });
    if (r.status === 200) ok++; else if (r.status === 429) limited++;
  }
  assert.ok(limited > 0, "cell rotation is stopped by the global miss cap");
  assert.ok(ok <= 90, "upstream-producing misses stay within the global cap, got " + ok);
});
