// 2.22.3: התראות בתוך האפליקציה למעלה ובולטות לפי חומרה, וצליל/דיבור
// שנפסקים מיד כשמטפלים בהתראה (סגירה/אישור/פתיחת מטוס/מעבר/Escape).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const read = f => readFile(new URL("../" + f, import.meta.url), "utf8");
const [app, css, html, more, ideas, ideas2] = await Promise.all(
  ["app.js", "style.css", "index.html", "more.js", "ideas.js", "ideas2.js"].map(read));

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
  assert.match(css, /\.alerts\{[^}]*top:calc\(10px \+ var\(--st\)\);inset-inline:10px/);
  assert.doesNotMatch(css, /176px/, "banners no longer hide under the button column");
  assert.match(css, /\.note\{[^}]*top:calc\(10px \+ var\(--st\) \+ var\(--alerth,0px\)\)/);
  assert.doesNotMatch(css, /\.note\{[^}]*bottom:/, "toast is not at the bottom");
  assert.match(css, /\.updatebar\{top:calc\(10px \+ var\(--st\) \+ var\(--alerth,0px\) \+ var\(--noteh,0px\)\);bottom:auto/);
  // HUD/תפריטים יורדים מתחת לערימה העליונה במקום להיחסם
  for (const sel of ["\\.hud", "\\.menu", "\\.legend", "\\.areanote"])
    assert.match(css, new RegExp(sel + "\\{[^}]*var\\(--topoff,0px\\)"), sel + " drops below the alert stack");
  assert.match(css, /body\{--topoff:calc\(var\(--alerth,0px\) \+ var\(--noteh,0px\) \+ var\(--updh,0px\)\)\}/);
  // הסתרה מעל כרטיס/הגדרות נשמרת, SOS תמיד נראה
  assert.match(css, /body:has\(:is\(\.sheet,#settings\):not\(\[hidden\]\)\) \.alert:not\(:has\(\.alert-sos\)\)\{display:none\}/);
  assert.match(html, /id="alerts" aria-live="polite"/);
  assert.match(html, /id="note" role="status" aria-live="polite"/);
});

test("severity colors are bold and pass AA contrast with their text", () => {
  const cases = [
    ["plane soon", bgOf(/\.alert\{[^}]*background:(#[0-9a-f]{6})/), "#ffffff"],
    ["plane overhead", bgOf(/\.alert\.over\{background:(#[0-9a-f]{6})/), "#ffffff"],
    ["SOS", bgOf(/\.alert\.sos\{background:(#[0-9a-f]{6})/), "#ffffff"],
    ["SOS label", bgOf(/\.alert\.sos\{background:(#[0-9a-f]{6})/), bgOf(/\.alert \.alert-sos\{[^}]*color:(#[0-9a-f]{6})/)],
    ["note explain", bgOf(/\.note\{[^}]*background:(#[0-9a-f]{6})/), "#ffffff"],
    ["note data", bgOf(/\.note\[data-kind=data\]\{background:(#[0-9a-f]{6})/), "#ffffff"],
    ["note win", bgOf(/\.note\[data-kind=win\]\{background:(#[0-9a-f]{6})/), "#ffffff"],
    ["note promo", "#16233f", "#ffffff"], // var(--ink)
    ["note button", "#ffffff", "#16233f"]
  ];
  for (const [name, bg, fg] of cases)
    assert.ok(contrast(bg, fg) >= 4.5, `${name}: ${fg} on ${bg} is ${contrast(bg, fg).toFixed(2)}:1, below AA 4.5:1`);
  assert.match(css, /\.alert\{[^}]*font-weight:600/);
  assert.match(css, /\.note button\{[^}]*background:#fff[^}]*color:var\(--ink\)/);
});

test("showAlert tags severity class and SOS announces assertively", () => {
  const mk = () => {
    const el = { className: "", dataset: {}, innerHTML: "", attrs: {}, contains: () => false, remove() {},
      setAttribute(k, v) { this.attrs[k] = v; } };
    const box = { children: [], prepend() {}, lastChild: { remove() {} } };
    const sandbox = {
      document: { hidden: false, createElement: () => el },
      $: () => box, esc: s => s, t: k => k,
      alertWording: () => "plane", lookLine: () => "",
      ctxOf: () => ({}), alertCtxByHex: new Map(),
      saveRecent: () => {}, beep: () => {}, speak: () => {},
      DEMO: true, S: {}, setTimeout: () => 0
    };
    const start = app.indexOf("function showAlert(");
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
  const speechSynthesis = {
    getVoices: () => [], speak: u => rec.spoken.push(u.text),
    cancel: () => rec.cancels++
  };
  const sandbox = {
    S: { sound: true, voice: true, lang: "en" }, actx, speechSynthesis,
    window: { speechSynthesis }, document: { hidden: false },
    SpeechSynthesisUtterance: class { constructor(text) { this.text = text; } },
    addEventListener: () => {}, spokenAlert: () => "plane overhead"
  };
  const seg = (from, to) => app.slice(app.indexOf(from), app.indexOf(to, app.indexOf(from)));
  const code = seg("const beepNodes", "// הקראה קולית") +
    seg("function sayText(", "// soon") +
    seg("function speak(", "const canNotify") +
    "\n({ beep, stopAlertSound, speak });";
  return { rec, ...vm.runInNewContext(code, sandbox) };
}

test("handling an alert stops beep and speech immediately, future alerts still sound", () => {
  const { rec, beep, stopAlertSound, speak } = soundSandbox();
  beep(); speak({}, "now", false);
  assert.equal(rec.osc.length, 1);
  assert.deepEqual(rec.spoken, ["plane overhead"]);
  stopAlertSound();
  assert.equal(rec.cancels, 1, "speechSynthesis.cancel on handling");
  const g = rec.gains[0].gain;
  assert.ok(g.cancels >= 1 && g.ramps.some(([v, t]) => v === 0 && t <= 10.01),
    "gain ramped to 0 within 10ms");
  assert.ok(rec.osc[0].stops.some(t => t <= 10.02), "oscillator stopped immediately");
  // התראה עתידית לא בוטלה: מצלצלת ומדברת שוב, וגם היא נעצרת בטיפול
  beep(); speak({}, "now", false);
  assert.equal(rec.osc.length, 2);
  assert.equal(rec.spoken.length, 2);
  stopAlertSound();
  assert.equal(rec.cancels, 2);
  assert.ok(rec.osc[1].stops.some(t => t <= 10.02));
});

test("every handling path stops the sound; alert tap still opens the plane with its reason", () => {
  assert.match(app, /\$\("alerts"\)\.addEventListener\("click", e => \{\n  const b = e\.target\.closest\("\.alert"\); if \(!b\) return;\n  stopAlertSound\(\);/);
  assert.match(app, /pick\(b\.dataset\.hex, alertCtxByHex\.get\(b\.dataset\.hex\)\); b\.remove\(\);/,
    "alert-main still picks the plane with the alert context (why you were alerted)");
  assert.match(app, /function pick\(hex, ctx\) \{\n  stopAlertSound\(\);/);
  assert.match(app, /\$\("note"\)\.addEventListener\("click", e => \{ stopAlertSound\(\);/);
  assert.match(app, /else if \(\$\("alerts"\)\.firstChild\) \{ stopAlertSound\(\); \$\("alerts"\)\.firstChild\.remove\(\); \}/);
  assert.match(app, /else if \(!\$\("note"\)\.hidden\) \{ stopAlertSound\(\); \$\("note"\)\.hidden = true; \}/);
  assert.match(app, /\$\("update-dismiss"\)\.addEventListener\("click", \(\) => \{ stopAlertSound\(\);/);
  assert.match(app, /\(id === "sound" && !S\.sound\) \|\| \(id === "voice" && !S\.voice\)\) stopAlertSound\(\);/);
  assert.match(more, /\$\("whatsnew-ok"\)\.addEventListener\("click", \(\) => \{\n  stopAlertSound\(\);/);
  // הקראה חדשה לא קוטעת קודמת; cancel רק בטיפול
  assert.equal((app.match(/speechSynthesis\.cancel\(\)/g) || []).length, 1);
});

test("celebration toasts are 'win' kind and data failures cannot override them", () => {
  assert.match(app, /note\(t\("albumNew"[\s\S]*?\), false, "win"\)/);
  assert.match(ideas, /note\(tx\("passportNew"[\s\S]*?\), false, "win"\)/);
  assert.match(ideas2, /note\(tx\("chWin"[\s\S]*?\), false, "win"\)/);
  assert.match(ideas2, /note\(tx\("pkLanded"[^)]*\), false, "win"\)/);
  assert.match(app, /\$\("note"\)\.dataset\.kind = kind;/);
  assert.match(app, /kind === "data" && \(noteKind === "explain" \|\| noteKind === "win"\)/);
});
