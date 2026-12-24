// 2.22.2: תיקוני אינטראקציה ממטריצת הדפדפן 390 HE/EN — Escape רק לחלון העליון,
// פוקוס חוזר למקום הנכון, חידון בדמו, פאנלים לא נשארים, באנרים לא חוסמים. הרצה: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const read = f => readFile(new URL("../" + f, import.meta.url), "utf8");
const [app, more, ideas, ideas2, pointer, board, css, cl, html] =
  await Promise.all(["app.js", "more.js", "ideas.js", "ideas2.js", "pointer.js", "board.js", "style.css", "changelog.js", "index.html"].map(read));
const body = (src, name) => { const i = src.indexOf(name); assert.notEqual(i, -1, name); return src.slice(i, src.indexOf("\n}\n", i)); };

test("1+2: Escape in compass/board closes only itself (capture), app handler stands aside", () => {
  assert.match(pointer, /onKey = e => \{ if \(e\.key === "Escape"\) \{ e\.stopImmediatePropagation\(\); e\.preventDefault\(\); if \(cal\) cancelCal\(\); else finish\(\); \} \}/); // באמצע כיול Escape מבטל רק אותו
  assert.match(pointer, /document\.addEventListener\("keydown", onKey, true\)/);
  assert.match(pointer, /removeEventListener\("keydown", onKey, true\)/);
  assert.match(board, /onKey = e => \{ if \(e\.key === "Escape"\) \{ e\.stopImmediatePropagation\(\); e\.preventDefault\(\); close\(\); \} \}/);
  assert.match(board, /document\.addEventListener\("keydown", onKey, true\)/);
  assert.match(app, /if \(document\.querySelector\?\.\("\.skyptr,\.tlvboard"\)\) return;/);
  // פוקוס חוזר: מצפן לכפתור "בשמיים?", לוח לרשימה שמאחור
  assert.match(app, /onClose: \(\) => \{ ptrOpen = false; drawSheet\(\); const f = lastFocusPtr; \(f && f\.isConnected && !f\.closest\("\[hidden\]"\) \? f : \$\("count"\)\)\.focus\(\); \}/);
  assert.match(board, /lastFocus\.closest\("\[hidden\]"\)\) lastFocus\.focus\(\)/);
});

test("3: area note hidden while sheet open/following, genuine drag-away still warns", () => {
  const src = body(app, "function checkArea()");
  const run = (dist, sheetHidden, following) => {
    const noteEl = { hidden: null };
    const sandbox = {
      map: { getCenter: () => ({ lat: 0, lng: 0 }) }, me: [0, 0], following,
      movedKm: () => dist,
      $: id => id === "area-note" ? noteEl : { hidden: sheetHidden }
    };
    vm.runInNewContext(src + "\n}\ncheckArea();", sandbox);
    return noteEl.hidden;
  };
  assert.equal(run(130, false, false), true); // "במרכז" בזום נמוך, כרטיס פתוח (sheet.hidden=false): לא אזהרה
  assert.equal(run(130, true, true), true); // עוקבים אחרי מטוס רחוק
  assert.equal(run(130, true, false), false); // גרירה אמיתית החוצה בלי כרטיס: מזהיר
  assert.equal(run(10, true, false), true); // בתוך האזור
  assert.match(app, /function unpick\(\) \{[^}]*checkArea\(\); \}/); // סגירת כרטיס מחזירה אזהרה אמיתית
  assert.match(css, /\.areanote\{position:absolute;z-index:999;/); // לא חוסם כפתור מקרא
});

test("4: quiz works in demo on a silhouette, never asks about the invented demo route", () => {
  assert.match(ideas, /if \(DEMO\) ready = cands;/);
  assert.match(ideas, /!\(DEMO && \(k === "country" \|\| k === "dest"\)\)/);
  assert.match(ideas, /quiz-sil/);
  assert.match(ideas, /planeShape\(p\)/);
  assert.equal((ideas.match(/quizDemo:/g) || []).length, 2); // he+en
  assert.match(ideas, /if \(!feasible\.length\) \{ note\(tx\("quizNone"\)/);
});

test("5: album focus on open and return target follow the opening origin", () => {
  assert.doesNotMatch(html, /id="album-open"/, "no album entry in main settings (2.24.0 kids center)");
  assert.match(app, /\$\("album-open2"\)\.addEventListener\("click",\(\)=>\{albumReturn="nearlist";openList\("album-sheet"\)\}\)/);
  const close = body(app, "function closeAlbum()");
  assert.match(close, /window\.onAlbumClose\?\.\(\)/, "opened from kids center: return there");
  assert.match(close, /b==="nearlist"\)\{openList\(b\);\$\("album-open2"\)\.focus\(\)\}/);
  assert.match(app, /\$\("album-x"\)\.addEventListener\("click", closeAlbum\)/);
  assert.match(app, /el\.id === "album-sheet"\) closeAlbum\(\);/); // גם גרירת סגירה, עם החזרת פוקוס (41)
  // פתיחה מההגדרות: main נהיה גלוי מיד, אחרת focus נופל ל-body
  assert.match(body(app, "function openList(id)"), /location\.hash = "#home"; route\(\);/);
});

test("6: opening a list/settings/plane card closes legend/layers/info panels", () => {
  assert.match(body(app, "function openList(id)"), /shutPanels\(\);/);
  assert.match(body(app, "function route()"), /if \(set\) \{ shutPanels\(\);/);
  assert.match(body(app, "function pick(hex, ctx)"), /shutPanels\(\);/);
});

test("7: focus returns instead of dropping to body (history sheet, camera, kid, settings back, whatsnew, nearlist)", () => {
  assert.match(app, /closeLists\(\); lastFocus = \$\("nav-alerts"\);/); // כרטיס מהיסטוריה
  assert.match(app, /function focusBack\(fb="count"\)/);
  assert.match(ideas2, /const back = document\.activeElement;\n    const close = \(\) => \{ cancelAnimationFrame\(raf\)/); // מצלמה X/Escape
  assert.match(ideas, /function closeKid\(\) \{[^}]*kidBack[^}]*nav-map/); // חזרה ממצב ילדים
  assert.match(app, /querySelector\("\.back"\)\?\.addEventListener\("click",\(\)=>\$\("nav-map"\)\.focus\(\)\)/); // חץ חזרה
  assert.match(more, /\$\("whatsnew-ok"\)\.addEventListener\("click", \(\) => \{[^}]*\$\("count"\)\.focus\(\)/);
  assert.match(app, /shutToMap\(lastFocus\?\.id==="nav-closest"\?"nav-closest":"count"\)/); // nearlist Escape מהפוטר
  assert.match(ideas, /if \(!quizBox && document\.activeElement === document\.body\) waitBtn\.focus\(\)/); // quizNone
});

test("8: alert banners do not cover open sheet/settings, SOS always shows", () => {
  assert.match(css, /body:has\(:is\(\.sheet:not\(\.min\),#settings\):not\(\[hidden\]\)\) \.alert:not\(:has\(\.alert-sos\)\)\{display:none\}/);
});

test("9: promo note never overwrites a visible location explanation", () => {
  // 2.47 (תיקון 22, שיפור 19): "חדש!" על "הכי קרוב" בוטל, אז אין הודעת קידום מ-ideas2. app.js עדיין מגן על הסבר המיקום
  assert.doesNotMatch(ideas2, /note\(tx\("newHint"\), false, "promo"\)/);
  const noteEl = { hidden: true, innerHTML: "", dataset: {} };
  const sandbox = {
    noteKind: "", noteTimer: 0, DEMO: false, esc: s => s, t: k => k, armTop: () => 1, hideNote: () => {},
    $: () => noteEl, setTimeout: () => 1, clearTimeout: () => {}
  };
  const note = vm.runInNewContext(body(app, "function note(") + "\n}\nnote;", sandbox);
  note("locExplain", false, "explain");
  noteEl.innerHTML += '<br><button id="loc-btn">Use my location</button>'; // כמו showLocExplain
  note("newHint promo", false, "promo");
  assert.match(noteEl.innerHTML, /loc-btn/); // ההסבר והכפתור נשארו
  assert.doesNotMatch(noteEl.innerHTML, /promo/);
  noteEl.hidden = true;
  note("newHint promo", false, "promo"); // בלי הערה גלויה הפרומו כן מוצג
  assert.match(noteEl.innerHTML, /promo/);
});

test("10: welcome step 3 shows even when notifications were denied beforehand", () => {
  // denied מראש לא נרשם כתשובה בפתיחה; רק granted
  assert.match(app, /Notification\.permission === "granted"\) recordPerm\("push", "granted"\)/);
  assert.doesNotMatch(app, /recordPerm\("push", Notification\.permission\)/);
  // צעד 3 מסביר חסימה, הבחירות נשארות לעריכה, הלחיצה רושמת תשובה
  assert.equal((more.match(/welcomePushDenied:/g) || []).length, 2); // he+en
  assert.match(more, /welcomeDenied = true/);
  assert.match(more, /step !== 2 \|\| \(welcomeDone && !welcomeDenied\)/);
  assert.match(more, /if \(perm === "granted" \|\| perm === "denied"\) recordPerm\("push", perm\)/);
});

test("11: camera no-sensor hint does not overwrite calibration guidance", () => {
  assert.match(ideas2, /const sensorCheck = \(\) => \{ if \(!box\.isConnected \|\| got\) return; if \(cal \|\| Date\.now\(\) < msgUntil\) \{ setTimeout\(sensorCheck, 1000\); return; \} hint\.textContent = tx\("camSensor"\); \}/);
  assert.doesNotMatch(ideas2, /setTimeout\(\(\) => \{ if \(box\.isConnected && !got\) hint\.textContent = tx\("camSensor"\); \}, 2500\)/);
});

test("12: settings select is not clipped in English; version and changelog", () => {
  assert.match(css, /\.line select\{flex:none;max-width:60%\}/);
  assert.match(cl, /APP_VERSION = "\d+\.\d+\.\d+"/);
  assert.match(cl, /version: "\d+\.\d+\.\d+"[^}]*he: \[[^\]]+\], en: \[[^\]]+\]/);
  // 2.30.3+2.30.2+2.30.1+2.30.0 נשמרים ב-OLD_NEWS העצל (תקציב shell), "מה חדש" עדיין מציג
  assert.match(more, /OLD_NEWS = \[(?:\{[^}]*\},)*?\{"version": "2\.41\.0"[^}]*\},\{"version": "2\.40\.0"[^}]*\},\{"version": "2\.39\.7"[^}]*\},(?:\{"version": "2\.39\.[456]"[^}]*\},)*\{"version": "2\.39\.3"[^}]*\},\{"version": "2\.39\.2"[^}]*קול עברית[^}]*Hebrew\/Arabic[^}]*\},\{"version": "2\.39\.1"[^}]*קול עברי[^}]*Hebrew voice[^}]*\},\{"version": "2\.39\.0"[^}]*כיול מצפן[^}]*Compass calibration[^}]*\},\{"version": "2\.38\.0"[^}]*לוח שמיים[^}]*Sky board[^}]*\},\{"version": "2\.37\.1"[^}]*עברית[^}]*Hebrew[^}]*\},\{"version": "2\.37\.0"[^}]*חלון[^}]*Window[^}]*\},\{"version": "2\.36\.0"[^}]*צרפתית[^}]*French[^}]*\},\{"version": "2\.35\.0"[^}]*מעליי[^}]*Overhead[^}]*\},\{"version": "2\.34\.1"[^}]*קול מגדל[^}]*tower radio[^}]*\},\{"version": "2\.34\.0"[^}]*שעות שקט[^}]*quiet hours[^}]*\},\{"version": "2\.33\.0"[^}]*\},\{"version": "2\.32\.0"[^}]*\},\{"version": "2\.31\.3"[^}]*"he": \[[^\]]+\], "en": \[[^\]]+\]\},\{"version": "2\.31\.2"[^}]*"he": \[[^\]]+\], "en": \[[^\]]+\]\},\{"version": "2\.31\.1"[^}]*"he": \[[^\]]+\], "en": \[[^\]]+\]\},\{"version": "2\.31\.0"[^}]*"he": \[[^\]]+\], "en": \[[^\]]+\]\},\{"version": "2\.30\.9"[^}]*"he": \[[^\]]+\], "en": \[[^\]]+\]\},\{"version": "2\.30\.8"[^}]*"he": \[[^\]]+\], "en": \[[^\]]+\]\},\{"version": "2\.30\.7"[^}]*"he": \[[^\]]+\], "en": \[[^\]]+\]\},\{"version": "2\.30\.6"[^}]*"he": \[[^\]]+\], "en": \[[^\]]+\]\},\{"version": "2\.30\.5"[^}]*"he": \[[^\]]+\], "en": \[[^\]]+\]\},\{"version": "2\.30\.4"[^}]*"he": \[[^\]]+\], "en": \[[^\]]+\]\},\{"version": "2\.30\.3"[^}]*"he": \[[^\]]+\], "en": \[[^\]]+\]\},\{"version": "2\.30\.2"[^}]*"he": \[[^\]]+\], "en": \[[^\]]+\]\},\{"version": "2\.30\.1"[^}]*"he": \[[^\]]+\], "en": \[[^\]]+\]\},\{"version": "2\.30\.0"[^}]*"he": \[[^\]]+\], "en": \[[^\]]+\]\},\{"version": "2\.29\.0"[^}]*"he": \[[^\]]+\], "en": \[[^\]]+\]/);
  assert.doesNotMatch(cl, /2\.24\.0/); // הרשומה הישנה עברה ל-OLD_NEWS
  assert.match(more, /\{"version": "2\.26\.0"/); assert.match(more, /\{"version": "2\.25\.0"/); assert.match(more, /\{"version": "2\.24\.0"/); assert.match(more, /\{"version": "2\.18\.3"/);
});

test("review highs: hidden banner does not expire unseen; focusBack checks isConnected", async () => {
  const app = await readFile(new URL("../app.js", import.meta.url), "utf8");
  assert.match(app, /armTop\(b, 15000, 60000, \(\) => dismissAlert\(b\)\)/); // 15ש', השהה במסך פתוח, תקרה 60ש' 
  assert.match(app, /f&&f\.isConnected&&f!==document\.body/);
});
