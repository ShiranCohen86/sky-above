// onboarding של דקה: שלושה צעדים, דילוג בכל צעד, הסבר לפני כל בקשת הרשאה,
// משתמש קיים לא רואה שוב, סירוב לא סוגר בשקט. הרצה: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const app = (await readFile(new URL("../app.js", import.meta.url), "utf8")) + "\n" + (await readFile(new URL("../more.js", import.meta.url), "utf8"));
const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
function extractFn(name, sandbox = {}) {
  const start = app.indexOf(`function ${name}(`);
  assert.notEqual(start, -1, `${name} not found`);
  const end = app.indexOf("\n}\n", start) + 3;
  return vm.runInNewContext(`${app.slice(start, end)}\n${name};`, sandbox);
}

test("gate: new user starts, existing user never sees it, mid-setup resumes", () => {
  const gate = extractFn("welcomeGate");
  assert.equal(gate(false, false, false, null, {}), 0); // חדש לגמרי
  assert.equal(gate(false, true, true, null, {}), -1); // סיים בעבר
  assert.equal(gate(false, false, true, null, {}), -1); // קיים מלפני ה-onboarding
  assert.equal(gate(false, false, false, 1, {}), 1); // סגר באמצע לפני שענה על מיקום
  assert.equal(gate(true, false, false, null, {}), -1); // demo
  assert.equal(gate(false, false, false, 9, {}), 0); // צעד פגום לא מפיל
});

test("persistence: answered once is never asked again, half-answered resumes at the missing question", () => {
  const gate = extractFn("welcomeGate");
  // ענה על שתיהן, בכל שילוב: לא נשאל שוב בפתיחה הבאה, גם אם סירב/דילג
  for (const loc of ["granted", "denied", "city", "skipped"])
    for (const push of ["granted", "denied", "skipped", "unsupported"])
      assert.equal(gate(false, false, true, null, { loc, push }), -1, `${loc}/${push}`);
  // חצי ענה: ממשיך רק מהחסר
  assert.equal(gate(false, false, true, 1, { loc: "denied" }), 2);
  assert.equal(gate(false, false, true, null, { loc: "city" }), 2);
  assert.equal(gate(false, false, false, 2, { push: "denied" }), 1); // התראות נענו, מיקום עדיין חסר
  // קיים עם תשובות מהמכשיר (מיקום שמור / permission מוכרע) לא נשאל
  assert.equal(gate(false, false, true, null, { loc: "granted", push: "granted" }), -1);
});

test("recordPerm persists per permission and a better answer replaces a refusal", () => {
  const mem = {};
  const store = { get: (k, d) => mem[k] ?? d, set: (k, v) => { mem[k] = v; } };
  const sandbox = { store };
  vm.runInNewContext(app.slice(app.indexOf("const permAnswers"), app.indexOf("function welcomeGate")), sandbox);
  const record = vm.runInNewContext("recordPerm", sandbox);
  const answers = vm.runInNewContext("permAnswers", sandbox);
  record("loc", "denied");
  assert.deepEqual({ ...answers() }, { loc: "denied" });
  record("loc", "skipped"); // סירוב לא נדרס בדילוג מאוחר
  assert.equal(answers().loc, "denied");
  record("loc", "city"); // בחר עיר אחרי סירוב: התשובה מתעדכנת
  assert.equal(answers().loc, "city");
  record("push", "denied");
  assert.deepEqual({ ...answers() }, { loc: "city", push: "denied" });
  // כל נתיב תשובה בזרימה רושם: אישור/סירוב/עיר/דילוג/לא נתמך
  for (const v of ['recordPerm("loc", "granted")', 'recordPerm("loc", "denied")', 'recordPerm("loc", "city")',
                   'recordPerm("push", "unsupported")', 'recordPerm(welcomeStep === 1 ? "loc" : "push", "skipped")'])
    assert.ok(app.includes(v), v);
  // סגירה באמצע (Esc) לא מסמנת כהושלם ולא מוחקת תשובות
  const dismiss = app.slice(app.indexOf("function dismissWelcome"), app.indexOf("function closeWelcome"));
  assert.doesNotMatch(dismiss, /sky-welcomed|removeItem/);
  // פתיחה חוזרת לא שואלת מיקום על המפה כשכבר ענה, ושינוי רק מהגדרות
  assert.match(app, /else if \(permAnswers\(\)\.loc\)/);
  assert.match(app, /\$\("inactive"\)\.addEventListener\("click", \(\) => \{ location\.hash = "#settings"; \}\)/);
});

test("flow: go and skip advance, denial stays on the step, close exits", () => {
  const next = extractFn("welcomeNext");
  assert.equal(next(0, "go"), 1);
  assert.equal(next(0, "skip"), 1);
  assert.equal(next(1, "loc-ok"), 2);
  assert.equal(next(1, "skip"), 2);
  assert.equal(next(1, "loc-fail"), 1); // סירוב מיקום: נשארים עם הסבר ועיר/דילוג
  assert.equal(next(2, "push-fail"), 2);
  assert.equal(next(2, "go"), -1);
  assert.equal(next(2, "skip"), -1);
  assert.equal(next(0, "close"), -1);
});

test("explanations come before permission requests, requests only from the button", () => {
  const draw = app.slice(app.indexOf("function drawWelcome()"), app.indexOf('$("welcome-lang")'));
  assert.match(draw, /step === 1 \? "locExplain"/); // הסבר מיקום מוצג בצעד 2 עצמו
  assert.match(draw, /"welcomePushSub"/); // הסבר התראות בצעד 3 עצמו
  assert.doesNotMatch(draw, /requestPermission|getCurrentPosition|locate\(/);
  const go = app.slice(app.indexOf('$("welcome-go").addEventListener'));
  assert.match(go, /locate\(true, \(ok, code\) =>/); // מיקום רק בלחיצה, עם טיפול בסירוב
  assert.match(go, /welcomeMsg = t\("gpsFail"\)/);
  assert.match(go, /Notification\.requestPermission\(\)/);
  assert.match(go, /welcomeMsg = t\("welcomePushDenied"\)/); // סירוב התראות מוסבר, לא נסגר בשקט
  assert.match(go, /welcomePushNoLoc/); // אושר בלי מיקום: אומרים את זה בכנות
});

test("step 1 shows the first plane honestly, step 3 picks categories and lead time", () => {
  assert.match(app, /function drawWelcomePlane\(\)/);
  assert.match(app, /welcomeNearTlv/); // בלי מיקום: אומרים שזה אזור לדוגמה
  assert.match(app, /welcomePlaneNone/); // אין מטוס כרגע: אומרים, לא ממציאים
  assert.match(app, /data-lead="\$\{n\}"/);
  assert.match(app, /S\.lead = \+b\.dataset\.lead/);
  assert.match(html, /id="welcome-step"/);
  assert.match(html, /id="welcome-plane"/);
  assert.match(html, /id="welcome-city"/); // אין GPS: אפשר לבחור עיר
  assert.match(html, /id="welcome-lead"/);
  // דילוג בצעד הראשון יוצא ישר למפה, המפה לא חסומה
  assert.match(app, /recordPerm\("loc", "skipped"\); recordPerm\("push", "skipped"\); closeWelcome\(\);/);
  assert.match(html, /id="welcome" hidden role="dialog" aria-modal="false"/);
});

test("focus: enters the dialog on open, survives chips, returns to the map on close", () => {
  const focused = [];
  const el = () => ({ hidden: false, focus: () => focused.push(1), classList: { add() {}, remove() {} } });
  const els = { "welcome-go": el(), "welcome-title": el(), welcome: el(), count: el(), note: { insertAdjacentHTML() {} } };
  const sandbox = {
    $: id => els[id], document: { body: { classList: { add() {}, remove() {} } } }, welcomeBg: on => { assert.equal(on, false); },
    store: { set() {} }, localStorage: { removeItem() {} }, S: { me: [32, 34] },
    note() {}, t: k => k, esc: s => s, drawWelcome() {}, welcomeStep: 0, welcomeStepAt: 0
  };
  vm.runInNewContext("var welcomeStep = 0, welcomeStepAt = 0;", sandbox);
  const open = extractFn("openWelcome", sandbox);
  open(0);
  assert.equal(focused.length, 1); // הכותרת קיבלה פוקוס בפתיחה, לפני כפתור הפעולה
  const close = extractFn("closeWelcome", sandbox);
  close();
  assert.equal(focused.length, 2); // count קיבל פוקוס בסגירה
  assert.equal(els.welcome.hidden, true);
  // צ'יפים מתעדכנים במקום, בלי innerHTML rebuild שמאבד פוקוס
  const cats = app.slice(app.indexOf('$("welcome-cats").addEventListener'), app.indexOf('$("welcome-lead").addEventListener'));
  assert.doesNotMatch(cats, /drawWelcome\(\)/);
  assert.match(cats, /drawWelcomeMsg\(\)/);
  const lead = app.slice(app.indexOf('$("welcome-lead").addEventListener'), app.indexOf('$("welcome-city").addEventListener'));
  assert.doesNotMatch(lead, /drawWelcome\(\)/);
  assert.match(lead, /setAttribute\("aria-pressed"/);
});

test("late location callback cannot reopen a closed sheet; chips meet 44px", () => {
  const applies = extractFn("welcomeLocApplies");
  assert.equal(applies(1, false), true);
  assert.equal(applies(1, true), false); // נסגר בינתיים
  assert.equal(applies(-1, false), false); // דילגו וסגרו
  assert.equal(applies(2, false), false); // כבר התקדמו
  assert.match(app, /if \(!welcomeLocApplies\(welcomeStep, \$\("welcome"\)\.hidden\)\) return;/);
  assert.match(app, /\.welcome \.chip\{min-height:48px/);
  assert.doesNotMatch(app, /\.welcome \.chip\{min-height:42px/);
  // כפתורים דביקים: Go/Skip נראים גם במסך קצר
  assert.match(app, /\.welcome-go\{position:sticky/);
  assert.match(app, /\.welcome-skip\{position:sticky/);
  // ניסוח פוש כנה: לא "פעילות" לפני אישור שרת, ומצבים בלי PushManager/קטגוריות מטופלים
  assert.match(app, /welcomePushInApp/);
  assert.match(app, /!S\.alerts\.length \? "catsWarn"/);
  assert.doesNotMatch(app, /Alerts are on\./);
});

test("review fixes: first plane updates on visible map, banners yield, whatsnew not stacked", () => {
  const tick = app.slice(app.indexOf("function tick()"), app.indexOf("const view = map.getBounds()"));
  assert.ok(tick.indexOf("drawWelcomePlane") < tick.indexOf("document.hidden"), "drawWelcomePlane לפני הסתעפות hidden/settings");
  assert.match(app, /body\.welcome-open \.alerts \.alert:not\(:has\(\.alert-sos\)\)\{display:none\}/);
  assert.match(app, /\$\("welcome-title"\)\.focus\(\)/);
  assert.match(app, /const welcomeShown = showWelcome\(\);/);
  assert.match(app, /if \(!welcomeShown && !DEMO/);
});

test("welcome does not cover a plane card that a notification link already opened", () => {
  const drawn = [], els = { welcome: { hidden: true }, "welcome-title": { focus() {} }, sheet: { hidden: false } };
  const sandbox = { $: id => els[id], drawWelcome: () => drawn.push(1), Date };
  vm.runInNewContext("var welcomeStep = 0, welcomeStepAt = 0, welcomeDone, welcomeDenied;", sandbox);
  const open = extractFn("openWelcome", sandbox);
  open(0); assert.equal(drawn.length, 0); assert.equal(sandbox.welcomeStep, -1);
  els.sheet.hidden = true; open(0); assert.equal(drawn.length, 1);
});
