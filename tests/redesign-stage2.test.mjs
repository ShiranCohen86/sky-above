// Redesign stage 2 (2.54.0): Closest / Alerts / Plane card.
// Source pins for the new structure; the real journey is proven by the
// 390px HE/EN demo screenshots in the PR, not by these regexes alone.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = f => readFile(new URL("../" + f, import.meta.url), "utf8");
const [app, css, ui8, ui8css, more, changelog] = await Promise.all(
  ["app.js", "style.css", "ui8.js", "ui8.css", "more.js", "changelog.js"].map(read));

test("closest: one synced list, silhouette not a circle, distance at the end, altitude in meta", () => {
  assert.match(css, /\.near-row\{[^}]*border-bottom:var\(--bds\)[^}]*min-height:56px/);
  assert.doesNotMatch(css, /\.near-row\{[^}]*background:var\(--bg\)/); // no per-row warehouse boxes
  for (const src of [app, ui8]) {
    assert.match(src, /class="npl" viewBox="-10 -10 20 20"/);
    assert.match(src, /near-km/);
    assert.match(src, /aria-current/); // selected row synced with the map selection
  }
  assert.doesNotMatch(app, /near-row[^`]*gdot/);
  assert.doesNotMatch(ui8, /near-row[^`]*gdot/);
  assert.match(app, /sel \? SELECTED_COLOR : groupColor\(g\)/); // one yellow, selected orange-red
  assert.match(ui8, /sel \? SELECTED_COLOR : sos \? SOS_COLOR : groupColor\(g\)/); // owner exception 2027-01-01: an emergency is red (SCAN-73)
  assert.match(ui8css, /\.near-row\.sel\{background:var\(--sel-soft\);box-shadow:inset 3px 0 var\(--sel\)\}/);
});

test("closest + plane card show data age and source in plain language", () => {
  assert.match(ui8, /sub\.id = "near-sub"/);
  assert.match(ui8, /sub\.textContent !== \$\("status"\)\.textContent/);
  assert.match(ui8, /dl\.className = "dline"/);
  assert.match(ui8css, /\.lsub,\.dline\{/);
});

test("plane card peek: route, distance, altitude, speed, reliability; heading folded", () => {
  const live = app.match(/const liveHtml = `([\s\S]*?)`;/)[1];
  const stats = live.slice(live.indexOf('<div class="stats">'));
  assert.deepEqual([...stats.matchAll(/t\("(\w+)"\)/g)].map(m => m[1]).filter(k => ["dist", "alt", "speed", "relLbl"].includes(k)),
    ["dist", "alt", "speed", "relLbl"]);
  assert.match(stats, /p\.rel \?\? "—"/); // missing reliability is shown missing, never invented
  assert.match(stats, /p\.dis \|\| p\.rel < 40 \? " ⚠" : p\.rel >= 70 \? " ✓"/); // not color-only
  const det = app.match(/const detHtml = `([\s\S]*?)`;/)[1];
  assert.match(det, /Math\.round\(p\.track\) \+ "°/); // heading moved into the collapsed details
  assert.match(app, /relLbl: "אמינות"/);
  assert.match(app, /relLbl: "Reliability"/);
  assert.match(css, /\.prog \.fill\{[^}]*background:var\(--acc\)\}/); // one sky color, no rainbow
});

test("alerts history: divider rows, severity strip, why-you-got-it inline", () => {
  assert.match(more, /\.recent-row\{[^}]*border-bottom:var\(--bds\);border-inline-start:5px solid var\(--acc\)/);
  assert.match(more, /\.recent-row\.sos\{border-inline-start-color:var\(--sos-line\)\}/);
  assert.match(more, /t\("pnChose", \{ c: catName\(c\) \}\)/); // "You chose: …" inline
  assert.match(more, /Number\.isFinite\(r\.km\)/); // distance at alert time, when known
  assert.match(more, /recent-row\$\{r\.cat === "sos" \|\| r\.sos \? " sos" : ""\}/);
});

test("version 2.55.5 with HE/EN changelog, older entries in lazy OLD_NEWS", () => {
  // בלי מספר קבוע: תיקון דחוף שרק מעלה גרסה לא נחסם בשער הפריסה. הסדר והעקביות ב-version.test.mjs
  const v = changelog.match(/APP_VERSION = "(\d+\.\d+\.\d+)"/)[1].replaceAll(".", "\\.");
  assert.match(changelog, new RegExp(`version: "${v}"[^}]*he: \\[[^\\]]+\\], en: \\[[^\\]]+\\]`));
  assert.match(more, /OLD_NEWS = \[\{"version": "\d+\.\d+\.\d+"/);
});
