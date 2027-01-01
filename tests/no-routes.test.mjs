// SCAN-76: כשמקור המסלולים כבוי, שלושת הכלים אומרים שאין נתון, ולא "לא"
import test from "node:test"; import assert from "node:assert/strict"; import { readFileSync } from "node:fs";
const read = f => readFileSync(new URL("../" + f, import.meta.url), "utf8"), cut = (s, a, b) => { const i = s.indexOf(a), j = s.indexOf(b, i); assert.ok(i >= 0 && j > i, a); return s.slice(i, j); };
const win = off => ({ srcOff: n => off && n === "adsbdb" });
test("my flights: no search form and a plain sentence; the saved list stays", async () => {
  const src = cut(read("ideas3.js"), "  const noRoutes = ", "  // ---------- חיפוש חי"); const open = async off => {
    const els = {}, el = k => els[k] ||= { hidden: false, textContent: "", value: "LY315", addEventListener() {}, innerHTML: "", focus() {} }; let click, asked = 0;
    new Function("window", "DEMO", "modal", "tx", "esc", "dayStr", "myList", "drawMap", "setTimeout", "lookup", "let mapObj = null;" + src + "myFlights();")(win(off), false, (_, h, f) => { click = f; assert.match(h, /LIST/); return { querySelector: el }; }, k => k, x => x, () => "2027-01-01", () => "LIST", () => {}, () => {}, async () => { asked++; return null; });
    await click({ target: { closest: s => s === "#i3-go" } }, { querySelector: el }); return [els[".i3-form"]?.hidden ?? false, els["#i3-msg"].textContent, asked]; };
  const list = new Function("noRoutes", "mine", "esc", "tx", cut(read("ideas3.js"), "  function myList() {", "  // רקע למפה קטנה") + "return myList();"); assert.equal(list(() => true, () => [], x => x, k => k), "", "no invitation to add a flight that cannot be added"); assert.match(list(() => false, () => [], x => x, k => k), /myEmpty/);
  assert.deepEqual(await open(true), [true, "myNoSrc", 0]); assert.deepEqual(await open(false), [false, "myNone", 1]);
});
test("who takes off over me: says there is no route data, and still shows who is climbing now", async () => {
  const src = cut(read("ideas2.js"), "  async function departures()", "\n  }\n") + "\n  }\n"; const open = async off => { const out = { innerHTML: "" }; let board = 0;
    await new Function("window", "S", "DEMO", "modal", "tx", "esc", "nowOver", "nameOf", "kmBetween", "TLV", "me", "board", "note", src + "return departures();")(win(off), { me: [32, 34.8] }, false, () => ({ querySelector: q => q === ".i2-dp" ? out : { remove() {} } }), k => k, x => x, () => [{ cpaKm: 2, cpaT: 60 }], () => "LY1", () => 10, [32, 34.9], null, async () => { board++; throw 0; }, () => {}); return [out.innerHTML, board]; };
  const [h, b] = await open(true); assert.match(h, /dpNow.*dpNoSrc/); assert.equal(b, 0); assert.match((await open(false))[0], /dpFail/);
});
test("passport: hidden while it is empty and cannot fill, kept with an explanation when it has flags", () => {
  const src = cut(read("ideas.js"), "  function passportHtml()", "  // האלבום נצייר"); const html = (off, pp) => new Function("window", "DEMO", "passport", "esc", "tx", "flag", "country", src + "return passportHtml();")(win(off), false, () => pp, x => x, k => k, c => "F" + c, c => c);
  assert.doesNotMatch(html(true, {}), /passportHint|passportEmpty|<h3/); assert.match(html(true, {}), /pp-quiz/); assert.match(html(true, { IL: { first: 1 } }), /passportOff.*FIL/); assert.match(html(false, {}), /passportHint.*passportEmpty/);
});
