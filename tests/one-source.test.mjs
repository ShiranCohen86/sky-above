// SRC-fly-only: כשיש מקור מטוסים אחד, האפליקציה אומרת מה הוא פחות רואה. כשיש יותר, היא שותקת
import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFileSync } from "node:fs";
import { offList } from "../lib/licensed.mjs";
const read = f => readFileSync(new URL("../" + f, import.meta.url), "utf8"), ui8 = read("ui8.js"), now = read("now.js");

test("oneSrc: true only when both other sources are off, as the server reports with the shared pull on", () => {
  const c = vm.createContext({ DEMO: false }); c.window = c; vm.runInContext(read("config.js") + ui8.match(/window\.oneSrc = [^\n]+/)[0], c); const is = off => { c.SRC_OFF = off; return c.oneSrc(); };
  assert.equal(is([]), false); assert.equal(is(["adsb.fi"]), false); assert.equal(is(["CelesTrak"]), false); assert.equal(is(offList({ PLANES_ONE: "on", FLYITALYADSB_API_KEY: "k" }).off), true); c.DEMO = true; assert.equal(c.oneSrc(), false, "demo planes");
});
test("the note appears in settings, alerts and the list, follows the language, and goes away with more sources", () => {
  const cut = ui8.slice(ui8.indexOf("const lowNote = safe("), ui8.indexOf("  const boot = safe(")), els = {}, el = id => els[id] = { id, textContent: "", remove() { delete els[id]; }, insertAdjacentElement(w, n) { assert.equal(w, "afterend"); els[n.id] = n; n.remove = () => { delete els[n.id]; }; } };
  ["push-status", "nearlist-title", "alerts-sheet-title"].forEach(el);
  const c = vm.createContext({ on: true, lang: "he", DEMO: false, $: id => els[id], safe: f => f, document: { createElement: () => ({}) } }); c.tx = k => c.lang + k; c.window = c; c.oneSrc = () => c.on;
  vm.runInContext(cut + ";globalThis.run = lowNote;", c); const ids = ["u8-low-set", "u8-low-near", "u8-low-al"];
  c.run(); c.run(); assert.deepEqual(ids.map(i => els[i]?.textContent), Array(3).fill("helowNote")); c.lang = "en"; c.run(); assert.equal(els["u8-low-al"].textContent, "enlowNote");
  c.on = false; c.run(); assert.deepEqual(ids.filter(i => els[i]), []); c.on = true; c.run(); assert.equal(ids.filter(i => els[i]).length, 3);
});
test("Hebrew and English say it everywhere: no alert comes for a plane that is not seen", () => {
  assert.match(ui8, /lowNote: "מטוסים נמוכים, מסוקים ומטוסים על הקרקע[^"]*לא תגיע עליו התראה\. גם מצב חירום לא תמיד מדווח\./); assert.match(ui8, /lowNote: "Low-flying planes, helicopters and planes on the ground[^"]*no alert comes for it either\. Emergencies are not always reported\./);
  assert.equal(now.match(/lowNote: "/g).length, 2); assert.match(now, /oneSrc\?\.\(\) \? `<p class="now-low">/);
  assert.match(read("terms.js"), /מטוסים נמוכים לא תמיד מופיעים/); assert.match(read("terms.js"), /low ones may be missing/); assert.doesNotMatch(read("sources.js"), /Merged with other/);
});
test("the note is checked every 2 seconds, so a late answer from the server is enough", () => {
  let tick, ran = 0; const line = ui8.split("\n").find(l => /setInterval\(safe\(.*drawChips\(\); stateClasses/.test(l)), no = () => {};
  new Function("setInterval", "safe", "document", "lowNote", "drawChips", "stateClasses", "disc", "$", "airportPin", line)(f => { tick = f; }, f => f, { hidden: false }, () => ran++, no, no, null, () => ({ hidden: true }), no); tick(); tick(); assert.equal(ran, 2);
});
test("settings: the note is never folded or hidden behind another hint", () => {
  const mk = (id, text) => ({ id, textContent: text, dataset: {}, classes: new Set(["hint"]), querySelector: () => null, closest: () => null, setAttribute() {}, addEventListener() {}, get classList() { const c = this.classes; return { contains: x => c.has(x), add: x => c.add(x), remove: x => c.delete(x), toggle: (x, on) => on ? c.add(x) : c.delete(x) }; } });
  const long = "x".repeat(200), a = [mk("push-status", "off"), mk("u8-low-set", long), mk("", long)]; a.forEach((e, i) => { e.previousElementSibling = a[i - 1]; });
  const src = ui8.slice(ui8.indexOf("  function foldHints() {")), fn = src.slice(0, src.indexOf("\n  }\n") + 4);
  new Function("document", "tx", fn + ";foldHints();")({ querySelectorAll: q => q.includes(":not(#u8-low-set)") ? a.filter(e => e.id !== "u8-low-set") : a }, k => k);
  assert.deepEqual([...a[1].classes], ["hint"]); assert.ok(a[2].classes.has("hint-cont"));
});
test("now: the line keeps a gap from the button and is not read out on every change of plane", () => {
  assert.match(now, /\.now-card \.now-low\{margin:var\(--s2\)/); assert.match(now, /querySelectorAll\("p:not\(\.now-low\),h2"\)/);
});
