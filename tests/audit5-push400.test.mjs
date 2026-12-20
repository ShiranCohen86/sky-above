// ממצא 1 (סריקת ערב 2026-12-19): פושים נדחים ב-400 בשקט וה-health ירוק.
import { test } from "node:test";
import assert from "node:assert/strict";
import { healthOf, run, upsert } from "../lib/pushhub.mjs";
import { fitPayload, PUSH_MAX_BYTES } from "../lib/webpush.mjs";

const mem = seed => { const m = new Map(Object.entries(seed || {})); return { _m: m,
  get: async k => m.get(k), put: async (k, v) => m.set(k, v), delete: async k => m.delete(k),
  list: async ({ prefix }) => new Map([...m].filter(([k]) => k.startsWith(prefix))) }; };
const NOW = Date.parse("2026-12-20T10:00:00Z");

test("fitPayload caps bytes, drops image first, keeps identity fields", () => {
  const p = { title: "T".repeat(500), body: "שורה ארוכה ".repeat(600), hex: "abc123", tag: "abc123",
    image: "https://x.plnspttrs.net/" + "a".repeat(300), ctx: { name: "n".repeat(2000) } };
  const out = fitPayload(p);
  assert.ok(new TextEncoder().encode(JSON.stringify(out)).length <= PUSH_MAX_BYTES);
  assert.equal(out.hex, "abc123"); assert.equal(out.tag, "abc123");
  assert.equal(out.image, undefined);
  const small = { title: "a", body: "b", hex: "abc123" };
  assert.deepEqual(fitPayload(small), small);
});

test("healthOf is not green when most pushes are rejected 400", () => {
  const h = healthOf({ lastRunAt: NOW, lastOkFetchAt: NOW, failStreak: 0, subs: 1, live: 1,
    skip: { quiet: 0, disabled: 0, noWatch: 0, invalid: 0 }, pushOk: 19,
    pushErr: { auth: 0, bad: 27, transient: 0, gone: 0 } }, NOW);
  assert.equal(h.ok, false); assert.equal(h.degraded, true); assert.equal(h.pushState, "push-rejected");
  const fine = healthOf({ lastRunAt: NOW, lastOkFetchAt: NOW, subs: 1, live: 1,
    skip: { quiet: 0, disabled: 0, noWatch: 0, invalid: 0 }, pushOk: 20,
    pushErr: { auth: 0, bad: 1, transient: 0, gone: 0 } }, NOW);
  assert.equal(fine.ok, true); assert.equal(fine.pushState, "ok");
});

test("run(): a 400 pauses the sub with a streak instead of retrying every minute", async () => {
  const sub = { endpoint: "https://fcm.googleapis.com/x", keys: { p256dh: "k", auth: "a" },
    lat: 32, lon: 34.8, alerts: ["wide"], lead: 3, near: 20, lang: "en", quiet: false, updated: NOW };
  const st = mem({ "sub:good": sub });
  const inbound = [{ hex: "abc123", flight: "ELY1", t: "B77W", lat: 32.1, lon: 34.8, gs: 400, track: 180, alt_baro: 35000, seen_pos: 0 }];
  const stats = await run(st, async () => inbound, async () => 400, NOW);
  assert.equal(stats.pushErr.bad, 1);
  const saved = st._m.get("sub:good");
  assert.equal(saved.pushError, 400); assert.equal(saved.badStreak, 1);
  assert.ok(saved.disabledUntil > NOW, "paused, not retried next minute");
});

test("upsert verifies a sub whose last push was 400 (heal or re-register)", async () => {
  const { b64u } = await import("../lib/webpush.mjs");
  const p256dh = b64u(Uint8Array.from({ length: 65 }, (_, i) => (i === 0 ? 4 : i)));
  const auth = b64u(new Uint8Array(16).fill(7));
  const body = { sub: { endpoint: "https://fcm.googleapis.com/fcm/send/heal", keys: { p256dh, auth } },
    lat: 32, lon: 34.8, alerts: ["over"], lead: 3, near: 5, lang: "he", quiet: false };
  const st = mem();
  assert.equal((await upsert(st, body, NOW, "ip")).ok, true);
  const key = [...st._m.keys()].find(k => k.startsWith("sub:"));
  st._m.set(key, { ...st._m.get(key), pushError: 400, badStreak: 2, disabledUntil: NOW + 600000 });
  let verified = 0;
  const r = await upsert(st, body, NOW + 1000, "ip", async () => { verified++; return 400; });
  assert.equal(verified, 1); assert.equal(r.error, "push rejected"); // הלקוח יירשם מחדש (409)
});
