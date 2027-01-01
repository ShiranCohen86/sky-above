// SCAN-73: מטוס בחירום אדום ומסומן בלי תנועה, ראשון ברשימות, וההתראה שלו תמיד למעלה. מילה אחת: חירום
import { test } from "node:test"; import assert from "node:assert/strict"; import { readFileSync, readdirSync } from "node:fs";
const read = f => readFileSync(new URL("../" + f, import.meta.url), "utf8"), app = read("app.js"), less = read("less.js"), ui8 = read("ui8.js"), ideas3 = read("ideas3.js");
test("SCAN-73: the one-yellow rule skips an emergency, and a mark stays without motion", () => {
  assert.match(less, /\.ac:not\(\.sel,\.sos\)\{--c:var\(--yellow\)!important\}/); assert.match(less, /\.ac\.sos::after[^}]*content:"!"/); assert.match(app, /p\.sos && !p\.stale \? SOS_COLOR/);
  assert.match(ui8, /sos \? SOS_COLOR : groupColor\(g\)/); assert.match(ideas3, /sos \? SOS_COLOR : typeof/); assert.equal(app.match(/SOS_COLOR = "(#\w+)"/)[1], "#dc2626");
});
test("SCAN-73: emergencies come first in the list and in search, the rest keeps its order, old data does not count", () => {
  const first = new Function(ui8.match(/const sosFirst1 = [^\n]+?\};/)[0] + "return sosFirst1;")(), P = (hex, sos = "", stale = false) => ({ hex, sos, stale });
  assert.deepEqual(first([P("a"), P("b", "general"), P("c", "radio", true), P("d")]).map(p => p.hex), ["b", "a", "c", "d"]); assert.match(ui8, /function renderRows\(body, list\) \{\n\s+list = sosFirst1\(list\);/);
  const res = new Function("searchPlanes", "q", "live", ideas3.match(/const all = searchPlanes\(q, live\)[^\n]+?\];/)[0] + "return res;")(() => [{ p: P("a") }, { p: P("old", "radio", true) }, { p: P("b", "general") }], "", []); assert.deepEqual(res.map(r => r.p.hex), ["b", "a", "old"]);
});
test("SCAN-73: a regular alert never lands above an emergency one; a new emergency goes on top", () => {
  const line = app.match(/const sl = !p\.sos[^\n]+/)[0], kids = [], el = (id, sos) => ({ id, className: "alert" + (sos ? " sos" : ""), after(b) { kids.splice(kids.indexOf(this) + 1, 0, b); } });
  const add = new Function("$", "b", "p", line), box = { get children() { return kids; }, prepend: b => kids.unshift(b) }, put = (id, sos) => add(() => box, el(id, sos), { sos });
  put("1", false); put("S", true); put("2", false); assert.deepEqual(kids.map(k => k.id), ["S", "2", "1"]); put("T", true); assert.deepEqual(kids.map(k => k.id), ["T", "S", "2", "1"]); put("3", false); assert.deepEqual(kids.map(k => k.id), ["T", "S", "3", "2", "1"]);
});
test("SCAN-73: one word in Hebrew for people: חירום", () => {
  const root = new URL("../", import.meta.url), files = [...readdirSync(root).filter(f => /\.(js|html)$/.test(f) && f !== "more.js"), "lib/saytpl-data.mjs"];
  for (const f of files) assert.deepEqual(read(f).replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g, "").match(/"[^"\n]*מצוקה[^"\n]*"/g) || [], [], f);
});
