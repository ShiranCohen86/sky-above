// 2.56.1: מהפך צפיפות בהגדרות (ריג׳קט 28.12.2026, בדיקת משתמש בעיניים)
// הסבר ארוך מקופל לשתי שורות עם "עוד", שורות מתג קומפקטיות בלי אימוג׳י,
// מונה התראות מוסבר במילים, בלי חיתוך בתחתית מעל הניווט.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const read = f => readFile(new URL("../" + f, import.meta.url), "utf8");

test("density: long setting explanations fold to two lines with a More tap", async () => {
  const [js, css] = await Promise.all(["ui8.js", "ui8.css"].map(read));
  assert.match(js, /function foldHints\(\)/);
  assert.match(js, /closest\("#cats"\) \? 40 : 90/);
  assert.match(js, /classList\.contains\("warn"\)/, "warnings stay visible, never folded");
  assert.match(css, /\.hint-fold\{[^}]*-webkit-line-clamp:2/);
  assert.match(css, /\.hint-fold::after\{content:attr\(data-more\)/);
  assert.match(js, /moreHint: "עוד"/);
  assert.match(js, /moreHint: "More"/);
});

test("density: compact rows, no emoji in category toggle rows, no bottom cut", async () => {
  const css = await read("ui8.css");
  assert.match(css, /#settings \.line\{padding:6px 0;min-height:48px\}/);
  assert.match(css, /#cats \.cat>span\[aria-hidden=true\]\{display:none\}/);
  assert.match(css, /#settings\{padding-bottom:calc\(var\(--navh\) \+ 16px\)\}/);
  assert.match(css, /details\.group\.u8-g4>summary\{min-height:56px/);
});

test("density: waiting-alerts badge says what the number means", async () => {
  const js = await read("ui8.js");
  assert.match(js, /badge\.textContent = hiddenN \+ " " \+ tx\("waitingShort"\)/);
  assert.match(js, /waitingShort: "מחכות"/);
  assert.match(js, /waitingShort: "waiting"/);
});

test("waiting-alerts badge ends above the bell, in every later rule too", async () => {
  const css = await read("ui8.css"), rules = [...css.matchAll(/\.nav-alert-badge\{([^}]*)\}/g)].map(m => m[1]).join(";");
  const px = k => Number([...rules.matchAll(new RegExp(`(?:^|;)${k}:(-?[\\d.]+)px`, "g"))].at(-1)?.[1]), room = Number((await read("style.css")).match(/\.bottomnav button\{[^}]*padding:(\d+)px/)[1]);
  assert.ok(px("top") + px("height") <= room + 1, "the badge must not reach the icon"); assert.ok(px("top") >= -14, "and it stays on the bar");
  assert.match(rules, /left:50%;transform:translateX\(-50%\)/, "centred in Hebrew and in English");
});
