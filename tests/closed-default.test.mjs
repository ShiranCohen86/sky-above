// SCAN-B: כשהגדרה חסרה בשרת, מקור בלי אישור נשאר כבוי. בלי open-sources.mjs: זו ברירת המחדל שבאמת נפרסת.
import test from "node:test"; import assert from "node:assert/strict"; import { readFileSync, existsSync } from "node:fs";
import { offList, useOff, CLOSED } from "../lib/licensed.mjs"; import { handleApi } from "../lib/api.mjs"; import { route } from "../lib/route.mjs"; import { refreshTle } from "../lib/tle.mjs"; import { planesCached, clearPlanesCache } from "../lib/flights.mjs"; import { run } from "../lib/pushhub.mjs";
const read = f => readFileSync(new URL("../" + f, import.meta.url), "utf8"), UNOK = /adsb\.fi|adsb\.lol|adsbdb|planespotters|celestrak|vercel|backup\.example/i;
const net = () => { const urls = []; return { urls, f: async u => { urls.push(String(u)); return new Response(JSON.stringify({ ac: [{ hex: "abc123", lat: 32, lon: 34.8, alt_baro: 9000, gs: 400, track: 90, seen_pos: 1 }] })); } }; };
const api = (p, env, f, deps = {}) => handleApi(new Request("https://x.example" + p, { headers: { "CF-Connecting-IP": "10.7.7." + Math.ceil(Math.random() * 250) } }), env, { cache: null, fetcher: f, spend: async () => true, ...deps });
test("the shipped default is closed: before any request, in the app and with an empty server setting", () => {
  for (const n of ["adsb.fi", "adsb.lol", "adsbdb", "CelesTrak"]) assert.equal(globalThis.srcOff(n), true, n);
  for (const e of [undefined, null, {}, { SOURCES_OFF: "" }, { SOURCES_OFF: "Esri" }]) for (const n of CLOSED) assert.ok(offList(e).off.includes(n), n);
  for (const n of ["FlyItalyADSB", "Open-Meteo", "data.gov.il", "Esri", "CARTO", "OpenStreetMap"]) assert.ok(!offList({}).off.includes(n), n + " stays on");
  const line = read("app.js").split("\n").find(l => l.startsWith("globalThis.SRC_OFF =")), g = {}; new Function("globalThis", "store", "SRC_OFF", line)(g, { get: (_, d) => d }, ["adsb.fi"]); assert.deepEqual(g.SRC_OFF, ["adsb.fi"], "first opening, before the server answered");
});
test("only an explicit approval opens a source, and a switch-off always wins", () => {
  const on = offList({ SOURCES_ON: "ADSB.fi, nope" }); assert.ok(!on.off.includes("adsb.fi")); assert.ok(on.off.includes("adsb.lol")); assert.deepEqual(on.unknown, ["nope"]);
  assert.ok(offList({ SOURCES_ON: "adsb.fi", SOURCES_OFF: "adsb.fi" }).off.includes("adsb.fi")); assert.ok(offList({ SOURCES_ON: "adsb.fi", PLANES_ONE: "on", FLYITALYADSB_API_KEY: "k" }).off.includes("adsb.fi"));
});
test("server without the settings: no unapproved source is asked, by the app's requests or the alert scan", async () => {
  useOff({}); clearPlanesCache(); const n = net(), env = { FLYITALYADSB_API_KEY: "k", PLANES_API: "https://backup.example/api" };
  const p = await api("/api/planes?lat=32&lon=34.8", env, n.f); assert.equal(p.status, 200); assert.deepEqual((await p.json()).sources, ["FlyItalyADSB"]);
  assert.equal(await route("ELY315", n.f), null); await api("/api/route?call=ELY315", env, n.f); await api("/api/iss", env, n.f); await refreshTle({ turn: async () => true, done: async () => {}, put: async () => {} }, n.f);
  const m = new Map([["sub:a", { endpoint: "https://fcm.googleapis.com/fcm/send/a", keys: { p256dh: "x", auth: "y" }, lat: 32, lon: 34.8, alerts: ["over"], flights: [], hexes: [], lead: 3, near: 5, lang: "he", quiet: false, updated: Date.now() }]]), s = { get: async k => m.get(k), put: async (k, v) => { m.set(k, v); }, delete: async k => m.delete(k), list: async ({ prefix }) => new Map([...m].filter(([k]) => k.startsWith(prefix))) };
  let asked = 0; clearPlanesCache(); await run(s, async (la, lo, w = {}) => { asked++; const d = await planesCached(la, lo, { sources: w.sources || ["adsb.fi"], flyKey: "k", flyGate: async () => true, fetcher: n.f }); return d.ac; }, async () => 201, Date.now(), null, 450).catch(() => {});
  assert.ok(asked > 0, "the scan really ran"); assert.ok(n.urls.length > 0); assert.deepEqual(n.urls.filter(u => UNOK.test(u)), []);
  clearPlanesCache(); const q = net(), none = await api("/api/planes?lat=31&lon=34.8", {}, q.f); assert.equal(none.status, 502, "no key: no planes, and nobody is asked instead"); assert.deepEqual(q.urls, []);
});
test("the backup exit is gone", () => {
  assert.equal(existsSync(new URL("../api/planes.mjs", import.meta.url)), false); for (const f of ["wrangler.jsonc", "worker/src/index.js", "lib/api.mjs"]) assert.doesNotMatch(read(f), /PLANES_API|vercel\.app/);
});
