// טסטים לסיווג מטוסים ולאיכות נתוני התראות בשרת. הרצה: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { plane, pick } from "../lib/alerts.mjs";

const ME = [32.0853, 34.7818]; // תל אביב
// מטוס כ-22 ק"מ צפונית, טס דרומה ישר אל המשתמש
const inbound = over => ({
  hex: "abc123", flight: "ELY517", t: "B738", lat: ME[0] + 0.2, lon: ME[1],
  track: 180, gs: 400, alt_baro: 10000, seen_pos: 1, ...over
});
const sub = alerts => ({ lat: ME[0], lon: ME[1], lead: 3, near: 5, alerts, lang: "he" });

test("known airliner inbound alerts, with current distance and category in the body", () => {
  const out = pick(sub(["narrow"]), [inbound()], () => 0);
  assert.equal(out.length, 1);
  assert.match(out[0].payload.body, /במרחק 22 ק"מ/);
  assert.match(out[0].payload.body, /בחרת: מטוסי נוסעים רגילים/);
});

test("friendly title says what happens, in Hebrew order, with the plane's shape as the icon", () => {
  const out = pick(sub(["narrow"]), [inbound()], () => 0);
  const { title, body, icon, badge } = out[0].payload;
  assert.match(title, /^\u200FEl Al יעבור מעליך בעוד 2 דקות$/); // 22 ק"מ ב-741 קמ"ש = 107 שניות, קרוב יותר לשתי דקות (ממצא 57)
  assert.ok(body.split("\n").every(l => l.startsWith("\u200F")), body); // כל שורה עברית נשארת מימין לשמאל
  assert.match(body, /Boeing 737-800 · גובה 3,048 מ' · 741 קמ"ש/);
  assert.equal(icon, "icons/n-jet.png");
  assert.equal(badge, "icons/b-jet.png");
  assert.match(out[0].overTitle, /El Al מעליך ממש עכשיו/);
});

test("a plane passing farther than 3 km says how far, not 'over you'", () => {
  const out = pick({ ...sub(["narrow"]), near: 10 }, [inbound({ lon: ME[1] + 0.07 })], () => 0); // כ-6.6 ק"מ מזרחה
  assert.match(out[0].payload.title, /El Al יעבור כ-7 ק"מ ממך בעוד/);
  assert.match(out[0].overTitle, /הכי קרוב אליך עכשיו, כ-7 ק"מ/);
});

test("icon and badge follow the aircraft shape", async () => {
  const { shapeOf, iconsFor } = await import("../lib/alerts.mjs");
  assert.equal(shapeOf(plane(inbound({ t: "EC35" }), ME)), "heli");
  assert.equal(shapeOf(plane(inbound({ t: "B77W" }), ME)), "wide");
  assert.notEqual(shapeOf(plane(inbound({ t: "ZZZZ", category: "A6" }), ME)), "fighter"); // A6 אינו בהכרח קרב (2.46.1)
  assert.equal(shapeOf(plane(inbound({ t: "NG5" }), ME)), "prop");
  assert.deepEqual(iconsFor("../x"), { icon: "icons/n-jet.png", badge: "icons/b-jet.png" });
  const { existsSync } = await import("node:fs");
  for (const s of ["jet", "wide", "fighter", "prop", "heli"]) for (const k of ["n", "b"]) assert.ok(existsSync(new URL(`../icons/${k}-${s}.png`, import.meta.url)), `${k}-${s}`);
});

test("unknown type is not a regular airliner by default", () => {
  const a = inbound({ t: "ZZZZ", category: undefined, flight: "", alt_baro: 500 });
  const p = plane(a, ME);
  assert.ok(!p.cats.includes("narrow"));
  assert.equal(pick(sub(["narrow"]), [a], () => 0).length, 0);
});

test("small GA types like NG5 classify as small, not narrow", () => {
  const a = inbound({ t: "NG5", flight: "", r: "4X-HZB", gs: 107, alt_baro: 125 });
  const p = plane(a, ME);
  assert.ok(p.cats.includes("small"));
  assert.ok(p.cats.includes("prop"));
  assert.ok(!p.cats.includes("narrow"));
  assert.equal(pick(sub(["narrow"]), [a], () => 0).length, 0);
});

test("missing altitude is not flying low", () => {
  const a = inbound({ alt_baro: undefined, alt_geom: undefined });
  const p = plane(a, ME);
  assert.equal(p.altM, null);
  assert.ok(!p.cats.includes("low"));
  assert.equal(pick(sub(["low"]), [a], () => 0).length, 0);
});

test("stale position does not alert", () => {
  assert.equal(plane(inbound({ seen_pos: 120 }), ME), null);
  assert.equal(pick(sub(["narrow"]), [inbound({ seen_pos: 120 })], () => 0).length, 0);
  assert.equal(pick(sub(["narrow"]), [inbound({ seen_pos: 30 })], () => 0).length, 1);
});

test("alert title and body carry no emojis", () => {
  const out = pick(sub(["narrow"]), [inbound()], () => 0);
  assert.doesNotMatch(out[0].payload.title + out[0].payload.body + out[0].overTitle, /\p{Extended_Pictographic}/u);
});

test("hovering helicopter does not re-alert for two hours", () => {
  const heli = inbound({ t: "EC35", flight: "", lat: ME[0], gs: 30, alt_baro: 1000 }); // מרחף מעל המשתמש
  const now = Date.now();
  assert.equal(pick(sub(["heli"]), [heli], () => 0, now).length, 1);
  assert.equal(pick(sub(["heli"]), [heli], () => now - 30 * 60000, now).length, 0);
  assert.equal(pick(sub(["heli"]), [heli], () => now - 121 * 60000, now).length, 1);
  // מטוס מהיר שומר על cooldown של 20 דקות
  assert.equal(pick(sub(["narrow"]), [inbound()], () => now - 21 * 60000, now).length, 1);
});

test("alert body says where to look", () => {
  const out = pick(sub(["narrow"]), [inbound()], () => 0); // המטוס צפונית למשתמש
  assert.match(out[0].payload.body, /הסתכל לכיוון צפון/);
});

test("unknown high-performance type (A6) is not claimed to be a fighter (2.46.1, from PR 98)", () => {
  const p = plane(inbound({ t: "ZZZZ", category: "A6", flight: "" }), ME);
  assert.ok(!p.cats.includes("fighter"));
  assert.equal(pick(sub(["fighter"]), [inbound({ t: "ZZZZ", category: "A6", flight: "" })], () => 0).length, 0);
});

test("missing track or speed invents no course: no soon alert, overhead only when close now", () => {
  // דרומית למשתמש: אם כיוון חסר היה הופך לצפון, היה נוצר CPA "מתקרב" מומצא
  const south = { lat: ME[0] - 0.2, lon: ME[1] };
  for (const over of [{ track: undefined }, { gs: undefined }, { track: undefined, gs: undefined }]) {
    const a = inbound({ ...south, ...over });
    const p = plane(a, ME);
    assert.equal(p.motionKnown, false);
    assert.equal(p.cpaT, -1);
    assert.equal(pick(sub(["narrow"]), [a], () => 0).length, 0);
  }
  // אבל מטוס באמת קרוב עכשיו עדיין מתריע overhead, גם בלי נתוני תנועה
  const close = inbound({ lat: ME[0] + 0.01, track: undefined, gs: undefined });
  assert.equal(pick(sub(["narrow"]), [close], () => 0).length, 1);
  // track:0 אמיתי (צפון) עם מהירות הוא תנועה ידועה ומתריע כרגיל
  const north = inbound({ ...south, track: 0 });
  assert.equal(plane(north, ME).motionKnown, true);
  assert.equal(pick(sub(["narrow"]), [north], () => 0).length, 1);
});

test("2.10.8: a fast plane can alert again after 20 minutes, a slow or unknown-motion one waits 2 hours", () => {
  const NOW = 1_700_000_000_000, overMe = { lat: ME[0], lon: ME[1] };
  // מטוס מהיר ממש מעל: אחרי 21 דקות מתריעים שוב
  assert.equal(pick(sub(["narrow"]), [inbound(overMe)], () => NOW - 21 * 60000, NOW).length, 1);
  assert.equal(pick(sub(["narrow"]), [inbound(overMe)], () => NOW - 10 * 60000, NOW).length, 0);
  // בלי כיוון ומהירות ידועים (מסוק מרחף): שעתיים
  const hover = inbound({ ...overMe, gs: undefined, track: undefined, t: "EC35" });
  assert.equal(pick(sub(["heli"]), [hover], () => NOW - 30 * 60000, NOW).length, 0);
  assert.equal(pick(sub(["heli"]), [hover], () => NOW - 121 * 60000, NOW).length, 1);
});

test("2.10.8: model codes keep their capitals in the alert", () => {
  for (const [d, want] of [["PILATUS PC-12/47E", "Pilatus PC-12/47E"], ["GULFSTREAM G-IV", "Gulfstream G-IV"], ["EUROCOPTER EC-135", "Eurocopter EC-135"], ["DE HAVILLAND CANADA DHC-8-400", "De Havilland Canada DHC-8-400"]])
    assert.equal(plane({ hex: "a", t: "ZZZ9", desc: d, lat: ME[0], lon: ME[1] }, ME).desc, want);
});
