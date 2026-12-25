// Master Audit 2026-12-22, שלב 5: A11Y-01/02 + quick wins UX-03/06/07/15/21/22
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const read = f => readFile(new URL("../" + f, import.meta.url), "utf8");
const [css, app, i5] = await Promise.all(["ui8.css", "app.js", "ideas5.js"].map(read));

test("A11Y-01/02: no giant programmatic focus rectangle; darker thicker plane outline", () => {
  assert.match(css, /\[tabindex="-1"\]:focus\{outline:none\}/);
  assert.match(css, /\.ac svg path,\.ac svg \.eng\{stroke:var\(--outline\);stroke-width:1\.6\}/);
});

test("UX-03/06/21/22: chips fade, compact demo bar, alerts capped at 520, compact landscape alert", () => {
  assert.match(css, /\.u8-chips\{-webkit-mask-image:linear-gradient/);
  assert.match(css, /\.alerts\{max-width:520px\}/);
  assert.match(css, /\.demobar\{bottom:calc\(var\(--navh\) \+ 10px\)/);
  assert.match(css, /@media\(max-height:500px\)\{html\.u8 \.alert\{min-height:48px/);
});

test("UX-07/15: bidi-isolated distance in Closest; settings search has a label", () => {
  assert.match(app, /<bdi>\$\{p\.km\.toFixed\(1\)\} \$\{t\("km"\)\}<\/bdi>/);
  assert.match(i5, /<label class="sr-only" for="set-search">/);
});
