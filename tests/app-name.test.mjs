// MKT-35a: החלפת שם היא פעולה אחת, ואחריה השם הקודם לא נשאר בשום מקום שהמשתמש רואה
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { NAME, rename, files, problem, BY_HAND } from "../scripts/app-name.mjs";
const read = f => readFileSync(new URL("../" + f, import.meta.url), "utf8"), TO = { he: "קקקק ככככ", en: "Qqqq Zzzz" };

test("כל המקומות שמציגים שם נמצאים ברשימה ומתחלפים", () => {
  const list = files();
  for (const f of ["index.html", "manifest.webmanifest", "app.js", "more.js", "privacy.html", "terms.html", "terms.js", "sources.html", "ideas2.js", "ideas6.js", "lib/pushhub.mjs", "README.md"]) {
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
  if (!NAME.en.includes(" ")) return; // מילה אחת יכולה להופיע בקוד גם במשמעות רגילה
  const near = new RegExp(NAME.en.split(" ").map(w => w.replace(/[.*+?^()|[\]]/g, "\\$&")).join("[\\s_\\u00a0]+"), "gi"), odd = [];
  for (const f of files().filter(f => !f.startsWith("tests/"))) for (const m of read(f).matchAll(near)) if (m[0] !== NAME.en) odd.push(f + ": " + m[0]);
  assert.deepEqual(odd, []);
});
test("שם שישבור את ההחלפה הבאה נדחה, ושם תקין מתקבל", () => {
  const T = ["const overhead = 1"], bad = (he, en) => !!problem({ he, en }, T);
  assert.deepEqual([bad("Skyly", "Skyly"), bad("מעל", "overhead"), bad("", "A"), bad("א<", "A"), bad("שם חדש", "New Name"), bad(NAME.he, NAME.en)], [true, true, true, true, false, false]);
});
test("התמונות שהשם מצויר בהן והפקודה מזכירה לעדכן קיימות", () => { for (const f of BY_HAND) assert.ok(readFileSync(new URL("../" + f, import.meta.url)).length > 0, f); });
