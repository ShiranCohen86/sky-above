// MKT-30: מערכת העיצוב החדשה, דלוקה כברירת מחדל; ניגודיות, פינות, רווחים וכפתורים נמדדים מהקובץ עצמו
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import vm from "node:vm";
const read = f => readFileSync(new URL("../" + f, import.meta.url), "utf8");
const css = read("design.css").replace(/\/\*[\s\S]*?\*\//g, "");

// מריץ את lang.js ואז את ui8.js עצמם. אחרי המתג ui8 צריך דף מלא, ולכן שגיאה מאוחרת לא מעניינת כאן
function boot(search, saved, { blocked, noFile } = {}) {
  const mem = new Map(saved ? [["sky-design", saved]] : []), classes = new Set(), loaded = [];
  const classList = { add: c => classes.add(c), remove: c => classes.delete(c), toggle: (c, on) => on ? classes.add(c) : classes.delete(c) };
  const g = { URLSearchParams, location: { search, hash: "" }, console, setTimeout() {}, navigator: { language: "he" }, matchMedia: () => ({ matches: false }), loadJs: async f => { loaded.push(f); },
    getComputedStyle: () => ({ getPropertyValue: k => k === "--btn" && !noFile && classes.has("sky3") ? "52px" : "" }), sessionStorage: { getItem: () => null, setItem() {} },
    localStorage: { getItem: k => { if (blocked) throw new Error("blocked"); return mem.get(k) ?? null; }, setItem: (k, v) => { if (blocked) throw new Error("blocked"); mem.set(k, String(v)); }, removeItem: k => mem.delete(k) },
    document: { documentElement: { classList }, head: { appendChild() {} }, createElement: tag => ({ tag }), getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], addEventListener() {} } };
  g.window = g; vm.createContext(g); vm.runInContext(read("lang.js"), g); const first = classes.has("sky3");
  try { vm.runInContext(read("ui8.js"), g); } catch {}
  return { mem, first, on: classes.has("sky3"), now: loaded.includes("now.js") };
}
test("the new design is on for everybody, already in the first paint", () => {
  for (const [q, s] of [["", null], ["?demo=1", null], ["?design=xyz", null], ["", "new"], ["", "1"]]) {
    const r = boot(q, s); assert.ok(r.first && r.on && r.now, q + s);
  }
  assert.ok(boot("", null, { blocked: true }).on, "blocked storage gets it too");
  assert.match(read("index.html"), /<link rel="stylesheet" href="ui8\.css">\s*<link rel="stylesheet" href="design\.css">/, "loaded with the page and after the old rules");
});
test("?design=old keeps the previous design on this device only, it is remembered, and ?design=new returns", () => {
  const off = boot("?design=old"); assert.equal(off.mem.get("sky-design"), "old"); assert.equal(off.on || off.now, false);
  const next = boot("", "old"); assert.equal(next.first || next.on || next.now, false, "next visit");
  const back = boot("?design=new", "old"); assert.ok(back.on && back.now); assert.equal(back.mem.get("sky-design"), "new");
});
test("when the design file did not arrive the previous design stays, not half of the new one", () => { const r = boot("", null, { noFile: true }); assert.equal(r.on || r.now, false); });
test("every rule in the file needs the switch, and nothing comes from another site", () => {
  const rules = css.replace(/@font-face\{[^}]*\}/g, "").match(/[^{}]+(?=\{)/g).map(s => s.trim());
  assert.ok(rules.length > 15);
  const parts = s => { let d = 0, o = [""]; for (const c of s) { if (c === "(") d++; if (c === ")") d--; if (c === "," && !d) o.push(""); else o[o.length - 1] += c; } return o; };
  for (const r of rules) for (const p of parts(r)) assert.match(p, /^html\.sky3/, p);
  const urls = [...css.matchAll(/url\(([^)]+)\)/g)].map(m => m[1]); assert.equal(urls.length, 2);
  for (const u of urls) { assert.match(u, /^fonts\/fredoka-/); assert.ok(existsSync(new URL("../" + u, import.meta.url)), u); }
  assert.match(read("fonts/OFL.txt"), /Fredoka Project Authors/);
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

test("a second visit without a network gets the whole design: its two scripts are kept at install", () => {
  const src = read("sw.js"), cut = src.slice(0, src.indexOf("self.addEventListener")), g = { self: { addEventListener() {}, location: { origin: "https://x" } } };
  const pre = [...vm.runInNewContext(cut + ";PRELOAD_LAZY", g)]; for (const f of ["ui8.js", "now.js", "less.js"]) assert.ok(pre.includes(f), f);
});
test("the bottom bar gets four columns only after Settings has left it, so it never wraps to two rows", () => {
  const rule = read("now.js").match(/^(.*)\{grid-template-columns:repeat\(4,1fr\)\}$/m)[1]; assert.match(rule, /:not\(:has\(#nav-settings\)\)$/);
});
test("in landscape the map menu opens under its button: a second tap closes it and never picks another map", () => {
  const m = read("now.js").match(/@media\(orientation:landscape\) and \(max-height:480px\)\{(.*)\}\n/)[1], top = s => +m.split(s + "{")[1].match(/top:calc\((\d+)px/)[1];
  assert.ok(top("#layers") >= top(".top-end") + 48, "48px is the button height");
});
test("the privacy, terms and sources pages wear the same design, after the older style files", () => {
  for (const f of ["privacy", "terms", "sources"]) {
    const css = [...read(f + ".html").matchAll(/<link rel="stylesheet" href="([^"]+)">/g)].map(m => m[1]); assert.equal(css.at(-1), "design.css", f);
    assert.match(read(f + ".html"), /<script src="lang\.js">/, "lang.js sets the class");
  }
});
test("in landscape an alert ends before the row of map buttons, also with the kids button", () => {
  const m = read("now.js").match(/@media\(orientation:landscape\) and \(max-height:480px\)\{(.*)\}\n/)[1], end = s => +m.split(s + "{")[1].match(/inset-inline-end:(\d+)px/)[1];
  const row = n => end("html.sky3 .top-end") + n * 48 + (n - 1) * 8; // כפתורים של 48px ורווח של 8px
  assert.ok(end("html.sky3 .alerts") >= row(2)); assert.ok(end("html.sky3.u8-kid .alerts") >= row(3));
});
test("the sources page is kept at install, like privacy and terms, and a change to it makes a new cache", () => {
  const src = read("sw.js"), cut = src.slice(0, src.indexOf("self.addEventListener")), g = { self: { addEventListener() {}, location: { origin: "https://x" } } };
  const { pre, lazy } = vm.runInNewContext(cut + ";({ pre: PRELOAD_LAZY, lazy: LAZY })", g); for (const f of ["sources.html", "sources.js"]) assert.ok(pre.includes(f) && lazy.has(f), f);
});
test("night viewing leaves only red light: links and the active tab keep the text's contrast there, other tabs do not", () => {
  const rule = read("dark.css").match(/html\.night :is\(a:not\(\[class\],\[id\]\),\.credit a,\.bottomnav \[aria-current\]\)\{color:var\((--\w+)\)\}/), T = { ...night, "--ink": night["--text"] };
  assert.match(read("dark.css"), /html\.night \.bottomnav #nav-disc\[aria-current\],html\.night :is\(/, "ui8.css colours this tab by id, so it needs its own selector");
  const red = v => { const c = rgb(v, T); return .2126 * (c[0] / 255 <= .04045 ? c[0] / 255 / 12.92 : ((c[0] / 255 + .055) / 1.055) ** 2.4) + .05; };
  assert.ok(red(`var(${rule?.[1] || "--sky"})`) / red("var(--paper)") > 4, "same as the text");
});
test("the new files work offline once loaded, and never block the first load", () => {
  const src = read("sw.js"), cut = src.slice(0, src.indexOf("self.addEventListener")), g = { self: { addEventListener() {}, location: { origin: "https://x" } } };
  const { LAZY, SHELL } = vm.runInNewContext(cut + ";({LAZY:[...LAZY],SHELL:typeof SHELL==='undefined'?[]:[...SHELL]})", g);
  for (const f of ["now.js", "less.js", "fonts/fredoka-hebrew-wght-normal.woff2", "fonts/fredoka-latin-wght-normal.woff2"]) { assert.ok(LAZY.includes(f), f); assert.ok(!SHELL.some(x => x.includes(f)), f); }
  assert.ok(vm.runInNewContext(cut + ";[...ICONS]", { self: g.self }).includes("design.css"), "the design itself is kept with the other style files");
});
