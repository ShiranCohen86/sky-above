// טסטים למגבלת ההרשמה, למניעת התראות כפולות ול-retry של התראות מתוזמנות.
// הרצה: node --test "tests/*.test.mjs"
import { test } from "node:test";
import assert from "node:assert/strict";
import { upsert, run, flushTests } from "../lib/pushhub.mjs";
import { newVapidKeys, sendPush, b64u } from "../lib/webpush.mjs";

const NOW = 1_700_000_000_000;
const p256dh = b64u(Uint8Array.from({ length: 65 }, (_, i) => (i === 0 ? 4 : i)));
const auth = b64u(new Uint8Array(16).fill(7));
const body = n => ({
  sub: { endpoint: `https://fcm.googleapis.com/fcm/send/${n}`, keys: { p256dh, auth } },
  lat: 32, lon: 34.8, alerts: ["over"], lead: 3, near: 5, lang: "he", quiet: false
});

function memStorage(seed = {}) {
  const m = new Map(Object.entries(seed));
  return {
    map: m,
    get: async k => m.get(k),
    put: async (k, v) => { m.set(k, v); },
    delete: async k => m.delete(k),
    list: async ({ prefix }) => new Map([...m].filter(([k]) => k.startsWith(prefix)))
  };
}

test("upsert rejects malformed push keys", async () => {
  const s = memStorage();
  const bad = body(1);
  bad.sub.keys = { p256dh: b64u(new Uint8Array(10)), auth };
  assert.equal((await upsert(s, bad, NOW, "ip1")).error, "bad keys");
  const badAuth = body(2);
  badAuth.sub.keys = { p256dh, auth: b64u(new Uint8Array(4)) };
  assert.equal((await upsert(s, badAuth, NOW, "ip1")).error, "bad keys");
});

test("new subscriptions are rate limited per address, updates are not", async () => {
  const s = memStorage();
  for (let i = 0; i < 5; i++) assert.equal((await upsert(s, body(i), NOW, "ip1")).ok, true);
  assert.equal((await upsert(s, body(99), NOW, "ip1")).error, "too many");
  // עדכון מנוי קיים מאותה כתובת עדיין עובד, וכתובת אחרת לא מושפעת
  assert.equal((await upsert(s, body(0), NOW, "ip1")).ok, true);
  assert.equal((await upsert(s, body(100), NOW, "ip2")).ok, true);
  // אחרי שעה אפשר להירשם שוב
  assert.equal((await upsert(s, body(101), NOW + 3600001, "ip1")).ok, true);
});

const sub = { endpoint: "https://fcm.googleapis.com/fcm/send/x", keys: { p256dh, auth }, lat: 32, lon: 34.8, alerts: ["over"], lead: 3, near: 5, lang: "he", quiet: false, updated: NOW };
const plane = [{ hex: "abc123", flight: "ELY1", t: "B738", lat: 32, lon: 34.8, alt_baro: 10000, gs: 0, track: 0 }];

test("run skips an alert another overlapping run already claimed", async () => {
  const s = memStorage({ "sub:test1": sub });
  let sends = 0;
  const fetchPlanes = async () => { await s.put("sent:test1:abc123", NOW); return plane; };
  const r = await run(s, fetchPlanes, async () => { sends++; return 201; }, NOW);
  assert.equal(sends, 0);
  assert.equal(r.pushed, 0);
});

test("run releases the claim when sending fails, so the next run retries", async () => {
  const s = memStorage({ "sub:test1": sub });
  const fail = await run(s, async () => plane, async () => 500, NOW);
  assert.equal(fail.errors, 1);
  assert.equal(await s.get("sent:test1:abc123"), undefined);
  const ok = await run(s, async () => plane, async () => 201, NOW + 60000);
  assert.equal(ok.pushed, 1);
  assert.equal(await s.get("sent:test1:abc123"), NOW + 60000);
});

test("scheduled overhead alert retries once after a transient failure", async () => {
  const s = memStorage({ "sub:test1": sub, "q:test1:abc123": { at: NOW, p: { title: "t", body: "b", hex: "abc123" } }, "pos:abc123": { at: NOW } });
  let calls = 0;
  const send = async () => (++calls === 1 ? 500 : 201);
  const next = await flushTests(s, send, NOW);
  assert.equal(next, NOW + 60000);
  assert.equal((await s.get("q:test1:abc123")).tries, 1);
  await s.put("pos:abc123", { at: NOW + 50000 }); // המטוס עדיין בסריקות
  await flushTests(s, send, NOW + 60000);
  assert.equal(calls, 2);
  assert.equal(await s.get("q:test1:abc123"), undefined);
});

test("scheduled overhead alert is dropped after the retry also fails", async () => {
  const s = memStorage({ "sub:test1": sub, "q:test1:abc123": { at: NOW, p: { title: "t", body: "b", hex: "abc123" } } });
  const send = async () => 500;
  await flushTests(s, send, NOW);
  await flushTests(s, send, NOW + 60000);
  assert.equal(await s.get("q:test1:abc123"), undefined);
});

test("sendPush passes an abort timeout to fetch", async () => {
  const kp = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const realSub = { endpoint: "https://fcm.googleapis.com/fcm/send/x", keys: { p256dh: b64u(await crypto.subtle.exportKey("raw", kp.publicKey)), auth } };
  const realFetch = globalThis.fetch;
  let seen;
  globalThis.fetch = async (url, opts) => { seen = opts; return { status: 201 }; };
  try {
    assert.equal(await sendPush(realSub, { title: "t" }, await newVapidKeys(), "https://example.com"), 201);
  } finally { globalThis.fetch = realFetch; }
  assert.ok(seen.signal instanceof AbortSignal);
});

test("run cleans up expired rate-limit keys", async () => {
  const s = memStorage({
    "fb:old": { n: 5, at: NOW - 3600001 }, "fb:new": { n: 1, at: NOW },
    "test:old": NOW - 3600001, "test:new": NOW,
    "fbm:keep": { id: "keep", at: NOW - 86400000, text: "hi" }
  });
  await run(s, async () => [], async () => 201, NOW);
  assert.equal(await s.get("fb:old"), undefined);
  assert.ok(await s.get("fb:new"));
  assert.equal(await s.get("test:old"), undefined);
  assert.ok(await s.get("test:new"));
  assert.ok(await s.get("fbm:keep")); // תגובות לא נמחקות בניקוי מפתחות הקצב
});

test("run puts the plane photo in the payload, and falls back without one", async () => {
  const payloads = [];
  const send = async (s, payload) => { payloads.push(payload); return 201; };
  const photo = { icon: "https://t.plnspttrs.net/1.jpg", image: "https://t.plnspttrs.net/2.jpg", by: "Someone" };
  const r1 = await run(memStorage({ "sub:test1": sub }), async () => plane, send, NOW, null, async () => photo);
  assert.equal(r1.pushed, 1);
  assert.match(payloads[0].icon, /^icons\/n-[a-z]+\.png$/); // הסמל הקטן הוא צורת כלי הטיס, התמונה בגדול
  assert.match(payloads[0].badge, /^icons\/b-[a-z]+\.png$/);
  assert.equal(payloads[0].image, photo.image);
  assert.match(payloads[0].body, /צילום: Someone/);
  // כשל בהבאת תמונה לא מפיל את השליחה, וה-payload בלי תמונה, עם צורת כלי הטיס
  const r2 = await run(memStorage({ "sub:test1": sub }), async () => plane, send, NOW, null, async () => { throw new Error("down"); });
  assert.equal(r2.pushed, 1);
  assert.match(payloads[1].icon, /^icons\/n-/);
  assert.equal(payloads[1].image, undefined);
});

test("upsert only accepts real push service endpoints", async () => {
  const s = memStorage();
  for (const host of ["fcm.googleapis.com", "updates.push.services.mozilla.com", "web.push.apple.com", "wns2-par02p.notify.windows.com"]) {
    const b = body(host); b.sub.endpoint = `https://${host}/x`;
    assert.equal((await upsert(s, b, NOW, "ip-" + host)).ok, true, host);
  }
  for (const bad of ["https://evil.example.com/x", "http://fcm.googleapis.com/x", "https://fcm.googleapis.com.evil.com/x"]) {
    const b = body(bad); b.sub.endpoint = bad;
    assert.equal((await upsert(s, b, NOW, "ip-bad")).error, "bad endpoint", bad);
  }
});

test("run stops at the external call budget and reports it", async () => {
  const s = memStorage({
    "sub:a": { ...sub, lat: 32, lon: 34.8 },
    "sub:b": { ...sub, lat: 33, lon: 35.5 }
  });
  let fetches = 0;
  const r = await run(s, async () => { fetches++; return []; }, async () => 201, NOW, null, null, 4);
  assert.equal(fetches, 1); // רק קבוצת מיקום אחת נמשכה (2 קריאות מקור), ונשאר מקום לשליחה
  assert.equal(r.budgetHit, true);
  assert.equal(r.calls, 2);
  assert.equal(r.more, true);
});

test("registration token: endpoint alone cannot update, delete or test a claimed subscription", async () => {
  const { remove, queueTest } = await import("../lib/pushhub.mjs");
  const s = memStorage();
  const tok = "a".repeat(32), wrong = "b".repeat(32);
  assert.equal((await upsert(s, { ...body(7), token: tok }, NOW, "ip1")).ok, true);
  assert.equal((await upsert(s, { ...body(7), token: wrong }, NOW, "ip1")).error, "bad token");
  assert.equal((await upsert(s, body(7), NOW, "ip1")).error, "bad token"); // בלי טוקן בכלל
  assert.equal((await upsert(s, { ...body(7), token: tok }, NOW, "ip1")).ok, true);
  assert.equal((await remove(s, body(7).sub.endpoint, wrong)).error, "bad token");
  assert.equal((await queueTest(s, body(7).sub.endpoint, NOW, 10000, wrong)).error, "bad token");
  assert.equal((await remove(s, body(7).sub.endpoint, tok)).ok, true);
  // מנוי ותיק בלי טוקן נתבע בעדכון הראשון עם טוקן, בלי לאבד רישום
  assert.equal((await upsert(s, body(8), NOW, "ip1")).ok, true);
  assert.equal((await upsert(s, { ...body(8), token: tok }, NOW, "ip1")).ok, true);
  assert.equal((await upsert(s, { ...body(8), token: wrong }, NOW, "ip1")).error, "bad token");
});

test("run survives malformed plane records and reports counters", async () => {
  const s = memStorage({ "sub:test1": sub });
  const junk = [null, 42, { hex: 1 }, { hex: "abc123", lat: "x", lon: null }, ...plane];
  const r = await run(s, async () => junk, async () => 201, NOW);
  assert.equal(r.subs, 1);
  assert.equal(r.live, 1);
  assert.equal(r.quotaWarn, false);
  assert.ok(r.pushed >= 0 && r.errors >= 0);
});

test("a server-side key error pauses subscribers for ten minutes, not a week", async () => {
  const s = memStorage({ "sub:test1": sub, "sub:test2": { ...sub, endpoint: sub.endpoint + "x" } });
  const r = await run(s, async () => plane, async () => 403, NOW);
  assert.equal(r.authFault, true);
  for (const k of ["sub:test1", "sub:test2"]) assert.equal((await s.get(k)).disabledUntil, NOW + 600000);
});

test("one subscriber's own key error pauses only that subscriber, briefly at first", async () => {
  const bad = { ...sub, endpoint: sub.endpoint + "bad" };
  const s = memStorage({ "sub:test1": sub, "sub:test2": bad });
  const r = await run(s, async () => plane, async x => (x.endpoint === bad.endpoint ? 401 : 201), NOW);
  assert.equal(r.authFault, undefined);
  assert.equal((await s.get("sub:test1")).disabledUntil, undefined);
  // לא שבוע של שקט מהכשל הראשון: 10 דקות, כדי שפתיחת האפליקציה או תיקון בשרת יחזירו אותו מהר
  assert.equal((await s.get("sub:test2")).disabledUntil, NOW + 600000);
  assert.equal((await s.get("sub:test2")).authStreak, 1);
});

test("the pause keeps changes the subscriber made during the run", async () => {
  const s = memStorage({ "sub:test1": sub });
  await run(s, async () => plane, async () => { await s.put("sub:test1", { ...sub, near: 9 }); return 403; }, NOW);
  assert.equal((await s.get("sub:test1")).near, 9);
});

test("2.10.8: a failure that will not go away (413) is not retried every minute", async () => {
  const s = memStorage({ "sub:test1": sub });
  const r = await run(s, async () => plane, async () => 413, NOW);
  assert.equal(r.errors, 1);
  assert.equal(await s.get("sent:test1:abc123"), NOW);
});

test("2.10.8: the daily cap counts the subscriber's local day and never overshoots in one run", async () => {
  const { DAILY_CAP } = await import("../lib/pushhub.mjs");
  // 23:30 UTC ב-17/12 הוא כבר 18/12 בישראל
  const t = Date.UTC(2026, 11, 17, 23, 30);
  const z = { ...sub, alerts: ["narrow", "over"], zone: "Asia/Jerusalem", updated: t };
  const many = Array.from({ length: 5 }, (_, i) => ({ ...plane[0], hex: "abc12" + i }));
  const s = memStorage({ "sub:test1": z, "cap:test1:2026-12-18": DAILY_CAP - 2 });
  const r = await run(s, async () => many, async () => 201, t);
  // 2.46: שני המטוסים יוצאים בהתראה אחת מאוחדת (רטט אחד), אבל שניהם נספרים במכסה
  assert.equal(r.pushed, 1);
  assert.equal(await s.get("cap:test1:2026-12-18"), DAILY_CAP);
  // סריקה 6, 52: "ממש מעליי" לבד נעצר ב-14, כדי להשאיר מקום לסוגים שנבחרו
  const { TYPE_RESERVE } = await import("../lib/pushhub.mjs");
  const o = memStorage({ "sub:test1": { ...z, alerts: ["over"] }, "cap:test1:2026-12-18": DAILY_CAP - TYPE_RESERVE });
  assert.equal((await run(o, async () => many, async () => 201, t)).pushed, 0);
  const o2 = memStorage({ "sub:test1": { ...z, alerts: ["over"] }, "cap:test1:2026-12-18": DAILY_CAP - TYPE_RESERVE - 1 });
  assert.equal((await run(o2, async () => many, async () => 201, t)).pushed, 1);
});

test("2.10.8: quiet hours follow the zone name across daylight saving", async () => {
  const { inQuiet, localTime } = await import("../lib/pushhub.mjs");
  const z = { quiet: true, zone: "Asia/Jerusalem", tz: 120 };
  // יולי: UTC+3. 20:30 UTC הוא 23:30 בישראל, שעת שקט, גם אם ההפרש השמור הוא עוד של החורף
  assert.equal(localTime(z, Date.UTC(2026, 6, 1, 20, 30)).hour, 23);
  assert.equal(inQuiet(z, Date.UTC(2026, 6, 1, 20, 30)), true);
  assert.equal(inQuiet({ ...z, zone: undefined }, Date.UTC(2026, 6, 1, 20, 30)), true); // ותיק בלי שם אזור בהפרש ישראלי: שעון ישראל (ממצא 54)
  assert.equal(inQuiet({ ...z, zone: undefined, tz: 60 }, Date.UTC(2026, 6, 1, 20, 30)), false); // הפרש אחר נשאר קבוע
  assert.equal(inQuiet({ ...z, quiet: false }, Date.UTC(2026, 6, 1, 20, 30)), false);
});

test("2.10.8: a bad zone name is not stored", async () => {
  const s = memStorage();
  await upsert(s, { ...body(1), zone: "Asia/Jerusalem" }, NOW, "ip1");
  await upsert(s, { ...body(2), zone: "../../etc" }, NOW, "ip1");
  const subs = [...(await s.list({ prefix: "sub:" })).values()];
  assert.deepEqual(subs.map(x => x.zone).sort(), ["Asia/Jerusalem", undefined].sort());
});

test("2.10.8: the second push is dropped when the subscriber paused, went quiet, turned alerts off or hit the cap", async () => {
  const { DAILY_CAP } = await import("../lib/pushhub.mjs");
  const q = { at: NOW, p: { title: "t", body: "b", hex: "abc123" } };
  const cases = [
    { ...sub, disabledUntil: NOW + 3600000 },
    { ...sub, alerts: [] },
    { ...sub, quiet: true, zone: "Asia/Jerusalem" }
  ];
  const nightNow = Date.UTC(2026, 11, 17, 23, 0); // 01:00 בישראל
  for (const [i, c] of cases.entries()) {
    const at = i === 2 ? nightNow : NOW;
    const s = memStorage({ "sub:test1": c, "q:test1:abc123": { ...q, at } });
    let sends = 0;
    await flushTests(s, async () => { sends++; return 201; }, at);
    assert.equal(sends, 0, "case " + i);
    assert.equal(await s.get("q:test1:abc123"), undefined);
  }
  const { localTime } = await import("../lib/pushhub.mjs");
  // התקרה כבר נספרה בשלב הראשון של אותו מטוס: השלב השני לא נחסם ולא נספר שוב
  const ck = `cap:test1:${localTime(sub, NOW).day}`;
  const s = memStorage({ "sub:test1": sub, "q:test1:abc123": q, [ck]: DAILY_CAP, "pos:abc123": { at: NOW } });
  let sends = 0;
  await flushTests(s, async () => { sends++; return 201; }, NOW);
  assert.equal(sends, 1);
  assert.equal(await s.get(ck), DAILY_CAP);
});

test("2.10.9: an alert's push lifetime matches how long it stays relevant", async () => {
  const s = memStorage({ "sub:test1": sub });
  const ttls = [];
  await run(s, async () => plane, async (_s, _p, _v, _subj, ttl) => { ttls.push(ttl); return 201; }, NOW);
  assert.equal(ttls.length, 1);
  assert.ok(ttls[0] >= 60 && ttls[0] <= 600, String(ttls[0]));
});

test("2.11.1: a subscriber who has not opened the app for 10 days still gets alerts; 45 days removes the record", async () => {
  const s = memStorage({ "sub:old": { ...sub, updated: NOW - 10 * 86400000 } });
  let sends = 0;
  const r = await run(s, async () => plane, async () => { sends++; return 201; }, NOW);
  assert.equal(sends, 1);
  assert.equal(r.pushed, 1);
  const gone = memStorage({ "sub:old": { ...sub, updated: NOW - 46 * 86400000 } });
  await run(gone, async () => plane, async () => 201, NOW);
  assert.equal(gone.map.has("sub:old"), false);
});

test("2.11.1: health turns red when every fetch keeps failing, and the streak resets on success", async () => {
  const { healthOf, FAIL_ALERT_RUNS } = await import("../lib/pushhub.mjs");
  const s = memStorage({ "sub:a": sub });
  let r;
  for (let i = 0; i < 5; i++) r = await run(s, async () => { throw new Error("down"); }, async () => 201, NOW + i * 60000);
  assert.equal(r.failStreak, 5);
  let h = healthOf(await s.get("metrics"), NOW + 4 * 60000 + 1000);
  assert.equal(h.ok, false);
  assert.equal(h.lastOkFetchAgeSec, null);
  r = await run(s, async () => plane, async () => 201, NOW + 5 * 60000);
  assert.equal(r.failStreak, 0);
  h = healthOf(await s.get("metrics"), NOW + 5 * 60000 + 1000);
  assert.equal(h.ok, true);
  assert.equal(h.lastOkFetchAgeSec, 1);
  assert.equal(FAIL_ALERT_RUNS, 10);
  assert.equal(healthOf(null).ok, false);
});

test("2.11.1: slow cleanup runs once an hour, IP rate-limit keys still expire within the hour", async () => {
  const s = memStorage({ "test:old": NOW - 3600001 });
  await run(s, async () => [], async () => 201, NOW);
  assert.equal(await s.get("test:old"), undefined);
  await s.put("test:old2", NOW - 3600001);
  await s.put("fb:old", { n: 1, at: NOW + 60000 - 3600001 });
  await run(s, async () => [], async () => 201, NOW + 60000);
  assert.ok(await s.get("test:old2")); // ניקוי איטי לא רץ שוב באותה שעה
  assert.equal(await s.get("fb:old"), undefined); // מפתח קצב ישן נמחק כל דקה
  await run(s, async () => [], async () => 201, NOW + 3600000);
  assert.equal(await s.get("test:old2"), undefined);
});

test("2.11.1: server load limits", async () => {
  const { readFile } = await import("node:fs/promises");
  const hub = await readFile(new URL("../lib/pushhub.mjs", import.meta.url), "utf8");
  const fl = await readFile(new URL("../lib/flights.mjs", import.meta.url), "utf8");
  const w = await readFile(new URL("../worker/src/index.js", import.meta.url), "utf8");
  assert.match(hub, /GROUP_CONCURRENCY = 4/); // משיכה מקבילה מוגבלת (ממצא 4), ריווח fi נשמר ב-fiGate
  assert.match(fl, /fiGate\(opts\.fiGapMs\)/);
  assert.match(fl, /const SOURCE_MS = 3500/);
  assert.doesNotMatch(w, /cellCache/);
});

test("health is red when subscribers exist but none is scanned (paused or no categories)", async () => {
  const { healthOf } = await import("../lib/pushhub.mjs");
  const paused = memStorage({ "sub:a": { ...sub, disabledUntil: NOW + 3600000 } });
  const r = await run(paused, async () => plane, async () => 201, NOW);
  assert.equal(r.live, 0);
  assert.equal(r.skip.disabled, 1);
  const h = healthOf(await paused.get("metrics"), NOW + 1000);
  assert.equal(h.ok, false);
  assert.equal(h.live, 0);
  assert.equal(h.skip.disabled, 1);
  const noWatch = memStorage({ "sub:a": { ...sub, alerts: [], flights: [], hexes: [] } });
  await run(noWatch, async () => plane, async () => 201, NOW);
  assert.equal(healthOf(await noWatch.get("metrics"), NOW + 1000).ok, false);
});
