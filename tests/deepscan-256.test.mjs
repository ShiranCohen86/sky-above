// 2.56.0: סריקת עומק + 50 (27.12.2026) — רגרסיות לממצאים שתוקנו
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { handleApi } from "../lib/api.mjs";
import { worthTriage, buildRequest } from "../lib/triage.mjs";

const read = f => readFile(new URL("../" + f, import.meta.url), "utf8");

test("first visit: Hebrew device opens Hebrew, system dark respected", async () => {
  const lang = await read("lang.js"), app = await read("app.js");
  assert.ok(!lang.includes("had&&/^he"), "lang.js must not require prior settings for Hebrew");
  assert.ok(app.includes('lang: /^he|^iw/i.test(navigator.language'));
  assert.ok(lang.includes('th==null') && lang.includes("prefers-color-scheme:dark"));
});

test("no duplicate notification while visible; quiet-hidden marks stages", async () => {
  const app = await read("app.js");
  assert.ok(app.includes("!S.pushOff && swReg && canNotify()"), "owner decision 19.12: device notification also while open");
  assert.ok(app.includes("if (hush && document.hidden) { for (const d of due)"));
  assert.ok(app.includes('data-fb="seen"') && app.includes("sky-alert-fb"));
});

test("offline snapshot, delete-all, saveData, sync precision", async () => {
  const app = await read("app.js");
  assert.ok(app.includes("sky-last-planes"));
  assert.ok(app.includes('caches.delete("sky-recent")') && app.includes("opentopomap"));
  assert.ok(app.includes("navigator.connection?.saveData"));
  assert.ok(app.includes("S.me[0].toFixed(4)"));
  const sw = await read("sw.js");
  assert.ok(sw.includes("arcgisonline") && sw.includes("arcgisonline"));
});

test("api health alias + validation before rate limit + integer Age", async () => {
  const h = await handleApi(new Request("https://x.example/api/health"), {}, { cache: null });
  assert.equal(h.status, 200);
  assert.equal((await h.json()).ok, true);
  const bad = await handleApi(new Request("https://x.example/api/tlv?dir=X"), {}, { cache: null });
  assert.equal(bad.status, 400);
  const api = await read("lib/api.mjs");
  assert.ok(api.indexOf("validCall(call)") < api.indexOf('allow("route:"'));
  assert.ok(api.includes("Age: Math.floor(out.age)"));
});

test("triage prefilter and token cap", () => {
  assert.equal(worthTriage("hi"), false);
  assert.equal(worthTriage("aaaaaaaaaaaa"), false);
  assert.equal(worthTriage("ההתראה הגיעה אחרי שהמטוס עבר"), true);
  assert.ok(buildRequest("x".repeat(50), "he").max_tokens <= 800);
});

test("manifest + changelog accumulate", async () => {
  const m = JSON.parse(await read("manifest.webmanifest"));
  assert.equal(m.lang, "he"); assert.ok(!m.orientation); assert.ok(m.categories.length);
  const ch = await read("changelog.js");
  const more = await read("more.js"); assert.ok(more.includes('"version": "2.55.11"'), "previous version accumulates in OLD_NEWS");
});
