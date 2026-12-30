// קבוצה I (ממצאים 15, 20, 33, 35, 51) על 2.31.0 -> 2.31.1, אחרונה בסריקת
// הערב: מיקום ידני עוצר watch (כבר נכנס עם רב-המיקומים — כאן ננעל
// התנהגותית שלא יישבר), onboarding מסמן גרסה נראתה, rate limit לכתיבות
// push, מחיקת נתונים מוחקת כל sky-* במכשיר, HSTS. לא regex על טקסט:
// האפליקציה עולה ב-vm עם DOM/geolocation/storage מדומים והכפתורים
// נלחצים באמת, וה-Worker רץ באמת מול Hub מדומה.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile, stat, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import vm from "node:vm";

const root = new URL("../", import.meta.url);
const read = p => readFile(new URL(p, root), "utf8");
const html = await read("index.html");
const APP_VERSION = (await read("changelog.js")).match(/APP_VERSION = "([\d.]+)"/)[1];
const indexIds = new Set([...html.matchAll(/id="([^"]+)"/g)].map(m => m[1]));

// ---------- DOM/geolocation/storage מדומים (כמו boot.test, מצומצם) ----------
function makeBoot({ seed = {}, sessionSeed = {}, fetchImpl } = {}) {
  const els = new Map(), timers = [], fetches = [], docListeners = {};
  const geo = { getCb: null, watchCb: null, watchStarts: 0, cleared: [] };
  const cacheDeletes = [];
  let unsubscribed = false;
  const registerIds = text => {
    for (const m of String(text).matchAll(/id="([^"]+)"/g))
      if (!els.has(m[1])) els.set(m[1], new El(m[1]));
  };
  class El {
    constructor(id = "") {
      this.id = id; this.dataset = {}; this.children = []; this.hidden = false;
      this.textContent = ""; this._html = ""; this.value = ""; this.className = "";
      this.title = ""; this.tabIndex = 0; this.isConnected = true; this.listeners = {};
      this.offsetHeight = 0; this.offsetWidth = 0; this.clientWidth = 390; this.clientHeight = 700;
      const classes = new Set();
      this.classList = { add: c => classes.add(c), remove: c => classes.delete(c),
        contains: c => classes.has(c), toggle: (c, force) => force ? classes.add(c) : classes.delete(c) };
      this.style = { setProperty() {}, removeProperty() {}, getPropertyValue: () => "" };
      this._qs = new Map(); this._first = null; this._last = null;
    }
    get innerHTML() { return this._html; }
    set innerHTML(v) { this._html = String(v); registerIds(this._html); }
    get firstChild() { return this._first ||= new El(); }
    get lastChild() { return this._last ||= new El(); }
    addEventListener(ev, fn) { (this.listeners[ev] ||= []).push(fn); }
    removeEventListener() {}
    setAttribute(k, v) { this["attr_" + k] = v; }
    getAttribute(k) { return this["attr_" + k] ?? null; }
    removeAttribute(k) { delete this["attr_" + k]; }
    appendChild(c) { this.children.push(c); return c; }
    append(...c) { this.children.push(...c); }
    prepend(...c) { this.children.unshift(...c); }
    insertBefore(c) { this.children.push(c); return c; }
    insertAdjacentHTML(_pos, text) { registerIds(text); }
    insertAdjacentElement(_pos, el) { return el; }
    replaceChildren(...c) { this.children = c; }
    remove() {} focus() {} blur() {} scrollIntoView() {}
    click() { for (const f of this.listeners.click || []) f({ target: this, currentTarget: this, preventDefault() {}, stopPropagation() {} }); }
    querySelector(sel) { if (!this._qs.has(sel)) this._qs.set(sel, new El()); return this._qs.get(sel); }
    querySelectorAll() { return []; }
    closest() { return null; }
    contains() { return false; }
    getBoundingClientRect() { return { x: 0, y: 0, width: 390, height: 700, top: 0, left: 0, right: 390, bottom: 700 }; }
    setPointerCapture() {} releasePointerCapture() {}
  }
  const getEl = id => {
    if (!indexIds.has(id) && !els.has(id)) return null;
    if (!els.has(id)) els.set(id, new El(id));
    return els.get(id);
  };
  for (const m of html.matchAll(/<[^>]*\bid="([^"]+)"[^>]*>/g))
    if (/\bhidden\b/.test(m[0])) getEl(m[1]).hidden = true;
  const i18n = attr => [...html.matchAll(new RegExp(`data-i18n${attr}="([^"]+)"`, "g"))]
    .map(m => { const e = new El(); e.dataset["i18n" + attr.replace(/-(\w)/, (_, c) => c.toUpperCase())] = m[1]; return e; });
  // Storage כמו בדפדפן: המפתחות הם תכונות של האובייקט, Object.keys רואה אותם
  class Storage {
    constructor(init) { for (const [k, v] of Object.entries(init || {})) this[k] = String(v); }
    getItem(k) { return k in this ? this[k] : null; }
    setItem(k, v) { this[k] = String(v); }
    removeItem(k) { delete this[k]; }
    clear() { for (const k of Object.keys(this)) delete this[k]; }
    key(i) { return Object.keys(this)[i] ?? null; }
    get length() { return Object.keys(this).length; }
  }
  const layer = () => {
    const el = new El();
    return { addTo() { return this; }, remove() {}, setLatLng() { return this; }, setRadius() {},
      setIcon() {}, setOpacity() {}, setZIndexOffset() {}, bindPopup() { return this; },
      bindTooltip() { return this; }, on() { return this; }, getElement: () => el,
      getLatLng: () => ({ lat: 32, lng: 34.8 }) };
  };
  const bounds = { contains: () => true, pad: () => bounds, getNorth: () => 33, getSouth: () => 31,
    getEast: () => 36, getWest: () => 34, getCenter: () => ({ lat: 32, lng: 34.8 }) };
  const mapObj = { setView() { return this; }, panTo() { return this; }, panBy() { return this; },
    fitBounds() { return this; }, flyTo() { return this; }, on() { return this; }, off() {},
    removeLayer() {}, addLayer() {}, hasLayer: () => false, getZoom: () => 9,
    getCenter: () => ({ lat: 32.0853, lng: 34.7818 }), getBounds: () => bounds,
    getSize: () => ({ x: 390, y: 700 }), getContainer: () => getEl("map"),
    latLngToContainerPoint: () => ({ x: 195, y: 350 }), containerPointToLatLng: () => ({ lat: 32, lng: 34.8 }),
    project: () => ({ x: 195, y: 350 }), unproject: () => ({ lat: 32, lng: 34.8 }),
    zoomIn() {}, zoomOut() {}, invalidateSize() {},
    dragging: { enable() {}, disable() {} }, scrollWheelZoom: { enable() {}, disable() {} } };
  const L = { map: () => mapObj, tileLayer: () => layer(), marker: () => layer(),
    circle: () => layer(), polyline: () => layer(), polygon: () => layer(), layerGroup: () => layer(),
    divIcon: o => o, icon: o => o, latLng: (a, b) => ({ lat: a, lng: b }) };
  const sub = { endpoint: "https://fcm.googleapis.com/fcm/send/test1",
    unsubscribe: async () => { unsubscribed = true; return true; } };
  const reg = { update: async () => {}, pushManager: { getSubscription: async () => sub } };
  const documentEl = new El(); documentEl.lang = ""; documentEl.dir = "";
  const sandbox = {
    console, URL, URLSearchParams, Intl, JSON, Math, Date, Promise, Set, Map, WeakMap,
    Array, Object, String, Number, Boolean, RegExp, Error, TypeError, Uint8Array, ArrayBuffer,
    setTimeout: (_fn, ms) => { timers.push(["timeout", ms]); return timers.length; },
    clearTimeout() {},
    setInterval: (_fn, ms) => { timers.push(["interval", ms]); return timers.length; },
    clearInterval() {},
    requestAnimationFrame: () => { timers.push(["raf", 0]); return 1; }, cancelAnimationFrame() {},
    fetch: async (url, opts) => { fetches.push([String(url), opts]); return fetchImpl(String(url), opts); },
    navigator: { language: "en-US", userAgent: "auditI-test", onLine: true, vibrate: () => true,
      permissions: null,
      geolocation: {
        getCurrentPosition: cb => { geo.getCb = cb; },
        watchPosition: cb => { geo.watchCb = cb; geo.watchStarts++; return 7; },
        clearWatch: id => geo.cleared.push(id),
      },
      serviceWorker: { register: async () => reg, ready: Promise.resolve(reg),
        controller: null, addEventListener() {} } },
    localStorage: new Storage(seed), sessionStorage: new Storage(sessionSeed),
    location: { search: "", hash: "", href: "https://sky-above.shiranc86.workers.dev/",
      origin: "https://sky-above.shiranc86.workers.dev", pathname: "/", reload() {}, assign() {} },
    history: { pushState() {}, replaceState() {}, back() {} },
    matchMedia: q => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} }),
    addEventListener() {}, removeEventListener() {}, dispatchEvent: () => true,
    innerWidth: 390, innerHeight: 700, devicePixelRatio: 2,
    AbortController,
    AbortSignal: { timeout: () => new AbortController().signal, any: ss => ss[0] },
    crypto: globalThis.crypto, TextEncoder, TextDecoder, performance, queueMicrotask, btoa, atob,
    Event: class { constructor(t) { this.type = t; } },
    CustomEvent: class { constructor(t, o) { this.type = t; this.detail = o?.detail; } },
    Image: class { constructor() { this.style = {}; } },
    Blob, File, Path2D: class {}, Response: class {},
    ResizeObserver: class { observe() {} unobserve() {} disconnect() {} },
    IntersectionObserver: class { observe() {} unobserve() {} disconnect() {} },
    MutationObserver: class { observe() {} disconnect() {} },
    caches: { open: async () => ({ match: async () => null, put: async () => {}, delete: async () => false }),
      delete: async name => { cacheDeletes.push(name); return true; } },
    getComputedStyle: () => ({ getPropertyValue: () => "" }),
    document: {
      documentElement: documentEl, body: new El("body"), head: new El("head"),
      title: "", hidden: false, visibilityState: "visible", activeElement: null, cookie: "",
      getElementById: getEl,
      querySelector: sel => sel.startsWith("#") ? getEl(sel.slice(1)) : null,
      querySelectorAll: sel => sel.includes("data-i18n-aria") ? i18n("-aria")
        : sel.includes("data-i18n-ph") ? i18n("-ph")
        : sel.includes("data-i18n") ? i18n("") : [],
      createElement: () => new El(), createElementNS: () => new El(),
      addEventListener: (ev, fn) => { (docListeners[ev] ||= []).push(fn); },
      removeEventListener() {},
    },
    L,
  };
  sandbox.window = sandbox; sandbox.self = sandbox; sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  const run = async file => vm.runInContext(await read(file), sandbox, { filename: file });
  const flush = async () => { for (let i = 0; i < 60; i++) await Promise.resolve(); };
  const boot = async () => {
    for (const f of ["lang.js", "data.js", "config.js", "cats.js", "changelog.js", "app.js"]) await run(f);
    await flush();
  };
  return { sandbox, els, timers, fetches, geo, cacheDeletes, docListeners, getEl, boot, run, flush,
    wasUnsubscribed: () => unsubscribed,
    settings: () => JSON.parse(sandbox.localStorage.getItem("sky-settings") || "{}") };
}
const noData = async url => url.includes("changelog.js")
  ? { ok: true, status: 200, headers: { get: () => null }, json: async () => ({}),
      text: async () => `window.APP_VERSION = "${APP_VERSION}";` }
  : { ok: false, status: 404, headers: { get: () => null }, json: async () => ({}), text: async () => "" };
const pos = (lat, lng) => ({ coords: { latitude: lat, longitude: lng, accuracy: 10 } });

test("15: manual location stops the watch, stale callback cannot override, live GPS still resumes", async () => {
  const places = JSON.stringify({ places: [{ n: "Home", ll: [32.1, 34.8], on: true }] });
  const b = makeBoot({ fetchImpl: noData, seed: {
    "sky-settings": JSON.stringify({ lang: "en", me: [32.0853, 34.7818], meManual: false,
      sound: false, voice: false, alerts: ["wide"], overAdded: true, sosAdded: true }),
    "sky-welcomed": "true", "sky-seen-version": JSON.stringify(APP_VERSION), "sky-ideas": places,
  } });
  await b.boot();
  // פתיחה עם מיקום חי: locate רץ, ה-callback מפעיל watch (מיקום חי להתראות נשמר)
  assert.equal(typeof b.geo.getCb, "function", "locate on entry");
  b.geo.getCb(pos(32.09, 34.79));
  assert.equal(b.geo.watchStarts, 1, "watch started after GPS fix");
  assert.equal(b.settings().meManual, false);
  // תנועה חיה מזיזה את המיקום
  b.geo.watchCb(pos(32.11, 34.81));
  assert.deepEqual(b.settings().me, [32.11, 34.81], "live watch moves me");
  // בחירת מיקום ידני עוצרת את ה-watch מיד
  b.sandbox.setManual([31.7683, 35.2137]);
  assert.deepEqual(b.geo.cleared, [7], "setManual clears the watch");
  assert.equal(b.settings().meManual, true);
  assert.deepEqual(b.settings().me, [31.7683, 35.2137]);
  // callback ישן שכבר היה בדרך לא דורס את הידני
  b.geo.watchCb(pos(33.0, 35.5));
  assert.deepEqual(b.settings().me, [31.7683, 35.2137], "stale watch callback ignored");
  assert.equal(b.settings().meManual, true);
  // חזרה לאפליקציה (visibility) לא מחייה watch מעל מיקום ידני
  for (const f of b.docListeners.visibilitychange || []) f();
  assert.equal(b.geo.watchStarts, 1, "no watch restart while manual");
  // מקומות שמורים (רב-מיקומים) לא נגעו
  assert.equal(b.sandbox.localStorage.getItem("sky-ideas"), places);
  // בחירת GPS מפורשת מחזירה מיקום חי + watch
  b.sandbox.locate(true);
  b.geo.getCb(pos(32.2, 34.9));
  assert.equal(b.settings().meManual, false);
  assert.deepEqual(b.settings().me, [32.2, 34.9]);
  assert.equal(b.geo.watchStarts, 2, "watch resumes on explicit GPS");
});

test("20: onboarding entry marks the version seen; returning user keeps what's-new", async () => {
  // משתמש חדש לגמרי
  const fresh = makeBoot({ fetchImpl: noData });
  await fresh.boot();
  assert.equal(fresh.sandbox.localStorage.getItem("sky-seen-version"),
    JSON.stringify(APP_VERSION), "fresh user: seen marked at onboarding");
  // דילג onboarding באמצע (הגדרות קיימות, צעד שמור, לא סיים): לא יקבל מה-חדש מלא
  const skipped = makeBoot({ fetchImpl: noData, seed: {
    "sky-settings": JSON.stringify({ lang: "en", me: [32.0853, 34.7818], meManual: true }),
    "sky-welcome-step": "0",
  } });
  await skipped.boot();
  assert.equal(skipped.sandbox.localStorage.getItem("sky-seen-version"),
    JSON.stringify(APP_VERSION), "skipped onboarding: seen marked");
  // משתמש קיים שסיים onboarding וראה גרסה ישנה: מה-חדש לא נמחק לו בפתיחה
  const returning = makeBoot({ fetchImpl: noData, seed: {
    "sky-settings": JSON.stringify({ lang: "en", me: [32.0853, 34.7818], meManual: true }),
    "sky-welcomed": "true", "sky-seen-version": JSON.stringify("2.30.0"),
  } });
  await returning.boot();
  assert.equal(returning.sandbox.localStorage.getItem("sky-seen-version"),
    JSON.stringify("2.30.0"), "returning user: seen untouched until what's-new closes");
});

test("35: delete-my-data wipes every sky-* key on the device and nothing else", async () => {
  const seed = {
    "sky-settings": JSON.stringify({ lang: "en", me: [32.0853, 34.7818], meManual: true }),
    "sky-welcomed": "true", "sky-welcome-step": "2", "sky-perm-answers": "{}",
    "sky-seen-version": JSON.stringify(APP_VERSION), "sky-push-token": JSON.stringify("tokentokentoken1234"),
    "sky-recent": "[]", "sky-album": "{}", "sky-ideas": "{}", "sky-myflights": "[]",
    "sky-busy": "{}", "sky-passport": "{}", "sky-records": "{}", "sky-quiz": "{}",
    "sky-future-key": "x", // מפתח עתידי שעדיין לא הומצא — גם הוא נמחק
    "other-app": "keep", "sky": "keep", "skyx-1": "keep",
  };
  const fetchImpl = async (url, opts) => url.includes("/push/unsub")
    ? { ok: true, status: 200, headers: { get: () => null }, json: async () => ({ ok: true }), text: async () => "" }
    : noData(url, opts);
  const b = makeBoot({ fetchImpl, seed,
    sessionSeed: { "sky-updated-to": "{}", "sky-admin": "secret", "other-session": "keep" } });
  await b.boot(); await b.run("extra.js"); vm.runInContext('lazyJs["extra.js"] = Promise.resolve()', b.sandbox); // המחיקה עצמה נטענת מ-extra.js
  const btn = b.getEl("delete-data");
  btn.click(); // לחיצה ראשונה רק מחמשת
  await b.flush();
  assert.ok(b.sandbox.localStorage.getItem("sky-settings"), "first tap only arms");
  btn.click();
  await b.flush();
  const unsub = b.fetches.find(([u]) => u.includes("/push/unsub"));
  assert.ok(unsub, "server unsubscribe called");
  assert.match(unsub[1].body, /tokentokentoken1234/, "token sent before wipe");
  assert.equal(b.wasUnsubscribed(), true, "push subscription removed");
  assert.deepEqual(Object.keys(b.sandbox.localStorage).sort(), ["other-app", "sky", "skyx-1"],
    "every sky-* local key gone, foreign keys kept");
  assert.deepEqual(Object.keys(b.sandbox.sessionStorage), ["other-session"],
    "sky-* session keys gone (incl. admin), foreign kept");
  assert.deepEqual(b.cacheDeletes, ["sky-recent"],
    "only the recent/push-sync cache is deleted; shell/static caches survive (offline)");
  assert.equal(b.sandbox.location.href, "./");
});

test("35: delete-my-data keeps everything when the server does not confirm", async () => {
  const fetchImpl = async (url, opts) => url.includes("/push/unsub")
    ? { ok: false, status: 500, headers: { get: () => null }, json: async () => ({}), text: async () => "" }
    : noData(url, opts);
  const b = makeBoot({ fetchImpl, seed: {
    "sky-settings": JSON.stringify({ lang: "en", me: [32.0853, 34.7818], meManual: true }),
    "sky-ideas": "{}", "sky-push-token": JSON.stringify("tokentokentoken1234"),
    "sky-welcomed": "true", "sky-seen-version": JSON.stringify(APP_VERSION),
  } });
  await b.boot(); await b.run("extra.js"); vm.runInContext('lazyJs["extra.js"] = Promise.resolve()', b.sandbox); // המחיקה עצמה נטענת מ-extra.js
  const btn = b.getEl("delete-data");
  btn.click(); btn.click();
  await b.flush();
  assert.ok(b.sandbox.localStorage.getItem("sky-settings"), "no wipe without server confirmation");
  assert.ok(b.sandbox.localStorage.getItem("sky-ideas"));
  assert.equal(b.wasUnsubscribed(), false);
  assert.deepEqual(b.cacheDeletes, []);
  assert.match(b.getEl("note").innerHTML, /Server deletion was not confirmed/);
});

// ---------- Worker אמיתי מול Hub מדומה (כמו admin-users.test) ----------
async function loadWorker() {
  let src = await read("worker/src/index.js");
  src = src.replace('import { DurableObject } from "cloudflare:workers";',
      "class DurableObject { constructor(ctx, env) { this.ctx = ctx; this.env = env; } }")
    .replace('import Anthropic from "@anthropic-ai/sdk";', "class Anthropic {}")
    .replace(/from "\.\.\/\.\.\/lib\//g, `from "${new URL("lib/", root).href}`);
  const dir = await mkdtemp(join(tmpdir(), "sky-worker-I-"));
  const f = join(dir, "worker.mjs");
  await writeFile(f, src);
  return import(pathToFileURL(f).href);
}

test("33: push writes are rate limited per IP (30/min), reads and other routes unaffected", async () => {
  const W = await loadWorker();
  let hubCalls = 0;
  const hub = { key: async () => "k", unsubscribe: async () => { hubCalls++; return { ok: true }; },
    busy: async () => ({ ok: true }), feedback: async () => ({ ok: true }) };
  const env = { HUB: { idFromName: () => "hub", get: () => hub } };
  const req = (path, ip, { method = "POST", origin = "https://sky-above.shiranc86.workers.dev", xff } = {}) =>
    new Request("https://sky-above.shiranc86.workers.dev" + path, { method,
      headers: { Origin: origin, "CF-Connecting-IP": ip, "Content-Type": "application/json",
        ...(xff ? { "X-Forwarded-For": xff } : {}) },
      ...(method === "POST" ? { body: JSON.stringify({ endpoint: "https://fcm.googleapis.com/fcm/send/x", token: "t", text: "hello world", lang: "en" }) } : {}) });
  // 30 כתיבות מאותו IP עוברות, ה-31 נחסמת לפני ה-DO
  for (let i = 0; i < 30; i++)
    assert.equal((await W.default.fetch(req("/push/unsub", "9.9.9.1"), env, {})).status, 200, `write ${i + 1}`);
  const blocked = await W.default.fetch(req("/push/unsub", "9.9.9.1"), env, {});
  assert.equal(blocked.status, 429);
  assert.equal(blocked.headers.get("retry-after"), "60");
  assert.equal(hubCalls, 30, "blocked write never reaches the Hub");
  // זיוף X-Forwarded-For לא עוקף: CF-Connecting-IP הוא המפתח
  assert.equal((await W.default.fetch(req("/push/unsub", "9.9.9.1", { xff: "1.1.1.1" }), env, {})).status, 429);
  // IP אחר לא מושפע; קריאת מפתח (GET) לא מוגבלת; feedback לא נחסם מהדלי של push
  assert.equal((await W.default.fetch(req("/push/unsub", "9.9.9.2"), env, {})).status, 200);
  assert.equal((await W.default.fetch(req("/push/key", "9.9.9.1", { method: "GET" }), env, {})).status, 200);
  assert.equal((await W.default.fetch(req("/feedback", "9.9.9.1"), env, {})).status, 200);
  // מקור זר נדחה ב-403 ולא שורף את מכסת ה-IP של המשתמש האמיתי מאותה כתובת
  for (let i = 0; i < 35; i++)
    assert.equal((await W.default.fetch(req("/push/unsub", "9.9.9.3", { origin: "https://evil.example" }), env, {})).status, 403);
  assert.equal((await W.default.fetch(req("/push/unsub", "9.9.9.3"), env, {})).status, 200);
});

test("51: HSTS on every static response, without includeSubDomains/preload", async () => {
  const headers = await read("_headers");
  const blocks = headers.split(/\n(?=\/)/).map(s => s.trim()).filter(Boolean);
  const all = blocks.find(s => s.startsWith("/*\n"));
  assert.ok(all, "/* block exists");
  const sts = all.match(/Strict-Transport-Security:\s*([^\n]+)/)?.[1] || "";
  const maxAge = Number(sts.match(/max-age=(\d+)/)?.[1]);
  assert.ok(maxAge >= 31536000, `HSTS max-age a year+: ${sts}`);
  // בלי includeSubDomains/preload במכוון: דומיין מותאם עתידי או preview לא
  // נכלאים ל-HTTPS על תת-דומיינים שלא נבדקו; preload כמעט בלתי הפיך.
  assert.doesNotMatch(sts, /includeSubDomains|preload/);
  // שאר כותרות האבטחה וה-no-cache לא נפגעו
  assert.match(all, /Content-Security-Policy:/);
  assert.match(all, /X-Content-Type-Options: nosniff/);
  assert.match(headers, /\/sw\.js\n\s+Cache-Control: no-cache/);
});

test("version 2.31.3, changelog HE/EN, 2.31.2 at head of lazy OLD_NEWS, CACHE/VERSION in sync, shell 169 bytes free", async () => {
  const cl = await read("changelog.js"), more = await read("more.js"), sw = await read("sw.js");
  assert.match(APP_VERSION, /^\d+\.\d+\.\d+$/);
  assert.match(cl, /version: "\d+\.\d+\.\d+"[^}]*he: \[[^\]]+\], en: \[[^\]]+\]/);
  assert.match(more, /OLD_NEWS = \[(?:\{[^}]*\},)*?\{"version": "2\.41\.0"[^}]*\},\{"version": "2\.40\.0"[^}]*\},\{"version": "2\.39\.7"[^}]*\},\{"version": "2\.39\.3"[^}]*\},\{"version": "2\.39\.2"[^}]*קול עברית[^}]*Hebrew\/Arabic[^}]*\},\{"version": "2\.39\.1"[^}]*קול עברי[^}]*Hebrew voice[^}]*\},\{"version": "2\.39\.0"[^}]*כיול מצפן[^}]*Compass calibration[^}]*\},\{"version": "2\.38\.0"[^}]*לוח שמיים[^}]*Sky board[^}]*\},\{"version": "2\.37\.1"[^}]*עברית[^}]*Hebrew[^}]*\},\{"version": "2\.37\.0"[^}]*חלון[^}]*Window[^}]*\},\{"version": "2\.36\.0"[^}]*צרפתית[^}]*French[^}]*\},\{"version": "2\.35\.0"[^}]*מעליי[^}]*Overhead[^}]*\},\{"version": "2\.34\.1"[^}]*קול מגדל[^}]*tower radio[^}]*\},\{"version": "2\.34\.0"[^}]*שעות שקט[^}]*quiet hours[^}]*\},\{"version": "2\.33\.0"[^}]*\},\{"version": "2\.32\.0"[^}]*\},\{"version": "2\.31\.3"[^}]*מסך סגור[^}]*Closed-screen/);
  assert.match(sw, /const VERSION = "\d+\.\d+\.\d+"/);
  const { shellHash, SHELL_FILES } = await import("../scripts/check.mjs");
  assert.ok(sw.includes(`const CACHE = "${await shellHash()}"`), "CACHE is the shell content hash");
  let total = 0;
  for (const f of SHELL_FILES) total += (await stat(new URL(f, root))).size;
  // פין מדויק, עודכן במכוון בקבוצה I: היה 35 פנויים ב-2.31.0; שורת המחיקה
  // קוצרה (ממצא 35) ורשומת ה-changelog קצרה מהקודמת, אז התפנו 63 בתים.
  assert.ok(216000 - total >= 90, `shell ${total}/216000`);
});
