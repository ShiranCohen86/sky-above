// קבוצה A (שרת, גבוה) 2026-12-22: ממצאים 4-8.
// 4 סריקה טורית/תקציב קריאות חותך קבוצות, 5 נראות fallback ב-health,
// 6 דילול/שריפת תקציב adsb.lol, 7 יתומים תחת MAX_SUBS, 8 מרוצי DO.
import { createECDH } from "node:crypto";
import { test } from "node:test";
import assert from "node:assert/strict";
import { run, healthOf, pacingFor, upsert, remove, notePush, flushTests, vapid,
  MAX_SUBS, GROUP_CONCURRENCY, LOL_RESERVE_FRAC } from "../lib/pushhub.mjs";
import { b64u } from "../lib/webpush.mjs";

const NOW = Date.parse("2026-12-20T10:00:00Z"), DAY = "2026-12-20";
const p256dh = createECDH("prime256v1").generateKeys("base64url"); // מפתח חדש בכל הרצה, כמו של דפדפן
const auth = b64u(new Uint8Array(16).fill(7));
const mem = seed => { const m = new Map(Object.entries(seed || {})); return { map: m,
  get: async k => m.get(k), put: async (k, v) => m.set(k, v), delete: async k => m.delete(k),
  list: async ({ prefix }) => new Map([...m].filter(([k]) => k.startsWith(prefix))) }; };
const subAt = (lat, lon, extra = {}) => ({ endpoint: "https://fcm.googleapis.com/fcm/send/x",
  keys: { p256dh, auth }, lat, lon, alerts: ["over"], lead: 3, near: 5,
  lang: "he", quiet: false, updated: NOW, ...extra });
const body = n => ({ sub: { endpoint: `https://fcm.googleapis.com/fcm/send/${n}`, keys: { p256dh, auth } },
  lat: 32, lon: 34.8, alerts: ["over"], lead: 3, near: 5, lang: "he", quiet: false });
const out = (sources, extra = {}) => { const a = []; a.sources = sources;
  a.fiCalls = sources.includes("adsb.fi") ? 1 : 0;
  a.lolCalls = sources.includes("adsb.lol") ? 1 : 0;
  a.calls = a.fiCalls + a.lolCalls; Object.assign(a, extra); return a; };

test("4: groups fetch in parallel (<=4) and unused call budget is refunded", async () => {
  assert.equal(GROUP_CONCURRENCY, 4);
  const seed = {};
  for (let i = 0; i < 6; i++) seed["sub:" + i] = subAt(29.5 + i, 34.8,
    { endpoint: "https://fcm.googleapis.com/fcm/send/g" + i });
  const s = mem(seed);
  let active = 0, maxActive = 0;
  const fetchPlanes = async (la, lo, want = {}) => {
    active++; maxActive = Math.max(maxActive, active);
    await new Promise(r => setTimeout(r, 30));
    active--;
    // fi ישיר הצליח: קריאה אחת בפועל, לא שתיים (fi+fallback) שנשמרו מראש
    return out(want.sources || ["adsb.fi"], { calls: 1, via: "direct" });
  };
  // תקציב 10: בלי החזר רק 4 קבוצות נכנסות (שמורות מראש + רזרבת שליחה 2)
  const r = await run(s, fetchPlanes, async () => 201, NOW, null, null, 10, { daily: 450 });
  assert.ok(maxActive >= 3 && maxActive <= GROUP_CONCURRENCY, `maxActive=${maxActive}`);
  assert.equal(r.scanned, 6, "all groups scanned in one invocation");
  assert.equal(r.fetchOk, 6);
  assert.equal(r.calls, 6, "honest calls: only what was actually spent");
  assert.equal(r.more, false);
});

test("4: budget still stops groups when every fetch really spends the reservation", async () => {
  const seed = {};
  for (let i = 0; i < 6; i++) seed["sub:" + i] = subAt(29.5 + i, 34.8,
    { endpoint: "https://fcm.googleapis.com/fcm/send/g" + i });
  const s = mem(seed);
  const r = await run(s, async (la, lo, want = {}) =>
    out(want.sources || ["adsb.fi"], { calls: 2, via: "fallback" }), // fi נכשל + fallback
    async () => 201, NOW, null, null, 8, { daily: 450 });
  assert.ok(r.calls <= 8, `calls=${r.calls}`);
  assert.equal(r.budgetHit, true);
  assert.equal(r.more, true, "continuation picks up the rest in a fresh call");
  assert.ok(r.scanned < 6);
});

test("5: health exposes fallback share and last via, without secrets", async () => {
  const s = mem({
    "sub:a": subAt(32, 34.8),
    "sub:b": subAt(31, 35, { endpoint: "https://fcm.googleapis.com/fcm/send/y" })
  });
  const r = await run(s, async la => out(["adsb.fi"],
    { calls: 2, via: Number(la) > 31.5 ? "fallback" : "direct" }),
    async () => 201, NOW, null, null, 45, { daily: 450 });
  assert.deepEqual(r.via, { direct: 1, fallback: 1, rescue: 0 });
  assert.equal(r.fallbackShare, 0.5);
  const h = healthOf(await s.get("metrics"), NOW + 1000, 450);
  assert.deepEqual(h.via.today, { direct: 1, fallback: 1, rescue: 0 });
  assert.equal(h.via.fallbackShare, 0.5);
  assert.ok(["direct", "fallback"].includes(h.via.last));
  assert.ok(h.via.lastAgeSec <= 2);
  assert.ok(!JSON.stringify(h).includes("fallback.example"), "no fallback address in health");
  assert.ok(!/key|secret/i.test(JSON.stringify(h.via)), "no secret fields in via");
});

test("6: enrichment pacing holds a rescue reserve that decays over the day", async () => {
  const midnight = Date.parse("2026-12-20T00:00:00Z");
  const plain = pacingFor({ used: 0, daily: 450, now: midnight });
  const held = pacingFor({ used: 0, daily: 450, now: midnight,
    reserve: Math.ceil(450 * LOL_RESERVE_FRAC) });
  assert.ok(held.slotIntervalMin > plain.slotIntervalMin,
    `enrich ${held.slotIntervalMin} > rescue ${plain.slotIntervalMin}`);
  assert.equal(held.reserve, Math.ceil(450 * LOL_RESERVE_FRAC));
  // בריצה: אחרי העשרה, סלוט החילוץ הבא מוקדם מסלוט ההעשרה הבא
  const s = mem({ "sub:a": subAt(32, 34.8) });
  const r = await run(s, async (la, lo, want = {}) => out(want.sources || ["adsb.fi"]),
    async () => 201, NOW, null, null, 45, { daily: 450 });
  assert.equal(r.lolEnrich, 1);
  assert.ok(r.lolReserve > 0, `reserve=${r.lolReserve}`);
  assert.ok(r.nextRescueAt < r.nextEnrichAt,
    `rescue ${r.nextRescueAt} before enrich ${r.nextEnrichAt}`);
  assert.ok(r.rescueSlotIntervalMin < r.slotIntervalMin);
});

test("6: rescue can fire before the next enrichment slot; cache hit releases the slot", async () => {
  // העשרה בעוד 10 דקות, חילוץ פנוי עכשיו, fi נופל: החילוץ לא מחכה להעשרה
  const s = mem({ "sub:a": subAt(32, 34.8),
    lolPace: { nextAt: NOW + 600000, nextRescueAt: NOW - 1000 } });
  const r = await run(s, async (la, lo, want = {}) => {
    if ((want.sources || []).includes("adsb.fi") && !want.rescue) {
      const e = new Error("down"); e.fiCalls = 1; e.lolCalls = 0; e.calls = 1; throw e;
    }
    return out(["adsb.lol"], { via: "direct" });
  }, async () => 201, NOW, null, null, 45, { daily: 450 });
  assert.equal(r.lolRescue, 1);
  assert.equal(r.fetchOk, 1);
  // פגיעת מטמון בהעשרה: לא נשרפה קריאת lol, הסלוט לא נעלם
  const s2 = mem({ "sub:a": subAt(32, 34.8) });
  const r2 = await run(s2, async () => out(["adsb.fi", "adsb.lol"],
    { calls: 0, fiCalls: 0, lolCalls: 0, cached: true, via: "fallback" }),
    async () => 201, NOW, null, null, 45, { daily: 450 });
  assert.equal(r2.lolEnrich, 0, "cache hit is not an enrichment spend");
  assert.equal(r2.upstream, 0);
  assert.ok((await s2.get("lolPace")).nextAt <= NOW, "slot released for the next minute");
});

test("7: dead subs free MAX_SUBS slots; live and recent no-watch subs are kept", async () => {
  const seed = {};
  for (let i = 0; i < MAX_SUBS - 2; i++)
    seed["sub:live" + i] = subAt(32, 34.8, { endpoint: "https://fcm.googleapis.com/fcm/send/live" + i });
  seed["sub:expired"] = subAt(32, 34.8, { endpoint: "https://fcm.googleapis.com/fcm/send/expired",
    updated: NOW - 46 * 86400000 });
  seed["sub:nowatch"] = subAt(32, 34.8, { endpoint: "https://fcm.googleapis.com/fcm/send/nowatch",
    alerts: [], flights: [], hexes: [], updated: NOW - 20 * 86400000 });
  const s = mem(seed);
  assert.equal((await upsert(s, body("new1"), NOW, "ip1")).ok, true, "expired slot freed");
  assert.equal(s.map.has("sub:expired"), false);
  assert.equal(s.map.has("sub:nowatch"), true, "only as many evicted as needed");
  assert.equal((await upsert(s, body("new2"), NOW, "ip2")).ok, true, "stale no-watch slot freed");
  assert.equal(s.map.has("sub:nowatch"), false);
  assert.equal((await upsert(s, body("new3"), NOW, "ip3")).error, "full",
    "cap itself does not move when everyone is alive");
  // מנוי בלי קטגוריות שסונכרן לאחרונה, ומנוי digest בלי קטגוריות: לא מפונים
  const seed2 = {};
  for (let i = 0; i < MAX_SUBS - 2; i++)
    seed2["sub:live" + i] = subAt(32, 34.8, { endpoint: "https://fcm.googleapis.com/fcm/send/live" + i });
  seed2["sub:recent"] = subAt(32, 34.8, { endpoint: "https://fcm.googleapis.com/fcm/send/recent",
    alerts: [], updated: NOW - 86400000 });
  seed2["sub:digest"] = subAt(32, 34.8, { endpoint: "https://fcm.googleapis.com/fcm/send/digest",
    alerts: [], digest: true, updated: NOW - 40 * 86400000 });
  const s2 = mem(seed2);
  assert.equal((await upsert(s2, body("new4"), NOW, "ip4")).error, "full");
  assert.equal(s2.map.has("sub:recent"), true);
  assert.equal(s2.map.has("sub:digest"), true);
});

test("8: concurrent subscribes cannot pass the MAX_SUBS cap", async () => {
  const seed = {};
  for (let i = 0; i < MAX_SUBS - 1; i++)
    seed["sub:live" + i] = subAt(32, 34.8, { endpoint: "https://fcm.googleapis.com/fcm/send/live" + i });
  const s = mem(seed);
  const verify = async () => { await new Promise(r => setTimeout(r, 20)); return 201; };
  const [a, b] = await Promise.all([
    upsert(s, body("race1"), NOW, "ip1", verify),
    upsert(s, body("race2"), NOW, "ip2", verify)
  ]);
  assert.deepEqual([a.ok, b.ok].filter(Boolean).length, 1, "exactly one admitted");
  assert.ok([a.error, b.error].includes("full"));
  assert.equal([...s.map.keys()].filter(k => k.startsWith("sub:")).length, MAX_SUBS);
});

test("8: remove vs notePush never resurrects a deleted subscription", async () => {
  const s = mem();
  const tok = "a".repeat(32);
  assert.equal((await upsert(s, { ...body(7), token: tok }, NOW, "ip1")).ok, true);
  const key = [...s.map.keys()].find(k => k.startsWith("sub:"));
  await Promise.all([
    remove(s, body(7).sub.endpoint, tok),
    notePush(s, key, NOW + 1000, { cat: "over", call: "ELY1" }),
    notePush(s, key, NOW + 2000)
  ]);
  assert.equal(s.map.has(key), false, "deleted stays deleted");
  await notePush(s, key, NOW + 3000);
  assert.equal(s.map.has(key), false, "late notePush does not resurrect");
});

test("8: concurrent flushTests sends a staged alert once; vapid creation is single-flight", async () => {
  const s = mem({
    "sub:abc": subAt(32, 34.8),
    "pos:def123": { lat: 32, lon: 34.8, at: NOW },
    "q:abc:def123:t60": { at: NOW, due: NOW, cat: "over", near: 5, call: "ELY1",
      lat: 32, lon: 34.8, locId: "me", p: { title: "t", body: "b", hex: "def123" } }
  });
  let sends = 0;
  const send = async () => { sends++; await new Promise(r => setTimeout(r, 30)); return 201; };
  await Promise.all([flushTests(s, send, NOW), flushTests(s, send, NOW)]);
  assert.equal(sends, 1, "staged alert sent exactly once");
  assert.equal(s.map.has("q:abc:def123:t60"), false);
  const s2 = mem();
  const keys = await Promise.all([vapid(s2), vapid(s2), vapid(s2)]);
  assert.equal(new Set(keys.map(k => k.publicKey)).size, 1, "one VAPID pair for all callers");
});
