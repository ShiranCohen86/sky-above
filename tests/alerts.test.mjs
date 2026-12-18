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
  assert.match(out[0].payload.body, /קטגוריה: מטוסי נוסעים רגילים/);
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

test("unknown high-performance type (A6) classifies as fighter", () => {
  const p = plane(inbound({ t: "ZZZZ", category: "A6", flight: "" }), ME);
  assert.ok(p.cats.includes("fighter"));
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
