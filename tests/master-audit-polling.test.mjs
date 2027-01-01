// Master Audit 2026-12-22, שלב 4: SCALE-01 polling אדפטיבי
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const app = await readFile(new URL("../app.js", import.meta.url), "utf8");

test("SCALE-01 + SCAN-38: every 12s when active (picked/approaching/stale), 15s when quiet, 30s on an empty sky", () => {
  assert.match(app, /nextLoadAt=Date\.now\(\)\+\(picked\|\|res\.stale\|\|\[\.\.\.planes\.values\(\)\]\.some\(p=>p\.approaching&&!p\.stale\)\?12e3:15e3\)/);
  assert.match(app, /setInterval\(\(\) => \{ if \(!document\.hidden && Date\.now\(\) >= nextLoadAt\) load\(\); \}, 2000\)/);
  assert.doesNotMatch(app, /Date\.now\(\) >= nextLoadAt\) load\(\); \}, 8000\)/, "no fixed 8s cycle for every open user and cell");
});
