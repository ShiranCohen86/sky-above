import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const app = await readFile(new URL("../app.js", import.meta.url), "utf8");
// more.js נטען עצל ומשתמש בשמות של app.js ($, store, map...): עטיפת app.js בבלוק
// { ... } מסתירה אותם, ו-more().then(fn) בלי חץ מעריך fn לפני שהקובץ נטען.
// שניהם יחד תקעו את האפליקציה על "טוען" ב-2.14.0 (showWhatsNew is not defined).
test("app.js is not block-wrapped, so lazy more.js can see its names", () => {
  assert.ok(!app.startsWith("{\n"), "app.js must not start with a bare block");
});
test("lazy more() callbacks are arrows, not bare identifiers evaluated early", () => {
  assert.ok(!/more\(\)\.then\([A-Za-z_$][\w$]*\)/.test(app), "more().then(fn) evaluates fn before more.js loads");
  assert.match(app, /more\(\)\.then\(\(\) => showWhatsNew\(\)\)\.catch/);
});
