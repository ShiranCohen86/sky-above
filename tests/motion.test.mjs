// תנועה חלקה: מטמון מקור לא מאפס שעון, תיקון לא מזנק, ~30fps
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const app = await readFile(new URL("../app.js", import.meta.url), "utf8");
const css = await readFile(new URL("../style.css", import.meta.url), "utf8");
test("identical fast report keeps prediction clock", () => {
  assert.match(app, /p\.lat0===a\.lat&&p\.lon0===a\.lon&&a\.gs>30&&p\.t0<t0\)t0=p\.t0/);
});
test("correction speed never faster than plane speed", () => {
  assert.match(app, /p\.eTau=Math\.min\(2e4,Math\.max\(900,eKm\*3\.6e6\/Math\.max\(p\.kmh,60\)\)\)/);
  assert.match(app, /Math\.exp\(\(p\.eAt - Date\.now\(\)\) \/ \(p\.eTau \|\| 900\)\)/);
  // 850m error at 600kmh: tau>=900ms old gave +3400kmh surge; new tau caps extra at plane speed
  const tau = Math.min(20000, Math.max(900, .85 * 3600000 / Math.max(600, 60)));
  assert.ok(.85 / (tau / 1000) * 3600 <= 610);
});
test("markers move at ~30fps with rotation, no rubber transition", () => {
  assert.match(app, /t-lf>32/);
  assert.doesNotMatch(app, /setInterval\(moveMarkers, 100\)/);
  assert.doesNotMatch(css, /\.ac svg\{[^}]*transition:transform/);
});
