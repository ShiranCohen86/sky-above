// אמינות התראות: מנוי שבור לא מת בשקט ולא מרעיל את health לנצח.
import { createECDH } from "node:crypto";
import { test } from "node:test";
import assert from "node:assert/strict";
import { upsert, run, healthOf, authPauseMs, AUTH_DEAD_STREAK } from "../lib/pushhub.mjs";
import { b64u } from "../lib/webpush.mjs";

const NOW = 1_700_000_000_000;
const p256dh = createECDH("prime256v1").generateKeys("base64url"); // מפתח חדש בכל הרצה, כמו של דפדפן
const auth = b64u(new Uint8Array(16).fill(7));
const sub = { endpoint: "https://fcm.googleapis.com/fcm/send/x", keys: { p256dh, auth }, lat: 32, lon: 34.8, alerts: ["over"], lead: 3, near: 5, lang: "he", quiet: false, updated: NOW };
const plane = [{ hex: "abc123", flight: "ELY1", t: "B738", lat: 32, lon: 34.8, alt_baro: 10000, gs: 0, track: 0 }];
const body = n => ({ sub: { endpoint: `https://fcm.googleapis.com/fcm/send/${n}`, keys: { p256dh, auth } },
  lat: 32, lon: 34.8, alerts: ["over"], lead: 3, near: 5, lang: "he", quiet: false });
function memStorage(seed = {}) {
  const m = new Map(Object.entries(seed));
  return { map: m, get: async k => m.get(k), put: async (k, v) => { m.set(k, v); },
    delete: async k => m.delete(k), list: async ({ prefix }) => new Map([...m].filter(([k]) => k.startsWith(prefix))) };
}

test("auth pauses escalate and never reach a week", () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6, 99].map(authPauseMs),
    [600000, 1800000, 7200000, 21600000, 43200000, 86400000, 86400000]);
});

test("a 400 is not an auth fault: graded pause, counted separately, claim kept (audit5 #1)", async () => {
  const s = memStorage({ "sub:a": sub });
  const r = await run(s, async () => plane, async () => 400, NOW);
  assert.equal(r.authFault, undefined);
  assert.equal(r.pushErr.bad, 1);
  assert.equal(r.pushErr.auth, 0);
  assert.equal((await s.get("sub:a")).disabledUntil, NOW + 600000); // השהיה מדורגת, לא ניסיון כל דקה
  assert.equal((await s.get("sub:a")).badStreak, 1);
  assert.equal((await s.get("sub:a")).authStreak, undefined);
  assert.equal(await s.get("sent:a:abc123"), NOW); // אותו מטוס לא נשלח שוב כל דקה
});

test("repeated auth failures escalate the pause and track the streak", async () => {
  const s = memStorage({ "sub:a": sub });
  await run(s, async () => plane, async () => 403, NOW);
  assert.equal((await s.get("sub:a")).disabledUntil, NOW + 600000);
  const t2 = NOW + 600001;
  await run(s, async () => plane, async () => 403, t2);
  const a = await s.get("sub:a");
  assert.equal(a.authStreak, 2);
  assert.equal(a.authSince, NOW);
  assert.equal(a.disabledUntil, t2 + 1800000);
});

test("a proven success clears the failure history", async () => {
  const broken = { ...sub, authStreak: 3, authSince: NOW - 86400000, pushError: 403 };
  const s = memStorage({ "sub:a": broken });
  const r = await run(s, async () => plane, async () => 201, NOW);
  assert.equal(r.pushed, 1);
  const a = await s.get("sub:a");
  assert.equal(a.authStreak, undefined);
  assert.equal(a.pushError, undefined);
  assert.equal(a.lastOkPushAt, NOW);
});

test("a subscription is removed only after proof: long streak and no client sync", async () => {
  const dead = { ...sub, updated: NOW - 3 * 86400000, authStreak: AUTH_DEAD_STREAK - 1,
    authSince: NOW - 49 * 3600000, pushError: 403 };
  const s = memStorage({ "sub:a": dead });
  const r = await run(s, async () => plane, async () => 403, NOW);
  assert.equal(r.authDead, 1);
  assert.equal(await s.get("sub:a"), undefined);
  // אותו רצף אבל המכשיר סנכרן מאז שהכשלים התחילו: לא מוחקים, האימות בסנכרון מרפא
  const alive = { ...dead, updated: NOW - 3600000 };
  const s2 = memStorage({ "sub:a": alive });
  await run(s2, async () => plane, async () => 403, NOW);
  assert.ok(await s2.get("sub:a"));
  assert.equal((await s2.get("sub:a")).authStreak, AUTH_DEAD_STREAK);
});

test("re-sync of a broken subscription is verified, not silently cleared", async () => {
  const s = memStorage();
  assert.equal((await upsert(s, body(1), NOW, "ip", async () => 201)).ok, true);
  const key = [...s.map.keys()].find(k => k.startsWith("sub:"));
  await s.put(key, { ...(await s.get(key)), disabledUntil: NOW + 600000, pushError: 403, authStreak: 2 });
  // שירות הפוש עדיין דוחה: הלקוח מקבל push rejected ונרשם מחדש, הרשומה לא נוקתה בעיוורון
  const rejected = await upsert(s, body(1), NOW + 1000, "ip", async () => 403);
  assert.deepEqual(rejected, { error: "push rejected", status: 403 });
  assert.equal((await s.get(key)).authStreak, 2);
  // שירות הפוש מקבל: הסנכרון מרפא ומנקה
  assert.equal((await upsert(s, body(1), NOW + 2000, "ip", async () => 201)).ok, true);
  assert.equal((await s.get(key)).authStreak, undefined);
  assert.equal((await s.get(key)).disabledUntil, undefined);
  // מנוי בריא לא מקבל שליחת אימות בכל סנכרון
  let verifies = 0;
  await upsert(s, body(1), NOW + 3000, "ip", async () => { verifies++; return 201; });
  assert.equal(verifies, 0);
});

test("health distinguishes degraded (some paused, others live) from auth-fault and dead", async () => {
  const paused = { ...sub, endpoint: sub.endpoint + "p", disabledUntil: NOW + 3600000, pushError: 403 };
  const s = memStorage({ "sub:a": sub, "sub:b": paused });
  const r = await run(s, async () => plane, async () => 201, NOW);
  assert.equal(r.pushed, 1);
  const h = healthOf(await s.get("metrics"), NOW + 1000);
  assert.equal(h.ok, true); // השירות עובד למי שחי
  assert.equal(h.degraded, true);
  assert.equal(h.pushState, "degraded");
  assert.equal(h.pushToday.ok, 1);
  assert.equal(h.lastPushAgeSec, 1);
  // כולם נכשלים באימות: auth-fault אדום
  const s2 = memStorage({ "sub:a": sub, "sub:b": { ...sub, endpoint: sub.endpoint + "y" } });
  await run(s2, async () => plane, async () => 403, NOW);
  const h2 = healthOf(await s2.get("metrics"), NOW + 1000);
  assert.equal(h2.ok, false);
  assert.equal(h2.pushState, "auth-fault");
  assert.equal(h2.pushToday.auth, 2);
  // אחד נכשל, השני חי אבל בלי מטוס בריצה הזו: לא auth-fault
  const s3 = memStorage({ "sub:a": sub, "sub:b": { ...sub, endpoint: sub.endpoint + "z", lat: 31, lon: 34 } });
  const r3 = await run(s3, async (la) => (String(la) === "32.1" || la > 31.5 ? plane : []), async () => 403, NOW);
  assert.equal(r3.authFault, undefined);
});

test("daily push counters split ok/auth/bad/transient/gone", async () => {
  const s = memStorage({ "sub:a": sub });
  await run(s, async () => plane, async () => 500, NOW);
  const m = await s.get("metrics");
  assert.equal(m.pushErr.transient, 1);
  assert.equal(m.pushOk, 0);
  assert.equal(m.lastPushAt, null);
});
