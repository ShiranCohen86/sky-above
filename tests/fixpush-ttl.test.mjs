// ממצא 1 (סריקה כוללת 2026-12-20): TTL שברי בפוש. ttl = order+120 כש-order
// הוא cpaT שברי, נשלח כמות שהוא בכותרת TTL — הספק דוחה 400, המנוי מושהה
// ושלבי t60/over לא נוצרים. הטסט הישן (pushhub.test.mjs) בדק רק טווח.
// כאן: order שברי -> TTL שלם בכל נתיב שליחה, רישום שגיאת ספק אחרונה בלי
// endpoint מלא, ו-health שחושף זמן דחייה אחרונה ו-disabledUntil.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import { run, healthOf, digests, pickups, welcome, test as pushTest, queueTest, flushTests, upsert } from "../lib/pushhub.mjs";
import { notifyAdmins } from "../lib/triage.mjs";
import { adminUsers } from "../lib/adminusers.mjs";
import { pushTtl, PUSH_TTL_MAX, sendPush, newVapidKeys, b64u } from "../lib/webpush.mjs";

const root = new URL("../", import.meta.url);
const read = f => readFile(new URL(f, root), "utf8");
const p256dh = b64u(Uint8Array.from({ length: 65 }, (_, i) => (i === 0 ? 4 : i)));
const auth = b64u(new Uint8Array(16).fill(7));
function memStorage(seed = {}) {
  const m = new Map(Object.entries(seed));
  return { map: m, get: async k => m.get(k), put: async (k, v) => { m.set(k, v); }, delete: async k => m.delete(k),
    list: async ({ prefix }) => new Map([...m].filter(([k]) => k.startsWith(prefix))) };
}
const NOW = Date.parse("2026-12-20T10:00:00Z"); // 12:00 בישראל
const EP = "https://fcm.googleapis.com/fcm/send/SECRET-ENDPOINT";
const sub = (extra = {}) => ({ endpoint: EP, keys: { p256dh, auth }, lat: 32, lon: 34.8,
  alerts: ["wide"], lead: 3, near: 20, lang: "en", quiet: false, updated: NOW, zone: "Asia/Jerusalem", ...extra });
// מטוס מתקרב: cpaT שברי (~53.9 שניות), אז order שברי ו-ttl היה 173.886...
const plane = [{ hex: "abc123", flight: "ELY1", t: "B77W", lat: 32.1, lon: 34.8, gs: 400, track: 180, alt_baro: 35000, seen_pos: 0 }];
const capture = (status = 201) => { const ttls = [];
  return { ttls, send: async (_s, _p, _v, _subj, ttl) => { ttls.push(ttl); return status; } }; };

test("pushTtl: fractional ceils to integer, clamps to a valid range", () => {
  assert.equal(pushTtl(173.88666936642116), 174);
  assert.equal(pushTtl(180), 180);
  assert.equal(pushTtl(0.1), 1);
  assert.equal(pushTtl(0), 0);
  assert.equal(pushTtl(-50), 0);
  assert.equal(pushTtl(1e12), PUSH_TTL_MAX);
  assert.equal(pushTtl(NaN), 600);
  assert.equal(pushTtl(Infinity), 600);
  assert.equal(pushTtl(undefined), 600);
  for (const v of [59.5, 600.0001, 3600.9]) assert.ok(Number.isInteger(pushTtl(v)), String(v));
});

test("sendPush puts an integer TTL header on the wire even for fractional input", async () => {
  const kp = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const ua = b64u(await crypto.subtle.exportKey("raw", kp.publicKey));
  const vapid = await newVapidKeys();
  const realFetch = globalThis.fetch, seen = [];
  globalThis.fetch = async (url, opts) => { seen.push(opts.headers.TTL); return { status: 201 }; };
  try {
    const s = { endpoint: EP, keys: { p256dh: ua, auth } };
    await sendPush(s, { title: "t", body: "b" }, vapid, "mailto:a@b.c", 173.886);
    await sendPush(s, { title: "t", body: "b" }, vapid, "mailto:a@b.c", 1e12);
    await sendPush(s, { title: "t", body: "b" }, vapid, "mailto:a@b.c", NaN);
  } finally { globalThis.fetch = realFetch; }
  assert.deepEqual(seen, ["174", String(PUSH_TTL_MAX), "600"]);
});

test("run(): fractional order sends integer TTL and the t60/over stages are created", async () => {
  const s = memStorage({ "sub:a": sub() });
  const { ttls, send } = capture();
  const r = await run(s, async () => plane, send, NOW);
  assert.equal(r.pushed, 1);
  assert.equal(ttls.length, 1);
  assert.ok(Number.isInteger(ttls[0]), `ttl ${ttls[0]} must be an integer, not just in range`);
  assert.ok(ttls[0] >= 60 && ttls[0] <= 600);
  const q = [...s.map.keys()].filter(k => k.startsWith("q:"));
  assert.ok(q.some(k => k.endsWith(":over")), "over stage queued: " + q.join(","));
  // שלב מתוזמן (over) נשלח גם הוא עם TTL שלם
  const stage = capture();
  await flushTests(s, stage.send, NOW + 60000);
  assert.equal(stage.ttls.length, 1);
  assert.ok(Number.isInteger(stage.ttls[0]));
});

test("every send path passes an integer TTL: digest, pickup, test, queued test, welcome, admin", async () => {
  // digest (20:10 בישראל = 18:10 UTC)
  const at = Date.UTC(2026, 11, 20, 18, 10);
  const ds = memStorage({ "sub:t1": sub({ digest: true }), "dg:t1": { day: "2026-12-20", n: 2, names: ["Boeing 777"] } });
  const d = capture();
  assert.equal(await digests(ds, [...(await ds.list({ prefix: "sub:" }))], d.send, {}, at), 1);
  // pickup
  const pkNow = Date.UTC(2026, 11, 20, 12, 0);
  const ps = memStorage({ "sub:aa": sub({ pickup: { f: "LY316", at: pkNow - 3600000 } }) });
  const pk = capture();
  const rows = [{ flight: "LY316", also: [], sched: "2026-12-20T14:10", est: "2026-12-20T14:20", city: { en: "Paris", he: "פריז" }, status: { en: "FINAL", he: "סופי" }, terminal: "3" }];
  assert.equal((await pickups(ps, [...(await ps.list({ prefix: "sub:" }))], pk.send, {}, pkNow, async () => rows)).sent, 1);
  // test + queued test + welcome על מנוי אמיתי שנרשם ב-upsert
  const ts = memStorage();
  const body = { sub: { endpoint: EP, keys: { p256dh, auth } }, lat: 32, lon: 34.8, alerts: ["wide"], lead: 3, near: 20, lang: "en", quiet: false };
  assert.equal((await upsert(ts, body, NOW, "ip")).ok, true);
  const t1 = capture();
  assert.equal((await pushTest(ts, EP, t1.send, NOW)).ok, true);
  assert.equal((await queueTest(ts, EP, NOW + 30000, 0)).ok, true);
  const t2 = capture();
  await flushTests(ts, t2.send, NOW + 30000);
  const w = capture();
  await welcome(ts, w.send)(sub());
  // admin (triage)
  const as = memStorage({ "adminsub:x": { endpoint: EP, keys: { p256dh, auth }, at: NOW } });
  const a = capture();
  assert.equal(await notifyAdmins(as, { title: "t", body: "b" }, a.send, {}, NOW), 1);
  for (const [name, c] of [["digest", d], ["pickup", pk], ["test", t1], ["queued test", t2], ["welcome", w], ["admin", a]]) {
    assert.equal(c.ttls.length, 1, name + " sent once");
    assert.ok(Number.isInteger(c.ttls[0]), `${name} ttl ${c.ttls[0]} must be an integer`);
  }
});

test("provider rejection is recorded without the full endpoint, and health/admin expose it", async () => {
  const s = memStorage({ "sub:a": sub() });
  const { send } = capture(400);
  await run(s, async () => plane, send, NOW);
  const rec = s.map.get("pushErrLast");
  assert.equal(rec.status, 400);
  assert.equal(rec.host, "fcm.googleapis.com");
  assert.ok(Number.isInteger(rec.ttl));
  assert.ok(rec.bytes > 0 && rec.bytes <= 3500);
  assert.equal(rec.at, NOW);
  assert.ok(!JSON.stringify(rec).includes("SECRET-ENDPOINT"), "endpoint never recorded");
  // health: זמן דחייה אחרונה + disabledUntil עתידי (ההשהיה מה-400)
  const h = healthOf(s.map.get("metrics"), NOW + 1000);
  assert.equal(h.lastRejectAt, NOW);
  assert.equal(h.lastRejectAgeSec, 1);
  assert.deepEqual(h.lastPushError, rec);
  assert.ok(h.disabledUntil > NOW, "disabledUntil exposed while paused");
  assert.equal(healthOf(s.map.get("metrics"), h.disabledUntil + 1).disabledUntil, null, "past pause is not exposed");
  // admin: אותה רשומה + pushErrorAt על המנוי
  const adm = await adminUsers(s, NOW + 1000);
  assert.deepEqual(adm.lastPushError, rec);
  assert.equal(adm.users[0].activity.pushError, 400);
  assert.equal(adm.users[0].activity.pushErrorAt, NOW);
  assert.ok(adm.users[0].activity.pausedUntil > NOW);
});

test("rejections on test/admin paths are recorded too; success does not overwrite", async () => {
  const ts = memStorage();
  const body = { sub: { endpoint: EP, keys: { p256dh, auth } }, lat: 32, lon: 34.8, alerts: ["wide"], lead: 3, near: 20, lang: "en", quiet: false };
  await upsert(ts, body, NOW, "ip");
  await pushTest(ts, EP, capture(403).send, NOW);
  assert.equal(ts.map.get("pushErrLast").status, 403);
  assert.equal(ts.map.get("pushErrLast").at, NOW);
  const as = memStorage({ "adminsub:x": { endpoint: EP, keys: { p256dh, auth }, at: NOW } });
  await notifyAdmins(as, { title: "t", body: "b" }, capture(410).send, {}, NOW + 5000);
  assert.equal(as.map.get("pushErrLast").status, 410);
  assert.equal(as.map.get("pushErrLast").at, NOW + 5000);
  await notifyAdmins(as, { title: "t", body: "b" }, capture(201).send, {}, NOW + 9000);
  assert.equal(as.map.get("pushErrLast").at, NOW + 5000, "last rejection time stays put after success");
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
  assert.equal(204800 - total, SHELL_FREE, `shell ${total}/204800`);
});
const SHELL_FREE = 280; // קול עברי 2.39.1: בחירת קול inline, הערות קוצרו
