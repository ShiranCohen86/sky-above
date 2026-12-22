// קבוצה F (ממצאים 8, 38, חלקי 53) על 2.30.7 -> 2.30.8: שחזור גיבוי לא
// דורס VAPID בלי אימות זוג, שומר preRestore לפני דריסה, כל מנוי עובר
// ולידציית הרשמה (allowlist בלי port לא-סטנדרטי/credentials), תקרה
// כוללת 300, ו-readJson עוצר גוף ענק תוך כדי קריאה. שחזור שגוי נדחה
// בלי להשחית מצב. הערות סקירה עצמאית: שחזור כפול לא דורס preRestore,
// שדות היסטוריה מוגבלים, privateJwk נשמר whitelist בלבד, והודעת כשל
// רשת ב-admin מבדילה מ"קובץ פגום".
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile, writeFile, mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { backup, restore, upsert, vapid, clean } from "../lib/pushhub.mjs";
import { b64u, newVapidKeys } from "../lib/webpush.mjs";

const root = new URL("../", import.meta.url);
const read = f => readFile(new URL(f, root), "utf8");
const mem = seed => { const m = new Map(Object.entries(seed || {})); return { _m: m,
  get: async k => m.get(k), put: async (k, v) => m.set(k, v), delete: async k => m.delete(k),
  list: async ({ prefix }) => new Map([...m].filter(([k]) => k.startsWith(prefix))) }; };
const NOW = Date.parse("2026-12-20T10:00:00Z");
const p256dh = b64u(Uint8Array.from({ length: 65 }, (_, i) => (i === 0 ? 4 : i)));
const auth = b64u(new Uint8Array(16).fill(7));
const body = n => ({ sub: { endpoint: `https://fcm.googleapis.com/fcm/send/${n}`, keys: { p256dh, auth } },
  lat: 32, lon: 34.8, alerts: ["over"], lead: 3, near: 5, lang: "he", quiet: false });
const subRec = (n, over = {}) => ({ endpoint: `https://fcm.googleapis.com/fcm/send/${n}`,
  keys: { p256dh, auth }, lat: 32, lon: 34.8, alerts: ["over"], lead: 3, near: 5, lang: "he", quiet: false, ...over });

test("restore rejects a VAPID public key that does not match x/y, state untouched", async () => {
  const src = mem(); await upsert(src, body(1), NOW, "ip");
  const b = await backup(src, NOW);
  const dst = mem(); await upsert(dst, body(2), NOW, "ip");
  const before = await vapid(dst), subsBefore = [...dst._m.keys()].filter(k => k.startsWith("sub:"));
  const tampered = JSON.parse(JSON.stringify(b));
  tampered.vapid.publicKey = b64u(Uint8Array.from({ length: 65 }, (_, i) => (i === 0 ? 4 : 9)));
  assert.equal((await restore(dst, tampered, NOW)).error, "bad backup");
  assert.equal((await vapid(dst)).publicKey, before.publicKey, "מפתחות טובים לא נדרסו");
  assert.deepEqual([...dst._m.keys()].filter(k => k.startsWith("sub:")), subsBefore);
  assert.equal(dst._m.get("preRestore"), undefined, "שחזור שנדחה לא כותב כלום");
});

test("restore rejects a private d that does not belong to x/y (sign/verify)", async () => {
  const other = await newVapidKeys();
  const src = mem(); await upsert(src, body(1), NOW, "ip");
  const b = JSON.parse(JSON.stringify(await backup(src, NOW)));
  b.vapid.privateJwk.d = other.privateJwk.d; // public=0x04||x||y עדיין "תואם", אבל החתימה תיכשל
  const dst = mem(); const before = await vapid(dst);
  assert.equal((await restore(dst, b, NOW)).error, "bad backup");
  assert.equal((await vapid(dst)).publicKey, before.publicKey);
  assert.equal(dst._m.get("preRestore"), undefined);
  // וגם צורות פגומות: JWK חסר, crv אחר, d קצר
  for (const bad of [{ publicKey: "k", privateJwk: {} },
    { ...b.vapid, privateJwk: { ...b.vapid.privateJwk, crv: "P-384" } },
    { ...b.vapid, privateJwk: { ...b.vapid.privateJwk, d: b64u(new Uint8Array(16)) } }])
    assert.equal((await restore(dst, { kind: "push-backup", vapid: bad, subs: [] }, NOW)).error, "bad backup");
});

test("restore filters non-allowlist/port/credential endpoints and keeps a pre-restore snapshot", async () => {
  const src = mem(); await upsert(src, body(1), NOW, "ip");
  const b = await backup(src, NOW);
  b.subs.push(subRec("evil", { endpoint: "https://evil.example/relay" }));
  b.subs.push(subRec("port", { endpoint: "https://fcm.googleapis.com:8443/x" }));
  b.subs.push(subRec("cred", { endpoint: "https://user:pass@fcm.googleapis.com/x" }));
  b.subs.push(null, "junk", subRec("badkeys", { keys: { p256dh: "AA", auth } }),
    subRec("badloc", { lat: 999 }));
  const dst = mem();
  await upsert(dst, { ...body(2), places: [{ n: "בית", lat: 31.7683, lon: 35.2137 }] }, NOW, "ip");
  const dstVapid = await vapid(dst);
  const r = await restore(dst, JSON.parse(JSON.stringify(b)), NOW);
  assert.equal(r.ok, true); assert.equal(r.added, 1); assert.equal(r.rejected, 7);
  const pre = dst._m.get("preRestore");
  assert.ok(pre && pre.at === NOW && pre.vapid.publicKey === dstVapid.publicKey, "גיבוי-לפני עם המפתחות הקודמים");
  assert.equal(pre.subs.length, 1);
  assert.equal(pre.subs[0].places, undefined, "מקומות שמורים לא מוכפלים ל-preRestore (כמו בגיבוי שיוצא)");
  const endpoints = [...dst._m.values()].filter(v => v && v.endpoint).map(v => v.endpoint);
  assert.ok(endpoints.some(e => e.endsWith("/2")), "מנוי קיים לא נמחק");
  assert.ok(!endpoints.some(e => /evil|:8443|user:pass/.test(e)));
  // שחזור חוזר של אותו קובץ: לא מכפיל, נספר כ-skipped
  const r2 = await restore(dst, JSON.parse(JSON.stringify(b)), NOW);
  assert.equal(r2.added, 0); assert.equal(r2.skipped, 1);
});

test("registration clean() also rejects port/credentials (finding 53 partial)", () => {
  for (const endpoint of ["https://fcm.googleapis.com:8443/x", "https://u:p@fcm.googleapis.com/x", "http://fcm.googleapis.com/x"])
    assert.equal(clean({ ...body(1), sub: { endpoint, keys: { p256dh, auth } } }, NOW).error, "bad endpoint", endpoint);
  assert.ok(!clean(body(1), NOW).error);
  // :443 מפורש מנורמל על ידי URL ל-port ריק ועובר. זה לא "explicit port
  // נדחה" באופן גורף; נרמול ה-endpoint הנשמר היה משנה זהות מנוי (follow-up).
  assert.ok(!clean({ ...body(1), sub: { endpoint: "https://fcm.googleapis.com:443/x", keys: { p256dh, auth } } }, NOW).error,
    ":443 מנורמל ועובר (מתועד כ-follow-up, לא תוקן כאן)");
});

test("restore never exceeds 300 subs total, existing ones count", async () => {
  const src = mem(); await upsert(src, body(1), NOW, "ip");
  const b = await backup(src, NOW);
  b.subs = Array.from({ length: 400 }, (_, i) => subRec("r" + i));
  const dst = mem();
  const r = await restore(dst, JSON.parse(JSON.stringify(b)), NOW);
  assert.equal(r.ok, true); assert.equal(r.added, 300); assert.equal(r.rejected, 100);
  assert.equal([...dst._m.keys()].filter(k => k.startsWith("sub:")).length, 300);
  // עם מנויים קיימים התקרה כוללת אותם
  const dst2 = mem(); for (let i = 0; i < 299; i++) await upsert(dst2, body("e" + i), NOW, "ip" + i);
  const b2 = JSON.parse(JSON.stringify(b)); b2.subs = b2.subs.slice(0, 5);
  const r2 = await restore(dst2, b2, NOW);
  assert.equal(r2.added, 1); assert.equal(r2.rejected, 4);
  assert.equal([...dst2._m.keys()].filter(k => k.startsWith("sub:")).length, 300);
});

test("restore keeps multi-location and known history, drops junk and stale rejection state", async () => {
  const src = mem(); await upsert(src, body(1), NOW, "ip");
  const b = await backup(src, NOW);
  const tokenHash = "a".repeat(64);
  b.subs = [subRec("m", { places: [
      { n: "בית<script>\u202e", lat: 31.7683, lon: 35.2137, id: "me" },
      { n: "עבודה", lat: 32, lon: 34.8 }, { n: "אמא", lat: 32.7, lon: 35 }, { n: "רביעי", lat: 32.7, lon: 35 }],
    tokenHash, created: NOW - 1000, pushCount: 7, lastPushAt: NOW - 500, updated: NOW - 100,
    digest: true, flights: ["LY1"], hexes: ["abc123"], zone: "Asia/Jerusalem", ver: "2.30.7",
    meta: { device: "Galaxy<script>", city: "Haifa", evil: "x", at: NOW - 200 },
    lastAlert: { at: NOW - 300, cat: "over", call: "ELY1", extra: "drop" },
    disabledUntil: NOW + 86400000, authStreak: 5, pushError: 401, badStreak: 3, unknownField: "drop" }),
    subRec("badhash", { tokenHash: "not-a-hash" })];
  const dst = mem();
  const r = await restore(dst, JSON.parse(JSON.stringify(b)), NOW);
  assert.equal(r.added, 2);
  const stored = [...dst._m.values()].find(v => v && v.endpoint && v.endpoint.endsWith("/m"));
  assert.equal(stored.places.length, 3, "רב-מיקומים נשמר, עד 3");
  assert.ok(stored.places.every(x => /^p[0-9a-f]+$/.test(x.id)), "מזהי מקומות מחושבים מחדש");
  assert.ok(!/[<>\u202e]/.test(stored.places[0].n));
  assert.equal(stored.tokenHash, tokenHash);
  assert.equal(stored.pushCount, 7); assert.equal(stored.created, NOW - 1000); assert.equal(stored.updated, NOW - 100);
  assert.equal(stored.digest, true); assert.deepEqual(stored.flights, ["LY1"]);
  assert.equal(stored.zone, "Asia/Jerusalem"); assert.equal(stored.ver, "2.30.7");
  assert.equal(stored.meta.city, "Haifa"); assert.ok(!/[<>]/.test(stored.meta.device));
  assert.equal(stored.meta.evil, undefined); assert.equal(stored.meta.at, NOW - 200);
  assert.deepEqual(stored.lastAlert, { at: NOW - 300, cat: "over", call: "ELY1" });
  for (const f of ["disabledUntil", "authStreak", "pushError", "badStreak", "unknownField"])
    assert.equal(stored[f], undefined, f + " לא חוזר מהגיבוי");
  const bad = [...dst._m.values()].find(v => v && v.endpoint && v.endpoint.endsWith("/badhash"));
  assert.equal(bad.tokenHash, undefined, "tokenHash פגום נזרק");
});

test("repeat restore of the same file does not overwrite preRestore (review note, medium)", async () => {
  const src = mem(); await upsert(src, body(1), NOW, "ip");
  const b = await backup(src, NOW);
  const dst = mem(); await upsert(dst, body(2), NOW, "ip");
  const dstKey = (await vapid(dst)).publicKey;
  const r1 = await restore(dst, JSON.parse(JSON.stringify(b)), NOW);
  assert.equal(r1.ok, true); assert.equal(r1.preRestoreSaved, true);
  const pre1 = JSON.parse(JSON.stringify(dst._m.get("preRestore")));
  assert.equal(pre1.vapid.publicKey, dstKey);
  // שחזור שני של אותו קובץ, מאוחר יותר: המפתח כבר זהה לנוכחי, אז
  // ה-snapshot המקורי (לפני השחזור הראשון) חייב לשרוד כמו שהוא.
  const r2 = await restore(dst, JSON.parse(JSON.stringify(b)), NOW + 60000);
  assert.equal(r2.ok, true); assert.equal(r2.added, 0); assert.equal(r2.preRestoreSaved, false);
  assert.deepEqual(dst._m.get("preRestore"), pre1, "preRestore לא נדרס במצב שאחרי השחזור הראשון");
  // שחזור עם מפתח שונה כן מחליף snapshot: הוא מתעד את המצב שלפניו.
  const other = mem(); await upsert(other, body(9), NOW, "ip");
  const r3 = await restore(dst, JSON.parse(JSON.stringify(await backup(other, NOW))), NOW + 120000);
  assert.equal(r3.preRestoreSaved, true);
  assert.equal(dst._m.get("preRestore").at, NOW + 120000);
  assert.equal(dst._m.get("preRestore").vapid.publicKey, b.vapid.publicKey);
  // מפתח זהה אבל עוד אין snapshot: שומרים (אין מה לדרוס), וחוזר לא דורס.
  const own = mem(); await upsert(own, body(3), NOW, "ip");
  const ownBackup = await backup(own, NOW);
  const r4 = await restore(own, JSON.parse(JSON.stringify(ownBackup)), NOW + 1000);
  assert.equal(r4.preRestoreSaved, true);
  const ownPre = JSON.parse(JSON.stringify(own._m.get("preRestore")));
  const r5 = await restore(own, JSON.parse(JSON.stringify(ownBackup)), NOW + 2000);
  assert.equal(r5.preRestoreSaved, false);
  assert.deepEqual(own._m.get("preRestore"), ownPre);
});

test("restored history fields are bounded: timestamps in [0, now+5min], counters non-negative", async () => {
  const src = mem(); await upsert(src, body(1), NOW, "ip");
  const b = await backup(src, NOW);
  const FUTURE = NOW + 365 * 86400000;
  b.subs = [
    subRec("wild", { created: FUTURE, updated: FUTURE, pushCount: -5,
      lastPushAt: -1, lastOkPushAt: FUTURE, locAt: -100,
      meta: { device: "X", at: FUTURE }, lastAlert: { at: FUTURE, cat: "over", call: "ELY1" } }),
    subRec("edge", { created: 0, updated: NOW + 300000, pushCount: 0,
      lastPushAt: NOW + 300000, meta: { device: "Y", at: NOW + 300000 },
      lastAlert: { at: 0, cat: "over", call: "ELY2" } }),
    subRec("neg", { created: -5, updated: -5, pushCount: 3.9, meta: { device: "Z", at: -5 } })];
  const dst = mem();
  const r = await restore(dst, JSON.parse(JSON.stringify(b)), NOW);
  assert.equal(r.added, 3);
  const byEnd = n => [...dst._m.values()].find(v => v && v.endpoint && v.endpoint.endsWith("/" + n));
  const wild = byEnd("wild");
  assert.equal(wild.created, undefined, "created עתידי רחוק נזרק");
  assert.equal(wild.updated, NOW, "updated עתידי רחוק לא הופך מנוי לבן-אלמוות");
  assert.equal(wild.pushCount, undefined, "מונה שלילי נזרק");
  assert.equal(wild.lastPushAt, undefined); assert.equal(wild.lastOkPushAt, undefined);
  assert.equal(wild.locAt, undefined, "locAt שלילי נזרק");
  assert.equal(wild.meta.at, NOW, "meta.at מחוץ לטווח נופל לזמן השחזור");
  assert.equal(wild.lastAlert, undefined, "lastAlert עתידי רחוק נזרק");
  const edge = byEnd("edge");
  assert.equal(edge.created, 0); assert.equal(edge.updated, NOW + 300000, "גבול עליון כולל");
  assert.equal(edge.pushCount, 0); assert.equal(edge.lastPushAt, NOW + 300000);
  assert.equal(edge.meta.at, NOW + 300000); assert.equal(edge.lastAlert.at, 0);
  const neg = byEnd("neg");
  assert.equal(neg.created, undefined); assert.equal(neg.updated, NOW);
  assert.equal(neg.pushCount, 3, "מונה נשמר כשלם");
  assert.equal(neg.meta.at, NOW);
});

test("restored privateJwk is stored as a whitelist only {kty,crv,x,y,d}", async () => {
  const src = mem(); await upsert(src, body(1), NOW, "ip");
  const b = JSON.parse(JSON.stringify(await backup(src, NOW)));
  Object.assign(b.vapid.privateJwk, { ext: true, key_ops: ["verify"], kid: "k1", use: "sig", junk: { big: "x".repeat(1000) } });
  const dst = mem();
  const r = await restore(dst, b, NOW);
  assert.equal(r.ok, true, "שדות JWK נוספים לא חוסמים שחזור תקין");
  const stored = dst._m.get("vapid");
  assert.deepEqual(Object.keys(stored.privateJwk).sort(), ["crv", "d", "kty", "x", "y"]);
  assert.equal(stored.privateJwk.d, b.vapid.privateJwk.d);
  assert.equal(stored.publicKey, b.vapid.publicKey);
  // המפתח השמור עדיין חותם (זה מה ש-sendPush עושה איתו)
  const key = await crypto.subtle.importKey("jwk", stored.privateJwk,
    { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  assert.ok((await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, new Uint8Array([1]))).byteLength > 0);
});

test("admin restore messages distinguish network failure from a bad file", async () => {
  const admin = await read("admin.js");
  assert.match(admin, /לא ידוע אם בוצע/, "כשל רשת לא מוצג כ'לא שונה כלום'");
  assert.match(admin, /בדוק את המנויים לפני ניסיון חוזר/);
  assert.match(admin, /j\.error === "bad backup"[^]*לא שונה כלום/, "רק קובץ פגום מבטיח שלא שונה כלום");
  assert.match(admin, /preRestoreSaved === false/, "הודעת הצלחה לא טוענת snapshot חדש כשלא נדרס");
});

// מריצים את קוד ה-worker עצמו, עם Durable Object מדומה (כמו fixes214)
async function loadWorker() {
  let src = await read("worker/src/index.js");
  src = src.replace('import { DurableObject } from "cloudflare:workers";', "class DurableObject { constructor(ctx, env) { this.ctx = ctx; this.env = env; } }")
    .replace('import Anthropic from "@anthropic-ai/sdk";', "class Anthropic {}")
    .replace(/from "\.\.\/\.\.\/lib\//g, `from "${new URL("lib/", root).href}`);
  const dir = await mkdtemp(join(tmpdir(), "sky-worker-f-"));
  const f = join(dir, "worker.mjs");
  await writeFile(f, src);
  return import(pathToFileURL(f).href);
}
const memStorage = seed => { const m = new Map(Object.entries(seed || {}));
  return { map: m, get: async k => m.get(k), put: async (k, v) => m.set(k, v),
    delete: async k => m.delete(k),
    list: async ({ prefix } = {}) => new Map([...m].filter(([k]) => k.startsWith(prefix || ""))),
    getAlarm: async () => null, setAlarm: async () => {} }; };

test("worker readJson: oversize restore body rejected before overwrite, stream stopped early", async () => {
  const W = await loadWorker();
  const storage = memStorage();
  const env = { ADMIN_KEY: "k".repeat(20) };
  const hub = new W.Hub({ storage, blockConcurrencyWhile: fn => fn() }, env);
  env.HUB = { idFromName: () => "hub", get: () => hub };
  const origin = "https://sky-above.shiranc86.workers.dev";
  const go = (path, init) => W.default.fetch(new Request(origin + path,
    { ...init, headers: { Origin: origin, "CF-Connecting-IP": "1.2.3.4", ...(init.headers || {}) } }), env, {});
  const keyBefore = (await (await go("/push/key", {})).json()).key;
  // גוף שחזור ענק (>1MB, עם content-length): נדחה, המפתחות לא זזו
  const huge = JSON.stringify({ kind: "push-backup", pad: "x".repeat(1100000), subs: [] });
  const r = await go("/admin/restore", { method: "POST",
    headers: { Authorization: "Bearer " + env.ADMIN_KEY, "Content-Type": "application/json" }, body: huge });
  assert.equal(r.status, 400);
  assert.equal((await (await go("/push/key", {})).json()).key, keyBefore);
  assert.equal(storage.map.get("preRestore"), undefined);
  // גוף זורם בלי content-length מעל תקרה 4000: הקריאה נעצרת באמצע, לא נבלעת כולה
  let produced = 0, cancelled = false;
  const stream = new ReadableStream({
    pull(c) { produced++; c.enqueue(new TextEncoder().encode("x".repeat(1000))); if (produced >= 100) c.close(); },
    cancel() { cancelled = true; } });
  const r2 = await go("/push/sub", { method: "POST", body: stream, duplex: "half",
    headers: { "Content-Type": "application/json" } });
  assert.equal(r2.status, 400);
  assert.equal((await r2.json()).error, "bad request");
  assert.ok(cancelled && produced < 20, `stream stopped early: produced=${produced} cancelled=${cancelled}`);
  // JSON קטן ותקין עדיין עובר את readJson ומגיע לולידציה (bad endpoint, לא bad request)
  const r3 = await go("/push/sub", { method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sub: { endpoint: "https://evil.example/x", keys: { p256dh, auth } }, lat: 32, lon: 34.8, alerts: ["over"] }) });
  assert.equal(r3.status, 400);
  assert.equal((await r3.json()).error, "bad endpoint");
});

test("version 2.31.3, changelog HE/EN, 2.31.2 moved to head of lazy OLD_NEWS", async () => {
  const cl = await read("changelog.js"), more = await read("more.js");
  assert.match(cl, /APP_VERSION = "2\.43\.0"/);
  assert.match(cl, /version: "2\.43\.0"[^}]*he: \[[^\]]*תיקונים: התראות, לילה וקבוצות[^\]]*\], en: \[[^\]]*Fixes: alerts, night and groups[^\]]*\]/);
  assert.match(more, /OLD_NEWS = \[\{"version": "2\.41\.0"[^}]*\},\{"version": "2\.40\.0"[^}]*\},\{"version": "2\.39\.7"[^}]*\},\{"version": "2\.39\.3"[^}]*\},\{"version": "2\.39\.2"[^}]*קול עברית[^}]*Hebrew\/Arabic[^}]*\},\{"version": "2\.39\.1"[^}]*קול עברי[^}]*Hebrew voice[^}]*\},\{"version": "2\.39\.0"[^}]*כיול מצפן[^}]*Compass calibration[^}]*\},\{"version": "2\.38\.0"[^}]*לוח שמיים[^}]*Sky board[^}]*\},\{"version": "2\.37\.1"[^}]*עברית[^}]*Hebrew[^}]*\},\{"version": "2\.37\.0"[^}]*חלון[^}]*Window[^}]*\},\{"version": "2\.36\.0"[^}]*צרפתית[^}]*French[^}]*\},\{"version": "2\.35\.0"[^}]*מעליי[^}]*Overhead[^}]*\},\{"version": "2\.34\.1"[^}]*קול מגדל[^}]*tower radio[^}]*\},\{"version": "2\.34\.0"[^}]*שעות שקט[^}]*quiet hours[^}]*\},\{"version": "2\.33\.0"[^}]*\},\{"version": "2\.32\.0"[^}]*\},\{"version": "2\.31\.3"[^}]*מסך סגור[^}]*Closed-screen/);
});
