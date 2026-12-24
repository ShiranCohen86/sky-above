// תיקוני ערב 24.12.2026. כל טסט מריץ את הקוד עצמו (vm / import), חוץ מ-CSP שהוא חוזה של קובץ כותרות.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import { handleApi } from "../lib/api.mjs";
import { spendGlobal } from "../lib/budget.mjs";

const read = f => readFile(new URL("../" + f, import.meta.url), "utf8");
const flush = async (n = 20) => { for (let i = 0; i < n; i++) await new Promise(r => setImmediate(r)); };

test("CLARITY-mask-sheets: every area that can show a saved place is masked", async () => {
  const ids = ["alerts-sheet", "nearlist", "note", "alerts", "settings", "sheet", "infobox"];
  const els = ids.map(id => ({ id, nodeType: 1, attrs: {}, setAttribute(k, v) { this.attrs[k] = v; }, matches(sel) { return sel.split(",").includes("#" + this.id); } }));
  const root = { nodeType: 1, matches: () => false, setAttribute() {}, querySelectorAll(sel) { return els.filter(e => e.matches(sel)); } };
  const sb = { location: { pathname: "/", reload() {} }, Date, setTimeout: () => 0,
    fetch: async () => ({ json: async () => ({ enabled: true, id: "abc123XYZ9", until: Date.now() + 3600000 }) }),
    document: { documentElement: root, hidden: false, head: { appendChild() {} }, createElement: () => ({}), addEventListener() {} },
    MutationObserver: class { observe() {} } };
  sb.window = sb;
  vm.createContext(sb);
  vm.runInContext(await read("clarity.js"), sb);
  await flush();
  for (const e of els) assert.equal(e.attrs["data-clarity-mask"], "true", "#" + e.id);
});

test("OPS-weather-budget: one fetch is counted as the 2 upstream calls; same fetches per minute, 8000 calls per day", async () => {
  const mem = () => { const m = new Map(); return { get: async k => m.get(k), put: async (k, v) => { m.set(k, v); } }; };
  let calls = 0, cell = 0; // תא חדש בכל בקשה: מטמון השרת משותף לכל הטסט
  const fetcher = async () => { calls++; return { ok: true, json: async () => ({ current: { cloud_cover: 10 } }) }; };
  const run = async (storage, n, env = {}) => {
    let ok = 0;
    for (let i = 0; i < n; i++) {
      const r = await handleApi(new Request(`https://x/api/weather?lat=${(10 + ++cell / 10).toFixed(2)}&lon=34.78`, { headers: { "CF-Connecting-IP": "10.9." + (i % 250) + ".1" } }),
        env, { cache: null, fetcher, spend: e => spendGlobal(storage, e) });
      if ((await r.json()).ok) ok++;
    }
    return ok;
  };
  const one = mem();
  await run(one, 1);
  const gb = await one.get("gb");
  assert.equal(calls, 2);
  assert.equal(gb["weather-min"].n, calls);
  assert.equal(gb["weather-day"].n, calls);
  calls = 0;
  assert.equal(await run(mem(), 25), 20, "20 fetches a minute, as before");
  assert.equal(calls, 40);
  calls = 0;
  const day = mem();
  await day.put("gb", { "weather-day": { n: 7998, at: Date.now() } });
  assert.equal(await run(day, 3), 1, "the day cap stays 8000 calls");
  assert.equal(calls, 2);
});

test("I18N-live-labels: a language switch updates the search button and clears the screen-reader line at once", async () => {
  const listeners = {}, span = { textContent: "" }, attrs = {};
  const btn = { title: "", getAttribute: k => attrs[k], setAttribute: (k, v) => { attrs[k] = v; }, querySelector: () => span, addEventListener() {} };
  const live = { textContent: "החיבור לנתוני הטיסות חזר" };
  const el = () => ({ style: {}, classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, setAttribute() {}, addEventListener() {}, appendChild() {}, append() {}, querySelector: () => null, insertAdjacentHTML() {}, remove() {} });
  const sb = {
    S: { lang: "he", alerts: [], flights: [], watchHex: [] }, DEMO: false, planes: new Map(), me: [32, 34.8], picked: null, console,
    $: id => id === "search-btn" ? btn : id === "data-live" ? live : null,
    store: { get: (k, d) => d, set() {} }, esc: String, t: k => k, note() {},
    document: { hidden: false, body: el(), head: el(), documentElement: el(), createElement: el, querySelector: () => null, querySelectorAll: () => [], addEventListener() {}, getElementById: () => null },
    location: { hash: "", search: "" }, navigator: {}, addEventListener: (t, f) => { (listeners[t] ||= []).push(f); },
    setInterval: () => 0, setTimeout: () => 0, clearTimeout() {}, fetch: async () => { throw new Error("offline"); },
    matchMedia: () => ({ matches: false, addEventListener() {} }), MutationObserver: class { observe() {} }, AbortSignal, URL, Date, Math, Intl
  };
  sb.window = sb; sb.self = sb;
  vm.createContext(sb);
  vm.runInContext(await read("ideas3.js"), sb);
  const fire = () => (listeners.skylang || []).forEach(f => f({}));
  fire();
  const he = span.textContent;
  sb.S.lang = "en"; live.textContent = "החיבור לנתוני הטיסות חזר";
  fire();
  assert.ok(he && span.textContent && span.textContent !== he, `button: ${he} -> ${span.textContent}`);
  assert.equal(attrs["aria-label"], span.textContent);
  assert.equal(live.textContent, "");
});

test("PRIVACY-backup-groups: the privacy page lists group IDs among what the backup file holds", async () => {
  for (const [lang, sentence, word] of [["he", /קובץ הגיבוי כולל[^.]*/, "קבוצות"], ["en", /The backup file includes[^.]*/, "group IDs"]]) {
    const body = { innerHTML: "", append() {}, children: [] }, any = { textContent: "", innerHTML: "", hidden: false, addEventListener() {}, setAttribute() {}, append() {} };
    const sb = { location: { search: "?lang=" + lang, hash: "" }, URLSearchParams, navigator: { language: lang },
      localStorage: { getItem: () => JSON.stringify({ lang }), setItem() {} },
      document: { documentElement: { lang }, title: "", head: { append() {}, appendChild() {} }, createElement: () => ({ ...any }), getElementById: id => id === "body" ? body : any, querySelector: () => any } };
    sb.window = sb;
    vm.createContext(sb);
    vm.runInContext(await read("privacy.js"), sb);
    assert.ok(body.innerHTML.match(sentence)?.[0].includes(word), lang);
  }
});

test("CSP-clarity-scope: the policy allows nothing from Clarity or c.bing.com, and OPS says to restore it", async () => {
  // חוזה על קובץ הכותרות: אין קוד להריץ
  const csp = (await read("_headers")).match(/Content-Security-Policy: (.*)/)[1];
  assert.doesNotMatch(csp, /clarity\.ms|c\.bing\.com/);
  assert.match(await read(".claude/OPS.md"), /## Clarity וה-CSP/);
});

// מריץ את המאזינים האמיתיים של "כיבוי התראות" ו"למחוק את הנתונים שלי" מתוך app.js
async function pushButtons(serviceWorker) {
  const app = await read("app.js");
  const start = app.lastIndexOf("\n", app.indexOf('$("push-off").addEventListener') - 1);
  const from = app.indexOf("const pushSub") >= 0 ? app.indexOf("const pushSub") : start;
  const code = app.slice(from, app.indexOf('$("fb-open-settings")'));
  const on = {}, posts = [], store = { "sky-settings": "{}", other: "1" };
  const localStorage = new Proxy(store, { get: (o, k) => k === "removeItem" ? x => { delete o[x]; } : o[k] });
  const sb = {
    $: id => ({ addEventListener: (t, f) => { on[id] = f; }, textContent: "" }),
    navigator: serviceWorker ? { serviceWorker } : {}, localStorage, sessionStorage: {}, location: { href: "" },
    S: {}, TXT: { en: {} }, t: k => k, store: { get: () => undefined }, save() {}, pushStatus() {}, dropPushSync() {}, note() {},
    caches: { delete: async () => true }, pushApi: () => "https://p", pushToken: () => "tok", pushLive: true,
    fetch: async url => { posts.push(url); return { ok: true }; }, Date, setTimeout: () => 0
  };
  sb.window = sb;
  vm.createContext(sb);
  vm.runInContext(code, sb);
  return { on, posts, store, sb };
}
const pressDelete = async b => {
  const e = { currentTarget: {} };
  await b.on["delete-data"](e); // לחיצה ראשונה: "בטוח?"
  b.on["delete-data"](e);
  await flush();
};

test("DUET-01: delete my data finishes with no service worker, with a ready that never settles, and unsubscribes a normal one", async () => {
  for (const sw of [undefined, { ready: new Promise(() => {}), getRegistration: async () => undefined }]) {
    const b = await pushButtons(sw);
    await pressDelete(b);
    assert.deepEqual(Object.keys(b.store), ["other"], sw ? "never-ready" : "no serviceWorker");
    assert.equal(b.sb.location.href, "./");
    assert.equal(b.posts.length, 0);
  }
  let unsubscribed = 0;
  const reg = { pushManager: { getSubscription: async () => ({ endpoint: "e", unsubscribe: async () => { unsubscribed++; } }) } };
  const b = await pushButtons({ ready: Promise.resolve(reg), getRegistration: async () => reg });
  await pressDelete(b);
  assert.deepEqual(b.posts, ["https://p/push/unsub"]);
  assert.equal(unsubscribed, 1);
  assert.deepEqual(Object.keys(b.store), ["other"]);
});

test("DUET-01: turning alerts off also finishes when ready never settles", async () => {
  const b = await pushButtons({ ready: new Promise(() => {}), getRegistration: async () => undefined });
  b.on["push-off"]();
  await flush();
  assert.equal(b.sb.S.pushOff, true);
});

test("DUET-09: Back closes the replay bar (and the update reload sees it as open)", async () => {
  const src = await read("back.js"), listeners = {}, keys = [], states = [null];
  let observe, i = 0;
  const bar = { hidden: false }, open = [];
  const history = { get state() { return states[i]; }, pushState(s) { states[++i] = s; }, back() {} };
  const window = {};
  vm.runInNewContext(src, {
    history, window, location: { href: "https://x/#home" },
    document: { body: {}, querySelectorAll: sel => sel.split(",").includes(".i7-rp") ? open : [], dispatchEvent: e => keys.push(e.key) },
    MutationObserver: class { constructor(f) { observe = f; } observe() {} },
    KeyboardEvent: class { constructor(t, o) { this.key = o.key; } },
    addEventListener: (t, f) => { listeners[t] = f; }
  });
  open.push(bar); observe();
  assert.equal(window.skyBusy(), true);
  assert.equal(history.state?.skyBack, 1);
  i = 0; listeners.popstate({ state: null });
  assert.deepEqual(keys, ["Escape"]);
  assert.match(await read("ideas7.js"), /bar\.className = "i7-rp"/); // חוזה: זו המחלקה של הסרגל
});

test("DUET-10: a distress notification has no mute button, a normal one keeps it", async () => {
  const code = await read("sw.js"), handlers = {}, shown = [];
  const cache = { match: async () => undefined, put: async () => {}, delete: async () => {} };
  const self = { addEventListener: (n, f) => { handlers[n] = f; }, registration: { scope: "https://x/", getNotifications: async () => [], showNotification: async (t, o) => { shown.push(o); }, pushManager: { getSubscription: async () => null } }, clients: { matchAll: async () => [] } };
  vm.runInNewContext(code, { self, caches: { open: async () => cache, keys: async () => [], delete: async () => true }, location: { origin: "https://x" }, fetch: async () => ({ ok: false }), URL, console, Request, Response, AbortSignal });
  for (const [lang, ctx] of [["he", { sos: "general", cat: "sos" }], ["en", { sos: "radio", cat: "flight" }], ["en", { cat: "fighter" }], ["he", { sos: "general", cat: "heli" }], ["he", undefined]]) {
    const ps = [];
    handlers.push({ data: { json: () => ({ title: "t", hex: "abc123", lang, ctx }) }, waitUntil: p => ps.push(p) });
    await Promise.all(ps);
  }
  assert.deepEqual(shown.map(o => o.actions.map(a => a.action).join()), ["map", "map", "map,mute", "map,mute", "map,mute"]);
});
