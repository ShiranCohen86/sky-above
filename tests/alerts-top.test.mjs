// 2.22.3: התראות בתוך האפליקציה למעלה ובולטות לפי חומרה, וצליל/דיבור
// שנפסקים מיד כשמטפלים בהתראה (סגירה/אישור/פתיחת מטוס/מעבר/Escape).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const read = f => readFile(new URL("../" + f, import.meta.url), "utf8");
const [app, css, html, more, ideas, ideas2, darkCss] = await Promise.all(
  ["app.js", "style.css", "index.html", "more.js", "ideas.js", "ideas2.js", "dark.css"].map(read));
const TOK = {}; for (const m of darkCss.matchAll(/(--[a-z0-9-]+):(#[0-9a-f]{6})/g)) TOK[m[1]] ??= m[2]; // light defs first

const lum = h => {
  const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255)
    .map(x => x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4);
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const contrast = (a, b) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
const bgOf = re => css.match(re)[1];

test("alert banners and toasts sit at the top, never the bottom", () => {
  assert.match(css, /\.alerts\{[^}]*top:calc\(8px \+ var\(--st\)\);inset-inline:10px 70px/);
  assert.doesNotMatch(css, /176px/, "banners no longer hide under the button column");
  assert.match(css, /\.note\{[^}]*top:calc\(8px \+ var\(--st\) \+ var\(--alerth,0px\)\)/);
  assert.doesNotMatch(css, /\.note\{[^}]*bottom:/, "toast is not at the bottom");
  assert.match(css, /\.updatebar\{position:fixed;top:calc\(8px \+ var\(--st\) \+ var\(--alerth,0px\) \+ var\(--noteh,0px\)\);bottom:auto;inset-inline-start:10px;max-width:calc\(100vw - 122px\)/);
  // 2.22.4 (משוב שירן): overlay קבוע למעלה בלי layout shift —
  // HUD/כפתורים/תפריטים לא זזים כשבאנר/טוסט מופיע, אין topoff שדוחף אותם
  assert.doesNotMatch(css, /topoff/, "nothing pushes the HUD down for an alert");
  assert.match(css, /\.hud\{[^}]*top:calc\(12px \+ var\(--st\)\)\}/, "HUD top is fixed");
  assert.match(css, /\.menu\{top:calc\(120px \+ var\(--st\)\);/, "menu top is fixed");
  assert.match(css, /\.legend\{top:calc\(172px \+ var\(--st\)\);/, "legend top is fixed");
  assert.match(css, /\.areanote\{[^}]*top:calc\(168px \+ var\(--st\)\);/, "area note is a fixed overlay below the HUD; it never moves when an alert appears");
  assert.doesNotMatch(css, /\.areanote\{[^}]*--(?:alerth|noteh|updh)/, "area note position ignores banner/note/update heights");
  assert.match(css, /\.alerts\{position:fixed;z-index:1600/, "banner stack overlays the HUD");
  assert.match(css, /\.note\{--k:var\(--acc\);position:fixed;z-index:1590/, "toast overlays the HUD and settings (outside main)");
  // הסתרה מעל כרטיס/הגדרות נשמרת, SOS תמיד נראה
  assert.match(css, /body:has\(:is\(\.sheet:not\(\.min\),#settings\):not\(\[hidden\]\)\) \.alert:not\(:has\(\.alert-sos\)\)\{display:none\}/);
  assert.match(html, /id="alerts" aria-live="polite"/);
  assert.match(html, /id="note" role="status" aria-live="polite"/);
  assert.ok(html.indexOf('</main>') < html.indexOf('id="note"'), "note outside main: visible in settings too (voice diagnostic)");
});

test("soft severity surfaces pass AA contrast; SOS stays the one bold block", () => {
  const INK = "#14202b"; // var(--ink) על רקע רך/לבן
  // רקע רך = color-mix של צבע הסוג (--k) בלבן, כמו ב-CSS בפועל
  const mix = (hex, pct) => "#" + [1, 3, 5].map(i =>
    Math.round(parseInt(hex.slice(i, i + 2), 16) * pct / 100 + 255 * (1 - pct / 100))
      .toString(16).padStart(2, "0")).join("");
  const kOf = re => TOK[bgOf(re)];
  const soonK = kOf(/\.alert\{--k:var\((--[a-z-]+)\)/), overK = kOf(/\.alert\.over\{--k:var\((--[a-z-]+)\)\}/);
  const explK = "#0a6cb8", dataK = kOf(/\.note\[data-kind=data\]\{--k:var\((--[a-z-]+)\)\}/),
    winK = kOf(/\.note\[data-kind=win\]\{--k:var\((--[a-z-]+)\)\}/);
  assert.match(css, /\.alert\{[^}]*background:color-mix\(in srgb,var\(--k\) 8%,var\(--solid\)\)/);
  assert.match(css, /\.note\{[^}]*background:color-mix\(in srgb,var\(--k\) 7%,var\(--solid\)\)/);
  const cases = [
    ["plane soon text", mix(soonK, 8), INK], ["plane soon accent", mix(soonK, 8), soonK],
    ["plane overhead text", mix(overK, 8), INK], ["plane overhead accent", mix(overK, 8), overK],
    ["SOS", TOK["--sos"], "#ffffff"],
    ["SOS label", TOK["--sos"], TOK["--on-sos"]],
    ["note explain text", mix(explK, 7), INK], ["note explain accent", mix(explK, 7), explK],
    ["note data text", mix(dataK, 7), INK], ["note data accent", mix(dataK, 7), dataK],
    ["note win text", mix(winK, 7), INK], ["note win accent", mix(winK, 7), winK],
    ["note promo text", mix(INK, 7), INK],
    ["note button", "#e8f4fc", "#0a6cb8"], // var(--acc-soft) / var(--acc)
    ["alert close", mix(soonK, 8), "#5a6b7a"], // var(--muted)
    ["hot text", "#ffffff", "#c2410c"], ["hot on soft", "#fff1e6", "#c2410c"]
  ];
  for (const [name, bg, fg] of cases)
    assert.ok(contrast(bg, fg) >= 4.5, `${name}: ${fg} on ${bg} is ${contrast(bg, fg).toFixed(2)}:1, below AA 4.5:1`);
  assert.match(css, /\.alert\{[^}]*font-weight:600/);
  assert.match(css, /\.note button,\.updatebar button\{background:var\(--acc-soft\)[^}]*color:var\(--acc\)/);
  // רך ולא אגרסיבי: צל עדין, רדיוס 16, אנימציה קצרה שמכבדת reduced-motion
  assert.match(css, /\.alert\{[^}]*border-radius:var\(--r\)[^}]*animation:in \.18s;box-shadow:var\(--shadow\)/);
  assert.match(css, /\.note\{[^}]*border-radius:var\(--r\)[^}]*box-shadow:var\(--shadow\);animation:in \.18s/);
  assert.match(css, /@media\(prefers-reduced-motion:reduce\)\{[^}]*\.alert,\.note[^}]*animation:none/);
  // אייקון בצ'יפ רך בבאנר, אייקון לפי סוג בטוסט
  assert.match(css, /\.alert-main>span:first-child\{[^}]*border-radius:50%;background:color-mix\(in srgb,var\(--k\) 16%,var\(--solid\)\)/);
  assert.match(css, /\.note::before\{content:"ℹ ";color:var\(--k\);font-weight:800\}/);
  assert.match(css, /\.note\[data-kind=win\]::before\{content:"✓ "\}/);
  assert.match(css, /\.note\[data-kind=data\]::before\{content:"⚠ "\}/);
});

test("showAlert tags severity class and SOS announces assertively", () => {
  const mk = () => {
    const el = { className: "", dataset: {}, innerHTML: "", attrs: {}, contains: () => false, remove() {},
      setAttribute(k, v) { this.attrs[k] = v; } };
    const box = { children: [], prepend() {}, lastChild: { remove() {} } };
    const sandbox = {
      document: { hidden: false, createElement: () => el },
      $: () => box, esc: s => s, t: k => k,
      alertShape: () => "jet", shapeFor: () => "<path/>", planeShape: () => "<path/>", dir: () => "north", alertWording: () => "plane", lookLine: () => "",
      ctxOf: () => ({}), alertCtxByHex: new Map(),
      saveRecent: () => {}, beep: () => {}, speak: () => {}, armTop: () => 0,
      DEMO: true, S: {}, setTimeout: () => 0
    };
    const start = app.indexOf("let alertOver");
    const fn = vm.runInNewContext(app.slice(start, app.indexOf("\n}\n", start) + 3) + "\nshowAlert;", sandbox);
    return { el, fn };
  };
  let { el, fn } = mk();
  fn({ hex: "a1", km: 1, sos: "7700" }, { id: "sos", icon: "!" }, "now", false, "over");
  assert.equal(el.className, "alert sos");
  assert.equal(el.attrs.role, "alert", "SOS is assertive, not polite");
  ({ el, fn } = mk());
  fn({ hex: "a2", km: 1 }, { id: "over", icon: "x" }, "now", false, "over");
  assert.equal(el.className, "alert over");
  assert.equal(el.attrs.role, undefined);
  ({ el, fn } = mk());
  fn({ hex: "a3", km: 9 }, { id: "wide", icon: "x" }, "in 3", true, "t180");
  assert.equal(el.className, "alert", "approaching plane keeps the amber severity");
});

// שחזור צליל: beep + דיבור פעילים -> פעולת טיפול -> עצירה מיידית,
// והתראה עתידית עדיין מצלצלת (לא בוטל כלום קדימה).
function soundSandbox() {
  const rec = { osc: [], gains: [], spoken: [], cancels: 0 };
  const actx = {
    currentTime: 10, destination: {},
    createOscillator() {
      const o = { frequency: {}, stops: [], connect: x => x, start() {},
        stop(t) { this.stops.push(t); } };
      rec.osc.push(o); return o;
    },
    createGain() {
      const g = { gain: { value: 0, sets: [], ramps: [], cancels: 0,
        setValueAtTime(v, t) { this.value = v; this.sets.push([v, t]); },
        exponentialRampToValueAtTime(v, t) { this.ramps.push([v, t]); },
        linearRampToValueAtTime(v, t) { this.ramps.push([v, t]); },
        cancelScheduledValues() { this.cancels++; } },
        connect: x => x };
      rec.gains.push(g); return g;
    }
  };
  const speechSynthesis = { // מנוע אמיתי: speak מתחיל לדבר, אחרת watchdog ההתראה האמיתית מסיים כבלוע
    speaking: false, pending: false, paused: false, getVoices: () => [],
    speak: u => { rec.spoken.push(u.text); speechSynthesis.speaking = true; u.onstart && u.onstart(); },
    cancel: () => { rec.cancels++; speechSynthesis.speaking = false; }, resume: () => {}
  };
  const sandbox = {
    S: { sound: true, voice: true, lang: "en" }, actx, speechSynthesis,
    window: { speechSynthesis }, document: { hidden: false },
    SpeechSynthesisUtterance: class { constructor(text) { this.text = text; } },
    addEventListener: () => {}, spokenAlert: () => "plane overhead",
    setTimeout: fn => (rec.timers ??= []).push(fn), clearTimeout: () => {}
  };
  const seg = (from, to) => app.slice(app.indexOf(from), app.indexOf(to, app.indexOf(from)));
  const code = seg("const beepNodes", "// הקראה קולית") +
    seg("function sayText(", "// soon") +
    seg("function speak(", "const canNotify") +
    "\n({ beep, stopAlertSound, speak });";
  return { rec, fireTimers: () => { for (const fn of rec.timers?.splice(0) || []) fn(); }, ...vm.runInNewContext(code, sandbox) };
}

test("handling an alert stops beep and speech immediately, future alerts still sound", () => {
  const { rec, beep, stopAlertSound, speak, fireTimers } = soundSandbox();
  beep(); speak({}, "now", false); fireTimers(); // speak נדחה טיק אחרי cancel (2.26.1)
  assert.equal(rec.osc.length, 1);
  assert.deepEqual(rec.spoken, ["plane overhead"]);
  stopAlertSound();
  assert.equal(rec.cancels, 1, "speechSynthesis.cancel on handling");
  const g = rec.gains[0].gain;
  assert.ok(g.cancels >= 1 && g.ramps.some(([v, t]) => v === 0 && t <= 10.01),
    "gain ramped to 0 within 10ms");
  assert.ok(rec.osc[0].stops.some(t => t <= 10.02), "oscillator stopped immediately");
  // התראה עתידית לא בוטלה: מצלצלת ומדברת שוב, וגם היא נעצרת בטיפול
  beep(); speak({}, "now", false); fireTimers();
  assert.equal(rec.osc.length, 2);
  assert.equal(rec.spoken.length, 2);
  stopAlertSound();
  assert.equal(rec.cancels, 2);
  assert.ok(rec.osc[1].stops.some(t => t <= 10.02));
});

test("every handling path stops the sound; alert tap still opens the plane with its reason", () => {
  assert.match(app, /\$\("alerts"\)\.addEventListener\("click", e => \{\n  const b = e\.target\.closest\("\.alert"\); if \(!b \|\| !topTap\(b, e\)\) return;\n  if \(e\.target\.closest\("\.alert-x"\)\) \{ stopAlertSound\(true, b\.dataset\.hex\);/);
  assert.match(app, /pick\(b\.dataset\.hex, alertCtxByHex\.get\(b\.dataset\.hex\)\); b\.remove\(\);/,
    "alert-main still picks the plane with the alert context (why you were alerted)");
  assert.match(app, /function pick\(hex, ctx\) \{\n  stopAlertSound\(true, hex\);/);
  assert.match(app, /\$\("note"\)\.addEventListener\("click", e => \{ if \(!topTap\(\$\("note"\), e\)\) return; stopAlertSound\(true\);/);
  assert.match(app, /else if \(\$\("alerts"\)\.firstChild\) \{ stopAlertSound\(true, \$\("alerts"\)\.firstChild\.dataset\.hex\); dismissAlert\(\$\("alerts"\)\.firstChild\); \}/);
  assert.match(app, /else if \(!\$\("note"\)\.hidden\) \{ stopAlertSound\(true\); hideNote\(\); \}/); // סגירת פס: רק קול נוכחי (43)
  assert.match(app, /\$\("update-dismiss"\)\.addEventListener\("click", \(\) => \{ stopAlertSound\(true\); dropTop\(\$\("update-bar"\)/);
  assert.match(app, /\(id === "sound" && !S\.sound\) \|\| \(id === "voice" && !S\.voice\)\) stopAlertSound\(\);/);
  assert.match(more, /\$\("whatsnew-ok"\)\.addEventListener\("click", \(\) => \{\n  stopAlertSound\(\);/);
  // הקראה חדשה לא קוטעת קודמת; cancel רק בטיפול
  assert.equal((app.match(/speechSynthesis\.cancel\(\)/g) || []).length, 2); // טיפול + מזעור (לא קול ברקע)
});

test("celebration toasts are 'win' kind and data failures cannot override them", () => {
  assert.match(app, /note\(t\("albumNew"[\s\S]*?\), false, "win"\)/);
  assert.match(ideas, /note\(tx\("passportNew"[\s\S]*?\), false, "win"\)/);
  assert.match(ideas2, /note\(tx\("chWin"[\s\S]*?\), false, "win"\)/);
  assert.match(ideas2, /note\(tx\("pkLanded"[^)]*\), false, "win"\)/);
  assert.match(app, /\$\("note"\)\.dataset\.kind = kind;/);
  assert.match(app, /kind === "data" && \(noteKind === "explain" \|\| noteKind === "win"\)/);
});

// 2.22.4: שחזור שירן — לחץ שוב "התראה" בכרטיס Wizz Air WMT621, הצליל
// הפסיק אבל הטוסט היה למטה וחיוור (2.22.2) / explain כחול (2.22.3),
// ו-toggleWatch לא קרא stopAlertSound במפורש. עכשיו: אישור win ירוק
// למעלה, ועצירת צליל מכוונת ומפורשת בכל מסלול הוספה/הסרה.
function watchSandbox(over = {}) {
  const rec = { osc: [], gains: [], spoken: [], cancels: 0, notes: [] };
  const actx = {
    currentTime: 10, destination: {},
    createOscillator() {
      const o = { frequency: {}, stops: [], connect: x => x, start() {},
        stop(t) { this.stops.push(t); } };
      rec.osc.push(o); return o;
    },
    createGain() {
      const g = { gain: { value: 0, ramps: [], cancels: 0,
        setValueAtTime(v) { this.value = v; },
        exponentialRampToValueAtTime(v, t) { this.ramps.push([v, t]); },
        linearRampToValueAtTime(v, t) { this.ramps.push([v, t]); },
        cancelScheduledValues() { this.cancels++; } },
        connect: x => x };
      rec.gains.push(g); return g;
    }
  };
  const speechSynthesis = { // מנוע אמיתי: speak מתחיל לדבר, אחרת watchdog ההתראה האמיתית מסיים כבלוע
    speaking: false, pending: false, paused: false, getVoices: () => [],
    speak: u => { rec.spoken.push(u.text); speechSynthesis.speaking = true; u.onstart && u.onstart(); },
    cancel: () => { rec.cancels++; speechSynthesis.speaking = false; }, resume: () => {}
  };
  const S = { sound: true, voice: true, lang: "he", flights: [], watchHex: [], ...over };
  const sandbox = {
    S, actx, speechSynthesis, DEMO: false,
    FLIGHTS_MAX: 20, HEX_MAX: 20,
    window: { speechSynthesis }, document: { hidden: false },
    SpeechSynthesisUtterance: class { constructor(text) { this.text = text; } },
    addEventListener: () => {}, spokenAlert: () => "מטוס מעליך",
    setTimeout: fn => (rec.timers ??= []).push(fn), clearTimeout: () => {},
    flightNorm: c => String(c || "").toUpperCase().replace(/[^A-Z0-9]/g, ""),
    isWatched: p => S.flights.includes(String(p.call).toUpperCase()),
    hexWatched: h => S.watchHex.some(w => w.h === h),
    label: p => p.call || p.hex,
    t: (k, v = {}) => ({ watchAdded: `נקבל התראה כשטיסה ${v.f} תתקרב אליך.`,
      pwatchAdded: `נקבל התראה כש-${v.f} יעבור שוב לידך, בכל טיסה.`,
      flightsFull: "מלא" })[k] || k,
    note: (text, retry, kind) => rec.notes.push({ text, kind }),
    save: () => {}, pushSync: () => {}, tick: () => {},
    drawFlights: () => {}, drawSheet: () => {}
  };
  const seg = (from, to) => app.slice(app.indexOf(from), app.indexOf(to, app.indexOf(from)));
  const code = seg("function toggleWatch(p)", "const lazyJs") +
    seg("function togglePlaneWatch(p)", "map.on(\"dragstart\"") +
    seg("const beepNodes", "// הקראה קולית") +
    seg("function sayText(", "// soon") +
    seg("function speak(", "const canNotify") +
    "\n({ beep, speak, toggleWatch, togglePlaneWatch });";
  return { rec, S, fireTimers: () => { for (const fn of rec.timers?.splice(0) || []) fn(); }, ...vm.runInNewContext(code, sandbox) };
}

test("2.22.4: watchAdded/pwatchAdded are soft green 'win' toasts, never blue explain", () => {
  assert.match(app, /note\(t\("watchAdded", \{ f \}\), false, "win"\)/);
  assert.match(app, /note\(t\("pwatchAdded", \{ f: n \}\), false, "win"\)/);
  assert.doesNotMatch(app, /note\(t\("p?watchAdded"[^)]*\), false, "explain"\)/);
  // win = ירוק רך עם פס/אייקון ירוקים בולטים למעלה (לא למטה/חיוור כמו ב-2.22.2, לא בלוק מלא)
  assert.match(css, /\.note\[data-kind=win\]\{--k:var\(--ok-tx\)\}/);
  assert.match(css, /\.note\{[^}]*top:calc\(8px \+ var\(--st\) \+ var\(--alerth,0px\)\)/);
  // עצירת צליל מפורשת ראשונה בכל מסלול, לפני כל return מוקדם
  assert.match(app, /function toggleWatch\(p\) \{\n  stopAlertSound\(\);/);
  assert.match(app, /function togglePlaneWatch\(p\) \{\n  stopAlertSound\(\);/);
});

test("2.22.4 reproduction: active sound -> tap Alert on WMT621 -> stops, green toast, next alert still rings", () => {
  const { rec, S, beep, speak, toggleWatch, togglePlaneWatch, fireTimers } = watchSandbox();
  const wmt = { call: "WMT621", hex: "4d2345" };
  // צליל + דיבור פעילים מהתראה קודמת
  beep(); speak({}, "now", false); fireTimers();
  assert.equal(rec.osc.length, 1);
  assert.equal(rec.spoken.length, 1);
  // לחיצת "התראה" בכרטיס: הוספה, טוסט win עם שם הטיסה, צליל נעצר מיד
  toggleWatch(wmt);
  assert.deepEqual([...S.flights], ["WMT621"]);
  assert.deepEqual(rec.notes, [{ text: "נקבל התראה כשטיסה WMT621 תתקרב אליך.", kind: "win" }]);
  assert.equal(rec.cancels, 1, "speech cancelled on Alert tap");
  assert.ok(rec.gains[0].gain.ramps.some(([v, t]) => v === 0 && t <= 10.01), "beep ramped to 0 immediately");
  assert.ok(rec.osc[0].stops.some(t => t <= 10.02), "oscillator stopped immediately");
  // צליל עתידי לא נחסם: ההתראה הבאה מצלצלת ומדברת שוב
  // (2.39.3: עברית עם רשימת קולות ריקה ממתינה לקולות — סבב טיימר נוסף אחרי דחיית ה-cancel)
  beep(); speak({}, "now", false); fireTimers(); fireTimers();
  assert.equal(rec.osc.length, 2, "next alert beeps again");
  assert.equal(rec.spoken.length, 2, "next alert speaks again");
  // הסרה (לחיצה שנייה) גם עוצרת מיד
  toggleWatch(wmt);
  assert.deepEqual([...S.flights], []);
  assert.equal(rec.cancels, 2, "removal also stops speech");
  assert.ok(rec.osc[1].stops.some(t => t <= 10.02));
  // התראה על המטוס עצמו: הוספה win + עצירה, הסרה + עצירה
  beep(); speak({}, "now", false); fireTimers(); fireTimers(); // אחרי cancel: דחיית pump + המתנת קולות קרה (2.39.3)
  togglePlaneWatch(wmt);
  assert.equal(S.watchHex.length, 1);
  assert.equal(rec.notes.at(-1).kind, "win");
  assert.match(rec.notes.at(-1).text, /WMT621/);
  assert.equal(rec.cancels, 3);
  beep(); speak({}, "now", false); fireTimers(); fireTimers();
  assert.equal(rec.osc.length, 4, "future alert still rings after plane-watch");
  togglePlaneWatch(wmt);
  assert.equal(S.watchHex.length, 0);
  assert.equal(rec.cancels, 4, "plane-watch removal also stops speech");
});

test("2.22.4: Alert tap stops sound on every path, even full list / short callsign", () => {
  const full = watchSandbox({ flights: Array.from({ length: 20 }, (_, i) => "ELY" + i) });
  full.beep(); full.speak({}, "now", false); full.fireTimers(); // המתנת קולות קרה (2.39.3): הדיבור התחיל
  full.toggleWatch({ call: "WMT621", hex: "4d2345" });
  assert.equal(full.rec.notes.at(-1).kind, "explain", "full-list message stays explain");
  assert.equal(full.rec.cancels, 1, "sound stopped even when the list is full");
  const short = watchSandbox();
  short.beep(); short.speak({}, "now", false); short.fireTimers();
  short.toggleWatch({ call: "W6", hex: "4d2345" });
  assert.equal(short.rec.cancels, 1, "sound stopped even on early return");
  assert.deepEqual([...short.S.flights], []);
});

test("redesign stage 1 tokens: ink, sky, radius, sheet", async () => {
  assert.match(css, /--ink:#14202b/); assert.match(css, /--acc:#0a6cb8;--acc-soft:#e8f4fc/);
  assert.match(css, /--r:18px/); assert.match(css, /\.sheet\{[^}]*border-radius:26px 26px 0 0/);
  assert.match(css, /\.sheet h2\{[^}]*font-size:var\(--fs-5\)/);
});
