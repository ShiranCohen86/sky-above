// 2.25.0: קול מגדל פיקוח — בחירת קול גברי מהמכשיר (HE/EN), fallback בלי
// גברי חשוף, קליק רדיו לפני/אחרי, עצירה מיידית בטיפול, הגדרה נשמרת.
// הרצה: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const read = f => readFile(new URL("../" + f, import.meta.url), "utf8");
const [app, html, cl, more] = await Promise.all(["app.js", "index.html", "changelog.js", "more.js"].map(read));

function sandbox({ lang = "he", style = "tower", voices = [], sound = true } = {}) {
  const rec = { osc: [], gains: [], spoken: [], dropped: [], cancels: 0, resumes: 0, timers: new Map() };
  let justCancelled = false; // Chrome/Android: speak באותו tick אחרי cancel נבלע בשקט
  let timerId = 0;
  const actx = {
    currentTime: 10, destination: {}, resume() {},
    createOscillator() {
      const o = { frequency: {}, type: "", stops: [], connect: x => x, start() {}, stop(t) { this.stops.push(t); } };
      rec.osc.push(o); return o;
    },
    createGain() {
      const g = { gain: { value: 0, ramps: [], cancels: 0,
        setValueAtTime(v, t) { this.value = v; },
        exponentialRampToValueAtTime(v, t) { this.ramps.push([v, t]); },
        linearRampToValueAtTime(v, t) { this.ramps.push([v, t]); },
        cancelScheduledValues() { this.cancels++; } }, connect: x => x };
      rec.gains.push(g); return g;
    }
  };
  const speechSynthesis = {
    getVoices: () => voices,
    speak: u => (justCancelled ? rec.dropped : rec.spoken).push(u),
    cancel: () => { rec.cancels++; justCancelled = true; },
    resume: () => rec.resumes++
  };
  const sb = {
    S: { sound, voice: true, lang, voiceStyle: style }, actx, speechSynthesis,
    window: { speechSynthesis }, document: { hidden: false },
    SpeechSynthesisUtterance: class { constructor(text) { this.text = text; } },
    addEventListener: () => {},
    setTimeout: (fn, ms) => { const id = ++timerId; rec.timers.set(id, { fn, ms }); return id; },
    clearTimeout: id => rec.timers.delete(id),
    t: (k, v = {}) => `${k}(${Object.values(v).join(",")})`,
    label: () => "ELY517", typeName: () => "Boeing 737-800",
    lookLine: () => "look(northeast)", OVER_KM: 3
  };
  const seg = (from, to) => app.slice(app.indexOf(from), app.indexOf(to, app.indexOf(from)));
  const code = seg("const beepNodes", "// הקראה קולית") +
    seg("function sayText(", "// soon") +
    seg("function spokenAlert(", 'if ("speechSynthesis" in window) try') +
    seg("function speak(", "const canNotify") +
    "\n({ beep, stopAlertSound, speak, sayText, pickVoice, spokenAlert });";
  const api = vm.runInNewContext(code, sb);
  const fireTimers = () => { const fns = [...rec.timers.values()]; rec.timers.clear(); justCancelled = false; for (const t of fns) t.fn(); }; // טיק חדש: cancel כבר לא בולע
  return { rec, fireTimers, S: sb.S, ...api };
}
const V = (name, lang) => ({ name, lang });

test("tower HE: known male voice wins, pitch/rate ATC, click before and after", () => {
  const { rec, fireTimers, sayText } = sandbox({ voices: [
    V("Carmit", "he-IL"), V("Google עברית", "he-IL"), V("Microsoft Asaf - Hebrew (Israel)", "he-IL"), V("Microsoft David", "en-US")] });
  sayText("הכרזת מגדל פיקוח: מטוס מתקרב");
  assert.equal(rec.osc.length, 1, "radio click before speech");
  assert.equal(rec.osc[0].frequency.value, 1900);
  assert.equal(rec.spoken.length, 0, "speech waits for the click");
  assert.equal([...rec.timers.values()][0].ms, 180);
  fireTimers();
  assert.equal(rec.spoken.length, 1);
  const u = rec.spoken[0];
  assert.equal(u.voice.name, "Microsoft Asaf - Hebrew (Israel)");
  assert.equal(u.lang, "he-IL"); assert.equal(u.pitch, .6); assert.equal(u.rate, 1.12);
  u.onend();
  assert.equal(rec.osc.length, 2, "radio click after speech");
  u.onerror(); // לא קליק כפול
  assert.equal(rec.osc.length, 2);
});

test("tower EN: male by name and by Android #male tag; female never wins over male", () => {
  let s = sandbox({ lang: "en", voices: [V("Samantha", "en-US"), V("Google US English", "en-US"), V("Microsoft David - English (United States)", "en-US")] });
  s.sayText("Tower announcement"); s.fireTimers();
  assert.equal(s.rec.spoken[0].voice.name, "Microsoft David - English (United States)");
  assert.equal(s.rec.spoken[0].lang, "en-US");
  s = sandbox({ lang: "en", voices: [V("en-us-x-tpf#female_1-local", "en-US"), V("en-us-x-sfg#male_1-local", "en-US")] });
  s.sayText("Tower announcement"); s.fireTimers();
  assert.equal(s.rec.spoken[0].voice.name, "en-us-x-sfg#male_1-local", "#male beats #female (female contains 'male')");
});

test("tower fallback: unknown-gender before known-female; only-female and no-voice still speak low", () => {
  let s = sandbox({ voices: [V("Carmit", "he-IL"), V("Google עברית", "he-IL")] });
  s.sayText("x"); s.fireTimers();
  assert.equal(s.rec.spoken[0].voice.name, "Google עברית", "no gender exposed: unknown preferred over known female");
  s = sandbox({ voices: [V("Carmit", "he-IL")] });
  s.sayText("x"); s.fireTimers();
  assert.equal(s.rec.spoken[0].voice.name, "Carmit");
  assert.equal(s.rec.spoken[0].pitch, .6, "low pitch is the fallback when no male voice is exposed");
  s = sandbox({ voices: [V("Microsoft David", "en-US")] }); // אין קול עברי בכלל
  s.sayText("x"); s.fireTimers();
  assert.equal(s.rec.spoken[0].voice, undefined, "device default voice, never a wrong-language voice");
  assert.equal(s.rec.spoken[0].pitch, .6);
});

test("normal style: first voice in language, pitch/rate 1, no clicks, speak deferred past cancel", () => {
  const { rec, fireTimers, sayText } = sandbox({ style: "normal", voices: [V("Carmit", "he-IL"), V("Microsoft Asaf", "he-IL")] });
  sayText("ככה תישמע ההכרזה");
  assert.equal(rec.osc.length, 0); assert.equal(rec.spoken.length, 0, "not same-tick: cancel would swallow it");
  assert.equal([...rec.timers.values()][0].ms, 80);
  fireTimers();
  assert.equal(rec.spoken[0].voice.name, "Carmit");
  assert.equal(rec.spoken[0].pitch, 1); assert.equal(rec.spoken[0].rate, 1);
});

test("handling stops click + pending/speaking tower voice at once; next alert still sounds", () => {
  const { rec, fireTimers, sayText, stopAlertSound } = sandbox({ voices: [V("Microsoft Asaf", "he-IL")] });
  sayText("ראשונה"); // קליק יצא, דיבור ממתין
  assert.equal(rec.osc.length, 1);
  stopAlertSound();
  assert.equal(rec.cancels, 1);
  assert.equal(rec.timers.size, 0, "pending utterance cancelled");
  fireTimers();
  assert.equal(rec.spoken.length, 0, "never speaks after handling");
  assert.ok(rec.gains[0].gain.ramps.some(([v, t]) => v === 0 && t <= 10.01), "click ramped to 0 immediately");
  assert.ok(rec.osc[0].stops.some(t => t <= 10.02), "click oscillator stopped immediately");
  // דיבור פעיל: טיפול עוצר, ואין קליק סיום אחריו
  sayText("שנייה"); fireTimers();
  assert.equal(rec.spoken.length, 1); assert.equal(rec.osc.length, 2);
  stopAlertSound();
  rec.spoken[0].onend(); rec.spoken[0].onerror();
  assert.equal(rec.osc.length, 2, "no trailing click after handling");
  // התראה עתידית עדיין נשמעת במלואה
  sayText("שלישית"); fireTimers();
  assert.equal(rec.spoken.length, 2); assert.equal(rec.osc.length, 3);
  rec.spoken[1].onend();
  assert.equal(rec.osc.length, 4);
});

test("sound off, voice+tower on: alert speaks with no radio clicks, preview still clicks", () => {
  const { rec, fireTimers, speak, sayText } = sandbox({ sound: false, voices: [V("Microsoft Asaf", "he-IL")] });
  speak({ cpaKm: 1, km: 20, sos: "" }, "in 2 minutes", true); // התראה אמיתית, בלי דגל preview
  assert.equal(rec.osc.length, 0, "no click oscillator before alert speech when S.sound=false");
  fireTimers();
  assert.equal(rec.spoken.length, 1, "voice itself still speaks");
  rec.spoken[0].onend();
  assert.equal(rec.osc.length, 0, "no trailing click after alert speech either");
  sayText("הכרזת מגדל פיקוח: מטוס מתקרב", true); // דוגמה/שינוי סגנון מההגדרות
  assert.equal(rec.osc.length, 1, "preview click heard even with sound off");
  fireTimers();
  assert.equal(rec.spoken.length, 2);
  rec.spoken[1].onend();
  assert.equal(rec.osc.length, 2, "preview trailing click heard too");
});

test("spoken alert: tower wording keeps flight/time/direction; normal unchanged", () => {
  const p = { cpaKm: 1, km: 20, sos: "" };
  const tower = sandbox({ style: "tower" });
  assert.equal(tower.spokenAlert(p, "in 2 minutes", true),
    "towerHead(): pnOverIn(ELY517,1,in 2 minutes). Boeing 737-800. look(northeast)");
  const normal = sandbox({ style: "normal" });
  assert.equal(normal.spokenAlert(p, "in 2 minutes", true),
    "pnOverIn(ELY517,1,in 2 minutes). Boeing 737-800. look(northeast)");
  assert.match(tower.spokenAlert({ ...p, sos: "general" }, "now", false), /^sosSay\(\)\. pnNearNow/, "SOS first, no tower prefix delaying it");
});

test("setting: default tower, saved choice survives cleanSettings, UI + sample in alerts settings", async () => {
  const src = app.slice(app.indexOf("const HAD_SETTINGS_EARLY = "), app.indexOf("const HAD_SETTINGS = "));
  const { DEF, cleanSettings } = vm.runInNewContext(`${src}\n({ DEF, cleanSettings });`, {
    CATS: [], flightNorm: x => x, FLIGHTS_MAX: 10, navigator: { language: "he" }, localStorage: { getItem: () => null }
  });
  assert.equal(DEF.voiceStyle, "tower");
  assert.equal(cleanSettings({ voiceStyle: "normal" }).voiceStyle, "normal");
  assert.equal(cleanSettings({ voiceStyle: "tower" }).voiceStyle, "tower");
  assert.equal(cleanSettings({ voiceStyle: "loud" }).voiceStyle, "tower", "corrupt value falls back");
  assert.equal(cleanSettings({}).voiceStyle, "tower", "existing users get tower");
  const set = html.slice(html.indexOf('id="settings"'), html.indexOf('id="feedback-modal"'));
  assert.ok(set.indexOf('id="voice"') < set.indexOf('id="voice-style"'), "style picker under the voice toggle");
  assert.ok(set.indexOf('id="voice-style"') < set.indexOf('id="voice-sample"'), "sample button under the picker");
  assert.ok(set.indexOf('id="voice-sample"') < set.indexOf('id="quiet"'), "still inside alert settings");
  assert.match(app, /\$\("voice-style"\)\.addEventListener\("change", e => \{ S\.voiceStyle = e\.target\.value; save\(\); if \(S\.voice\) \{ stopAlertSound\(\); sayText\(t\(S\.voiceStyle === "tower" \? "voiceSampleTower" : "voiceSample"\), true\); \} \}\);/, "style change stops current speech before preview, like sample button");
  assert.match(app, /\$\("voice-sample"\)\.addEventListener\("click", \(\) => \{ stopAlertSound\(\); sayText\(t\(S\.voiceStyle === "tower" \? "voiceSampleTower" : "voiceSample"\), true\); \}\);/);
  for (const k of ["voiceNormal", "voiceTower", "voiceSampleBtn", "voiceSampleTower", "towerHead"])
    assert.equal((app.match(new RegExp(`\\b${k}:`, "g")) || []).length, 2, `${k} in he and en`);
  assert.equal((app.match(/\bvoiceStyle: "/g) || []).length, 3, "voiceStyle label in he+en, plus DEF default");
  assert.match(app, /לא שידור אמיתי/); assert.match(app, /not a real transmission/);
  assert.match(cl, /APP_VERSION = "2\.28\.0"/);
  assert.match(more, /"version": "2\.26\.1"[^]*רגיל כבר לא שותק[^]*Normal no longer silent/); // תיקון הקול נשמר, רשומתו ב-OLD_NEWS (תקציב shell)
  // רשומת 2.25.0 ב-OLD_NEWS העצל (תקציב shell)
  assert.match(more, /"version": "2\.25\.0"[^]*מגדל פיקוח/);
  assert.match(more, /"version": "2\.25\.0"[^]*Tower/);
  // בלי הקלטות מוגנות: אין קובצי שמע/כתובות חיצוניות בקוד הקול
  assert.doesNotMatch(app, /\.mp3|\.wav|new Audio\(/);
});

test("regression 2.26.1: sample after stopAlertSound speaks in BOTH styles (cancel must not swallow it)", () => {
  for (const style of ["normal", "tower"]) {
    const { rec, fireTimers, sayText, stopAlertSound } = sandbox({ style, voices: [V("Google עברית", "he-IL")] });
    stopAlertSound(); // כמו כפתור דוגמה / שינוי סגנון: cancel ואז מיד sayText
    sayText("דוגמה", true);
    fireTimers();
    assert.equal(rec.dropped.length, 0, `${style}: utterance swallowed by same-tick cancel`);
    assert.equal(rec.spoken.length, 1, `${style}: sample actually spoken`);
    assert.ok(rec.resumes >= 1, `${style}: resume() before speak (stuck-paused guard)`);
  }
  // טיפול בזמן ההמתנה הקצרה עדיין עוצר הכול, גם ברגיל
  const s = sandbox({ style: "normal", voices: [V("Google עברית", "he-IL")] });
  s.sayText("דוגמה", true); s.stopAlertSound(); s.fireTimers();
  assert.equal(s.rec.spoken.length, 0, "handling during the short delay still silences normal");
});

test("QA-2: lang/style captured at sayText start, not when the timer fires", () => {
  const s = sandbox({ style: "tower", lang: "he", voices: [V("Microsoft Asaf", "he-IL"), V("Microsoft David", "en-US")] });
  s.sayText("דוגמה", true);
  s.S.lang = "en"; s.S.voiceStyle = "normal"; // שינוי בזמן ההמתנה לא משנה הכרזה שכבר נוסחה
  s.fireTimers();
  assert.equal(s.rec.spoken.length, 1);
  assert.equal(s.rec.spoken[0].voice.name, "Microsoft Asaf", "voice picked by captured he/tower");
  assert.equal(s.rec.spoken[0].lang, "he-IL");
});

test("SOS voice preempts queued speech (not blocked behind a regular alert)", () => {
  const s = sandbox({ voices: [V("Google עברית", "he-IL")] });
  s.speak({ cpaKm: 1, km: 20, sos: "" }, "now", false); s.fireTimers();
  assert.equal(s.rec.spoken.length, 1);
  s.speak({ cpaKm: 1, km: 20, sos: "general" }, "now", false);
  assert.ok(s.rec.cancels >= 1, "SOS cancels the utterance ahead of it in the queue");
  s.fireTimers();
  assert.equal(s.rec.spoken.length, 2, "SOS itself still speaks (deferred past cancel)");
  assert.match(s.rec.spoken[1].text, /^sosSay/);
});
