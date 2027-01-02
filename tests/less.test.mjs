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
  assert.deepEqual([...ids].sort(), ["fly", "go", "kids", "my", "tlv"]);
  assert.ok(!it.some(i => i[1] === "labs"), "אין מעבדה");
  const before = ITEMS(), sel = k => before.find(i => i[0] === k)[2];
  for (const k of ["departs", "pickup"]) assert.ok(Object.values(L.INSIDE).flat().includes(sel(k)), k);
  for (const host of Object.keys(L.INSIDE)) assert.ok(it.some(i => i[2] === host), host);
  for (const k of ["sky4", "day", "week", "records"]) assert.ok(!Object.values(L.INSIDE).flat().includes(sel(k)), k + " כבוי");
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
test("SCAN-F: הסיכום אומר בדיוק מה שהמתגים מראים, וקבוצה חלקית כתובה כחלקית", () => {
  const name = id => "<" + id + ">", grp = k => k === "only" || k === "all" ? k : "[" + k + "]", sum = on => L.summaryOf(on, name, grp);
  assert.equal(sum([]), ""); assert.equal(sum(["sos", "over", "fighter", "heli"]), "<over>, <sos>, [mil] (only <fighter>), [heli]");
  assert.equal(sum(cats), "all"); assert.notEqual(sum(cats.slice(1)), "all");
  // כל צירוף: כל מה שדלוק מופיע, וכל מה שכבוי לא
  for (let seed = 1; seed < 400; seed++) {
    const on = cats.filter((_, i) => seed * 2654435761 >>> (i + 3) & 1), s = sum(on);
    for (const [k, ids] of L.GROUPS) { const st = L.groupState(on, ids); assert.equal(s.includes(`[${k}]`), st !== "off"); assert.equal(s.includes(`[${k}] (only`), st === "part"); if (st === "part") for (const i of ids) assert.equal(s.includes(name(i)), on.includes(i)); }
    for (const i of [...L.TOP, ...L.MORE]) assert.equal(s.includes(name(i)), on.includes(i));
  }
});
test("SCAN-G: למתג של קבוצה יש שטח מגע של 48 פיקסלים, לא רק למתג עצמו", () => {
  assert.match(read("less.js"), /\.less-g label\{[^}]*min-height:48px/); assert.match(read("less.js"), /\.less-o\{[^}]*min-height:48px/);
});
test("SCAN-107: לאוסף נשארים הלוח, הטיסה שלי, מצב ילדים ו\"לצאת עכשיו\"; השאר כבויים במקום אחד, והודעת המדבקה לא מפנה לאלבום", () => {
  assert.deepEqual([...L.LATER].sort(), ["album", "iss", "noise", "replay", "year"]);
  assert.match(read("less.js"), /!document\.documentElement\.classList\.contains\("u8-kid"\) && String\(text\)\.startsWith\(t\("albumNew"/);
});
test("SCAN-107: ההודעה השבועית שותקת גם כשיש תור הודעות, וקישור ישן לא פותח כלי כבוי", () => {
  const w = read("ideas6.js"), fn = w.slice(w.indexOf("function weeklyNote()"), w.indexOf("let heatMap"));
  for (const off of [true, false]) {
    const said = [], g = { window: { skyNoteOnce: t => said.push(t), skyLess: off ? L : undefined }, Date: class extends Date { getDay() { return 0; } }, day: () => "d", IS: () => ({}), DEMO: false, weekStats: () => ({ n: 8, c: 2 }), tx: k => k, setIS() {} };
    vm.runInNewContext(fn + ";weeklyNote()", g); assert.equal(said.length, off ? 0 : 1);
  }
  const s = read("ideas7.js"), sc = s.slice(s.indexOf("function shortcut()"), s.indexOf("const css = ", s.indexOf("function shortcut()")));
  for (const h of ["iss", "replay", "year", "skytoday"]) {
    let opened = 0; const f = () => opened++, g = { window: { skyLess: L }, location: { hash: "#" + h }, wallEl: null, wall() {}, iss: f, replay: f, yearView: f, skyToday: f, history: { replaceState() {} } };
    vm.runInNewContext(sc + ";shortcut()", g); assert.equal(opened, 0, h);
  }
});
test("MUSE-37: סינון פעיל מסומן על הכפתור, המונה מתעדכן באותה לחיצה, וכשהכול מוסתר אומרים זאת ומקשרים להתראות", () => {
  assert.match(read("app.js"), /if \(id === "colorByType" \|\| id === "only"\) tick\(\);/);
  const src = read("less.js"), fn = src.slice(src.indexOf("  function filter() {"), src.indexOf("  // התווית במפה בעברית"));
  for (const only of [false, true]) {
    const els = {}, mk = id => { const c = new Set(), a = {}; return els[id] = { id, textContent: "", hidden: false, classList: { toggle: (k, v) => v ? c.add(k) : c.delete(k), contains: k => c.has(k) }, getAttribute: k => a[k], setAttribute: (k, v) => a[k] = v, addEventListener(e, f) { this.click = f; }, insertAdjacentHTML(_, h) { mk(h.match(/id="([^"]+)"/)[1]).hidden = / hidden>/.test(h); } }; };
    const chips = mk("u8-chips"); chips.querySelector = () => null; mk("less-f"); mk("less-only"); mk("data-live"); chips.addEventListener = () => {}; let went = 0, opened = 0, focused = 0;
    mk("nav-settings").click = () => went++; const sum = { scrollIntoView() {}, focus: () => focused++ }; mk("cats").closest = () => ({ querySelector: () => sum, parentElement: { closest: () => null }, set open(v) { opened += v; } });
    const g = { setTimeout: f => f(), $: id => els[id], S: { only }, planes: new Map([["a", { km: 5, hot: false }]]), tx: k => k, document: {} };
    vm.runInNewContext(fn + ";filter()", g);
    assert.equal(els["less-f"].classList.contains("less-on"), only); assert.equal(els["less-f"].getAttribute("aria-label"), only ? "filter, fActive" : "filter");
    assert.equal(!!els["less-none"] && !els["less-none"].hidden, only); if (only) { assert.equal(els["data-live"].textContent, "noneShown"); els["less-none"].click(); assert.deepEqual([went, opened, focused], [1, 1, 1]); }
  }
});
test("MUSE-38: סגירה של בקשת המיקום נשמרת כדילוג, ולא מציגים יחד אותה ואת \"ההתראות לא פעילות\"", () => {
  const app = read("app.js"), i = app.indexOf("hideNote=()=>"), hide = app.slice(i, app.indexOf("\n", i)).replace(/[,;]\s*$/, "");
  for (const asking of [true, false]) {
    const said = []; const g = { $: () => ({ querySelector: () => asking ? {} : null }), recordPerm: (...a) => said.push(a.join()), dropTop() {} };
    vm.runInNewContext("let " + hide.split(";")[0] + ";hideNote()", g); assert.deepEqual(said, asking ? ["loc,skipped"] : []);
  }
  assert.match(app, /e\.target\.id=""; hideNote\(\); locate\(true\)/, "מי שלחץ להפעיל לא נרשם כמי שדילג");
  assert.match(app, /err\?\.code==1&&recordPerm\("loc","denied"\)/, "מי שסירב לדפדפן לא נשאל שוב");
  const kept = vm.runInNewContext(app.slice(app.indexOf("const permAnswers"), app.indexOf("function welcomeGate")) + ';recordPerm("loc","skipped"); recordPerm("loc","granted")', { store: (m => ({ get: (k, d) => m[k] ?? d, set: (k, v) => m[k] = v }))({}) });
  assert.equal(kept.loc, "granted", "הפעלה אחרי דילוג עדיין נרשמת");
  assert.equal(vm.runInNewContext(app.slice(app.indexOf("const permAnswers"), app.indexOf("function welcomeGate")) + ';recordPerm("loc","skipped"); recordPerm("loc","denied")', { store: (m => ({ get: (k, d) => m[k] ?? d, set: (k, v) => m[k] = v }))({}) }).loc, "denied", "סירוב אחרי לחיצה על הכפתור נרשם");
  assert.match(read("less.js"), /#loc-btn\) #inactive\{display:none\}/);
});
test("SCAN-51: שורות המפה יורדות בגובה הבאנרים, וחוזרות כשאין", () => {
  const src = read("less.js"), i = src.indexOf('  const banners = $("alerts");'), code = src.slice(i, src.indexOf("  function news() {", i));
  let cb; const set = [], el = { offsetHeight: 86 };
  vm.runInNewContext(code, { $: () => el, window: { ResizeObserver: 1 }, ResizeObserver: class { constructor(f) { cb = f; } observe() {} }, document: { documentElement: { style: { setProperty: (k, v) => set.push(k + "=" + v) } } } });
  cb(); el.offsetHeight = 0; cb(); assert.deepEqual(set, ["--alh=90px", "--alh=0px"]);
  assert.match(src, /:is\(\.hud\.top-start,\.hud\.top-end\)\{margin-top:var\(--alh,0px\)\}/);
});
