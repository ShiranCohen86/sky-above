// 2.48.0: מגע מלא — גרירת מקומות שמורים, ידית כיווץ לכל גיליון, החלקת תפריט והתראה
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = f => readFileSync(new URL("../" + f, import.meta.url), "utf8");

test("saved places reorder by touch drag with a non-drag fallback", () => {
  const js = read("ideas.js");
  assert.match(js, /data-grab="\$\{i\}"/, "drag handle per place");
  assert.match(js, /addEventListener\("pointerdown"/, "pointer events, not HTML5 drag");
  assert.doesNotMatch(js, /draggable=|dragstart/, "no mouse-only HTML5 drag");
  assert.match(js, /setPointerCapture/, "drag keeps tracking outside the handle");
  assert.match(js, /movePlace\(i, i === 0 \? 1 : i - 1\)/, "tap handle moves up: non-drag fallback");
  assert.doesNotMatch(js, /data-up=/, "no warehouse of arrow buttons beside the handle");
  assert.ok(js.includes("pointercancel") && js.includes("drawPlaces(); return;"), "system cancel restores order");
  assert.match(js, /ArrowUp/, "keyboard fallback");
  assert.match(js, /placeMoved/, "move is announced");
  assert.match(js, /\.place-grab\{touch-action:none/, "handle drag does not scroll the page");
  assert.match(js, /min-width:44px;min-height:44px/, "44px touch targets");
});

test("every sheet minimizes/expands by handle tap and swipe, state kept", () => {
  const js = read("ui8.js"), css = read("ui8.css");
  for (const id of ["sheet", "alerts-sheet", "album-sheet"]) assert.ok(js.includes(`"${id}"`), id + " covered");
  assert.match(js, /u8-grab2/, "visible handle");
  assert.match(js, /aria-expanded/, "handle announces state");
  assert.match(js, /classList\.toggle\("min"\)/, "tap toggles minimize without losing state");
  assert.match(js, /dy > 24 && flick > 0\.5/, "flick needs distance too, a tap never minimizes");
  assert.match(js, /h\.dataset\.sup = Date\.now\(\) \+ 400/, "click after a drag does not undo the collapse");
  assert.match(js, /c\.inert = min/, "minimized sheet content is not tabbable");
  assert.match(js, /setPointerCapture/, "mouse/pen drags keep tracking");
  assert.match(js, /dy < -40 \|\| \(dy < -24 && flick < -0\.5\)/, "swipe up expands");
  assert.match(css, /\.u8-grab2\{[^}]*height:44px/, "44px handle target");
  assert.match(css, /\.u8-grab2\{[^}]*touch-action:none/, "handle drag does not scroll");
});

test("nearlist snap drag is pointer-based, menus swipe shut, alerts swipe away", () => {
  const js = read("ui8.js");
  assert.match(js, /nl\.addEventListener\("pointerdown"/, "closest list drags with mouse and pen too");
  for (const id of ["layers", "legend", "infobox"]) assert.ok(js.includes(`"${id}"`), id + " swipe");
  assert.match(js, /Math\.abs\(e\.clientX - d\.x0\) > 60/, "side swipe closes a top menu, vertical stays its scroll");
  assert.match(js, /alertSwipe/, "alert swipe exists");
  assert.match(js, /Math\.abs\(dx\) > 70/, "side swipe dismisses one alert");
  assert.match(js, /stopAlertSound\(true, b\.dataset\.hex\)/, "only that alert's voice stops");
});

test("version 2.48.0 with HE/EN changelog and 2.47.1 archived", () => {
  assert.match(read("changelog.js"), /APP_VERSION = "2\.48\.0"/);
  assert.match(read("changelog.js"), /version: "2\.48\.0".*he: \[.+\], en: \[.+\]/);
  assert.match(read("more.js"), /OLD_NEWS = \[\{"version": "2\.47\.1"/);
});
