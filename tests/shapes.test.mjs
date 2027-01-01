// ASSETS-provenance: הצלליות והאייקונים שצוירו מחדש יוצאים מהמידות שב-scripts/shapes.mjs, ולא מציור אחר
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { SHAPES, UI } from "../scripts/shapes.mjs";
import { testNote } from "../lib/pushhub.mjs";
const read = f => readFileSync(new URL("../" + f, import.meta.url), "utf8"), app = read("app.js"), html = read("index.html"), ui8 = read("ui8.js"), readme = read("README.md");

test("the map, the legend button and the icons are exactly what the measurements give", () => {
  const i = app.indexOf("const SHAPES = {"), inApp = new Function(app.slice(i, app.indexOf("\n};", i) + 3) + "return SHAPES;")();
  assert.deepEqual(inApp, SHAPES); assert.ok(html.includes(SHAPES.jet), "legend button"); assert.ok(html.includes(UI.bell)); assert.ok(html.includes(UI.gear));
  const P = ui8.slice(ui8.indexOf("  const P = {"), ui8.indexOf("\n  };", ui8.indexOf("  const P = {"))), keys = [...P.matchAll(/^    (\w+): '([^']*)'/gm)]; assert.ok(keys.length >= 35);
  for (const [, k, d] of keys) assert.equal(d, UI[k], k);
});
test("planes are symmetric and stay inside their box", () => {
  for (const k of ["jet", "wide", "fighter", "prop"]) {
    const d = [...SHAPES[k].matchAll(/<path d="M([^"]+)z"/g)][0][1], v = d.match(/-?\d*\.?\d+/g).map(Number), pts = []; assert.equal(v.length % 2, 0);
    for (let i = 0; i < v.length; i += 2) pts.push([v[i], v[i + 1]]);
    for (const [x, y] of pts) { assert.ok(Math.abs(x) <= 10 && Math.abs(y) <= 10); assert.ok(pts.some(([a, b]) => a === (x ? -x : 0) && b === y), k + " " + x + "," + y); }
  }
});
test("README says where every file in icons/ and every drawing comes from", () => {
  for (const f of readdirSync(new URL("../icons/", import.meta.url))) assert.ok(readme.includes(f) || readme.includes(f.replace(/^([nb])-.*$/, "$1-*.png")), f);
  for (const f of ["scripts/shapes.mjs", "ui8.js", "now.js", "pointer.js", "ideas.js", "ideas2.js", "ideas3.js", "ideas6.js", "index.html"]) assert.ok(readme.includes("`" + f), f);
});
test("test notification: the time it was sent, to the second, in the subscriber's own time zone", () => {
  const t = Date.UTC(2027, 0, 1, 12, 5, 9); assert.match(testNote({ lang: "he", zone: "Asia/Jerusalem" }, t).body, /נשלחה בשעה 14:05:09\n/); assert.match(testNote({ lang: "en", zone: "Europe/London" }, t).body, /^Test\. Sent at 12:05:09\n/);
  assert.match(testNote({ lang: "en", tz: -300 }, t).body, /07:05:09/, "an old subscriber abroad"); for (const tz of [120, 180]) assert.match(testNote({ tz }, t).body, /14:05:09/);
  for (const s of [{}, null, { zone: "x/y" }]) assert.match(testNote(s, t).body, /14:05:09/);
});
test("no icon is left that does not come from scripts/shapes.mjs", () => {
  const P = ui8.slice(ui8.indexOf("  const P = {"), ui8.indexOf("\n  };", ui8.indexOf("  const P = {")));
  const at = { "index.html": ["layers", "locate", "map", "list", "bell", "gear"], "ideas.js": ["kids", "look"], "ideas2.js": ["noise"], "ideas3.js": ["search"], "pointer.js": ["needle"], "now.js": ["clock", "book"] };
  for (const [f, ks] of Object.entries(at)) { const src = read(f); for (const k of ks) assert.ok(src.includes(UI[k]), f + " " + k); }
  // כל ציור קבוע (path, polygon, polyline) בכל קובץ שהדפדפן מקבל חייב להופיע בקובץ המידות, ואין ציור בתוך כתובת data או CSS
  const all = Object.values({ ...SHAPES, ...UI }).join(" "), foreign = src => [...src.matchAll(/<(?:path|polygon|polyline)\b[^>]*?\s(?:d|points)=\\?(["'])([^"'$]*)\1/g)].map(m => m[2].replace(/\\$/, "")).filter(d => d && !all.includes(d)).concat(/data:image\/svg/.test(src) || /clip-path:\s*(?:path|polygon)/.test(src) ? ["data or css drawing"] : []);
  for (const f of readdirSync(new URL("../", import.meta.url)).filter(f => /\.(js|html|css)$/.test(f))) assert.deepEqual(foreign(read(f)), [], f);
  for (const bad of ['<path d="M1 2h3"/>', "<path d='M1 2h3'/>", "<path fill='red' d='m1 2h3'/>", '<polygon points="1,2 3,4"/>', "url(data:image/svg+xml,x)", "a{clip-path:polygon(0 0)}"]) assert.equal(foreign(bad).length, 1, bad);
  assert.equal([...P.matchAll(/^    \w+: /gm)].length, [...P.matchAll(/^    \w+: '/gm)].length);
  assert.ok(!/No outside source found|Not known/.test(readme));
});
