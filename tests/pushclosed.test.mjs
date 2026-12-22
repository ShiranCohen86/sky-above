// מסך סגור (2026-12-20): health נשאר אדום כל היום אחרי שהתיקון כבר עבד,
// השעיית 400 התארכה לשעות וחסמה התראות גם אחרי תיקון בשרת, TTL של 60
// שניות לבדיקה/שלבים נפל ב-Doze, ואין אבחון למה לא נשלח בדקה האחרונה.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import { run, healthOf, welcome, test as pushTest, queueTest, flushTests, noteBadFail, noteAuthFail } from "../lib/pushhub.mjs";
import { sendPush, newVapidKeys, b64u } from "../lib/webpush.mjs";

const root = new URL("../", import.meta.url);
const read = f => readFile(new URL(f, root), "utf8");
const p256dh = b64u(Uint8Array.from({ length: 65 }, (_, i) => (i === 0 ? 4 : i)));
const auth = b64u(new Uint8Array(16).fill(7));
const mem = (seed = {}) => { const m = new Map(Object.entries(seed)); return { map: m,
  get: async k => m.get(k), put: async (k, v) => { m.set(k, v); }, delete: async k => { m.delete(k); },
  list: async ({ prefix }) => new Map([...m].filter(([k]) => k.startsWith(prefix))) }; };
const NOW = Date.parse("2026-12-20T13:32:00Z"); // 15:32 בישראל
const EP = "https://fcm.googleapis.com/fcm/send/SECRET";
const sub = (extra = {}) => ({ endpoint: EP, keys: { p256dh, auth }, lat: 32, lon: 34.8,
  alerts: ["wide"], lead: 3, near: 20, lang: "en", quiet: false, updated: NOW, zone: "Asia/Jerusalem", ...extra });
const plane = [{ hex: "abc123", flight: "ELY1", t: "B77W", lat: 32.1, lon: 34.8, gs: 400, track: 180, alt_baro: 35000, seen_pos: 0 }];
const capture = (status = 201) => { const ttls = [];
  return { ttls, send: async (_s, _p, _v, _subj, ttl) => { ttls.push(ttl); return status; } }; };

test("health recovers after a successful push, day totals do not keep it red", () => {
  // מצב production 15:32 IST: ok19 bad24 היום, אבל פוש הצליח לפני דקה,
  // אין דחייה מאז התיקון ואף מנוי לא מושהה — זה לא push-rejected.
  const h = healthOf({ lastRunAt: NOW, lastOkFetchAt: NOW, failStreak: 0, subs: 1, live: 1,
    skip: { quiet: 0, disabled: 0, noWatch: 0, invalid: 0 }, pushOk: 19,
    pushErr: { auth: 0, bad: 24, transient: 0, gone: 0 },
    lastPushAt: NOW - 60000, lastPushError: null, disabledUntil: null }, NOW);
  assert.equal(h.pushState, "ok"); assert.equal(h.ok, true); assert.equal(h.degraded, false);
  // דחייה אחרונה אחרי ההצלחה האחרונה = עדיין תקלה נוכחית
  const bad = healthOf({ lastRunAt: NOW, lastOkFetchAt: NOW, subs: 1, live: 1,
    skip: { quiet: 0, disabled: 1, noWatch: 0, invalid: 0 }, pushOk: 19,
    pushErr: { auth: 0, bad: 24, transient: 0, gone: 0 }, lastPushAt: NOW - 3600000,
    lastPushError: { status: 400, host: "fcm.googleapis.com", ttl: 174, bytes: 900, at: NOW - 60000 },
    disabledUntil: NOW + 600000 }, NOW);
  assert.equal(bad.pushState, "push-rejected"); assert.equal(bad.ok, false);
});

test("400 pause is capped at 30 minutes so a server fix recovers with screen closed", async () => {
  const st = mem({ "sub:good": sub({ badStreak: 5 }) });
  const stats = await run(st, async () => plane, async () => 400, NOW);
  assert.equal(stats.pushErr.bad, 1);
  const saved = st.map.get("sub:good");
  assert.equal(saved.badStreak, 6);
  assert.ok(saved.disabledUntil - NOW <= 30 * 60000, `pause ${saved.disabledUntil - NOW}ms`);
  assert.ok(saved.disabledUntil > NOW, "still paused, not retried every minute");
});

test("welcome/test/queued-stage TTL survives Doze delay (not 60s)", async () => {
  const id = [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(EP)))].slice(0, 12).map(b => b.toString(16).padStart(2, "0")).join("");
  const st = mem({ ["sub:" + id]: sub() });
  const c1 = capture(); await welcome(st, c1.send)(sub());
  assert.ok(c1.ttls[0] >= 300, `welcome ttl ${c1.ttls[0]}`);
  const c2 = capture(); await pushTest(st, EP, c2.send, NOW);
  assert.ok(c2.ttls[0] >= 300, `test ttl ${c2.ttls[0]}`);
  const st2 = mem({ ["sub:" + id]: sub() });
  await queueTest(st2, EP, NOW, 10000);
  const c3 = capture(); await flushTests(st2, c3.send, NOW + 10000);
  assert.ok(c3.ttls[0] >= 300, `queued ttl ${c3.ttls[0]}`);
});

test("sendPush sends Urgency high and a sanitized Topic so queued stages collapse", async () => {
  const kp = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const ua = b64u(await crypto.subtle.exportKey("raw", kp.publicKey));
  const vapid = await newVapidKeys();
  const realFetch = globalThis.fetch, seen = [];
  globalThis.fetch = async (url, opts) => { seen.push(opts.headers); return { status: 201 }; };
  try {
    const s = { endpoint: EP, keys: { p256dh: ua, auth } };
    await sendPush(s, { title: "t", body: "b", hex: "abc123", tag: "abc123|p1x" }, vapid, "https://example.com", 300);
    await sendPush(s, { title: "t", body: "b" }, vapid, "https://example.com", 300);
  } finally { globalThis.fetch = realFetch; }
  assert.equal(seen[0].Urgency, "high");
  assert.match(seen[0].Topic, /^[A-Za-z0-9_-]{1,32}$/);
  assert.equal(seen[1].Topic, undefined);
});

test("diag: capped / no-plane / location age are visible without personal data", async () => {
  // מכסה יומית מלאה + מיקום בן 8 שעות: למה לא נשלח, בלי מיקום מדויק
  const st = mem({ "sub:good": sub({ locAt: NOW - 8 * 3600000 }), "cap:good:2026-12-20": 20 });
  const stats = await run(st, async () => plane, async () => 201, NOW);
  assert.equal(stats.pushed, 0);
  assert.equal(stats.diag.capped, 1);
  assert.equal(stats.diag.picked, 0);
  assert.equal(stats.diag.locAge.lt24h, 1);
  const h = healthOf(st.map.get("metrics"), NOW + 1000);
  assert.equal(h.diag.capped, 1);
  assert.equal(h.lastReason, "capped");
  // אין מטוס מתאים: סיבה כנה אחרת
  const st2 = mem({ "sub:good": sub({ locAt: NOW - 60000 }) });
  await run(st2, async () => [], async () => 201, NOW);
  const h2 = healthOf(st2.map.get("metrics"), NOW + 1000);
  assert.equal(h2.diag.locAge.lt1h, 1);
  assert.equal(h2.lastReason, "no-plane");
});

test("version 2.31.3, changelog HE/EN, 2.31.2 at head of lazy OLD_NEWS, CACHE/VERSION in sync", async () => {
  const cl = await read("changelog.js"), more = await read("more.js"), sw = await read("sw.js");
  assert.match(cl, /APP_VERSION = "2\.43\.0"/);
  assert.match(cl, /version: "2\.43\.0", date: "2026-12-22", he: \[[^\]]*תיקונים: התראות, לילה וקבוצות[^\]]*\], en: \[[^\]]*Fixes: alerts, night and groups[^\]]*\]/);
  assert.match(more, /OLD_NEWS = \[\{"version": "2\.41\.0"[^}]*\},\{"version": "2\.40\.0"[^}]*\},\{"version": "2\.39\.7"[^}]*\},\{"version": "2\.39\.3"[^}]*\},\{"version": "2\.39\.2"[^}]*קול עברית[^}]*Hebrew\/Arabic[^}]*\},\{"version": "2\.39\.1"[^}]*קול עברי[^}]*Hebrew voice[^}]*\},\{"version": "2\.39\.0"[^}]*כיול מצפן[^}]*Compass calibration[^}]*\},\{"version": "2\.38\.0"[^}]*לוח שמיים[^}]*Sky board[^}]*\},\{"version": "2\.37\.1"[^}]*עברית[^}]*Hebrew[^}]*\},\{"version": "2\.37\.0"[^}]*חלון[^}]*Window[^}]*\},\{"version": "2\.36\.0"[^}]*צרפתית[^}]*French[^}]*\},\{"version": "2\.35\.0"[^}]*מעליי[^}]*Overhead[^}]*\},\{"version": "2\.34\.1"[^}]*קול מגדל[^}]*tower radio[^}]*\},\{"version": "2\.34\.0"[^}]*שעות שקט[^}]*quiet hours[^}]*\},\{"version": "2\.33\.0"[^}]*\},\{"version": "2\.32\.0"[^}]*\},\{"version": "2\.31\.3"[^}]*מסך סגור[^}]*Closed-screen/);
  assert.match(sw, /const VERSION = "2\.43\.0"/);
  const { shellHash, SHELL_FILES } = await import("../scripts/check.mjs");
  assert.ok(sw.includes(`const CACHE = "${await shellHash()}"`), "CACHE is the shell content hash");
  let total = 0;
  for (const f of SHELL_FILES) total += (await stat(new URL(f, root))).size;
  assert.ok(204800 - total >= 90, `shell ${total}/204800, free ${204800 - total}`);
});

// --- תיקוני סקירה עצמאית (2026-12-20) ---

test("Topic is opaque: no hex/locId/place leaks to the provider, stages still collapse", async () => {
  const kp = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const ua = b64u(await crypto.subtle.exportKey("raw", kp.publicKey));
  const vapid = await newVapidKeys(), vapid2 = await newVapidKeys();
  const realFetch = globalThis.fetch, seen = [];
  globalThis.fetch = async (url, opts) => { seen.push(opts.headers.Topic); return { status: 201 }; };
  try {
    const s = { endpoint: EP, keys: { p256dh: ua, auth } };
    const base = { title: "t", body: "b", hex: "abc123", tag: "abc123|p1a2b3", ctx: { place: "הבית" } };
    await sendPush(s, { ...base, st: "a" }, vapid, "https://example.com", 300);
    await sendPush(s, { ...base, st: "over" }, vapid, "https://example.com", 300); // שלב אחר, אותו מטוס/מקום
    await sendPush(s, { ...base, hex: "def456", tag: "def456|p1a2b3" }, vapid, "https://example.com", 300); // מטוס אחר
    await sendPush(s, { ...base, tag: "abc123|p9z8y7" }, vapid, "https://example.com", 300); // מקום אחר
    await sendPush(s, { ...base, ctx: { place: "הבית", sos: "general" } }, vapid, "https://example.com", 300); // SOS לא קורס לרגיל
    await sendPush(s, { ...base, st: "a" }, vapid2, "https://example.com", 300); // מפתח שרת אחר = מלוח אחר
  } finally { globalThis.fetch = realFetch; }
  for (const t of seen) {
    assert.match(t, /^[A-Za-z0-9_-]{1,32}$/);
    assert.ok(!t.includes("abc123") && !t.includes("p1a2b3") && !t.includes("הבית"), `leak in ${t}`);
  }
  assert.equal(seen[0], seen[1], "stages of same plane/place collapse");
  assert.notEqual(seen[0], seen[2], "different plane, different topic");
  assert.notEqual(seen[0], seen[3], "different place, different topic");
  assert.notEqual(seen[0], seen[4], "SOS does not collapse into a regular stage");
  assert.notEqual(seen[0], seen[5], "salted with server key material");
});

test("a new failure never shortens an existing longer suspension", async () => {
  // השעיית auth של 24 שעות; 400 בבדיקה (מדרגה 10 דקות) לא מקצר אותה
  const st = mem({ "sub:good": sub({ disabledUntil: NOW + 86400000, authStreak: 6 }) });
  await noteBadFail(st, "sub:good", NOW);
  assert.equal(st.map.get("sub:good").disabledUntil, NOW + 86400000);
  assert.equal(st.map.get("sub:good").badStreak, 1);
  // וגם כשל auth חדש במדרגה נמוכה לא מקצר השהיה קיימת ארוכה
  const st2 = mem({ "sub:good": sub({ disabledUntil: NOW + 86400000 }) });
  await noteAuthFail(st2, "sub:good", 401, NOW);
  assert.equal(st2.map.get("sub:good").disabledUntil, NOW + 86400000);
  // אבל השהיה קצרה כן מתארכת לפי המדרגה
  const st3 = mem({ "sub:good": sub({ disabledUntil: NOW + 60000, authStreak: 5, authSince: NOW - 86400000 }) });
  await noteAuthFail(st3, "sub:good", 401, NOW);
  assert.equal(st3.map.get("sub:good").disabledUntil, NOW + 86400000);
});

test("test / queued-test / stage success clears error state and updates lastPushAt", async () => {
  const id = [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(EP)))].slice(0, 12).map(b => b.toString(16).padStart(2, "0")).join("");
  const broken = { pushError: 400, pushErrorAt: NOW - 60000, badStreak: 3, authStreak: 2, authSince: NOW - 3600000, disabledUntil: NOW + 3600000 };
  const cleared = s => {
    assert.equal(s.pushError, undefined); assert.equal(s.badStreak, undefined);
    assert.equal(s.disabledUntil, undefined); assert.equal(s.lastPushAt, NOW);
    // גם auth מתנקה: שליחה שהצליחה מוכיחה שהאימות תקין
    assert.equal(s.authStreak, undefined); assert.equal(s.authSince, undefined);
  };
  // בדיקה ידנית, כולל מדדי health (אחרת health נשאר אדום על דחייה ישנה)
  const st = mem({ ["sub:" + id]: sub(broken), metrics: { lastPushAt: NOW - 7200000 } });
  assert.deepEqual(await pushTest(st, EP, async () => 201, NOW), { ok: true });
  cleared(st.map.get("sub:" + id));
  assert.equal(st.map.get("metrics").lastPushAt, NOW);
  // בדיקה מושהית
  const st2 = mem({ ["sub:" + id]: sub(broken) });
  await queueTest(st2, EP, NOW - 20000, 10000);
  await flushTests(st2, async () => 201, NOW);
  cleared(st2.map.get("sub:" + id));
  // שלב מתוזמן (בלי השעיה פעילה, אחרת השלב מדולג בכוונה)
  const st3 = mem({ "sub:good": sub({ pushError: 400, badStreak: 2 }),
    "q:good:abc123:over": { at: NOW, cat: "wide", near: 20, call: "ELY1", lat: 32, lon: 34.8, locId: "me",
      p: { title: "t", body: "b", hex: "abc123", tag: "abc123", st: "over" } },
    "pos:abc123": { lat: 32, lon: 34.8, at: NOW - 30000, kmh: 700 } }); // המטוס נראה בסריקה האחרונה
  await flushTests(st3, async () => 201, NOW);
  cleared(st3.map.get("sub:good"));
  assert.equal(st3.map.has("q:good:abc123:over"), false);
});

test("health: transient error after recovery is not push-rejected; same-run 400 is", () => {
  const base = { lastRunAt: NOW, lastOkFetchAt: NOW, failStreak: 0, subs: 1, live: 1,
    skip: { quiet: 0, disabled: 0, noWatch: 0, invalid: 0 }, pushOk: 19,
    pushErr: { auth: 0, bad: 24, transient: 1, gone: 0 }, disabledUntil: null };
  // כשל רשת (0) אחרי הצלחה: לא דחיית 400, לא מאדים
  const h = healthOf({ ...base, lastPushAt: NOW - 60000,
    lastPushError: { status: 0, host: "fcm.googleapis.com", ttl: 300, bytes: 900, at: NOW - 30000 } }, NOW);
  assert.equal(h.pushState, "ok"); assert.equal(h.ok, true); assert.equal(h.degraded, false);
  // דחיית 400 באותו timestamp כמו ההצלחה האחרונה (אותה ריצה): לא מוסתרת
  const same = healthOf({ ...base, lastPushAt: NOW - 60000,
    lastPushError: { status: 400, host: "fcm.googleapis.com", ttl: 300, bytes: 900, at: NOW - 60000 } }, NOW);
  assert.equal(same.pushState, "push-rejected"); assert.equal(same.ok, false);
});

test("lastReason is honest: failed / cooldown / cap-full-no-plane / invalid-only", async () => {
  // נבחר ונדחה (500 חולף) = failed, לא no-plane
  const st = mem({ "sub:good": sub({ locAt: NOW - 60000 }) });
  const stats = await run(st, async () => plane, async () => 500, NOW);
  assert.equal(stats.diag.picked, 1); assert.equal(stats.diag.failed, 1);
  assert.equal(healthOf(st.map.get("metrics"), NOW + 1000).lastReason, "failed");
  // מטוס מתאים אבל ב-cooldown (התרענו לפני דקה) = cooldown, לא no-plane
  const st2 = mem({ "sub:good": sub({ locAt: NOW - 60000 }), "sent:good:abc123": NOW - 60000 });
  const stats2 = await run(st2, async () => plane, async () => 201, NOW);
  assert.equal(stats2.diag.picked, 0); assert.equal(stats2.diag.cooldown, 1);
  assert.equal(healthOf(st2.map.get("metrics"), NOW + 1000).lastReason, "cooldown");
  // מכסה מלאה אבל אין מטוס: המכסה לא חסמה כלום = no-plane, לא capped
  const st3 = mem({ "sub:good": sub({ locAt: NOW - 60000 }), "cap:good:2026-12-20": 20 });
  const stats3 = await run(st3, async () => [], async () => 201, NOW);
  assert.equal(stats3.diag.capped, 0);
  assert.equal(healthOf(st3.map.get("metrics"), NOW + 1000).lastReason, "no-plane");
  // מנוי פגום בלבד = invalid, לא no-watch
  const st4 = mem({ "sub:bad": { endpoint: EP, keys: { p256dh, auth }, lat: "x", lon: 34.8, updated: NOW } });
  await run(st4, async () => plane, async () => 201, NOW);
  assert.equal(healthOf(st4.map.get("metrics"), NOW + 1000).lastReason, "invalid");
  // נבחר, לא נשלח ולא נדחה (דיכוי) ≠ no-plane
  const h = healthOf({ lastRunAt: NOW, lastOkFetchAt: NOW, subs: 1, live: 1, lastPushed: 0,
    skip: { quiet: 0, disabled: 0, noWatch: 0, invalid: 0 },
    diag: { picked: 1, capped: 0, cooldown: 0, failed: 0 } }, NOW);
  assert.equal(h.lastReason, "suppressed");
});
