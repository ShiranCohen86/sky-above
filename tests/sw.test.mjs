// טסטים למטמון ה-service worker: גרסת shell אחת בלי ערבוב (ממצא 3),
// Leaflet/lazy/אייקונים ב-cache סטטי ששורד עדכון (ממצא 16), ורק shell נשמר.
// הרצה: node --test "tests/*.test.mjs"
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const code = await readFile(new URL("../sw.js", import.meta.url), "utf8");
const CACHE = code.match(/const CACHE = "([^"]+)"/)[1];
const LEAFLET_JS = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";

// טוען את sw.js עם caches/fetch מדומים לפי שם cache, ומחזיר handlers + תוכן המטמונים
function loadSw({ fetchImpl, seed = {} } = {}) {
  const handlers = {}, stores = new Map(); let skipped = false;
  const store = name => { if (!stores.has(name)) stores.set(name, new Map(Object.entries(seed[name] || {}))); return stores.get(name); };
  for (const name of Object.keys(seed)) store(name);
  const cacheOf = name => ({
    match: async key => store(name).get(typeof key === "string" ? key : key.url),
    put: async (key, res) => { store(name).set(typeof key === "string" ? key : key.url, res); },
    delete: async key => store(name).delete(typeof key === "string" ? key : key.url),
    keys: async () => [...store(name).keys()].map(url => ({ url: url.startsWith("http") ? url : "https://example.com/sky-above/" + url }))
  });
  const self = {
    addEventListener: (name, fn) => { handlers[name] = fn; },
    registration: { scope: "https://example.com/sky-above/", showNotification: async () => {} },
    skipWaiting: async () => { skipped = true; },
    clients: { claim: async () => {}, matchAll: async () => [], openWindow: async () => {} }
  };
  const caches = {
    open: async name => cacheOf(name),
    keys: async () => [...stores.keys()],
    delete: async name => stores.delete(name)
  };
  class FakeRequest { constructor(url, opts = {}) { this.url = url; this.cache = opts.cache; } }
  vm.runInNewContext(code, { self, caches, location: { origin: "https://example.com" }, fetch: fetchImpl, URL, console, Request: FakeRequest, Response, AbortSignal });
  const request = (path, opts = {}) => {
    const e = { request: { url: path.startsWith("http") ? path : "https://example.com/sky-above/" + path, method: "GET", mode: "cors", ...opts }, response: null,
      respondWith(p) { this.response = p; }, waitUntil() {} };
    handlers.fetch(e);
    return e;
  };
  // waitUntil יכול להיקרא כמה פעמים (install: עיקרי + prefetch); מחכים לעיקרי
  const fire = async name => { const ps = []; const e = { waitUntil(p) { ps.push(p); } }; handlers[name](e); await ps[0]; return ps; };
  return { request, fire, stores, skipped: () => skipped };
}
const okRes = (body = "") => ({ ok: true, status: 200, body, clone() { return okRes(body); } });

test("admin, API and feedback requests are not intercepted or cached", async () => {
  const { request, stores } = loadSw({ fetchImpl: async () => okRes() });
  for (const path of ["admin.html", "admin/notes", "push/key", "feedback", "planes?lat=32&lon=34.8", "api/planes?lat=32&lon=34.8"]) {
    assert.equal(request(path).response, null, path);
  }
  assert.equal(stores.size, 0);
});

test("shell is served from the version cache only, with no background revalidation mixing versions", async () => {
  let fetches = 0;
  const cached = okRes("v1-app");
  const { request, stores } = loadSw({
    fetchImpl: async () => { fetches++; return okRes("v2-app"); },
    seed: { [CACHE]: { "app.js": cached, "index.html": okRes("v1-index") } }
  });
  assert.equal(await request("app.js").response, cached);
  assert.equal((await request("?focus=abc123", { mode: "navigate" }).response).body, "v1-index");
  await new Promise(r => setImmediate(r));
  assert.equal(fetches, 0, "no SWR fetch behind a cached shell file");
  assert.equal(stores.get(CACHE).get("app.js"), cached, "cache entry untouched");
});

test("shell cache miss goes to network, is kept in static (not the version cache), and serves offline", async () => {
  let online = true;
  const { request, stores } = loadSw({ fetchImpl: async () => { if (!online) throw new Error("offline"); return okRes("net"); } });
  assert.equal((await request("style.css").response).body, "net");
  await new Promise(r => setImmediate(r));
  assert.equal(stores.get(CACHE)?.size ?? 0, 0, "a possibly-newer file must not mix into this version cache (finding 3)");
  assert.equal(stores.get("sky-static")?.get("style.css")?.body, "net", "miss kept for the next offline open (finding 11)");
  online = false;
  assert.equal((await request("style.css").response).body, "net", "offline open survives a partially evicted version cache");
});

test("error responses are not cached", async () => {
  const err = { ok: false, status: 500, clone() { return this; } };
  const { request, stores } = loadSw({ fetchImpl: async () => err });
  assert.equal((await request("style.css").response).status, 500);
  assert.equal(stores.get(CACHE)?.size ?? 0, 0);
});

test("offline navigation falls back to the cached index", async () => {
  const cachedIndex = okRes("index");
  const { request } = loadSw({
    fetchImpl: async () => { throw new Error("offline"); },
    seed: { [CACHE]: { "index.html": cachedIndex } }
  });
  assert.equal(await request("", { mode: "navigate" }).response, cachedIndex);
});

test("lazy files are stale-while-revalidate from static cache (deep scan 15)", async () => {
  const online = loadSw({ fetchImpl: async () => okRes("more-v2"), seed: { "sky-static": { "more.js": okRes("more-v1") } } });
  assert.equal((await online.request("more.js").response).body, "more-v2", "fast network wins, no version mix");
  await new Promise(r => setImmediate(r));
  assert.equal(online.stores.get("sky-static").get("more.js").body, "more-v2", "background revalidation updates cache");
  const offline = loadSw({ fetchImpl: async () => { throw new Error("offline"); }, seed: { "sky-static": { "more.js": okRes("more-v1") } } });
  assert.equal((await offline.request("more.js").response).body, "more-v1", "lazy copy survives for offline use");
});

test("Leaflet is served from the static cache without network", async () => {
  let fetches = 0;
  const { request } = loadSw({
    fetchImpl: async () => { fetches++; return okRes("net"); },
    seed: { "sky-static": { [LEAFLET_JS]: okRes("leaflet") } }
  });
  assert.equal((await request(LEAFLET_JS).response).body, "leaflet");
  assert.equal(fetches, 0);
});

test("activate deletes old version caches but keeps static and recent", async () => {
  const { fire, stores } = loadSw({
    fetchImpl: async () => okRes(),
    seed: { [CACHE]: {}, "sky-static": { "app.js": okRes("old-shell"), "more.js": okRes("lazy") }, "sky-recent": {}, "sky-oldversion": {} }
  });
  await fire("activate");
  assert.deepEqual([...stores.keys()].sort(), [CACHE, "sky-recent", "sky-static"].sort());
  assert.equal(stores.get("sky-static").has("app.js"), false, "previous version's shell copy never serves in place of the new one");
  assert.equal(stores.get("sky-static").get("more.js").body, "lazy", "lazy fallback survives activation");
});

test("install precaches the core atomically and migrates Leaflet/lazy/icons to the static cache", async () => {
  const fetched = [];
  const { fire, stores } = loadSw({
    fetchImpl: async (req, opts) => { const u = typeof req === "string" ? req : req.url; fetched.push([u, opts?.cache || req.cache]); return okRes("net:" + u); },
    seed: { "sky-oldversion": {
      "https://example.com/sky-above/more.js": okRes("more-old"),
      "https://example.com/sky-above/icons/icon-192.png": okRes("icon-old"),
      [LEAFLET_JS]: okRes("leaflet-old"),
      "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css": okRes("leaflet-css-old"),
      "https://example.com/sky-above/app.js": okRes("app-old")
    } }
  });
  await fire("install");
  const shell = stores.get(CACHE), stat = stores.get("sky-static");
  assert.ok(shell.has("index.html") && shell.has("app.js"), "core shell precached");
  assert.ok(!shell.has(LEAFLET_JS), "Leaflet does not live in the version cache");
  // קבצי lazy נשמרים גם במטמון הגרסה (ברקע), כדי ש-app.js מהמטמון לא ירוץ עם lazy חדש מהרשת
  await new Promise(r => setTimeout(r, 20));
  assert.equal(shell.get("ui8.js")?.body, "net:ui8.js", "preloaded lazy of this version in the version cache");
  assert.equal(shell.has("more.js"), false, "PERF-01: ideas/more not precached at install");
  assert.equal(stat.get("more.js").body, "more-old", "lazy migrated, not re-downloaded");
  assert.equal(stat.get(LEAFLET_JS).body, "leaflet-old", "Leaflet migrated, not re-downloaded");
  assert.ok(!fetched.some(([u]) => u.includes("unpkg")), "no Leaflet download on update");
  assert.deepEqual(fetched.filter(([u]) => u === "ui8.js").map(([, m]) => m), ["no-cache"], "preloaded lazy revalidates once per version");
  const iconFetches = fetched.filter(([u]) => String(u).startsWith("icons/"));
  assert.ok(iconFetches.length && iconFetches.every(([, mode]) => mode === "no-cache"), "icons revalidate instead of full re-download");
  assert.ok(fetched.filter(([u]) => u === "app.js").every(([, mode]) => mode === "reload"), "core bypasses HTTP cache");
});

test("install precaches vendor Leaflet into the static cache when it is missing", async () => {
  const fetched = [];
  const { fire, stores } = loadSw({ fetchImpl: async req => { fetched.push(typeof req === "string" ? req : req.url); return okRes("net"); } });
  await fire("install");
  await new Promise(r => setTimeout(r, 20)); // Leaflet/אייקונים ברקע, לא חוסמים התקנה
  const stat = stores.get("sky-static");
  assert.ok(stat.has("vendor/leaflet.js") && stat.has("vendor/leaflet.css"), "local Leaflet cached for offline");
  assert.ok(!fetched.some(u => String(u).includes("unpkg")), "no third-party download");
  assert.ok(fetched.includes("vendor/leaflet.js"));
});

test("install does not wait for Leaflet/icons before skipWaiting (background with timeout)", async () => {
  const releases = [];
  const { fire, stores, skipped } = loadSw({
    fetchImpl: req => {
      const u = typeof req === "string" ? req : req.url;
      if (String(u).startsWith("vendor/")) return new Promise(r => { releases.push(() => r(okRes("leaflet"))); });
      return Promise.resolve(okRes("net"));
    }
  });
  await fire("install"); // מסתיים אף ש-Leaflet עוד תלוי ברשת
  assert.equal(skipped(), true, "skipWaiting not blocked by Leaflet/icons");
  for (const release of releases) release();
  await new Promise(r => setTimeout(r, 20));
  assert.equal(stores.get("sky-static").get("vendor/leaflet.js").body, "leaflet", "background precache still lands");
});
