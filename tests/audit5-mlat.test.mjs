// ממצא 4: קפיצת MLAT מנצחת בשרת ויוצרת פוש שווא. 18: ולידציה חלשה. 19: צללית.
import { test } from "node:test";
import assert from "node:assert/strict";
import { bestReport, cleanRecord } from "../lib/flights.mjs";
import { jumpGuard, run } from "../lib/pushhub.mjs";

const mem = seed => { const m = new Map(Object.entries(seed || {})); return { _m: m,
  get: async k => m.get(k), put: async (k, v) => m.set(k, v), delete: async k => m.delete(k),
  list: async ({ prefix }) => new Map([...m].filter(([k]) => k.startsWith(prefix))) }; };
const NOW = Date.parse("2026-12-20T10:00:00Z");

test("bestReport tie 1-1: real ADS-B beats fresher MLAT", () => {
  const adsb = { hex: "abc123", lat: 31.82, lon: 34.8, seen_pos: 8, type: "adsb_icao", gs: 400, track: 0 };
  const mlat = { hex: "abc123", lat: 32.0, lon: 34.8, seen_pos: 0, type: "mlat", gs: 400, track: 0 };
  assert.equal(bestReport([mlat, adsb]).lat, 31.82);
  assert.equal(cleanRecord(mlat).type, "mlat");
});

test("bestReport tie 1-1: tisb_* ranks below ADS-B and above MLAT", () => {
  const adsb = { hex: "abc123", lat: 31.82, lon: 34.8, seen_pos: 8, type: "adsb_icao", gs: 400, track: 0 };
  const tisb = { hex: "abc123", lat: 32.0, lon: 34.8, seen_pos: 0, type: "tisb_icao", gs: 400, track: 0 };
  assert.equal(bestReport([tisb, adsb]).lat, 31.82); // TIS-B טרי לא מנצח ADS-B
  const mlat = { hex: "abc123", lat: 32.2, lon: 34.8, seen_pos: 0, type: "mlat", gs: 400, track: 0 };
  const tisbOld = { ...tisb, seen_pos: 8, type: "tisb_trackfile" };
  assert.equal(bestReport([mlat, tisbOld]).lat, 32.0); // אבל TIS-B מנצח MLAT טרי
  assert.equal(cleanRecord(tisb).type, "tisb_icao");
});

test("cleanRecord drops out-of-range alt_geom/baro_rate, clamps seen_pos to stale", () => {
  const out = cleanRecord({ hex: "abc123", lat: 32, lon: 34.8, alt_geom: 999999, baro_rate: 999999,
    geom_rate: -999999, seen_pos: -5 });
  assert.equal(out.alt_geom, undefined); assert.equal(out.baro_rate, undefined);
  assert.equal(out.geom_rate, undefined);
  // seen_pos חריג לא נמחק (מחיקה = 0 = טרי במורד הזרם): מקובע מעל סף ה-stale
  assert.equal(out.seen_pos, 61);
  const ancient = cleanRecord({ hex: "abc123", lat: 32, lon: 34.8, seen_pos: 7200 });
  assert.equal(ancient.seen_pos, 61); assert.ok(ancient.seen_pos > 60);
  const ok = cleanRecord({ hex: "abc123", lat: 32, lon: 34.8, alt_geom: 35000, baro_rate: -1500, seen_pos: 3 });
  assert.equal(ok.alt_geom, 35000); assert.equal(ok.baro_rate, -1500); assert.equal(ok.seen_pos, 3);
});

test("jumpGuard: a lone jump over the user is dropped, a consistent second report confirms", async () => {
  const st = mem();
  const real = [{ hex: "abc123", lat: 31.82, lon: 34.8, gs: 400, track: 0, seen_pos: 0 }];
  assert.equal((await jumpGuard(st, real, NOW)).length, 1);
  const jump = [{ hex: "abc123", lat: 32.0, lon: 34.8, gs: 400, track: 0, seen_pos: 0 }];
  assert.equal((await jumpGuard(st, jump, NOW + 60000)).length, 0); // 20 ק"מ בדקה = קפיצה
  assert.equal((await jumpGuard(st, jump, NOW + 120000)).length, 1); // שני עקבי מאשר
  const fast = [{ hex: "abc123", lat: 32.1, lon: 34.8, gs: 450, track: 0, seen_pos: 0 }];
  assert.equal((await jumpGuard(st, fast, NOW + 180000)).length, 1); // תנועה סבירה עוברת
});

test("jumpGuard: a moving 400kt plane confirms at cron rate, an inconsistent report does not", async () => {
  const st = mem();
  const at = (lat, gs = 400) => [{ hex: "abc123", lat, lon: 34.8, gs, track: 0, seen_pos: 0 }];
  assert.equal((await jumpGuard(st, at(31.82), NOW)).length, 1);
  assert.equal((await jumpGuard(st, at(32.0), NOW + 60000)).length, 0); // קפיצה: נשמר כ-pend
  assert.equal(st._m.get("pos:abc123").pend.at, NOW + 60000); // עם חותמת זמן
  // דקה אחר כך המטוס זז ~12.3 ק"מ צפונה (400kt): רחוק >5 ק"מ מה-pend, אבל עקבי
  // עם מהירות×Δt+מרווח (12.3+5) ולכן מאושר, לא נדחה לנצח בכל סריקת cron
  assert.equal((await jumpGuard(st, at(32.111), NOW + 120000)).length, 1);
  // דיווח שני לא עקבי (55 ק"מ מה-pend בדקה) לא מאשר ומחליף את ה-pend
  const st2 = mem();
  assert.equal((await jumpGuard(st2, at(31.82), NOW)).length, 1);
  assert.equal((await jumpGuard(st2, at(32.0), NOW + 60000)).length, 0);
  assert.equal((await jumpGuard(st2, at(32.5), NOW + 120000)).length, 0);
  assert.equal(st2._m.get("pos:abc123").pend.at, NOW + 120000);
  // pend ישן בלי חותמת זמן לא מאשר כלום; הוא מוחלף ב-pend מתוזמן
  const st3 = mem({ "pos:abc123": { lat: 31.82, lon: 34.8, at: NOW, kmh: 740.8, pend: { lat: 32.0, lon: 34.8 } } });
  assert.equal((await jumpGuard(st3, at(32.0), NOW + 60000)).length, 0);
  assert.equal(st3._m.get("pos:abc123").pend.at, NOW + 60000);
});

test("run(): MLAT jump does not create a false overhead push", async () => {
  const sub = { endpoint: "https://fcm.googleapis.com/x", keys: { p256dh: "k", auth: "a" },
    lat: 32, lon: 34.8, alerts: ["wide"], lead: 3, near: 5, lang: "en", quiet: false, updated: NOW };
  const st = mem({ "sub:a": sub });
  const far = [{ hex: "abc123", flight: "ELY1", t: "B77W", lat: 31.82, lon: 34.8, gs: 400, track: 180, alt_baro: 35000, seen_pos: 0 }];
  let sends = 0;
  await run(st, async () => far, async () => { sends++; return 201; }, NOW);
  const jump = [{ ...far[0], lat: 32.0 }];
  await run(st, async () => jump, async () => { sends++; return 201; }, NOW + 60000);
  assert.equal(sends, 0);
});

test("silhouette by kind, not ownership: military heli/Hercules/wide are not fighters", async () => {
  const { shapeOf } = await import("../lib/alerts.mjs");
  const shape = (c, extra = {}) => shapeOf({ info: { c, ...extra }, pre: "IAF", mil: true });
  assert.equal(shape("heli"), "heli");
  assert.equal(shape("prop", { cargo: 1 }), "wide"); // Hercules: מטען
  assert.equal(shape("wide"), "wide");
  assert.equal(shape("fighter"), "fighter");
});
