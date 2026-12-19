// 2.18.1: גיליון מטוס מסודר — שורה ראשית קצרה, משניות מקופלות, בלי לאבד פונקציה. הרצה: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const app = await readFile(new URL("../app.js", import.meta.url), "utf8");
const css = await readFile(new URL("../style.css", import.meta.url), "utf8");
// מבנה הגיליון כפי ש-pick בונה אותו
const sheetHtml = app.match(/\$"sheet"\)\.innerHTML = `([^`]+)`/)?.[1] || app.match(/\$\("sheet"\)\.innerHTML = `([^`]+)`/)[1];

test("every pre-tidy plane action still exists in the sheet", () => {
  for (const cls of ["x", "follow", "share", "watch", "pwatch", "skyptr-btn"])
    assert.match(sheetHtml, new RegExp(`class="${cls}"`), `${cls} missing from sheet`);
  // המטפלים נשארו מחוברים
  for (const sel of [".x", ".follow", ".share", ".watch", ".pwatch", ".skyptr-btn"])
    assert.match(app, new RegExp(`closest\\("${sel.replace(".", "\\.")}"\\)`), `handler for ${sel} missing`);
  // תמונה + קישור קרדיט נשארו
  assert.match(app, /class="photo"/);
});

test("primary row is short: center / in-the-sky / flight alert, with full accessible names", () => {
  const btns = sheetHtml.match(/<div class="sheet-btns">(.*?)<\/div>/)[1];
  assert.deepEqual([...btns.matchAll(/class="([\w-]+)"/g)].map(m => m[1]), ["follow", "skyptr-btn", "watch"]);
  for (const [short, full] of [["followShort", "follow"], ["ptrShort", "ptrBtn"], ["watchShort", "watchBtn"]]) {
    assert.match(app, new RegExp(`t\\("${short}"\\), t\\("${full}"\\)`)); // תווית קצרה + שם נגיש מלא
  }
  assert.match(css, /\.sheet-btns\{display:grid;grid-template-columns:repeat\(auto-fit,minmax\(0,1fr\)\)/);
  assert.match(css, /\.sheet-btns button\{min-height:48px/);
});

test("secondary actions and details are folded behind an aria-expanded toggle, closed per plane", () => {
  assert.match(sheetHtml, /<button class="smore" aria-expanded="false" aria-controls="smbox"><\/button>/);
  const box = sheetHtml.match(/<div class="smbox" id="smbox" hidden>(.*?)<\/div><div class="live">/)[1];
  for (const cls of ["share", "pwatch", "sdet"]) assert.match(box, new RegExp(`class="${cls}"`));
  assert.match(app, /smOpen = false;/); // כל מטוס חדש מתחיל מקופל
  assert.match(app, /closest\("\.smore"\)\) \{ smOpen = !smOpen; drawSheet\(\); return; \}/);
  assert.match(app, /mb\.setAttribute\("aria-expanded", smOpen\)/);
  assert.match(app, /mbox\.hidden = !p \|\| !smOpen/);
  assert.match(css, /\.smore\{width:100%/); // min-height:44px מהכלל הכללי של button
  assert.match(css, /\.smbox\[hidden\]\{display:none\}/);
});

test("critical info stays visible; see-line/tags/trail/fact moved to folded details", () => {
  const live = app.match(/const liveHtml = `([\s\S]*?)`;/)[1];
  assert.match(live, /sosHtml/);
  assert.match(live, /alertStatusHtml\(p\)/); // למה קיבלת התראה לא מוסתר
  assert.match(live, /routeHtml/);
  assert.match(live, /grid3/);
  assert.doesNotMatch(live, /seeLine|class="tags"|trailkey|fact/);
  const det = app.match(/const detHtml = `([\s\S]*?)`;/)[1];
  for (const part of ["seeLine", 'class="tags"', "trailkey", "fact"]) assert.ok(det.includes(part), `${part} not in details`);
});

test("pressed state still visible on toggles inside and outside the fold", () => {
  assert.match(css, /#sheet \[aria-pressed=true\]\{background:var\(--acc\)/);
  assert.match(app, /btn\("\.watch", t\("watchShort"\), t\("watchBtn"\), !!\(p && isWatched\(p\)\)/);
  assert.match(app, /btn\("\.pwatch", t\("pwatchBtn"\), null, !!\(p && hexWatched\(p\.hex\)\)/);
  assert.match(app, /btn\("\.follow", t\("followShort"\), t\("follow"\), following/);
});

test("center button is a full toggle: second tap returns the map to my location", () => {
  assert.match(app, /following = !following; const p = planes\.get\(picked\); if \(following && p\) centerAbove\(\[p\.lat, p\.lon\]\); else if \(!following\) centerAbove\(me\); drawSheet\(\);/);
  // aria-pressed מתעדכן מהמצב בכל ציור גיליון, והבחירה לא נסגרת
  assert.match(app, /btn\("\.follow", t\("followShort"\), t\("follow"\), following, !p\);/);
});
