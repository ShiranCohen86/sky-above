// SRC-fly-only: כשיש מקור מטוסים אחד, האפליקציה אומרת מה הוא פחות רואה. כשיש יותר, היא שותקת
import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFileSync } from "node:fs";
import { offList } from "../lib/licensed.mjs";
const read = f => readFileSync(new URL("../" + f, import.meta.url), "utf8"), ui8 = read("ui8.js"), now = read("now.js");

test("oneSrc: true only when both other sources are off, as the server reports with the shared pull on", () => {
  const c = vm.createContext({}); c.window = c; vm.runInContext(read("config.js") + ui8.match(/window\.oneSrc = [^\n]+/)[0], c); const is = off => { c.SRC_OFF = off; return c.oneSrc(); };
  assert.equal(is([]), false); assert.equal(is(["adsb.fi"]), false); assert.equal(is(["CelesTrak"]), false); assert.equal(is(offList({ PLANES_ONE: "on", FLYITALYADSB_API_KEY: "k" }).off), true);
});
test("the note appears in settings, alerts and the list, follows the language, and goes away with more sources", () => {
  const cut = ui8.slice(ui8.indexOf("const lowNote = safe("), ui8.indexOf("  const boot = safe(")), els = {}, el = id => els[id] = { id, textContent: "", remove() { delete els[id]; }, insertAdjacentElement(w, n) { assert.equal(w, "afterend"); els[n.id] = n; n.remove = () => { delete els[n.id]; }; } };
  ["push-status", "nearlist-title", "alerts-sheet-title"].forEach(el);
  const c = vm.createContext({ on: true, lang: "he", DEMO: false, $: id => els[id], safe: f => f, document: { createElement: () => ({}) } }); c.tx = k => c.lang + k; c.oneSrc = () => c.on;
  vm.runInContext(cut + ";globalThis.run = lowNote;", c); const ids = ["u8-low-set", "u8-low-near", "u8-low-al"];
  c.run(); c.run(); assert.deepEqual(ids.map(i => els[i]?.textContent), Array(3).fill("helowNote")); c.lang = "en"; c.run(); assert.equal(els["u8-low-al"].textContent, "enlowNote");
  c.on = false; c.run(); assert.deepEqual(ids.filter(i => els[i]), []); c.on = true; c.DEMO = true; c.run(); assert.deepEqual(ids.filter(i => els[i]), []);
});
test("Hebrew and English say it everywhere: no alert comes for a plane that is not seen", () => {
  assert.match(ui8, /lowNote: "מטוסים נמוכים, מסוקים ומטוסים על הקרקע[^"]*לא תגיע עליו התראה/); assert.match(ui8, /lowNote: "Low-flying planes, helicopters and planes on the ground[^"]*no alert/);
  assert.equal(now.match(/lowNote: "/g).length, 2); assert.match(now, /oneSrc\?\.\(\) \? `<p class="now-low">/);
  assert.match(read("terms.js"), /מטוסים נמוכים לא תמיד מופיעים/); assert.match(read("terms.js"), /low ones may be missing/); assert.doesNotMatch(read("sources.js"), /Merged with other/);
});
