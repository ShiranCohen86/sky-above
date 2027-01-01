// בלי מיקום אין "ממך" ו"מעליך", וסיכום ההגדרות אומר את אותו מצב כמו המתגים
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = f => readFileSync(new URL("../" + f, import.meta.url), "utf8"), ui8 = read("ui8.js"), less = read("less.js"), ideas = read("ideas.js");
const TX = new Function("return " + ui8.slice(ui8.indexOf("const TX = {") + 11, ui8.indexOf("\n  };", ui8.indexOf("const TX = {")) + 4))();
const fill = (s, o = {}) => s.replace(/\{(\w+)\}/g, (m, k) => o[k] ?? m);
test("the distance label says Tel Aviv until there is a place, and changes at once when there is", () => {
  const S = {}, TXT = { he: { dist: "מרחק ממך" }, en: { dist: "Distance" } }, a = ui8.indexOf("  const here = ()"), code = ui8.slice(a, ui8.indexOf('  document.addEventListener("change"', a));
  new Function("S", "DEMO", "TXT", "TX", code)(S, false, TXT, TX); assert.equal(TXT.he.dist, "מרחק מתל אביב"); assert.equal(TXT.en.dist, "Distance from Tel Aviv"); S.me = [32, 34]; assert.equal(TXT.he.dist, "מרחק ממך"); assert.equal(TXT.en.dist, "Distance");
});
test("the card and the kids screen do not say above you without a place", () => {
  assert.match(ui8, /here\(\) \? t\("overNow"\) : tx\("overTlv"\)/); assert.match(ui8, /tx\("fromTlv", \{ x: parts \}\)/);
  const m = ideas.match(/const kidKey = (k => [^;]+);/)[1]; for (const [me, want] of [[null, "kidOverTlv"], [[1, 2], "kidOver"]]) assert.equal(new Function("S", "DEMO", `return (${m})("kidOver")`)({ me }, false), want);
  for (const k of ["kidTitle", "kidOver", "kidLook"]) { assert.equal(ideas.split(`${k}Tlv: "`).length, 3, k + " in both languages"); assert.ok(!ideas.includes(`tx("${k}"`), k); }
});
test("the settings summary comes from the same settings as the switches", () => {
  const a = ui8.indexOf("  function groupSubs()"), code = ui8.slice(a, ui8.indexOf("\n  }\n", a) + 4), q = ui8.match(/const quietOn = [^;]+;/)[0];
  const run = (S, pushLive, lang = "he", less = { skyLess: { summary: () => "מעליי" } }) => { const out = {}, el = {}; new Function("S", "pushLive", "DEMO", "document", "$", "tx", "hh", "APP_VERSION", "window", "CATS", "catName", q + code + "groupSubs();")({ alerts: ["sos"], near: 5, lead: 3, ...S }, pushLive, false,
    { querySelector: () => ({ querySelector: s => { const k = s.match(/u8g2="(\w+)"/)[1]; return el[k] ||= { set textContent(v) { out[k] = v; }, get textContent() { return out[k]; } }; } }), querySelectorAll: () => [] }, () => null, (k, o) => fill(TX[lang][k], o), h => String(h).padStart(2, "0") + ":00", "1", less, [{ id: "sos" }], c => "שם " + c.id); return out; };
  let o = run({ sound: true, voice: false, quiet: true, quietFrom: 23, quietTo: 7 }, false); assert.equal(o.voice, "צליל דולק · הקראה כבויה · שקט מ-23:00 עד 07:00"); assert.equal(o.alerts, "התראות לטלפון כבויות · מעליי · עד 5 ק\"מ · 3 דק׳ לפני");
  assert.match(run({}, true, "he", {}).alerts, /^שם sos · /, "before the switches file is ready"); assert.match(run({}, true, "he", { skyLess: { summary: () => "" } }).alerts, /^לא נבחרו סוגים/);
  o = run({ sound: false, voice: true, quiet: true, quietFrom: 7, quietTo: 7 }, true); assert.match(o.voice, /^צליל כבוי · הקראה דולקת/); assert.match(o.voice, /בלי שעות שקט$/, "same hour on both sides is no quiet time"); assert.ok(!o.alerts.includes("כבויות"));
  o = run({ sound: true, voice: false, quiet: true, quietFrom: 23, quietTo: 7 }, false, "en"); assert.equal(o.voice, "Sound on · Voice off · Quiet 23:00 to 07:00");
});
test("a range of hours never uses a dash, which Hebrew shows the wrong way round", () => {
  for (const f of ["ui8.js", "ideas4.js"]) assert.doesNotMatch(read(f), /\{(from|a)\}–\{(to|b)\}/, f);
});
test("every switch in the settings says on, off or partly on, in both languages", () => {
  for (const w of ["כבוי", "דולק", "חלקי", "Off", "On", "Partly on"]) assert.ok(less.includes(`content:"${w}"`), w); assert.match(less, /:indeterminate\)::after/);
  for (const [state, he, en] of [["", "כבוי", "Off"], [":checked", "דולק", "On"], [":indeterminate", "חלקי", "Partly on"]]) for (const w of [he, en]) assert.ok(less.includes(`>input.sw${state})::after{content:"${w}";content:"${w}" / ""`), w + ": the right state, and silent for a screen reader that already reads the switch");
  assert.match(ideas, /<label class="place-on"><input type="checkbox" class="sw" data-on/);
  assert.match(ui8, /document\.addEventListener\("change"[^\n]*groupSubs/);
});
