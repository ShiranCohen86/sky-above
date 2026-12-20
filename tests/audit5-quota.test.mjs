// ממצא 2 (סריקת ערב): תקציב פנימי 20,000 מול מכסת adsb.lol של 500–1,000/יום,
// מונה בחסר, groupCap מינימום 3 גם כשהתקציב נגמר, API ציבורי שורף quota.
import { test } from "node:test";
import assert from "node:assert/strict";
import { groupCap, healthOf, SOURCE_DAILY, sourceDailyFor } from "../lib/pushhub.mjs";
import { planes, planesCached, clearPlanesCache } from "../lib/flights.mjs";
import { handleApi } from "../lib/api.mjs";

const mem = seed => { const m = new Map(Object.entries(seed || {})); return { _m: m,
  get: async k => m.get(k), put: async (k, v) => m.set(k, v), delete: async k => m.delete(k),
  list: async ({ prefix }) => new Map([...m].filter(([k]) => k.startsWith(prefix))) }; };
const NOW = Date.parse("2026-12-20T10:00:00Z"), DAY = "2026-12-20";

test("daily budget matches the real adsb.lol quota, keyed or not", () => {
  assert.ok(SOURCE_DAILY <= 1000, `SOURCE_DAILY=${SOURCE_DAILY}`);
  assert.equal(sourceDailyFor(""), 450);
  assert.equal(sourceDailyFor("key"), 900);
  assert.equal(sourceDailyFor("key", "123"), 123); // env override של הבעלים
});

test("groupCap stops at zero when the budget is spent, never a floor of 3", async () => {
  const spent = mem({ metrics: { day: DAY, upstream: 900 } });
  assert.equal(await groupCap(spent, NOW, 900), 0);
  const over = mem({ metrics: { day: DAY, upstream: 5000 } });
  assert.equal(await groupCap(over, NOW, 900), 0);
  const fresh = mem({ metrics: { day: DAY, upstream: 0 } });
  assert.ok(await groupCap(fresh, NOW, 900) >= 1);
});

test("healthOf reports the effective daily budget, not a fantasy number", () => {
  const h = healthOf({ lastRunAt: NOW, upstream: 933, capHits: 2 }, NOW, 900);
  assert.deepEqual(h.sourceToday, { used: 933, daily: 900, slowedRuns: 2 });
});

test("planes() counts every upstream call, fallback counts double", async () => {
  const ok = async () => ({ ok: true, status: 200, headers: { get: () => null },
    json: async () => ({ ac: [{ hex: "abc123", lat: 32, lon: 34.8 }] }) });
  const d = await planes(32, 34.8, { fetcher: ok });
  assert.equal(d.calls, 2);
  clearPlanesCache();
  let n = 0;
  const failThenFallback = async url => { n++;
    if (String(url).includes("fallback")) return { ok: true, status: 200, headers: { get: () => null },
      json: async () => ({ ac: [{ hex: "abc123", lat: 32, lon: 34.8 }], sources: ["adsb.fi"], failed: [], now: NOW }) };
    return { ok: false, status: 403, headers: { get: () => null }, text: async () => "blocked" }; };
  const d2 = await planesCached(31.5, 34.5, { fetcher: failThenFallback, fallback: "https://fallback.example/api/planes", now: NOW });
  assert.equal(d2.via, "fallback");
  assert.equal(d2.calls, 4); // 2 ישירות שנכשלו + 2 דרך ה-fallback
  clearPlanesCache();
});

test("fallback request carries the shared secret only when configured", async () => {
  clearPlanesCache();
  let seen = null;
  const fetcher = async (url, opts) => {
    if (String(url).includes("fallback")) { seen = opts.headers; return { ok: true, status: 200,
      headers: { get: () => null }, json: async () => ({ ac: [], sources: ["adsb.fi"], failed: [], now: NOW }) }; }
    return { ok: false, status: 403, headers: { get: () => null }, text: async () => "x" }; };
  await planesCached(30.5, 34.5, { fetcher, fallback: "https://fallback.example/api/planes", fallbackKey: "s3cret", now: NOW });
  assert.equal(seen["x-sky-key"], "s3cret");
  clearPlanesCache();
});

test("public /api/planes rate is far below cell-rotation burn", async () => {
  clearPlanesCache();
  const fetcher = async () => ({ ok: true, status: 200, headers: { get: () => null },
    json: async () => ({ ac: [] }) });
  let last = null, limitedAt = 0;
  for (let i = 0; i < 200; i++) {
    const lat = 29 + (i % 40) * 0.11, lon = 34 + Math.floor(i / 40) * 0.11; // סיבוב תאים
    last = await handleApi(new Request(`https://x.example/api/planes?lat=${lat}&lon=${lon}`,
      { headers: { "cf-connecting-ip": "203.0.113.9" } }), {}, { cache: null, fetcher });
    if (last.status === 429) { limitedAt = i; break; }
  }
  assert.equal(last.status, 429);
  assert.ok(limitedAt > 0 && limitedAt <= 60, `limited at ${limitedAt}`);
  clearPlanesCache();
});
