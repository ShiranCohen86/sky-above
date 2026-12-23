import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { scrubText, parseDsn, sentryOn, buildEvent, captureSentry } from "../lib/sentry.mjs";

const DSN = "https://0123456789abcdef0123456789abcdef@o1.ingest.us.sentry.io/42";
const UNTIL = new Date(Date.now() + 86400000).toISOString();
test("sentry off without DSN and after trial end", () => {
  assert.equal(sentryOn({}), false);
  assert.equal(sentryOn({ SENTRY_DSN: DSN }), false); // fail-closed: end date required
  assert.equal(sentryOn({ SENTRY_DSN: DSN, SENTRY_UNTIL: UNTIL }), true);
  assert.equal(sentryOn({ SENTRY_DSN: DSN, SENTRY_UNTIL: "2020-01-01" }), false);
  assert.equal(parseDsn("https://x@evil.example/1"), null);
});
test("scrub removes location, tokens, email, query", () => {
  const s = scrubText("fail at 32.072340, 34.887785 token=abc123456789 Bearer xyzsecretkey123456789 user a@b.co.il https://x.test/p?lat=1&token=2");
  for (const bad of ["32.072340", "abc123456789", "xyzsecret", "a@b.co.il", "lat=1"]) assert.ok(!s.includes(bad), bad);
});
test("event carries no user, breadcrumbs or request", () => {
  const ev = buildEvent(new Error("boom token=supersecretvalue123"), { path: "/api/planes?lat=32.07&lon=34.88" });
  const text = JSON.stringify(ev);
  assert.ok(!text.includes("supersecret")); assert.ok(!text.includes("32.07"));
  assert.equal(ev.user, undefined); assert.equal(ev.breadcrumbs, undefined); assert.equal(ev.request, undefined);
});
test("capture sends envelope only when on", async () => {
  let calls = 0; const fake = async () => { calls++; return { ok: true }; };
  assert.equal(await captureSentry({}, new Error("x"), {}, fake), false); assert.equal(calls, 0);
  assert.equal(await captureSentry({ SENTRY_DSN: DSN, SENTRY_UNTIL: UNTIL }, new Error("x"), {}, fake), true); assert.equal(calls, 1);
});
test("browser client scrubbed, capped, config-gated", async () => {
  const src = await readFile(new URL("../sentry.js", import.meta.url), "utf8");
  assert.match(src, /sent >= 5/); assert.match(src, /sentry-config/);
  assert.ok(!/localStorage|geolocation|document\.cookie/.test(src));
});
