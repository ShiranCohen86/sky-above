// קבוצה B (2.37.0, אינטגרציה על A/D 2.36.0): ממצאים 2,3,4,18,21 + רעיונות 4,7,8,12,15
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import vm from "node:vm";
import { readFileSync } from "node:fs";

const root = new URL("../", import.meta.url);
const read = f => readFile(new URL(f, root), "utf8");
const [app, css, html, ideas, ideas2, ideas3, more, cl] = await Promise.all(
  ["app.js", "style.css", "index.html", "ideas.js", "ideas2.js", "ideas3.js", "more.js", "changelog.js"].map(read));

async function loadI3(seed = {}) {
  const stored = new Map(Object.entries(seed));
  const rec = { said: [], direct: [], cancels: 0, stops: 0, intervals: [], created: [], classes: new Set() };
  const mkEl = tag => {
    const el = { tag, className: "", dataset: {}, children: [], _html: "",
      setAttribute() {}, addEventListener() {}, focus() {}, remove() { el.removed = true; },
      appendChild(c) { el.children.push(c); return c; },
      querySelector(sel) { return el._q?.[sel] || null; } };
    Object.defineProperty(el, "innerHTML", { get: () => el._html, set: v => { el._html = v; } });
    rec.created.push(el); return el;
  };
  const sb = {
    S: { lang: "he", me: [32.08, 34.78] }, DEMO: false, planes: new Map(), fails: 0, dataPartial: false, lastDataAt: Date.now(),
    store: { get: (k, d) => stored.has(k) ? stored.get(k) : d, set: (k, v) => stored.set(k, v) },
    note: () => {}, esc: s => String(s), $: () => null,
    label: p => p.call || p.hex, typeName: () => "Boeing 787",
    dir: d => ["צפון", "צפון-מזרח", "מזרח", "דרום-מזרח", "דרום", "דרום-מערב", "מערב", "צפון-מערב"][Math.round(d / 45) % 8],
    document: { hidden: false, createElement: mkEl, head: { appendChild() {} }, querySelector: () => null, querySelectorAll: () => [],
      body: { appendChild() {}, classList: { add: c => rec.classes.add(c), remove: c => rec.classes.delete(c), contains: c => rec.classes.has(c) } } },
    location: { hash: "" }, history: { replaceState() {} }, addEventListener() {},
    setInterval: fn => { rec.intervals.push(fn); }, setTimeout() {},
    navigator: {}, fetch: async () => ({ ok: false }), AbortSignal: { timeout: () => undefined },
    sayText: (...a) => rec.said.push(a), stopAlertSound: () => { rec.stops++; },
    SpeechSynthesisUtterance: class { constructor(text) { this.text = text; } },
    window: { skyIdeas2: { icaoCall: f => f },
      speechSynthesis: { speak: u => rec.direct.push(u), cancel: () => { rec.cancels++; } } }
  };
  vm.createContext(sb);
  vm.runInContext(ideas3, sb);
  return { api: sb.window.skyIdeas3, sb, stored, rec, mkEl };
}

test("2: location banner has accessible X, never in demo, hidden over sheets", () => {
  assert.match(app, /function showLocExplain\(\) \{\n  if \(DEMO\) return;/);
  assert.match(app, /class="note-x" aria-label="\$\{esc\(t\("dismiss"\)\)\}"/);
  assert.match(app, /e\.target\.closest\("\.note-x"\)/);
  assert.match(ideas3, /body:has\(\.sheet:not\(\[hidden\]\)\) \.note\{display:none\}/);
  // סריקה 6, 71: עיצוב ה-✕ ב-dark.css שנטען בפתיחה, לא אחרי ideas3 (בלי הבהוב)
  assert.match(readFileSync(new URL("../dark.css", import.meta.url), "utf8"), /\.note \.note-x\{position:absolute/);
  assert.doesNotMatch(ideas3, /\.note-x\{/);
  // טוסט נסגר לבד גם עם X וגם עם כפתור פעולה (זמן פעולה, לא לנצח)
  assert.match(app, /el\.querySelector\?\.\("#loc-btn,#retry-btn"\)/);
  assert.match(app, /armTop\(\$\("note"\), 864e5, 864e5/);
});

test("3: alert banner below HUD/search, 4 lines, look line separate, silhouette not emoji", () => {
  assert.match(css, /\.alerts\{[^}]*top:calc\(160px \+ var\(--st\)\);inset-inline:10px 70px/);
  assert.match(css, /\.alert-txt\{[^}]*-webkit-line-clamp:4;[^}]*max-height:5\.4em/);
  assert.match(app, /const planeShape = p => SHAPES\[alertShape\(p\)\]/);
  assert.doesNotMatch(app, /<bdi>📍/);
  assert.match(app, /g\.km >= 2 \? "<br>" \+ esc\(t\("look", \{ d: dir\(g\.bearing\) \}\)\)/);
});

test("4: Closest list first, tools one scrolling row after it", () => {
  assert.match(ideas2, /nearlist-body"\) \? "afterend"/);
  assert.match(ideas2, /\.i2-row\{display:flex;flex-wrap:wrap/);
  assert.match(css, /\.near-ul\{[^}]*max-height:52dvh/);
});

test("18: legend label hidden on phones, one plane Tab station, labels hide at edges, alert settings folded", () => {
  assert.match(css, /@media\(max-width:480px\)\{\.hud\.top-end \.legend-fab span\{display:none\}\}/);
  assert.match(app, /const tabHex = picked \|\|/);
  assert.match(app, /const tab = !dim && p\.hex === tabHex \? 0 : -1;/);
  assert.match(app, /it\.box\[1\] < 2 \|\| it\.box\[3\] > map\.getSize\(\)\.y - 2/);
  assert.match(html, /<details class="sub"><summary data-i18n="soundQuiet">/);
  assert.match(ideas2, /i2-noise.*<svg viewBox="0 0 24 24"/s);
  assert.doesNotMatch(ideas2, /🔊/);
});

test("21: demo strip wraps, demo history in memory only, no emoji/yellow-dot contrast", () => {
  assert.match(ideas3, /\.demobar\{white-space:normal/);
  assert.match(app, /globalThis\.__demoRecent \?\?= \[\]/);
  assert.match(more, /let list = DEMO \? \[\.\.\.\(window\.__demoRecent \|\| \[\]\)\]/);
  assert.match(more, /recentDemoEmpty/);
  assert.doesNotMatch(more, /📍 " \+ esc\(r\.place\)/);
  assert.match(css, /\.gdot\{[^}]*border:2px solid #16233fb3/);
  assert.match(css, /\.ac svg path,\.ac svg \.eng\{[^}]*stroke-width:1\.05/);
});

test("idea 4: window sector filters in-app alerts, overhead/other places exempt", async () => {
  const { api } = await loadI3({ "sky-ideas": { win: 0 } }); // חלון לצפון
  assert.equal(api.winOk({ km: 10, bearing: 30 }, { id: "me" }), true);
  assert.equal(api.winOk({ km: 10, bearing: 180 }, { id: "me" }), false);
  assert.equal(api.winOk({ km: 2, bearing: 180 }, { id: "me" }), true, "overhead always");
  assert.equal(api.winOk({ km: 10, bearing: 180 }, { id: "place1" }), true, "saved places unchanged");
  const off = await loadI3({ "sky-ideas": { win: null } });
  assert.equal(off.api.winOk({ km: 10, bearing: 180 }, { id: "me" }), true);
  assert.match(app, /globalThis\.__winOk && !p\.sos && !p\.followed/);
});

test("idea 7: kid pointing big arrow, words, sound once when close", () => {
  assert.match(ideas, /kid-arrow/);
  assert.match(ideas, /rotate\(\$\{Math\.round\(p0\.bearing\)\}\)/);
  assert.match(ideas, /kidBeeped/);
  assert.match(ideas, /kidLook: "הסתכלו ל\{d\}"/);
  assert.match(ideas, /kidLook: "Look \{d\}"/);
});

test("idea 8: spoken direction text in Hebrew, opt-in toggle", async () => {
  const { api } = await loadI3();
  assert.equal(api.speakDirText(null), "אין כרגע מטוס קרוב.");
  assert.match(api.speakDirText({ hex: "a1", call: "ELY001", bearing: 90, km: 4.4, altM: 3000 }), /ELY001, לכיוון מזרח, 4 ק"מ ממך, גובה 3,000 מטר/);
  assert.match(ideas3, /id="gb-voice"/);
  assert.match(ideas3, /voiceDirHint/);
});

test("compass calibration does not shift kid arrow or spoken direction (world bearing, no sensor)", async () => {
  // כיול מתקן קריאת כיוון של הטלפון (pointer/מצלמה/לוח שמיים); חץ הילד north-up
  // והכיוון בקול הם אזימוט עולמי — הזזה ב-camOff.h הייתה מצביעה למקום הלא נכון
  const { api } = await loadI3({ "sky-ideas": { camOff: { h: 40, p: 0 } } });
  assert.match(api.speakDirText({ hex: "a1", call: "ELY001", bearing: 90, km: 4.4, altM: 3000 }), /לכיוון מזרח,/,
    "stored +40 calibration must not turn east into south-east");
  assert.doesNotMatch(ideas, /\.camOff/, "kid pointing reads no calibration: north-up arrow");
  assert.doesNotMatch(ideas3, /\.camOff/, "spoken direction reads no calibration: world cardinal");
  assert.match(ideas, /rotate\(\$\{Math\.round\(p0\.bearing\)\}\)/, "kid arrow stays on true bearing");
});

test("idea 12: reliability tag by source and age", async () => {
  const { api } = await loadI3();
  assert.equal(api.relTag({ srcType: "adsb_icao", ageS: 2 }).k, "adsb");
  assert.equal(api.relTag({ srcType: "mlat", ageS: 2 }).k, "mlat");
  assert.equal(api.relTag({ srcType: "adsb_icao", ageS: 34 }).k, "old");
  assert.equal(api.relTag({ srcType: "adsb_icao", ageS: 90 }).k, "stale");
  assert.match(app, /"ownOp", "type"\]/, "client keeps source type");
  assert.match(app, /srcType: a\.type \|\| "", ageS:/);
});

test("idea 15: classroom mode clean big screen, alerts hidden, toggle/Esc", () => {
  assert.match(ideas3, /gb-class/);
  assert.match(ideas3, /body\.gb-class-on \.alerts,body\.gb-class-on \.note\{display:none\}/);
  assert.match(ideas3, /if \(classBox\) return closeClass\(\)/);
  assert.match(ideas3, /location\.hash === "#class"/);
});

test("blocker B: classroom silences voiceDir (incl. interval), entry stops running sound, exit restores via voice queue", async () => {
  const { api, sb, rec, mkEl } = await loadI3({ "sky-ideas": { voiceDir: true } });
  sb.planes.set("a1", { hex: "a1", call: "ELY001", bearing: 90, km: 4, altM: 3000, stale: false });
  api.speakDir(true);
  assert.equal(rec.said.length, 1, "outside class: spoken through sayText queue");
  assert.equal(rec.direct.length, 0, "never direct speechSynthesis (no overlap, stoppable)");
  // פתיחת כיתה עם אלמנטי DOM מינימליים
  const origCreate = sb.document.createElement;
  sb.document.createElement = tag => { const el = origCreate(tag);
    el._q = { ".gb-class-body": mkEl("div"), ".gb-class-x": mkEl("button") }; return el; };
  api.openClass();
  assert.equal(api.classOn(), true);
  assert.ok(rec.classes.has("gb-class-on"));
  assert.equal(rec.stops, 1, "entry stops beep/queued voice");
  assert.equal(rec.cancels, 1, "entry cancels any running utterance");
  api.speakDir(true);
  for (const fn of rec.intervals) fn(); // אינטרוול voiceDir של שנייה
  assert.equal(rec.said.length, 1, "in class: voiceDir silent, even forced/interval");
  assert.equal(rec.direct.length, 0);
  api.closeClass();
  assert.equal(api.classOn(), false);
  api.speakDir(true);
  assert.equal(rec.said.length, 2, "after exit: voiceDir speaks again");
});

test("blocker B: app beep/speak/sayText/showNotification gated by classroom class (behavioral)", async () => {
  const seg = (from, to) => app.slice(app.indexOf(from), app.indexOf(to, app.indexOf(from)));
  const run = classOn => {
    const rec = { osc: 0, spoken: [], notes: [], beeps: 0, speaks: 0 };
    const sb = {
      S: { sound: true, voice: true, lang: "he", voiceStyle: "normal", voiceLang: "auto", pushOff: false },
      DEMO: false, EXTRA: new Map(), alertCtxByHex: new Map(),
      document: { hidden: false, body: { classList: { contains: c => classOn && c === "gb-class-on" } },
        createElement: () => ({ dataset: {}, setAttribute() {}, innerHTML: "", className: "" }) },
      actx: { currentTime: 0, destination: {},
        createOscillator: () => { rec.osc++; return { frequency: {}, connect: x => x, start() {}, stop() {} }; },
        createGain: () => ({ gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect: x => x }) },
      speechSynthesis: { speaking: false, pending: false, paused: false, getVoices: () => [{ name: "Microsoft Asaf", lang: "he-IL", localService: true }], addEventListener() {},
        speak: u => { rec.spoken.push(u.text); }, cancel() {}, resume() {} },
      SpeechSynthesisUtterance: class { constructor(text) { this.text = text; } },
      window: {}, addEventListener() {}, setTimeout: () => 0, clearTimeout() {},
      note: () => {}, t: (k, v = {}) => k, esc: s => String(s), typeName: () => "Boeing 787",
      dir: () => "מזרח", label: p => p.call, alertShape: () => "jet", shapeFor: () => "", planeShape: () => "",
      ctxOf: () => ({}), saveRecent() {}, armTop() {}, dismissAlert() {},
      $: () => ({ prepend() {}, children: [] }),
      pushNote: () => ["head", { tag: "a1", data: {} }],
      swReg: { getNotifications: async () => [], showNotification: (h, o) => rec.notes.push(h) },
      canNotify: () => true, loadJs: () => Promise.resolve(), lookLine: () => "", alertWording: () => "מטוס קרוב", mins: () => "2 דקות", OVER_KM: 3
    };
    sb.window = sb;
    const code = seg("const beepNodes", "// הקראה קולית") + seg("function sayText(", "// soon") +
      seg("function spokenAlert(", 'if ("speechSynthesis" in window) try') +
      seg('if ("speechSynthesis" in window) try', "const canNotify") +
      seg("function showAlert(", "// פוקוס חוזר") +
      "\n({ beep, speak, sayText, showAlert, classOn });";
    vm.createContext(sb);
    return { rec, api: vm.runInContext(code, sb) };
  };
  const p = { hex: "a1", call: "ELY001", pre: "ELY", km: 4, bearing: 90, altM: 3000, sos: "" };
  const cat = { id: "wide" };
  for (const on of [false, true]) {
    const { rec, api } = run(on);
    assert.equal(api.classOn(), on);
    api.beep(); api.sayText("שלום", false, false, "he");
    api.showAlert(p, cat, "עכשיו", false, "over", p, null);
    await new Promise(r => setImmediate(r));
    if (on) {
      assert.equal(rec.osc, 0, "class: no beep");
      assert.deepEqual(rec.spoken, [], "class: no voice");
      assert.deepEqual(rec.notes, [], "class: no showNotification");
    } else {
      assert.equal(rec.osc, 2, "no class: beep fires (direct + showAlert)");
      assert.deepEqual(rec.spoken, ["שלום"], "no class: voice fires (alert voice queued behind it)");
      assert.deepEqual(rec.notes, ["head"], "no class: notification fires");
    }
  }
});

test("ageS uses recAge (raw._age), reliability tag is bdi + nowrap", async () => {
  assert.match(app, /ageS: Math\.round\(\(a\.seen_pos \|\| 0\) \+ recAge\)/);
  assert.doesNotMatch(app, /ageS:[^\n]*extraAge/);
  assert.match(ideas3, /createElement\("bdi"\); s\.className = "rel-tag"/);
  assert.match(ideas3, /createElement\("bdi"\); s\.className = "tag rel-tag"/);
  assert.match(ideas3, /\.rel-tag\{font-weight:700;white-space:nowrap\}/);
  const { api, sb, mkEl } = await loadI3();
  sb.planes.set("a1", { hex: "a1", srcType: "adsb_icao", ageS: 2, stale: false });
  const small = mkEl("small"); small.querySelector = () => small.children[0] || null;
  const row = mkEl("button"); row.dataset.hex = "a1"; row.querySelector = () => small;
  sb.document.querySelectorAll = () => [row];
  api.tagReliability();
  assert.equal(small.children[0].tag, "bdi");
  assert.equal(small.children[0].dir, "rtl");
  assert.match(small.children[0].textContent, /ADS-B/);
});

test("version 2.39.3, shell within budget, legend lazy", async () => {
  assert.match(cl, /APP_VERSION = "\d+\.\d+\.\d+"/);
  assert.match(more, /OLD_NEWS = \[(?:\{[^}]*\},)*?\{"version": "2\.41\.0"[^}]*\},\{"version": "2\.40\.0"[^}]*\},\{"version": "2\.39\.7"[^}]*\},(?:\{"version": "2\.39\.[456]"[^}]*\},)*\{"version": "2\.39\.3"[^}]*\},\{"version": "2\.39\.2"[^}]*קול עברית[^}]*Hebrew\/Arabic[^}]*\},\{"version": "2\.39\.1"[^}]*קול עברי[^}]*Hebrew voice[^}]*\},\{"version": "2\.39\.0"[^}]*כיול מצפן[^}]*Compass calibration[^}]*\},\{"version": "2\.38\.0"[^}]*לוח שמיים[^}]*Sky board[^}]*\},\{"version": "2\.37\.1"[^}]*עברית[^}]*Hebrew[^}]*\},\{"version": "2\.37\.0"[^}]*חלון[^}]*\},\{"version": "2\.36\.0"[^}]*צרפתית[^}]*\},\{"version": "2\.35\.0"[^}]*מעליי[^}]*\},\{"version": "2\.34\.1"/);
  assert.match(app, /function drawLegend\(\)\{globalThis\.__legend\?\.\(\)\}/);
  assert.match(more, /window\.__legend = function/);
  const { SHELL_FILES } = await import("../scripts/check.mjs");
  let total = 0;
  for (const f of SHELL_FILES) total += (await stat(new URL(f, root))).size;
  assert.ok(204800 - total >= 90, `shell ${total}/204800`);
});
