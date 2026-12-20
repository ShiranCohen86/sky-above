// סבב סריקה 5: שלבי "מעליך עכשיו" מהשרת (ממצאים 44-46)
import { test } from "node:test";
import assert from "node:assert/strict";
import { flushTests, SEEN_MS, TURN_FRESH_MS } from "../lib/pushhub.mjs";
import { b64u } from "../lib/webpush.mjs";

const NOW = 1_700_000_000_000;
const p256dh = b64u(Uint8Array.from({ length: 65 }, (_, i) => (i === 0 ? 4 : i)));
const auth = b64u(new Uint8Array(16).fill(7));
const sub = { endpoint: "https://fcm.googleapis.com/fcm/send/x", keys: { p256dh, auth }, lat: 32, lon: 34.8, alerts: ["wide"], lead: 3, near: 5, lang: "he", quiet: false, updated: NOW };
function memStorage(seed = {}) {
  const m = new Map(Object.entries(seed));
  return { map: m, get: async k => m.get(k), put: async (k, v) => { m.set(k, v); }, delete: async k => m.delete(k), list: async ({ prefix }) => new Map([...m].filter(([k]) => k.startsWith(prefix))) };
}
const q = extra => ({ at: NOW, cat: "wide", near: 5, call: "ELY1", lat: 32, lon: 34.8, locId: "me", p: { title: "t", body: "b", hex: "abc123", tag: "abc123", st: "over" }, ...extra });
const run = async seed => { const sent = []; const s = memStorage({ "sub:good": sub, ...seed }); await flushTests(s, async () => { sent.push(1); return 201; }, NOW); return sent.length; };

test("44: no 'over you now' when the plane was not seen in the last scan", async () => {
  assert.equal(await run({ "q:good:abc123:over": q() }), 0);
  assert.equal(await run({ "q:good:abc123:over": q(), "pos:abc123": { lat: 32, lon: 34.8, at: NOW - SEEN_MS - 1000 } }), 0);
  assert.equal(await run({ "q:good:abc123:over": q(), "pos:abc123": { lat: 32, lon: 34.8, at: NOW - 30000 } }), 1);
});
test("45: a turning plane needs a fresh prediction", async () => {
  const pos = { "pos:abc123": { lat: 32, lon: 34.8, at: NOW - 10000 } };
  assert.equal(await run({ "q:good:abc123:over": q({ turn: true, rAt: NOW - TURN_FRESH_MS - 5000 }), ...pos }), 0);
  assert.equal(await run({ "q:good:abc123:over": q({ turn: true, rAt: NOW - 5000 }), ...pos }), 1);
});

import { confirmSos } from "../lib/pushhub.mjs";
const sos = (extra = {}) => ({ hex: "abc123", lat: 32, lon: 34.8, squawk: "7700", ...extra });
test("23: a source without a squawk does not cancel a pending emergency", async () => {
  const s = memStorage();
  await confirmSos(s, [sos()], NOW);
  await confirmSos(s, [{ hex: "abc123", lat: 32, lon: 34.8 }], NOW + 10000); // מקור שני, בלי squawk
  const out = await confirmSos(s, [sos()], NOW + 25000);
  assert.equal(out[0].squawk, "7700");
});
test("24: back after a long gap needs a new confirmation", async () => {
  const s = memStorage();
  await confirmSos(s, [sos()], NOW);
  await confirmSos(s, [sos()], NOW + 25000);
  const out = await confirmSos(s, [sos()], NOW + 25000 + 6 * 60000);
  assert.equal(out[0].squawk, undefined);
});
test("52: squawk and emergency status together confirm at once", async () => {
  const out = await confirmSos(memStorage(), [sos({ emergency: "general" })], NOW);
  assert.equal(out[0].squawk, "7700");
});

import { readFile } from "node:fs/promises";
test("91: iOS 15 has what the shell calls (AbortSignal.timeout fallback, no Array.at)", async () => {
  const app = await readFile(new URL("../app.js", import.meta.url), "utf8");
  assert.match(app, /AbortSignal\.timeout\|\|=/);
  assert.doesNotMatch(app, /\.at\(-?\d+\)/);
});

test("scan state is written only when it changed (125)", async () => {
  const { putIfChanged } = await import("../lib/pushhub.mjs");
  const ops = []; const m = new Map();
  const storage = { put: async (k, v) => { ops.push("put:" + k); m.set(k, v); }, delete: async k => { ops.push("del:" + k); m.delete(k); } };
  await putIfChanged(storage, "scanLeft", 0); await putIfChanged(storage, "scanLeft", 0); await putIfChanged(storage, "scanLeft", 2);
  await putIfChanged(storage, "scanCursor", undefined); await putIfChanged(storage, "scanCursor", undefined);
  assert.deepEqual(ops, ["put:scanLeft", "put:scanLeft", "del:scanCursor"]);
});

test("a short IP hash secret still keys the hash (130)", async () => {
  const { hashIp } = await import("../lib/feedback.mjs");
  const w = console.warn; console.warn = () => {};
  try { assert.notEqual(await hashIp("1.2.3.4", "short"), await hashIp("1.2.3.4")); } finally { console.warn = w; }
});
