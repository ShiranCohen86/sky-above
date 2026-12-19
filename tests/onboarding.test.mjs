// onboarding של דקה: שלושה צעדים, דילוג בכל צעד, הסבר לפני כל בקשת הרשאה,
// משתמש קיים לא רואה שוב, סירוב לא סוגר בשקט. הרצה: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const app = (await readFile(new URL("../app.js", import.meta.url), "utf8")) + "\n" + (await readFile(new URL("../more.js", import.meta.url), "utf8"));
const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
function extractFn(name) {
  const start = app.indexOf(`function ${name}(`);
  assert.notEqual(start, -1, `${name} not found`);
  const end = app.indexOf("\n}\n", start) + 3;
  return vm.runInNewContext(`${app.slice(start, end)}\n${name};`, {});
}

test("gate: new user starts, existing user never sees it, mid-setup resumes", () => {
  const gate = extractFn("welcomeGate");
  assert.equal(gate(false, false, false, null), 0); // חדש לגמרי
  assert.equal(gate(false, true, true, null), -1); // סיים בעבר
  assert.equal(gate(false, false, true, null), -1); // קיים מלפני ה-onboarding
  assert.equal(gate(false, false, true, 2), 2); // חדש שרענן באמצע: ממשיך מהצעד שלו
  assert.equal(gate(false, false, false, 1), 1);
  assert.equal(gate(true, false, false, null), -1); // demo
  assert.equal(gate(false, false, false, 9), 0); // צעד פגום לא מפיל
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
  assert.match(go, /locate\(true, ok =>/); // מיקום רק בלחיצה, עם טיפול בסירוב
  assert.match(go, /welcomeMsg = t\("gpsFail"\)/);
  assert.match(go, /Notification\.requestPermission\(\)/);
  assert.match(go, /welcomeMsg = t\("pushDenied"\)/); // סירוב התראות מוסבר, לא נסגר בשקט
  assert.match(go, /welcomePushNoLoc/); // אושר בלי מיקום: אומרים את זה בכנות
  // בפתיחה: onboarding לפני כל בקשת מיקום, ומיקום אוטומטי רק כשכבר יש מיקום שמור
  const boot = app.slice(app.indexOf("if (showWelcome())"));
  assert.ok(boot.indexOf("showWelcome()") < boot.indexOf("navigator.permissions"));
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
  assert.match(app, /if \(welcomeStep === 0\) \{ closeWelcome\(\); return; \}/);
  assert.match(html, /id="welcome" hidden role="dialog" aria-modal="false"/);
});
