// הבינוניים והקטנים מהבדיקה החיה: כל טסט מריץ את הקוד עצמו, ולא רק מחפש טקסט
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
const read = f => readFileSync(new URL("../" + f, import.meta.url), "utf8");
const cut = (s, a, b) => { const i = s.indexOf(a), j = s.indexOf(b, i + a.length); assert.ok(i >= 0 && j > i, a); return s.slice(i, j); };
const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");

test("search counts the planes that the map header counts", () => {
  const src = read("ideas3.js"), line = src.match(/status = tx\("srchLive", \{ n: (.+?) \}\);/)[1];
  const count = (live, S) => new Function("live", "S", "return " + line)(live, S), live = [{ km: 10, hot: true }, { km: 89 }, { km: 91, hot: true }];
  assert.equal(count(live, { only: false }), 2); assert.equal(count(live, { only: true }), 1);
  assert.match(read("app.js"), /p\.km <= 90 && \(!S\.only \|\| p\.hot\)\) p\.stale \? m\+\+ : n\+\+/, "the header still counts this way");
});
test("collection opened from settings stays open when the late hashchange arrives", () => {
  const src = read("ui8.js"), handlers = [], disc = { hidden: true };
  const env = { disc, location: { hash: "#settings" }, addEventListener: (t, f) => handlers.push(f), closeDisc: null };
  const body = cut(src, "  let staying = false;", "\n    disc.hidden = true;") + "\n disc.hidden = true; }";
  const open = cut(src, '    if (location.hash === "#settings") { location.hash = "#home"; try { route(); }', "\n    try { if (!$(\"sheet\")");
  const api = new Function("disc", "location", "addEventListener", "route", body + "\nreturn { closeDisc, open() {" + open + "\n disc.hidden = false; } };")(disc, env.location, env.addEventListener, () => {});
  api.open(); assert.equal(disc.hidden, false);
  api.closeDisc(false); handlers.forEach(f => f()); assert.equal(disc.hidden, false, "route() from the late event does not close it");
  api.closeDisc(false); assert.equal(disc.hidden, true, "the next navigation does");
});
test("Hebrew map labels use metres and Hebrew units, English ones do not change", () => {
  const mk = lang => new Function("S", "fmt", "let labelDetail = () => 'FL350 · 796 km/h';" + cut(read("less.js"), "  const baseLabel = labelDetail;", "\n\n") + "\nreturn labelDetail;")({ lang }, n => Math.round(n).toLocaleString("en-US"));
  const p = { altM: 10668, vs: 5, vsKnown: true, gsKnown: true, kmh: 796.4 };
  assert.equal(mk("he")(p), "10,668 מ'▲ · 796 קמ\"ש"); assert.equal(mk("en")(p), "FL350 · 796 km/h");
  assert.equal(mk("he")({ altM: null, gsKnown: false }), "");
  assert.match(read("less.js"), /html\[dir=rtl\] \.ac \.cs i\{direction:rtl\}/, "each number stays next to its own unit");
});
test("feedback can be sent only when there is text", () => {
  const el = { "fb-btn": {}, "fb-text": { value: "" } }, f = new Function("$", cut(read("more.js"), "var fbSending = false;", "\nfunction openFeedback") + "\nreturn fbReady;")(id => el[id]);
  for (const [v, off] of [["", true], ["  a ", true], ["abc", false]]) { el["fb-text"].value = v; f(); assert.equal(el["fb-btn"].disabled, off, v); }
});
test("saving a place is off without a location and says why; a real status is not erased", () => {
  const src = read("ideas.js"), el = { b: {}, "place-name": {}, "place-status": { textContent: "", dataset: {} } }; el["place-form"] = { querySelector: () => el.b };
  const S = { me: null }, f = new Function("$", "S", "tx", cut(src, "  function placeLock() {", "\n  function drawPlaces") + "\nreturn placeLock;")(id => el[id], S, k => k);
  f(); assert.equal(el.b.disabled, true); assert.equal(el["place-status"].textContent, "placeNoMe");
  S.me = [32, 35]; f(); assert.equal(el.b.disabled, false); assert.equal(el["place-status"].textContent, "");
  el["place-status"].textContent = "saved"; f(); assert.equal(el["place-status"].textContent, "saved");
});
test("quiz numbers have Hebrew units in Hebrew, and the compared value stays the same", () => {
  const src = cut(read("ideas.js"), "  const unitHe = ", "  async function quizInner"), mk = lang => new Function("S", "esc", src + "\nreturn { unitHe, quizUnit };")({ lang }, esc);
  const he = mk("he"); assert.equal(he.unitHe("< 200 km/h"), "פחות מ-200 קמ\"ש"); assert.equal(he.unitHe("> 9,000 m"), "יותר מ-9,000 מ'"); assert.equal(he.unitHe("El Al"), null);
  assert.match(he.quizUnit("Boeing 737-800"), /lang="en"/); assert.equal(mk("en").unitHe("< 200 km/h"), null);
  assert.match(read("ideas.js"), /class="quiz-next" disabled>/); assert.match(read("ideas.js"), /nx\.disabled = false; nx\.focus\(\)/);
});
test("what's new shows a version and a date for every line", () => {
  const line = read("less.js").match(/const h = (CHANGELOG\.slice.+?\.join\(""\));/)[1], w = {}; vm.runInNewContext("var window = globalThis;" + read("changelog.js"), w);
  const html = new Function("CHANGELOG", "S", "esc", "return " + line)(w.CHANGELOG, { lang: "he" }, esc);
  for (const e of w.CHANGELOG) { assert.ok(html.includes(`<bdi>${e.version}</bdi>`), e.version); assert.ok(html.includes(e.date.split("-").reverse().map(Number).join(".")), e.date); }
});
test("filter row has an All chip that is pressed only when nothing is filtered, and clears everything", () => {
  const src = read("ui8.js"), w = src.match(/want\.unshift\((\{ key: "all".+?\})\);/)[1], on = (f, only) => new Function("tx", "fltOn", "S", "return " + w)(k => k, () => f, { only }).on;
  assert.equal(on(false, false), true); assert.equal(on(true, false), false); assert.equal(on(false, true), false);
  assert.match(src, /if \(b\.dataset\.all\) flt\.clear\(\);/);
});
test("moving to another screen closes the filter row, unless a filter is on", () => {
  const line = read("less.js").match(/document\.querySelector\("\.bottomnav"\)\.addEventListener\("click", ([^]*?), true\);/)[1];
  for (const on of [false, true]) {
    const cls = new Set(["open"]), attr = {}, f = new Function("chips", "b", "filter", "return " + line)({ querySelector: () => on ? {} : null, classList: { remove: c => cls.delete(c) } }, { setAttribute: (k, v) => { attr[k] = v; } }, () => {});
    f(); assert.equal(cls.has("open"), on); assert.equal(attr["aria-expanded"], on ? undefined : "false");
  }
});
test("typing or reopening while feedback is being sent does not allow a second send", async () => {
  const src = read("more.js"), on = {}; let release, calls = 0;
  const el = { "fb-btn": { addEventListener: (t, f) => { on.click = f; } }, "fb-text": { value: "abcd", focus() {} }, "fb-status": {} };
  const env = { $: id => el[id], t: k => k, S: { lang: "he" }, moreOnce: true, document: { querySelector: () => null }, navigator: { userAgent: "x" }, matchMedia: () => ({ matches: false }), pushApi: () => "", closeFeedback() {}, store: { get: (k, d) => d, set() {} }, setTimeout() {}, AbortSignal: {}, fetch: () => { calls++; return new Promise(r => { release = () => r({ ok: false, status: 500 }); }); } };
  const ready = new Function(...Object.keys(env), "let fbCloseTimer;" + cut(src, "var fbSending = false;", "\nfunction openFeedback") + "\n" + cut(src, 'if (moreOnce) $("fb-btn").addEventListener("click"', "\n});") + "\n});\nreturn fbReady;")(...Object.values(env));
  const first = on.click(); el["fb-text"].value = "abcde"; ready(); assert.equal(el["fb-btn"].disabled, true, "still off while sending");
  await on.click(); assert.equal(calls, 1); release(); await first; assert.equal(el["fb-btn"].disabled, false, "a failed send can be tried again");
});
test("All clears the chips and my-types-only together, and Clear empties the search", () => {
  const src = read("ui8.js"), body = cut(src, "      const b = e.target.closest(\"button\"); if (!b) return;\n      if (b.dataset.all)", "\n    }));");
  const S = { only: true }, flt = new Set(["heli"]), box = { checked: true };
  new Function("e", "S", "flt", "save", "$", "saveFlt", "drawChips", "tick", "drawNearList", body)({ target: { closest: () => ({ dataset: { all: "1" } }) } }, S, flt, () => {}, id => id === "only" ? box : { hidden: true }, () => {}, () => {}, () => {}, () => {});
  assert.equal(S.only, false); assert.equal(flt.size, 0); assert.equal(box.checked, false);
  const line = read("ideas3.js").match(/if \(e\.target\.closest\("\.srch-c"\)\) (\{.+?return; \})/)[1], i = { value: "abc", focus() { i.focused = true; } }; let drawn = 0;
  new Function("searchBox", "drawSearch", line)({ querySelector: () => i }, () => drawn++); assert.equal(i.value, ""); assert.equal(drawn, 1); assert.ok(i.focused);
});
test("the place button follows the location, and empty kid cards explain themselves", () => {
  const src = read("ideas.js"), log = [], wrap = src.match(/const baseWhere = drawWhere; (drawWhere = function .+?\};)/)[1];
  const f = new Function("baseWhere", "placeLock", "let drawWhere;" + wrap + "return drawWhere;")(x => { log.push("where " + x); return 5; }, () => log.push("lock")); assert.equal(f(1), 5); assert.deepEqual(log, ["where 1", "lock"]);
  for (const k of ["kAlbum0", "kPass0", "placeNoMe"]) assert.equal(src.match(new RegExp(`${k}: "[^"]+"`, "g")).length, 2, k);
  assert.match(src, /tx\(albN \? "kAlbumD" : "kAlbum0"/); assert.match(src, /tx\(ppN \? "kPassD" : "kPass0"/);
});
test("the quiz button gets its own markup and state back, also when no question was found", async () => {
  const src = read("ideas.js"), q = cut(src, "  async function quiz(trigger) {", "\n  function closeQuiz");
  for (const disabled of [false, true]) {
    const b = { isConnected: true, tagName: "BUTTON", innerHTML: "<b>A</b><small>B</small>", disabled, setAttribute() {}, removeAttribute() {}, focus() {}, set textContent(v) { this.innerHTML = v; } }; b.closest = () => b;
    const during = []; await new Function("quizInner", "tx", "document", "let quizBusy = false, quizBox = { querySelector: () => " + (disabled ? "null" : "B") + " };const B = arguments[3];" + q + "return quiz;")(async () => during.push(b.innerHTML, b.disabled), k => k, { activeElement: null, body: {} }, b)(b);
    assert.deepEqual(during, ["quizWait", true]); assert.equal(b.innerHTML, "<b>A</b><small>B</small>"); assert.equal(b.disabled, disabled);
  }
});
