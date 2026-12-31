// ממצא 5: התראת SOS נבלעת אם התראה רגילה קדמה לאישור ה-SOS (20 שניות).
// ממצא 17: מטוס מתרחק בתוך רדיוס SOS/מעקב מתריע "עובר עכשיו" ושורף פעם-ביום.
// שעות שקט/תקרה ל-SOS: לא הוכרע (החלטת בעלים) — נשאר כמקודם, לא נבדק כאן כ"תיקון".
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import { pick } from "../lib/alerts.mjs";
import { run, cleanPlaces } from "../lib/pushhub.mjs";

const NOW = Date.parse("2026-12-20T10:00:00Z");
const sub = { lat: 32, lon: 34.8, alerts: ["sos", "wide"], flights: [], hexes: [], lead: 3, near: 5, lang: "en" };
const ac = extra => ({ hex: "abc123", flight: "ELY1", t: "B77W", lat: 32.12, lon: 34.8, gs: 400,
  track: 180, alt_baro: 35000, seen_pos: 0, ...extra });

test("server: confirmed SOS bypasses the regular-alert cooldown", () => {
  const sentAt = () => NOW - 60000; // התראה רגילה לפני דקה
  const regular = pick(sub, [ac({})], sentAt, NOW);
  assert.equal(regular.length, 0);
  const sos = pick(sub, [ac({ squawk: "7700" })], sentAt, NOW);
  assert.equal(sos.length, 1);
  assert.equal(sos[0].cat, "sos");
  assert.match(sos[0].payload.body, /emergency/);
});

test("server: SOS bypass works per saved place and keeps the place name", () => {
  const loc = { id: "home", name: "בית", lat: 32, lon: 34.8 };
  const sos = pick(sub, [ac({ squawk: "7700" })], () => NOW - 60000, NOW, loc);
  assert.equal(sos.length, 1);
  assert.equal(sos[0].locId, "home");
  assert.equal(sos[0].payload.ctx.place, "בית");
  assert.match(sos[0].payload.body, /בית/);
});

test("server: receding plane in the expanded SOS radius does not burn the alert", () => {
  // 14 ק"מ צפונה ומתרחק צפונה: בתוך 30 ק"מ של SOS, אבל כבר עבר
  const away = ac({ lat: 32.126, track: 0, squawk: "7700" });
  assert.equal(pick(sub, [away], () => 0, NOW).length, 0);
  const toward = ac({ lat: 32.126, track: 180, squawk: "7700" });
  assert.equal(pick(sub, [toward], () => 0, NOW).length, 1);
  // קרוב ממש (בתוך הרדיוס הרגיל) מתריע גם אם מתרחק
  const close = ac({ lat: 32.03, track: 0, squawk: "7700" });
  assert.equal(pick(sub, [close], () => 0, NOW).length, 1);
});

test("client: SOS re-alerts after a regular stage, once per location, quiet hours untouched", async () => {
  const app = await readFile(new URL("../app.js", import.meta.url), "utf8");
  assert.doesNotMatch(app, /p\.sos && st\.stages\.length\) continue/,
    "החסימה הגורפת שבלעה SOS הוסרה");
  assert.match(app, /st\.sosAlerted/, "דגל SOS נפרד לכל מיקום, לא שלבים רגילים");
  assert.match(app, /const sosDue = p\.sos && !st\.sosAlerted/, "SOS עוקף שלבים/cooldown פעם אחת");
  assert.match(app, /quietNow && !p\.followed && !\(p\.sos && S\.alerts\.includes\("sos"\)\)/, "שעות שקט: מצוקה וטיסה במעקב עוברות (החלטת בעלים 53)");
});

// ---------- סקירה חוסמת (alert-data): לולאת פוש flight+SOS + ממצא 17 בלקוח בלי שלבים קודמים ----------

function memStorage(seed = {}) {
  const m = new Map(Object.entries(seed));
  return { map: m, get: async k => m.get(k), put: async (k, v) => m.set(k, v),
    delete: async k => m.delete(k), list: async ({ prefix }) => new Map([...m].filter(([k]) => k.startsWith(prefix))) };
}
const pushSub = over => ({ endpoint: "https://fcm.googleapis.com/x", keys: { p256dh: "k", auth: "a" },
  lat: 32, lon: 34.8, alerts: ["wide"], flights: ["ELY1"], hexes: [], lead: 3, near: 5,
  lang: "en", quiet: false, updated: NOW, ...over });

test("pushhub: followed flight in SOS pushes once despite fresh sentAt, sos1 by SOS not category", async () => {
  const plane = ac({ squawk: "7700" }); // טיסה במעקב (cat flight) + מצוקה מאושרת
  const picked = pick(pushSub(), [plane], () => NOW - 60000, NOW); // sentAt טרי: cooldown נעקף
  assert.equal(picked.length, 1);
  assert.equal(picked[0].cat, "flight");
  assert.equal(picked[0].payload.ctx.sos, "general");

  const st = memStorage({ "sub:a": pushSub(), "sent:a:abc123": NOW - 60000, "sosseen:abc123": NOW - 30000 });
  const sent = [], send = async (s, p) => { sent.push(p); return 201; };
  await run(st, async () => [plane], send, NOW);
  assert.equal(sent.length, 1, "SOS של טיסה במעקב עוקף cooldown טרי");
  assert.equal(st.map.get("sos1:a:abc123"), NOW, "sos1 סומן גם ל-cat flight");
  // סריקות הבאות: בלי sos1 לפי SOS זה היה פוש בכל סריקה (cooldown נעקף תמיד)
  await run(st, async () => [plane], send, NOW + 60000);
  await run(st, async () => [plane], send, NOW + 120000);
  assert.equal(sent.length, 1, "אין לולאת פוש: sos1 חוסם סריקות חוזרות");
  // SOS התנקה ואחרי cooldown: התראה רגילה של הטיסה במעקב לא חסומה ב-sos1
  await run(st, async () => [ac({})], send, NOW + 21 * 60000);
  assert.equal(sent.length, 2, "אחרי ניקוי SOS ואחרי cooldown מתריע רגיל");
});

test("pushhub: followed flight in SOS suppressed for a close place also marks its sos1", async () => {
  const home = [32, 34.842]; // כ-4 ק"מ מהחי
  const places = cleanPlaces([{ n: "בית", lat: home[0], lon: home[1] }]);
  const plane = { ...ac({ squawk: "7700" }), lat: home[0] + 0.2, lon: home[1] };
  const st = memStorage({ "sub:a": pushSub({ places }), "sosseen:abc123": NOW - 30000 });
  const sent = [];
  await run(st, async () => [plane], async (s, p) => { sent.push(p); return 201; }, NOW);
  assert.equal(sent.length, 1);
  assert.ok(st.map.has("sos1:a:abc123"), "live sos1 marked: " + [...st.map.keys()]);
  assert.ok(st.map.has(`sos1:a:${places[0].id}:abc123`), "suppressed place sos1 marked (markSuppressed)");
});

// לקוח: מריצים את checkAlerts האמיתי מ-app.js עם alertStageDue האמיתי מ-cats.js
async function client(plane, { alerts = ["sos"], storeSeed = {}, locs = null, geom = null } = {}) {
  const app = await readFile(new URL("../app.js", import.meta.url), "utf8");
  const seg = app.slice(app.indexOf("function checkAlerts()"), app.indexOf("\nfunction alertWording("));
  const storeMap = new Map(Object.entries(storeSeed)), shown = [];
  const S = { quiet: false, lead: 3, near: 5, alerts };
  const sandbox = { planes: new Map([[plane.hex, plane]]),
    alertLocs: () => locs || [{ id: "me", name: "המיקום שלי", ll: [32, 34.8] }],
    S, DEMO: false, document: { hidden: false }, canNotify: () => true,
    nearFor: p => p.followed || (p.sos && S.alerts.includes("sos")) ? Math.max(S.near, 30) : S.near,
    geom: geom || (() => ({ km: plane.km, cpaKm: plane.cpaKm, cpaT: plane.cpaT, bearing: 0 })),
    loadPhoto: () => {}, alertableOf: x => globalThis.alertableOf(x), alertStageDue: (p, l, n, d) => globalThis.alertStageDue(p, l, n, d),
    alertCooldown: (kmh, mk) => globalThis.alertCooldownMin(kmh, mk) * 60000,
    movedKm: () => 4, CATS: [{ id: "sos" }, { id: "wide" }, { id: "over" }], FLIGHT_CAT: { id: "flight" },
    store: { get: (k, d) => storeMap.get(k) ?? d, set: (k, v) => storeMap.set(k, v) },
    SOS_ONCE_MS: 86400000, showAlert: (p, cat, when, soon, stage, g, loc) => { shown.push({ cat: cat.id, stage, loc: loc.id }); },
    t: k => k, mins: () => "x" };
  const check = vm.runInNewContext(seg + "\ncheckAlerts;", sandbox);
  return { check, shown, storeMap };
}
const cPlane = over => ({ hex: "abc123", hot: true, suspect: false, t0: Date.now(), cats: ["sos"],
  followed: "", sos: "general", km: 14, cpaKm: 0, cpaT: 100, motionKnown: true, kmh: 700,
  alerted: 0, alertStages: [], ...over });

test("client: fresh receding plane in expanded radius alerts nothing and burns nothing (17)", async () => {
  // בלי שלבים קודמים: alertStageDue(done=[], km=14, nk=30, cpaT<0) מחזיר "over" בלי שער מתרחק
  assert.equal(globalThis.alertStageDue({ km: 14, cpaKm: 10, cpaT: -10, motionKnown: true, kmh: 700 }, 180, 30, []), "over");
  const p = cPlane({ cpaKm: 10, cpaT: -10 }); // 14 ק"מ, מתרחק, רדיוס רגיל 5, מורחב 30
  const c = await client(p);
  c.check();
  assert.equal(c.shown.length, 0, "מתרחק ברדיוס המורחב בלבד: בלי \"עובר עכשיו\"");
  assert.equal(c.storeMap.get("sky-sos1"), undefined, "פעם-ביום לא נשרף");
  assert.deepEqual(p.ls.me.stages, []);
  assert.ok(!p.ls.me.sosAlerted);
  p.cpaT = 100; p.cpaKm = 0; // עכשיו מתקרב: ההתראה עדיין מגיעה
  c.check();
  assert.equal(c.shown.length, 1, "מתקרב אחר כך מתריע");
  assert.ok(c.storeMap.get("sky-sos1")["abc123|me"], "sos1 סומן בהתראה האמיתית");

  // קרוב ממש (בתוך הרדיוס הרגיל) מתריע גם אם מתרחק, כמו בשרת
  const close = await client(cPlane({ km: 4, cpaKm: 4, cpaT: -10 }));
  close.check();
  assert.equal(close.shown.length, 1, "בתוך הרדיוס הרגיל מתריע גם מתרחק");

  // טיסה במעקב בלי SOS, טרייה ומתרחקת ברדיוס המורחב: אותו שער
  const fol = await client(cPlane({ sos: "", followed: "ELY1", cats: ["wide"], cpaKm: 10, cpaT: -10 }),
    { alerts: ["wide"] });
  fol.check();
  assert.equal(fol.shown.length, 0, "מעקב מתרחק ברדיוס המורחב: בלי התראה טרייה");
});

test("client: followed flight in SOS marks sky-sos1 once; later regular stages still fire", async () => {
  const p = cPlane({ followed: "ELY1", cats: ["sos", "wide"] });
  const c = await client(p, { alerts: ["wide"] }); // sos לא נבחר: רק מעקב
  c.check();
  assert.deepEqual(c.shown, [{ cat: "flight", stage: "t180", loc: "me" }]);
  assert.ok(c.storeMap.get("sky-sos1")["abc123|me"], "sky-sos1 סומן גם ל-cat flight");
  c.check();
  assert.equal(c.shown.length, 1, "סריקה חוזרת לא מתריעה שוב");
  p.km = 10; p.cpaT = 50; // שלב רגיל מאוחר של אותה טיסה במעקב, SOS עדיין פעיל
  c.check();
  assert.deepEqual(c.shown[1], { cat: "flight", stage: "t60", loc: "me" },
    "שלב רגיל מאוחר לא חסום ב-sky-sos1");
  p.sos = ""; c.check(); // SOS התנקה לרגע
  p.sos = "general"; p.cpaT = 40; c.check(); // ואושר מחדש באותו מעבר
  assert.equal(c.shown.length, 2, "ניקוי+אישור מחדש באותו מעבר לא מתריע SOS שני");
});

test("client: winner blocked by sky-sos1 marks sosAlerted; cat sos stays once-a-day", async () => {
  const seed = { "sky-sos1": { "abc123|me": Date.now() } };
  const p = cPlane({ followed: "ELY1", cats: ["sos", "wide"] });
  const c = await client(p, { alerts: ["wide"], storeSeed: seed });
  c.check();
  assert.equal(c.shown.length, 0, "שלב ה-SOS חסום ב-sky-sos1 קיים");
  assert.equal(p.ls.me.sosAlerted, true, "המנצח החסום מסמן sosAlerted");
  c.check();
  assert.equal(c.shown.length, 1, "השלב הרגיל של הטיסה במעקב מגיע בסריקה הבאה");

  const q = cPlane({});
  const d = await client(q, { storeSeed: { "sky-sos1": { "abc123|me": Date.now() } } });
  d.check(); d.check();
  assert.equal(d.shown.length, 0, "cat sos נשאר פעם ביממה גם אחרי סימון sosAlerted");
});

test("client: followed flight in SOS suppressed for a close place marks sky-sos1 there too", async () => {
  const home = { id: "p-home", name: "בית", ll: [32, 34.842] };
  const p = cPlane({ followed: "ELY1", cats: ["sos", "wide"], km: 4, cpaKm: 4 });
  const c = await client(p, { alerts: ["wide"],
    locs: [{ id: "me", name: "המיקום שלי", ll: [32, 34.8] }, home],
    geom: () => ({ km: 22, cpaKm: 0, cpaT: 100, bearing: 0 }) });
  c.check();
  assert.equal(c.shown.length, 1);
  assert.equal(c.shown[0].loc, "p-home"); // CPA קטן מנצח
  const once = c.storeMap.get("sky-sos1") || {};
  assert.ok(once["abc123|p-home"] && once["abc123|me"], "sky-sos1 לשני המיקומים: " + JSON.stringify(once));
});
