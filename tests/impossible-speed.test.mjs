// ALERT-impossible-speed: מהירות שהדגם לא מסוגל לה (שגיאת מדידה, בעיקר MLAT) לא מנבאת מעבר ולא מתריעה
import test from "node:test";
import assert from "node:assert/strict";
import { pick, CAT_IDS } from "../lib/alerts.mjs";
import { planes, cleanRecord } from "../lib/flights.mjs";

const ME = [32.45, 34.78], NOW = 1_800_000_000_000;
// 50 ק"מ דרומית, טס צפונה בדיוק לכיוון המשתמש
const ac = o => ({ hex: "739217", flight: "4XDAZ", r: "4X-DAL", t: "C172", lat: 32.0, lon: ME[1], alt_baro: 600, gs: 1133, track: 0, baro_rate: 0, seen_pos: 1, type: "mlat", ...o });
const sub = { lat: ME[0], lon: ME[1], lead: 3, near: 5, alerts: CAT_IDS, lang: "he" };
const json = ac => ({ ok: true, status: 200, headers: new Headers(), json: async () => ({ ac }) });
const fetchFrom = async by => (await planes(32.4, 34.8, { fetcher: async u => json(by(new URL(u).hostname)), flyKey: "k", sources: ["adsb.fi", "FlyItalyADSB"] })).ac;
const alertsFor = list => pick(sub, list, () => 0, NOW).length;

test("impossible speed: a Cessna 50 km away at 1,133 kt doesn't alert, and stays on the map", async () => {
  const list = await fetchFrom(() => [ac()]);
  assert.equal(list.length, 1); assert.equal(list[0].gs, undefined, "unknown, not zero");
  assert.equal(list[0].lat, 32.0); assert.equal(alertsFor(list), 0);
});

test("impossible speed: the plane still alerts when it is really overhead", async () => {
  assert.equal(alertsFor(await fetchFrom(() => [ac({ lat: ME[0] + .005 })])), 1);
});

test("impossible speed: a real speed from the other source is used instead", async () => {
  const list = await fetchFrom(h => [h.includes("adsb.fi") ? ac() : ac({ gs: 105, seen_pos: 8 })]);
  assert.equal(list[0].gs, 105);
});

test("impossible speed: fast real traffic keeps its speed and its early alert", async () => {
  // רוח גב חזקה, מטוסי קרב, וצבאי בלי דגם מוכר
  for (const o of [{ t: "B77W", gs: 720 }, { t: "GLF6", gs: 690 }, { t: "DH8D", gs: 480 }, { t: "PC12", gs: 400 }, { t: "SR22", gs: 300 }, { t: "S76", gs: 210 }, { t: "F16", gs: 1150, dbFlags: 1 },
    { t: "ZZZZ", gs: 1150, dbFlags: 1, category: "A1" }, { t: undefined, category: "A1", gs: 460 }, { t: undefined, category: "A6", gs: 1100 }, { t: undefined, gs: 1100 }])
    assert.equal(cleanRecord(ac(o)).gs, o.gs, JSON.stringify(o));
  assert.equal(alertsFor(await fetchFrom(() => [ac({ t: "F16", gs: 1133, dbFlags: 1, alt_baro: 9000 })])), 1);
});

test("impossible speed: limits by model, and by category when the model isn't known", () => {
  for (const o of [{ t: "C172", gs: 360 }, { t: "R44", gs: 320 }, { t: "AT76", gs: 700 }, { t: "B738", gs: 900 }, { t: "K35R", gs: 900, dbFlags: 1 }, { t: "TEXA", category: "A1", gs: 520 }, { t: undefined, category: "A7", gs: 320 }, { t: undefined, category: "A5", gs: 900 }, { t: "F16", gs: 1301 }])
    assert.equal(cleanRecord(ac(o)).gs, undefined, JSON.stringify(o));
});
