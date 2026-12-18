// טסטים למטמון ה-service worker: רק קבצי shell נשמרים, לא מנהל/API/שגיאות.
// הרצה: node --test "tests/*.test.mjs"
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const code = await readFile(new URL("../sw.js", import.meta.url), "utf8");

// טוען את sw.js עם self/caches/fetch מדומים ומחזיר את מטפל ה-fetch ואת מה שנשמר במטמון
function loadSw({ fetchImpl, cached } = {}) {
  const handlers = {}, puts = [];
  const cache = {
    addAll: async () => {},
    match: async key => cached && cached[key],
    put: async (key, res) => { puts.push([key, res]); }
  };
  const self = {
    addEventListener: (name, fn) => { handlers[name] = fn; },
    registration: { scope: "https://example.com/sky-above/", showNotification: async () => {} },
    skipWaiting: async () => {},
    clients: { claim: async () => {}, matchAll: async () => [], openWindow: async () => {} }
  };
  const caches = {
    open: async () => cache,
    keys: async () => [],
    delete: async () => true,
    match: async key => cached && cached[key]
  };
  vm.runInNewContext(code, { self, caches, location: { origin: "https://example.com" }, fetch: fetchImpl, URL, console });
  const request = (path, opts = {}) => {
    const e = { request: { url: "https://example.com/sky-above/" + path, method: "GET", mode: "cors", ...opts }, response: null,
      respondWith(p) { this.response = p; }, waitUntil() {} };
    handlers.fetch(e);
    return e;
  };
  return { request, puts };
}
const okRes = () => ({ ok: true, status: 200, clone() { return this; } });

test("admin, API and feedback requests are not intercepted or cached", async () => {
  const { request, puts } = loadSw({ fetchImpl: async () => okRes() });
  for (const path of ["admin.html", "admin/notes", "push/key", "feedback", "planes?lat=32&lon=34.8", "api/planes?lat=32&lon=34.8"]) {
    assert.equal(request(path).response, null, path);
  }
  assert.deepEqual(puts, []);
});

test("shell files are cached under their canonical path", async () => {
  const { request, puts } = loadSw({ fetchImpl: async () => okRes() });
  const e = request("app.js");
  assert.equal((await e.response).status, 200);
  await new Promise(r => setImmediate(r));
  assert.deepEqual(puts.map(([k]) => k), ["app.js"]);
});

test("navigation with a query string caches as index.html only", async () => {
  const { request, puts } = loadSw({ fetchImpl: async () => okRes() });
  await request("?focus=abc123", { mode: "navigate" }).response;
  await new Promise(r => setImmediate(r));
  assert.deepEqual(puts.map(([k]) => k), ["index.html"]);
});

test("error responses are not cached", async () => {
  const err = { ok: false, status: 500, clone() { return this; } };
  const { request, puts } = loadSw({ fetchImpl: async () => err });
  assert.equal((await request("style.css").response).status, 500);
  await new Promise(r => setImmediate(r));
  assert.deepEqual(puts, []);
});

test("offline navigation falls back to the cached index", async () => {
  const cachedIndex = okRes();
  const { request } = loadSw({
    fetchImpl: async () => { throw new Error("offline"); },
    cached: { "index.html": cachedIndex }
  });
  assert.equal(await request("", { mode: "navigate" }).response, cachedIndex);
});
