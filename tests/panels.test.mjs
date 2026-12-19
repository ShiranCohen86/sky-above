// חלון אחד פתוח בכל פעם, וגרירה למטה ממזערת. הרצה: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const app = (await readFile(new URL("../app.js", import.meta.url), "utf8")) + "\n" + (await readFile(new URL("../more.js", import.meta.url), "utf8"));
const css = await readFile(new URL("../style.css", import.meta.url), "utf8");
const body = name => { const i = app.indexOf(name); return app.slice(i, app.indexOf("\n}\n", i)); };

test("opening plane details closes the lists, and opening a list closes the details", () => {
  assert.match(body("function pick(hex, ctx)"), /closeLists\(\)/); // סוגר את כל הרשימות (ה-helper מסתיר כל id ב-LISTS)
  assert.match(app, /const LISTS = \["nearlist", "alerts-sheet", "album-sheet"\]/);
  const open = body("function openList(id)");
  assert.match(open, /if \(!\$\("sheet"\)\.hidden\) unpick\(\)/);
  assert.match(open, /for \(const other of LISTS\) if \(other !== id\) \$\(other\)\.hidden = true/);
  for (const b of ['$("nav-closest")', '$("nav-alerts")', '$("count")']) assert.match(app, new RegExp(b.replace(/[$()".]/g, "\\$&") + '\\.addEventListener\\("click", \\(\\) => \\{[^\\n]*openList\\('));
});

test("drag down from the header minimizes, again closes, and a tap restores", () => {
  assert.match(app, /addEventListener\("touchmove", [\s\S]*?\{ passive: false \}\)/);
  const end = app.slice(app.indexOf('addEventListener("touchend"'), app.indexOf('addEventListener("touchcancel"'));
  assert.match(end, /dy > 60[\s\S]*classList\.contains\("min"\)\) dismissPanel\(el\); else el\.classList\.add\("min"\)/);
  assert.match(end, /classList\.remove\("min"\)/);
  assert.match(css, /\.sheet\.min\{max-height:/);
});
