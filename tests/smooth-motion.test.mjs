import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
const app = fs.readFileSync(new URL("../app.js", import.meta.url), "utf8");
test("smooth motion: short prediction, soft correction, fade+drop, fast active polling", () => {
  assert.match(app, /function pos\(p, cap = 60\)/, "prediction capped at 60s, aligned with PREDICT_MAX_S");
  assert.match(app, /Math\.exp\(\(p\.eAt - Date\.now\(\)\) \/ \(p\.eTau \|\| 900\)\)/, "adaptive correction: never faster than the plane");
  assert.match(app, /dropOld\(now, lost \? 9e4 : 2e4\)/, "absent from fresh data ~20s -> gone");
  assert.match(app, /dropOld\(Date\.now\(\), 9e4\)/, "no-data/reconnect keeps last planes longer (quiet reconnect rule)");
  assert.match(app, /const fo = dim \? 1 : Math\.max\(\.25, 1 - Math\.max\(0, Date\.now\(\) - p\.seen - 8e3\) \/ 16e3\)/, "fade after 8s without a report, dim never overridden");
  assert.match(app, /ac\.style\.opacity = \(ac\._fo = fo\) < 1 \? fo : ""/, "full opacity clears inline style so stale/dim classes rule");
  assert.match(app, /\? 5000 : 15000\)/, "5s polling when picked/approaching/stale, 15s quiet (server cell cache still gates source quota)");
});
