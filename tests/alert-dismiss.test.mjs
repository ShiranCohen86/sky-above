// קבוצה B: סגירת התראות (באנר 15ש', note 5ש' בסיס) + הבהרת שירן:
// קול רק כשהאפליקציה פתוחה וקופצת התראה בתוכה; בממוזער/סגור רק
// push מערכת, לא קול ברקע.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const read = f => readFile(new URL("../" + f, import.meta.url), "utf8");
const [app, css, more, ideas3, voiceJs, sw] = await Promise.all(
  ["app.js", "style.css", "more.js", "ideas3.js", "voice.js", "sw.js"].map(read));

// ---------- armTop/topTap עם שעון מדומה ----------
function topSandbox() {
  let now = 1_000_000;
  const timers = [];
  const document = { hidden: false, modal: false,
    querySelector: () => document.modal ? {} : null };
  const sandbox = {
    document,
    Date: { now: () => now },
    setTimeout: (fn, ms) => { timers.push({ fn, at: now + ms }); return timers.length; },
    clearTimeout: () => {},
    getComputedStyle: el => ({ display: el.__display || "block" }),
  };
  const seg = app.slice(app.indexOf("function armTop("), app.indexOf("function showAlert("));
  const api = vm.runInNewContext(seg + "\n({ armTop, topTap });", sandbox);
  const advance = ms => {
    const end = now + ms;
    for (;;) {
      timers.sort((a, b) => a.at - b.at);
      const t = timers[0];
      if (!t || t.at > end) break;
      timers.shift(); now = t.at; t.fn();
    }
    now = end;
  };
  const mkEl = (action = false) => {
    const el = { hidden: false, isConnected: true, __display: "block", handlers: {},
      addEventListener(ev, fn) { (el.handlers[ev] ??= []).push(fn); },
      dispatch(ev, e = {}) { for (const fn of el.handlers[ev] || []) fn({ pointerType: "touch", clientX: 0, clientY: 0, ...e }); },
      querySelector: () => action ? {} : null,
      contains: x => x === el.__kid };
    return el;
  };
  return { ...api, advance, mkEl, document, now: () => now };
}

test("banner closes after 15s, note after its 5s base; click paths wired", () => {
  assert.match(app, /armTop\(b, 15000, 60000, \(\) => dismissAlert\(b\)\)/);
  assert.match(app, /const ms=Math\.min\(15000,Math\.max\(5000,text\.length\*70\)\);\s*clearTimeout\(noteTimer\);noteTimer=armTop\(\$\("note"\),ms,45000,\(\)=>hideNote\(\)\)/);
  assert.match(css, /\.alert\{[^}]*touch-action:pan-y/);
  assert.match(css, /\.note\{[^}]*touch-action:pan-y/);
  const { armTop, advance, mkEl } = topSandbox();
  let closed = 0;
  armTop(mkEl(), 15000, 60000, () => closed++);
  advance(14750); assert.equal(closed, 0, "banner still up before 15s");
  advance(500); assert.equal(closed, 1, "banner closes at 15s");
  armTop(mkEl(), 5000, 45000, () => closed++);
  advance(4750); assert.equal(closed, 1, "note still up before 5s");
  advance(500); assert.equal(closed, 2, "note closes at 5s");
});

test("pause on touch/focus/hover/open screen/background; resume keeps reading time", () => {
  const { armTop, advance, mkEl, document } = topSandbox();
  // מגע לקריאה: מחזיקים 20ש', משחררים — נשאר זמן קריאה, לא נסגר מיד
  let closed = 0; const el = mkEl();
  armTop(el, 5000, 45000, () => closed++);
  advance(4000);
  el.dispatch("pointerdown"); advance(20000);
  assert.equal(closed, 0, "held to read: paused");
  el.dispatch("pointerup"); advance(2750);
  assert.equal(closed, 0, "after release at least ~3s reading grace");
  advance(500); assert.equal(closed, 1);
  // פוקוס מקלדת על X
  closed = 0; const el2 = mkEl();
  armTop(el2, 5000, 45000, () => closed++);
  el2.dispatch("focusin"); advance(20000); assert.equal(closed, 0, "focus pauses");
  el2.dispatch("focusout", { relatedTarget: null }); advance(5500);
  assert.equal(closed, 1, "closes after focus leaves + reading time");
  // מסך פתוח מסתיר באנר (display:none) / מודאל / רקע: לא נסגר בלי שנראה
  for (const hide of [
    el => { el.__display = "none"; },
    () => { document.modal = true; },
    () => { document.hidden = true; },
  ]) {
    closed = 0; const el3 = mkEl();
    armTop(el3, 15000, 60000, () => closed++);
    advance(10000); hide(el3); advance(30000);
    assert.equal(closed, 0, "hidden behind screen/background: paused, not expired unseen");
    el3.__display = "block"; document.modal = false; document.hidden = false;
    advance(5250); assert.equal(closed, 1, "closes after return + remaining reading time");
  }
});

test("never forever: hard cap closes even if held/hidden; action note gets time, capped", () => {
  const { armTop, advance, mkEl, document } = topSandbox();
  let closed = 0; const el = mkEl();
  armTop(el, 15000, 60000, () => closed++);
  el.dispatch("pointerdown"); advance(59750);
  assert.equal(closed, 0); advance(500);
  assert.equal(closed, 1, "60s cap even while held");
  // note עם כפתור פעולה (מיקום/נסה שוב): לפחות 10ש' להחלטה, אבל נסגר
  closed = 0;
  armTop(mkEl(true), 5000, 45000, () => closed++);
  advance(9750); assert.equal(closed, 0, "action note not closed at 5s");
  advance(1000); assert.equal(closed, 1, "action note closes ~10s, not forever");
  // הסבר מיקום ארוך: זמן לפי אורך, תקרה 45ש' גם ברקע
  closed = 0; document.hidden = true;
  armTop(mkEl(true), 13300, 45000, () => closed++);
  advance(44750); assert.equal(closed, 0); advance(500);
  assert.equal(closed, 1, "45s cap in background");
  document.hidden = false;
  // סגירה ידנית/הסרה עוצרת את הטיימר
  closed = 0; const el4 = mkEl();
  armTop(el4, 5000, 45000, () => closed++);
  el4.hidden = true; advance(60000); assert.equal(closed, 0, "manual close: timer stops");
});

test("accidental click does not close: grace, pre-existing press, scroll, hold-release", () => {
  const sb = topSandbox();
  const el = sb.mkEl(); sb.armTop(el, 15000, 60000, () => {});
  const click = (closest = () => null) => ({ detail: 1, target: { closest } });
  assert.equal(sb.topTap(el, click()), false);
  el.dispatch("pointerdown", { clientX: 1, clientY: 1 });
  assert.equal(sb.topTap(el, click()), false, "grace");
  sb.advance(600);
  assert.equal(sb.topTap(el, click()), true, "tap closes");
  const el2 = sb.mkEl(); sb.armTop(el2, 15000, 60000, () => {}); sb.advance(600);
  el2.dispatch("pointerdown", { clientX: 0, clientY: 0 });
  el2.dispatch("pointermove", { clientX: 30, clientY: 0 });
  el2.dispatch("pointercancel");
  assert.equal(sb.topTap(el2, click()), false, "scroll/cancel");
  const el3 = sb.mkEl(); sb.armTop(el3, 15000, 60000, () => {}); sb.advance(600);
  el3.dispatch("pointerdown", { clientX: 2, clientY: 2 }); sb.advance(900);
  el3.dispatch("pointerup", { clientX: 2, clientY: 2 });
  assert.equal(sb.topTap(el3, click()), false, "hold release on body");
  assert.equal(sb.topTap(el3, click(s => s.includes(".alert-x") ? {} : null)), true, "hold release on X");
  assert.equal(sb.topTap(el3, { detail: 0, target: { closest: () => null } }), true, "keyboard");
});

// ---------- קול רק באפליקציה פתוחה ----------
function voiceSandbox() {
  const rec = { osc: [], spoken: [], cancels: 0, handlers: {} };
  const actx = { currentTime: 10, destination: {},
    createOscillator() { const o = { frequency: {}, connect: x => x, start() {}, stop() {} }; rec.osc.push(o); return o; },
    createGain() { return { gain: { value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {},
      linearRampToValueAtTime() {}, cancelScheduledValues() {} }, connect: x => x }; } };
  const speechSynthesis = { speaking: false, pending: false, paused: false, getVoices: () => [],
    speak: u => { rec.spoken.push(u.text); speechSynthesis.speaking = true; u.onstart?.(); },
    cancel: () => { rec.cancels++; speechSynthesis.speaking = false; }, resume: () => {} };
  const document = { hidden: false };
  const sandbox = {
    S: { sound: true, voice: true, lang: "en", voiceStyle: "normal", voiceLang: "auto" }, actx, speechSynthesis,
    window: { speechSynthesis }, document,
    SpeechSynthesisUtterance: class { constructor(text) { this.text = text; } },
    addEventListener: (ev, fn) => { (rec.handlers[ev] ??= []).push(fn); },
    spokenAlert: () => "plane overhead", note: () => {}, t: k => k, mins: s => s + "s", loadJs: () => Promise.resolve(),
    setTimeout: fn => (rec.timers ??= []).push(fn), clearTimeout: () => {},
  };
  const seg = (from, to) => app.slice(app.indexOf(from), app.indexOf(to, app.indexOf(from)));
  const code = seg("const beepNodes", "// הקראה קולית") +
    seg("function sayText(", "// soon") +
    seg("function speak(", "const canNotify") +
    "\n({ beep, speak, sayText, stopAlertSound });";
  return { rec, document, fireTimers: () => { for (const fn of rec.timers?.splice(0) || []) fn(); },
    ...vm.runInNewContext(code, sandbox) };
}

test("voice only while app open: hidden speak/sayText/beep are silent", () => {
  const v = voiceSandbox();
  v.beep(); v.speak({}, "now", false); v.fireTimers();
  assert.equal(v.rec.osc.length, 1, "open app: beep");
  assert.deepEqual(v.rec.spoken, ["plane overhead"], "open app + in-app alert: voice");
  v.document.hidden = true; // ממוזער/סגור: רק push מערכת
  v.beep(); v.speak({}, "now", false); v.sayText("hello", false, false); v.fireTimers();
  assert.equal(v.rec.osc.length, 1, "hidden: no beep");
  assert.equal(v.rec.spoken.length, 1, "hidden: no voice");
});

test("minimize stops voice immediately and queued voice never resumes", () => {
  const v = voiceSandbox();
  v.speak({}, "now", false); v.fireTimers();
  v.speak({}, "now", false); // בתור מאחורי הראשונה
  assert.equal(v.rec.spoken.length, 1);
  v.document.hidden = true;
  for (const fn of v.rec.handlers.visibilitychange || []) fn();
  assert.ok(v.rec.cancels >= 1, "speech cancelled on minimize");
  v.document.hidden = false; v.fireTimers(); // חזרה לא מחדשת הכרזה ישנה
  assert.equal(v.rec.spoken.length, 1, "queued voice dropped, not spoken on return");
  // התראה חדשה באפליקציה פתוחה כן מדברת שוב
  v.speak({}, "now", false); v.fireTimers();
  assert.equal(v.rec.spoken.length, 2);
});

test("every voice start point guards hidden; SW push is system notification only", () => {
  for (const re of [
    /function beep\(k\) \{\n\s+if \(!S\.sound \|\| !actx \|\| document\.hidden \|\| classOn\(\)\) return;/,
    /function launchVoice\(j, retry\) \{[^}]*if \(document\.hidden\) return endVoice\(j, false\);/,
    /if\(document\.hidden\)return endVoice\(j,false\);/, // nextPart: בלי קשש ברקע
    /function pumpVoice\(\) \{\n\s+if \(document\.hidden\) \{ voiceQ = \[\]; return; \}/,
    /const go = \(\) => \{ if \(document\.hidden\) return endVoice\(j, false\);/,
    /function sayText\(text, preview, sos, lang = voiceLangOf\(\), alt = null, hex = null\) \{\n\s+if \(document\.hidden \|\| classOn\(\)\) return;/,
    /function speak\(p, when, soon, g, loc, waited\) \{\n\s+if \(!S\.voice \|\| document\.hidden \|\| classOn\(\)\) return;/,
    /addEventListener\("visibilitychange", \(\) => \{ if \(document\.hidden\) \{ stopAlertSound\(\);/,
    /addEventListener\("pagehide", \(\) => stopAlertSound\(\)\);/,
  ]) assert.match(app, re, String(re));
  // קול שרת (voice.js) והכרזת כיוון (ideas3) גם חסומים ברקע
  assert.match(voiceJs, /window\.__skyTowerSay = j => \{\n  if \(document\.hidden\) return endVoice\(j, false\);/);
  assert.match(voiceJs, /function radioNoise\(hiss\) \{[^\n]*\n  if \(document\.hidden\) return \(\) => \{\};/, "squelch guard in lazy voice lib (D)");
  assert.ok((voiceJs.match(/document\.hidden/g) || []).length >= 3, "tower TTS checks hidden at entry/fetch/play");
  assert.match(ideas3, /if \(document\.hidden \|\| classBox\) return text; \/\/ הכרזת כיוון רק באפליקציה פתוחה, לא ברקע ולא בכיתה/);
  // push בממוזער/סגור: התראת מערכת בלבד, בלי שום מנוע קול ב-SW
  assert.match(sw, /self\.registration\.showNotification\(d\.title/);
  assert.doesNotMatch(sw, /speechSynthesis|AudioContext|SpeechSynthesisUtterance/);
});

test("settings text says it plainly in Hebrew and English", () => {
  assert.match(more, /voiceHint: "רק כשהאפליקציה פתוחה וקופצת התראה בתוכה\. בממוזער או סגור מגיע רק push של המערכת, בלי קול ברקע\./);
  assert.match(more, /voiceHint: "Only while the app is open and an alert pops up in it\. Minimized or closed, only a system push arrives — no voice in the background\./);
  assert.match(ideas3, /voiceDirHint: "[^"]*רק כשהאפליקציה פתוחה, לא ברקע\."/);
  assert.match(ideas3, /voiceDirHint: "[^"]*Only while the app is open, never in the background\."/);
});
