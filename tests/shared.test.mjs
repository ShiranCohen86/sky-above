// מטריצת קלטים אחת ללקוח ולשרת: אותה טיסה חייבת לקבל אותה החלטת התראה בשני הצדדים.
// זה החוזה שמונע סטייה בין app.js ל-lib/alerts.mjs (ממצא 14 בביקורת).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import { pick } from "../lib/alerts.mjs";

const ME = [32.0853, 34.7818];
const app = await readFile(new URL("../app.js", import.meta.url), "utf8");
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
const { CATS, ACINFO, TYPES } = globalThis;

function clientDecision(a, alerts) {
  const planes = new Map();
  const infoFor = extractFn("infoFor", { ACINFO, TYPES, title: s => s || "" });
  const ingest = extractFn("ingest", { planes, infoFor, cleanRecord: extractFn("cleanRecord", {}), dlon, title: s => s || "", tracked: null, DEMO: false, map: { removeLayer() {} }, kyAt, kxAt, EXTRA: new Map(), picked: null, extraSweep: () => {}, kyAt, kxAt, KY: () => kyAt(32.0853), KX: () => kxAt(32.0853) });
  ingest([a]);
  const p = planes.get(a.hex);
  if (!p || p.suspect) return null;
  const pos = extractFn("pos", { kyAt, kxAt, KY: () => kyAt(32.0853), KX: () => kxAt(32.0853) });
  const enrich = extractFn("enrich", { dlon, pos, me: ME, CATS, S: { alerts, me: ME }, KX: () => 111.32 * Math.cos(ME[0] * Math.PI / 180), kyAt, kxAt, KY: () => kyAt(ME[0]) });
  enrich(p);
  if (!p.hot) return null;
  return extractFn("alertDecision", {})(p, 180, 5);
}
const serverDecision = (a, alerts) =>
  pick({ lat: ME[0], lon: ME[1], lead: 3, near: 5, alerts, lang: "he" }, [a], () => 0).length ? "alert" : null;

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
  ["too far to arrive in lead", { ...base, lat: ME[0] + 1.5 }, ["narrow"], false]
];
test("client and server agree on every alert fixture", () => {
  for (const [name, a, alerts, expected] of CASES) {
    const client = clientDecision(a, alerts) != null;
    const server = serverDecision(a, alerts) != null;
    assert.equal(client, expected, `client: ${name}`);
    assert.equal(server, expected, `server: ${name}`);
    assert.equal(client, server, `divergence: ${name}`);
  }
});
