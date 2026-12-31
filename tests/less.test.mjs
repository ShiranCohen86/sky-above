// MKT-33: פחות כלים על המסך, בלי לאבד נתונים ובלי לאבד סוג התראה
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
const read = f => readFileSync(new URL("../" + f, import.meta.url), "utf8");
const sb = { console }; sb.window = sb; vm.createContext(sb); vm.runInContext(read("less.js"), sb); const L = sb.skyLess, plain = x => JSON.parse(JSON.stringify(x));
const cats = (() => { const g = { console }; g.window = g; g.globalThis = g; vm.createContext(g); vm.runInContext(read("data.js"), g); vm.runInContext(read("cats.js"), g); return g.CATS.map(c => c.id); })();
const ui8 = read("ui8.js"), a = ui8.indexOf("const ITEMS = "), ITEMS = () => vm.runInNewContext("(" + ui8.slice(a + 14, ui8.indexOf("\n  ];", a) + 4) + ")", { S: { flights: [] }, issSoon() {}, flySeason() {}, rescueUp() {} });

test("כל סוג התראה נשאר נגיש, במקום אחד בלבד", () => {
  const all = [...L.TOP, ...L.MORE, ...L.GROUPS.flatMap(g => g[1])];
  assert.deepEqual([...all].sort(), [...cats].sort()); assert.equal(L.GROUPS.length, 5);
});
test("קבוצה דולקת ונכבית כולה, ולא נוגעת בשאר הבחירות", () => {
  const big = L.GROUPS.find(g => g[0] === "big")[1], on = ["over", "wide", "heli"];
  assert.equal(L.groupState(on, big), "part"); assert.equal(L.groupState(["over"], big), "off");
  const more = L.groupSet(on, big, true); assert.equal(L.groupState(more, big), "on"); assert.equal(new Set(more).size, more.length);
  assert.deepEqual(plain(L.groupSet(more, big, false)), ["over", "heli"]);
});
test("הקשה על קבוצה חלקית משלימה אותה ולא מוחקת את הבחירה", () => {
  const mil = ["fighter", "mil"]; assert.equal(L.groupWant(["fighter"], mil), true); assert.equal(L.groupWant([], mil), true); assert.equal(L.groupWant(mil, mil), false);
});
test("מי שנמצא בקבוצת חברים עדיין מגיע אליה, כדי לצאת", () => {
  const a = ITEMS(), b = ITEMS(); L.items(a, true); L.items(b, false); assert.ok(a.some(i => i[0] === "grp")); assert.ok(!b.some(i => i[0] === "grp"));
});
test("מה שיצא מהאוסף יצא, ומה שאוחד נמצא בתוך כלי אחר", () => {
  const it = ITEMS(); L.items(it); const ids = it.map(i => i[0]);
  assert.deepEqual([...ids].sort(), ["album", "fly", "go", "iss", "kids", "my", "noise", "replay", "tlv", "year"]);
  assert.ok(!it.some(i => i[1] === "labs"), "אין מעבדה");
  const before = ITEMS(), sel = k => before.find(i => i[0] === k)[2];
  for (const k of ["sky4", "departs", "day", "pickup", "records", "week"]) assert.ok(Object.values(L.INSIDE).flat().includes(sel(k)), k);
  for (const host of Object.keys(L.INSIDE)) assert.ok(it.some(i => i[2] === host), host);
});
test("הודעת הישג מחכה עד שהמשתמש עשה משהו, ושאר ההודעות לא", () => {
  assert.equal(L.noteOk("win", false, false), false); assert.equal(L.noteOk("win", true, false), true);
  assert.equal(L.noteOk("win", false, true), true, "מחכים לטיסה בשדה"); for (const k of ["explain", "data", undefined]) assert.equal(L.noteOk(k, false, false), true);
});
test("הקובץ נטען רק עם העיצוב החדש, לא מוחק נתונים, ולכל טקסט יש שתי שפות", () => {
  const src = read("less.js"); for (const f of ["app.js", "index.html", "ui8.js"]) assert.ok(!read(f).includes("less.js"), f);
  assert.doesNotMatch(src, /removeItem|store\.set|setIS|setU\(/);
  const i = src.indexOf("const TX = ") + 11, TX = vm.runInNewContext("(" + src.slice(i, src.indexOf("\n  };", i) + 4) + ")");
  assert.deepEqual(Object.keys(TX.he).sort(), Object.keys(TX.en).sort());
});
