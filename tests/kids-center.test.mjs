// 2.24.0: מרכז ילדים — כפתור ילד מתחת לרמקול בעמודת הכפתורים, פאנל נקי עם
// כרטיסים גדולים (מצב ילד/חידון/אלבום/דרכון/אתגר) והגדרות ילדים. אותם מפתחות
// localStorage, בלי כפילות, ובלי הגדרות ילדים בהגדרות הראשיות. הרצה: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
const read = f => readFile(new URL("../" + f, import.meta.url), "utf8");
const [html, app, ideas, ideas2, cl] = await Promise.all(["index.html", "app.js", "ideas.js", "ideas2.js", "changelog.js"].map(read));

test("kids button sits under the speaker in the map button column, toggle closes", () => {
  // ideas נטען לפני ideas2: כפתור הילד נכנס אחרי locate, הרמקול נכנס אחרי locate מעליו
  assert.match(app, /\["ideas\.js","ideas2\.js","ideas3\.js","ideas4\.js","usage\.js","ideas6\.js","ideas5\.js"\]\.reduce/);
  assert.match(ideas, /const anchor = \$\("noise-btn"\) \|\| \$\("locate"\);/);
  assert.match(ideas, /anchor\.insertAdjacentHTML\("afterend", `<button class="fab kids-fab" id="kids-btn" aria-expanded="false" aria-controls="kids-panel"/);
  assert.match(ideas2, /loc\.insertAdjacentHTML\("afterend", `<button class="fab i2-noise" id="noise-btn"/);
  assert.match(ideas, /\$\("kids-btn"\)\.addEventListener\("click", \(\) => kidsBox \? closeKids\(\) : openKids\(\)\)/, "second tap closes");
  assert.match(ideas, /kidsBtn: "מרכז הילדים"/); assert.match(ideas, /kidsBtn: "Kids center"/);
  assert.match(ideas, /<circle cx="12" cy="5\.9" r="4\.1" fill="currentColor"/, "child icon: big filled head");
  assert.match(ideas, /setAttribute\("aria-expanded", "true"\)/);
  assert.match(ideas, /setAttribute\("aria-expanded", "false"\)/);
});

test("panel: big cards link existing kid mode/quiz/album/passport/challenge, no duplicates", () => {
  for (const act of ["kid", "quiz", "album", "passport", "challenge"])
    assert.ok(ideas.includes(`card("${act}"`) || ideas.includes(`data-k="${act}"`), act + " card");
  assert.match(ideas, /act === "kid"\) \{ closeKids\(false\); openKid\(\$\("kids-btn"\)\); \}/);
  assert.match(ideas, /act === "quiz"\) quiz\(c\)/, "existing quiz, names stay English");
  assert.match(ideas, /openList\("album-sheet"\)/, "existing album sheet (passport inside it)");
  assert.match(ideas, /scrollIntoView/, "passport card lands on the passport");
  assert.match(ideas, /skyIdeas2\?\.challenge\) skyIdeas2\.challenge\(\)/, "existing daily challenge");
  assert.match(ideas, /window\.challengeHtml \? challengeHtml\(\)/, "challenge status on the card");
  assert.equal((ideas.match(/function quiz\(/g) || []).length, 1);
  assert.equal((ideas.match(/function openKid\(/g) || []).length, 1);
  assert.match(ideas, /class="kids-x" aria-label=/, "X to close");
  assert.match(ideas, /else if \(kidsBox && !document\.querySelector\("\.modal-backdrop\.i2"\)\) \{ e\.stopImmediatePropagation\(\); closeKids\(\); \}/, "Escape closes panel, challenge modal first");
  assert.match(ideas, /if \(focus\) \$\("kids-btn"\)\?\.focus\(\)/, "focus returns to the kids button");
  assert.match(ideas, /kidsBox\.querySelector\("\.kids-x"\)\.focus\(\)/);
});

test("kids settings moved out of main settings; data keys unchanged", () => {
  const set = html.slice(html.indexOf('id="settings"'), html.indexOf('id="feedback-modal"'));
  assert.doesNotMatch(set, /album-open|data-i18n="album"/, "no album group in main settings");
  const build = ideas.slice(ideas.indexOf("function buildSettings()"), ideas.indexOf("const css ="));
  assert.doesNotMatch(build, /kid-sw/, "kid toggle no longer built into main settings");
  assert.match(build, /digest-sw/, "evening digest stays in main settings");
  assert.match(ideas, /id="kid-sw"\$\{IS\(\)\.kid \? " checked" : ""\}/, "same toggle, now in kids center");
  assert.match(ideas, /setIS\("kid", e\.target\.checked\)/);
  // אותם מפתחות: הגדרות ונתונים לא אובדים במעבר
  for (const k of ["sky-ideas", "sky-album", "sky-passport", "sky-quiz"])
    assert.ok(ideas.includes(`"${k}"`) || app.includes(`"${k}"`), k);
  assert.ok(ideas2.includes('"sky-ch"'), "challenge badges key unchanged");
  assert.match(ideas, /if \(IS\(\)\.kid && !DEMO && location\.hash !== "#settings"\) openKid\(\);/, "auto-open still honored");
});

test("album opened from kids center returns there; nearlist return unchanged", () => {
  assert.match(app, /if\(window\.onAlbumClose\?\.\(\)\) return;/);
  assert.match(ideas, /window\.onAlbumClose = \(\) => \{ if \(!kidsAlbumReturn\) return false; kidsAlbumReturn = false; closeLists\(\); openKids\(\); return true; \};/);
  assert.match(app, /albumReturn="nearlist"/);
});

test("version 2.31.3 and shell stays within budget (center code is lazy)", async () => {
  assert.match(cl, /APP_VERSION = "\d+\.\d+\.\d+"/);
  const more = await read("more.js"); // רשומת 2.24.0 עברה ל-OLD_NEWS העצל (תקציב shell), "מה חדש" עדיין מציג אותה
  assert.match(more, /"version": "2\.24\.0"[^]*מרכז ילדים/);
  assert.match(more, /"version": "2\.24\.0"[^]*Kids center/);
  const { SHELL_FILES } = await import("../scripts/check.mjs");
  assert.ok(!SHELL_FILES.includes("ideas.js"), "kids center is lazy, not first load");
  let total = 0;
  for (const f of SHELL_FILES) total += (await stat(new URL("../" + f, import.meta.url))).size;
  assert.ok(total < 200 * 1024, `shell is ${total} bytes, budget 204800`);
});

test("review fixes: distinct kid-mode labels, panel fits, footer close resets return", () => {
  // H2: כרטיס = פתיחה עכשיו, מתג = פתיחה אוטומטית, HE+EN
  assert.match(ideas, /kKidNow: "🧒 לפתוח מצב ילדים עכשיו"/); assert.match(ideas, /kKidNow: "🧒 Open kid mode now"/);
  assert.match(ideas, /kKidAuto: "פתיחה אוטומטית בכל כניסה"/); assert.match(ideas, /kKidAuto: "Open automatically on entry"/);
  assert.match(ideas, /card\("kid", tx\("kKidNow"\)/);
  assert.match(ideas, /<span>\$\{esc\(tx\("kKidAuto"\)\)\}<\/span>/);
  // H1: כרטיסים דחוסים והפאנל עולה אם היה נחתך בתחתית (390x844 בלי גלילה)
  assert.match(ideas, /\.kids-card\{[^}]*min-height:74px;padding:10px/);
  assert.match(ideas, /top = Math\.max\(10, Math\.min\(top, innerHeight - kidsBox\.scrollHeight - 10\)\)/);
  // QA: סגירת אלבום מהפוטר/פתיחת רשימה אחרת מאפסת את דגל החזרה; המרכז מסמן אחרי הפתיחה
  assert.match(ideas, /window\.onAlbumDismiss = \(\) => \{ kidsAlbumReturn = false; \};/);
  assert.match(ideas, /closeKids\(false\); openList\("album-sheet"\); kidsAlbumReturn = true;/);
  assert.match(app, /const closeLists = \(\) => \{[^}]*globalThis\.onAlbumDismiss\?\.\(\); \}/);
  assert.match(app, /function openList\(id\) \{\s*globalThis\.onAlbumDismiss\?\.\(\);/);
});
