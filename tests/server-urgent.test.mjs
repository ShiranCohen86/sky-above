// תקציב מקורות, מגבלת הקריאות של Cloudflare,
// מינויים מזויפים, והצפה של adsb.fi.
import "./open-sources.mjs";
import { createECDH } from "node:crypto";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { upsert, run, groupOf, groupCap, pacingFor, SOURCE_DAILY, CALL_BUDGET, welcome, WELCOME } from "../lib/pushhub.mjs";
import { b64u } from "../lib/webpush.mjs";
import { fromSource, retryAfterMs, coolingUntil } from "../lib/flights.mjs";

const NOW = Date.UTC(2026, 11, 19, 12, 0);
const p256dh = createECDH("prime256v1").generateKeys("base64url"); // מפתח חדש בכל הרצה, כמו של דפדפן
const auth = b64u(new Uint8Array(16).fill(7));
const body = n => ({ sub: { endpoint: `https://fcm.googleapis.com/fcm/send/${n}`, keys: { p256dh, auth } }, lat: 32, lon: 34.8, alerts: ["over"], lead: 3, near: 5, lang: "he", quiet: false });
const sub = (lat, lon) => ({ endpoint: "https://fcm.googleapis.com/fcm/send/x", keys: { p256dh, auth }, lat, lon, alerts: ["over"], lead: 3, near: 5, lang: "he", quiet: false, updated: NOW });
function memStorage(seed = {}) {
  const m = new Map(Object.entries(seed));
  return { map: m, get: async k => m.get(k), put: async (k, v) => { m.set(k, v); }, delete: async k => m.delete(k),
    list: async ({ prefix }) => new Map([...m].filter(([k]) => k.startsWith(prefix)).sort(([a], [b]) => (a < b ? -1 : 1))) };
}

test("Source budget: nearby subscribers share one fetch", async () => {
  // תל אביב, רמת גן ופתח תקווה: תא אחד, משיכה אחת
  assert.equal(groupOf(32.08, 34.78), groupOf(32.07, 34.82));
  assert.equal(groupOf(32.08, 34.78), groupOf(32.09, 34.89));
  const s = memStorage({ "sub:a": sub(32.08, 34.78), "sub:b": sub(32.07, 34.82), "sub:c": sub(32.09, 34.89) });
  let fetches = 0;
  const r = await run(s, async () => { fetches++; return []; }, async () => 201, NOW);
  assert.equal(fetches, 1);
  assert.equal(r.groups, 1);
  assert.equal(r.fiCalls, 1); // fi לקבוצה המשותפת
  assert.equal(r.upstream, 1); // קריאת lol אחת של סלוט ההעשרה, נספרת כנה
});

test("Source budget: a flight's route is kept between runs", async () => {
  const plane = [{ hex: "abc123", flight: "ELY1", t: "B738", lat: 32, lon: 34.8, alt_baro: 10000, gs: 0, track: 0 }];
  const s = memStorage({ "sub:a": sub(32, 34.8) });
  let routes = 0;
  const fetchRoute = async () => { routes++; return { from: "TLV", to: "LHR" }; };
  await run(s, async () => plane, async () => 201, NOW, fetchRoute);
  assert.equal(routes, 1);
  assert.ok(s.map.get("rt:ELY1"));
  // מנוי שני שתי דקות אחר כך: אותה טיסה, בלי לשאול שוב על המסלול,
  // והמסלול (adsbdb) לא נספר בתקציב ה-lol
  await s.put("sub:b", { ...sub(32, 34.8), endpoint: "https://fcm.googleapis.com/fcm/send/y" });
  const r2 = await run(s, async () => plane, async () => 201, NOW + 120000, fetchRoute);
  assert.equal(routes, 1);
  assert.equal(r2.upstream, 1); // רק סלוט ה-lol של הדקה, לא המסלול
});

test("Source budget: fi scans every group every minute, lol is paced by the daily budget", async () => {
  const fresh = memStorage();
  // בצהריים 900 lol על 720 דקות = סלוט כל 0.8 דקות, אז יש סלוט בדקה הזו;
  // תקציב lol שנגמר = אין סלוט, אבל סריקת ה-fi לא עוצרת
  assert.equal(await groupCap(fresh, NOW), 1);
  const pacing = pacingFor({ used: 0, daily: SOURCE_DAILY, now: NOW });
  assert.ok(Math.abs(pacing.slotIntervalMin - 0.8) < 0.01, `slot=${pacing.slotIntervalMin}`);
  const busy = memStorage({ metrics: { day: "2026-12-19", vercel: SOURCE_DAILY } }); // שם ישן של המונה, לפני המעבר
  assert.equal(await groupCap(busy, NOW), 0);
  // כל הקבוצות נסרקות fi באותה דקה; רק אחת מקבלת העשרת lol
  const s = memStorage({ "sub:a": sub(32, 34.8), "sub:b": sub(31, 35), "sub:c": sub(33, 35.5) });
  const seen = [];
  const r = await run(s, async (la, lo, want) => { seen.push({ g: la + "," + lo, sources: want.sources }); return []; },
    async () => 201, NOW);
  assert.equal(seen.length, 3, "every group scanned this minute");
  assert.ok(seen.every(x => x.sources.includes("adsb.fi")));
  assert.equal(seen.filter(x => x.sources.includes("adsb.lol")).length, 1, "one lol enrichment slot");
  assert.equal(r.scanState, "ok");
  assert.equal(r.scanIntervalMin, 1);
  // groupCap מפורש (טסטים/הגבלה ידנית) עדיין מגביל ומסובב הוגן
  const s2 = memStorage({ "sub:a": sub(32, 34.8), "sub:b": sub(31, 35), "sub:c": sub(33, 35.5) });
  const seen2 = [];
  const r2 = await run(s2, async (la, lo) => { seen2.push(la + "," + lo); return []; }, async () => 201, NOW, null, 45, { groupCap: 1 });
  assert.equal(seen2.length, 1);
  assert.equal(r2.capHit, true);
  assert.equal(r2.more, false);
  const r3 = await run(s2, async (la, lo) => { seen2.push(la + "," + lo); return []; }, async () => 201, NOW + 60000, null, 45, { groupCap: 1 });
  assert.equal(new Set(seen2).size, 2);
  assert.equal(r3.capHit, true);
});

test("Cloudflare call limit: a run stays under 50 calls and the next one picks up where it stopped", async () => {
  assert.ok(CALL_BUDGET < 50);
  const seed = {};
  for (let i = 0; i < 6; i++) seed["sub:" + i] = { ...sub(29.5 + i, 34.8), endpoint: "https://fcm.googleapis.com/fcm/send/" + i };
  const s = memStorage(seed);
  const seen = [];
  const fp = async (la, lo) => { seen.push(la + "," + lo); return []; };
  // תקציב שמספיק לשתי קבוצות בכל קריאה (fi+fallback=2, העשרה=3, + רזרבת שליחה)
  let r = await run(s, fp, async () => 201, NOW, null, 6, { groupCap: 99 });
  assert.equal(r.more, true);
  assert.ok(r.calls <= 6);
  // המשכים כמו ב-Worker (עד 4 באותה דקה), כל אחד בתקציב קריאות חדש
  for (let i = 1; i <= 4 && r.more; i++) {
    r = await run(s, fp, async () => 201, NOW + i * 1000, null, 6, { cont: true, groupCap: 99 });
    assert.ok(r.calls <= 6);
  }
  assert.equal(new Set(seen).size, 6); // כל הקבוצות נבדקו, בלי לחזור על אותה קבוצה
  assert.equal(r.more, false);
});

test("Cloudflare call limit: the worker continues a stopped scan in a fresh call", async () => {
  const w = await readFile(new URL("../worker/src/index.js", import.meta.url), "utf8");
  assert.match(w, /scanMore/);
  assert.match(w, /cont: true/);
  assert.match(w, /env\.CALL_BUDGET/);
});

test("fake subscriptions: a push service that rejects the endpoint keeps it out", async () => {
  const s = memStorage();
  for (const st of [400, 403, 404, 410]) {
    const r = await upsert(s, body("fake" + st), NOW, "ip" + st, async () => st);
    assert.equal(r.error, "bad endpoint", String(st));
  }
  assert.equal((await s.list({ prefix: "sub:" })).size, 0);
  // מכשיר אמיתי, או שירות פוש שלא ענה רגע: נרשם
  assert.equal((await upsert(s, body("real"), NOW, "ipA", async () => 201)).ok, true);
  assert.equal((await upsert(s, body("slow"), NOW, "ipB", async () => { throw new Error("timeout"); })).ok, true);
  // עדכון של מינוי קיים לא שולח שוב
  let again = 0;
  assert.equal((await upsert(s, body("real"), NOW, "ipA", async () => { again++; return 201; })).ok, true);
  assert.equal(again, 0);
});

test("fake subscriptions: the check is a friendly 'alerts are on' notification in the user's language", async () => {
  const s = memStorage();
  const got = [];
  const v = welcome(s, async (subx, payload) => { got.push([subx.lang, payload.title]); return 201; });
  await v({ lang: "en" });
  await v({ lang: "he" });
  assert.deepEqual(got, [["en", WELCOME.en.title], ["he", WELCOME.he.title]]);
  assert.equal(WELCOME.he.hex, ""); // לא נכנס להיסטוריית המטוסים
  const w = await readFile(new URL("../worker/src/index.js", import.meta.url), "utf8");
  assert.match(w, /welcome\(this\.ctx\.storage, sendPush\)/);
});

test("adsb.fi flood: a source that answers 429 rests before we ask again", async () => {
  assert.equal(retryAfterMs("20"), 20000);
  assert.equal(retryAfterMs(""), 30000);
  assert.equal(retryAfterMs("9999"), 300000);
  const src = { name: "test-src", url: () => "https://example.invalid/x" };
  let calls = 0;
  const f429 = async () => { calls++; return { ok: false, status: 429, headers: { get: () => "20" }, text: async () => "slow down" }; };
  await assert.rejects(fromSource(src, 32, 34.8, f429, NOW), /429/);
  assert.equal(coolingUntil("test-src"), NOW + 20000);
  await assert.rejects(fromSource(src, 32, 34.8, f429, NOW + 5000), /cooling/);
  assert.equal(calls, 1);
  const ok = async () => ({ ok: true, status: 200, json: async () => ({ ac: [] }) });
  assert.deepEqual(await fromSource(src, 32, 34.8, ok, NOW + 21000), []);
});
