// מסך ניהול משתמשים: מיקום אחרון מדויק בלבד, מטא-נתוני request בלי fingerprinting/IP,
// הקרנה בלי סודות, ו-endpoint מאחורי אימות מנהל עם no-store ויומן ביקורת.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile, writeFile, mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { upsert, remove, clean, cleanMeta, notePush, run } from "../lib/pushhub.mjs";
import { auditLog, auditUsersLog, listAudit, listUsersAudit } from "../lib/feedback.mjs";
import { parseUa, requestMeta, adminUsers } from "../lib/adminusers.mjs";
import { b64u } from "../lib/webpush.mjs";

const NOW = 1_700_000_000_000;
const p256dh = b64u(Uint8Array.from({ length: 65 }, (_, i) => (i === 0 ? 4 : i)));
const auth = b64u(new Uint8Array(16).fill(7));
const body = (lat, lon, extra = {}) => ({
  sub: { endpoint: "https://fcm.googleapis.com/fcm/send/u1", keys: { p256dh, auth } },
  lat, lon, acc: 12, locAt: NOW - 60000, alerts: ["over", "fighter"], flights: ["LY1"],
  lead: 3, near: 5, lang: "he", quiet: true, sound: false, voice: true, zone: "Asia/Jerusalem", ...extra
});
function memStorage(seed = {}) {
  const m = new Map(Object.entries(seed));
  return { map: m, get: async k => m.get(k), put: async (k, v) => { m.set(k, v); },
    delete: async k => m.delete(k),
    list: async ({ prefix }) => new Map([...m].filter(([k]) => k.startsWith(prefix))) };
}
const onlySub = s => [...s.map.entries()].find(([k]) => k.startsWith("sub:"));

test("exact last location only: stored at 6dp, overwritten, no history array", async () => {
  const s = memStorage();
  assert.equal((await upsert(s, body(32.085312, 34.781812), NOW, "ip1")).ok, true);
  let [, rec] = onlySub(s);
  assert.equal(rec.lat, 32.085312); assert.equal(rec.lon, 34.781812);
  assert.equal(rec.locExact, true); assert.equal(rec.acc, 12); assert.equal(rec.locAt, NOW - 60000);
  assert.equal(rec.created, NOW); assert.equal(rec.sound, false); assert.equal(rec.voice, true);
  // סנכרון שני דורס את הנקודה; אין מערך היסטוריה בשום שדה
  assert.equal((await upsert(s, body(31.768312, 35.213712, { locAt: NOW + 60000 }), NOW + 120000, "ip1")).ok, true);
  [, rec] = onlySub(s);
  assert.equal(rec.lat, 31.768312); assert.equal(rec.created, NOW); assert.equal(rec.updated, NOW + 120000);
  assert.doesNotMatch(JSON.stringify(rec), /32\.085312|history|trail|locations/);
  // לקוח ישן ששולח 3 ספרות מסומן כמעוגל, לא כמדויק
  assert.equal(clean(body(32.085, 34.782), NOW).sub.locExact, false);
  // דיוק/זמן מופרכים נזרקים
  const c = clean(body(32.085312, 34.781812, { acc: 999999, locAt: NOW + 99999999 }), NOW).sub;
  assert.equal(c.acc, undefined); assert.equal(c.locAt, undefined);
});

test("request metadata: coarse labels from UA/cf, never IP or raw UA", () => {
  const req = { headers: new Headers({
      "user-agent": "Mozilla/5.0 (Linux; Android 14; SM-G780F) AppleWebKit/537.36 Chrome/131.0.0.0 Mobile Safari/537.36",
      "accept-language": "he-IL,he;q=0.9,en;q=0.8", "cf-connecting-ip": "203.0.113.9" }),
    cf: { city: "Afula", country: "IL", asOrganization: "Partner Communications", latitude: "32.6", longitude: "35.3" } };
  const m = requestMeta(req, NOW);
  assert.deepEqual(m, { device: "Android phone", os: "Android", browser: "Chrome 131",
    acceptLang: "he-IL", city: "Afula", country: "IL", isp: "Partner Communications", at: NOW });
  assert.doesNotMatch(JSON.stringify(m), /203\.0\.113|SM-G780F|Mozilla|32\.6/);
  assert.deepEqual(parseUa("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1"),
    { device: "iPhone", os: "iOS", browser: "Safari 17" });
  // allowlist באחסון: שדות fingerprint/IP שיוזרקו לא נשמרים
  const stored = cleanMeta({ device: "iPhone", ip: "1.2.3.4", canvas: "x", ua: "raw", city: "<b>Haifa</b>" }, NOW);
  assert.deepEqual(stored, { device: "iPhone", city: "bHaifa/b", at: NOW });
});

test("adminUsers projection: settings/activity/meta, no secrets", async () => {
  const s = memStorage();
  await upsert(s, body(32.085312, 34.781812), NOW, "ip1", null,
    { device: "Android phone", os: "Android", browser: "Chrome 131", acceptLang: "he-IL", city: "Afula", country: "IL", isp: "Partner" });
  const [k] = onlySub(s);
  await notePush(s, k, NOW + 1000, { cat: "over", call: "ELY1" });
  const { users } = await adminUsers(s, NOW + 2000);
  assert.equal(users.length, 1);
  const u = users[0];
  assert.equal(u.id.length, 8);
  assert.equal(u.loc.lat, 32.09); assert.equal(u.loc.lon, 34.78); assert.equal(u.loc.exact, true); assert.equal(u.loc.acc, 12);
  assert.deepEqual(u.settings.alerts, ["over", "fighter"]);
  assert.equal(u.settings.sound, false); assert.equal(u.settings.voice, true);
  assert.equal(u.meta.city, "Afula"); assert.equal(u.meta.isp, "Partner");
  assert.equal(u.activity.pushes, 1); assert.equal(u.activity.lastAlert.call, "ELY1");
  const json = JSON.stringify(users);
  assert.doesNotMatch(json, /fcm\.googleapis|p256dh|tokenHash|endpoint|privateJwk|vapid/);
  assert.ok(!json.includes(p256dh));
});

test("unsubscribe deletes the record and its derived data", async () => {
  const s = memStorage();
  await upsert(s, body(32.085312, 34.781812), NOW, "ip1");
  const [k] = onlySub(s), id = k.slice(4);
  await s.put("bz:" + id, { s: [] }); await s.put(`cap:${id}:2023-11-14`, 3); await s.put(`q:${id}:abc:over`, {});
  assert.equal((await remove(s, "https://fcm.googleapis.com/fcm/send/u1")).ok, true);
  // נשאר רק מונה ה-rate-limit (hash של IP, עד שעה) — לא נתוני המשתמש
  assert.deepEqual([...s.map.keys()].filter(k => !k.startsWith("subrl:")), []);
});

async function loadWorker() {
  const root = new URL("../", import.meta.url);
  let src = await readFile(new URL("worker/src/index.js", root), "utf8");
  src = src.replace('import { DurableObject } from "cloudflare:workers";', "class DurableObject { constructor(ctx, env) { this.ctx = ctx; this.env = env; } }")
    .replace('import Anthropic from "@anthropic-ai/sdk";', "class Anthropic {}")
    .replace(/from "\.\.\/\.\.\/lib\//g, `from "${new URL("lib/", root).href}`);
  const dir = await mkdtemp(join(tmpdir(), "sky-worker-"));
  const f = join(dir, "worker.mjs");
  await writeFile(f, src);
  return import(pathToFileURL(f).href);
}

test("worker /admin/users fails closed, no-store, audited, no secrets", async () => {
  const W = await loadWorker();
  const s = memStorage();
  await upsert(s, body(32.085312, 34.781812), Date.now(), "ip1");
  const env = { ADMIN_KEY: "k".repeat(20) };
  const hub = new W.Hub({ storage: s, blockConcurrencyWhile: fn => fn() }, env);
  env.HUB = { idFromName: () => "hub", get: () => hub };
  const req = (headers = {}) => new Request("https://sky-above.shiranc86.workers.dev/admin/users",
    { headers: { Origin: "https://sky-above.shiranc86.workers.dev", "CF-Connecting-IP": "1.2.3.4", ...headers } });
  assert.equal((await W.default.fetch(req(), env, {})).status, 401);
  assert.equal((await W.default.fetch(req({ Authorization: "Bearer wrong" }), env, {})).status, 401);
  // בלי ADMIN_KEY מוגדר: סגור לגמרי, גם עם סיסמה כלשהי
  const noKey = { HUB: env.HUB };
  assert.equal((await W.default.fetch(req({ Authorization: "Bearer x" }), noKey, {})).status, 503);
  const ok = await W.default.fetch(req({ Authorization: "Bearer " + env.ADMIN_KEY }), env, {});
  assert.equal(ok.status, 200);
  assert.equal(ok.headers.get("cache-control"), "no-store");
  const text = await ok.text();
  // 2.48, שיפור 18: הרשימה מעוגלת לכ-1 ק"מ; המדויק רק לפי בקשה, למשתמש אחד, ונרשם ביומן
  assert.doesNotMatch(text, /32\.085/); assert.match(text, /32\.09/);
  const id = JSON.parse(text).users[0].id;
  const loc = await W.default.fetch(new Request("https://sky-above.shiranc86.workers.dev/admin/loc", { method: "POST", body: JSON.stringify({ id }),
    headers: { Origin: "https://sky-above.shiranc86.workers.dev", "CF-Connecting-IP": "1.2.3.4", Authorization: "Bearer " + env.ADMIN_KEY } }), env, {});
  assert.deepEqual(await loc.json(), { lat: 32.085312, lon: 34.781812 });
  assert.ok((await s.get("audit-users")).some(e => e.action === "exact-loc:" + id));
  assert.doesNotMatch(text, /fcm\.googleapis|p256dh|tokenHash|privateJwk/);
  // גישות users ביומן נפרד, לא ביומן הכשלונות
  const audit = await s.get("audit-users");
  const users = audit.find(e => e.action === "users"); assert.ok(users); assert.equal(users.ok, true);
  assert.ok(audit.some(e => e.action === "login")); // כניסה מוצלחת נרשמת (ממצא 76)
  assert.ok(!(await s.get("audit"))?.some(e => e.action === "users"));
});

test("privacy text matches the code (he+en), admin UI has no fingerprinting", async () => {
  const root = new URL("../", import.meta.url);
  const [privacy, app, adminJs, adminHtml] = await Promise.all(
    ["privacy.js", "app.js", "admin.js", "admin.html"].map(f => readFile(new URL(f, root), "utf8")));
  for (const t of [privacy, app]) {
    assert.doesNotMatch(t, /מעוגל לכ-100|rounded to about 100/);
  }
  assert.match(privacy, /המיקום האחרון המדויק/); assert.match(privacy, /exact last location/);
  assert.match(privacy, /אין היסטוריית מיקום/); assert.match(privacy, /no location history/);
  assert.match(privacy, /fingerprinting/); assert.match(privacy, /יומן ביקורת/); assert.match(privacy, /audit log/);
  assert.match(app, /lat: \+S\.me\[0\]\.toFixed\(4\)/); // דיוק מופחת במכוון (סריקת עומק 34)
  assert.doesNotMatch(adminJs + adminHtml, /canvas|getContext|navigator\.plugins|screen\.width/);
  assert.match(adminJs, /\/admin\/users/);
});

test("users audit log is separate: successes never evict failure evidence", async () => {
  const s = memStorage();
  await auditLog(s, "attacker", false, "login", NOW);
  for (let i = 0; i < 80; i++) await auditUsersLog(s, "admin", NOW + i);
  const fails = await listAudit(s, NOW), users = await listUsersAudit(s, NOW);
  assert.equal(fails.length, 1); assert.equal(fails[0].who, "attacker");
  assert.equal(users.length, 80);
  for (let i = 0; i < 200; i++) await auditUsersLog(s, "admin", NOW + 1000 + i);
  assert.equal((await listUsersAudit(s, NOW)).length, 200); // תקרה נפרדת וגדולה יותר
});

test("low fixes: acc 0 dropped, ver bounded, projection sanitizes alerts/flights", async () => {
  assert.equal(clean(body(32.085312, 34.781812, { acc: 0 }), NOW).sub.acc, undefined);
  assert.equal(clean(body(32.085312, 34.781812, { ver: "2.21.0" }), NOW).sub.ver, "2.21.0");
  assert.equal(clean(body(32.085312, 34.781812, { ver: "1234.5.6" }), NOW).sub.ver, undefined);
  const s = memStorage({ "sub:zz": { endpoint: "https://fcm.googleapis.com/fcm/send/z", keys: { p256dh, auth },
    lat: 32, lon: 34.8, alerts: ["over", "<script>", 42, "x".repeat(50)], flights: ["LY1", "<b>LY2</b>", null],
    ver: "9999.1.1", updated: NOW, quiet: false } });
  const { users } = await adminUsers(s, NOW);
  assert.deepEqual(users[0].settings.alerts, ["over", "script", "x".repeat(20)]);
  assert.deepEqual(users[0].settings.flights, ["LY1", "bLY2/b"]);
  assert.equal(users[0].settings.ver, null);
});

test("invalid subscriber records are deleted after 45 days, kept while fresh", async () => {
  const bad = { endpoint: "https://evil.example/x", keys: {}, lat: "x", lon: 34.8 };
  const s = memStorage({ "sub:old": { ...bad, updated: NOW - 46 * 86400000 },
    "sub:fresh": { ...bad, updated: NOW - 86400000 }, "sub:nodate": { ...bad } });
  await run(s, async () => [], async () => 201, NOW);
  assert.equal(await s.get("sub:old"), undefined);
  assert.equal(await s.get("sub:nodate"), undefined);
  assert.ok(await s.get("sub:fresh"));
});

test("backup warning and privacy completeness (activity, dates, versions, backup survival)", async () => {
  const root = new URL("../", import.meta.url);
  const [privacy, adminJs] = await Promise.all(["privacy.js", "admin.js"].map(f => readFile(new URL(f, root), "utf8")));
  assert.match(adminJs, /מיקום מדויק/); assert.match(adminJs, /העותק נשאר אצלך גם אחרי מחיקה מהשרת/);
  for (const re of [/מונה התראות/, /מספר טיסה/, /תאריכי יצירה\/עדכון/, /גרסת האפליקציה/, /מערכת הפעלה/, /דפדפן וגרסתו/,
                    /עותק גיבוי שהמנהל הוריד שורד מחיקה/, /יומן ביקורת, שנמחק אחרי 30 יום/,
                    /alert counter/, /flight number/, /created\/updated dates/, /app version/, /operating system/,
                    /browser and its version/, /backup copy the admin downloaded survives/, /audit log, deleted after 30 days/])
    assert.match(privacy, re);
});
