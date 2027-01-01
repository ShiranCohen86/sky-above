// 2.48.7: הציור על המפה נבחר לפי הקבוצה, וכל מטוס צבאי צויר כמטוס קרב: גם Black Hawk, הרקולס ותדלוק
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
const read = f => readFileSync(new URL("../" + f, import.meta.url), "utf8");
const app = read("app.js"), line = n => app.match(new RegExp(`^const ${n} = .*$`, "m"))[0];
const ctx = { ACINFO: {}, Intl, console };
ctx.window = ctx.globalThis = ctx;
vm.createContext(ctx);
vm.runInContext(read("cats.js"), ctx);
vm.runInContext(app.slice(app.indexOf("const SHAPES = {"), app.indexOf("const SIZE =")) + "\nthis.SHAPES = SHAPES; this.planeShape = typeof planeShape === 'function' ? planeShape : p => shapeFor('mil'); this.INFO = typeof ACINFO === 'object' ? ACINFO : {};", ctx);
const is = (type, want) => {
  const info = ctx.INFO[type]; assert.ok(info, type + " in table");
  const got = Object.keys(ctx.SHAPES).find(k => ctx.SHAPES[k] === ctx.planeShape({ info, pre: "", mil: !!info.mil }));
  assert.equal(got, want, `${type} (${info.en})`);
};

test("military aircraft are drawn as what they are, not all as fighters", () => {
  is("H60", "heli"); is("C130", "wide"); is("C17", "wide"); is("K35R", "wide"); is("G550", "jet"); is("P8", "jet"); // הכרעת בעלים 23.12.2026
  is("F16", "fighter"); is("F35", "fighter");
  assert.equal(ctx.planeShape({ info: {}, pre: "", mil: true }), ctx.SHAPES.jet, "military of unknown type is a regular plane (MKT-05)");
});

test("every drawing of a plane uses the shape rule, colour and filters keep the group", () => {
  const drawn = f => read(f).split("\n").filter(l => !l.startsWith('if (typeof planeShape') && !(f === 'ideas3.js' && l.includes('typeof planeShape === "function" ? planeShape(p) :'))).join("\n"); // בלי שורות הגיבוי לגרסה ישנה
  for (const f of ["app.js", "more.js", "ideas.js", "ideas3.js"]) assert.doesNotMatch(drawn(f), /shapeFor\((?:planeGroup\(|g\))/, f);
  assert.match(app, /if \(p\.shape !== sh\)/, "marker redraws when the type arrives later, also inside the same group");
  assert.match(app, /c === "fighter" \|\| p\.mil \|\| p\.info\.mil\) return "mil"/, "military filter unchanged");
});

test("new lazy files work with an older cached app.js that has no planeShape", () => {
  for (const f of ["more.js", "ideas.js"]) {
    const l = read(f).split("\n").find(x => x.startsWith("if (typeof planeShape"));
    const c = { shapeFor: g => "shape:" + g, planeGroup: () => "heli" }; c.window = c; vm.createContext(c);
    vm.runInContext(l, c);
    assert.equal(c.planeShape({}), "shape:heli", f);
  }
});

test("military transports are scaled by their shape, not as fighters", () => {
  const src = app.match(/scale\(\$\{(.*?SIZE\[g\] \|\| 1)\}\)/)?.[1]; assert.ok(src);
  vm.runInContext(line("SIZE") + "\nthis.scaleOf = (p, g, sh = planeShape(p)) => " + src, ctx);
  const of = (t, g) => ctx.scaleOf({ info: ctx.INFO[t], pre: "", mil: g === "mil" }, g);
  assert.equal(of("C17", "mil"), of("B77W", "wide")); assert.ok(of("C5M", "mil") > of("B738", "narrow"));
  assert.equal(of("F16", "mil"), .98); assert.equal(of("B738", "narrow"), 1);
  assert.match(app, /p\.cats\?\.includes\(c\.id\) && c\.id !== "over"\)\.map/, "sheet opened from a notification before the first categories pass");
});

test("share card takes every path of the drawing: a helicopter has a rotor and a body", () => {
  const src = read("more.js").match(/const shape = (\[\.\.\.\(p\.info \? planeShape\(p\)[^\n]*?\.map\(m => m\[1\]\));/)?.[1]; assert.ok(src);
  const d = vm.runInContext(`(p => ${src})`, ctx)({ info: ctx.INFO.H60, pre: "", mil: true });
  for (const m of ctx.SHAPES.heli.matchAll(/ d="([^"]+)"/g)) assert.ok(d.includes(m[1]));
  assert.equal(d.length, 2, "rotor and body, each drawn by itself");
});
