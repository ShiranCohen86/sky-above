// Master Audit 2026-12-22, שלב 2: PERF-01/02/03
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const read = f => readFile(new URL("../" + f, import.meta.url), "utf8");
const [app, html, sw, headers, lf, ui8] = await Promise.all(
  ["app.js", "index.html", "sw.js", "_headers", "lf.js", "ui8.js"].map(read));

test("PERF-03: Leaflet loads from the local vendor copy, no third party in the critical path", () => {
  assert.match(html, /src="vendor\/leaflet\.js"/);
  assert.match(html, /href="vendor\/leaflet\.css"/);
  assert.doesNotMatch(html + headers + lf, /unpkg/);
  assert.doesNotMatch(lf, /document\.write/);
  assert.match(headers, /script-src 'self' https:\/\/\*\.clarity\.ms;/);
  assert.match(sw, /"vendor\/leaflet\.js", "vendor\/leaflet\.css"/, "vendor Leaflet cached for offline");
});

test("PERF-02: first planes do not wait for the update check", () => {
  assert.doesNotMatch(app, /Promise\.race\(\[updFirst/);
  assert.match(app, /load\(\)\.then\(\(\)=>\{tick\(\);retryFocus\(\)\}\);/);
});

test("PERF-01: feature layer loads on idle or demand, not always at open; install precache is small", () => {
  assert.match(app, /globalThis\.requestIdleCallback\?\?\(f=>setTimeout\(f,3000\)\)\)\(\(\)=>loadIdeas\(\),\{timeout:4000\}\)/);
  assert.match(app, /if \(set\) \{ shutPanels\(\); drawCats\(\); pushStatus\(\); globalThis\.loadIdeas\?\.\(\);/, "settings opens ideas on demand");
  assert.match(ui8, /function openDisc\(\) \{\n    globalThis\.loadIdeas\?\.\(\);/, "Discover opens ideas on demand");
  assert.match(sw, /PRELOAD_LAZY = \["ui8\.js", "back\.js", "now\.js", "less\.js", "sources\.html", "sources\.js"\]/);
  assert.doesNotMatch(app, /setTimeout\(\(\) => \["ideas\.js"/, "no fixed 1.5s ideas chain at open");
});
