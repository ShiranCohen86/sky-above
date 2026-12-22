// 2.44.1: ממצאי סריקה 6 שנשארו: 71 (פריסת ראש המסך), 72 (מצב כהה בדף הפרטיות).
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
