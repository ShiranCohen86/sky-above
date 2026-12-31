// הודעות מעל הקרדיט, חלון עם כותרת קבועה, והסבר על מחיקה ליד הכפתור
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = f => readFileSync(new URL("../" + f, import.meta.url), "utf8"), css = read("ui8.css"), ui8 = read("ui8.js"), app = read("app.js");
test("the message and the update bar sit above the map credit, and the update text is readable", () => {
  assert.match(css, /#note\{top:auto;bottom:calc\([^}]*var\(--credh,0px\)[^}]*var\(--updh,0px\)\)\}/); assert.match(css, /#update-bar\{top:auto;bottom:calc\([^}]*var\(--credh,0px\)\);color:var\(--ink\)\}/);
  const a = ui8.indexOf('  if (typeof ResizeObserver === "function" && $("credit"))'), line = ui8.slice(a, ui8.indexOf("\n", a)), set = {}, credit = { offsetHeight: 56 }; let cb;
  new Function("ResizeObserver", "$", "document", line)(class { constructor(f) { cb = f; } observe(e) { assert.equal(e, credit); } }, () => credit, { body: { style: { setProperty: (k, v) => { set[k] = v; } } } });
  cb(); assert.equal(set["--credh"], "60px"); credit.offsetHeight = 0; cb(); assert.equal(set["--credh"], "0px", "no gap on a screen without a map");
});
test("the close button of a list stays in a header of its own, not over the rows", () => {
  assert.match(css, /:is\(#nearlist,#alerts-sheet,#album-sheet\)>h2\{position:sticky;top:0;[^}]*min-height:72px;[^}]*padding-inline-end:60px;background:var\(--solid\)\}/); assert.match(css, /:is\(#nearlist,#alerts-sheet,#album-sheet\)>\.x\{position:sticky;/);
});
test("what a deletion leaves behind is said in plain words with a link, in both languages, and matches the privacy page", () => {
  const TX = new Function("return " + ui8.slice(ui8.indexOf("const TX = {") + 11, ui8.indexOf("\n  };", ui8.indexOf("const TX = {")) + 4))();
  assert.match(TX.he.delWhat, /עותק גיבוי.*נשאר אצלו.*ק"מ/); assert.match(TX.en.delWhat, /backup.*stays with them.*1 km/); assert.match(read("privacy.js"), /המיקום מעוגל לכ-1 ק"מ/);
  assert.match(TX.he.delWhat, /תגובות ונתוני שימוש.*בתאריך שלהם/); assert.match(TX.en.delWhat, /feedback and usage data go only on their own date/i); assert.match(read("privacy.js"), /תגובות ונתוני שימוש לא מחוברים אליך, ולכן נמחקים רק בתאריך שלהם/);
  assert.match(read("more.js"), /rounded area, to show planes[^]*אזור מעוגל, כדי להראות מטוסים/);
  const a = ui8.indexOf("  const drawDelete ="), el = { removeAttribute: k => { el.gone = k; } };
  new Function("safe", "$", "document", "esc", "tx", "addEventListener", ui8.slice(a, ui8.indexOf("\n", ui8.indexOf("  drawDelete();", a))))(f => f, () => null, { querySelector: () => el }, s => s, k => TX.he[k], () => {});
  assert.match(el.innerHTML, /href="privacy\.html"/); assert.equal(el.gone, "data-i18n", "a language change does not bring the short text back");
  assert.match(read("more.js"), /priv\.hidden = step !== 1;[^\n]*Privacy<\/a>[^\n]*פרטיות<\/a>/);
});
test("the page remembers a real touch and the address it was opened with", () => {
  const line = app.split("\n").find(l => l.startsWith("let acted,hash0")), g = {}; const r = new Function("location", "g", "with (g) {" + line + "return { get acted() { return acted; }, hash0, onclick, onkeydown, onpointerdown }; }")({ hash: "#kid" }, { onclick: null, onkeydown: null, onpointerdown: null });
  assert.equal(r.hash0, "#kid"); r.onclick({ isTrusted: false }); assert.ok(!r.acted); r.onpointerdown({ isTrusted: true }); assert.ok(r.acted);
});
test("a row reached with the keyboard is not under the fixed header, and in Now the update bar leaves the card alone", () => {
  const pad = +css.match(/:is\(#nearlist,#alerts-sheet,#album-sheet\)\{padding-top:0;scroll-padding-top:(\d+)px\}/)[1], head = +css.match(/>h2\{position:sticky;[^}]*min-height:(\d+)px/)[1]; assert.ok(pad >= head);
  assert.match(read("now.js"), /body\.now-on:not\(:has\(\.sheet:not\(\[hidden\]\)\)\) #update-bar\{top:calc\(104px [^}]*var\(--noteh,0px\)\);bottom:auto\}/);
  assert.match(read("now.js"), /:has\(#demo-bar:not\(\[hidden\]\)\)[^{]*#update-bar\{top:calc\(168px /, "below the demo bar");
  assert.match(read("more.js"), /@media\(max-height:700px\)\{\.welcome:has\(#welcome-priv:not\(\[hidden\]\)\) \.welcome-logo\{display:none\}\}/, "the town field is not under the sticky buttons");
});
test("the share button and the usage switch find their place by the settings link, not by the first privacy link on the page", () => {
  assert.match(read("index.html"), /<a href="privacy\.html" data-i18n="privacyLink">/);
  for (const f of ["ideas2.js", "usage.js"]) { assert.match(read(f), /querySelector\('\[data-i18n="privacyLink"\]'\)\?\.closest\("p"\)/, f); assert.doesNotMatch(read(f), /querySelector\('a\[href="privacy\.html"\]'\)/, f); }
});
