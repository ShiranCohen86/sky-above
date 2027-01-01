// 2.44.1: ממצאי סריקה 6 שנשארו: 71 (פריסת ראש המסך), 72 (מצב כהה בדף הפרטיות).
import "./open-sources.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
const read = f => readFile(new URL("../" + f, import.meta.url), "utf8");

function page(store, prefersDark = false) {
  const cls = new Set(), els = { t: { textContent: "" }, body: { innerHTML: "" } };
  const back = { attrs: {}, textContent: "→", setAttribute(k, v) { this.attrs[k] = v; } };
  const sb = {
    localStorage: { getItem: k => store[k] ?? null }, navigator: { language: "he-IL" },
    matchMedia: () => ({ matches: prefersDark }), JSON,
    document: { title: "", documentElement: { lang: "", dir: "", classList: { toggle: (c, on) => on ? cls.add(c) : cls.delete(c) } },
      querySelector: q => q === ".back" ? back : null, getElementById: id => els[id] }
  };
  return { sb, cls, els, back };
}

test("72: the privacy page gets the language, direction and dark theme from lang.js, and loads dark.css", async () => {
  const [html, lang, priv] = await Promise.all([read("privacy.html"), read("lang.js"), read("privacy.js")]);
  assert.ok(html.indexOf('src="lang.js"') < html.indexOf('href="style.css"'), "lang.js runs before the first paint");
  assert.match(html, /<link rel="stylesheet" href="dark\.css">/);
  const run = p => { vm.createContext(p.sb); vm.runInContext(lang, p.sb); vm.runInContext(priv, p.sb); return p; };
  const dark = run(page({ "sky-settings": '{"lang":"he"}', "sky-theme": '"dark"' }));
  assert.ok(dark.cls.has("dark"));
  assert.equal(dark.sb.document.documentElement.dir, "rtl");
  assert.equal(dark.sb.document.title, "פרטיות · השמיים מעלינו");
  assert.equal(dark.els.t.textContent, "פרטיות");
  const light = run(page({ "sky-settings": '{"lang":"en"}', "sky-theme": '"auto"' }, false));
  assert.ok(!light.cls.has("dark"));
  assert.equal(light.sb.document.title, "Privacy · Sky Above");
  assert.equal(light.back.attrs["aria-label"], "Back");
  assert.ok(run(page({ "sky-theme": '"auto"' }, true)).cls.has("dark"), "auto follows the phone");
});

test("71: the search button sits beside the plane count from the first paint, and the note's X is styled at boot", async () => {
  const [dark, html, i3] = await Promise.all([read("dark.css"), read("index.html"), read("ideas3.js")]);
  assert.match(html, /<link rel="stylesheet" href="dark\.css">/);
  assert.match(dark, /\.hud\.top-start\{display:grid;grid-template-columns:auto 1fr/);
  assert.match(dark, /\.hud\.top-start>\*\{grid-column:1\/-1\}/);
  assert.match(dark, /#search-btn\{grid-column:2;grid-row:1\}/);
  assert.match(i3, /anchor\.insertAdjacentHTML\("afterend", `<button class="pill srch-btn" id="search-btn"/);
  assert.match(dark, /\.note \.note-x\{position:absolute/);
});

// 2.44.2: "אין נתונים" אחרי 2.44.0. תקרת משיכות חדשות ל-IP הייתה 12 בדקה; בלי מטמון
// משותף בין isolates בית אחד עם מקומות שמורים עבר אותה וקיבל 429 ריק.
test("2.44.2: one home polling 4 cells with no shared cache keeps getting planes, and a refused fetch serves the last answer", async () => {
  const { handleApi, clearApiMemCache } = await import("../lib/api.mjs");
  const { clearPlanesCache } = await import("../lib/flights.mjs");
  const plane = { hex: "abc123", flight: "ELY1", t: "B738", lat: 32.05, lon: 34.8, alt_baro: 10000, gs: 400, track: 90, seen_pos: 1 };
  const fetcher = async () => ({ ok: true, status: 200, headers: { get: () => null }, json: async () => ({ ac: [plane] }), text: async () => "" });
  const req = (la, lo, ip) => new Request(`https://sky-above.shiranc86.workers.dev/api/planes?lat=${la}&lon=${lo}`,
    { headers: { "cf-connecting-ip": ip, origin: "https://sky-above.shiranc86.workers.dev" } });
  const realNow = Date.now; let now = realNow() + 3600e3; Date.now = () => now;
  try {
    const cells = [[31.04, 34.81], [31.24, 34.81], [31.44, 34.81], [31.64, 34.81]];
    for (let s = 0; s < 60; s += 8) for (const [la, lo] of cells) {
      clearApiMemCache(); clearPlanesCache(); // כל בקשה ב-isolate אחר: אין מטמון זיכרון משותף
      assert.equal((await handleApi(req(la, lo, "10.77.0.1"), {}, { cache: null, fetcher })).status, 200, `cell ${la} at ${s}s`);
      now += 2000;
    }
    // תקרת ה-IP מוצתה בתאים חדשים; תא שכבר נמשך מוגש מהזיכרון במקום 429
    now += 61000; clearApiMemCache(); clearPlanesCache();
    assert.equal((await handleApi(req(30.04, 34.81, "10.77.0.2"), {}, { cache: null, fetcher })).status, 200);
    now += 26000; // התשובה פגה בזיכרון
    for (let i = 0; i < 40; i++) { clearPlanesCache(); await handleApi(req(20 + i * 0.2, 34.81, "10.77.0.2"), {}, { cache: null, fetcher }); }
    clearPlanesCache();
    const r = await handleApi(req(30.04, 34.81, "10.77.0.2"), {}, { cache: null, fetcher });
    assert.equal(r.status, 200, "last answer, not an empty 429");
    assert.equal((await r.json()).stale, true);
  } finally { Date.now = realNow; clearApiMemCache(); clearPlanesCache(); }
});
