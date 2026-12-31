// כניסה לאפליקציה כשהרבה מטוסים כבר בטווח: התראה אחת קופצת ומשמיעה צליל, ולא אחת לכל מטוס
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { makeClient } from "./client-harness.mjs";
const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
function boot(o = {}) {
  const box = [], recent = [], sounds = [], clock = { n: 1e6 };
  const el = () => ({ dataset: {}, classList: { contains: () => false }, setAttribute() {}, isConnected: true });
  const g = { DEMO: !!o.demo, S: { pushOff: true }, swReg: null, document: { hidden: false, createElement: el }, Date: { now: () => clock.n }, $: () => ({ prepend: b => box.push(b.dataset.hex), children: [] }),
    esc: String, t: k => k, planeShape: () => "", ctxOf: () => ({}), alertCtxByHex: new Map(), saveRecent: p => recent.push(p.hex), armTop() {}, dismissAlert() {}, beep: () => sounds.push(1), speak() {}, setInterval() {}, clearInterval() {}, stopAlertSound() {},
    alertWording: () => "", dirLine: String, lookLine: () => "", reasonLine: () => "", typeName: () => "", label: () => "", dir: () => "", catName: () => "", OVER_KM: 3 };
  g.globalThis = g; vm.createContext(g);
  const a = app.indexOf("let alertOver ="); vm.runInContext(app.slice(a, app.indexOf("\n}\n", app.indexOf("function showAlert(", a)) + 3) + ";globalThis.reopen = () => { calm = Date.now() + 6e4; popped.clear(); };reopen();", g);
  return { box, recent, sounds, clock, g, show: (hex, x = {}) => g.showAlert({ hex, km: 5, cpaT: 60, motionKnown: true, ...x }, { id: "over" }, "now", false, "over") };
}
test("בכניסה: תשעה מטוסים, התראה אחת וצליל אחד, וכולם נשמרים ברשימת ההתראות", () => {
  const c = boot(); for (let i = 0; i < 9; i++) c.show("a" + i);
  assert.deepEqual([c.box, c.sounds.length, c.recent.length], [["a0"], 1, 9]);
  c.clock.n += 11000; c.show("later"); assert.deepEqual(c.box, ["a0", "later"], "מטוס שמגיע אחר כך מתריע כרגיל");
});
test("מצוקה ומטוס במעקב לא מושתקים בכניסה", () => {
  const c = boot(); c.show("a0"); c.show("sos", { sos: "7700" }); c.show("mine", { followed: "LY1" }); c.show("a1");
  assert.deepEqual(c.box, ["a0", "sos", "mine"]);
  c.show("a0"); assert.equal(c.box.at(-1), "a0", "השלב הבא של המטוס שכבר התריע לא נבלע");
});
test("באמצע השימוש כל מטוס מתריע, חזרה לאפליקציה היא שוב כניסה, וברקע ובדוגמה אין השתקה", () => {
  const c = boot(); c.clock.n += 61000; c.show("a"); c.show("b"); assert.deepEqual(c.box, ["a", "b"]);
  c.g.reopen(); c.show("c"); c.show("d"); assert.deepEqual(c.box, ["a", "b", "c"]);
  c.g.document.hidden = true; c.show("e"); assert.equal(c.box.at(-1), "e");
  const d = boot({ demo: true }); d.show("a"); d.show("b"); assert.equal(d.box.length, 2);
});

// מכאן: כל מסלול ההתראה (קליטה, חישוב, בחירה) ולא רק הכרטיס
const HOME = [32.0853, 34.7818], now0 = Date.now();
function phone(list, { places, S } = {}) {
  const clock = { n: now0 }; class D extends Date { constructor(...a) { a.length ? super(...a) : super(clock.n); } static now() { return clock.n; } }
  const c = makeClient({ entry: true, Date: D, S: { alerts: ["over"], lead: 3, near: 3, me: HOME, ...S } }); if (places) c.sb.store.set("sky-ideas", { places });
  const at = (s, data = true) => { clock.n = now0 + s * 1000; if (data) vm.runInContext("okAt = lastDataAt = " + clock.n, c.sb);
    c.ingest(list.filter(l => s >= (l.at || 0)).map(l => { const d = l.kts * 1.852 / 3600 * (s - (l.at || 0)), r = l.tr * Math.PI / 180;
      return { hex: l.hex, flight: l.hex.toUpperCase(), t: "B738", r: "4X-AAA", alt_baro: 6000, ...(l.blind && s < l.blind ? {} : { gs: l.kts, track: l.tr }), lat: HOME[0] + (l.n + Math.cos(r) * d) / 111.2, lon: HOME[1] + (l.e + Math.sin(r) * d) / 94.2, seen: 0, seen_pos: 0, type: "adsb_icao" }; }), 0, true);
    for (const p of c.planes.values()) c.enrich(p); c.calmTick(); c.checkAlerts(); };
  return { c, at, run: (a, b) => { for (let s = a; s <= b; s++) at(s); }, hexes: () => c.fired.map(f => f.hex) };
}
const leaving = { hex: "aaaaa1", n: 2, e: 0, tr: 0, kts: 120 }, coming = { hex: "bbbbb1", n: -3.9, e: .2, tr: 0, kts: 480 };
test("מטוס שמגיע מעליך מתריע בכניסה, גם כשמטוס שכבר מתרחק קרוב ממנו", () => {
  const p = phone([leaving, coming]); p.run(0, 8);
  assert.ok(p.c.fired.some(f => f.hex === "bbbbb1" && f.stage === "over"), JSON.stringify(p.c.fired)); assert.equal(p.hexes()[0], "bbbbb1");
});
test("מטוס שמגיע מעליך אחרי שמטוס אחר כבר התריע לא מושתק", () => {
  const p = phone([{ hex: "aaaaa1", n: -9, e: 0, tr: 0, kts: 200 }, { ...coming, at: 2 }]); p.run(0, 9);
  assert.ok(p.c.fired.some(f => f.hex === "bbbbb1" && f.km <= 3), JSON.stringify(p.c.fired));
});
test("מקום שמור נוסף מקבל את ההתראה שלו בכניסה", () => {
  const p = phone([leaving, { hex: "ccccc1", n: 80, e: -4, tr: 90, kts: 250 }], { places: [{ n: "Home", ll: [HOME[0] + 80 / 111.2, HOME[1]], on: true }], S: { alerts: ["over", "narrow"] } }); p.run(0, 3);
  assert.ok(p.hexes().includes("ccccc1"), JSON.stringify(p.c.fired));
});
test("תשעה מטוסים בדרך: אחת בכניסה, גם כשהנתונים הראשונים הגיעו אחרי יותר מדקה", () => {
  const nine = Array.from({ length: 9 }, (_, i) => { const a = i * 40 * Math.PI / 180; return { hex: "d0000" + i, n: Math.cos(a) * (9 + i), e: Math.sin(a) * (9 + i), tr: (i * 40 + 180) % 360, kts: 200 }; });
  const p = phone(nine); p.at(0); assert.deepEqual(p.hexes(), ["d00000"]);
  const q = phone(nine.map(x => ({ ...x, at: 70 }))); vm.runInContext("lastDataAt = 0", q.c.sb); for (let s = 0; s <= 65; s++) q.at(s, false); q.at(70, false); assert.equal(q.hexes().length, 1);
});
test("א, אחריו ב, ואז א מעל הראש: אף אחת לא נבלעת", () => {
  const c = boot(); c.show("a"); c.clock.n += 11000; c.show("b"); c.clock.n += 3000; c.show("a", { km: 2.5 }); assert.deepEqual(c.box, ["a", "b", "a"]);
});
// הושתק כשעוד היה רחוק: כשהוא מגיע מעליך הוא מתריע בכל זאת
const first = { hex: "aaaaa1", n: -3.2, e: 0, tr: 0, kts: 150 };
for (const [name, b, S, to] of [
  ["התראה דקה מראש", { n: -6, kts: 300 }, { lead: 1 }, 60],
  ["כיוון ומהירות לא ידועים בהתחלה", { n: -4, kts: 200, blind: 8 }, { near: 5, alerts: ["over", "narrow"] }, 40],
  ["מסוק איטי", { n: -3.6, kts: 26 }, { near: 5, alerts: ["over", "narrow"] }, 75]]) test("מטוס שהושתק בכניסה מתריע כשהוא מגיע מעליך: " + name, () => {
  const p = phone([{ ...first }, { hex: "bbbbb1", e: .2, tr: 0, ...b }], { S }); p.run(0, to);
  assert.equal(p.hexes()[0], "aaaaa1", "המטוס הראשון תפס את ההתראה"); const f = p.c.fired.filter(x => x.hex === "bbbbb1");
  assert.ok(f.length && f[0].km <= 3 && f[0].km > 2, JSON.stringify(p.c.fired));
});
test("מקום שמור: ההתראה של הכניסה היא על המטוס הקרוב אליו, ולא על הקרוב לבית", () => {
  const p = phone([{ hex: "ccccc1", n: 73, e: 0, tr: 0, kts: 250 }, { hex: "ddddd1", n: 76, e: 0, tr: 0, kts: 250 }], { places: [{ n: "Work", ll: [HOME[0] + 80 / 111.2, HOME[1]], on: true }], S: { alerts: ["over", "narrow"] } }); p.run(0, 3);
  assert.deepEqual(p.hexes(), ["ddddd1"]);
});
test("החיבור חזר אחרי ניתוק ארוך באמצע השימוש: שוב התראה אחת. ניתוק קצר לא משתיק", () => {
  const nine = Array.from({ length: 9 }, (_, i) => { const a = i * 40 * Math.PI / 180; return { hex: "d0000" + i, n: Math.cos(a) * (9 + i), e: Math.sin(a) * (9 + i), tr: (i * 40 + 180) % 360, kts: 200, at: 400 }; });
  const go = last => { const p = phone(nine); for (let s = 0; s < 400; s += 5) p.at(s, s <= last); p.at(400); return p.hexes().length; };
  assert.equal(go(200), 1); assert.equal(go(300), 1, "ניתוק של 100 שניות"); assert.ok(go(360) > 1, "ניתוק של 40 שניות");
});
test("מטוס שהתריע לפני הניתוק לא עוקף אחריו את ההתראה האחת", () => {
  const p = phone([]), popped = () => vm.runInContext("popped.size", p.c.sb); p.at(0); vm.runInContext("popped.add('aaaaa1')", p.c.sb);
  p.at(60, false); assert.equal(popped(), 1, "ניתוק קצר"); p.at(200, false); assert.equal(popped(), 0);
});
test("כרטיס אחד שנכשל לא מבטל את ההתראות של שאר המטוסים, והתקלה מדווחת", () => {
  const p = phone([{ hex: "aaaaa1", n: -.5, e: 0, tr: 0, kts: 60 }, { hex: "bbbbb1", n: -1, e: 0, tr: 0, kts: 60 }, { hex: "ccccc1", n: -2, e: 0, tr: 0, kts: 60 }]), thrown = [];
  p.c.sb.setTimeout = f => { try { f(); } catch (e) { thrown.push(e.message); } }; p.c.sb.boom = true;
  vm.runInContext("const real = showAlert; showAlert = function (p) { if (p.hex === 'aaaaa1' && boom) { boom = false; throw new Error('card'); } return real.apply(this, arguments); };", p.c.sb);
  p.at(0); assert.deepEqual([p.hexes(), thrown], [["bbbbb1", "ccccc1"], ["card"]]);
});
test("הנתונים של מקום אחד תקועים אבל השרת עונה: זה לא ניתוק, והשלב הבא של מטוס שכבר התריע לא מושתק", () => {
  const p = phone([]); p.at(0); vm.runInContext("popped.add('x')", p.c.sb);
  for (let s = 5; s <= 300; s += 5) { p.at(s, false); vm.runInContext(`okAt = ${now0 + s * 1000}; lastDataAt = okAt - 95000`, p.c.sb); }
  p.at(301, false); assert.equal(vm.runInContext("popped.size", p.c.sb), 1); assert.ok(vm.runInContext("calm", p.c.sb) < now0 + 301e3, "חלון הכניסה נגמר");
});
test("מטוס שקפץ במקום אחד לא מוסיף התראה שנייה במקום אחר", () => {
  const c = boot(), at = (hex, id) => c.g.showAlert({ hex, km: 5, cpaT: 60, motionKnown: true }, { id: "over" }, "now", false, "over", undefined, { id, name: id });
  at("a", "work"); at("b", "me"); at("a", "me"); assert.deepEqual(c.box, ["a", "b"]); at("a", "work"); assert.deepEqual(c.box, ["a", "b", "a"], "השלב הבא באותו מקום לא נבלע");
});
test("השעון של הטלפון הוזז אחורה: מיקום המטוס נשאר מספר תקין, והנתונים וההתראות ממשיכים", () => {
  const p = phone([]); vm.runInContext("var gg = { lat: 32, lon: 34, eLat: 0, eLon: .01, eAt: Date.now() + 36e5, eTau: 900 }", p.c.sb);
  assert.deepEqual([...vm.runInContext("REDUCED = false; shown(gg)", p.c.sb)], [32, 34.01]);
  const clock = { n: 5e6 }, card = { born: 5e6, last: 14e5, cap: 506e4, remain: 361e4 }, young = { born: 5002e3 - 36e5, last: 5002e3 - 36e5, cap: 5062e3 - 36e5, remain: 15000 }, note = { __top: { born: 5e6, last: 14e5, cap: 5045e3, remain: 36e5 } }, g = watcher({ Date: { now: () => clock.n }, planes: new Map([["a", { seen: 5e6, t0: 5e6 }]]), $: id => id === "note" ? note : { children: [{ __top: card }, {}, { __top: young }] }, voiceCancelledAt: 5e6, placesAt: 5e6, calm: 1, calmTo: { me: 5e6 }, nextLoadAt: 5e6 + 15000 });
  clock.n += 2000; g.run(); assert.equal(g.nextLoadAt, 5015000, "שעון רגיל"); assert.equal(card.remain, 361e4); clock.n -= 36e5; g.run();
  assert.deepEqual([g.nextLoadAt, { ...g.calmTo }, g.calm, g.planes.get("a").seen <= clock.n], [0, {}, clock.n + 6e4, true]); assert.ok(card.remain <= 15000 && card.born <= clock.n && card.cap - clock.n <= 60000, "כרטיס פתוח נסגר בזמן");
  assert.deepEqual(young, { born: clock.n, last: clock.n, cap: clock.n + 6e4, remain: 15000 }, "כרטיס שנפתח אחרי ההזזה נשאר פתוח"); assert.ok(note.__top.remain <= 15000 && note.__top.born <= clock.n, "גם סרגל ההודעות");
  assert.ok(g.planes.get("a").t0 <= clock.n && g.voiceCancelledAt <= clock.n && g.placesAt === 0);
  note.__top = { born: clock.n, last: clock.n, cap: clock.n + 864e5, remain: 864e5 }; clock.n -= 36e5; g.run(); assert.equal(note.__top.remain, 864e5, "ההסבר על המיקום נשאר"); assert.ok(note.__top.born <= clock.n, "ונסגר בלחיצה");
  Object.assign(card, { born: clock.n + 1900, last: clock.n + 1900, cap: clock.n + 61900, remain: 361e4 }); clock.n -= 36e5; g.run(); assert.ok(card.remain <= 15000 && card.born <= clock.n + 2000, "כרטיס שנפתח ממש לפני ההזזה"); g.nextLoadAt = 7; g.run(); assert.equal(g.nextLoadAt, 7, "פעם אחת");
});
// השומר של השעון מתוך ui8.js, על המשתנים של האפליקציה
function watcher(g) {
  const u8 = readFileSync(new URL("../ui8.js", import.meta.url), "utf8"), i = u8.indexOf("  let clockWas"); assert.ok(i > 0);
  Object.assign(g, { safe: f => f, setInterval: f => { g.run = f; }, $: g.$ || (() => ({ children: [] })) }); for (const k of ["sosFirst"]) g[k] ??= new Map(); for (const k of ["okAt", "lastDataAt", "voiceCancelledAt", "placesAt"]) g[k] ??= 0;
  (g.sky ? vm.runInContext : vm.runInNewContext)(u8.slice(i, u8.indexOf("setInterval(clockBack, 2000);", i) + 29), g); return g;
}
// טלפון שהשעון שלו זז אחורה בשעה אחרי back שניות. שנייה אמיתית אחת בין דגימות
function jumped(list, back, upto, { off = [1e9, 1e9], S, jump = 3600 } = {}) {
  const real = { s: 0 }, clock = () => now0 + (real.s - (real.s >= back ? jump : 0)) * 1000; class D extends Date { constructor(...a) { a.length ? super(...a) : super(clock()); } static now() { return clock(); } }
  const c = makeClient({ entry: true, Date: D, S: { alerts: ["over", "sos", "narrow"], lead: 3, near: 3, me: HOME, ...S } }); vm.runInContext("var nextLoadAt = 0, voiceCancelledAt = 0;", c.sb);
  const w = watcher(Object.assign(c.sb, { sky: true })), log = [];
  for (real.s = 0; real.s <= upto; real.s++) { const s = real.s, n = c.fired.length; if (s === 0 || s % 2 === 0) w.run();
    if (s < off[0] || s >= off[1]) { vm.runInContext("okAt = lastDataAt = Date.now()", c.sb); c.ingest(list(s).map(l => ({ flight: l.hex, t: "B738", r: "4X-AAA", alt_baro: 6000, gs: l.kts, track: 0, lat: HOME[0] + l.n / 111.2, lon: HOME[1] + (l.e || 0) / 94.2, seen: 0, seen_pos: 0, type: "adsb_icao", hex: l.hex, ...(l.sq ? { squawk: l.sq } : {}) })), 0, true); }
    for (const p of c.planes.values()) c.enrich(p); c.calmTick(); c.checkAlerts(); for (const f of c.fired.slice(n)) log.push([s, f.hex, f.stage, f.km]); }
  return log;
}
test("השעון זז אחורה: מצוקה מזוהה, וניתוק אמיתי עדיין מזוהה", () => {
  const far = s => [{ hex: "aaaaa1", n: -45 + s * .13, kts: 250, sq: "7700" }]; assert.ok(jumped(far, 1e9, 160).some(x => x[1] === "aaaaa1"), "בלי הזזה"); const a = jumped(far, 60, 160); assert.ok(a.some(x => x[1] === "aaaaa1"), JSON.stringify(a));
  const nine = s => s < 400 ? [] : Array.from({ length: 9 }, (_, i) => ({ hex: "d0000" + i, n: -9 - i, e: i * .3, kts: 200 }));
  assert.equal(jumped(nine, 120, 400, { off: [110, 400] }).length, 1);
});
test("השעון זז אחורה בזמן שמיקום מטוס מחכה לאישור: הוא לא נשאר חסום", () => {
  const l = s => [{ hex: "aaaaa1", n: s < 20 ? -40 : -14 + (s - 20) * .1, kts: 195 }];
  assert.ok(jumped(l, 1e9, 160).length, "בלי הזזה"); assert.ok(jumped(l, 22, 160).length);
});
test("מטוסים שנשמרו 'בעתיד' (השעון הוזז כשהאפליקציה הייתה סגורה) לא נטענים כטריים", () => {
  const line = app.split("\n").find(l => l.includes('store.get("sky-last-planes"')), go = at => { let n = 0; vm.runInNewContext(line, { store: { get: () => ({ at, ac: [1] }) }, DEMO: false, ingest: () => n++, lastDataAt: 0, dataStale: false }); return n; };
  assert.deepEqual([go(Date.now() - 6e4), go(Date.now() + 12e5), go(Date.now() - 36e5)], [1, 0, 0]);
});
test("PHOTO-credit-link: מטוס מתקרב מתריע בלי שנטענת עליו תמונה מראש", () => {
  const p = phone([leaving, coming]), asked = []; p.c.sb.loadPhoto = h => asked.push(h); p.run(0, 8);
  assert.ok(p.hexes().includes("bbbbb1")); assert.deepEqual(asked, []);
});

test("PHOTO-credit-link: what the phone is asked to show for an alert has no photo, even when one is loaded", async () => {
  const c = boot(), shown = [], k = app.indexOf("function pushNote(");
  Object.assign(c.g, { S: { lang: "en" }, canNotify: () => true, classOn: () => false, store: { get: () => true }, alertShape: () => "jet", lookLine: () => "", EXTRA: new Map([["abc123", { photo: { src: "https://t.plnspttrs.net/1.jpg", link: "https://www.planespotters.net/photo/1", by: "Jane Doe" } }]]),
    swReg: { getNotifications: async () => [], showNotification: async (h, o) => { shown.push([h, o]); } } });
  vm.runInContext(app.slice(k, app.indexOf("\n}\n", k) + 3), c.g);
  c.show("abc123", { altM: 0 }); await new Promise(r => setTimeout(r, 5));
  assert.equal(shown.length, 1); assert.equal("image" in shown[0][1], false); assert.doesNotMatch(JSON.stringify(shown), /plnspttrs|planespotters|Jane Doe/);
});
