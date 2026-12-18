import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const css = readFileSync(new URL("../style.css", import.meta.url), "utf8");

test("map comes after the on-screen controls, so Tab reaches buttons before planes", () => {
  const main = html.slice(html.indexOf("<main"), html.indexOf("</main>"));
  const mapAt = main.indexOf('id="map"');
  assert.ok(mapAt > 0);
  for (const id of ["count", "layers-btn", "legend-btn", "locate", "zoom-in", "zoom-out", "info-btn", "feedback-fab"]) {
    const at = main.indexOf(`id="${id}"`);
    assert.ok(at > 0 && at < mapAt, `${id} should come before the map`);
  }
});

test("map keeps its own stacking context below the controls", () => {
  assert.match(css, /#map\{[^}]*z-index:0/);
});
