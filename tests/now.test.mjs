// MKT-31: מסך "עכשיו". בודקים את ההחלטות: איזה מטוס מוצג, איפה הוא בשמיים, איזה מצב מוצג, ומתי תזכורת נגמרת.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
const read = f => readFileSync(new URL("../" + f, import.meta.url), "utf8");
const load = () => { const sb = { console, Math, OVER_KM: 3, HEX_MAX: 10 }; sb.window = sb; vm.createContext(sb); vm.runInContext(read("now.js"), sb); return sb.skyNow; };
const N = load(), plain = x => JSON.parse(JSON.stringify(x));
const plane = o => ({ hex: "a00001", stale: false, motionKnown: true, km: 20, bearing: 270, altM: 6000, cpaT: 120, cpaKm: 1, ...o });

test("הכרטיס: מי שמעליך עכשיו, אחריו מי שיגיע ראשון, ואם אף אחד לא עובר, הקרוב ביותר", () => {
  const over = plane({ hex: "over", km: 2, cpaT: -5 }), soon = plane({ hex: "soon", cpaT: 100 }), later = plane({ hex: "late", cpaT: 400, km: 8 }), by = plane({ hex: "by", km: 15, cpaKm: 12 });
  const got = (...l) => { const c = N.choose(l); return c && [c.p.hex, c.kind]; };
  assert.deepEqual(got(later, by, soon, over), ["over", "over"]);
  assert.deepEqual(got(later, by, soon), ["soon", "next"]);
  assert.deepEqual(got(by, plane({ hex: "far", km: 40, cpaKm: 30 })), ["by", "near"]);
  assert.equal(got(), null);
});
test("הכרטיס לא מציג מטוס ישן, מטוס בלי תנועה ידועה כ\"בדרך\", או מטוס שאי אפשר לראות", () => {
  assert.equal(N.choose([plane({ stale: true })]), null);
  assert.equal(N.choose([plane({ motionKnown: false })]).kind, "near");
  assert.equal(N.choose([plane({ km: 55, altM: 500, cpaKm: 50 })]), null, "צמוד לאופק");
  assert.equal(N.choose([plane({ km: 80, altM: 11000, cpaKm: 50 })]), null, "רחוק מדי");
});
test("מטוס שנבחר בשמיים נשאר בכרטיס, גם כשאחר יגיע לפניו", () => {
  const c = N.choose([plane({ hex: "first", cpaT: 60 }), plane({ hex: "mine", cpaKm: 9 })], "mine");
  assert.deepEqual([c.p.hex, c.kind], ["mine", "picked"]);
});
test("המקום על המסך הוא הכיוון והגובה האמיתיים, גם סביב הצפון", () => {
  const w = N.project(270, 20, 270); assert.equal(w.x, 50);
  assert.ok(N.project(300, 20, 270).x > 50 && N.project(240, 20, 270).x < 50, "כשמסתכלים מערבה, צפון מימין");
  assert.ok(N.project(270, 60, 270).y < w.y, "גבוה יותר בשמיים, גבוה יותר במסך");
  assert.ok(Math.abs(N.project(10, 20, 350).x - N.project(290, 20, 270).x) < 1e-9, "20 מעלות ימינה הן אותו דבר מעבר לצפון");
  assert.equal(N.project(90, 20, 270), null, "מאחורי הגב לא מצויר");
});
test("המבט לא קופץ: מתחלף רק כשהמטוס כבר בצד", () => {
  assert.equal(N.centreFor(262, null), 270); assert.equal(N.centreFor(300, 270), 270);
  assert.equal(N.centreFor(318, 270), 315); assert.equal(N.centreFor(350, null), 0);
});
test("כל מצב מקבל מסך: בלי מיקום, טעינה, בלי חיבור, ונתונים ישנים", () => {
  const s = o => N.stateOf({ demo: false, loc: true, at: 1e6, now: 1e6 + 5000, online: true, fails: 0, ...o });
  assert.equal(s(), "ok"); assert.equal(s({ loc: false }), "loc"); assert.equal(s({ loc: false, demo: true }), "ok");
  assert.equal(s({ at: 0 }), "load"); assert.equal(s({ at: 0, fails: 2 }), "off"); assert.equal(s({ at: 0, online: false }), "off");
  assert.equal(s({ now: 1e6 + 300000 }), "load", "נתון ישן בלי תקלה: הבקשה בדרך, זה לא חוסר חיבור");
  for (const o of [{ fails: 1 }, { online: false }]) assert.equal(s({ now: 1e6 + 90000, ...o }), "off", "מטוסים מלפני דקה וחצי כבר לא במקום הזה");
});
test("השמיים לפי השמש: יום, דמדומים ולילה", () => assert.deepEqual([40, 2, -3, -20].map(N.skyOf), ["day", "dusk", "dusk", "night"]));
test("תזכורת: אחת בכל פעם, נמחקת אחרי שהמטוס עבר, ולא נוגעת בהתראות קבועות", () => {
  const fixed = { h: "fix001", n: "קבוע" }, a = N.remindFor([fixed], null, plane({ hex: "aaaaaa" }), "A", 1000);
  assert.deepEqual(plain(a.list), [fixed, { h: "aaaaaa", n: "A" }]); assert.equal(a.rem.till, 1000 + 720000);
  const b = N.remindFor(a.list, a.rem, plane({ hex: "bbbbbb" }), "B", 1000);
  assert.deepEqual(plain(b.list).map(w => w.h), ["fix001", "bbbbbb"]);
  assert.equal(N.remindOver(b.list, b.rem, b.rem.till - 1), null, "עוד לא עבר");
  assert.deepEqual(plain(N.remindOver(b.list, b.rem, b.rem.till)), { list: [fixed], rem: null });
  const off = N.remindFor(b.list, b.rem, plane({ hex: "bbbbbb" }), "B", 1000); assert.deepEqual(plain(off), { list: [fixed], rem: null, on: false });
  const full = Array.from({ length: 10 }, (_, i) => ({ h: "f0000" + i, n: "" })); assert.equal(N.remindFor(full, null, plane(), "A", 0), null);
});
test("מטוס קרוב נמוך מאוד או בלי גובה ידוע הוא \"מעליך\", ומטוס על הקרקע או לא אמין לא", () => {
  assert.equal(N.choose([plane({ km: 1.2, altM: null })]).kind, "over"); assert.equal(N.choose([plane({ km: 2.07, altM: 122 })]).kind, "over");
  for (const o of [{ gnd: true }, { suspect: true }]) assert.notEqual(N.choose([plane({ km: .7, altM: 450, ...o })])?.kind, "over");
});
test("לשונית שנייה לא מוחקת תזכורת, ומעקב קבוע לא נמחק מהכפתור", () => {
  const rem = { h: "aaaaaa", till: 5000 }; assert.equal(N.remindOver([], rem, 4000), null); assert.equal(N.remindOver([], rem, 6000), null, "הלשונית שביקשה עוד צריכה אותה");
  assert.equal(N.remindOver([], rem, 5000 + 600000).rem, null);
  const fixed = [{ h: "a00001", n: "קבוע" }], r = N.remindFor(fixed, null, plane(), "A", 0); assert.deepEqual(plain(r.list), fixed); assert.equal(r.on, true);
});
test("המסך נטען רק כשהעיצוב החדש דלוק, ולכל טקסט יש עברית ואנגלית", () => {
  const src = read("now.js"), TX = vm.runInNewContext("(" + src.slice(src.indexOf("const TX = ") + 11, src.indexOf("\n  };", src.indexOf("const TX = ")) + 4) + ")");
  assert.deepEqual(Object.keys(TX.he).sort(), Object.keys(TX.en).sort());
  for (const k of Object.keys(TX.he)) assert.deepEqual((TX.he[k].match(/\{\w+\}/g) || []).sort(), (TX.en[k].match(/\{\w+\}/g) || []).sort(), k);
  assert.doesNotMatch(read("index.html"), /now\.js/); assert.doesNotMatch(read("app.js"), /now\.js/);
});

test("האוסף שלי: מה שאספת קודם, מרכז הילדים בתוכו, ואף כלי לא נעלם", () => {
  const u8 = read("ui8.js"), grab = (a, z) => u8.slice(u8.indexOf(a) + a.length, u8.indexOf(z, u8.indexOf(a)) + z.length - 1);
  const g = { S: { flights: [] }, issSoon() {}, flySeason() {}, rescueUp() {} }, get = (a, z) => vm.runInNewContext("(" + grab(a, z) + ")", g);
  const u = { TX: get("const TX = ", "\n  };"), SECS: get("const SECS = ", "]];"), ITEMS: get("const ITEMS = ", "\n  ];"), INSIGHTS: [["say"]] }, before = u.ITEMS.map(i => i[0]).sort(), secs = u.SECS.map(s => s[0]).sort();
  N.collection(u);
  assert.equal(u.SECS[0][0], "mine"); assert.deepEqual(u.SECS.map(s => s[0]).sort(), secs);
  assert.equal(u.ITEMS.find(i => i[0] === "kids")[1], "mine"); assert.equal(u.ITEMS.find(i => i[1] === "mine")[0], "kids");
  assert.deepEqual(u.ITEMS.map(i => i[0]).sort(), before, "אותם כלים");
  assert.equal(u.INSIGHTS.length, 0);
  assert.doesNotMatch(JSON.stringify(u.TX.he), /"גלו|גלו\\"/); assert.doesNotMatch(JSON.stringify(u.TX.en), /Discover/);
});
