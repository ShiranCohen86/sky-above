// טסטים לנעילת מנהל ולהגבלת קצב API. הרצה: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { adminAttempt } from "../lib/feedback.mjs";
import { allow } from "../lib/ratelimit.mjs";

function memStorage() {
  const m = new Map();
  return { get: async k => m.get(k), put: async (k, v) => { m.set(k, v); },
    delete: async k => m.delete(k), list: async ({ prefix }) => new Map([...m].filter(([k]) => k.startsWith(prefix))) };
}

test("admin lockout: 5 wrong guesses lock the address, even for the right key", async () => {
  const s = memStorage(), NOW = 1_700_000_000_000;
  for (let i = 0; i < 5; i++) assert.equal(await adminAttempt(s, "ip1", false, NOW), "wrong");
  assert.equal(await adminAttempt(s, "ip1", false, NOW), "blocked");
  assert.equal(await adminAttempt(s, "ip1", true, NOW), "blocked");
  assert.equal(await adminAttempt(s, "ip2", true, NOW), "ok"); // כתובת אחרת לא מושפעת
  assert.equal(await adminAttempt(s, "ip1", true, NOW + 3600001), "ok"); // אחרי שעה
});

test("rate limit allows up to the limit per window, then blocks", () => {
  const NOW = 1_700_000_000_000;
  for (let i = 0; i < 3; i++) assert.equal(allow("t:ip", 3, 60000, NOW), true);
  assert.equal(allow("t:ip", 3, 60000, NOW), false);
  assert.equal(allow("t:other", 3, 60000, NOW), true);
  assert.equal(allow("t:ip", 3, 60000, NOW + 60001), true);
});

test("feedback notes expire after 180 days", async () => {
  const { saveNote, FB_TTL } = await import("../lib/feedback.mjs");
  const m = new Map([["fbm:old", { id: "old", at: 0, text: "old" }]]);
  const storage = {
    get: async k => m.get(k), put: async (k, v) => m.set(k, v),
    delete: async k => { for (const x of [].concat(k)) m.delete(x); },
    list: async ({ prefix }) => new Map([...m].filter(([k]) => k.startsWith(prefix)))
  };
  await saveNote(storage, "new note", "he", FB_TTL + 1000);
  assert.equal(m.has("fbm:old"), false);
  assert.equal(m.size, 1);
});

test("CORS allowlist: official origin reflected, foreign origin gets no CORS and no writes", async () => {
  const { allowedOrigin, corsHeaders, writeAllowed } = await import("../lib/cors.mjs");
  const req = origin => ({ headers: { get: k => k === "origin" ? origin : null } });
  assert.equal(allowedOrigin(req("https://sky-above.shiranc86.workers.dev")), "https://sky-above.shiranc86.workers.dev");
  assert.equal(allowedOrigin(req("https://evil.example")), null);
  assert.equal(corsHeaders(req("https://evil.example"))["Access-Control-Allow-Origin"], undefined);
  assert.equal(writeAllowed(req("https://sky-above.shiranc86.workers.dev")), true);
  assert.equal(writeAllowed(req("https://sky-above-git-preview.vercel.app")), false);
  assert.equal(writeAllowed(req(null)), false);
});
