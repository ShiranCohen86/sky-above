// שלושת הבינוניים המוקדמים מהבדיקה החיה: יישוב בתוך "עכשיו", כרטיס שלא מראה 100% לפני הסוף, וכניסה ללוח נתב"ג בלי המפה
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
const read = f => readFileSync(new URL("../" + f, import.meta.url), "utf8"), app = read("app.js"), now = read("now.js"), i6 = read("ideas6.js");
const cut = (s, a, b) => { const i = s.indexOf(a), j = s.indexOf(b, i); assert.ok(i >= 0 && j > i, a); return s.slice(i, j); };

const progress = new Function("distKm", cut(app, "function routeProgress(", "function drawSheet(") + "return routeProgress;")((a, b) => Math.abs(a[1] - b[1]));
test("the flight card shows 100% only when no kilometre is left", () => {
  for (const [total, left] of [[3000, 4], [9000, 4], [900, 1], [12000, 1]]) { const r = progress([0, 0], [0, total], [0, total - left], 300); assert.ok(r.pct < 100, `${left} of ${total}: ${r.pct}`); assert.equal(r.leftKm, left); }
  assert.equal(progress([0, 0], [0, 3000], [0, 2999.8], 300).pct, 100, "0 km shown, so the flight is done");
  assert.equal(progress([0, 0], [0, 3000], [0, 0], 300).pct, 0); assert.equal(progress([0, 0], [0, 0], [0, 0], 0).pct, 0);
});
test("the passenger range in the fact line holds every number on the type card", () => {
  const w = {}; vm.runInNewContext(read("cats.js").replace(/^/, "var window=globalThis;"), w);
  const TC = new Function(cut(i6, "const TC = {", "function cardHtml(") + "return TC;")();
  for (const facts of [w.KIDFACT, w.KIDFACT_EN]) {
    const max = +facts.narrow.match(/\d+/)[0];
    for (const [type, [pax]] of Object.entries(TC)) if (w.ACINFO[type]?.c === "narrow") assert.ok(pax <= max, `${type}: ${pax} > ${max}`);
  }
});
test("choosing a town happens inside Now, and only a missing file sends you to settings", async () => {
  const click = cut(now, '    if (a === "remind" && main)', "\n  });");
  const run = async (fail, away) => {
    const log = [], keys = [], state = { me: null }; let q = null, pick, wait = { remove: () => { wait = null; } }, city = null;
    const card = { addEventListener: (t, f) => keys.push(f), querySelector: s => s === "select" ? (city.on() ? { isConnected: true } : null) : s === ".town-q" ? q : s === ".now-wait" ? wait : { focus: () => log.push("focus " + s) } };
    const env = { card, nav: {}, loadJs: () => { if (away) city.leave(); return fail ? Promise.reject(new Error("offline")) : Promise.resolve(); }, skyTowns: { mount: (s, p) => { q = { value: "", focus: () => log.push("focus field") }; pick = p; } },
      setManual: ll => { state.me = ll; log.push("save"); }, tick: () => log.push("tick"), draw: () => log.push("draw"), $: () => ({ hidden: true }), LISTS: [], location: { hash: "#home" }, setTimeout() {}, main: null };
    city = new Function(...Object.keys(env), "let open = true;" + cut(now, "let cityOn = false;", "// המטוס שנבחר כאן נפתח על המפה") + "return { on: () => cityOn, leave: () => { open = false; }, act: a => {" + click + "} };")(...Object.values(env));
    city.act("city"); await new Promise(r => setImmediate(r));
    return { log, state, hash: () => env.location.hash, city, waiting: () => !!wait, pick: () => pick([32.8, 35]), field: () => q, esc: target => keys.forEach(f => f({ key: "Escape", target: target || q, preventDefault() {}, stopPropagation() {} })) };
  };
  const ok = await run(false); assert.deepEqual(ok.log, ["draw", "focus field"], "the button itself opens the field"); assert.equal(ok.hash(), "#home"); assert.equal(ok.waiting(), false);
  assert.equal(ok.pick(), false); assert.deepEqual(ok.state.me, [32.8, 35]); assert.equal(ok.city.on(), false); assert.deepEqual(ok.log.slice(2), ["save", "tick", "draw", "focus [data-a]"], "distances are recomputed before the card is drawn");
  const bad = await run(true); assert.equal(bad.hash(), "#settings"); assert.equal(bad.city.on(), false);
  const gone = await run(true, true); assert.equal(gone.hash(), "#home", "whoever moved on is not thrown into settings"); assert.equal(gone.city.on(), false);
  const out = await run(false); out.field().value = "ha"; out.esc(); assert.equal(out.city.on(), true, "text is cleared first"); out.field().value = ""; out.esc(); assert.equal(out.city.on(), false); assert.equal(out.log.at(-1), 'focus [data-a="city"]');
  const no = await run(false); no.city.act("nocity"); assert.equal(no.city.on(), false); assert.equal(no.hash(), "#home");
  const row = await run(false); row.field().value = "ha"; row.esc({}); assert.equal(row.city.on(), true); assert.equal(row.log.at(-1), "focus field", "from a suggestion, Escape goes back to the field");
  assert.match(now, /st === "loc" \? cityOn \? [^\n]*<select id="now-city" hidden>/, "the open field survives a redraw"); assert.match(now, /if \(cityOn\) towns\(\);/);
});
test("every button drawn in Now has a handler, and a real label in both languages", () => {
  const i = now.indexOf("const TX = ") + 11, TX = vm.runInNewContext("(" + now.slice(i, now.indexOf("\n  };", i) + 4) + ")");
  const calls = [...now.matchAll(/btn\("(\w+)", "(\w+)"/g)]; assert.ok(calls.length >= 6);
  for (const [, act, key] of calls) { assert.ok(now.includes(`a === "${act}"`), "no handler: " + act); for (const l of ["he", "en"]) assert.ok(TX[l][key], `no ${l} text: ${key}`); }
  assert.ok(calls.some(c => c[1] === "nocity" && c[2] === "cancel"));
});
test("the airport board opens from the plane list, not only from the map", () => {
  const css = read("ui8.css"); assert.match(read("index.html"), /id="nearlist"[^]*id="tlv-open"[^]*id="nearlist-body"/);
  assert.doesNotMatch(css, /(^|,)html\.u8 #tlv-open[,{]/m); assert.match(app, /\$\("tlv-open"\)\.addEventListener\("click", openTlv\)/);
});
