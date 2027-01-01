// SCAN-26, 27, 29, 77: הרישיון של הנתונים בתנאים ובתשובה, שורת הקישורים בהגדרות, וגיל המיקום של המטוס עצמו
import { test } from "node:test"; import assert from "node:assert/strict"; import { readFileSync } from "node:fs"; import vm from "node:vm";
import { handleApi, clearApiMemCache } from "../lib/api.mjs";
const read = f => readFileSync(new URL("../" + f, import.meta.url), "utf8"), ui8 = read("ui8.js");
const LIC = "https://creativecommons.org/licenses/by-sa/4.0/";
test("SCAN-26: the terms name the data licence with a link and add no limit on it", () => {
  for (const lang of ["he", "en"]) {
    const els = {}, doc = { documentElement: { lang }, getElementById: id => els[id] ||= {}, querySelector: () => ({ setAttribute() {} }) };
    vm.runInNewContext(read("terms.js"), { document: doc });
    assert.ok(els.body.innerHTML.includes(`<a href="${LIC}">CC BY-SA 4.0</a>`), lang);
    assert.doesNotMatch(els.body.innerHTML, /להפיץ מחדש|redistribute/);
  }
});
test("SCAN-27: the plane answer carries the source and the licence", async () => {
  clearApiMemCache();
  const one = async () => ({ ac: [], sources: ["FlyItalyADSB"], failed: [], calls: 0, now: Date.now(), age: 0 });
  const body = await (await handleApi(new Request("https://x.test/api/planes?lat=32.08&lon=34.78"), {}, { one })).json();
  assert.match(body.attribution, /FlyItalyADSB.*flyitalyadsb\.com/); assert.ok(body.license.includes(LIC));
});
test("SCAN-29: a settings line with links is not hidden as the continuation of an explanation", () => {
  const a = ui8.indexOf('for (const el of document.querySelectorAll("#settings .hint:not(#u8-low-set)"))'), src = ui8.slice(a, ui8.indexOf('for (const el of document.querySelectorAll("#settings .hint")) {', a));
  const el = link => { const added = [], cl = { contains: c => c === "hint", add: c => added.push(c) }; return { added, classList: { contains: () => false, add: c => added.push(c) }, querySelector: () => link, previousElementSibling: { classList: cl } }; };
  const links = el({}), text = el(null);
  vm.runInNewContext(src, { document: { querySelectorAll: () => [links, text] } });
  assert.deepEqual([links.added, text.added], [[], ["hint-cont"]]);
});
test("SCAN-77: the card says how old this plane's position is, and marks it after 30 seconds", () => {
  const a = ui8.indexOf('let pa = sh.querySelector(".live .u8-posage")'), src = ui8.slice(a, ui8.indexOf("\n", ui8.indexOf('pa.classList.toggle("old"', a)));
  const at = s => { const cls = {}, pa = { classList: { toggle: (c, v) => { cls[c] = v; } } }; vm.runInNewContext(src, { sh: { querySelector: () => pa }, p: { t0: 1e6 - s * 1000 }, Date: { now: () => 1e6 }, tx: (k, v) => k + " " + v.s }); return [pa.textContent, cls.old]; };
  assert.deepEqual(at(7), ["posAge 7", false]); assert.deepEqual(at(31), ["posOld 31", true]);
  assert.match(ui8, /posOld: "מיקום ישן: מלפני \{s\} שניות"/);
});
