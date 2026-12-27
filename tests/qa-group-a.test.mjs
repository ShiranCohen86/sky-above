// קבוצה A (סריקה 2026-12-20 ערב): ממצאים 1,5,6,7,8,9,10,11,13,17 + רעיונות 2,3,6.
// טסטים התנהגותיים, לא רק regex.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import { pick } from "../lib/alerts.mjs";
import { spendGlobal } from "../lib/budget.mjs";
import { handleApi } from "../lib/api.mjs";
import { GET as fallbackGET } from "../api/planes.mjs";
import { clearPlanesCache } from "../lib/flights.mjs";
import { cleanPlaces, locsOf, placeActive, remove, flushTests, run, healthOf, PRE_RESTORE_TTL } from "../lib/pushhub.mjs";
import { b64u } from "../lib/webpush.mjs";

const ME = [32.0853, 34.7818];
const mem = (seed = {}) => {
  const m = new Map(Object.entries(seed));
  return { map: m, get: async k => m.get(k), put: async (k, v) => { m.set(k, v); },
    delete: async k => m.delete(k),
    list: async ({ prefix }) => new Map([...m].filter(([k]) => k.startsWith(prefix))) };
};
const p256dh = b64u(Uint8Array.from({ length: 65 }, (_, i) => (i === 0 ? 4 : i)));
const auth = b64u(new Uint8Array(16).fill(7));

// --- ממצא 1: "מעליי" לא נבלע בקטגוריה עם רדיוס קטן ---
test("1: fighter at CPA 2.5km with near=2 still alerts as over (3km)", () => {
  const f16 = { hex: "abc123", flight: "IAF1", t: "F16", lat: ME[0] + 0.2,
    lon: ME[1] + 2.5 / (111.32 * Math.cos(ME[0] * Math.PI / 180)),
    track: 180, gs: 400, alt_baro: 10000, seen_pos: 1 };
  const base = { lat: ME[0], lon: ME[1], lead: 3, near: 2, lang: "he", flights: [], hexes: [] };
  const out = pick({ ...base, alerts: ["fighter", "over"] }, [f16], () => 0);
  assert.equal(out.length, 1, "overhead alert must not be swallowed");
  assert.equal(out[0].cat, "over");
  assert.equal(pick({ ...base, alerts: ["fighter"] }, [f16], () => 0).length, 0,
    "without over, near=2 correctly stays silent at CPA 2.5");
  const wide = pick({ ...base, near: 5, alerts: ["fighter", "over"] }, [f16], () => 0);
  assert.equal(wide[0].cat, "fighter", "priority preserved when fighter itself is due");
});

// --- ממצא 5: preRestore תפוגה + מחיקה עם המשתמש ---
test("5: remove() scrubs the user from preRestore; TTL constant is 7 days", async () => {
  assert.equal(PRE_RESTORE_TTL, 7 * 86400000);
  const ep = "https://fcm.googleapis.com/fcm/send/gone";
  const s = mem({ preRestore: { at: Date.now(), vapid: { publicKey: "x" },
    subs: [{ endpoint: ep }, { endpoint: "https://fcm.googleapis.com/fcm/send/stay" }] } });
  await remove(s, ep, undefined);
  assert.deepEqual((await s.get("preRestore")).subs.map(x => x.endpoint),
    ["https://fcm.googleapis.com/fcm/send/stay"]);
  const s2 = mem({ preRestore: { at: Date.now(), vapid: {}, subs: [{ endpoint: ep }] } });
  await remove(s2, ep, undefined);
  assert.equal(await s2.get("preRestore"), undefined, "empty snapshot deleted");
});

// --- ממצאים 7/13/17: תקציב גלובלי ב-DO ---
test("7/13/17: spendGlobal caps across callers, atomically, per window", async () => {
  const s = mem(), now = 1_700_000_000_000;
  assert.equal(await spendGlobal(s, [["fb-min", 1, 2, 60000]], now), true);
  assert.equal(await spendGlobal(s, [["fb-min", 1, 2, 60000]], now), true);
  assert.equal(await spendGlobal(s, [["fb-min", 1, 2, 60000]], now), false, "third caller capped");
  assert.equal(await spendGlobal(s, [["fb-min", 1, 2, 60000]], now + 61000), true, "window resets");
  // אטומי: דחייה על תקרה אחת לא שורפת את השנייה
  const s2 = mem();
  assert.equal(await spendGlobal(s2, [["a", 5, 5, 60000], ["b", 1, 1, 60000]], now), true);
  assert.equal(await spendGlobal(s2, [["a", 1, 5, 60000], ["b", 1, 1, 60000]], now), false);
  assert.equal(await spendGlobal(s2, [["d", 1, 5, 60000], ["b", 1, 1, 60000]], now), false);
  assert.equal(await spendGlobal(s2, [["d", 5, 5, 60000]], now), true, "d not charged on rejected request");
  // מקביליות: 10 קריאות בו-זמנית, תקרה 3
  const s3 = mem();
  const rs = await Promise.all(Array.from({ length: 10 },
    () => spendGlobal(s3, [["c", 1, 3, 60000]], now)));
  assert.equal(rs.filter(Boolean).length, 3);
});

test("7: public API fallback is gated globally; closed gate never calls Vercel", async () => {
  clearPlanesCache();
  const calls = [];
  const fetcher = async url => {
    calls.push(String(url));
    if (String(url).includes("adsb.fi")) return { ok: false, status: 503, headers: { get: () => null }, json: async () => ({}), text: async () => "" };
    return { ok: true, status: 200, headers: { get: () => null },
      json: async () => ({ sources: ["adsb.fi"], ac: [{ hex: "abc123", lat: 32, lon: 34.8, alt_baro: 1000, gs: 100, track: 0, seen_pos: 1 }], now: Date.now(), calls: 1, fiCalls: 1, lolCalls: 0 }),
      text: async () => "" };
  };
  const req = ip => new Request("https://sky-above.shiranc86.workers.dev/api/planes?lat=32.05&lon=34.80",
    { headers: { "cf-connecting-ip": ip, origin: "https://sky-above.shiranc86.workers.dev" } });
  const env = { PLANES_API: "https://fallback.example/api/planes" };
  const closed = await handleApi(req("10.9.0.1"), env, { cache: null, fetcher, spend: async () => false });
  assert.equal(closed.status, 502);
  assert.ok(!calls.some(u => u.includes("fallback.example")), "fallback not burned when gate closed");
  clearPlanesCache(); calls.length = 0;
  const open = await handleApi(req("10.9.0.2"), env, { cache: null, fetcher, spend: async () => true });
  assert.equal(open.status, 200);
  assert.ok(calls.some(u => u.includes("fallback.example")), "fallback used when gate open");
  clearPlanesCache();
});

test("7: fallback gate is not burned when direct source is healthy or no fallback set", async () => {
  const req = (lat, ip) => new Request(`https://sky-above.shiranc86.workers.dev/api/planes?lat=${lat}&lon=34.80`,
    { headers: { "cf-connecting-ip": ip, origin: "https://sky-above.shiranc86.workers.dev" } });
  let spends = 0; const spendBuckets = [];
  const spend = async buckets => { spends++; spendBuckets.push(...buckets.map(b => b[0])); return true; };
  // fi ישיר תקין: אין missing, אז ה-gate לא נבדק ולא שורף תקציב גלובלי
  clearPlanesCache();
  const healthy = async () => ({ ok: true, status: 200, headers: { get: () => null },
    json: async () => ({ ac: [{ hex: "abc123", lat: 32, lon: 34.8, alt_baro: 1000, gs: 100, track: 0, seen_pos: 1 }] }),
    text: async () => "" });
  const ok = await handleApi(req("31.55", "10.9.1.1"),
    { PLANES_API: "https://fallback.example/api/planes" }, { cache: null, fetcher: healthy, spend });
  assert.equal(ok.status, 200);
  assert.equal(spends, 0, "gate not burned on healthy direct source");
  // fi נפל ואין כתובת fallback: שער ה-fallback לא נשרף; רק הצלת lol מתוקצבת נבדקת
  clearPlanesCache();
  const dead = async () => ({ ok: false, status: 503, headers: { get: () => null },
    json: async () => ({}), text: async () => "" });
  const down = await handleApi(req("30.55", "10.9.1.2"), {}, { cache: null, fetcher: dead, spend });
  assert.equal(down.status, 502);
  assert.equal(spends, 1, "only the budgeted lol-rescue gate is spent");
  assert.deepEqual(spendBuckets, ["lol-rescue-min", "lol-rescue-day"], "fallback buckets not burned when no fallback configured");
  clearPlanesCache();
});

test("api/planes: invalid lat/lon rejected before IP/global buckets are burned", async () => {
  const ip = "10.9.9.9";
  // 200 בקשות פגומות (מעל תקרת IP=60 וגלובלי=90) לשני הנתיבים, מאותה כתובת
  for (let i = 0; i < 200; i++) {
    const q = i % 3 === 0 ? "lat=999&lon=34.8" : i % 3 === 1 ? "lon=34.8" : "lat=%20&lon=34.8";
    const a = await handleApi(new Request(`https://sky-above.shiranc86.workers.dev/api/planes?${q}`,
      { headers: { "cf-connecting-ip": ip } }), {}, { cache: null, fetcher: async () => { throw new Error("must not fetch"); } });
    assert.equal(a.status, 400);
    const b = await fallbackGET(new Request(`https://fallback.example/api/planes?${q}`,
      { headers: { "x-real-ip": ip } }));
    assert.equal(b.status, 400);
  }
  // בקשה תקינה מאותה כתובת עדיין עוברת: הדליים לא נשרפו על זבל
  clearPlanesCache();
  const fetcher = async () => ({ ok: true, status: 200, headers: { get: () => null },
    json: async () => ({ ac: [] }), text: async () => "" });
  const ok = await handleApi(new Request("https://sky-above.shiranc86.workers.dev/api/planes?lat=29.55&lon=34.80",
    { headers: { "cf-connecting-ip": ip } }), {}, { cache: null, fetcher });
  assert.equal(ok.status, 200, "valid request not rate-limited by earlier invalid ones");
  clearPlanesCache();
  const realFetch = globalThis.fetch;
  globalThis.fetch = fetcher;
  try {
    const fb = await fallbackGET(new Request("https://fallback.example/api/planes?lat=28.55&lon=34.80",
      { headers: { "x-real-ip": ip } }));
    assert.equal(fb.status, 200, "fallback endpoint bucket intact after invalid flood");
  } finally { globalThis.fetch = realFetch; clearPlanesCache(); }
});

// --- ממצא 10: שלב מתוזמן של טיסה במעקב לא נמחק בשעות שקט ---
test("10: queued flight stage survives quiet hours; regular stage still blocked", async () => {
  const now = Date.parse("2026-12-20T00:30:00Z"); // 02:30 ישראל, שקט 23-7
  const sub = { endpoint: "https://fcm.googleapis.com/fcm/send/x", keys: { p256dh, auth },
    lat: 32, lon: 34.8, alerts: ["over"], flights: ["ELY1"], lead: 3, near: 5, lang: "he",
    quiet: true, quietFrom: 23, quietTo: 7, tz: 120, updated: now };
  const mk = cat => mem({ "sub:q1": sub,
    "q:q1:abc123:t60": { at: now - 1000, cat, call: "ELY1", lat: 32, lon: 34.8, locId: "me",
      p: { title: "t", body: "b", hex: "abc123", ctx: { cat } } },
    "pos:abc123": { lat: 32, lon: 34.8, at: now } });
  let sends = 0;
  await flushTests(mk("flight"), async () => { sends++; return 201; }, now);
  assert.equal(sends, 1, "followed flight stage delivered in quiet hours");
  sends = 0;
  const s2 = mk("over");
  await flushTests(s2, async () => { sends++; return 201; }, now);
  assert.equal(sends, 0, "regular stage still blocked in quiet hours");
  assert.equal(await s2.get("q:q1:abc123:t60"), undefined);
});

// --- ממצא 11: scanInterval כן בקנה מידה ---
test("11: health reports slowed when scan interval exceeds a minute", () => {
  const now = Date.now();
  const h = healthOf({ lastRunAt: now, lastOkFetchAt: now, live: 5, subs: 5, scanState: "ok",
    scanIntervalMin: 3, groups: 120, scanned: 50, pushOk: 1, pushErr: { bad: 0 } }, now);
  assert.equal(h.scanIntervalMin, 3);
  assert.equal(h.groups, 120);
  assert.equal(h.scanned, 50);
  assert.equal(h.degraded, true, "slow scan is degraded, not green");
});

test("11: run() with many groups reports interval > 1", async () => {
  const now = Date.parse("2026-12-20T10:00:00Z");
  const seed = {};
  for (let i = 0; i < 60; i++) seed["sub:g" + i] = {
    endpoint: `https://fcm.googleapis.com/fcm/send/g${i}`, keys: { p256dh, auth },
    lat: 29 + i * 0.31, lon: 34.8, alerts: ["over"], lead: 3, near: 5, lang: "he",
    quiet: false, updated: now };
  const s = mem(seed);
  const r = await run(s, async () => [], async () => 201, now, null, null, 10000);
  assert.ok(r.groups >= 55, `groups=${r.groups}`);
  assert.ok(r.scanIntervalMin > 1, `interval=${r.scanIntervalMin}`);
  assert.equal(r.scanState, "slowed");
});

// --- רעיון 6: שעות פעילות למקום שמור (שרת) ---
test("idea6: cleanPlaces keeps valid hours, locsOf filters by local hour", () => {
  const [p] = cleanPlaces([{ n: "School", lat: 32, lon: 34.8, h0: 7, h1: 14 }]);
  assert.deepEqual([p.h0, p.h1], [7, 14]);
  const [bad] = cleanPlaces([{ n: "Home", lat: 32, lon: 34.8, h0: 7, h1: 7 }]);
  assert.equal(bad.h0, undefined, "equal hours = all day, not stored");
  assert.equal(placeActive({ h0: 22, h1: 6 }, 23), true, "crosses midnight");
  assert.equal(placeActive({ h0: 22, h1: 6 }, 12), false);
  const sub = { lat: 32, lon: 34.8, tz: 120, places: [{ id: "p1", n: "School", lat: 32.1, lon: 34.8, h0: 7, h1: 14 }] };
  const morning = Date.parse("2026-12-20T06:00:00Z"); // 08:00 ישראל
  const evening = Date.parse("2026-12-20T18:00:00Z"); // 20:00 ישראל
  assert.equal(locsOf(sub, morning).length, 2);
  assert.equal(locsOf(sub, evening).length, 1, "place inactive in the evening");
});

// --- רעיונות 2/3: אבחון וסימולטור (לוגיקה ב-ideas.js) ---
async function ideasLogic() {
  const src = await readFile(new URL("../ideas.js", import.meta.url), "utf8");
  const cut = src.slice(src.indexOf("// סימולטור הגדרות"), src.indexOf("  // ---------- אבחון"));
  const sandbox = { window: {} };
  vm.runInNewContext(cut, sandbox);
  return sandbox.window;
}
test("idea3: simulator counts alerts and quiet blocks, no daily cap", async () => {
  const { simulatePasses } = await ideasLogic();
  const passes = [
    { day: "d1", hour: 10, cats: ["fighter", "over"], km: 2.5 },
    { day: "d1", hour: 2, cats: ["fighter"], km: 1.5 },
    { day: "d1", hour: 2, cats: ["sos"], km: 20 },
    { day: "d1", hour: 10, cats: ["narrow"], km: 3 },
    ...Array.from({ length: 25 }, () => ({ day: "d2", hour: 10, cats: ["wide"], km: 1.5 }))
  ];
  const r = simulatePasses(passes, { alerts: ["fighter", "over", "sos", "wide"], near: 2,
    quiet: true, quietFrom: 23, quietTo: 7 });
  assert.equal(r.n, 1 + 1 + 25, "over expands radius, sos passes quiet, no daily cap");
  assert.equal(r.quietBlocked, 1);
  assert.equal(r.capped, undefined);
});
test("idea2: diagnosis lists reasons in severity order, empty when healthy", async () => {
  const { alertDiag } = await ideasLogic();
  assert.deepEqual([...alertDiag({ hasLoc: true, hasCats: true, pushLive: true })], []);
  assert.deepEqual([...alertDiag({ hasLoc: false, hasCats: false, quietNow: true, pushDenied: true, dataStale: true })],
    ["noLoc", "noCats", "quiet", "pushDenied", "dataStale"]);
});

// --- ממצאים 8/9: לקוח (התנהגות דרך חילוץ פונקציות מ-app.js) ---
test("8: fetchLive age is the oldest cell and stale if any cell is stale", async () => {
  const app = await readFile(new URL("../app.js", import.meta.url), "utf8");
  const src = app.slice(app.indexOf("async function fetchLive"), app.indexOf("\n}\n", app.indexOf("async function fetchLive")) + 3);
  const sandbox = { API_URL: "https://x/api", DEMO: false, S: { me: [32, 34.8] }, me: [32, 34.8],
    alertLocs: () => [{ id: "me", ll: [32, 34.8] }, { id: "p1", ll: [33, 35] }],
    fetchServer: async la => la > 32.5
      ? { ac: [{ hex: "abc123", seen_pos: 1, _age: 90, _stale: true }], now: 1, partial: false, stale: true, age: 90 }
      : { ac: [{ hex: "abc123", seen_pos: 1, _age: 0, _stale: false }], now: 2, partial: false, stale: false, age: 0 } };
  const res = await vm.runInNewContext(src + "\nfetchLive;", sandbox)(undefined);
  assert.equal(res.age, 90, "oldest cell age, not minimum");
  assert.equal(res.stale, true, "one stale cell marks the batch stale");
  assert.equal(res.ac[0]._age, 0, "freshest report of the same plane wins");
});
test("9: client quiet hours require SOS to be selected", async () => {
  const app = await readFile(new URL("../app.js", import.meta.url), "utf8");
  assert.match(app, /quietNow && !p\.followed && !\(p\.sos && S\.alerts\.includes\("sos"\)\)/);
});

// --- ממצא 6: גיבוי מוצפן + ignore ---
test("6: backup encryption round-trips and wrong password fails", async () => {
  const src = await readFile(new URL("../admin.js", import.meta.url), "utf8");
  const cut = src.slice(src.indexOf("const b64 ="), src.indexOf('$("backup")'));
  const sandbox = { key: "admin-secret-123", crypto, TextEncoder, TextDecoder, btoa, atob };
  const { encryptBackup, decryptBackup, b64 } = vm.runInNewContext(cut + "\n({ encryptBackup, decryptBackup, b64 });", sandbox);
  const plain = JSON.stringify({ kind: "push-backup", vapid: { privateJwk: { d: "secret" } }, subs: [{ lat: 32 }] });
  const sealed = await encryptBackup(plain);
  assert.ok(!sealed.includes("secret"), "no plaintext key material in file");
  assert.equal((await decryptBackup(sealed)).plain, plain);
  // b64 בצאנקים: גבולות 32K ומעבר להם זהים ל-Buffer, בלי RangeError
  for (const n of [0, 1, 32767, 32768, 32769, 200001]) {
    const bytes = Uint8Array.from({ length: n }, (_, i) => (i * 37 + 11) % 256);
    assert.equal(b64(bytes), Buffer.from(bytes).toString("base64"), `b64 at ${n} bytes`);
    assert.equal(b64(bytes.buffer), Buffer.from(bytes).toString("base64"), `b64 ArrayBuffer at ${n}`);
  }
  // גיבוי גדול (~1.5MB, אלפי מנויים): הצפנה+פענוח מלאים, לא קורס ב-spread
  const big = JSON.stringify({ kind: "push-backup", vapid: { privateJwk: { d: "secret" } },
    subs: Array.from({ length: 8000 }, (_, i) => ({ endpoint: "https://fcm.googleapis.com/fcm/send/" + i,
      lat: 32 + i / 10000, lon: 34.8, pad: "x".repeat(120) })) });
  assert.ok(big.length > 1000000, `big backup fixture ${big.length} bytes`);
  const bigSealed = await encryptBackup(big);
  assert.equal((await decryptBackup(bigSealed)).plain, big, "large backup round-trips");
  sandbox.key = "wrong";
  await assert.rejects(decryptBackup(sealed));
  assert.equal((await decryptBackup(plain)).encrypted, false, "legacy plain backup still readable");
});
test("6: backup files ignored by git, assets and vercel", async () => {
  for (const f of [".gitignore", ".assetsignore", ".vercelignore"]) {
    const t = await readFile(new URL("../" + f, import.meta.url), "utf8");
    assert.ok(t.includes("*backup*.json"), f);
  }
});

// --- he/en שוויון לטקסטי הרעיונות ---
test("ideas 2/3/6 texts exist in Hebrew and English", async () => {
  const src = await readFile(new URL("../ideas.js", import.meta.url), "utf8");
  for (const k of ["placeHours", "diagTitle", "diagOk", "diag_noLoc", "diag_quiet", "diag_pushDenied",
    "diag_dataStale", "diag_placeInactive", "simTitle", "simNone", "simResult"])
    assert.equal(src.split(k + ":").length - 1, 2, k + " in both languages");
});
