// OPS-do-writes: כמה כתיבות ל-Durable Object עולה משיכת מטוסים, בלי להחליש את התקרות
import test from "node:test";
import assert from "node:assert/strict";
import { handleApi, clearApiMemCache } from "../lib/api.mjs";
import { clearPlanesCache } from "../lib/flights.mjs";
import { spendGlobal, crossedOf, budgetNotice, budgetUsed } from "../lib/budget.mjs";

const store = () => { const m = new Map(), s = { puts: 0, m, get: async k => structuredClone(m.get(k)), put: async (k, v) => { s.puts++; m.set(k, structuredClone(v)); } }; return s; };
const NOW = 1_800_000_000_000, DAY = 86400000;

// כל קצב מתחיל ביום אחר: מגבלת הקצב לכתובת נשמרת בזיכרון, ושעון שחוזר אחורה היה חוסם את הריצה השנייה
for (const [pace, max, start] of [[15, 240, NOW], [5, 288, NOW + DAY]]) test(`OPS-do-writes: an hour of one open app writes at most twice per upstream fetch, every ${pace}s`, async t => {
  t.mock.timers.enable({ apis: ["Date"], now: start });
  clearApiMemCache(); clearPlanesCache();
  const s = store(); let up = 0, fly = 0;
  // המצב בייצור: fi ישיר נחסם והמשיכה עוברת דרך יציאת הגיבוי, ו-FlyItaly פעיל
  const fetcher = async u => {
    const h = new URL(u).hostname;
    if (h === "opendata.adsb.fi") return new Response("", { status: 403 });
    if (h === "fallback.example") { up++; return Response.json({ ac: [], sources: ["adsb.fi"], failed: [], now: Date.now(), calls: 1, fiCalls: 1 }); }
    fly++; return Response.json({ ac: [] });
  };
  const env = { PLANES_API: "https://fallback.example/api/planes", FLYITALYADSB_API_KEY: "k" };
  for (let sec = 0; sec < 3600; sec += pace) {
    t.mock.timers.tick(pace * 1000);
    const r = await handleApi(new Request("https://x.dev/api/planes?lat=32.08&lon=34.78", { headers: { "cf-connecting-ip": "1.1.1.1" } }), env, { cache: null, fetcher, spend: e => spendGlobal(s, e) });
    assert.equal(r.status, 200);
  }
  assert.ok(up >= 100 && fly >= 100, `the test really fetched from both sources (${up}, ${fly})`);
  assert.ok(s.puts <= up * 2 && s.puts <= max, `${s.puts} writes for ${up} fetches`);
});

test("OPS-do-writes: one spend is one write, and a refused one writes nothing", async () => {
  const s = store(), e = [["x-min", 1, 2, 60000], ["x-chars", 40, 1000, 60000], ["x-day", 1, 9, DAY]];
  assert.equal(await spendGlobal(s, e, NOW), true); assert.equal(s.puts, 1);
  assert.equal(await spendGlobal(s, e, NOW), true); assert.equal(s.puts, 2);
  assert.equal(await spendGlobal(s, e, NOW), false); assert.equal(s.puts, 2);
});

test("OPS-do-writes: caps of different features don't touch each other, also in parallel", async () => {
  const s = store(), rs = await Promise.all(Array.from({ length: 20 }, (_, i) => spendGlobal(s, [[i % 2 ? "a-min" : "b-min", 1, i % 2 ? 3 : 7, 60000]], NOW)));
  assert.equal(rs.filter((r, i) => r && i % 2).length, 3);
  assert.equal(rs.filter((r, i) => r && !(i % 2)).length, 7);
});

test("OPS-do-writes: counts survive a restart, and each window ends on its own", async () => {
  const s = store();
  assert.equal(await spendGlobal(s, [["r-min", 1, 1, 60000], ["r-day", 1, 2, DAY]], NOW), true);
  const again = store(); for (const [k, v] of s.m) again.m.set(k, v); // אובייקט אחסון חדש = הזיכרון נמחק
  assert.equal(await spendGlobal(again, [["r-min", 1, 1, 60000]], NOW + 1000), false, "minute cap kept");
  assert.equal(await spendGlobal(again, [["r-min", 1, 1, 60000], ["r-day", 1, 2, DAY]], NOW + 61000), true, "only the minute reset");
  assert.equal(await spendGlobal(again, [["r-day", 1, 2, DAY]], NOW + 122000), false, "day cap kept");
  assert.equal(await spendGlobal(again, [["r-day", 1, 2, DAY]], NOW + DAY), true, "day reset");
});

test("OPS-do-writes: a day count from the old format still counts after the update", async () => {
  const s = store(); s.m.set("gb:old-day", { n: 5, at: NOW - 1000 });
  assert.equal(await spendGlobal(s, [["old-day", 1, 5, DAY]], NOW), false);
  assert.equal(await spendGlobal(s, [["old-day", 1, 6, DAY]], NOW), true);
  assert.equal(await spendGlobal(s, [["old-day", 1, 6, DAY]], NOW), false, "the old row is not read again");
});

test("OPS-do-writes: a failed write or a damaged record never opens a cap", async () => {
  const s = store(), put = s.put; s.put = async () => { throw new Error("quota"); };
  await assert.rejects(spendGlobal(s, [["f-day", 1, 1, DAY]], NOW));
  s.put = put;
  assert.equal(await spendGlobal(s, [["f-day", 1, 1, DAY]], NOW), true, "the queue goes on after a failure");
  for (const bad of ["x", null, 7, { "f-day": "y" }, { "f-day": { n: "z", at: NOW } }]) {
    const d = store(); d.m.set("gb", bad);
    assert.equal(await spendGlobal(d, [["f-day", 1, 1, DAY]], NOW), true);
    assert.equal(await spendGlobal(d, [["f-day", 1, 1, DAY]], NOW), false);
  }
});

test("SRC-weather guard: the admin hears at 50, 70, 85 and 100 percent, once each per window, and a failing notice never blocks the spend", async () => {
  const m = new Map(), s = { get: async k => m.get(k), put: async (k, v) => { m.set(k, v); } }, got = [], T = Date.UTC(2027, 0, 1);
  const one = (now = T) => spendGlobal(s, [["weather-min", 2, 1e6, 60000], ["weather-day", 2, 200, 864e5]], now, x => { got.push(x.at); throw new Error("no device"); });
  for (let i = 0; i < 100; i++) assert.equal(await one(), true);
  assert.deepEqual(got, [50, 70, 85, 100]); assert.equal(await budgetUsed(s, "weather-day", 864e5, T), 200);
  assert.equal(await one(), false, "over the limit: refused"); assert.equal(got.length, 4, "and silent");
  assert.equal(await budgetUsed(s, "weather-day", 864e5, T + 864e5), 0); assert.equal(await one(T + 864e5), true); assert.equal(got.length, 4, "a new window starts from zero");
  assert.equal(crossedOf("fly-day", 0, 200, 200), null, "only what is watched"); assert.equal(crossedOf("weather-day", 196, 198, 199).at, 100, "a limit that does not divide evenly"); assert.equal(crossedOf("weather-day", 194, 196, 199), null); assert.equal(crossedOf("weather-day", 0, 90, 100).at, 100); assert.equal(crossedOf("weather-day", 168, 180, 200).at, 85, "a jump reports the highest only");
  assert.match(budgetNotice({ key: "weather-day", at: 70, used: 5600, limit: 8000 }).body, /5,600 מתוך 8,000/); assert.match(budgetNotice({ key: "weather-day", at: 100, used: 8000, limit: 8000 }).title, /נעצר/);
});
