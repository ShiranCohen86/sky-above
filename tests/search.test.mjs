// 2.26.0: חיפוש חי במטוסים שעל המפה — מספר טיסה (ELY001/ELY1/LY1), חברת
// תעופה, רישום (4X-xxx) ודגם. שמות תמיד באנגלית, תוצאות מתעדכנות, בחירה
// מסמנת ופותחת כרטיס כמו בחירה רגילה, מצב ריק כן. הרצה: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const read = f => readFile(new URL("../" + f, import.meta.url), "utf8");

// טוענים data.js + cats.js + ideas3.js עם app.js מדומה (כמו tests/ideas3.test.mjs)
async function load() {
  const calls = { pick: [], center: [], intervals: [], globalHandlers: [] };
  class El {
    constructor() { this.children = {}; this.style = {}; this.dataset = {}; this.attrs = {}; this.handlers = {}; this.value = ""; this.textContent = ""; this.hidden = false; this._html = ""; }
    setAttribute(k, v) { this.attrs[k] = String(v); }
    getAttribute(k) { return this.attrs[k] ?? null; }
    addEventListener(t, f) { this.handlers[t] = f; }
    querySelector(sel) { return this.children[sel] || null; }
    querySelectorAll() { return []; }
    contains() { return false; }
    focus() { this.focused = true; sb.document.activeElement = this; }
    remove() { this.removed = true; }
    getBoundingClientRect() { return { bottom: 100 }; }
    set innerHTML(v) { this._html = v; }
    get innerHTML() { return this._html; }
  }
  const P = (hex, call, reg, t, km, extra = {}) => ({ hex, call, pre: call.slice(0, 3), reg, t, km, lat: 32.1, lon: 34.9, track: 90, bearing: 0, info: { en: "" }, desc: "", owner: "", ...extra });
  const planes = new Map([
    ["aaaa01", P("aaaa01", "ELY001", "4X-EDM", "B789", 20)],
    ["aaaa02", P("aaaa02", "ELY315", "4X-EDC", "B789", 10)],
    ["aaaa03", P("aaaa03", "ISR801", "4X-ABG", "A320", 5)],
    ["aaaa04", P("aaaa04", "WZZ1234", "9H-WZZ", "A21N", 30)],
    ["aaaa05", P("aaaa05", "", "4X-CAZ", "C172", 3)],
    ["aaaa06", P("aaaa06", "UAE215", "A6-EOB", "A388", 40)],
    ["aaaa07", P("aaaa07", "ELY738", "4X-EHA", "B738", 8)],
    ["aaaa08", P("aaaa08", "ELY100", "4X-EHB", "B789", 1, { stale: true })] // מיקום ישן: לא חי
  ]);
  const count = new El(), btn = new El(), sheet = new El();
  btn.children.span = new El(); sheet.hidden = true;
  let btnInserted = false;
  count.insertAdjacentHTML = () => { btnInserted = true; };
  const sb = {
    console, S: { lang: "he", me: [32.08, 34.78], layer: "terrain" }, DEMO: false, planes,
    fails: 0, dataPartial: false, lastDataAt: Date.now(), picked: null,
    store: { get: (k, d) => d, set() {} }, note() {},
    esc: s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;"),
    $: id => id === "search-btn" ? (btnInserted ? btn : null) : id === "count" ? count : id === "sheet" ? sheet : null,
    document: {
      hidden: false, activeElement: null, querySelector: () => null,
      createElement: () => { const el = new El(); el.children = { "#srch-in": new El(), "#srch-status": new El(), "#srch-results": new El(), ".srch-x": new El() }; return el; },
      head: { appendChild() {} }, body: { appendChild(el) { calls.panel = el; } }
    },
    location: { hash: "" }, history: { replaceState() {} },
    addEventListener: (t, f, c) => calls.globalHandlers.push({ t, f, c }),
    setInterval: f => calls.intervals.push(f), setTimeout() {},
    navigator: {}, fetch: async () => ({ ok: false }), AbortSignal: { timeout: () => undefined },
    dataState: () => "ready",
    label: p => sb.AIRLINES_EN[p.pre] || p.call || p.reg,
    typeName: p => p.info.en || sb.ACINFO[p.t]?.en || p.t,
    dir: () => "צפון", planeGroup: () => "narrow", groupColor: () => "#eda100",
    shapeFor: () => '<path d="M0-9.8z"/>',
    pick: hex => calls.pick.push(hex), centerAbove: ll => calls.center.push(ll),
    closeLists() {}, shutPanels() {}, unpick() {}
  };
  sb.window = sb; sb.globalThis = sb;
  vm.createContext(sb);
  for (const f of ["data.js", "cats.js", "ideas3.js"]) vm.runInContext(await read(f), sb);
  for (const p of planes.values()) p.info = sb.ACINFO[p.t] || { en: p.t };
  return { api: sb.window.skyIdeas3, sb, planes, btn, calls, list: [...planes.values()] };
}
const ids = res => [...res].map(r => r.p.call || r.p.reg); // spread: מערך מ-vm realm

test("flight number: exact, partial, leading zeros and IATA form all find the live plane", async () => {
  const { api, list } = await load();
  assert.deepEqual(ids(api.searchPlanes("ELY001", list)), ["ELY001"]);
  assert.deepEqual(ids(api.searchPlanes("ELY1", list)), ["ELY001"], "ELY1 = ELY001");
  assert.deepEqual(ids(api.searchPlanes("LY1", list)), ["ELY001"], "ticket form LY1");
  assert.deepEqual(ids(api.searchPlanes("LY001", list)), ["ELY001"]);
  assert.deepEqual(ids(api.searchPlanes("001", list)), ["ELY001"], "number only");
  assert.deepEqual(ids(api.searchPlanes("ely", list)), ["ELY738", "ELY315", "ELY001"], "prefix, nearer first, stale excluded");
  assert.deepEqual(ids(api.searchPlanes("ELY3", list)), ["ELY315"], "partial prefix");
});

test("registration: full, partial and prefix, with or without the dash", async () => {
  const { api, list } = await load();
  assert.deepEqual(ids(api.searchPlanes("4X-EDM", list)), ["ELY001"]);
  assert.deepEqual(ids(api.searchPlanes("4x-ed", list)), ["ELY315", "ELY001"]);
  assert.deepEqual(ids(api.searchPlanes("4X", list)), ["4X-CAZ", "ISR801", "ELY738", "ELY315", "ELY001"], "all Israeli registrations, nearer first");
  assert.deepEqual(ids(api.searchPlanes("9H-WZZ", list)), ["WZZ1234"]);
});

test("airline: English name and code, also in the Hebrew UI", async () => {
  const { api, list } = await load();
  assert.deepEqual(ids(api.searchPlanes("El Al", list)), ["ELY738", "ELY315", "ELY001"]);
  assert.deepEqual(ids(api.searchPlanes("israir", list)), ["ISR801"]);
  assert.deepEqual(ids(api.searchPlanes("Wizz", list)), ["WZZ1234"]);
  assert.deepEqual(ids(api.searchPlanes("Emirates", list)), ["UAE215"]);
  assert.deepEqual(ids(api.searchPlanes("ISR", list)), ["ISR801"], "ICAO code");
});

test("model: full name, number, nickname and type code; every word must match", async () => {
  const { api, list } = await load();
  assert.deepEqual(ids(api.searchPlanes("Boeing 787", list)), ["ELY315", "ELY001"], "not the 737");
  assert.deepEqual(ids(api.searchPlanes("787", list)), ["ELY315", "ELY001"]);
  assert.deepEqual(ids(api.searchPlanes("Dreamliner", list)), ["ELY315", "ELY001"]);
  assert.deepEqual(ids(api.searchPlanes("B789", list)), ["ELY315", "ELY001"], "type code");
  assert.deepEqual(ids(api.searchPlanes("A320", list)), ["ISR801"], "not the A321neo");
  assert.deepEqual(ids(api.searchPlanes("Cessna", list)), ["4X-CAZ"]);
  assert.deepEqual(ids(api.searchPlanes("A380", list)), ["UAE215"]);
  assert.deepEqual(ids(api.searchPlanes("Boeing", list)), ["ELY738", "ELY315", "ELY001"]);
});

test("empty: no match, too short and stale planes return nothing", async () => {
  const { api, list } = await load();
  assert.deepEqual([...api.searchPlanes("xyzqq", list)], []);
  assert.deepEqual([...api.searchPlanes("e", list)], [], "one character is not a search");
  assert.deepEqual([...api.searchPlanes("", list)], []);
  assert.deepEqual([...api.searchPlanes("ELY100", list)], [], "stale position is not live");
  assert.deepEqual([...api.searchPlanes("Boeing Airbus", list)], [], "every word must match");
});

test("panel: toggle, focus, live results, honest empty, selection picks and centers", async () => {
  const { sb, planes, btn, calls } = await load();
  btn.handlers.click(); // פתיחה מהמפה
  const panel = calls.panel, input = panel.children["#srch-in"], status = panel.children["#srch-status"], results = panel.children["#srch-results"];
  assert.equal(btn.getAttribute("aria-expanded"), "true");
  assert.equal(sb.document.activeElement, input, "focus goes to the search box");
  assert.match(status.textContent, /7 מטוסים חיים/, "live count, stale not counted");
  input.value = "ELY001"; input.handlers.input();
  assert.match(results.innerHTML, /El Al/); assert.match(results.innerHTML, /ELY001/);
  assert.match(results.innerHTML, /#eda100/, "one yellow for planes");
  assert.doesNotMatch(results.innerHTML, /<circle/, "no circle around the plane");
  assert.equal(status.textContent, "תוצאה אחת · מתעדכן חי");
  // בחירה: כמו בחירה רגילה — כרטיס נפתח והמטוס ממוקד מעליו
  panel.handlers.click({ target: { closest: sel => sel === "[data-hex]" ? { dataset: { hex: "aaaa01" } } : null } });
  assert.deepEqual(calls.pick, ["aaaa01"]);
  assert.deepEqual(JSON.parse(JSON.stringify(calls.center)), [[32.1, 34.9]]);
  assert.equal(panel.removed, true);
  assert.equal(btn.getAttribute("aria-expanded"), "false");
  assert.equal(btn.focused, true, "focus returns to the search button after closing the card");
  // פתיחה שנייה: אין תוצאה — מצב ריק כן; ואז המטוס מגיע והתוצאה מתעדכנת לבד
  btn.handlers.click();
  const panel2 = calls.panel, input2 = panel2.children["#srch-in"], status2 = panel2.children["#srch-status"], results2 = panel2.children["#srch-results"];
  input2.value = "ELY999"; input2.handlers.input();
  assert.equal(status2.textContent, "לא נמצא במטוסים החיים כרגע");
  planes.set("aaaa09", { hex: "aaaa09", call: "ELY999", pre: "ELY", reg: "4X-EZZ", t: "B789", km: 12, lat: 32.2, lon: 34.9, track: 90, bearing: 0, info: sb.ACINFO.B789, desc: "", owner: "" });
  calls.intervals.at(-1)(); // טיק חי של שנייה
  assert.match(results2.innerHTML, /ELY999/, "results update live while open");
  // Escape סוגר ומחזיר פוקוס; לחיצה שנייה על הכפתור גם סוגרת
  const esc = calls.globalHandlers.find(h => h.t === "keydown");
  let stopped = false;
  esc.f({ key: "Escape", stopImmediatePropagation: () => { stopped = true; } });
  assert.equal(stopped, true); assert.equal(panel2.removed, true);
  assert.equal(sb.document.activeElement, btn);
  btn.handlers.click(); assert.equal(btn.getAttribute("aria-expanded"), "true");
  btn.handlers.click(); assert.equal(btn.getAttribute("aria-expanded"), "false", "second tap closes");
});

test("selected plane in results is the selected color, others stay yellow", async () => {
  const { sb, btn, calls } = await load();
  sb.picked = "aaaa01";
  btn.handlers.click();
  const panel = calls.panel, input = panel.children["#srch-in"], results = panel.children["#srch-results"];
  input.value = "ely"; input.handlers.input();
  assert.match(results.innerHTML, /#f04e23/, "selected color");
  assert.match(results.innerHTML, /#eda100/, "others stay the one yellow");
});

test("wiring: clear entry on the map, lazy code, version and changelog HE/EN", async () => {
  const [i3, cl, app] = await Promise.all(["ideas3.js", "changelog.js", "app.js"].map(read));
  assert.match(i3, /anchor\.insertAdjacentHTML\("afterend", `<button class="pill srch-btn" id="search-btn" aria-expanded="false" aria-controls="search-panel"/, "search pill under the count on the map");
  assert.match(i3, /searchBox \? closeSearch\(\) : openSearch\(\)/, "toggle");
  assert.match(i3, /role", "dialog"[\s\S]*aria-labelledby", "srch-h"/);
  assert.match(i3, /dir="auto"[^>]*aria-describedby="srch-status"/, "RTL/LTR input");
  assert.match(i3, /id="srch-status" class="srch-status" aria-live="polite"/);
  assert.match(i3, /ArrowDown/); assert.match(i3, /rows\[0\]\.click\(\)/, "Enter picks the first result");
  assert.match(i3, /srchNone: "לא נמצא במטוסים החיים כרגע"/);
  assert.match(i3, /srchNone: "Not among the live planes right now"/);
  assert.match(i3, /srchBtn: "חיפוש טיסה"/); assert.match(i3, /srchBtn: "Search flights"/);
  assert.doesNotMatch(app, /search-panel/, "search code is lazy, not in the shell");
  const { SHELL_FILES } = await import("../scripts/check.mjs");
  assert.ok(!SHELL_FILES.includes("ideas3.js"));
  assert.match(cl, /APP_VERSION = "2.27.0"/);
  const more = await read("more.js"); // רשומת 2.26.0 עברה ל-OLD_NEWS העצל (תקציב shell ב-2.27.0)
  assert.match(more, /"version": "2\.26\.0"[^}]*חיפוש חי[^}]*Live search/);
});
