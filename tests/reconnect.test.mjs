// תיקון "אין חיבור" (19.12.2026): כשל רגעי לא מציג באנר כשיש נתון תקין,
// retry מהיר מתוזמן, אין fallback ישיר מהטלפון למקורות (CORS + מכסה),
// והשרת מגיש נתון אחרון עד 120 שניות במקום 502.
import "./open-sources.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import { planesCached, clearPlanesCache } from "../lib/flights.mjs";

const app = await readFile(new URL("../app.js", import.meta.url), "utf8");
const sliceFn = name => app.slice(app.indexOf(`async function ${name}(`), app.indexOf("\n}\n", app.indexOf(`async function ${name}(`)) + 3);

function makeLoad({ lastDataAt }) {
  const notes = [], timers = [];
  const sandbox = {
    DEMO: false, AbortController, noteKind: "data",
    fetchLive: async () => { throw new Error("down"); },
    ingest: () => {}, $: () => ({ hidden: false }),
    note: (text, retry) => notes.push([text, retry]), t: k => k,
    setTimeout: (fn, ms) => { timers.push(ms); return timers.length; },
    clearTimeout: () => {}
  };
  const load = vm.runInNewContext(
    `let loadSeq = 0, fails = 0, loadCtl = null, loadInFlight = false, nextLoadAt = 0, loadTimer = 0, lastDataAt = ${lastDataAt};\n` +
    sliceFn("load") + `\n({ load, state: () => ({ fails, nextLoadAt }) });`, sandbox);
  return { ...load, notes, timers };
}

test("reconnect: transient failure with fresh data shows no banner, retries in 2s then 4s", async () => {
  const { load, notes, timers, state } = makeLoad({ lastDataAt: Date.now() });
  await load(true);
  assert.deepEqual(notes, [], "first transient failure must not banner over good data");
  assert.deepEqual(timers, [2000], "fast retry is scheduled, not left to the 8s interval");
  await load(true);
  assert.deepEqual(notes, [], "second failure still reconnecting quietly");
  assert.deepEqual(timers, [2000, 4000]);
  await load(true);
  assert.deepEqual(notes, [["noData", true]], "persistent failure (3rd) does banner with reason and retry");
  assert.equal(state().fails, 3);
});

test("reconnect: failure with no data at all banners immediately", async () => {
  const { load, notes } = makeLoad({ lastDataAt: 0 });
  await load(true);
  assert.deepEqual(notes, [["noData", true]]);
});

test("reconnect: client never calls the sources directly (CORS-dead, burns quota)", async () => {
  const urls = [];
  const sandbox = {
    API_URL: "/api", me: [32.05, 34.8], S: { me: [32.05, 34.8] }, alertLocs: () => [{ id: "me", ll: [32.05, 34.8] }], srcList: [], drawInfo: () => {}, AbortSignal, clearTimeout: () => {},
    srcsOn: () => [1, 2], SOURCES: [{ name: "adsb.fi", home: "https://adsb.fi" }, { name: "adsb.lol", home: "https://adsb.lol" }],
    cleanRecord: a => a,
    fetch: async url => { urls.push(String(url)); return { ok: false, status: 502, headers: { get: () => null }, json: async () => ({}) }; }
  };
  const fetchLive = vm.runInNewContext(
    "const anySignal = (a, ms) => AbortSignal.timeout(ms);\n" +
    app.slice(app.indexOf("function cacheAgeSec"), app.indexOf("\n}\n", app.indexOf("async function fetchLive")) + 3) +
    "\nfetchLive;", sandbox);
  await assert.rejects(fetchLive(new AbortController().signal));
  assert.deepEqual(urls, ["/api/planes?lat=32.05&lon=34.80"], "only the server API is called");
  assert.doesNotMatch(app, /opendata\.adsb\.fi|api\.adsb\.lol/, "no direct source URLs in the client");
  assert.match(app, /anySignal\(signal,b===bases\[0\]\?13000:6000\)/, "client timeout covers the server fallback chain");
});

test("reconnect: stale server answer keeps its real age on the client", () => {
  const start = app.indexOf("function cacheAgeSec");
  const cacheAgeSec = vm.runInNewContext(app.slice(start, app.indexOf("\n}\n", start) + 3) + "\ncacheAgeSec;", {});
  const now = 1_700_000_000_000;
  assert.equal(cacheAgeSec("120", now, now), 120, "Age of a stale-while-error answer is not capped at 60");
  assert.equal(cacheAgeSec(null, now - 120000, now), 0); // הגיל מגיע מכותרת Age ומ-j.age של השרת, לא משעון המכשיר (ממצאים 20-21)
  assert.match(app, /statusReconnect/, "status line says reconnecting with data age");
});

test("reconnect: server serves last good data up to 120s instead of failing", async () => {
  clearPlanesCache();
  const t0 = Date.now();
  const ok = async () => ({ ok: true, status: 200, headers: { get: () => null },
    json: async () => ({ ac: [{ hex: "abc123", lat: 32.05, lon: 34.8 }] }), text: async () => "" });
  const down = async () => ({ ok: false, status: 503, headers: { get: () => null }, json: async () => ({}), text: async () => "" });
  const first = await planesCached(32.05, 34.80, { fetcher: ok, now: t0, staleMs: 120000 });
  assert.equal(first.sources.length, 2);
  const stale = await planesCached(32.05, 34.80, { fetcher: down, now: t0 + 60000, staleMs: 120000 });
  assert.equal(stale.stale, true, "marked stale, honestly");
  assert.equal(stale.age, 60);
  assert.equal(stale.ac.length, 1, "last good planes still served");
  assert.deepEqual(stale.failed, ["adsb.fi", "adsb.lol"]);
  const dead = await planesCached(32.05, 34.80, { fetcher: down, now: t0 + 121000, staleMs: 120000 });
  assert.deepEqual(dead.sources, [], "older than 120s is a real failure again");
  // בלי staleMs (cron ההתראות) לא מגישים נתון ישן
  const cron = await planesCached(32.05, 34.80, { fetcher: down, now: t0 + 60000 });
  assert.deepEqual(cron.sources, [], "push cron never alerts from stale data");
});

test("reconnect: cron joining an API flight never receives stale data", async () => {
  clearPlanesCache();
  const t0 = Date.now();
  const ok = async () => ({ ok: true, status: 200, headers: { get: () => null },
    json: async () => ({ ac: [{ hex: "abc123", lat: 32.05, lon: 34.8 }] }), text: async () => "" });
  await planesCached(32.05, 34.80, { fetcher: ok, now: t0, staleMs: 120000 });
  const slowDown = async () => { await new Promise(r => setTimeout(r, 30));
    return { ok: false, status: 503, headers: { get: () => null }, json: async () => ({}), text: async () => "" }; };
  const [api, cron] = await Promise.all([
    planesCached(32.05, 34.80, { fetcher: slowDown, now: t0 + 90000, staleMs: 120000 }),
    planesCached(32.05, 34.80, { fetcher: slowDown, now: t0 + 90000 })
  ]);
  assert.equal(api.stale, true, "API caller gets stale-while-error");
  assert.deepEqual(cron.sources, [], "cron caller on the same flight gets the real failure");
  assert.equal(cron.stale, undefined);
});

test("reconnect: stale ingest does not confirm SOS or count as live", () => {
  assert.match(app, /p\.stale = \(a\.seen_pos \|\| 0\) \+ recAge > 60/);
  assert.match(app, /if \(!fresh\) return "";/); // stale חוזר אינו אישור
  assert.match(app, /ingest\(res\.ac, res\.age \|\| 0, !res\.stale, res\.lost\)/);
});

test("reconnect: failed revalidation is throttled server-side, quota survives an outage", async () => {
  clearPlanesCache();
  const t0 = Date.now();
  let calls = 0;
  const down = async () => { calls++; return { ok: false, status: 503, headers: { get: () => null }, json: async () => ({}), text: async () => "" }; };
  for (let i = 0; i < 5; i++)
    await planesCached(32.05, 34.80, { fetcher: down, now: t0 + i * 2000, staleMs: 120000 });
  assert.equal(calls, 2, "5 fast retries in 8s cause one upstream attempt (2 sources), not five");
  await planesCached(32.05, 34.80, { fetcher: down, now: t0 + 21000, staleMs: 120000 });
  assert.equal(calls, 4, "after the 20s throttle window sources are tried again");
});

test("reconnect: an answer with old data still counts as a connection", async () => {
  const g = { DEMO: false, AbortController, noteKind: "", fetchLive: async () => ({ ac: [], age: 95 }), ingest: () => {}, $: () => null, note() {}, t: k => k, planes: new Map(), store: { set() {} } };
  const { load, at } = vm.runInNewContext("let loadSeq = 0, fails = 0, loadCtl = null, loadInFlight = false, nextLoadAt = 0, loadTimer = 0, lastDataAt = 0, okAt = 0, picked = null, dataPartial, dataStale;\n" + sliceFn("load") + "\n({ load, at: () => [okAt, lastDataAt] });", g);
  await load(true); const [ok, data] = at(); assert.ok(Date.now() - ok < 5000); assert.ok(Date.now() - data >= 95000);
});
