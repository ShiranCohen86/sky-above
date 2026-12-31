// MKT-30: מערכת העיצוב החדשה. כבויה כברירת מחדל, ובלעדיה שום דבר לא משתנה; ניגודיות, פינות, רווחים וכפתורים נמדדים מהקובץ עצמו
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import vm from "node:vm";
const read = f => readFileSync(new URL("../" + f, import.meta.url), "utf8");
const css = read("design.css").replace(/\/\*[\s\S]*?\*\//g, "");

// מריץ את ui8.js עצמו. אחרי המתג הוא צריך דף מלא, ולכן שגיאה מאוחרת לא מעניינת כאן
function boot(search, saved, blocked) {
  const mem = new Map(saved ? [["sky-design", saved]] : []), added = [], classes = new Set();
  const g = { URLSearchParams, location: { search, hash: "" }, console, setTimeout() {}, sessionStorage: { getItem: () => null, setItem() {} },
    localStorage: { getItem: k => { if (blocked) throw new Error("blocked"); return mem.get(k) ?? null; }, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k) },
    document: { documentElement: { classList: { add: c => classes.add(c) } }, head: { appendChild: e => added.push(e) }, createElement: tag => ({ tag }), getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], addEventListener() {} } };
  g.window = g; vm.createContext(g);
  try { vm.runInContext(read("ui8.js"), g); } catch {}
  return { mem, classes, links: added.filter(e => e.tag === "link") };
}
test("the new design is off for everybody: nothing is loaded and no class is set", () => {
  for (const [q, s] of [["", null], ["?demo=1", null], ["?design=xyz", null], ["", "1"]]) {
    const r = boot(q, s); assert.equal(r.links.length, 0, q + s); assert.equal(r.classes.has("sky3"), false);
  }
  assert.equal(boot("?design=new", null, true).links.length, 0, "blocked storage keeps the current design");
});
test("?design=new turns it on for this device only, it is remembered, and ?design=old turns it off", () => {
  const on = boot("?design=new"); assert.equal(on.mem.get("sky-design"), "new"); assert.deepEqual(on.links.map(l => [l.rel, l.href]), [["stylesheet", "design.css"]]);
  assert.equal(on.classes.has("sky3"), false, "the class waits for the file, so a failed download leaves the current design");
  on.links[0].onload(); assert.equal(on.classes.has("sky3"), true);
  assert.equal(boot("", "new").links.length, 1, "next visit");
  const off = boot("?design=old", "new"); assert.equal(off.links.length, 0); assert.equal(off.mem.has("sky-design"), false);
});
test("every rule in the file needs the switch, and nothing comes from another site", () => {
  const rules = css.replace(/@font-face\{[^}]*\}/g, "").match(/[^{}]+(?=\{)/g).map(s => s.trim());
  assert.ok(rules.length > 15);
  const parts = s => { let d = 0, o = [""]; for (const c of s) { if (c === "(") d++; if (c === ")") d--; if (c === "," && !d) o.push(""); else o[o.length - 1] += c; } return o; };
  for (const r of rules) for (const p of parts(r)) assert.match(p, /^html\.sky3/, p);
  const urls = [...css.matchAll(/url\(([^)]+)\)/g)].map(m => m[1]); assert.equal(urls.length, 2);
  for (const u of urls) { assert.match(u, /^fonts\/fredoka-/); assert.ok(existsSync(new URL("../" + u, import.meta.url)), u); }
  assert.match(read("fonts/OFL.txt"), /Fredoka Project Authors/);
  assert.doesNotMatch(read("index.html"), /design\.css/, "not part of the first load");
});

const block = sel => Object.assign({}, ...[...css.matchAll(new RegExp("(?:^|})\\s*" + sel.replace(/\./g, "\\.") + "\\{([^}]*)\\}", "g"))].map(m => Object.fromEntries([...m[1].matchAll(/(--[\w-]+):([^;]+)/g)].map(x => [x[1], x[2].trim()]))));
const day = block("html.sky3"), night = { ...day, ...block("html.sky3.dark") };
const rgb = (v, T) => {
  let m = v.match(/^var\((--[\w-]+)\)$/); if (m) return rgb(T[m[1]], T);
  m = v.match(/^color-mix\(in srgb,(.+?) (\d+)%,(.+)\)$/); if (m) { const a = rgb(m[1], T), b = rgb(m[3], T), k = m[2] / 100; return a.map((x, i) => x * k + b[i] * (1 - k)); }
  const h = v.length === 4 ? "#" + [...v.slice(1)].map(c => c + c).join("") : v; assert.match(h, /^#[0-9a-f]{6}$/, v); return [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
};
const lum = c => { const [r, g, b] = c.map(v => v / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
const cr = (T, a, b) => { const [x, y] = [a, b].map(k => lum(rgb(T[k] || k, T))).sort((p, q) => q - p); return (x + .05) / (y + .05); };
test("text passes AA (4.5:1) by day and by night, and lines and planes pass 3:1", () => {
  for (const [name, T] of [["day", day], ["night", night]]) {
    for (const bg of ["--paper", "--page"]) for (const tx of ["--text", "--muted", "--sky", "--pick-tx", "--good", "--care", "--bad"]) assert.ok(cr(T, tx, bg) >= 4.5, `${name} ${tx} on ${bg}: ${cr(T, tx, bg).toFixed(2)}`);
    for (const [tx, bg] of [["--text", "--horizon"], ["--sky", "--horizon"], ["--on-sky", "--sky"], ["--text", "--sel-soft"], ["--ok-tx", "--ok-soft"], ["--warn-tx", "--warn-soft"], ["--err-tx", "--err-soft"], ["#fff", "--ok"], ["#fff", "--warn"], ["#fff", "--err"]])
      assert.ok(cr(T, tx, bg) >= 4.5, `${name} ${tx} on ${bg}: ${cr(T, tx, bg).toFixed(2)}`);
    for (const bg of ["--paper", "--page"]) assert.ok(cr(T, "--field-line", bg) >= 3, `${name} field line on ${bg}`);
  }
  assert.match(css, /::placeholder\{color:var\(--muted\);opacity:1\}/); assert.match(css, /:is\(input,select,textarea,\.tlvboard \.tb-q\)\{border-color:var\(--field-line\)\}/);
  assert.ok(cr(day, "--yellow", "#16233f") >= 3 && cr(day, "--pick", "#16233f") >= 3, "both plane colours against the outline");
});
test("eight colours, three corners, five spaces, 52px buttons, one yellow and one chosen colour", () => {
  for (const k of ["--sky", "--horizon", "--yellow", "--pick", "--text", "--good", "--care", "--bad"]) assert.match(day[k], /^#[0-9a-f]{6}$/, k);
  assert.deepEqual([day["--sky"], day["--horizon"], day["--yellow"], day["--pick"], day["--text"]], ["#0f62c4", "#d9f1ff", "#ffc629", "#ff5a36", "#12304f"]);
  assert.deepEqual(["--rad-s", "--rad-l", "--rad-full"].map(k => day[k]), ["16px", "24px", "999px"]);
  assert.deepEqual([1, 2, 3, 4, 5].map(i => day["--s" + i]), ["4px", "8px", "12px", "20px", "32px"]); assert.equal(day["--btn"], "52px");
  for (const m of css.matchAll(/border-radius:([^;}]+)/g)) assert.match(m[1], /^(0|var\(--rad-(s|l|full)\)|var\(--rad-l\) var\(--rad-l\) 0 0)$/, m[1]);
  assert.equal(night["--yellow"], day["--yellow"]); assert.equal(night["--pick"], day["--pick"]);
  // הצבעים שה-JS כותב לתוך style הם אלה שהקובץ מחליף
  const [, y, s] = read("app.js").match(/PLANE_YELLOW = "(#\w{6})", SELECTED_COLOR = "(#\w{6})"/);
  assert.ok(css.includes(`[style*="${y}"]{--c:var(--yellow)!important}`)); assert.ok(css.includes(`[style*="${s}"]{--c:var(--pick)!important}`));
});

test("the new files work offline once loaded: the worker keeps them on demand and never downloads them up front", () => {
  const src = read("sw.js"), cut = src.slice(0, src.indexOf("self.addEventListener")), g = { self: { addEventListener() {}, location: { origin: "https://x" } } };
  const { LAZY, SHELL } = vm.runInNewContext(cut + ";({LAZY:[...LAZY],SHELL:typeof SHELL==='undefined'?[]:[...SHELL]})", g);
  for (const f of ["design.css", "now.js", "less.js", "fonts/fredoka-hebrew-wght-normal.woff2", "fonts/fredoka-latin-wght-normal.woff2"]) { assert.ok(LAZY.includes(f), f); assert.ok(!SHELL.some(x => x.includes(f)), f); }
});
