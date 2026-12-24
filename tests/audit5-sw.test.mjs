// קבוצה G (ממצא 11, חלקי 25) על 2.30.8 -> 2.30.9: עדכון SW לא מוחק מטמוני
// shell, מבקש SKIP_WAITING, install מאמת גרסת תוכן עם timeout ל-core,
// miss נשמר ל-offline ב-STATIC, prefetch ב-waitUntil, lazy מאמת גלובל.
// הטסטים התנהגותיים: שתי גרסאות SW על אותו CacheStorage מדומה, כמו במכשיר.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const unrefTimeout = (fn, ms) => { const t = setTimeout(fn, ms); t.unref?.(); return t; };
const read = p => readFile(new URL("../" + p, import.meta.url), "utf8");
const swCode = await read("sw.js"), app = await read("app.js");
const CACHE = swCode.match(/const CACHE = "([^"]+)"/)[1];
const VERSION = swCode.match(/const VERSION = "([\d.]+)"/)[1];
const SCOPE = "https://example.com/sky-above/";

const res = body => ({ ok: true, status: 200, body, redirected: false,
  clone() { return res(body); }, text: async () => body, json: async () => JSON.parse(body) });

// שרת מדומה: גרסה אחת בכל רגע, אפשר להפיל רשת או לתקוע קובץ core
function makeWorld() {
  const stores = new Map();
  const store = name => { if (!stores.has(name)) stores.set(name, new Map()); return stores.get(name); };
  const cacheOf = name => ({
    match: async k => store(name).get(typeof k === "string" ? k : k.url),
    put: async (k, r) => { store(name).set(typeof k === "string" ? k : k.url, r); },
    delete: async k => store(name).delete(typeof k === "string" ? k : k.url),
    keys: async () => [...store(name).keys()].map(url => ({ url: url.startsWith("http") ? url : SCOPE + url }))
  });
  const caches = { open: async n => cacheOf(n), keys: async () => [...stores.keys()], delete: async n => stores.delete(n) };
  const server = { version: "2.30.8", online: true, hang: null };
  const fetchImpl = (req, opts) => {
    const url = typeof req === "string" ? req : req.url;
    const path = url.startsWith(SCOPE) ? url.slice(SCOPE.length) : url;
    if (!server.online) return Promise.reject(new Error("offline"));
    if (server.hang === path) return new Promise((_, bad) => {
      const sig = opts?.signal;
      if (sig) sig.addEventListener("abort", () => bad(new Error("aborted")));
    });
    const body = path === "changelog.js"
      ? `window.APP_VERSION = "${server.version}";`
      : `${path}@${server.version}`;
    return Promise.resolve(res(body));
  };
  class FakeRequest { constructor(url, opts = {}) { this.url = url; this.cache = opts.cache; } }
  // טוען דור SW אחד (קוד כפי שהוא, או עם CACHE/VERSION של הגרסה הקודמת)
  function loadSw(code, abortSignal = AbortSignal) {
    const handlers = {}, notes = []; let skipped = false;
    const self = {
      addEventListener: (n, fn) => { handlers[n] = fn; },
      registration: { scope: SCOPE, showNotification: async (t, o) => notes.push([t, o]),
        getNotifications: async () => [] },
      skipWaiting: async () => { skipped = true; },
      clients: { claim: async () => {}, matchAll: async () => [], openWindow: async () => {} }
    };
    vm.runInNewContext(code, { self, caches, location: { origin: "https://example.com" },
      fetch: fetchImpl, URL, console, Request: FakeRequest, Response, AbortSignal: abortSignal, atob });
    const fire = name => { const ps = []; handlers[name]({ waitUntil: p => ps.push(p) }); return ps; };
    const request = path => {
      const e = { request: { url: SCOPE + path, method: "GET", mode: "cors" }, response: null, ps: [],
        respondWith(p) { this.response = p; }, waitUntil(p) { this.ps.push(p); } };
      handlers.fetch(e);
      return e;
    };
    return { handlers, notes, fire, request, skipped: () => skipped };
  }
  const oldCode = swCode.replace(`const CACHE = "${CACHE}"`, 'const CACHE = "sky-oldcache"')
    .replace(`const VERSION = "${VERSION}"`, 'const VERSION = "2.30.8"');
  return { stores, server, loadSw, oldCode };
}
const settle = ps => Promise.allSettled(ps);

test("journey: entry on old version, server flips, new SW takes over, offline shell and push still work", async () => {
  const { stores, server, loadSw, oldCode } = makeWorld();
  // כניסה ראשונה על 2.30.8
  const oldSw = loadSw(oldCode);
  await settle(oldSw.fire("install"));
  await settle(oldSw.fire("activate"));
  assert.equal((await oldSw.request("app.js").response).body, "app.js@2.30.8");
  stores.get("sky-recent")?.set("recent", res("[]")); // היסטוריית פוש קיימת
  if (!stores.has("sky-recent")) stores.set("sky-recent", new Map([["recent", res("[]")]]));

  // השרת עובר לגרסה החדשה; הדפדפן מתקין את ה-SW החדש
  server.version = VERSION;
  const newSw = loadSw(swCode);
  const installPs = newSw.fire("install");
  await installPs[0]; // ההבטחה הראשית; ה-prefetch נרשם ב-waitUntil נפרד לפניה
  assert.equal(installPs.length, 2, "prefetch registered in its own waitUntil (finding 25)");
  await settle(installPs);
  assert.equal(newSw.skipped(), true, "skipWaiting without manual action");
  await settle(newSw.fire("activate"));
  assert.equal(stores.has("sky-oldcache"), false, "old version cache deleted on activate");
  assert.equal(stores.has("sky-static"), true, "static cache survives the update");
  assert.equal(stores.has("sky-recent"), true, "push history survives the update");
  assert.equal((await newSw.request("app.js").response).body, `app.js@${VERSION}`, "entry serves the new version");

  // בלי רשת: ה-shell החדש נטען מהמטמון
  server.online = false;
  assert.equal((await newSw.request("").response).body, `index.html@${VERSION}`, "offline navigation loads the shell");
  assert.equal((await newSw.request("app.js").response).body, `app.js@${VERSION}`, "offline script loads from cache");
  assert.equal((await newSw.request("ui8.js").response).body, `ui8.js@${VERSION}`, "offline preloaded lazy of the same version");
  assert.equal((await newSw.request("vendor/leaflet.js").response).body, `vendor/leaflet.js@${VERSION}`, "offline local Leaflet");

  // פוש עדיין עובד על ה-SW החדש
  const ps = [];
  newSw.handlers.push({ data: { json: () => ({ title: "מטוס מתקרב", body: "בואינג", hex: "abc123", icon: "icons/n-wide.png", badge: "icons/b-wide.png" }) },
    waitUntil: p => ps.push(p) });
  await settle(ps);
  assert.equal(newSw.notes.length, 1, "push shows a notification after the update");
  assert.equal(newSw.notes[0][1].icon, "icons/n-wide.png");
  const recent = await stores.get("sky-recent").get("recent").json();
  assert.equal(recent[0].hex, "abc123", "push history written by the new SW");
});

test("install refuses a mixed shell: content version mismatch fails install, old version keeps serving offline", async () => {
  const { stores, server, loadSw, oldCode } = makeWorld();
  const oldSw = loadSw(oldCode);
  await settle(oldSw.fire("install"));
  await settle(oldSw.fire("activate"));
  // מרוץ פריסה: sw.js חדש הגיע, changelog מהרשת עדיין ישן
  const newSw = loadSw(swCode);
  const [main] = newSw.fire("install");
  await assert.rejects(main, /version mismatch 2\.30\.8/);
  assert.equal(newSw.skipped(), false, "mixed shell never activates");
  server.online = false;
  assert.equal((await oldSw.request("app.js").response).body, "app.js@2.30.8", "old version intact offline");
  assert.equal(stores.get("sky-oldcache").get("app.js").body, "app.js@2.30.8");
});

test("core fetch timeout fails install without a partial shell; old version keeps serving", async () => {
  const { stores, server, loadSw, oldCode } = makeWorld();
  const oldSw = loadSw(oldCode);
  await settle(oldSw.fire("install"));
  await settle(oldSw.fire("activate"));
  server.version = VERSION;
  server.hang = "app.js"; // רשת תקועה על קובץ core אחד
  const timeouts = [];
  // AbortSignal.timeout's timer is unref'd: on a fast runner the event loop can
  // drain before it fires and the test is cancelled (CI flake). A ref'd timer
  // keeps the loop alive until the abort lands.
  const fastAbort = { timeout: ms => { timeouts.push(ms); const c = new AbortController();
    setTimeout(() => c.abort(new Error("aborted")), 10); return c.signal; } };
  const newSw = loadSw(swCode, fastAbort);
  const [main] = newSw.fire("install");
  await assert.rejects(main, /aborted/);
  assert.ok(timeouts.includes(8000), "core fetches carry an 8s timeout");
  assert.equal(stores.get(CACHE)?.size ?? 0, 0, "no partial shell written on failed install");
  server.hang = null; server.online = false;
  assert.equal((await oldSw.request("app.js").response).body, "app.js@2.30.8", "old version intact offline");
});

test("SKIP_WAITING message activates a waiting worker; other messages do not", async () => {
  const { loadSw } = makeWorld();
  const sw = loadSw(swCode);
  sw.handlers.message({ data: "hello" });
  assert.equal(sw.skipped(), false);
  sw.handlers.message({ data: "SKIP_WAITING" });
  assert.equal(sw.skipped(), true);
});

test("applyUpdate asks SKIP_WAITING and never deletes shell caches, activated or not", async () => {
  const decl = app.slice(app.indexOf("let applyingUpdate"), app.indexOf("function reloadOnceFor"));
  for (const outcome of ["activated", "redundant", null]) {
    const posted = [], deleted = []; let reloads = 0;
    const worker = outcome && { state: "installing", ls: [],
      addEventListener: (n, fn) => worker.ls.push(fn),
      postMessage: m => { posted.push(m); setTimeout(() => { worker.state = outcome; worker.ls.forEach(f => f()); }, 0); } };
    const reg = { update: async () => {}, installing: worker || null, waiting: null };
    const applyUpdate = vm.runInNewContext(decl + "\napplyUpdate;", {
      swReg: reg, swReady: Promise.resolve(reg),
      location: { reload: () => reloads++ },
      caches: { keys: async () => ["sky-x"], delete: async k => deleted.push(k) },
      setTimeout: unrefTimeout, clearTimeout, console
    });
    await applyUpdate();
    assert.deepEqual(deleted, [], `no cache deletion when worker is ${outcome}`);
    assert.equal(reloads, 1, `reload happens when worker is ${outcome}`);
    if (outcome) assert.deepEqual(posted, ["SKIP_WAITING"]);
  }
});

test("lazy load verifies its global: an empty script is a failure and can be retried", async () => {
  const decl = "const lazyJs = {};\n" + app.slice(app.indexOf("function loadJs"), app.indexOf("function openPointer"));
  const window = {}; let define = null;
  const document = {
    createElement: () => ({ src: "", dataset: {}, removed: false, remove() { this.removed = true; } }),
    head: { appendChild: sc => { if (define) window[define] = {}; queueMicrotask(() => sc.onload()); } }
  };
  const loadJs = vm.runInNewContext(decl + "\nloadJs;", { window, document, setTimeout: unrefTimeout, clearTimeout, console });
  await assert.rejects(loadJs("more.js"), /more\.js/, "script without __skyMore is not cached as success");
  define = "__skyMore";
  await loadJs("more.js"); // ניסיון חוזר עובד, לא "נסה שוב" שקרית
  define = "skyIdeas2";
  await loadJs("ideas2.js");
  define = null;
  await loadJs("unknown.js"); // קובץ בלי גלובל מוכר לא נחסם
});

test("version 2.31.3, changelog HE/EN, 2.31.2 at head of lazy OLD_NEWS, SW VERSION/CACHE in sync", async () => {
  const cl = await read("changelog.js"), more = await read("more.js");
  assert.match(cl, /APP_VERSION = "\d+\.\d+\.\d+"/);
  assert.match(cl, /version: "\d+\.\d+\.\d+"[^}]*he: \[[^\]]+\], en: \[[^\]]+\]/);
  assert.match(more, /OLD_NEWS = \[(?:\{[^}]*\},)*?\{"version": "2\.41\.0"[^}]*\},\{"version": "2\.40\.0"[^}]*\},\{"version": "2\.39\.7"[^}]*\},(?:\{"version": "2\.39\.[456]"[^}]*\},)*\{"version": "2\.39\.3"[^}]*\},\{"version": "2\.39\.2"[^}]*קול עברית[^}]*Hebrew\/Arabic[^}]*\},\{"version": "2\.39\.1"[^}]*קול עברי[^}]*Hebrew voice[^}]*\},\{"version": "2\.39\.0"[^}]*כיול מצפן[^}]*Compass calibration[^}]*\},\{"version": "2\.38\.0"[^}]*לוח שמיים[^}]*Sky board[^}]*\},\{"version": "2\.37\.1"[^}]*עברית[^}]*Hebrew[^}]*\},\{"version": "2\.37\.0"[^}]*חלון[^}]*Window[^}]*\},\{"version": "2\.36\.0"[^}]*צרפתית[^}]*French[^}]*\},\{"version": "2\.35\.0"[^}]*מעליי[^}]*Overhead[^}]*\},\{"version": "2\.34\.1"[^}]*קול מגדל[^}]*tower radio[^}]*\},\{"version": "2\.34\.0"[^}]*שעות שקט[^}]*quiet hours[^}]*\},\{"version": "2\.33\.0"[^}]*\},\{"version": "2\.32\.0"[^}]*\},\{"version": "2\.31\.3"[^}]*מסך סגור[^}]*Closed-screen/);
  assert.equal(VERSION, cl.match(/APP_VERSION = "([\d.]+)"/)[1], "sw VERSION must equal APP_VERSION or install always fails");
  const { shellHash } = await import("../scripts/check.mjs");
  assert.equal(CACHE, await shellHash(), "CACHE is the shell content hash (bump-cache)");
});
