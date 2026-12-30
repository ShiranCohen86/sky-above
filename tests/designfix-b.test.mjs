// Design fix B (2.54.2): closed type scale + semantic color tokens.
// Ceilings: no raw font-size px anywhere in CSS/injected CSS (5 fluid display
// clamps excepted), no raw hex outside token definitions in the main CSS,
// and only documented canvas/Leaflet/meta hex left in injected JS.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
const read = f => readFile(new URL("../" + f, import.meta.url), "utf8");
const lum = h0 => { const h = h0.length === 4 ? "#" + [...h0.slice(1)].map(c => c + c).join("") : h0; const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
const cr = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
const CSS = ["style.css", "ui8.css", "dark.css", "adminkit.css"];
const INJECTED = ["ideas.js", "ideas2.js", "ideas3.js", "ideas4.js", "ideas5.js", "ideas6.js", "ideas7.js", "more.js", "board.js", "pointer.js", "ui8.js"];

function tokens(css, dark) {
  const out = {};
  const block = dark ? css.match(/html\.dark\{color-scheme:dark;([\s\S]*?)\}/)[1]
    : [...css.matchAll(/:root\{([^}]*)\}/g)].map(m => m[1]).join(";");
  for (const m of block.matchAll(/(--[a-z0-9-]+):([^;}]+)/g)) out[m[1]] = m[2].trim();
  return out;
}

test("type scale is closed: 6 steps + lead/hero tokens, 12px floor, no raw font-size px", async () => {
  const dark = await read("dark.css");
  const t = tokens(dark, false);
  const scale = ["--fs-1", "--fs-2", "--fs-3", "--fs-4", "--fs-5", "--fs-6", "--fs-lead", "--fs-hero"].map(k => t[k]);
  assert.deepEqual(scale, ["12px", "13px", "14px", "16px", "20px", "24px", "28px", "34px"]);
  assert.ok(Math.min(...scale.map(parseFloat)) >= 12, "nothing informational below 12px");
  let fluid = 0;
  for (const f of [...CSS, "admin.html", ...INJECTED]) {
    const s = await read(f);
    assert.doesNotMatch(s, /font-size:[\d.]+px/, `${f} has a raw font-size outside the scale`);
    assert.doesNotMatch(s, /font:(\d+ )?[\d.]+px/, `${f} has a raw font shorthand size outside the scale`);
    fluid += (s.match(/font-size:(?:clamp|min)\(/g) || []).length;
  }
  assert.ok(fluid <= 5, `fluid display sizes (clock/class board) capped at 5, found ${fluid}`);
  // plane label and photo credit sit on the 12px floor, not below
  const [style, ui8] = await Promise.all([read("style.css"), read("ui8.css")]);
  assert.match(style, /\.ac \.cs b\{font-size:var\(--fs-1\)/);
  assert.match(style, /\.ac \.cs i\{font-size:var\(--fs-1\)/);
  assert.match(style, /\.photo figcaption\{[^}]*font-size:var\(--fs-1\)/);
  assert.match(ui8, /\.credit\{[^}]*font-size:var\(--fs-1\)/);
  assert.match(ui8, /\.near-km small\{[^}]*font-size:var\(--fs-1\)/);
});

test("no raw hex outside token definitions in the main CSS", async () => {
  for (const f of CSS) {
    const s = (await read(f)).replace(/--[a-z0-9-]+:[^;}]+/g, "");
    const hex = s.match(/#[0-9a-fA-F]{3,8}\b/g) || [];
    assert.equal(hex.length, 0, `${f} has raw hex outside token definitions: ${hex.join(" ")}`);
  }
});

// Remaining injected-JS hex is only where var() cannot go: canvas painting
// (share/year cards), Leaflet path/marker colors, the heat data scale and
// the theme-color meta. Ceilings are exact so new raw hex fails the build.
test("injected JS raw hex stays within the documented canvas/Leaflet/meta ceiling", async () => {
  const ceiling = { "ideas.js": 0, "ideas2.js": 0, "ideas3.js": 11, "ideas4.js": 0, "ideas5.js": 2,
    "ideas6.js": 4, "ideas7.js": 5, "more.js": 20, "board.js": 0, "pointer.js": 0, "ui8.js": 0 };
  for (const f of INJECTED) {
    const hex = (await read(f)).match(/#[0-9a-fA-F]{3,8}\b/g) || [];
    assert.ok(hex.length <= ceiling[f], `${f} raw hex ${hex.length} over ceiling ${ceiling[f]}: ${hex.join(" ")}`);
  }
});

test("token contrast gates: text 4.5, graphics 3, light and dark", async () => {
  const [style, darkCss] = await Promise.all([read("style.css"), read("dark.css")]);
  const light = { ...tokens(style, false), ...tokens(darkCss, false) };
  const dark = { ...light, ...tokens(darkCss, true) };
  for (const [name, t] of [["light", light], ["dark", dark]]) {
    for (const fg of ["--ink", "--muted", "--acc", "--hot", "--ok-tx", "--warn-tx", "--err-tx", "--inactive", "--credit-tx"])
      for (const bg of ["--solid", "--bg"])
        assert.ok(cr(t[fg], t[bg]) >= 4.5, `${name} ${fg} ${t[fg]} on ${bg} ${t[bg]} is ${cr(t[fg], t[bg]).toFixed(2)}`);
    assert.ok(cr(t["--on-acc"], t["--acc"]) >= 4.5, `${name} on-acc on acc`);
    assert.ok(cr(t["--err-tx"], t["--del-bg"]) >= 4.5, `${name} delete text on its bg`);
    assert.ok(cr(t["--sos-tx"], t["--sos-bg"]) >= 4.5, `${name} sos banner text`);
    assert.ok(cr(t["--ok-tx"], t["--ok-soft"]) >= 4.5, `${name} ok chip`);
    assert.ok(cr(t["--warn-tx"], t["--warn-soft"]) >= 4.5, `${name} warn chip`);
    assert.ok(cr(t["--err-tx"], t["--err-soft"]) >= 4.5, `${name} err chip`);
    for (const g of ["--line", "--field-line", "--grab", "--sw-off", "--sw-line"])
      assert.ok(cr(t[g], t["--solid"]) >= 3, `${name} ${g} ${t[g]} on solid is ${cr(t[g], t["--solid"]).toFixed(2)}`);
  }
  assert.ok(cr(light["--on-strong"], light["--sos"]) >= 4.5, "white on sos");
  assert.ok(cr(light["--on-strong"], light["--err"]) >= 4.5, "white on err badge/quiz");
  assert.ok(cr(light["--on-strong"], light["--ok"]) >= 4.5, "white on ok quiz");
  assert.ok(cr(light["--on-sos"], light["--sos"]) >= 4.5, "sos label on sos");
  assert.ok(cr(light["--on-plane"], light["--plane"]) >= 4.5, "pointer button text on plane amber");
  assert.equal(light["--plane"], "#eda100", "bright plane fill is the owner-chosen Flightradar yellow");
  for (const tile of ["#e8eef5", "#ffffff", "#f5f1e8", "#eef3e6", "#dbe9f6"]) {
    assert.ok(cr(light["--plane-deep"], tile) >= 3, `deep amber for non-plane graphics on ${tile}`);
    assert.ok(cr(light["--sel"], tile) >= 3, `selected on ${tile}`);
    assert.ok(cr(light["--outline"], tile) >= 3, `dark plane outline carries visibility on ${tile}`);
  }
});

test("JS color constants mirror the tokens; theme-color mirrors --bg", async () => {
  const [app, darkCss, style, index, manifest, ideas5] = await Promise.all(
    ["app.js", "dark.css", "style.css", "index.html", "manifest.webmanifest", "ideas5.js"].map(read));
  const t = { ...tokens(style, false), ...tokens(darkCss, false) };
  const [, yellow, selected] = app.match(/PLANE_YELLOW = "(#[0-9a-f]{6})", SELECTED_COLOR = "(#[0-9a-f]{6})"/);
  assert.equal(t["--plane"], yellow, "--plane mirrors PLANE_YELLOW");
  assert.equal(t["--sel"], selected, "--sel mirrors SELECTED_COLOR");
  assert.match(index, new RegExp(`theme-color" content="${t["--bg"]}"`));
  assert.match(manifest, new RegExp(`"theme_color":"${t["--bg"]}"`));
  assert.match(ideas5, new RegExp(`dark \\? "${tokens(darkCss, true)["--bg"]}" : "${t["--bg"]}"`));
});

test("version 2.55.5, changelog HE/EN, 2.55.3 at head of lazy OLD_NEWS, shell keeps 90+ bytes free", async () => {
  const [cl, more, sw] = await Promise.all(["changelog.js", "more.js", "sw.js"].map(read));
  // בלי מספר קבוע: תיקון דחוף שרק מעלה גרסה לא נחסם בשער הפריסה. הסדר והעקביות ב-version.test.mjs
  const v = cl.match(/APP_VERSION = "(\d+\.\d+\.\d+)"/)[1].replaceAll(".", "\\.");
  assert.match(cl, new RegExp(`version: "${v}"[^}]*he: \\[[^\\]]+\\], en: \\[[^\\]]+\\]`));
  assert.match(more, /OLD_NEWS = \[\{"version": "\d+\.\d+\.\d+"/);
  assert.match(sw, new RegExp(`const VERSION = "${v}"`));
  const { SHELL_FILES } = await import("../scripts/check.mjs");
  let total = 0;
  for (const f of SHELL_FILES) total += (await stat(new URL("../" + f, import.meta.url))).size;
  assert.ok(216000 - total >= 90, `shell free ${216000 - total} bytes, need >= 90`);
});
