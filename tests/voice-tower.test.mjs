// 2.25.0: קול מגדל פיקוח — בחירת קול גברי מהמכשיר (HE/EN), fallback בלי
// גברי חשוף, קליק רדיו לפני/אחרי, עצירה מיידית בטיפול, הגדרה נשמרת.
// הרצה: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const read = f => readFile(new URL("../" + f, import.meta.url), "utf8");
const [app, html, cl, more, voiceJs] = await Promise.all(["app.js", "index.html", "changelog.js", "more.js", "voice.js"].map(read));

function sandbox({ lang = "he", style = "tower", voices = [], sound = true, buffer = false, extra = new Map(), actxFail = false, voiceLang = "auto", loadVoice = true, loadJsImpl = null } = {}) {
  const rec = { osc: [], gains: [], spoken: [], dropped: [], cancels: 0, resumes: 0, notes: [], timers: new Map(), now: 1000000, voices, hint: { hidden: true, textContent: "" }, vcHandler: null, lazy: [] };
  let justCancelled = false; // Chrome/Android: speak באותו tick אחרי cancel נבלע בשקט
  let timerId = 0;
  const actx = {
    currentTime: 10, destination: {}, resume() {},
    createOscillator() {
      const o = { frequency: {}, type: "", stops: [], connect: x => x, start() {}, stop(t) { this.stops.push(t); } };
      rec.osc.push(o); return o;
    },
    createGain() { if (actxFail) throw new Error("AudioContext blocked");
      const g = { gain: { value: 0, ramps: [], cancels: 0,
        setValueAtTime(v, t) { this.value = v; },
        exponentialRampToValueAtTime(v, t) { this.ramps.push([v, t]); },
        linearRampToValueAtTime(v, t) { this.ramps.push([v, t]); },
        cancelScheduledValues() { this.cancels++; } }, connect: x => x };
      rec.gains.push(g); return g;
    }
  };
  if (buffer) Object.assign(actx, { sampleRate: 8000,
    createBuffer: (ch, len) => ({ getChannelData: () => new Float32Array(len) }),
    createBufferSource() { const o = { connect: x => x, start() {}, stops: [], stop(t) { this.stops.push(t); } }; rec.osc.push(o); return o; },
    createBiquadFilter: () => ({ frequency: {}, Q: {}, connect: x => x }) });
  const speechSynthesis = {
    speaking: false, pending: false, paused: false,
    getVoices: () => rec.voices,
    addEventListener: (ev, fn) => { if (ev === "voiceschanged") rec.vcHandler = fn; },
    speak: u => { if (justCancelled) { rec.dropped.push(u); return; } rec.spoken.push(u); speechSynthesis.speaking = true; u.onstart && u.onstart(); },
    cancel: () => { rec.cancels++; justCancelled = true; speechSynthesis.speaking = false; },
    resume: () => { rec.resumes++; speechSynthesis.paused = false; }
  };
  const sb = {
    S: { sound, voice: true, lang, voiceStyle: style, voiceLang }, actx, speechSynthesis,
    window: { speechSynthesis }, document: { hidden: false, getElementById: id => id === "voice-nolang" ? rec.hint : null },
    SpeechSynthesisUtterance: class { constructor(text) { this.text = text; } },
    addEventListener: () => {}, note: (text, retry, kind) => rec.notes.push({ text, kind }),
    setTimeout: (fn, ms) => { const id = ++timerId; rec.timers.set(id, { fn, ms }); return id; },
    clearTimeout: id => rec.timers.delete(id),
    Date: { now: () => rec.now },
    t: (k, v = {}) => (({ he: { sayFlight: "טיסה {f}", sayRoute: "מ-{a} ל-{b}", from: "יוצא מ", to: "נוחת ב", towerHead: "הכרזת מגדל פיקוח",
        sosSay: "שימו לב, מטוס במצוקה", aircraft: "מטוס", in: "בעוד {t}", voiceNoLang: "לא נמצא קול בעברית במכשיר",
        pnOverIn: "{call} יעבור מעליך {when}", pnNearIn: "{call} יעבור כ-{d} ק\"מ ממך {when}", pnOverNow: "{call} מעליך ממש עכשיו", pnNearNow: "{call} עובר עכשיו כ-{d} ק\"מ ממך" },
      en: { sayFlight: "flight {f}", sayRoute: "From {a} to {b}", from: "From", to: "To", towerHead: "Tower announcement",
        sosSay: "Heads up, a plane in an emergency", aircraft: "Aircraft", in: "in {t}", voiceNoLang: "No English voice on this device",
        pnOverIn: "{call} passes over you {when}", pnNearIn: "{call} passes about {d} km from you {when}", pnOverNow: "{call} is right above you now", pnNearNow: "{call} is passing about {d} km from you now" } }
      [lang][k] || `${k}(${Object.values(v).join(",")})`).replace(/\{(\w+)\}/g, (_, x) => v[x] ?? "")),
    airline: p => ({ ELY: "El Al", WMT: "Wizz Air" })[p.pre] || "",
    typeName: p => p.info?.en || (lang === "he" ? "מטוס" : "Aircraft"),
    lookLine: () => lang === "he" ? "הסתכל לכיוון צפון-מזרח" : "look northeast", OVER_KM: 3,
    EXTRA: extra, mins: () => lang === "he" ? "2 דקות" : "2 minutes",
    loadJs: f => { rec.lazy.push(f); return loadJsImpl ? loadJsImpl(f) : Promise.resolve(); }
  };
  const seg = (from, to) => app.slice(app.indexOf(from), app.indexOf(to, app.indexOf(from)));
  const code = seg("var VOICE_LANG_NAMES", "function applyLang") + seg("const beepNodes", "// הקראה קולית") +
    seg("function sayText(", "// soon") +
    seg("function spokenAlert(", 'if ("speechSynthesis" in window) try') +
    seg('if ("speechSynthesis" in window) try', "function speak(") +
    seg("function speak(", "const canNotify") +
    "\n({ beep, stopAlertSound, speak, sayText, pickVoice, voiceMissing, drawVoiceHint, spokenAlert, sampleSay, towerSample });";
  const ctx = vm.createContext(sb);
  const api = vm.runInContext(code, ctx);
  if (loadVoice) vm.runInContext(voiceJs, ctx); // ספריית קול עצלה (pickVoice/radioNoise/תבניות) כמו loadJs
  const fireTimers = () => { const fns = [...rec.timers.values()].sort((a, b) => a.ms - b.ms); rec.timers.clear(); justCancelled = false; for (const t of fns) t.fn(); }; // לפי זמן, כמו דפדפן
  return { rec: Object.assign(rec, { window: sb.window }), fireTimers, S: sb.S, speechSynthesis, doc: sb.document, ...api };
}
const V = (name, lang, extra = {}) => ({ name, lang, ...extra });

test("tower HE: known male voice wins, pitch/rate ATC, click before and after", () => {
  const { rec, fireTimers, sayText } = sandbox({ voices: [
    V("Carmit", "he-IL"), V("Google עברית", "he-IL"), V("Microsoft Asaf - Hebrew (Israel)", "he-IL"), V("Microsoft David", "en-US")] });
  sayText("הכרזת מגדל פיקוח: מטוס מתקרב");
  assert.equal(rec.osc.length, 1, "radio click before speech");
  assert.equal(rec.osc[0].frequency.value, 1250); assert.equal(rec.osc[0].type, "sine", "soft click fallback, not square metallic");
  assert.equal(rec.spoken.length, 0, "speech waits for the click");
  assert.equal([...rec.timers.values()][0].ms, 140);
  fireTimers();
  assert.equal(rec.spoken.length, 1);
  const u = rec.spoken[0];
  assert.equal(u.voice.name, "Microsoft Asaf - Hebrew (Israel)");
  assert.equal(u.lang, "he-IL"); assert.equal(u.pitch, .85); assert.equal(u.rate, 1.02); assert.equal(u.volume, 1);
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

test("tower fallback: unknown-gender before known-female; only-female and no-voice still speak slightly low", () => {
  let s = sandbox({ voices: [V("Carmit", "he-IL"), V("Google עברית", "he-IL")] });
  s.sayText("x"); s.fireTimers();
  assert.equal(s.rec.spoken[0].voice.name, "Google עברית", "no gender exposed: unknown preferred over known female");
  s = sandbox({ voices: [V("Carmit", "he-IL")] });
  s.sayText("x"); s.fireTimers();
  assert.equal(s.rec.spoken[0].voice.name, "Carmit");
  assert.equal(s.rec.spoken[0].pitch, .85, "slightly low pitch, not metallic .6");
  s = sandbox({ voices: [V("Microsoft David", "en-US")] }); // אין קול עברי בכלל
  s.sayText("x"); s.fireTimers();
  assert.equal(s.rec.spoken[0].voice, undefined, "device default voice, never a wrong-language voice");
  assert.equal(s.rec.spoken[0].pitch, .85);
});

test("normal style: speaks synchronously in the gesture, pitch/rate/volume 1, no clicks", () => {
  const { rec, sayText } = sandbox({ style: "normal", voices: [V("Carmit", "he-IL"), V("Microsoft Asaf", "he-IL")] });
  sayText("ככה תישמע ההכרזה", true);
  assert.equal(rec.osc.length, 0, "no radio click in normal");
  assert.equal(rec.spoken.length, 1, "speak inside the tap gesture, not deferred 80ms");
  assert.equal(rec.spoken[0].voice.name, "Carmit");
  assert.equal(rec.spoken[0].pitch, 1); assert.equal(rec.spoken[0].rate, 1); assert.equal(rec.spoken[0].volume, 1);
  assert.equal(typeof rec.spoken[0].onerror, "function", "normal has an error handler now");
  const s2 = sandbox({ style: "normal", voices: [V("Google עברית", "he-IL"), V("Samsung עברית", "he-IL", { localService: true })] });
  s2.sayText("x", true);
  assert.equal(s2.rec.spoken[0].voice.name, "Samsung עברית", "local voice beats network voice");
});

test("handling stops click + pending/speaking tower voice at once; next alert still sounds", () => {
  const { rec, fireTimers, sayText, stopAlertSound } = sandbox({ voices: [V("Microsoft Asaf", "he-IL")] });
  sayText("ראשונה"); // קליק יצא, דיבור ממתין
  assert.equal(rec.osc.length, 1);
  stopAlertSound();
  assert.equal(rec.cancels, 0, "2.30.4: pending (not yet sent) dropped without cancel, nothing swallowed");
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

test("sound off, voice+tower on: squelch is part of the voice, heard in alert and preview", () => {
  const { rec, fireTimers, speak, sayText } = sandbox({ sound: false, voices: [V("Microsoft Asaf", "he-IL")] });
  speak({ cpaKm: 1, km: 20, sos: "" }, "in 2 minutes", true); // התראה אמיתית, בלי דגל preview
  assert.equal(rec.osc.length, 1, "squelch before alert speech even when S.sound=false: it is part of the voice");
  fireTimers();
  assert.equal(rec.spoken.length, 1, "voice itself still speaks");
  for (let i = 0; i < 6; i++) { rec.spoken.at(-1).onend(); fireTimers(); } // כל משפטי ההתראה
  assert.ok(rec.spoken.length > 1, "alert split into sentences");
  assert.ok(rec.osc.length >= rec.spoken.length + 1, "squelch before/between/after alert sentences, sound off");
  const before = rec.spoken.length, oscBefore = rec.osc.length;
  sayText("הכרזת מגדל פיקוח: מטוס מתקרב", true); // דוגמה/שינוי סגנון מההגדרות
  assert.equal(rec.osc.length, oscBefore + 1, "preview click heard even with sound off");
  fireTimers();
  assert.equal(rec.spoken.length, before + 1);
  rec.spoken.at(-1).onend();
  assert.equal(rec.osc.length, oscBefore + 2, "preview trailing click heard too");
});

test("2.30.4 spoken text HE/EN full: airline + spaced flight digits, type, route, when, direction", () => {
  const p = { hex: "abc123", pre: "ELY", call: "ELY517", sos: "", km: 12, cpaKm: 1, info: { en: "Boeing 787 Dreamliner" },
    route: { from: { city: "Tel Aviv" }, to: { city: "London" } } };
  assert.equal(sandbox({ style: "tower" }).spokenAlert(p, "בעוד 2 דקות", true),
    "הכרזת מגדל פיקוח. El Al, טיסה 5 1 7. Boeing 787 Dreamliner. מ-Tel Aviv ל-London. יעבור מעליך בעוד 2 דקות. הסתכל לכיוון צפון-מזרח");
  assert.equal(sandbox({ lang: "en", style: "normal" }).spokenAlert(p, "in 2 minutes", true),
    "El Al, flight 5 1 7. Boeing 787 Dreamliner. From Tel Aviv to London. passes over you in 2 minutes. look northeast");
  // route from EXTRA (real alert path), airline from route when prefix unknown
  const extra = new Map([["abc123", { route: { airline: "Wizz Air", from: { city: "Budapest" }, to: { iata: "TLV" } } }]]);
  assert.match(sandbox({ lang: "en", style: "normal", extra }).spokenAlert({ ...p, pre: "", call: "WMT621", route: null }, "in 2 minutes", true),
    /^Wizz Air, flight 6 2 1\. Boeing 787 Dreamliner\. From Budapest to TLV\./);
});

test("2.30.4 spoken text missing data is skipped honestly, never invented", () => {
  const he = sandbox({ style: "normal" });
  assert.equal(he.spokenAlert({ hex: "x1", pre: "", call: "", reg: "4X-EDA", sos: "", km: 8, cpaKm: 5, info: {} }, "עכשיו", false),
    "טיסה 4X EDA. עובר עכשיו כ-8 ק\"מ ממך. הסתכל לכיוון צפון-מזרח", "no airline/type/route: reg only, generic type skipped");
  assert.match(he.spokenAlert({ hex: "x2", pre: "XYZ", call: "XYZ123", sos: "", km: 12, cpaKm: 1, info: { en: "Airbus A320" },
    route: { from: { city: "Athens" }, to: null } }, "בעוד 2 דקות", true),
    /^טיסה XYZ 1 2 3\. Airbus A320\. יוצא מ Athens\./, "unknown airline: callsign letters kept, partial route honest");
  assert.equal(he.spokenAlert({ hex: "x3", pre: "", call: "", reg: "", sos: "", km: 1, cpaKm: 1, info: {} }, "עכשיו", false),
    "מעליך ממש עכשיו. הסתכל לכיוון צפון-מזרח", "nothing known: only when + direction");
});

test("2.30.4 SOS text first, clean: no tower head even in tower style", () => {
  const p = { hex: "abc123", pre: "ELY", call: "ELY517", sos: "general", km: 1, cpaKm: 1, info: { en: "Boeing 787 Dreamliner" },
    route: { from: { city: "Tel Aviv" }, to: { city: "London" } } };
  assert.equal(sandbox({ style: "tower" }).spokenAlert(p, "עכשיו", false),
    "שימו לב, מטוס במצוקה. El Al, טיסה 5 1 7. Boeing 787 Dreamliner. מ-Tel Aviv ל-London. מעליך ממש עכשיו. הסתכל לכיוון צפון-מזרח");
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
  assert.match(app, /\$\("voice-style"\)\.addEventListener\("change", e => \{ S\.voiceStyle = e\.target\.value; save\(\); towerSample\(\); \}\);/, "style change previews full sample, preloading server voice first");
  assert.match(app, /\$\("voice-sample"\)\.addEventListener\("click", \(\) => towerSample\(\)\);/);
  assert.match(app, /if \(id === "voice" && S\.voice\) towerSample\(\);/, "voice on also preloads before first sample");
  for (const k of ["voiceNormal", "voiceTower", "voiceSampleBtn", "sayFlight", "sayRoute", "towerHead", "voiceFail", "voiceNoLang"])
    assert.equal((app.match(new RegExp(`\\b${k}:`, "g")) || []).length, 2, `${k} in he and en (fr/ru/ar templates lazy in voice.js)`);
  assert.equal((app.match(/\bvoiceStyle: "/g) || []).length, 3, "voiceStyle label in he+en, plus DEF default");
  assert.match(more, /לא שידור אמיתי/); assert.match(more, /not a real transmission/);
  assert.match(more, /קשש לפני, בין כל משפט ובסיום/); assert.match(more, /squelch before, between every sentence and at the end/); assert.match(more, /הכרזה מלאה לדוגמה/); assert.match(more, /full example announcement/); // voiceHint עצל ב-more.js
  assert.match(cl, /APP_VERSION = "\d+\.\d+\.\d+"/);
  assert.match(more, /OLD_NEWS = \[(?:\{[^}]*\},)*?\{"version": "2\.41\.0"[^}]*\},\{"version": "2\.40\.0"[^}]*\},\{"version": "2\.39\.7"[^}]*\},(?:\{"version": "2\.39\.[456]"[^}]*\},)*\{"version": "2\.39\.3"[^}]*\},\{"version": "2\.39\.2"[^}]*קול עברית[^}]*Hebrew\/Arabic[^}]*\},\{"version": "2\.39\.1"[^}]*קול עברי[^}]*Hebrew voice[^}]*\},\{"version": "2\.39\.0"[^}]*כיול מצפן[^}]*Compass calibration[^}]*\},\{"version": "2\.38\.0"[^}]*לוח שמיים[^}]*Sky board[^}]*\},\{"version": "2\.37\.1"[^}]*עברית[^}]*Hebrew[^}]*\},\{"version": "2\.37\.0"[^}]*חלון[^}]*Window[^}]*\},\{"version": "2\.36\.0"[^}]*צרפתית[^}]*French[^}]*\},\{"version": "2\.35\.0"[^}]*מעליי[^}]*Overhead[^}]*\},\{"version": "2\.34\.1"[^}]*קול מגדל[^}]*tower radio[^}]*\},\{"version": "2\.34\.0"[^}]*שעות שקט[^}]*quiet hours[^}]*\},\{"version": "2\.33\.0"[^}]*\},\{"version": "2\.32\.0"[^}]*\},\{"version": "2\.31\.3"/, "2.31.3 moved to head of OLD_NEWS");
  assert.match(more, /"version": "2\.26\.1"[^]*רגיל כבר לא שותק[^]*Normal no longer silent/); // תיקון הקול נשמר, רשומתו ב-OLD_NEWS (תקציב shell)
  // רשומת 2.25.0 ב-OLD_NEWS העצל (תקציב shell)
  assert.match(more, /"version": "2\.25\.0"[^]*מגדל פיקוח/);
  assert.match(more, /"version": "2\.25\.0"[^]*Tower/);
  // בלי הקלטות מוגנות: אין קובצי שמע/כתובות חיצוניות בקוד הקול
  assert.doesNotMatch(app, /\.mp3|\.wav|new Audio\(/);
});

test("regression 2.30.2: idle sample never cancels, speaks in BOTH styles (2.30.0 normal was silent)", () => {
  for (const style of ["normal", "tower"]) {
    const { rec, fireTimers, sayText, stopAlertSound } = sandbox({ style, voices: [V("Google עברית", "he-IL")] });
    stopAlertSound(); // כמו כפתור דוגמה כשהמנוע פנוי: אסור cancel, הוא בולע את ה-speak הבא באנדרואיד
    assert.equal(rec.cancels, 0, `${style}: no cancel on an idle engine`);
    sayText("דוגמה", true);
    if (style === "normal") assert.equal(rec.spoken.length, 1, "normal speaks synchronously in the gesture");
    fireTimers();
    assert.equal(rec.dropped.length, 0, `${style}: utterance not swallowed`);
    assert.equal(rec.spoken.length, 1, `${style}: sample actually spoken`);
    assert.equal(rec.notes.length, 0, `${style}: no failure diagnostic on success`);
  }
  const s = sandbox({ style: "tower", voices: [V("Google עברית", "he-IL")] });
  s.sayText("דוגמה", true); s.stopAlertSound(); s.fireTimers();
  assert.equal(s.rec.spoken.length, 0, "handling during the click delay still silences tower");
  const s2 = sandbox({ style: "normal", voices: [V("Google עברית", "he-IL")] });
  s2.speechSynthesis.paused = true; s2.sayText("דוגמה", true);
  assert.equal(s2.rec.resumes, 1, "resume only when paused");
});

test("2.30.2: chosen voice fails -> retry with lang only; second failure shows a diagnostic", () => {
  const s = sandbox({ style: "normal", voices: [V("Google עברית", "he-IL")] });
  s.speechSynthesis.speak = u => { s.rec.spoken.push(u); };
  s.sayText("דוגמה", true);
  assert.equal(s.rec.spoken[0].voice.name, "Google עברית");
  s.rec.spoken[0].onerror({ error: "language-unavailable" });
  s.fireTimers();
  assert.equal(s.rec.spoken.length, 2, "retried once");
  assert.equal(s.rec.spoken[1].voice.name, "Google עברית", "2.39.3: sole Hebrew voice reused, not English default");
  assert.equal(s.rec.spoken[1].lang, "he-IL");
  s.rec.spoken[1].onerror({ error: "synthesis-failed" });
  assert.equal(s.rec.notes.length, 1, "visible diagnostic, not silent");
  assert.match(s.rec.notes[0].text, /voiceFail/); assert.equal(s.rec.notes[0].kind, "explain");
  const s2 = sandbox({ style: "normal", voices: [V("Google עברית", "he-IL")] });
  s2.sayText("דוגמה", true); s2.rec.spoken[0].onerror({ error: "interrupted" });
  assert.equal(s2.rec.notes.length, 0, "user interruption is not a failure");
});

test("2.30.2: silently swallowed preview retries once, then diagnoses (watchdog)", () => {
  const s = sandbox({ style: "normal", voices: [V("Google עברית", "he-IL")] });
  s.speechSynthesis.speak = u => { s.rec.spoken.push(u); }; // נבלע: בלי onstart/onerror
  s.sayText("דוגמה", true);
  s.fireTimers(); // watchdog
  assert.equal(s.rec.spoken.length, 2, "watchdog retry reuses sole Hebrew voice");
  assert.equal(s.rec.spoken[1].voice.name, "Google עברית");
  s.fireTimers();
  assert.equal(s.rec.notes.length, 1, "diagnostic after retry also silent");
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
  assert.match(s.rec.spoken[1].text, /^שימו לב, מטוס במצוקה/);
});

test("2.30.2: tower click+hiss are filtered noise, hiss very quiet and stops at end", () => {
  const s = sandbox({ buffer: true, voices: [V("Microsoft Asaf", "he-IL")] });
  s.sayText("מגדל פיקוח, מטוס מתקרב", true);
  assert.equal(s.rec.osc.length, 1, "noise click before speech");
  assert.ok(s.rec.gains[0].gain.ramps.some(([v, t]) => v === .16 && Math.abs(t - 10.008) < 1e-9), "squelch burst peak .16, fast attack");
  assert.ok(s.rec.gains[0].gain.ramps.some(([v, t]) => v === .0001 && Math.abs(t - 10.11) < 1e-9), "burst decays by 110ms");
  assert.ok(s.rec.osc[0].stops.some(t => Math.abs(t - 10.12) < 1e-9), "burst source stops at 120ms, before the 140ms speech wait");
  s.fireTimers();
  assert.equal(s.rec.spoken.length, 1);
  assert.equal(s.rec.osc.length, 2, "background hiss starts with speech");
  assert.ok(s.rec.gains[1].gain.ramps.some(([v]) => v === .006), "hiss gain .006, does not distort speech");
  s.rec.spoken[0].onend();
  assert.ok(s.rec.osc[1].stops.length >= 1, "hiss stopped at end of speech");
  assert.equal(s.rec.osc.length, 3, "trailing click");
});

test("review #138: watchdog final failure stops hiss and clears voiceActive (preview and real alert)", () => {
  for (const preview of [true, false]) { // false = התראה אמיתית, בלי דגל preview
    const s = sandbox({ buffer: true, voices: [V("Microsoft Asaf", "he-IL")] });
    s.speechSynthesis.speak = u => { s.rec.spoken.push(u); }; // נבלע בשקט: בלי onstart/onerror
    s.sayText("מגדל פיקוח, מטוס מתקרב", preview);
    s.fireTimers(); // launch: רחש מתחיל
    assert.equal(s.rec.osc.length, 2, "click + hiss");
    s.fireTimers(); // watchdog: retry בלי קול, רחש חדש
    assert.equal(s.rec.spoken.length, 2, `preview=${preview}: watchdog retries a real alert too`);
    assert.equal(s.rec.osc.length, 3, "retry hiss");
    s.fireTimers(); // watchdog סופי: finish(true) לפני fail
    assert.ok(s.rec.osc[2].stops.length >= 1, `preview=${preview}: hiss stopped on final failure, not left running`);
    assert.equal(s.rec.osc.length, 3, "no trailing click on failure");
    assert.equal(s.rec.notes.length, preview ? 1 : 0, preview ? "preview diagnoses" : "real alert: no diagnostic toast");
    assert.equal(s.rec.timers.size, 0, "no watchdog timer left");
    s.stopAlertSound();
    assert.equal(s.rec.cancels, 0, "voiceActive cleared + no timer: idle engine not cancelled");
  }
});

test("review #138: watchdog does not retry/fail while utterance is pending or speaking", () => {
  for (const state of ["pending", "speaking"]) {
    const s = sandbox({ style: "normal", voices: [V("Google עברית", "he-IL")] });
    s.speechSynthesis.speak = u => { s.rec.spoken.push(u); s.speechSynthesis[state] = true; }; // בתור/מדבר, onstart עוד לא הגיע
    s.sayText("דוגמה", true);
    s.fireTimers(); // watchdog
    assert.equal(s.rec.spoken.length, 1, `${state}: no duplicate retry`);
    assert.equal(s.rec.notes.length, 0, `${state}: no false diagnostic`);
  }
});

test("review #138: finish cleans the watchdog timer (no idle cancel afterwards)", () => {
  const s = sandbox({ buffer: true, voices: [V("Microsoft Asaf", "he-IL")] });
  s.sayText("מגדל פיקוח, מטוס מתקרב", true);
  s.fireTimers(); // launch + watchdog ממתין
  assert.equal(s.rec.timers.size, 1, "watchdog armed");
  s.rec.spoken[0].onend(); // finish
  assert.equal(s.rec.timers.size, 0, "watchdog cleared in finish, not left to fire");
  assert.ok(s.rec.osc[1].stops.length >= 1, "hiss stopped");
  s.speechSynthesis.speaking = false; // מנוע פנוי אחרי סיום
  s.stopAlertSound();
  assert.equal(s.rec.cancels, 0, "no leftover timer -> no cancel on idle engine");
  const s2 = sandbox({ style: "normal", voices: [V("Google עברית", "he-IL")] });
  s2.speechSynthesis.speak = u => { s2.rec.spoken.push(u); u.onstart(); u.onend(); }; // סיום סינכרוני בתוך speak
  s2.sayText("דוגמה", true);
  assert.equal(s2.rec.timers.size, 0, "watchdog armed before speak, cleared by synchronous finish");
});

test("review #138: watchdog final failure is terminal — a retry already scheduled does not resurrect speech", () => {
  const s = sandbox({ style: "normal", voices: [V("Google עברית", "he-IL")] });
  s.speechSynthesis.speak = u => { s.rec.spoken.push(u); };
  s.sayText("דוגמה", true);
  s.rec.spoken[0].onerror({ error: "language-unavailable" }); // retry בעוד 250ms, watchdog עדיין ממתין
  [...s.rec.timers.values()].find(t => t.ms === 1800).fn(); // watchdog קודם: retried כבר true, כשל סופי
  assert.equal(s.rec.notes.length, 1, "diagnostic");
  s.fireTimers(); // retry timer
  assert.equal(s.rec.spoken.length, 1, "no speech after finish(true)");
});

test("2.30.4 rapid style switch: last sample always speaks, never silenced, no stuck voiceActive", () => {
  const s = sandbox({ style: "tower", voices: [V("Google עברית", "he-IL")] });
  s.sayText(s.sampleSay(), true); // מגדל: קליק, דיבור ממתין 140ms
  assert.equal(s.rec.spoken.length, 0);
  s.S.voiceStyle = "normal"; s.sayText(s.sampleSay(), true); // מעבר לפני שהמגדל דיבר
  assert.equal(s.rec.cancels, 0, "pending tower sample dropped without cancel");
  assert.equal(s.rec.spoken.length, 1, "normal sample speaks synchronously");
  assert.equal(s.rec.spoken[0].pitch, 1);
  s.S.voiceStyle = "tower"; s.sayText(s.sampleSay(), true); // מעבר בזמן דיבור רגיל
  assert.equal(s.rec.cancels, 1, "speaking preview preempted once");
  s.fireTimers();
  assert.equal(s.rec.spoken.length, 2, "tower sample speaks after cancel cooldown");
  assert.equal(s.rec.spoken[1].pitch, .85); assert.equal(s.rec.spoken[1].text, "הכרזת מגדל פיקוח.", "first sentence first, squelch between sentences");
  s.S.voiceStyle = "normal"; s.sayText(s.sampleSay(), true); // ועוד מעבר, בזמן דיבור מגדל
  s.fireTimers();
  assert.equal(s.rec.spoken.length, 3, "third switch still speaks");
  assert.equal(s.rec.dropped.length, 0, "nothing swallowed by cancel");
  s.rec.spoken[2].onend(); s.speechSynthesis.speaking = false;
  s.stopAlertSound();
  assert.equal(s.rec.cancels, 2, "voiceActive cleared: idle engine not cancelled");
  assert.equal(s.rec.timers.size, 0);
});

test("2.30.4 one queue: alert queues behind alert, preview preempts alert (2.39.3), alert preempts preview", () => {
  const s = sandbox({ style: "normal", voices: [V("Google עברית", "he-IL")] });
  const plane = call => ({ hex: call, pre: "ELY", call, sos: "", km: 12, cpaKm: 1, info: { en: "Boeing 737-800" } });
  s.speak(plane("ELY517"), "בעוד 2 דקות", true);
  s.speak(plane("ELY315"), "בעוד 2 דקות", true); // התראה שנייה: תור, לא דיבור מקביל
  s.sayText(s.sampleSay(), true); // דוגמה מקדימה התראה מדברת, שינוי הגדרה נשמע מיד
  s.fireTimers();
  assert.equal(s.rec.spoken.length, 2); assert.match(s.rec.spoken[1].text, /טיסה 5 1 7/);
  s.rec.spoken[1].onend(); s.fireTimers();
  assert.equal(s.rec.spoken.length, 3, "preempted alert replays after preview, not deleted"); assert.match(s.rec.spoken[2].text, /טיסה 5 1 7/);
  s.rec.spoken[2].onend(); s.fireTimers();
  assert.equal(s.rec.spoken.length, 4, "queued second alert still speaks after replay"); assert.match(s.rec.spoken[3].text, /טיסה 3 1 5/);
  const s2 = sandbox({ style: "normal", voices: [V("Google עברית", "he-IL")] });
  s2.sayText(s2.sampleSay(), true);
  s2.speak(plane("ELY517"), "בעוד 2 דקות", true); // התראה אמיתית דוחה דוגמה מדברת
  assert.equal(s2.rec.cancels, 1);
  s2.fireTimers();
  assert.equal(s2.rec.spoken.length, 2); assert.match(s2.rec.spoken[1].text, /טיסה 5 1 7/);
});

test("2.30.4 sample and alert share one path and one text builder", () => {
  const s = sandbox({ style: "tower", voices: [V("Microsoft Asaf", "he-IL")] });
  const text = s.sampleSay();
  assert.equal(text, "הכרזת מגדל פיקוח. El Al, טיסה 5 1 7. Boeing 787 Dreamliner. מ-Tel Aviv ל-London. יעבור מעליך בעוד 2 דקות. הסתכל לכיוון צפון-מזרח");
  const drain = () => { const parts = [], off = s.rec.spoken.length; s.fireTimers();
    for (let i = 0; i < 10 && s.rec.spoken.length > off + parts.length; i++) {
      const u = s.rec.spoken[off + parts.length]; parts.push(u.text); u.onend(); s.fireTimers(); }
    return parts; };
  s.sayText(text, true);
  const sampleParts = drain();
  assert.equal(sampleParts.join(" "), text, "sample sentences reassemble to the full announcement");
  assert.equal(s.rec.osc.length, sampleParts.length + 1, "squelch before, between every sentence, and after");
  s.speechSynthesis.speaking = false;
  const spokenBefore = s.rec.spoken.length, oscBefore = s.rec.osc.length;
  s.speak({ hex: "sample", pre: "ELY", call: "ELY517", sos: "", km: 12, cpaKm: 1, info: { en: "Boeing 787 Dreamliner" },
    route: { from: { city: "Tel Aviv" }, to: { city: "London" } } }, "בעוד 2 דקות", true);
  const alertParts = drain();
  assert.deepEqual(alertParts, sampleParts, "real alert with same data sounds exactly like the sample");
  assert.equal(s.rec.osc.length - oscBefore, alertParts.length + 1, "same squelch pattern on a real alert");
  assert.equal(s.rec.spoken.at(-1).pitch, s.rec.spoken[0].pitch);
});

test("2.30.4 SOS speaks clean in tower style: pitch 1, slower, no radio click/hiss", () => {
  const s = sandbox({ style: "tower", buffer: true, voices: [V("Microsoft Asaf", "he-IL")] });
  s.speak({ hex: "x", pre: "ELY", call: "ELY517", sos: "general", km: 1, cpaKm: 1, info: { en: "Boeing 737-800" } }, "עכשיו", false);
  assert.equal(s.rec.osc.length, 0, "no PTT click before SOS");
  assert.equal(s.rec.spoken.length, 1, "SOS speaks immediately, no click delay");
  assert.equal(s.rec.spoken[0].pitch, 1); assert.equal(s.rec.spoken[0].rate, .98);
  s.rec.spoken[0].onend();
  assert.equal(s.rec.osc.length, 0, "no trailing click/hiss for SOS");
});

test("2.30.4 stuck utterance: watchdog kills it, queued alert still speaks, voiceActive not stuck", () => {
  const s = sandbox({ style: "normal", voices: [V("Google עברית", "he-IL")] });
  const plane = call => ({ hex: call, pre: "ELY", call, sos: "", km: 12, cpaKm: 1, info: { en: "Boeing 737-800" } });
  s.speak(plane("ELY517"), "בעוד 2 דקות", true);
  s.speak(plane("ELY315"), "בעוד 2 דקות", true); // בתור
  assert.equal(s.rec.spoken.length, 1);
  s.rec.now += 60000; // הראשונה נתקעה: onend לעולם לא מגיע
  s.fireTimers(); // watchdog: kill + end + pump (המתנת cancel)
  assert.equal(s.rec.cancels, 1, "stuck utterance cancelled by watchdog");
  s.fireTimers();
  assert.equal(s.rec.spoken.length, 2, "queued alert speaks after stuck one is killed");
  assert.match(s.rec.spoken[1].text, /טיסה 3 1 5/);
  s.rec.spoken[1].onend(); s.speechSynthesis.speaking = false;
  s.stopAlertSound();
  assert.equal(s.rec.cancels, 1, "idle after watchdog: no further cancel, voiceActive cleared");
});

test("2.30.6 no Hebrew voice: preview warns once honestly, still speaks lang-only; real alert no toast", () => {
  const s = sandbox({ voices: [V("Microsoft David", "en-US")] }); // רשימה לא ריקה, אין עברית
  s.sayText(s.sampleSay(), true);
  assert.equal(s.rec.notes.length, 1, "one honest note on sample");
  assert.match(s.rec.notes[0].text, /לא נמצא קול בעברית/); assert.equal(s.rec.notes[0].kind, "explain");
  assert.equal(s.rec.hint.hidden, false, "persistent hint shown while voice on and no Hebrew voice");
  s.fireTimers();
  assert.equal(s.rec.spoken.length, 1, "still tries to speak");
  assert.equal(s.rec.spoken[0].voice, undefined, "no wrong-language voice forced");
  assert.equal(s.rec.spoken[0].lang, "he-IL", "lang-only attempt");
  const a = sandbox({ voices: [V("Microsoft David", "en-US")] });
  a.speak({ cpaKm: 1, km: 20, sos: "" }, "בעוד 2 דקות", true); a.fireTimers();
  assert.equal(a.rec.notes.length, 0, "real alert: no repeating toast");
  assert.equal(a.rec.spoken.length, 1); assert.equal(a.rec.spoken[0].lang, "he-IL");
});

test("2.30.6 no English voice: symmetric warning, lang-only en-US attempt", () => {
  const s = sandbox({ lang: "en", voices: [V("Carmit", "he-IL")] });
  s.sayText(s.sampleSay(), true);
  assert.equal(s.rec.notes.length, 1);
  assert.match(s.rec.notes[0].text, /No English voice/);
  assert.equal(s.rec.hint.hidden, false);
  s.fireTimers();
  assert.equal(s.rec.spoken.length, 1);
  assert.equal(s.rec.spoken[0].voice, undefined); assert.equal(s.rec.spoken[0].lang, "en-US");
});

test("2.30.6 empty voice list: no false warning, waits briefly then speaks lang-only (2.39.3)", () => {
  const s = sandbox({ voices: [] }); // עוד לא נטענה
  s.sayText(s.sampleSay(), true);
  assert.equal(s.rec.notes.length, 0, "empty list is not proof of missing voice");
  assert.equal(s.rec.hint.hidden, true);
  s.fireTimers(); s.fireTimers();
  assert.equal(s.rec.spoken.length, 1); assert.equal(s.rec.spoken[0].lang, "he-IL");
  assert.equal(s.voiceMissing("he"), false);
});

test("2.30.6 hint refreshes on voiceschanged and hides when voice off", () => {
  const s = sandbox({ voices: [V("Microsoft David", "en-US")] });
  s.drawVoiceHint();
  assert.equal(s.rec.hint.hidden, false); assert.match(s.rec.hint.textContent, /לא נמצא קול בעברית/);
  s.rec.voices = [V("Microsoft David", "en-US"), V("Google עברית", "he-IL")];
  assert.equal(typeof s.rec.vcHandler, "function", "voiceschanged handler registered");
  s.rec.vcHandler(); // קול עברי נוסף
  assert.equal(s.rec.hint.hidden, true, "hint disappears when a Hebrew voice appears");
  s.rec.voices = [V("Microsoft David", "en-US")]; s.S.voice = false; s.drawVoiceHint();
  assert.equal(s.rec.hint.hidden, true, "voice off: hint hidden even if missing");
});

test("2.30.6 pickVoice locale scoring: exact locale wins, iw is Hebrew", () => {
  const { pickVoice } = sandbox({});
  assert.equal(pickVoice([V("British", "en-GB", { default: true, localService: true }), V("American", "en-US")], "en", "normal").name,
    "American", "en-US beats en-GB even when GB is default+local");
  assert.equal(pickVoice([V("British", "en-GB"), V("American", "en_US")], "en", "normal").name, "American", "en_US underscore counts");
  assert.equal(pickVoice([V("Old", "iw-IL"), V("David", "en-US")], "he", "normal").name, "Old", "iw-IL selected as Hebrew");
  assert.equal(pickVoice([V("Generic", "he"), V("Israeli", "iw-IL")], "he", "normal").name, "Israeli", "iw-IL gets exact-locale bonus");
  assert.equal(pickVoice([V("Generic", "en"), V("Israeli", "he-IL")], "he", "tower").name, "Israeli");
});

test("2.30.6 squelch timing: burst ends before speech, post-burst only after onend, no word overlap", () => {
  const s = sandbox({ buffer: true, voices: [V("Microsoft Asaf", "he-IL")] });
  s.sayText("הכרזת מגדל פיקוח", true);
  assert.equal(s.rec.osc.length, 1, "pre-burst first");
  assert.equal(s.rec.spoken.length, 0, "speech not started during burst");
  const wait = [...s.rec.timers.values()].map(t => t.ms).sort((a, b) => a - b)[0];
  assert.equal(wait, 140, "speech waits past the burst");
  assert.ok(Math.max(...s.rec.osc[0].stops) <= 10 + wait / 1000, "burst fully ends before speak() is called");
  const dur = s.rec.gains[0].gain.ramps.at(-1)[1] - 10;
  assert.ok(dur >= .08 && dur <= .15, `burst duration ${dur}s within 80-150ms`);
  s.fireTimers();
  assert.equal(s.rec.spoken.length, 1, "speech starts after burst");
  assert.equal(s.rec.osc.length, 2, "only quiet hiss during speech, no second burst over words");
  s.rec.spoken[0].onend();
  assert.equal(s.rec.osc.length, 3, "post-burst triggered by actual onend");
  assert.ok(s.rec.gains[2].gain.ramps.some(([v]) => v === .16), "post-burst same clear level");
  assert.ok(s.rec.osc[1].stops.length >= 1, "hiss stopped at end");
});

test("2.30.6 AudioContext blocked: squelch fails silently, speech still goes out", () => {
  const s = sandbox({ actxFail: true, voices: [V("Microsoft Asaf", "he-IL")] });
  s.sayText("הכרזת מגדל פיקוח", true); // לא זורק
  s.fireTimers();
  assert.equal(s.rec.spoken.length, 1, "speech independent of Web Audio");
  s.rec.spoken[0].onend(); // גם קשש סיום נכשל בשקט
  assert.equal(s.rec.notes.length, 0);
});

test("2.30.6 hint UI wiring: hidden warn line under sample, refresh points, exact texts", () => {
  const set = html.slice(html.indexOf('id="settings"'), html.indexOf('id="feedback-modal"'));
  assert.ok(set.indexOf('id="voice-sample"') < set.indexOf('id="voice-nolang"'), "hint under the sample button");
  assert.ok(set.indexOf('id="voice-nolang"') < set.indexOf('id="quiet"'), "inside alert settings, no new warehouse row");
  assert.match(set, /<p class="hint warn" id="voice-nolang" hidden><\/p>/, "hidden by default, existing hint styling");
  assert.match(app, /drawLegend\(\); drawVoiceHint\(\);/, "applyLang refreshes hint");
  assert.match(app, /addEventListener\("voiceschanged", \(\) => \{ speechSynthesis\.getVoices\(\); drawVoiceHint\(\); \}\)/, "voiceschanged really refreshes");
  assert.match(app, /if \(id === "voice"\) drawVoiceHint\(\);/, "voice toggle refreshes hint");
  assert.match(app, /voiceNoLang: "לא נמצא קול ב\{lang\} במכשיר; ההכרזה תישמע בשפת האפליקציה/);
  assert.match(app, /voiceNoLang: "No \{lang\} voice on this device; announcements will use the app language/);
});

test("2.39.1 regression: Hebrew UI never speaks with the English default voice before voice.js loads", async () => {
  // שורש הבאג: pickVoice חי ב-voice.js העצל; דוגמה/התראה לפני שהספרייה
  // נטענה (טעינה ראשונה אחרי עדכון, הפעלה עכשיו, מטמון ישן) יצאה בלי
  // u.voice, רק lang=he-IL, והמכשיר דיבר בקול ברירת המחדל האנגלי.
  const voices = [V("Microsoft David", "en-US", { default: true, localService: true }),
    V("Google עברית", "he-IL"), V("Microsoft Asaf", "he-IL", { localService: true })];
  const plane = { hex: "x", pre: "ELY", call: "ELY517", sos: "", km: 12, cpaKm: 1, bearing: 45, altM: 3000,
    info: { en: "Boeing 787 Dreamliner" }, route: { from: { city: "Tel Aviv" }, to: { city: "London" } } };
  for (const voiceLang of ["auto", "he"]) for (const style of ["normal", "tower"]) {
    for (const kind of ["sample", "alert"]) {
      const s = sandbox({ style, voices, voiceLang, loadVoice: false, loadJsImpl: () => new Promise(() => {}) });
      if (kind === "sample") s.sayText(s.sampleSay(), true); else s.speak(plane, "בעוד 2 דקות", true);
      s.fireTimers(); s.fireTimers(); await Promise.resolve(); await Promise.resolve(); // קליק 140 + המתנה חסומה לספרייה 1200
      assert.equal(s.rec.spoken.length, 1, `${kind} ${style} voiceLang=${voiceLang} speaks`);
      const u = s.rec.spoken[0];
      assert.equal(u.lang, "he-IL", `${kind} ${style} voiceLang=${voiceLang} locale`);
      assert.match(u.voice?.lang || "", /^(he|iw)/i,
        `${kind} ${style} voiceLang=${voiceLang}: Hebrew voice picked, not device default (got ${u.voice?.name})`);
      assert.match(u.text, /הכרזת מגדל פיקוח|El Al, טיסה 5 1 7/, "Hebrew text, English names kept");
      if (style === "normal") assert.match(u.text, /מ-Tel Aviv ל-London/, "route names stay English");
    }
  }
  // דוגמה דרך towerSample כשהספרייה איטית מה-race של 800ms: עדיין עברית
  const slow = sandbox({ style: "normal", voices, loadVoice: false, loadJsImpl: () => new Promise(() => {}) });
  slow.towerSample(); slow.fireTimers(); // 800ms race פג
  await new Promise(r => setImmediate(r));
  assert.equal(slow.rec.spoken.length, 1, "slow-library sample still speaks");
  assert.match(slow.rec.spoken[0].voice?.lang || "", /^(he|iw)/i, "slow-library sample in Hebrew voice");
  // retry אחרי כשל קול: קול עברי אחר, לא ברירת מחדל אנגלית
  const r = sandbox({ style: "normal", voices, loadVoice: false, loadJsImpl: () => new Promise(() => {}) });
  r.speechSynthesis.speak = u => { r.rec.spoken.push(u); };
  r.sayText(r.sampleSay(), true);
  const first = r.rec.spoken[0].voice.name;
  r.rec.spoken[0].onerror({ error: "language-unavailable" }); r.fireTimers();
  assert.equal(r.rec.spoken.length, 2, "retried once");
  assert.match(r.rec.spoken[1].voice?.lang || "", /^(he|iw)/i, "retry stays Hebrew");
  assert.notEqual(r.rec.spoken[1].voice.name, first, "retry uses the other Hebrew voice");
  // קול רק כשהאפליקציה פתוחה
  const h = sandbox({ style: "tower", voices, loadVoice: false, loadJsImpl: () => new Promise(() => {}) });
  h.doc.hidden = true; h.speak(plane, "בעוד 2 דקות", true); h.towerSample(); h.fireTimers();
  assert.equal(h.rec.spoken.length, 0, "hidden app: no voice, push only");
});

test("2.39.3 cold voices list: Hebrew\/Arabic wait for voiceschanged instead of English default", () => {
  for (const [voiceLang, voice, locale] of [["he", V("Google עברית", "he-IL"), "he-IL"], ["ar", V("Google العربية", "ar-EG"), "ar-EG"]]) {
    const s = sandbox({ style: "normal", voices: [], voiceLang, loadVoice: voiceLang === "ar" });
    s.sayText(voiceLang === "he" ? "שלום" : "مرحبا", true, false, voiceLang);
    assert.equal(s.rec.spoken.length, 0, `${voiceLang}: no speech with empty voices list (would use English default)`);
    s.rec.voices = [V("Microsoft David", "en-US", { default: true }), voice];
    s.rec.vcHandler && s.rec.vcHandler();
    s.fireTimers();
    assert.equal(s.rec.spoken.length, 1, `${voiceLang}: speaks once voices arrive`);
    assert.equal(s.rec.spoken[0].voice.name, voice.name);
    assert.equal(s.rec.spoken[0].lang, locale);
  }
});

test("2.39.3 retry with a single Hebrew/Arabic voice reuses it, never drops to default", () => {
  for (const loadVoice of [false, true]) {
    const s = sandbox({ style: "normal", voices: [V("Google עברית", "he-IL")], loadVoice });
    assert.equal(s.pickVoice(s.rec.voices, "he", "normal", "Google עברית")?.name, "Google עברית", `loadVoice=${loadVoice}`);
    const a = sandbox({ style: "normal", voices: [V("Google العربية", "ar-EG")], voiceLang: "ar", loadVoice });
    assert.equal(a.pickVoice(a.rec.voices, "ar", "normal", "Google العربية")?.name, "Google العربية", `ar loadVoice=${loadVoice}`);
  }
});

test("2.39.3 Arabic alert before lazy templates load still speaks Arabic, not UI language", async () => {
  let resolveLoad;
  const s = sandbox({ style: "normal", lang: "he", voiceLang: "ar", loadVoice: false,
    voices: [V("Google עברית", "he-IL"), V("Google العربية", "ar-EG")],
    loadJsImpl: () => new Promise(r => { resolveLoad = () => { s.rec.window.__skySayTemplates = { ar: { sayFlight: "رحلة {f}", sayRoute: "من {a} إلى {b}", from: "قادمة من", to: "متجهة إلى", towerHead: "إعلان برج المراقبة", sosSay: "انتباه", aircraft: "طائرة", look: "انظر {d}", dirs: ["الشمال","الشمال الشرقي","الشرق","الجنوب الشرقي","الجنوب","الجنوب الغربي","الغرب","الشمال الغربي"], up_low: "منخفضة", up_mid: "متوسطة", up_high: "عالية", lt1: "أقل من دقيقة", m1: "دقيقة", mN: "{n} دقائق", in: "بعد {t}", now: "الآن" } }; r(); }; }) });
  s.speak({ hex: "x", pre: "ELY", call: "ELY517", sos: "", km: 12, cpaKm: 1, bearing: 45, altM: 3000, info: { en: "Boeing 787" }, route: { from: { city: "Tel Aviv" }, to: { city: "London" } } }, "בעוד 2 דקות", true);
  assert.equal(s.rec.spoken.length, 0, "waits briefly for Arabic templates instead of downgrading");
  resolveLoad(); s.fireTimers(); await new Promise(r=>setImmediate(r)); s.fireTimers(); await new Promise(r=>setImmediate(r));
  assert.equal(s.rec.spoken.length, 1);
  assert.match(s.rec.spoken[0].text, /رحلة/);
  assert.equal(s.rec.spoken[0].voice.name, "Google العربية");
  assert.equal(s.rec.spoken[0].lang, "ar-EG");
});

test("2.39.3 tapping an alert stops only current voice; queued and future alerts speak", () => {
  const s = sandbox({ style: "tower", voices: [V("Microsoft Asaf", "he-IL")] });
  s.sayText("ראשונה"); s.fireTimers();
  assert.equal(s.rec.spoken.length, 1);
  s.sayText("שנייה בתור");
  s.stopAlertSound(true); // לחיצה על ההתראה הנוכחית בלבד
  s.fireTimers();
  assert.equal(s.rec.spoken.length, 2, "queued alert still speaks after handling current");
  assert.equal(s.rec.spoken[1].text, "שנייה בתור");
  s.rec.spoken[1].onend(); s.fireTimers();
  s.sayText("שלישית עתידית"); s.fireTimers();
  assert.equal(s.rec.spoken.length, 3, "future alert speaks again");
  // כיבוי קול/הסתרה עדיין עוצרים הכול
  s.sayText("רביעית בתור"); s.stopAlertSound(); s.fireTimers();
  assert.equal(s.rec.spoken.length, 3, "full stop still clears queue");
});

test("2.39.3 sample preempts a speaking alert so settings changes are heard at once", () => {
  const s = sandbox({ style: "normal", voices: [V("Google עברית", "he-IL")] });
  s.sayText("התראה ארוכה");
  assert.equal(s.rec.spoken.length, 1);
  s.towerSample();
  s.fireTimers();
  assert.ok(s.rec.spoken.length >= 2, "sample speaks without waiting for alert to finish");
  assert.match(s.rec.spoken.at(-1).text, /El Al|טיסה/);
});

test("2.39.3 review fix: tapping a queued alert removes only it; speaking alert is not stopped", () => {
  const s = sandbox({ style: "normal", voices: [V("Google עברית", "he-IL")] });
  s.sayText("מדברת", false, false, "he", null, "aaa111");
  s.sayText("בתור", false, false, "he", null, "bbb222");
  assert.equal(s.rec.spoken.length, 1);
  s.stopAlertSound(true, "bbb222"); // לחיצה על הבאנר החדש שבתור
  s.fireTimers();
  assert.equal(s.rec.cancels, 0, "speaking alert not cancelled by tapping another banner");
  assert.equal(s.rec.spoken.length, 1);
  s.rec.spoken[0].onend(); s.fireTimers();
  assert.equal(s.rec.spoken.length, 1, "tapped queued alert never speaks");
  s.sayText("שלישית", false, false, "he", null, "ccc333");
  s.sayText("רביעית", false, false, "he", null, "ddd444");
  s.stopAlertSound(true, "ccc333"); s.fireTimers();
  assert.equal(s.rec.spoken.at(-1).text, "רביעית", "next queued alert speaks after handling current");
});

test("2.39.3 review fix: sample preempts but replays the alert; tapping it during sample cancels replay", () => {
  const s = sandbox({ style: "normal", voices: [V("Google עברית", "he-IL")] });
  s.sayText("התראה", false, false, "he", null, "aaa111");
  s.sayText("דוגמה", true);
  s.fireTimers();
  assert.equal(s.rec.spoken.at(-1).text, "דוגמה", "sample heard at once");
  s.rec.spoken.at(-1).onend(); s.fireTimers();
  assert.equal(s.rec.spoken.at(-1).text, "התראה", "alert replayed after sample, not lost");
  const s2 = sandbox({ style: "normal", voices: [V("Google עברית", "he-IL")] });
  s2.sayText("התראה", false, false, "he", null, "aaa111");
  s2.sayText("דוגמה", true); s2.fireTimers();
  s2.stopAlertSound(true, "aaa111"); // טופלה בזמן הדוגמה: אין שידור חוזר
  s2.rec.spoken.at(-1).onend(); s2.fireTimers();
  assert.equal(s2.rec.spoken.filter(u => u.text === "התראה").length, 1, "handled alert does not replay");
});

test("2.39.3 review fix: tapping alert while speak waits for templates cancels the pending voice", async () => {
  let resolveLoad;
  const s = sandbox({ style: "normal", lang: "he", voiceLang: "ar", loadVoice: false,
    voices: [V("Google עברית", "he-IL"), V("Google العربية", "ar-EG")],
    loadJsImpl: () => new Promise(r => { resolveLoad = r; }) });
  const plane = { hex: "abc123", pre: "ELY", call: "ELY517", sos: "", km: 12, cpaKm: 1, info: { en: "Boeing 787" } };
  s.speak(plane, "בעוד 2 דקות", true);
  s.stopAlertSound(true, "abc123"); // טופלה לפני שנוצרה משימת קול
  resolveLoad(); await new Promise(r => setImmediate(r)); s.fireTimers();
  assert.equal(s.rec.spoken.length, 0, "pending speak does not start after the alert was handled");
});

test("scan 6, 57: every sentence of the real tower sample and alerts passes the server's announcement check", async () => {
  const { ttsShapeOk } = await import("../lib/saytpl.mjs");
  const split = s => s.match(/[^.!?]+[.!?]?/g).map(x => x.trim()).filter(Boolean);
  for (const lang of ["he", "en", "fr", "ru", "ar"]) {
    const s = sandbox({ lang: lang === "he" ? "he" : "en", style: "tower" });
    for (const part of split(s.sampleSay(lang))) assert.ok(ttsShapeOk(part), `${lang}: ${part}`);
  }
  const he = sandbox({ style: "tower" });
  for (const p of [{ hex: "x1", pre: "", call: "", reg: "4X-EDA", sos: "", km: 8, cpaKm: 5, bearing: 200, altM: 900, info: {} },
    { hex: "x2", pre: "XYZ", call: "XYZ123", sos: "", km: 12, cpaKm: 1, bearing: 10, altM: 9000, info: { en: "Airbus A320" }, route: { from: { city: "Paphos" } } }])
    for (const when of ["בעוד 2 דקות", "עכשיו"]) for (const part of split(he.spokenAlert(p, when, when !== "עכשיו"))) assert.ok(ttsShapeOk(part), part);
});
