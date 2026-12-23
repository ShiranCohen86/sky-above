// Master Audit 2026-12-22, שלב 3: SA-SEC-04 צמצום /health ציבורי
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const read = f => readFile(new URL("../" + f, import.meta.url), "utf8");
const [worker, live, admin] = await Promise.all(
  ["worker/src/index.js", "scripts/live-check.mjs", "admin.js"].map(read));

test("public /health returns ok only; details move behind admin auth", () => {
  const pub = worker.slice(worker.indexOf('u.pathname === "/health"'));
  // סקירה 23.12, ממצא 1: נוסף ביט fault (תקלה אמיתית), עדיין בלי פירוט
  assert.match(pub, /return json\(req, \{ ok: h\.ok, degraded: !!\(h\.degraded \|\| h\.pushState === "dead"\), fault, service: "sky-above" \}, h\.ok \? 200 : 503/);
  assert.doesNotMatch(pub.slice(0, 700), /subs|quotaWarn|\.\.\.h/, "no subs/quota/timing leak in public health");
  const adm = worker.indexOf('u.pathname === "/admin/health"');
  assert.ok(adm > worker.indexOf('u.pathname.startsWith("/admin/")'), "detailed health is inside the admin-auth block");
  assert.match(worker.slice(adm, adm + 500), /\.\.\.h, service: "sky-above", subs: m\?\.subs \?\? null, quotaWarn/);
  assert.match(admin, /get\("\/admin\/overview"\)/, "admin screen shows the detailed state (2.49: inside the overview)");
  assert.match(admin, /H\.scanState/);
});

test("live-check works with the minimal public health and still fails when not ok", async () => {
  const { checks } = await import("../scripts/live-check.mjs");
  const mk = body => async () => ({ status: body.ok ? 200 : 503, json: async () => body });
  assert.equal(await checks.health("https://x", mk({ ok: true, service: "sky-above" })), null);
  assert.match(await checks.health("https://x", mk({ ok: false, service: "sky-above" })), /not ok/);
  assert.match(live, /details in \/admin\/health/);
});
