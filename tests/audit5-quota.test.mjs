// ממצא 2 (סריקת ערב): תקציב פנימי 20,000 מול מכסת adsb.lol של 500–1,000/יום,
// מונה בחסר, groupCap מינימום 3 גם כשהתקציב נגמר, API ציבורי שורף quota.
import { test } from "node:test";
import assert from "node:assert/strict";
import { groupCap, healthOf, run, pacingFor, SOURCE_DAILY, sourceDailyFor } from "../lib/pushhub.mjs";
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
  // בלי רצפה: 900 תקציב, 840 דקות נותרו, 2 לקבוצה = 0.54 קבוצות לדקה,
  // אז cap=0 בדקה הזו והסלוט הבא בעוד ~1.9 דקות (לא קבוצה כל דקה)
  assert.equal(await groupCap(fresh, NOW, 900), 0);
  const pacing = pacingFor({ used: 0, daily: 900, now: NOW, callsPerGroup: 2 });
  assert.ok(Math.abs(pacing.slotIntervalMin - 840 * 2 / 900) < 0.01);
  assert.equal(pacing.stopped, false);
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

const subAt = (lat, lon, extra = {}) => ({ endpoint: "https://fcm.googleapis.com/fcm/send/x",
  keys: { p256dh: "k", auth: "a" }, lat, lon, alerts: ["over"], lead: 3, near: 5,
  lang: "he", quiet: false, updated: NOW, ...extra });

test("pacing spreads a 450 budget with fallback over the whole day, not the morning", async () => {
  // שחזור החסם: רצפת קבוצה־לדקה ב-4 קריאות שרפה 450 תוך ~112 דקות.
  // עכשיו: סריקה כל ~12.8 דקות, תקציב נשאר גם לערב, ולא עוברים את 450.
  const start = Date.parse("2026-12-20T00:00:00Z");
  const s = mem({ "sub:a": { ...subAt(32, 34.8), updated: start } });
  const scanHours = [];
  let usedAt8 = null, last = null;
  for (let min = 0; min < 1440; min++) {
    const now = start + min * 60000;
    const r = await run(s, async () => { const out = []; out.calls = 4; return out; },
      async () => 201, now, null, null, 45, { daily: 450, callsPerGroup: 4 });
    if (r.fetchOk) scanHours.push(Math.floor(min / 60));
    if (min === 8 * 60) usedAt8 = (await s.get("metrics")).upstream;
    last = r;
  }
  const used = (await s.get("metrics")).upstream;
  assert.ok(used <= 450, `used=${used}`);
  assert.ok(scanHours.length >= 100 && scanHours.length <= 113, `scans=${scanHours.length}`);
  assert.ok(usedAt8 <= 170, `used by 08:00=${usedAt8} (morning must not burn the day)`);
  for (let h = 0; h < 24; h++) assert.ok(scanHours.includes(h), `no scan in hour ${h}`);
  // בסוף היום התקציב מנוצל כמעט כולו (עצירה רק בדקות האחרונות, לא בבוקר)
  assert.ok(used >= 440, `used=${used}`);
  assert.ok(last.scanState === "slowed" || last.scanState === "stopped");
});

test("pacing interval follows remaining budget, minutes and calls per group", () => {
  const midnight = Date.parse("2026-12-20T00:00:00Z");
  const p450 = pacingFor({ used: 0, daily: 450, now: midnight, callsPerGroup: 4 });
  assert.ok(Math.abs(p450.slotIntervalMin - 12.8) < 0.01); // 1440*4/450
  const p900 = pacingFor({ used: 0, daily: 900, now: midnight, callsPerGroup: 2 });
  assert.ok(Math.abs(p900.slotIntervalMin - 3.2) < 0.01); // 1440*2/900
  // חצי תקציב נשרף עד הצהריים: המרווח מתארך בהתאם, לא ממשיך בקצב הבוקר
  const noon = pacingFor({ used: 400, daily: 450, now: NOW + 2 * 3600000, callsPerGroup: 4 });
  assert.ok(noon.slotIntervalMin > 40, `slot=${noon.slotIntervalMin}`);
  assert.equal(pacingFor({ used: 449, daily: 450, now: midnight, callsPerGroup: 4 }).stopped, true);
});

test("failed upstream and fallback attempts are counted, not only successes", async () => {
  // fallback נכשל (500) אחרי שני מקורות שנכשלו: 2+2 קריאות נספרות
  clearPlanesCache();
  const failAll = async url => String(url).includes("fallback")
    ? { ok: false, status: 500, headers: { get: () => null }, text: async () => "down" }
    : { ok: false, status: 403, headers: { get: () => null }, text: async () => "blocked" };
  const d = await planesCached(29.5, 34.5, { fetcher: failAll, fallback: "https://fallback.example/api/planes", now: NOW });
  assert.equal(d.sources.length, 0);
  assert.equal(d.calls, 4);
  clearPlanesCache();
  // run(): fetchPlanes זורק עם calls=4 (כמו ה-Worker) והמונה היומי גדל ב-4
  const s = mem({ "sub:a": subAt(32, 34.8) });
  const r = await run(s, async () => { const e = new Error("no source"); e.calls = 4; throw e; },
    async () => 201, NOW, null, null, 45, { daily: 450, callsPerGroup: 4 });
  assert.equal(r.fetchFail, 1);
  assert.equal(r.upstream, 4);
  assert.equal((await s.get("metrics")).upstream, 4);
  // כשל בלי calls מפורש: מניחים 2 קריאות מקור שניסו, לא 0
  const s2 = mem({ "sub:a": subAt(32, 34.8) });
  const r2 = await run(s2, async () => { throw new Error("down"); }, async () => 201, NOW);
  assert.equal(r2.upstream, 2);
});

test("health is not green when cap is 0 / the scan stopped, and slowed is visible", async () => {
  // תקציב נגמר: cap=0, לא סורקים, health אדום עם scanState stopped
  const s = mem({ "sub:a": subAt(32, 34.8), metrics: { day: DAY, upstream: 450 } });
  let fetches = 0;
  const r = await run(s, async () => { fetches++; return []; }, async () => 201, NOW,
    null, null, 45, { daily: 450, callsPerGroup: 4 });
  assert.equal(fetches, 0);
  assert.equal(r.cap, 0);
  assert.equal(r.scanState, "stopped");
  const h = healthOf(await s.get("metrics"), NOW + 1000, 450);
  assert.equal(h.ok, false);
  assert.equal(h.scanState, "stopped");
  assert.equal(h.pushState, "source-stopped");
  // cap=0 ישיר במדדים גם הוא לא ירוק
  const hCap0 = healthOf({ lastRunAt: NOW, live: 1, cap: 0, upstream: 10 }, NOW, 450);
  assert.equal(hCap0.ok, false);
  assert.equal(hCap0.scanState, "stopped");
  // מואט: degraded גלוי עם מרווח, לא ירוק שקט
  const hSlow = healthOf({ lastRunAt: NOW, lastOkFetchAt: NOW, live: 1, upstream: 10,
    scanState: "slowed", scanIntervalMin: 12.8, slotIntervalMin: 12.8, nextScanAt: NOW + 600000 }, NOW, 450);
  assert.equal(hSlow.scanState, "slowed");
  assert.equal(hSlow.degraded, true);
  assert.equal(hSlow.pushState, "degraded");
  assert.equal(hSlow.scanIntervalMin, 12.8);
  assert.equal(hSlow.nextScanInSec, 600);
});

test("fair rotation with priority: urgent group first, nobody starves", async () => {
  const s = mem({
    "sub:a": subAt(32, 34.8), // קבוצה רגילה
    "sub:b": { ...subAt(31, 35), endpoint: "https://fcm.googleapis.com/fcm/send/y", alerts: ["sos"] },
    "sub:c": { ...subAt(33, 35.5), endpoint: "https://fcm.googleapis.com/fcm/send/z" },
  });
  const seen = [];
  for (let i = 0; i < 3; i++)
    await run(s, async (la, lo) => { seen.push(la + "," + lo); return []; },
      async () => 201, NOW + i * 60000, null, null, 45, { groupCap: 1 });
  assert.equal(new Set(seen).size, 3); // כל הקבוצות נסרקו בתור
  // הדחופה (sos, תא 30.90,35.10) נסרקה ראשונה
  assert.equal(seen[0], "30.90,35.10");
});
