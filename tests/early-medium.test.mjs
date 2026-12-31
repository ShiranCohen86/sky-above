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
  const run = async fail => {
    const log = [], sel = { isConnected: true }, state = { me: null }; let q = null, pick;
    const card = { querySelector: s => s === "select" ? sel : s === ".town-q" ? q : { focus: () => log.push("focus card") } };
    const f = new Function("card", "nav", "loadJs", "skyTowns", "setManual", "draw", "$", "location", "setTimeout", cut(now, "let cityOn = false;", "// המטוס שנבחר כאן נפתח על המפה") + "return { towns, open: () => { cityOn = true; }, on: () => cityOn };");
    const location = { hash: "#home" }, api = f(card, {}, () => fail ? Promise.reject(new Error("offline")) : Promise.resolve(), { mount: (s, p) => { q = { focus: () => log.push("focus field") }; pick = p; } }, ll => { state.me = ll; }, () => log.push("draw"), () => null, location, () => {});
    api.open(); api.towns(true); await new Promise(r => setImmediate(r));
    return { log, state, location, api, pick: () => pick([32.8, 35]) };
  };
  const ok = await run(false); assert.deepEqual(ok.log, ["focus field"]); assert.equal(ok.location.hash, "#home");
  assert.equal(ok.pick(), false); assert.deepEqual(ok.state.me, [32.8, 35]); assert.equal(ok.api.on(), false); assert.deepEqual(ok.log, ["focus field", "draw", "focus card"]); assert.equal(ok.location.hash, "#home");
  const bad = await run(true); assert.equal(bad.location.hash, "#settings"); assert.equal(bad.api.on(), false);
});
test("the airport board opens from the plane list, not only from the map", () => {
  const css = read("ui8.css"); assert.match(read("index.html"), /id="nearlist"[^]*id="tlv-open"[^]*id="nearlist-body"/);
  assert.doesNotMatch(css, /(^|,)html\.u8 #tlv-open[,{]/m); assert.match(app, /\$\("tlv-open"\)\.addEventListener\("click", openTlv\)/);
});
