// 2.56.0: אין חיבור עם סיבה, נפילה לכתובת מוחלטת, הודעה אחת,
// ותשובת מטמון לא נחסמת בגלל IP סלולרי משותף.
import "./open-sources.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import { handleApi, clearApiMemCache } from "../lib/api.mjs";
import { clearPlanesCache } from "../lib/flights.mjs";
import { corsHeaders } from "../lib/cors.mjs";

const app = await readFile(new URL("../app.js", import.meta.url), "utf8");
const slice = (a, b) => app.slice(app.indexOf(a), app.indexOf(b, app.indexOf(a)) + b.length);

function live(fetchImpl, origin = "https://old.example") {
  const urls = [];
  const sandbox = {
    API_URL: "/api", PUSH_URL: "https://sky-above.shiranc86.workers.dev",
    location: { origin }, me: [32.05, 34.8], S: { me: [32.05, 34.8] },
    alertLocs: () => [{ id: "me", ll: [32.05, 34.8] }], srcList: [], drawInfo: () => {},
    AbortSignal, clearTimeout: () => {}, srcOk: {}, SOURCES: [{ name: "adsb.fi" }], srcsOn: () => [1], cleanRecord: a => a,
    fetch: async url => { urls.push(String(url)); return fetchImpl(String(url)); }
  };
  const fetchLive = vm.runInNewContext(
    "const anySignal = (a, ms) => AbortSignal.timeout(ms);\n" +
    slice("function cacheAgeSec", "\n}\n") +
    app.slice(app.indexOf("async function fetchServer"), app.indexOf("\n}\n", app.indexOf("async function fetchLive")) + 3) +
    "\nfetchLive;", sandbox);
  return { fetchLive, urls };
}
const okRes = () => ({ ok: true, status: 200, headers: { get: () => null },
  json: async () => ({ ac: [], sources: ["adsb.fi"], failed: [], now: 1 }) });

test("noconn: relative network failure falls back once to the absolute API", async () => {
  const { fetchLive, urls } = live(url => {
    if (url.startsWith("/api/")) throw new TypeError("Failed to fetch");
    return okRes();
  });
  const r = await fetchLive(new AbortController().signal);
  assert.equal(r.ac.length, 0);
  assert.deepEqual(urls, ["/api/planes?lat=32.05&lon=34.80",
    "https://sky-above.shiranc86.workers.dev/api/planes?lat=32.05&lon=34.80"]);
});

test("noconn: 429 is not retried on the absolute address and keeps its code", async () => {
  const { fetchLive, urls } = live(() => ({ ok: false, status: 429, headers: { get: () => null }, json: async () => ({}) }));
  await assert.rejects(fetchLive(new AbortController().signal), e => e.code === 429);
  assert.equal(urls.length, 1, "no budget-evading second call on 429");
});

test("noconn: same-origin failure does not duplicate the request", async () => {
  const { fetchLive, urls } = live(() => { throw new TypeError("down"); },
    "https://sky-above.shiranc86.workers.dev");
  await assert.rejects(fetchLive(new AbortController().signal), e => e.code === "net");
  assert.equal(urls.length, 1);
});

test("noconn: failure note carries a small reason, one message only", () => {
  assert.match(app, /f429: "עומס 429"/);
  assert.match(app, /f429: "busy 429"/);
  assert.match(app, /failWhy=m\|\|t\("f"\+/);
  // כשהחלון התחתון גלוי הוא ההודעה היחידה; כותרת/תגית לא חוזרות עליה
  assert.match(app, /state==="error"&&!lastDataAt \? t\("statusError"\)/);
  assert.match(app, /state==="error"&&noteOn\?t\("statusWait"\):state==="error"\?t\("statusError"\)\+\(failWhy/);
  assert.doesNotMatch(app, /state === "error" \? t\("statusError"\)\s*\n\s*: !navigator\.onLine/);
});

test("noconn: cached planes are served even when the shared IP is over its limit", async () => {
  clearPlanesCache(); clearApiMemCache();
  const ip = "10.55.11.1";
  const req = () => new Request("https://sky-above.shiranc86.workers.dev/api/planes?lat=32.05&lon=34.80",
    { headers: { "cf-connecting-ip": ip, origin: "https://sky-above.shiranc86.workers.dev" } });
  let calls = 0;
  const fetcher = async () => { calls++; return { ok: true, status: 200, headers: { get: () => null },
    json: async () => ({ ac: [{ hex: "abc123", lat: 32.05, lon: 34.8 }] }), text: async () => "" }; };
  const env = { PLANES_PER_IP: "1" };
  assert.equal((await handleApi(req(), env, { cache: null, fetcher })).status, 200);
  const second = await handleApi(req(), env, { cache: null, fetcher });
  assert.equal(second.status, 200, "cache hit costs no source budget, shared NAT must not 429 it");
  assert.equal(calls, 1, "still one source pull");
});

test("noconn: public planes GET is CORS-readable from an old origin, writes are not", () => {
  const get = new Request("https://sky-above.shiranc86.workers.dev/api/planes?lat=32&lon=34.8",
    { headers: { Origin: "https://old.example" } });
  assert.equal(corsHeaders(get)["Access-Control-Allow-Origin"], "*");
  const post = new Request("https://sky-above.shiranc86.workers.dev/api/push/sub",
    { method: "POST", headers: { Origin: "https://old.example" } });
  assert.equal(corsHeaders(post)["Access-Control-Allow-Origin"], undefined);
});

test("noconn: generous hit bucket stops cache flooding per IP", async () => {
  clearApiMemCache(); clearPlanesCache();
  let pulls = 0;
  const deps = { cache: null, fetcher: async () => { pulls++;
    return { ok: true, status: 200, headers: { get: () => null },
      json: async () => ({ ac: [{ hex: "abc123", lat: 32.05, lon: 34.8 }] }), text: async () => "" }; } };
  const env = { PLANES_HIT_PER_IP: "3" };
  const mk = () => new Request("https://x/api/planes?lat=32.05&lon=34.80",
    { headers: { "cf-connecting-ip": "203.0.113.99" } });
  const codes = [];
  for (let i = 0; i < 5; i++) codes.push((await handleApi(mk(), env, deps)).status);
  assert.deepEqual(codes.slice(0, 3), [200, 200, 200]);
  assert.equal(codes[4], 429, "flooding past the hit bucket is stopped");
});
