// ממצא 2 (סריקת ערב) + סבב תיקון: המכסה היומית 450/900 היא של adsb.lol בלבד.
// adsb.fi (קצב בלבד, בלי מכסה יומית) סורק כל קבוצה כל דקה, ישירות או דרך
// ה-fallback (src=fi); adsb.lol הוא העשרה/חילוץ בסלוט מתוקצב (~3.2 דקות
// בלי מפתח, ~1.6 עם), וכל קריאת lol נספרת, גם כשל. API ציבורי = fi-בלבד.
import { test } from "node:test";
import assert from "node:assert/strict";
import { groupCap, groupOf, healthOf, run, pacingFor, SOURCE_DAILY, sourceDailyFor } from "../lib/pushhub.mjs";
import { planes, planesCached, clearPlanesCache } from "../lib/flights.mjs";
import { handleApi } from "../lib/api.mjs";
import { GET as fallbackGET, sourcesForSrc } from "../api/planes.mjs";

const mem = seed => { const m = new Map(Object.entries(seed || {})); return { _m: m,
  get: async k => m.get(k), put: async (k, v) => m.set(k, v), delete: async k => m.delete(k),
  list: async ({ prefix }) => new Map([...m].filter(([k]) => k.startsWith(prefix))) }; };
const NOW = Date.parse("2026-12-20T10:00:00Z"), DAY = "2026-12-20";
const okRes = (body = { ac: [] }) => ({ ok: true, status: 200, headers: { get: () => null },
  json: async () => body, text: async () => "" });
const failRes = (status = 403) => ({ ok: false, status, headers: { get: () => null },
  json: async () => ({}), text: async () => "blocked" });
const subAt = (lat, lon, extra = {}) => ({ endpoint: "https://fcm.googleapis.com/fcm/send/x",
  keys: { p256dh: "k", auth: "a" }, lat, lon, alerts: ["over"], lead: 3, near: 5,
  lang: "he", quiet: false, updated: NOW, ...extra });
// fetchPlanes מדומה שמכבד את בחירת המקורות ומדווח ספירה כנה לפי מקור
const fakePlanes = ({ fiOk = true, lolOk = true, seen = null } = {}) => async (la, lo, want = {}) => {
  const sources = want.sources || ["adsb.fi"];
  if (seen) seen.push({ la, lo, sources: [...sources], rescue: !!want.rescue, enrich: !!want.enrich });
  const out = [];
  out.sources = sources.filter(n => n === "adsb.fi" ? fiOk : lolOk);
  out.fiCalls = sources.includes("adsb.fi") ? 1 : 0;
  out.lolCalls = sources.includes("adsb.lol") ? 1 : 0;
  if (!out.sources.length) {
    const e = new Error("no source"); e.fiCalls = out.fiCalls; e.lolCalls = out.lolCalls; throw e;
  }
  return out;
};

test("daily budget matches the real adsb.lol quota, keyed or not", () => {
  assert.ok(SOURCE_DAILY <= 1000, `SOURCE_DAILY=${SOURCE_DAILY}`);
  assert.equal(sourceDailyFor(""), 450);
  assert.equal(sourceDailyFor("key"), 900);
  assert.equal(sourceDailyFor("key", "123"), 123); // env override של הבעלים
});

test("groupCap is the lol slot cap only: 0 when spent, fi scanning is not capped by it", async () => {
  const spent = mem({ metrics: { day: DAY, upstream: 450 } });
  assert.equal(await groupCap(spent, NOW, 450), 0);
  const over = mem({ metrics: { day: DAY, upstream: 5000 } });
  assert.equal(await groupCap(over, NOW, 450), 0);
  // 10:00 UTC, 450 lol על 840 דקות = סלוט כל ~1.87 דקות, אז cap=0 בדקה הזו
  const fresh = mem({ metrics: { day: DAY, upstream: 0 } });
  assert.equal(await groupCap(fresh, NOW, 450), 0);
  const pacing = pacingFor({ used: 0, daily: 450, now: NOW });
  assert.ok(Math.abs(pacing.slotIntervalMin - 840 / 450) < 0.01);
  assert.equal(pacing.stopped, false);
  // אבל הסריקה עצמה לא עוצרת: fi סורק גם כשתקציב ה-lol נגמר לגמרי
  const s = mem({ "sub:a": subAt(32, 34.8), metrics: { day: DAY, upstream: 450 } });
  const seen = [];
  const r = await run(s, fakePlanes({ seen }), async () => 201, NOW, null, null, 45, { daily: 450 });
  assert.equal(r.fetchOk, 1);
  assert.equal(r.scanState, "ok");
  assert.deepEqual(seen[0].sources, ["adsb.fi"]); // בלי lol כשהתקציב נגמר
  assert.equal(r.upstream, 0);
});

test("healthOf reports the lol budget, and lol spent with fi working is not stopped", () => {
  const h = healthOf({ lastRunAt: NOW, upstream: 933, capHits: 2 }, NOW, 900);
  assert.deepEqual(h.sourceToday, { used: 933, daily: 900, slowedRuns: 2 });
  const fiOk = healthOf({ lastRunAt: NOW, lastOkFetchAt: NOW, live: 1, upstream: 450,
    scanState: "ok", scanIntervalMin: 1, slotIntervalMin: 3.2, lolIntervalMin: 3.2 }, NOW, 450);
  assert.equal(fiOk.ok, true);
  assert.equal(fiOk.scanState, "ok");
  assert.equal(fiOk.scanIntervalMin, 1);
  assert.equal(fiOk.lolIntervalMin, 3.2);
});

test("planes() source selection is end-to-end and counting is per source", async () => {
  const urls = [];
  const fetcher = async url => { urls.push(String(url)); return okRes({ ac: [{ hex: "abc123", lat: 32, lon: 34.8 }] }); };
  const fiOnly = await planes(32, 34.8, { fetcher, sources: ["adsb.fi"] });
  assert.deepEqual(fiOnly.sources, ["adsb.fi"]);
  assert.equal(fiOnly.calls, 1); assert.equal(fiOnly.fiCalls, 1); assert.equal(fiOnly.lolCalls, 0);
  assert.ok(urls.every(u => u.includes("adsb.fi")), "fi-only never touches adsb.lol");
  urls.length = 0;
  const lolOnly = await planes(32, 34.8, { fetcher, sources: ["adsb.lol"] });
  assert.equal(lolOnly.lolCalls, 1); assert.equal(lolOnly.fiCalls, 0);
  assert.ok(urls.every(u => u.includes("adsb.lol")));
  const both = await planes(32, 34.8, { fetcher });
  assert.equal(both.calls, 2); assert.equal(both.fiCalls, 1); assert.equal(both.lolCalls, 1);
  // רשימת מקורות ריקה/לא מוכרת לא "מתקנת" את עצמה לשני המקורות ומפתיעה ב-lol
  urls.length = 0;
  const none = await planes(32, 34.8, { fetcher, sources: ["nope"] });
  assert.deepEqual(none.sources, []); assert.equal(none.lolCalls, 0); assert.equal(urls.length, 0);
});

test("fi-only scan goes through fallback with src=fi and never touches lol", async () => {
  clearPlanesCache();
  const urls = [];
  const fetcher = async url => { urls.push(String(url));
    if (String(url).includes("fallback.example"))
      return okRes({ ac: [{ hex: "abc123", lat: 32, lon: 34.8 }], sources: ["adsb.fi"], failed: [], now: NOW, calls: 1, fiCalls: 1, lolCalls: 0 });
    return failRes(403); // fi ישיר מה-Worker חסום, כמו בדגימות
  };
  const d = await planesCached(31.5, 34.5, { fetcher, sources: ["adsb.fi"],
    fallback: "https://fallback.example/api/planes", now: NOW });
  assert.equal(d.via, "fallback");
  assert.deepEqual(d.sources, ["adsb.fi"]);
  assert.equal(d.lolCalls, 0);
  assert.equal(d.fiCalls, 2); // fi ישיר שנכשל + fi דרך fallback
  assert.ok(urls.some(u => u.includes("fallback.example") && u.includes("src=fi")), urls.join(" "));
  assert.ok(!urls.some(u => u.includes("adsb.lol")), "lol untouched direct and fallback");
  // פגיעת מטמון לא נספרת שוב ולא מושכת שוב
  const before = urls.length;
  const hit = await planesCached(31.5, 34.5, { fetcher, sources: ["adsb.fi"],
    fallback: "https://fallback.example/api/planes", now: NOW + 4000 }); // נתון ישן נשמר לפחות 5 שניות (סקירה 23.12, ממצא 5)
  assert.equal(hit.cached, true);
  assert.equal(hit.calls, 0); assert.equal(hit.fiCalls, 0); assert.equal(hit.lolCalls, 0);
  assert.equal(urls.length, before);
  clearPlanesCache();
});

test("fallback secret header only when configured, src follows the missing source", async () => {
  clearPlanesCache();
  let seen = null, fbUrl = "";
  const fetcher = async (url, opts) => {
    if (String(url).includes("fallback")) { seen = opts.headers; fbUrl = String(url);
      return okRes({ ac: [], sources: ["adsb.lol"], failed: [], now: NOW, calls: 1, fiCalls: 0, lolCalls: 1 }); }
    return failRes(403);
  };
  // העשרה: fi הצליח? לא — כאן שניהם נכשלים ישירות, ה-fallback מבקש את שניהם
  const d = await planesCached(30.5, 34.5, { fetcher, sources: ["adsb.fi", "adsb.lol"],
    fallback: "https://fallback.example/api/planes", fallbackKey: "s3cret", now: NOW });
  assert.equal(seen["x-sky-key"], "s3cret");
  assert.ok(fbUrl.includes("src=both"), fbUrl);
  assert.equal(d.lolCalls, 2); // lol ישיר שנכשל + lol דרך fallback, שניהם במכסה
  clearPlanesCache();
});

test("cache is keyed by source selection and shared fetches count once", async () => {
  clearPlanesCache();
  let n = 0;
  const fetcher = async () => { n++; await new Promise(r => setTimeout(r, 20)); return okRes({ ac: [] }); };
  const [a, b] = await Promise.all([
    planesCached(32.05, 34.8, { fetcher, sources: ["adsb.fi"], now: NOW }),
    planesCached(32.05, 34.8, { fetcher, sources: ["adsb.fi"], now: NOW })
  ]);
  assert.equal(n, 1, "one shared fetch");
  assert.equal(a.calls + b.calls, 1, "counted once, not per caller");
  // אותו תא, בחירת מקורות אחרת = משיכה אחרת (fi-בלבד לא מוגש כהעשרה)
  const c = await planesCached(32.05, 34.8, { fetcher, sources: ["adsb.fi", "adsb.lol"], now: NOW + 1000 });
  assert.equal(n, 3);
  assert.equal(c.lolCalls, 1);
  clearPlanesCache();
  // בלם כשל: ניסיון חוזר מיידי לא מושך ולא נספר שוב
  let dead = 0;
  const down = async () => { dead++; return failRes(503); };
  const f1 = await planesCached(29.5, 34.5, { fetcher: down, sources: ["adsb.fi"], now: NOW });
  assert.equal(f1.fiCalls, 1);
  const f2 = await planesCached(29.5, 34.5, { fetcher: down, sources: ["adsb.fi"], now: NOW + 2000 });
  assert.equal(dead, 1);
  assert.equal(f2.calls, 0);
  clearPlanesCache();
});

test("fallback endpoint honors src: default fi-only, lol only when asked", async () => {
  assert.deepEqual(sourcesForSrc(null), ["adsb.fi"]);
  assert.deepEqual(sourcesForSrc("fi"), ["adsb.fi"]);
  assert.deepEqual(sourcesForSrc("lol"), ["adsb.lol"]);
  assert.deepEqual(sourcesForSrc("both"), ["adsb.fi", "adsb.lol"]);
  const realFetch = globalThis.fetch, urls = [];
  globalThis.fetch = async url => { urls.push(String(url)); return okRes({ ac: [] }); };
  try {
    const get = (q, ip) => fallbackGET(new Request(`https://fallback.example/api/planes?${q}`,
      { headers: { "cf-connecting-ip": ip } }));
    let r = await get("lat=32&lon=34.8", "198.51.100.1");
    assert.equal(r.status, 200);
    assert.equal((await r.json()).lolCalls, 0);
    assert.ok(urls.every(u => u.includes("adsb.fi")), "no src = fi only, lol untouched");
    urls.length = 0;
    r = await get("lat=32&lon=34.8&src=lol", "198.51.100.2");
    assert.equal((await r.json()).lolCalls, 1);
    assert.ok(urls.every(u => u.includes("adsb.lol")));
  } finally { globalThis.fetch = realFetch; }
});

test("public /api/planes is fi-only by default and rate-limited against cell rotation", async () => {
  clearPlanesCache();
  const urls = [];
  const fetcher = async url => { urls.push(String(url)); return okRes({ ac: [] }); };
  const r = await handleApi(new Request("https://x.example/api/planes?lat=32.05&lon=34.8",
    { headers: { "cf-connecting-ip": "203.0.113.8" } }), { ADSB_LOL_API_KEY: "k" }, { cache: null, fetcher });
  assert.equal(r.status, 200);
  const j = await r.json();
  assert.deepEqual(j.sources, ["adsb.fi"]);
  assert.equal(j.lolCalls, 0);
  assert.ok(!urls.some(u => u.includes("adsb.lol")), "public API never burns lol, key or not");
  clearPlanesCache();
  let last = null, limitedAt = 0;
  for (let i = 0; i < 200; i++) {
    const lat = 29 + (i % 40) * 0.11, lon = 34 + Math.floor(i / 40) * 0.11; // סיבוב תאים
    last = await handleApi(new Request(`https://x.example/api/planes?lat=${lat}&lon=${lon}`,
      { headers: { "cf-connecting-ip": "203.0.113.9" } }), {}, { cache: null, fetcher });
    if (last.status === 429) { limitedAt = i; break; }
  }
  assert.equal(last.status, 429);
  assert.ok(limitedAt > 0 && limitedAt <= 95, `limited at ${limitedAt}`);
  clearPlanesCache();
});

test("full day: fi every minute for every group, lol enrichment within 450", async () => {
  // שחזור החסם המקורי: pacing על כל המקורות סרק קבוצה כל ~12.8 דקות.
  // עכשיו fi כל דקה לכל קבוצה, ו-lol סלוט אחד כל ~3.2 דקות ברוטציה.
  const start = Date.parse("2026-12-20T00:00:00Z");
  const s = mem({
    "sub:a": { ...subAt(32, 34.8), updated: start },
    "sub:b": { ...subAt(31, 35), endpoint: "https://fcm.googleapis.com/fcm/send/y", updated: start },
    "sub:c": { ...subAt(33, 35.5), endpoint: "https://fcm.googleapis.com/fcm/send/z", updated: start }
  });
  const seen = [], lolMins = [], lolByGroup = {};
  let fiCalls = 0, lolCalls = 0, okRuns = 0;
  for (let min = 0; min < 1440; min++) {
    const now = start + min * 60000, before = seen.length;
    const r = await run(s, fakePlanes({ seen }), async () => 201, now, null, null, 45, { daily: 450 });
    const thisMin = seen.slice(before);
    assert.equal(thisMin.length, 3, `minute ${min}: every group scanned`);
    assert.ok(thisMin.every(x => x.sources.includes("adsb.fi")), `minute ${min}: fi for every group`);
    fiCalls += r.fiCalls; lolCalls += r.lolCalls;
    if (r.lolCalls) lolMins.push(min);
    for (const x of thisMin) if (x.sources.includes("adsb.lol"))
      lolByGroup[x.la + "," + x.lo] = (lolByGroup[x.la + "," + x.lo] || 0) + 1;
    if (r.fetchOk === 3 && r.scanState === "ok") okRuns++;
    assert.ok(r.sourceUsed <= 450, `minute ${min}: lol budget exceeded`);
  }
  assert.equal(fiCalls, 4320); // 3 קבוצות × 1440 דקות
  // רזרבת חילוץ (ממצא 6): העשרה לא שורפת את כל התקציב, אבל כמעט כולו
  // מנוצל עד סוף היום כשהרזרבה דועכת. לעולם לא מעל 450.
  assert.ok(lolCalls >= 445 && lolCalls <= 450, `lolCalls=${lolCalls}`);
  assert.equal((await s.get("metrics")).upstream, lolCalls);
  assert.equal((await s.get("metrics")).fiUpstream, 4320);
  assert.equal(okRuns, 1440);
  const gaps = lolMins.slice(1).map((m, i) => m - lolMins[i]);
  const avgGap = gaps.reduce((a, b) => a + b, 0) / gaps.length;
  assert.ok(Math.abs(avgGap - 3.2) < 0.05, `lol slot avg ${avgGap} min`);
  assert.ok(Math.max(...gaps) <= 4, "lol slots spread over the day, not burned in the morning");
  for (const g in lolByGroup) assert.ok(lolByGroup[g] >= 140, `group ${g} enriched ${lolByGroup[g]} times`);
  assert.equal(Object.keys(lolByGroup).length, 3, "enrichment rotates over all groups");
});

test("full day with fi dead: lol rescue paced by budget still delivers all day", async () => {
  const start = Date.parse("2026-12-20T00:00:00Z");
  const s = mem({ "sub:a": { ...subAt(32, 34.8), updated: start } });
  let lolCalls = 0, okMins = 0, lastOkHour = -1;
  for (let min = 0; min < 1440; min++) {
    const r = await run(s, fakePlanes({ fiOk: false }), async () => 201,
      start + min * 60000, null, null, 45, { daily: 450 });
    lolCalls += r.lolCalls;
    if (r.fetchOk) { okMins++; lastOkHour = Math.floor(min / 60); }
    assert.ok(r.sourceUsed <= 450);
  }
  assert.equal(lolCalls, 450);
  assert.equal(okMins, 450, "one lol-backed scan per slot, spread over the day");
  assert.equal(lastOkHour, 23, "data still arrives in the last hour, budget not burned by morning");
});

test("fi failure activates lol: enrichment slot, and rescue for a non-enriched group", async () => {
  // קבוצה אחת, fi נכשל, סלוט lol פנוי: lol מופעל באותה דקה
  const s = mem({ "sub:a": subAt(32, 34.8) });
  const seen = [];
  const r = await run(s, fakePlanes({ fiOk: false, seen }), async () => 201, NOW, null, null, 45, { daily: 450 });
  assert.equal(r.fetchOk, 1);
  assert.equal(r.lolCalls, 1);
  assert.ok(seen.some(x => x.sources.includes("adsb.lol")));
  // שתי קבוצות במשיכה מקבילה (ממצא 4): מועמדת ההעשרה B תופסת את ה-lol
  // היחיד של הדקה ב-claim סינכרוני, A לא שורפת lol שני בחילוץ באותה דקה
  const gKey = g => { let h = 5381; for (const c of g) h = ((h << 5) + h + c.codePointAt(0)) >>> 0; return "g" + h.toString(16); };
  const s2 = mem({
    "sub:a": subAt(31, 35),
    "sub:b": { ...subAt(32, 34.8), endpoint: "https://fcm.googleapis.com/fcm/send/y" },
    lolAt: { [gKey(groupOf(31, 35))]: NOW - 60000, [gKey(groupOf(32, 34.8))]: NOW - 3600000 }
  });
  const seen2 = [];
  const r2 = await run(s2, fakePlanes({ fiOk: false, seen: seen2 }), async () => 201, NOW, null, null, 45, { daily: 450 });
  assert.equal(r2.lolCalls, 1, "exactly one lol call this minute");
  assert.equal(r2.fetchOk, 1, "the enriched group still gets lol data");
  assert.ok(seen2.some(x => x.enrich && x.sources.includes("adsb.lol")));
  // בלי סלוט פנוי אין lol גם בחילוץ: הקבוצה מחכה, התקציב לא נשרף
  const s3 = mem({ "sub:a": subAt(32, 34.8), lolPace: { nextAt: NOW + 180000 } });
  const seen3 = [];
  const r3 = await run(s3, fakePlanes({ fiOk: false, seen: seen3 }), async () => 201, NOW, null, null, 45, { daily: 450 });
  assert.equal(r3.fetchOk, 0);
  assert.equal(r3.lolCalls, 0);
  assert.equal(r3.scanState, "slowed");
  assert.ok(r3.nextLolAt > NOW);
});

test("pacing interval follows remaining lol budget and minutes left", () => {
  const midnight = Date.parse("2026-12-20T00:00:00Z");
  assert.ok(Math.abs(pacingFor({ used: 0, daily: 450, now: midnight }).slotIntervalMin - 3.2) < 0.01);
  assert.ok(Math.abs(pacingFor({ used: 0, daily: 900, now: midnight }).slotIntervalMin - 1.6) < 0.01);
  // חצי תקציב נשרף עד הצהריים: המרווח מתארך בהתאם, לא ממשיך בקצב הבוקר
  const noon = pacingFor({ used: 400, daily: 450, now: NOW + 2 * 3600000 });
  assert.ok(noon.slotIntervalMin > 14, `slot=${noon.slotIntervalMin}`);
  assert.equal(pacingFor({ used: 450, daily: 450, now: midnight }).stopped, true);
  // רוטציה: 3 קבוצות, lol לקבוצה נתונה כל ~9.6 דקות בלי מפתח
  assert.ok(Math.abs(pacingFor({ used: 0, daily: 450, now: midnight, groups: 3 }).intervalMin - 9.6) < 0.01);
});

test("failed lol attempts are counted; route and board never touch the lol budget", async () => {
  // fallback נכשל אחרי ששני המקורות נכשלו: lol ישיר + lol fallback נספרים
  clearPlanesCache();
  const failAll = async () => failRes(500);
  const d = await planesCached(28.5, 34.5, { fetcher: failAll, sources: ["adsb.fi", "adsb.lol"],
    fallback: "https://fallback.example/api/planes", now: NOW });
  assert.equal(d.sources.length, 0);
  assert.equal(d.calls, 4); assert.equal(d.fiCalls, 2); assert.equal(d.lolCalls, 2);
  clearPlanesCache();
  // run(): כשל fetchPlanes עם ספירה מפורשת נכנס למונה ה-lol היומי
  const s = mem({ "sub:a": subAt(32, 34.8) });
  const r = await run(s, async () => { const e = new Error("down"); e.fiCalls = 1; e.lolCalls = 1; throw e; },
    async () => 201, NOW, null, null, 45, { daily: 450 });
  assert.equal(r.fetchFail, 1);
  assert.equal(r.upstream, 1);
  assert.equal((await s.get("metrics")).upstream, 1);
  // מסלול (adsbdb) ולוח נחיתות (data.gov.il) לא נספרים בתקציב lol
  const plane = [{ hex: "abc123", flight: "ELY1", t: "B738", lat: 32, lon: 34.8, alt_baro: 10000, gs: 0, track: 0 }];
  plane.sources = ["adsb.fi", "adsb.lol"]; plane.fiCalls = 1; plane.lolCalls = 1;
  const s2 = mem({ "sub:a": subAt(32, 34.8, { pickup: { f: "LY1", at: NOW } }) });
  let routes = 0, boards = 0;
  const r2 = await run(s2, async () => plane, async () => 201, NOW,
    async () => { routes++; return { from: "TLV", to: "LHR" }; }, null, 45,
    { daily: 450, fetchBoard: async () => { boards++; return []; } });
  assert.equal(routes, 1); assert.equal(boards, 1);
  assert.equal(r2.upstream, 1, "only the lol enrichment counts");
});

test("health: stopped only when fi fails and lol budget is gone; slowed is visible", async () => {
  // תקציב lol נגמר + fi נכשל = אין נתונים, health אדום
  const s = mem({ "sub:a": subAt(32, 34.8), metrics: { day: DAY, upstream: 450 } });
  const r = await run(s, fakePlanes({ fiOk: false }), async () => 201, NOW, null, null, 45, { daily: 450 });
  assert.equal(r.fetchOk, 0);
  assert.equal(r.scanState, "stopped");
  const h = healthOf(await s.get("metrics"), NOW + 1000, 450);
  assert.equal(h.ok, false);
  assert.equal(h.scanState, "stopped");
  assert.equal(h.pushState, "source-stopped");
  // מואט: fi נכשל, סלוט lol בעוד 3 דקות = degraded גלוי עם מרווחים כנים
  const hSlow = healthOf({ lastRunAt: NOW, lastOkFetchAt: NOW, live: 1, upstream: 10,
    scanState: "slowed", scanIntervalMin: 1, slotIntervalMin: 3.2, lolIntervalMin: 9.6,
    nextLolAt: NOW + 180000 }, NOW, 450);
  assert.equal(hSlow.scanState, "slowed");
  assert.equal(hSlow.degraded, true);
  assert.equal(hSlow.scanIntervalMin, 1);
  assert.equal(hSlow.lolIntervalMin, 9.6);
  assert.equal(hSlow.nextLolInSec, 180);
});

test("fair rotation: urgent group first under groupCap, enrichment rotates over groups", async () => {
  const s = mem({
    "sub:a": subAt(32, 34.8),
    "sub:b": { ...subAt(31, 35), endpoint: "https://fcm.googleapis.com/fcm/send/y", alerts: ["sos"] },
    "sub:c": { ...subAt(33, 35.5), endpoint: "https://fcm.googleapis.com/fcm/send/z" },
  });
  const seen = [];
  for (let i = 0; i < 3; i++)
    await run(s, async (la, lo) => { seen.push(la + "," + lo); return []; },
      async () => 201, NOW + i * 60000, null, null, 45, { groupCap: 1 });
  assert.equal(new Set(seen).size, 3);
  assert.equal(seen[0], "30.90,35.10"); // הדחופה (sos) ראשונה
  // בלי groupCap כל הקבוצות נסרקות fi כל דקה, וההעשרה מתחלפת בין קבוצות
  const s2 = mem({
    "sub:a": subAt(32, 34.8),
    "sub:b": { ...subAt(31, 35), endpoint: "https://fcm.googleapis.com/fcm/send/y" },
    "sub:c": { ...subAt(33, 35.5), endpoint: "https://fcm.googleapis.com/fcm/send/z" },
  });
  const seen2 = [];
  for (let i = 0; i < 6; i++)
    await run(s2, fakePlanes({ seen: seen2 }), async () => 201, NOW + i * 4 * 60000, null, null, 45, { daily: 450 });
  const enriched = seen2.filter(x => x.sources.includes("adsb.lol")).map(x => x.la + "," + x.lo);
  assert.equal(enriched.length, 6, "one lol slot per run at 4-minute spacing");
  assert.equal(new Set(enriched).size, 3, "enrichment rotates, nobody starves");
  assert.equal(seen2.filter(x => x.sources.includes("adsb.fi")).length, 18, "fi for all groups every run");
});

test("fi rate gate spaces direct fi calls when the scan asks for it", async () => {
  const starts = [];
  const fetcher = async () => { starts.push(Date.now()); return okRes({ ac: [] }); };
  await planes(32, 34.8, { fetcher, sources: ["adsb.fi"], fiGapMs: 60 });
  await planes(32, 34.8, { fetcher, sources: ["adsb.fi"], fiGapMs: 60 });
  assert.ok(starts[1] - starts[0] >= 50, `fi gap ${starts[1] - starts[0]}ms`);
});

test("failed lol enrichment with fi answering does not burn a second lol via fallback", async () => {
  clearPlanesCache();
  const urls = [];
  const fetcher = async url => { urls.push(String(url));
    if (String(url).includes("adsb.fi")) return okRes({ ac: [{ hex: "abc123", lat: 32, lon: 34.8 }] });
    return failRes(403); // lol ישיר נכשל, fallback לא אמור להיקרא בכלל
  };
  const d = await planesCached(27.5, 34.5, { fetcher, sources: ["adsb.fi", "adsb.lol"],
    fallback: "https://fallback.example/api/planes", now: NOW });
  assert.deepEqual(d.sources, ["adsb.fi"]);
  assert.deepEqual(d.failed, ["adsb.lol"]);
  assert.equal(d.lolCalls, 1, "one lol attempt per slot, counted");
  assert.ok(!urls.some(u => u.includes("fallback.example")), "no fallback burn for optional enrichment");
  clearPlanesCache();
});
