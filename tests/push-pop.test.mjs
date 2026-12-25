import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const sw = readFileSync(new URL("../sw.js", import.meta.url), "utf8");
const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const hub = readFileSync(new URL("../lib/pushhub.mjs", import.meta.url), "utf8");
const worker = readFileSync(new URL("../worker/src/index.js", import.meta.url), "utf8");
test("2.55.2 SW quiets duplicate stage only while app visible", () => {
  assert.match(sw, /visibilityState === "visible"/);
  assert.match(sw, /visible \|\| !n\.silent/);
});
test("2.55.2 sync flushes on hide and force during flight is not swallowed", () => {
  assert.match(app, /pagehide.*pushSync\(false, true\)/);
  assert.match(app, /const f = pushForce; pushForce = false/);
  assert.match(app, /if \(pushForce\) pushSync\(\)/);
});
test("2.55.2 TTL floor, silent extras do not burn cap, cap state returned", () => {
  assert.match(hub, /const ttl = pushTtl\(600\)/);
  assert.match(hub, /capUsed, capMax: DAILY_CAP, quietNow/);
});
test("2.55.2 cron flushes due stages before scan", () => {
  assert.ok(worker.indexOf("flushTests(this.ctx.storage)") < worker.indexOf("await flushIncidents"));
});

test("minimized/closed push pops unless already popped non-silent (watch, no duplicate)", () => {
  assert.match(sw, /visible \|\| !n\.silent/);
  assert.match(app, /!document\.hidden \|\| !n\.silent/);
  assert.match(sw, /renotify: true/); assert.match(app, /renotify: true/);
});
