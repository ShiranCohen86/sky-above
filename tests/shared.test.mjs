// מטריצת קלטים אחת ללקוח ולשרת: אותה טיסה חייבת לקבל אותה החלטת התראה בשני הצדדים.
// זה החוזה שמונע סטייה בין app.js ל-lib/alerts.mjs (ממצא 14 בביקורת).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import { pick } from "../lib/alerts.mjs";

const ME = [32.0853, 34.7818];
const app = (await readFile(new URL("../app.js", import.meta.url), "utf8")) + "\n" + (await readFile(new URL("../more.js", import.meta.url), "utf8"));
const kyAt = lat => 111.13292 - 0.55982 * Math.cos(2 * lat * Math.PI / 180) + 0.00117 * Math.cos(4 * lat * Math.PI / 180);
const kxAt = lat => Math.max(5, 111.32 * Math.cos(lat * Math.PI / 180));
const dlon = (a, b) => ((a - b + 540) % 360) - 180;
const extractFn = (name, sandbox = {}) => {
  const start = app.indexOf(`function ${name}(`);
  assert.notEqual(start, -1, name);
  return vm.runInNewContext(`${app.slice(start, app.indexOf("\n}\n", start) + 3)}\n${name};`, sandbox);
};
// CATS/ACINFO אמיתיים מהריפו, כמו שהשרת טוען אותם
globalThis.window ??= globalThis;
await import("../cats.js"); await import("../data.js");
const { CATS, ACINFO, TYPES, sosOf, matchFlight, SOS_KM, OVER_KM, FLIGHT_CAT, EMITTER_CAT, alertNearKm, jumpSuspect, jumpConfirm, STALE_SEC } = globalThis;

function clientDecision(a, alerts, flights = [], near = 5) {
  const planes = new Map();
  const infoFor = extractFn("infoFor", { ACINFO, TYPES, EMITTER_CAT, title: s => s || "" });
  const ingest = extractFn("ingest", { planes, infoFor, cleanRecord: extractFn("cleanRecord", {}), dlon, title: s => s || "", tracked: null, DEMO: false, map: { removeLayer() {} }, kyAt, kxAt, EXTRA: new Map(), picked: null, extraSweep: () => {}, sosOf, sosSeen: a => sosOf(a), jumpSuspect, jumpConfirm, alertedStore: () => ({}), STALE_SEC, kyAt, kxAt, KY: () => kyAt(32.0853), KX: () => kxAt(32.0853) });
  ingest([a]);
  const p = planes.get(a.hex);
  if (!p || p.suspect) return null;
  const pos = extractFn("pos", { kyAt, kxAt, STALE_SEC, KY: () => kyAt(32.0853), KX: () => kxAt(32.0853) });
  const S = { alerts, flights, me: ME, near, lead: 3, watchHex: [] };
  const nearInfo = extractFn("nearInfo", { S, alertNearKm });
  const nearFor = p => nearInfo(p).near;
  const enrich = extractFn("enrich", { dlon, pos, me: ME, CATS, S, matchFlight, nearFor, STALE_SEC, KX: () => 111.32 * Math.cos(ME[0] * Math.PI / 180), kyAt, kxAt, KY: () => kyAt(ME[0]) });
  enrich(p);
  if (!p.hot) return null;
  const info = nearInfo(p);
  return extractFn("alertDecision", { alertDecide: globalThis.alertDecide })(p, 180, info.near, info.over);
}
const serverDecision = (a, alerts, flights = [], near = 5) =>
  pick({ lat: ME[0], lon: ME[1], lead: 3, near, alerts, flights, lang: "he" }, [a], () => 0).length ? "alert" : null;

const base = { hex: "abc123", flight: "ELY517", t: "B738", lat: ME[0] + 0.2, lon: ME[1], track: 180, gs: 400, alt_baro: 10000, seen_pos: 1 };
const CASES = [
  ["inbound known", base, ["narrow"], true],
  ["flying away", { ...base, track: 0 }, ["narrow"], false],
  ["missing track from south", { ...base, lat: ME[0] - 0.2, track: undefined }, ["narrow"], false],
  ["missing speed", { ...base, gs: undefined }, ["narrow"], false],
  ["close now, no motion data", { ...base, lat: ME[0] + 0.01, track: undefined, gs: undefined }, ["narrow"], true],
  ["real track 0 from south", { ...base, lat: ME[0] - 0.2, track: 0 }, ["narrow"], true],
  ["unknown type", { ...base, t: "ZZZZ", flight: "" }, ["narrow"], false],
  ["category not selected", base, ["fighter"], false],
  ["hovering heli overhead", { ...base, t: "EC35", flight: "", lat: ME[0], gs: 30, alt_baro: 1000 }, ["heli"], true],
  ["slow heli already within near, CPA beyond lead", { ...base, t: "EC35", flight: "", lat: ME[0] + 0.03, lon: ME[1] - 0.03, track: 90, gs: 20, alt_baro: 1000 }, ["heli"], true],
  ["regular airliner right overhead via over category", { ...base, lat: ME[0] + 0.01 }, ["over"], true],
  ["too far to arrive in lead", { ...base, lat: ME[0] + 1.5 }, ["narrow"], false],
  // מטוס במצוקה: מתריעים עד 30 ק"מ, גם כשהסוג שלו לא נבחר
  ["emergency 7700 passes 20 km away", { ...base, lon: ME[1] + 0.21, squawk: "7700" }, ["sos"], true],
  ["same plane, no emergency, 20 km away", { ...base, lon: ME[1] + 0.21 }, ["narrow"], false],
  ["emergency but sos turned off", { ...base, lon: ME[1] + 0.21, squawk: "7700" }, ["fighter"], false],
  ["emergency by status, no squawk", { ...base, lon: ME[1] + 0.21, emergency: "general" }, ["sos"], true],
  ["squawk 1200 is not an emergency", { ...base, squawk: "1200" }, ["sos"], false],
  // ערך חירום מוזר ממקור לא מפיל את ההתראות ולא נחשב חירום
  ["unknown emergency value is ignored", { ...base, lon: ME[1] + 0.21, emergency: "constructor" }, ["sos"], false],
  ["proto emergency value is ignored", { ...base, lon: ME[1] + 0.21, emergency: "__proto__" }, ["sos"], false],
  // טיסה שעוקבים אחריה: גם בלי שום קטגוריה, ולפי מספר הכרטיס LY517
  ["followed flight by ticket number", { ...base, lon: ME[1] + 0.21 }, [], true, ["LY517"]],
  ["followed flight by callsign", base, [], true, ["ELY517"]],
  ["another flight number", base, [], false, ["LY518"]],
  // "ממש מעליי" עם near=2: מטוס ב-2.5 ק"מ מתרחק עדיין מתריע (ממצא 17)
  ["overhead within 3 km despite near=2, receding", { ...base, lat: ME[0] + 0.0225, track: 0 }, ["over"], true, [], 2],
  ["same plane without over category, near=2", { ...base, lat: ME[0] + 0.0225, track: 0 }, ["narrow"], false, [], 2],
  // SOS מתרחק ב-25 ק"מ לא מתריע "מעליך"; מתקרב כן
  ["emergency receding 25 km away", { ...base, lat: ME[0] + 0.225, track: 0, squawk: "7700" }, ["sos"], false],
  ["emergency approaching 25 km away", { ...base, lat: ME[0] + 0.225, squawk: "7700" }, ["sos"], true],
  ["followed flight receding 25 km away", { ...base, lat: ME[0] + 0.225, track: 0 }, [], false, ["LY517"]],
  // A6 לא-מוכר אינו קרב; TIS-B עם ~ כן מופיע ומתריע מעליך
  ["unknown A6 is not a fighter", { ...base, t: "ZZZZ", category: "A6", flight: "" }, ["fighter"], false],
  ["TIS-B tilde hex overhead", { ...base, hex: "~abc123", lat: ME[0] + 0.01 }, ["over"], true]
];
test("client and server agree on every alert fixture", () => {
  for (const [name, a, alerts, expected, flights, near] of CASES) {
    const client = clientDecision(a, alerts, flights, near) != null;
    const server = serverDecision(a, alerts, flights, near) != null;
    assert.equal(client, expected, `client: ${name}`);
    assert.equal(server, expected, `server: ${name}`);
    assert.equal(client, server, `divergence: ${name}`);
  }
});

test("sosOf only returns known codes, never prototype keys", () => {
  for (const e of ["constructor", "__proto__", "toString", "hasOwnProperty", "weird"]) assert.equal(sosOf({ emergency: e }), "", e);
  assert.equal(sosOf({ squawk: "constructor" }), "");
  assert.equal(sosOf({ emergency: "unlawful" }), "hijack");
  assert.equal(sosOf({ squawk: "7600" }), "radio");
  // השרת לא זורק על רשומה עם ערך חירום מוזר
  assert.doesNotThrow(() => pick({ lat: ME[0], lon: ME[1], lead: 3, near: 5, alerts: ["sos"], flights: [], lang: "he" }, [{ ...base, emergency: "constructor" }], () => 0));
});

test("client and server wait the same time before alerting on the same plane again", () => {
  const alertCooldown = extractFn("alertCooldown", { alertCooldownMin: globalThis.alertCooldownMin });
  const sub = { lat: ME[0], lon: ME[1], lead: 3, near: 5, alerts: ["heli"], flights: [], lang: "he" };
  const now = 1_700_000_000_000;
  const cases = [
    ["hovering heli, no speed", { ...base, t: "EC35", flight: "", lat: ME[0], track: undefined, gs: undefined, alt_baro: 1000 }, 0, false],
    ["fast heli, known motion", { ...base, t: "EC35", flight: "", lat: ME[0] + 0.01, gs: 300, alt_baro: 1000 }, 300, true]
  ];
  for (const [name, a, kmh, known] of cases) {
    const wait = alertCooldown(kmh, known);
    for (const ago of [30, 60, 119, 121].map(m => m * 60000)) {
      const server = pick(sub, [a], () => now - ago, now).length > 0;
      assert.equal(server, ago >= wait, `${name} after ${ago / 60000} min`);
    }
  }
});

test("2.11.1: an emergency is never cut by the three-alert limit, and a followed flight in distress says so", () => {
  const sub = { lat: ME[0], lon: ME[1], lead: 3, near: 5, alerts: ["narrow", "sos"], flights: ["ELY9"], lang: "en" };
  // ארבעה מטוסים רגילים שעוברים מעל בקרוב, ומטוס במצוקה רחוק יותר
  const many = [1, 2, 3, 4].map(i => ({ ...base, hex: "aa000" + i, flight: "ISR" + i, lat: ME[0] + 0.02 * i }));
  const sos = { ...base, hex: "bb0001", flight: "XYZ1", lon: ME[1] + 0.21, squawk: "7700" };
  const out = pick(sub, [...many, sos], () => 0);
  assert.equal(out.length, 3);
  assert.equal(out[0].hex, "bb0001");
  const followed = { ...base, hex: "cc0001", flight: "ELY9", squawk: "7600" };
  const [f] = pick(sub, [followed], () => 0);
  assert.equal(f.payload.ctx.cat, "flight");
  assert.match(f.payload.body, /You follow flight/);
  assert.match(f.payload.body, /lost radio contact/);
});
