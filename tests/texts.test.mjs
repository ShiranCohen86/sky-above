// MKT-22: כל הטקסטים בשתי השפות. מפתח חסר, משתנה שנשכח בתרגום או קריאה למפתח שלא קיים נתפסים כאן
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const root = new URL("../", import.meta.url), read = f => readFileSync(new URL(f, root), "utf8");
// סוף האובייקט: סופרים סוגריים ומדלגים על מחרוזות והערות
function literal(src, at) {
  let d = 0, q = "";
  for (let i = src.indexOf("{", at); i < src.length; i++) {
    const c = src[i];
    if (q) { if (c === "\\") i++; else if (c === q) q = ""; continue; }
    if (c === '"' || c === "'" || c === "`") q = c;
    else if (c === "/" && src[i + 1] === "/") i = src.indexOf("\n", i);
    else if (c === "/" && src[i + 1] === "*") i = src.indexOf("*/", i) + 1;
    else if (c === "{") d++;
    else if (c === "}" && !--d) return src.slice(src.indexOf("{", at), i + 1);
  }
  throw new Error("no end");
}
const files = readdirSync(root).filter(f => f.endsWith(".js") && /^\s*const TX = \{/m.test(read(f)));
const vars = v => typeof v === "string" ? [...new Set(v.match(/\{\w+\}/g) || [])].sort().join() : "";
const flat = (o, p = "") => Object.entries(o).flatMap(([k, v]) => v && typeof v === "object" && !Array.isArray(v) ? flat(v, p + k + ".") : [[p + k, v]]);

test("every text file has the same keys and the same variables in Hebrew and in English", () => {
  assert.ok(files.length >= 10, files.join());
  for (const f of files) {
    const src = read(f), TX = new Function("return " + literal(src, src.search(/^\s*const TX = \{/m)))(), he = new Map(flat(TX.he)), en = new Map(flat(TX.en));
    assert.deepEqual([...en.keys()].filter(k => !he.has(k)), [], f + ": only in English");
    assert.deepEqual([...he.keys()].filter(k => !en.has(k)), [], f + ": only in Hebrew");
    for (const [k, v] of he) {
      assert.equal(vars(en.get(k)), vars(v), `${f} ${k}: variables`);
      if (Array.isArray(v)) assert.equal(en.get(k).length, v.length, `${f} ${k}: list length`);
      if (typeof en.get(k) === "string") assert.doesNotMatch(en.get(k), /[א-ת]/, `${f} ${k}: Hebrew inside the English text`);
    }
  }
});
test("every text the code asks for exists", () => {
  for (const f of files) {
    const src = read(f), TX = new Function("return " + literal(src, src.search(/^\s*const TX = \{/m)))();
    if (!/(const|function) tx\b/.test(src)) continue;
    const missing = [...new Set([...src.matchAll(/\btx\("(\w+)"(?=[,)])/g)].map(m => m[1]))].filter(k => !(k in TX.he));
    assert.deepEqual(missing, [], f);
  }
});
test("changing the language leaves no text of the old one: the spoken status is cleared, the search button follows at once", () => {
  const app = read("app.js"), i = app.indexOf('$("lang").addEventListener("change",e=>'), src = app.slice(i, app.indexOf("tick();});", i) + 10);
  const els = new Map(), on = {}, noop = () => {};
  const $ = id => { if (!els.has(id)) els.set(id, { id, hidden: true, textContent: "", addEventListener: (ev, fn) => { on[id + ":" + ev] = fn; } }); return els.get(id); };
  const S = { lang: "he" }, heard = [], i3 = read("ideas3.js"), j = i3.indexOf("  const searchBtnLabel = "), follow = i3.slice(j, i3.indexOf("\n", i3.indexOf("searchBtnLabel); //", j)));
  const attrs = { "aria-label": "חיפוש" }, span = { textContent: "חיפוש" };
  els.set("search-btn", { getAttribute: k => attrs[k], setAttribute: (k, v) => { attrs[k] = v; }, querySelector: () => span });
  $("data-live").textContent = "החיבור לנתוני הטיסות חזר";
  const names = ["save", "applyLang", "pushSync", "drawCats", "pushStatus", "drawWhere", "drawExtra", "drawInactive", "drawNearList", "drawSheet", "tick"];
  new Function("$", "S", "booted", "window", "dispatchEvent", ...names, src)($, S, true, {}, e => heard.forEach(([t, f]) => t === e.type && f()), ...names.map(() => noop));
  new Function("$", "tx", "addEventListener", follow)(id => id === "lang" ? null : $(id), () => S.lang === "en" ? "Search" : "חיפוש", (t, f) => heard.push([t, f]));
  on["lang:change"]({ target: { value: "en" } });
  assert.equal($("data-live").textContent, "");
  assert.equal(attrs["aria-label"], "Search"); assert.equal(span.textContent, "Search");
});
