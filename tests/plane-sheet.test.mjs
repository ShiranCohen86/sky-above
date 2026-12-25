// 2.23.0: כרטיס מטוס מחדש — מידע קודם בלי גלילה, פעולות בשורה אחת, משני ב"עוד". הרצה: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const app = await readFile(new URL("../app.js", import.meta.url), "utf8");
const css = await readFile(new URL("../style.css", import.meta.url), "utf8");
const ideas = await readFile(new URL("../ideas.js", import.meta.url), "utf8");
// מבנה הגיליון כפי ש-pick בונה אותו
const sheetHtml = app.match(/\$\("sheet"\)\.innerHTML = `([^`]+)`/)[1];

test("every plane action still exists in the sheet, handlers wired, photo credited", () => {
  for (const cls of ["x", "follow", "share", "watch", "pwatch", "skyptr-btn"])
    assert.match(sheetHtml, new RegExp(`class="${cls}"`), `${cls} missing from sheet`);
  for (const sel of [".x", ".follow", ".share", ".watch", ".pwatch", ".skyptr-btn"])
    assert.match(app, new RegExp(`closest\\("${sel.replace(".", "\\.")}"\\)`), `handler for ${sel} missing`);
  assert.match(app, /class="photo"/);
  assert.match(app, /photoBy/); // קרדיט צלם נשאר על התמונה הקטנה
});

test("info first: header+thumb, live info, one action row, more last", () => {
  const order = ["class=\"top\"", "class=\"extra\"", "class=\"thead\"", "class=\"live\"", "class=\"sheet-btns\"", "class=\"smore\"", "class=\"smbox\""];
  const at = order.map(s => sheetHtml.indexOf(s));
  assert.ok(at.every((v, i) => v >= 0 && (i === 0 || v > at[i - 1])), `order ${at}`);
  // תמונה קטנה בכותרת, לא באנר ענק שדוחק את הכרטיס לגלילה
  assert.match(css, /\.photo img\{display:block;width:78px;height:52px/);
  assert.doesNotMatch(css, /\.photo img\{[^}]*height:(160|190)px/);
});

test("primary row is one compact row: center / in-the-sky / flight alert / share", () => {
  const btns = sheetHtml.match(/<div class="sheet-btns">(.*?)<\/div>/)[1];
  assert.deepEqual([...btns.matchAll(/class="([\w-]+)"/g)].map(m => m[1]), ["follow", "skyptr-btn", "watch", "share"]); // שיתוף בשורה הראשית (2.27.0), פעולה אחת ברורה
  assert.equal((btns.match(/aria-pressed="false"/g) || []).length, 3); // שלושה toggle; שיתוף הוא פעולה, לא toggle
  for (const [short, full] of [["ptrShort", "ptrBtn"], ["watchShort", "watchBtn"], ["shareShort", "share"]])
    assert.match(app, new RegExp(`t\\("${short}"\\), t\\("${full}"\\)`)); // תווית קצרה + שם נגיש מלא
  assert.match(css, /\.sheet-btns\{display:grid;grid-template-columns:repeat\(auto-fit,minmax\(0,1fr\)\)/);
  assert.match(css, /\.sheet-btns button\{min-height:48px/);
  // מצפן: pressed בזמן פתיחה, מתאפס בסגירה/כשל
  assert.match(app, /btn\("\.skyptr-btn", t\("ptrShort"\), t\("ptrBtn"\), ptrOpen,/);
  assert.match(app, /ptrOpen = true; drawSheet\(\);/);
  assert.match(app, /onClose: \(\) => \{ ptrOpen = false; drawSheet\(\);/);
});

test("flight alert vs plane alert are not duplicates: plane alert folded with a hint", () => {
  const box = sheetHtml.slice(sheetHtml.indexOf('class="smbox"'));
  for (const cls of ["pwatch", "smhint", "sdet"]) assert.match(box, new RegExp(`class="${cls}"`));
  assert.doesNotMatch(box, /class="share"/, "share promoted out of More (2.27.0)");
  assert.ok(box.indexOf('class="pwatch"') < box.indexOf('class="smhint"'));
  assert.match(app, /pwatchHint: "בכל טיסה של המטוס הזה, גם במספר אחר"/);
  assert.match(app, /pwatchHint: "Every flight of this plane, any flight number"/);
  assert.match(app, /put\(sh\.querySelector\("\.smhint"\), t\("pwatchHint"\)\)/); // כתיבה רק כשהטקסט השתנה (ממצא 113)
});

test("secondary actions and details folded behind aria-expanded, closed per plane", () => {
  assert.match(sheetHtml, /<button class="smore" aria-expanded="false" aria-controls="smbox"><\/button>/);
  assert.match(app, /smOpen = false;/); // כל מטוס חדש מתחיל מקופל
  assert.match(app, /closest\("\.smore"\)\) \{ smOpen = !smOpen; drawSheet\(\); return; \}/);
  assert.match(app, /mb\.setAttribute\("aria-expanded", smOpen\)/);
  assert.match(app, /mbox\.hidden = !p \|\| !smOpen/);
  assert.match(css, /\.smore\{width:100%/); // min-height:48px מהכלל הכללי של button
  assert.match(css, /\[hidden\]\{display:none!important\}/); // global hidden rule covers .smbox
});

test("main info without scrolling: SOS, alert-why, route, sky sentence, 4 stats", () => {
  const live = app.match(/const liveHtml = `([\s\S]*?)`;/)[1];
  assert.match(live, /sosHtml/); // SOS בולט ולא מוסתר
  assert.match(live, /alertStatusHtml\(p\)/); // למה קיבלת התראה לא מוסתר
  assert.match(live, /routeHtml/);
  assert.match(live, /class="skyline"/); // איפה בשמיים + מתי הכי קרוב, משפט אחד
  assert.match(app, /const sky = \[lookLine\(p\), eta\]\.filter\(Boolean\)\.join\(" · "\)/);
  assert.match(live, /seeLine\(p\)/); // אזהרת נראות בקצרה, רק כשמפריעה
  assert.match(ideas, /k && k !== "easy"/); // "קל לראות" לא חוזר על משפט השמיים
  const stats = live.slice(live.indexOf('<div class="stats">'));
  assert.deepEqual([...stats.matchAll(/t\("(\w+)"\)/g)].map(m => m[1]).filter(k => ["dist", "alt", "speed", "relLbl"].includes(k)),
    ["dist", "alt", "speed", "relLbl"]); // שלב 2: מרחק/גובה/מהירות/אמינות ב-peek, כיוון מקופל
  assert.doesNotMatch(stats, /vspeed|reg/); // קצב טיפוס ורישום כפול יצאו מהראשי
  assert.match(css, /\.stats\{display:grid;grid-template-columns:repeat\(4,1fr\)/);
  assert.doesNotMatch(live, /class="tags"|trailkey|fact/); // צ'יפים/מקרא/עובדה לא דוחקים
  const det = app.match(/const detHtml = `([\s\S]*?)`;/)[1];
  for (const part of ["vspeed", 'class="tags"', "trailkey", "fact"]) assert.ok(det.includes(part), `${part} not in details`);
});

test("pressed state visible on toggles inside and outside the fold", () => {
  assert.match(css, /#sheet \[aria-pressed=true\]\{background:var\(--acc\)/);
  assert.match(app, /btn\("\.watch", t\("watchShort"\), t\("watchBtn"\), !!\(p && isWatched\(p\)\)/);
  assert.match(app, /btn\("\.pwatch", t\("pwatchBtn"\), null, !!\(p && hexWatched\(p\.hex\)\)/);
  assert.match(app, /btn\("\.follow", following \? t\("followingShort"\) : t\("followShort"\), following \? t\("following"\) : t\("follow"\), following/); // מצב מרכז בטקסט (45)
});

test("center button is a full toggle: second tap returns the map to my location", () => {
  assert.match(app, /following = !following; const p = planes\.get\(picked\); if \(following && p\) centerAbove\(\[p\.lat, p\.lon\]\); else if \(!following\) centerAbove\(me\); drawSheet\(\);/);
  assert.match(app, /btn\("\.follow", following \? t\("followingShort"\) : t\("followShort"\), following \? t\("following"\) : t\("follow"\), following, !p\);/);
});

test("photo credit readable and photo link never hijacks drag/minimized tap", async () => {
  const { readFile } = await import("node:fs/promises");
  const css = await readFile(new URL("../style.css", import.meta.url), "utf8");
  assert.match(css, /\.photo figcaption\{color:var\(--muted\);font-size:var\(--fs-1\)/);
  assert.doesNotMatch(css, /\.photo figcaption\{[^}]*ellipsis/);
  assert.match(app, /closest\("\.x,\.photo a"\)/);
  assert.match(app, /classList\.contains\("min"\)[^}]*e\.preventDefault\(\)/);
});
