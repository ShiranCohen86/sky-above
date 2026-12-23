// 2.48.6: setPointerCapture על המכל בזמן pointerdown העביר את ה-click של עכבר מהכפתור אל המכל,
// ולכן ✕ בהתראה, שורות בתפריט השכבות וידיות הגיליונות לא הגיבו ללחיצת עכבר.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const js = readFileSync(new URL("../ui8.js", import.meta.url), "utf8");
const downs = [...js.matchAll(/addEventListener\("pointerdown", e => \{([\s\S]*?)\n? *\}\);/g)].map(m => m[1]);

test("pointerdown never captures the pointer on a container, so clicks stay on the pressed button", () => {
  assert.ok(downs.length >= 4, "sheets, closest list, menus and alerts");
  for (const body of downs) assert.doesNotMatch(body, /\b(?:el|nl|b|box)\.setPointerCapture/, body.trim().slice(0, 80));
});

test("menus and alerts capture only once a sideways swipe has started", () => {
  assert.match(js, /if \(!d\.cap && Math\.abs\(e\.clientX - d\.x0\) > 8\) \{ d\.cap = true; try \{ el\.setPointerCapture/);
  assert.match(js, /if \(!d\.cap && Math\.abs\(d\.dx\) > 12\) \{ d\.cap = true; try \{ d\.b\.setPointerCapture/);
});

test("the click that follows a sheet drag does not undo the collapse", () => {
  assert.match(js, /el\.addEventListener\("click", e => \{ if \(Date\.now\(\) < dragSup\) \{ e\.preventDefault\(\); e\.stopImmediatePropagation\(\); \} \}, true\)/);
});

test("a press released outside does not block the next press", () => {
  for (const body of downs) assert.doesNotMatch(body, /if \(d \|\||if \(!d\)|\|\| d\) return/);
  assert.ok((js.match(/if \(released\(e\)\)/g) || []).length >= 4, "every drag resets when the button is already up");
});
