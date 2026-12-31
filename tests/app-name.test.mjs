// MKT-35a: החלפת שם היא פעולה אחת, ואחריה השם הקודם לא נשאר בשום מקום שהמשתמש רואה
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { NAME, rename, files } from "../scripts/app-name.mjs";
const read = f => readFileSync(new URL("../" + f, import.meta.url), "utf8"), TO = { he: "קקקק ככככ", en: "Qqqq Zzzz" };

test("כל המקומות שמציגים שם נמצאים ברשימה ומתחלפים", () => {
  const list = files();
  for (const f of ["index.html", "manifest.webmanifest", "app.js", "more.js", "privacy.html", "terms.html", "terms.js", "sources.html", "ideas2.js", "ideas6.js", "lib/pushhub.mjs"]) {
    assert.ok(list.includes(f), f); const was = read(f), now = rename(was, NAME, TO);
    assert.notEqual(now, was, f + " מציג את השם שב-app-name.json"); assert.ok(!now.includes(NAME.he) && !now.includes(NAME.en), f);
  }
});
test("אחרי החלפה המניפסט תקין, הקוד נטען, והכתובות והמפתחות השמורים לא השתנו", () => {
  const m = JSON.parse(rename(read("manifest.webmanifest"), NAME, TO)); assert.match(m.name, /Qqqq Zzzz/); assert.equal(m.short_name, TO.en);
  for (const f of ["app.js", "more.js", "ideas2.js", "ideas6.js", "terms.js"]) {
    const now = rename(read(f), NAME, TO); new vm.Script(now, { filename: f });
    for (const re of [/sky-above/g, /sky-settings/g]) assert.equal((now.match(re) || []).length, (read(f).match(re) || []).length, f);
  }
});
test("שם כמעט זהה בכתיב אחר לא מסתתר מחוץ לרשימה", () => {
  const near = new RegExp(NAME.en.replace(" ", "[\\s_\\u00a0]+"), "gi"), odd = [];
  for (const f of files().filter(f => !f.startsWith("tests/"))) for (const m of read(f).matchAll(near)) if (m[0] !== NAME.en) odd.push(f + ": " + m[0]);
  assert.deepEqual(odd, []);
});
