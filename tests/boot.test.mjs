// קבוצה H (ממצאים 13, 14, 39, חלקי 41) על 2.30.9 -> 2.31.0: טסט boot
// אמיתי וחוסם ב-npm test. לא regex על טקסט: סקריפטי ה-shell רצים בסדר של
// index.html ואחריהם קבצי ה-lazy, ב-vm עם DOM/Leaflet מדומים, בלי טיימרים
// אמיתיים ובלי רשת (fetch מדומה, AbortSignal.timeout מדומה — לקח CI:
// טיימר unref'd כהתעוררות יחידה נופל על runner מהיר). רגרסיית boot כמו
// 2.14.0 (ReferenceError בפתיחה, id חסר, גלובל חסר, סדר טעינה) נופלת כאן.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir, stat } from "node:fs/promises";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import vm from "node:vm";
import { validatePrBody } from "../scripts/check-pr-body.mjs";
import { simExitCode } from "../scripts/user-sim-exit.mjs";

const root = new URL("../", import.meta.url);
const read = p => readFile(new URL(p, root), "utf8");
const exec = promisify(execFile);
const html = await read("index.html");
const APP_VERSION = (await read("changelog.js")).match(/APP_VERSION = "([\d.]+)"/)[1];
const LAZY = ["more.js", "extra.js", "ideas.js", "ideas2.js", "ideas3.js", "pointer.js", "board.js", "voice.js"];

test("boot: every JS/MJS file in the repo parses", async () => {
  const files = [];
  for (const d of ["", "lib/", "api/", "scripts/", "worker/src/", "legacy/", "tests/"])
    for (const f of await readdir(new URL(d || ".", root)))
      if (/\.(js|mjs)$/.test(f)) files.push(new URL(d + f, root).pathname);
  assert.ok(files.length >= 90, files.join(","));
  // תהליך אחד מפרסר הכל (vm.Script ל-js, SourceTextModule ל-mjs בלי להריץ):
  // node --check לכל קובץ בנפרד עלה ~11 שניות על runner חלש.
  const parseAll = `
    const vm = require("node:vm"), fs = require("node:fs");
    let bad = 0;
    for (const f of process.argv.slice(1)) {
      try {
        const code = fs.readFileSync(f, "utf8");
        if (f.endsWith(".mjs")) new vm.SourceTextModule(code, { identifier: f });
        else try { new vm.Script(code, { filename: f }); }
          catch { new vm.SourceTextModule(code, { identifier: f }); } // worker/src/index.js הוא ESM
      } catch (e) { bad++; console.error(f + ": " + e.message); }
    }
    process.exit(bad ? 1 : 0);`;
  await exec(process.execPath, ["--experimental-vm-modules", "-e", parseAll, ...files]);
});

// ---------- DOM/Leaflet מדומים ----------
const indexIds = new Set([...html.matchAll(/id="([^"]+)"/g)].map(m => m[1]));

function makeBoot({ seed = {}, fetchImpl, leaflet = true, hash = "" } = {}) {
  const els = new Map(), timers = [], fetches = [], markers = [], winListeners = {}, docListeners = {};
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
    if (!indexIds.has(id) && !els.has(id)) return null; // כמו דפדפן: id חסר = null
    if (!els.has(id)) els.set(id, new El(id));
    return els.get(id);
  };
  for (const m of html.matchAll(/<[^>]*\bid="([^"]+)"[^>]*>/g))
    if (/\bhidden\b/.test(m[0])) getEl(m[1]).hidden = true;
  const i18n = attr => [...html.matchAll(new RegExp(`data-i18n${attr}="([^"]+)"`, "g"))]
    .map(m => { const e = new El(); e.dataset["i18n" + attr.replace(/-(\w)/, (_, c) => c.toUpperCase())] = m[1]; return e; });
  const storage = init => {
    const m = new Map(Object.entries(init || {}));
    return { getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)),
      removeItem: k => m.delete(k), clear: () => m.clear(),
      key: i => [...m.keys()][i] ?? null, get length() { return m.size; } };
  };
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
  const L = { map: leaflet === "map-throws" ? () => { throw new Error("map boom"); } : () => mapObj, tileLayer: () => layer(),
    marker: () => { const m = layer(); markers.push(m); return m; },
    circle: () => layer(), polyline: () => layer(), polygon: () => layer(), layerGroup: () => layer(),
    divIcon: o => o, icon: o => o, latLng: (a, b) => ({ lat: a, lng: b }) };
  const documentEl = new El(); documentEl.lang = ""; documentEl.dir = "";
  const sandbox = {
    console, URL, URLSearchParams, Intl, JSON, Math, Date, Promise, Set, Map, WeakMap,
    Array, Object, String, Number, Boolean, RegExp, Error, TypeError, Uint8Array, ArrayBuffer,
    // טיימרים מדומים: נרשמים, לא רצים. דטרמיניסטי, בלי תלות ב-ref/unref.
    setTimeout: (_fn, ms) => { timers.push(["timeout", ms]); return timers.length; },
    clearTimeout() {},
    setInterval: (_fn, ms) => { timers.push(["interval", ms]); return timers.length; },
    clearInterval() {},
    requestAnimationFrame: () => { timers.push(["raf", 0]); return 1; }, cancelAnimationFrame() {},
    fetch: async (url, opts) => { fetches.push(String(url)); return fetchImpl(String(url), opts); },
    navigator: { language: "he-IL", userAgent: "boot-test", onLine: true, geolocation: null,
      permissions: null, vibrate: () => true },
    localStorage: storage(seed), sessionStorage: storage(),
    location: { search: "", hash, href: "https://sky-above.shiranc86.workers.dev/",
      origin: "https://sky-above.shiranc86.workers.dev", pathname: "/", reload() {}, assign() {} },
    history: { pushState() {}, replaceState() {}, back() {} },
    matchMedia: q => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} }),
    addEventListener: (ev, fn) => { (winListeners[ev] ||= []).push(fn); },
    removeEventListener: (ev, fn) => { winListeners[ev] = (winListeners[ev] || []).filter(f => f !== fn); },
    dispatchEvent: ev => { for (const fn of winListeners[ev.type] || []) fn(ev); return true; },
    scrollTo() {},
    innerWidth: 390, innerHeight: 700, devicePixelRatio: 2,
    AbortController,
    // בלי AbortSignal.timeout האמיתי: הוא טיימר unref'd, לא התעוררות בטסט.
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
      delete: async () => false },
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
      removeEventListener: (ev, fn) => { docListeners[ev] = (docListeners[ev] || []).filter(f => f !== fn); },
    },
  };
  if (leaflet) sandbox.L = L;
  sandbox.window = sandbox; sandbox.self = sandbox; sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  const run = async file => vm.runInContext(await read(file), sandbox, { filename: file });
  const flush = async () => { for (let i = 0; i < 40; i++) await Promise.resolve(); };
  const hashTo = h => { sandbox.location.hash = h; for (const fn of winListeners.hashchange || []) fn({ type: "hashchange" }); };
  return { sandbox, els, timers, fetches, markers, getEl, run, flush, winListeners, docListeners, hashTo };
}

const shellOrder = () => [...html.matchAll(/<script[^>]*\bsrc="([^"]+)"/g)].map(m => m[1]);
const noData = async () => ({ ok: false, status: 404, headers: { get: () => null },
  json: async () => ({}), text: async () => "" });

test("boot: fresh Hebrew user opens in Hebrew RTL, honest no-data state", async () => {
  const srcs = shellOrder();
  assert.deepEqual(srcs,
    ["lang.js", "vendor/leaflet.js", "lf.js", "data.js", "config.js", "cats.js", "changelog.js", "sentry.js", "clarity.js", "app.js"],
    "סדר טעינת shell השתנה");
  assert.ok(srcs.indexOf("lf.js") === srcs.findIndex(s => s.includes("leaflet")) + 1, "2.47, fix 30: the map library fallback runs right after Leaflet");
  assert.ok(srcs.some(s => s.includes("leaflet")), "Leaflet חסר מה-shell");
  const b = makeBoot({ fetchImpl: noData });
  for (const f of srcs.filter(s => !s.startsWith("http") && !s.startsWith("vendor/"))) await b.run(f);
  await b.flush();
  // גלובלים מהסקריפטים המוקדמים, כמו שהדפדפן רואה אותם
  assert.ok(b.sandbox.TYPES.B738 && b.sandbox.AIRLINES_EN.ELY);
  assert.equal(b.sandbox.API_URL, "/api");
  assert.ok(Array.isArray(b.sandbox.CATS) && b.sandbox.CATS.length >= 5);
  assert.equal(typeof b.sandbox.alertStageDue, "function");
  assert.equal(b.sandbox.APP_VERSION, APP_VERSION);
  assert.equal(b.sandbox.CHANGELOG[0].version, APP_VERSION);
  assert.ok(b.sandbox.CHANGELOG[0].he[0] && b.sandbox.CHANGELOG[0].en[0]);
  // משתמש חדש: אנגלית, כותרת, מצב כן כשאין נתונים (לא "טוען" לנצח)
  assert.equal(b.sandbox.document.title, "השמיים מעלינו");
  assert.equal(b.sandbox.document.documentElement.dir, "rtl");
  assert.equal(b.getEl("count").textContent, "אין חיבור לנתוני טיסות", "count pill says error, not loading forever (deep scan 10)");
  assert.equal(b.getEl("status").textContent, "מחכה לנתוני טיסות…");
  assert.equal(b.getEl("note").hidden, false);
  assert.match(b.getEl("note").innerHTML, /אין כרגע חיבור לנתוני הטיסות/); assert.doesNotMatch(b.getEl("note").innerHTML, /שרת 404|demo-btn/);
  assert.ok(b.fetches.some(u => u.includes("changelog.js")), "בדיקת גרסה בכניסה");
  assert.ok(b.fetches.some(u => u.includes("/planes?")), "טעינת מטוסים בכניסה");
  for (const ms of [300000, 2000, 1000])
    assert.ok(b.timers.some(([k, v]) => k === "interval" && v === ms), `interval ${ms}`);
  // קבצי lazy רצים אחרי app.js ומגדירים את הגלובל ש-loadJs מאמת (ממצא 25)
  for (const f of LAZY) await b.run(f);
  await b.flush();
  assert.equal(b.sandbox.__skyMore, true);
  for (const g of ["skyIdeas", "skyIdeas2", "skyIdeas3", "openSkyPointer", "openTlvBoard"])
    assert.ok(b.sandbox[g], `lazy global ${g}`);
  assert.ok(b.sandbox.OLD_NEWS.length > 10, "OLD_NEWS נטען מה-lazy");
});

test("boot: returning Hebrew user with live data sees count, sources and RTL", async () => {
  const plane = { hex: "4ca123", flight: "ELY001", r: "4X-EKA", t: "B738",
    lat: 32.5, lon: 34.7818, gs: 250, track: 0, alt_baro: 20000, seen_pos: 0 };
  const fetchImpl = async url => url.includes("changelog.js")
    ? { ok: true, status: 200, headers: { get: () => null }, json: async () => ({}),
        text: async () => `window.APP_VERSION = "${APP_VERSION}";` }
    : { ok: true, status: 200, headers: { get: () => null }, text: async () => "",
        json: async () => ({ ac: [plane], now: Date.now(), sources: ["adsb.fi", "adsb.lol"], failed: [] }) };
  const b = makeBoot({ fetchImpl, seed: {
    "sky-settings": JSON.stringify({ lang: "he", me: [32.0853, 34.7818], meManual: true,
      sound: false, voice: false, alerts: ["wide"], overAdded: true, sosAdded: true }),
    "sky-welcomed": "true",
    "sky-seen-version": JSON.stringify(APP_VERSION),
  } });
  for (const f of shellOrder().filter(s => !s.startsWith("http") && !s.startsWith("vendor/"))) await b.run(f);
  await b.flush();
  assert.equal(b.sandbox.document.title, "השמיים מעלינו");
  assert.equal(b.sandbox.document.documentElement.lang, "he");
  assert.equal(b.sandbox.document.documentElement.dir, "rtl");
  assert.match(b.getEl("count").textContent, /^מטוס אחד ברדיוס 90 ק״מ$/);
  assert.match(b.getEl("status").textContent, /עודכן לפני \d+ שניות/);
  assert.match(b.getEl("status").textContent, /adsb\.fi, adsb\.lol/);
  assert.ok(b.markers.length >= 2, "סמן מיקום + סמן מטוס נוצרו");
  // פתיחת כרטיס בקוד השלם: פונקציה שהוגדרה בטעות בתוך פונקציה אחרת נופלת כאן (2.60.0)
  const lg = b.sandbox.L.layerGroup; Object.assign(b.sandbox.L, { circleMarker: b.sandbox.L.polyline, layerGroup: (...a) => Object.assign(lg(...a), { getLayers: () => [] }) }); await b.run("more.js"); await b.run("extra.js"); vm.runInContext('lazyJs["more.js"] = lazyJs["extra.js"] = Promise.resolve(); pick("4ca123"); wipeData', b.sandbox); await b.flush();
  assert.match(b.getEl("sheet").innerHTML, /class="extra"/);
  assert.ok(!b.fetches.some(u => /planespotters|plnspttrs/.test(u)), "SCAN-A: opening a card asks no one for a photo, also before the server answered what is off");
});

test("boot: Leaflet missing fails honestly with retry, not a stuck loading screen", async () => {
  const b = makeBoot({ fetchImpl: noData, leaflet: false });
  for (const f of ["lang.js", "data.js", "config.js", "cats.js", "changelog.js"]) await b.run(f);
  await assert.rejects(() => b.run("app.js"), /Leaflet failed to load/);
  assert.equal(b.getEl("count").textContent, "טוען…");
  assert.equal(b.getEl("note").hidden, false);
  assert.match(b.getEl("note").innerHTML, /המפה לא נטענה/);
  assert.ok(b.getEl("map-retry"), "כפתור ניסיון חוזר נוצר");
});

test("boot: Leaflet failure is handled, not a js-error, and early handlers do not TDZ", async () => {
  // רגרסיית explorer ב-CI: ה-throw שעוצר את ה-boot נרשם כ-js-error לא-מטופל,
  // והמאזינים המוקדמים שנרשמו לפני כשל המפה (visibilitychange, update-dismiss)
  // נפלו ב-TDZ על voicePend/dropTop כשמנוע הקול מעולם לא אותחל.
  const b = makeBoot({ fetchImpl: noData, leaflet: false });
  for (const f of ["lang.js", "data.js", "config.js", "cats.js", "changelog.js"]) await b.run(f);
  await assert.rejects(() => b.run("app.js"), /Leaflet failed to load/);
  // הדפדפן יורה error event על ה-throw; ה-handler חייב למנוע דיווח כשגיאה
  // לא-מטופלת (preventDefault), אבל לא לבלוע שגיאות אחרות.
  const errHandlers = b.winListeners.error || [];
  assert.ok(errHandlers.length, "handler שמסמן את כשל Leaflet כמטופל נרשם");
  let prevented = false;
  for (const fn of errHandlers) fn({ error: new Error("Leaflet failed to load"),
    message: "Uncaught Error: Leaflet failed to load", preventDefault: () => { prevented = true; } });
  assert.equal(prevented, true, "כשל Leaflet המטופל לא מדווח כ-js-error");
  prevented = false;
  for (const fn of errHandlers) fn({ error: new Error("boom"), message: "Uncaught Error: boom",
    preventDefault: () => { prevented = true; } });
  assert.equal(prevented, false, "שגיאות אחרות לא נבלעות");
  // סגירת פס העדכון לפני שמנוע הקול אותחל: stopAlertSound + dropTop בלי TDZ
  b.getEl("update-bar").hidden = false;
  b.getEl("update-dismiss").click();
  assert.equal(b.getEl("update-bar").hidden, true, "update-dismiss סוגר את הפס גם בכשל Leaflet");
  // מעבר לרקע (הסתרת הדף) באותו מצב: stopAlertSound מלא בלי TDZ על voicePend
  assert.ok(b.docListeners.visibilitychange?.length, "מאזין visibilitychange מוקדם נרשם");
  b.sandbox.document.hidden = true;
  for (const fn of b.docListeners.visibilitychange) fn({ type: "visibilitychange" });
  b.sandbox.document.hidden = false;
  for (const fn of b.docListeners.visibilitychange) fn({ type: "visibilitychange" });
  await b.flush();
});

test("boot: choosing Hebrew works even when Leaflet fails (UI not stuck in English)", async () => {
  // רגרסיה 2.37.1: מאזין השפה נרשם רק אחרי אתחול המפה, אז כשל Leaflet
  // השאיר ממשק אנגלית ובחירת עברית לא עשתה כלום ולא נשמרה.
  const b = makeBoot({ fetchImpl: noData, leaflet: false,
    seed: { "sky-settings": JSON.stringify({ lang: "en" }), "sky-welcomed": "true" } });
  for (const f of ["lang.js", "data.js", "config.js", "cats.js", "changelog.js"]) await b.run(f);
  await assert.rejects(() => b.run("app.js"), /Leaflet failed to load/);
  const sel = b.getEl("lang");
  assert.equal(sel.value, "en");
  assert.ok(sel.listeners.change?.length, "מאזין שפה נרשם לפני אתחול המפה");
  sel.value = "he";
  for (const fn of sel.listeners.change) fn({ target: sel });
  assert.equal(b.sandbox.document.documentElement.lang, "he");
  assert.equal(b.sandbox.document.documentElement.dir, "rtl");
  assert.equal(b.sandbox.document.title, "השמיים מעלינו");
  assert.equal(b.getEl("count").textContent, "טוען…");
  assert.equal(JSON.parse(b.sandbox.localStorage.getItem("sky-settings")).lang, "he",
    "הבחירה נשמרת ותחזיק אחרי רענון");
  // וחזרה לאנגלית באותו מסלול
  sel.value = "en";
  for (const fn of sel.listeners.change) fn({ target: sel });
  assert.equal(b.sandbox.document.documentElement.dir, "ltr");
  assert.equal(JSON.parse(b.sandbox.localStorage.getItem("sky-settings")).lang, "en");
});

test("boot: Leaflet fails, settings still opens via nav/hashchange and Hebrew select is reachable and saves", async () => {
  // BLOCK סקירת עברית: route/hashchange נרשמו רק אחרי אתחול המפה, אז בכשל
  // Leaflet ‏#settings נשאר hidden ובחירת השפה לא הייתה נגישה בכלל.
  const seed = { "sky-settings": JSON.stringify({ lang: "en" }), "sky-welcomed": "true" };
  const shell = ["lang.js", "data.js", "config.js", "cats.js", "changelog.js"];
  const b = makeBoot({ fetchImpl: noData, leaflet: false, seed });
  for (const f of shell) await b.run(f);
  await assert.rejects(() => b.run("app.js"), /Leaflet failed to load/);
  assert.equal(b.getEl("settings").hidden, true);
  assert.equal(b.getEl("main").hidden, false);
  assert.ok(b.winListeners.hashchange?.length, "hashchange מוקדם נרשם לפני כשל המפה");
  // ניווט כמו לחיצה על טאב ההגדרות: ה-anchor משנה hash, הדפדפן יורה hashchange
  b.hashTo("#settings");
  assert.equal(b.getEl("settings").hidden, false, "הגדרות נראות בכשל Leaflet");
  assert.equal(b.getEl("main").hidden, true);
  assert.equal(String(b.getEl("nav-settings").getAttribute("aria-expanded")), "true");
  assert.equal(b.getEl("nav-settings").getAttribute("aria-current"), "page");
  // ה-select נגיש בתוך ההגדרות הנראות, ובחירת עברית נשמרת ומתרגמת שגיאה/נסה-שוב
  const sel = b.getEl("lang");
  sel.value = "he";
  for (const fn of sel.listeners.change) fn({ target: sel });
  assert.equal(JSON.parse(b.sandbox.localStorage.getItem("sky-settings")).lang, "he");
  assert.equal(b.sandbox.document.documentElement.dir, "rtl");
  assert.equal(b.getEl("count").textContent, "טוען…");
  assert.equal(b.getEl("status").textContent, "מחכה לנתוני טיסות…", "note is the one map-fail message");
  assert.match(b.getEl("note").firstChild.textContent, /המפה לא נטענה/);
  assert.equal(b.getEl("note").querySelector("button").textContent, "לנסות שוב");
  // לחיצה שנייה על טאב ההגדרות סוגרת גם בכשל (toggle), וחזרה למפה
  const nav = b.getEl("nav-settings");
  let prevented = false;
  nav.onclick({ preventDefault: () => { prevented = true; } });
  assert.equal(prevented, true);
  assert.equal(b.sandbox.location.hash, "#home");
  b.hashTo("#home");
  assert.equal(b.getEl("settings").hidden, true);
  assert.equal(b.getEl("main").hidden, false);
  assert.equal(String(nav.getAttribute("aria-expanded")), "false");
  // כניסה ישירה עם #settings בכשל: ההגדרות פתוחות מיד, וגם אם applyLang
  // נופל (אלמנט חסר) השגיאה/נסה-שוב וההגדרות לא נופלות איתו
  const b2 = makeBoot({ fetchImpl: noData, leaflet: false, seed, hash: "#settings" });
  for (const f of shell) await b2.run(f);
  b2.els.set("lead", null); // applyLang יזרוק על $("lead")
  await assert.rejects(() => b2.run("app.js"), /Leaflet failed to load/);
  assert.equal(b2.getEl("settings").hidden, false, "הגדרות פתוחות בכניסה ישירה ל-#settings");
  assert.equal(b2.getEl("note").hidden, false, "שגיאה מוצגת גם כש-applyLang נופל");
  assert.ok(b2.getEl("map-retry"), "נסה-שוב נוצר גם כש-applyLang נופל");
  const sel2 = b2.getEl("lang");
  sel2.value = "he";
  for (const fn of sel2.listeners.change) fn({ target: sel2 });
  assert.equal(JSON.parse(b2.sandbox.localStorage.getItem("sky-settings")).lang, "he");
  assert.equal(b2.getEl("count").textContent, "טוען…",
    "count מתורגם לפני applyLang, גם כשהוא נופל");
  assert.equal(b2.getEl("status").textContent, "מחכה לנתוני טיסות…");
  // כשל מאוחר (Leaflet נטען, L.map זורק): אותה נגישות, count/status מתורגמים
  const b3 = makeBoot({ fetchImpl: noData, leaflet: "map-throws", seed });
  for (const f of shell) await b3.run(f);
  await assert.rejects(() => b3.run("app.js"), /map boom/);
  b3.hashTo("#settings");
  assert.equal(b3.getEl("settings").hidden, false, "הגדרות נראות גם בכשל מאוחר");
  const sel3 = b3.getEl("lang");
  sel3.value = "he";
  for (const fn of sel3.listeners.change) fn({ target: sel3 });
  assert.equal(JSON.parse(b3.sandbox.localStorage.getItem("sky-settings")).lang, "he");
  assert.equal(b3.getEl("count").textContent, "אין חיבור לנתוני טיסות");
  assert.match(b3.getEl("status").textContent, /המפה לא נטענה/);
  // boot תקין: ה-route הרגיל שולט, ה-handler המוקדם לא מתערב ב-toggle
  const b4 = makeBoot({ fetchImpl: noData, seed: {
    "sky-settings": JSON.stringify({ lang: "en", me: [32.0853, 34.7818], meManual: true }),
    "sky-welcomed": "true", "sky-seen-version": JSON.stringify(APP_VERSION) } });
  for (const f of [...shell, "app.js"]) await b4.run(f);
  await b4.flush();
  b4.hashTo("#settings");
  assert.equal(b4.getEl("settings").hidden, false);
  assert.equal(b4.getEl("main").hidden, true);
  let prevented4 = false;
  b4.getEl("nav-settings").onclick({ preventDefault: () => { prevented4 = true; } });
  assert.equal(prevented4, false, "ב-boot תקין ה-onclick המוקדם לא חוטף את ה-toggle הרגיל");
  assert.equal(b4.sandbox.location.hash, "#settings");
  b4.hashTo("#home");
  assert.equal(b4.getEl("settings").hidden, true);
  assert.equal(b4.getEl("main").hidden, false);
});

test("boot: every $(\"id\") in app+lazy exists in index.html or is created dynamically", async () => {
  const sources = {};
  for (const f of ["app.js", ...LAZY]) sources[f] = await read(f);
  const known = new Set(indexIds);
  for (const s of [html, ...Object.values(sources)])
    for (const m of s.matchAll(/id=["']([a-z0-9-]+)["']/g)) known.add(m[1]);
  for (const [f, s] of Object.entries(sources))
    for (const m of s.matchAll(/\$\("([a-z0-9-]+)"\)/g))
      assert.ok(known.has(m[1]), `${f} references missing #${m[1]}`);
});

test("review gate: PR body must name reviewer, reviewed commit and what was not checked", async () => {
  const goodHe = "## סקירת מומחה\n- מחבר: fixer\n- סוקר: code-reviewer (לא המחבר)\n- Commit שנסקר: abc1234\n- מה נבדק: diff מלא, טסטים\n- ממצאים ותוצאתם: אין קריטי/גבוה\n- מה לא נבדק: מכשיר אמיתי\n";
  const goodEn = "## Review\n- Author: fixer\n- Reviewer: qa-tester (not the author)\n- Reviewed commit: 0123abc\n- What was checked: full diff, tests\n- Findings: none critical/high\n- Not checked: real device\n";
  assert.deepEqual(validatePrBody(goodHe), []);
  assert.deepEqual(validatePrBody(goodEn), []);
  assert.ok(validatePrBody("review running").length >= 5);
  assert.ok(validatePrBody(goodHe.replace("code-reviewer (לא המחבר)", "טרם רץ")).length >= 1);
  assert.ok(validatePrBody(goodEn.replace("qa-tester (not the author)", "the author")).length >= 1);
  assert.ok(validatePrBody(goodEn.replace("qa-tester (not the author)", "pending (not the author)")).length >= 1);
  assert.ok(validatePrBody(goodHe.replace("abc1234", "main")).length >= 1);
  // רגרסיה (הערת סקירה בינונית, קבוצה H): placeholder שפותח ערך או שהוא
  // ערכו העיקרי חסום בכל שדה, לא רק בסוקר — שלוש העקיפות שעברו קודם:
  assert.ok(validatePrBody(goodEn.replace("none critical/high", "pending results")).includes("ממצאים ותוצאתם / Findings"));
  assert.ok(validatePrBody(goodEn.replace("full diff, tests", "running now")).includes("מה נבדק / What was checked"));
  assert.ok(validatePrBody(goodEn.replace("0123abc", "pending abc1234")).includes("Commit שנסקר (hash) / Reviewed commit (hash)"));
  assert.ok(validatePrBody(goodEn.replace("none critical/high", "results pending")).length >= 1, "placeholder כערך עיקרי בערך קצר");
  assert.ok(validatePrBody(goodEn.replace("none critical/high", "**pending** results")).length >= 1, "קישוט markdown לא עוקף");
  assert.ok(validatePrBody(goodEn.replace("real device", "TBD later")).length >= 1);
  assert.ok(validatePrBody(goodHe.replace("אין קריטי/גבוה", "טרם הסתיימה")).length >= 1);
  // אבל המילה באמצע משפט ממשי לגיטימית ולא שוברת גוף תקין, עברית ואנגלית:
  assert.deepEqual(validatePrBody(goodEn.replace("none critical/high",
    "1 medium fixed: a pending utterance was swallowed while running, re-tested ok")), []);
  assert.deepEqual(validatePrBody(goodHe.replace("אין קריטי/גבוה",
    "1 בינוני תוקן — התראה שהייתה pending נבלעה, נבדק מחדש ועובר")), []);
  const tpl = await read(".github/pull_request_template.md");
  for (const k of ["מחבר", "סוקר", "Commit שנסקר", "מה נבדק", "ממצאים ותוצאתם", "מה לא נבדק"])
    assert.ok(tpl.includes(k), k);
  assert.equal(validatePrBody(tpl).length, 6, "תבנית ריקה לא עוברת את השער");
});

test("user-sim exit codes: fail/error/crash is 1, tool failure is 2, warn-only is 0", () => {
  const run = over => ({ steps: [{ status: "ok", issues: [] }], errors: [], ...over });
  assert.equal(simExitCode([run({})]), 0);
  assert.equal(simExitCode([run({ steps: [{ status: "warn", issues: [{ kind: "overflow" }] }] })]), 0);
  assert.equal(simExitCode([run({ steps: [{ status: "fail", issues: [] }] })]), 1);
  assert.equal(simExitCode([run({ errors: ["TypeError: x"] })]), 1);
  assert.equal(simExitCode([run({}), run({ crashed: "browser died", steps: [] })]), 1);
  assert.equal(simExitCode([run({ crashed: "browser died", steps: [] })]), 2);
  assert.equal(simExitCode([]), 2);
});

test("39/41: single yellow is owner decision everywhere; help names only live sources", async () => {
  const quality = await read(".claude/QUALITY.md");
  assert.doesNotMatch(quality, /צבע אחד לכל המטוסים.*אנטי-דפוס/);
  assert.match(quality, /צהוב אחד לכל המטוסים הוא הכרעת בעלים/);
  for (const f of [".claude/agents/designer.md", ".claude/agents/ui-ux-reviewer.md"]) {
    const s = await read(f);
    assert.doesNotMatch(s, /one color for all planes/, f);
    assert.match(s, /single yellow.*owner decision/i, f);
  }
  const more = await read("more.js");
  assert.doesNotMatch(more, /helpText: "[^"]*OpenSky/);
  assert.match(more, /helpText: "המטוסים מגיעים ממקורות ADS-B פתוחים \(adsb\.fi, adsb\.lol ו-FlyItalyADSB\)/);
  assert.match(more, /helpText: "Planes come from open ADS-B sources \(adsb\.fi, adsb\.lol and FlyItalyADSB\)/);
});

test("version 2.31.3, changelog HE/EN, 2.31.2 at head of lazy OLD_NEWS, shell 169 bytes free", async () => {
  const cl = await read("changelog.js"), more = await read("more.js"), sw = await read("sw.js");
  assert.match(cl, /APP_VERSION = "\d+\.\d+\.\d+"/);
  assert.match(cl, /version: "\d+\.\d+\.\d+"[^}]*he: \[[^\]]+\], en: \[[^\]]+\]/);
  assert.match(more, /OLD_NEWS = \[(?:\{[^}]*\},)*?\{"version": "2\.41\.0"[^}]*\},\{"version": "2\.40\.0"[^}]*\},\{"version": "2\.39\.7"[^}]*\},\{"version": "2\.39\.3"[^}]*\},\{"version": "2\.39\.2"[^}]*קול עברית[^}]*Hebrew\/Arabic[^}]*\},\{"version": "2\.39\.1"[^}]*קול עברי[^}]*Hebrew voice[^}]*\},\{"version": "2\.39\.0"[^}]*כיול מצפן[^}]*Compass calibration[^}]*\},\{"version": "2\.38\.0"[^}]*לוח שמיים[^}]*Sky board[^}]*\},\{"version": "2\.37\.1"[^}]*עברית[^}]*Hebrew[^}]*\},\{"version": "2\.37\.0"[^}]*חלון[^}]*Window[^}]*\},\{"version": "2\.36\.0"[^}]*צרפתית[^}]*French[^}]*\},\{"version": "2\.35\.0"[^}]*מעליי[^}]*Overhead[^}]*\},\{"version": "2\.34\.1"[^}]*קול מגדל[^}]*tower radio[^}]*\},\{"version": "2\.34\.0"[^}]*שעות שקט[^}]*quiet hours[^}]*\},\{"version": "2\.33\.0"[^}]*\},\{"version": "2\.32\.0"[^}]*\},\{"version": "2\.31\.3"[^}]*מסך סגור[^}]*Closed-screen/);
  assert.match(sw, /const VERSION = "\d+\.\d+\.\d+"/);
  const { shellHash, SHELL_FILES } = await import("../scripts/check.mjs");
  assert.ok(sw.includes(`const CACHE = "${await shellHash()}"`), "CACHE is the shell content hash");
  let total = 0;
  for (const f of SHELL_FILES) total += (await stat(new URL(f, root))).size;
  assert.ok(218000 - total >= 90, // פין עודכן במכוון 2.63.1: מפות Esri מורשות + גיבוי OSM, +2KB
    `shell ${total}/218000`);
});
