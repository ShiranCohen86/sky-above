// SCAN-48 ו-SCAN-E: הכפתור מחזיר למקום השמור גם בלי GPS, וגיל המיקום מוצג תמיד
import { test } from "node:test"; import assert from "node:assert/strict"; import { readFileSync } from "node:fs";
const read = f => readFileSync(new URL("../" + f, import.meta.url), "utf8"), app = read("app.js"), ui8 = read("ui8.js");
const handler = app.match(/\$\("locate"\)\.addEventListener\("click", ([^\n]+)\);/)[1];
const press = ({ S, DEMO = false, geoHold = 0, zoom = 11, away = 0 }) => {
  const log = [], map = { getZoom: () => zoom, getCenter: () => 0, distance: () => away, setView: () => log.push("back") };
  new Function("S", "DEMO", "geoHold", "map", "me", "locate", "return " + handler)(S, DEMO, geoHold, map, [32, 34.8], () => log.push("gps"))(); return log;
};
test("SCAN-48: the button returns to the saved place first, and only then asks GPS", () => {
  const me = [32, 34.8], far = { away: 40000 };
  assert.deepEqual(press({ S: { me, meManual: true }, ...far }), ["back"], "a place picked by hand");
  assert.deepEqual(press({ S: { me }, geoHold: 1, ...far }), ["back"], "no location permission"); assert.deepEqual(press({ S: {}, DEMO: true, ...far }), ["back"], "demo");
  assert.deepEqual(press({ S: { me, meManual: true }, zoom: 7 }), ["back"], "centred, but zoomed out");
  assert.deepEqual(press({ S: { me, meManual: true } }), ["gps"], "already there: a second press asks GPS"); assert.deepEqual(press({ S: { me }, geoHold: 1 }), ["gps"]);
  assert.deepEqual(press({ S: { me } }), ["back"]); assert.deepEqual(press({ S: {}, ...far }), ["gps"], "no place yet");
});
const age = (lang, S, DEMO = false) => { const L = new Function("return {" + ui8.match(lang === "he" ? /locAge: \["המיקום[^\]]*\], locPick: "[^"]*"/ : /locAge: \["Loc[^\]]*\], locPick: "[^"]*"/)[0] + "}")();
  return new Function("S", "DEMO", "tx", "L8", ui8.slice(ui8.indexOf("  function placeAge("), ui8.indexOf("  globalThis.skyPlace")) + "return placeAge(Date.UTC(2027, 0, 10, 12));")({ me: [1, 2], lang, ...S }, DEMO, k => L[k], () => L); };
test("SCAN-E: an old location always says how old it is, in hours or a date, never in minutes", () => {
  const at = h => ({ meAt: Date.UTC(2027, 0, 10, 12) - h * 36e5 });
  assert.equal(age("he", at(.9)), ""); assert.equal(age("he", at(1.2)), "המיקום מלפני שעה"); assert.equal(age("he", at(2)), "המיקום מלפני שעתיים"); assert.equal(age("he", at(15)), "המיקום מלפני 15 שעות"); assert.equal(age("en", at(15)), "Location from 15 hours ago");
  assert.match(age("he", at(72)), /^המיקום מ-7 בינואר$/); assert.match(age("en", at(72)), /^Location from 7 January$/); assert.equal(age("he", {}), "");
  assert.equal(age("he", { ...at(900), meManual: true }), "מקום שבחרת"); assert.equal(age("en", { ...at(900), meManual: true }), "The place you chose"); assert.equal(age("he", at(15), true), "");
  assert.match(read("now.js"), /skyPlace\?\.\(1\)/); assert.match(app, /whereSet"[^\n]*skyPlace\?\.\(1\)/); assert.doesNotMatch(app, /"דק׳" : "min"/);
});
