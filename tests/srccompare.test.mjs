// MKT-10: השוואת מקורות. מדידה בלבד, סכומים בלבד, בתוך המכסה.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile, writeFile, mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import * as C from "../lib/srccompare.mjs";
import { spendGlobal } from "../lib/budget.mjs";
import { planesCached, clearPlanesCache } from "../lib/flights.mjs";

const T0 = Date.UTC(2026, 11, 31, 10, 0), MIN = 60000, center = C.AREAS[1];
const mem = () => { const m = new Map(); return { m, get: async k => structuredClone(m.get(k)), put: async (k, v) => { m.set(k, structuredClone(v)); }, delete: async k => { for (const x of [k].flat()) m.delete(x); } }; };
const ac = (hex, o = {}) => ({ hex, lat: 32, lon: 34.8, alt_baro: 8000, flight: "ELY1", t: "B738", r: "4X-EKA", gs: 300, track: 90, baro_rate: 0, seen_pos: 2, ...o });

test("a pair of answers is counted by altitude: both, only the first, only the second", () => {
  const r = C.compare([ac("aaaaa1"), ac("aaaaa2", { alt_baro: 35000 }), ac("aaaaa3", { alt_baro: "ground" })], [ac("aaaaa1"), ac("aaaaa4", { alt_baro: 1000 })], center);
  assert.deepEqual(r.bands, [[0, 1, 0], [0, 0, 1], [1, 0, 0], [0, 0, 0], [0, 1, 0], [0, 0, 0]]); assert.equal(r.both, 1);
});
test("only comparable planes count: fresh, real address, inside the area", () => {
  const out = [ac("aaaaa1", { seen_pos: 61 }), ac("~aaaa2"), ac("aaaaa3", { category: "C2" }), ac("aaaaa4", { lat: 32.5 }), ac("aaaaa5", { lon: 36 })];
  assert.equal(C.compare(out, [], center).bands.flat().reduce((a, b) => a + b), 0);
  // מטוס על קו הגבול, ששני המקורות ממקמים בשני צדדיו, נספר באזור אחד בלבד
  const a = [ac("aaaaa1", { lat: 32.399 })], b = [ac("aaaaa1", { lat: 32.401 })];
  assert.equal([C.AREAS[0], center].reduce((n, x) => n + C.compare(a, b, x).both, 0), 1);
});
test("missing fields and age are measured only on planes both sources see", () => {
  const r = C.compare([ac("aaaaa1", { seen_pos: 1 }), ac("aaaaa2", { t: undefined })], [ac("aaaaa1", { t: undefined, flight: "", baro_rate: undefined, seen_pos: 20 })], center);
  assert.deepEqual(r.src.fi.miss, [0, 0, 0, 0, 0, 0, 0]); assert.deepEqual(r.src.fly.miss, [1, 1, 0, 0, 0, 1, 0]);
  assert.deepEqual(r.src.fi.age, [1, 0, 0, 0, 0]); assert.deepEqual(r.src.fly.age, [0, 0, 1, 0, 0]);
});
test("a source that fails is a failure, not an empty sky", async () => {
  const s = mem(), pull = async (la, lo, n) => n === C.FI ? { sources: [n], ac: [ac("aaaaa1")] } : { sources: [], failed: [n], ac: [] };
  await C.store(s, "center", await C.sample(center, pull), T0); await C.store(s, "center", await C.sample(center, async () => { throw new Error("x"); }), T0);
  const d = s.m.get("cmp:center"); assert.deepEqual([d.n, d.fiFail, d.flyFail, d.both], [0, 1, 2, 0]); assert.deepEqual(d.hours, {});
});
test("sums grow by Israel hour and hold no plane, user or position", async () => {
  const s = mem(), one = { fiOk: true, flyOk: true, ...C.compare([ac("aaaaa1")], [ac("aaaaa1")], center) };
  await C.store(s, "center", one, T0); await C.store(s, "center", one, T0 + 5 * MIN); await C.store(s, "center", one, T0 + 60 * MIN);
  const d = s.m.get("cmp:center"); assert.deepEqual(Object.keys(d.hours), ["12", "13"]); assert.equal(d.hours[12].n, 2); assert.deepEqual(d.hours[12].bands[2], [2, 0, 0]); assert.equal(d.both, 3);
  assert.doesNotMatch(JSON.stringify([...s.m]), /aaaaa1|ELY|4X|34\.8|"hex"/);
});
test("it runs exactly a week, then only reports, then deletes itself for good", async () => {
  const s = mem(), yes = async () => true;
  assert.equal(await C.begin(s, "center", yes, T0), "go"); await C.store(s, "center", { fiOk: true, flyOk: false }, T0);
  assert.equal(await C.begin(s, "center", yes, T0 + C.RUN_MS - 1), "go"); assert.equal(await C.begin(s, "center", yes, T0 + C.RUN_MS), "done");
  const r = await C.report(s, T0 + C.RUN_MS); assert.equal(r.length, 1); assert.equal(r[0].area, "center"); assert.equal(r[0].done, true);
  assert.deepEqual(await C.report(s, T0 + C.RUN_MS + C.KEEP_MS), []); assert.deepEqual([...s.m.keys()], ["cmp:start"]);
  assert.equal(await C.begin(s, "center", yes, T0 + 90 * 86400000), "done", "does not start a second week");
});
test("the shared free quota: stops at 6,000 a day and leaves the rest to users and alerts", async () => {
  const s = mem(); s.m.set("gb", { "fly-day": { n: 5999, at: Date.now() } }); const spend = e => spendGlobal(s, e);
  assert.equal(await C.begin(s, "center", spend), "go"); assert.equal(await C.begin(s, "center", spend), "quota"); assert.equal(s.m.get("cmp:center").quota, 1);
  assert.equal(await spendGlobal(s, [["fly-day", 1, 8000, 86400000]]), true, "a user's request still passes");
});
test("each area once in five minutes, never two in one minute, and nothing while a source is switched off", () => {
  const seen = Array.from({ length: 10 }, (_, i) => C.areaFor(T0 + i * MIN)?.id || null);
  assert.deepEqual(seen, [null, "north", "center", "south", null, null, "north", "center", "south", null]);
  assert.equal(Array.from({ length: 1440 }, (_, i) => T0 + i * MIN).filter(C.reportDue).length, 4); assert.ok(!Array.from({ length: 1440 }, (_, i) => T0 + i * MIN).some(t => C.reportDue(t) && C.areaFor(t)));
  globalThis.LICENSED_ONLY = true; try { assert.equal(C.areaFor(T0 + MIN), null); } finally { globalThis.LICENSED_ONLY = false; }
});

async function worker() {
  const root = new URL("../", import.meta.url);
  const src = (await readFile(new URL("worker/src/index.js", root), "utf8")).replace('import { DurableObject } from "cloudflare:workers";', "class DurableObject { constructor(ctx, env) { this.ctx = ctx; this.env = env; } }")
    .replace('import Anthropic from "@anthropic-ai/sdk";', "class Anthropic {}").replace(/from "\.\.\/\.\.\/lib\//g, `from "${new URL("lib/", root).href}`);
  const f = join(await mkdtemp(join(tmpdir(), "sky-cmp-")), "w.mjs"); await writeFile(f, src); return import(pathToFileURL(f).href);
}
test("the scheduled run: one call to each source 25 seconds in, sums saved, and a failure never touches the alert scan", async () => {
  const W = await worker(), s = mem(), H = new W.Hub({ storage: s }, {}), urls = [], waits = [], rf = globalThis.fetch, rt = globalThis.setTimeout; let checks = 0, broken = false;
  const stub = { check: async () => { checks++; return {}; }, cmpBegin: id => H.cmpBegin(id), cmpStore: (id, x) => H.cmpStore(id, x), cmpReport: () => { if (broken) throw new Error("x"); return H.cmpReport(); } };
  const env = { HUB: { idFromName: () => 1, get: () => stub }, FLYITALYADSB_API_KEY: "k", PLANES_API: "https://backup.example/api/planes" };
  const run = async (min, e = env) => { const w = []; await W.default.scheduled({ scheduledTime: T0 + min * MIN }, e, { waitUntil: p => w.push(p) }); return Promise.all(w); };
  globalThis.fetch = async u => { urls.push(String(u)); return new Response(JSON.stringify({ ac: [ac("aaaaa1")] }), { status: 200 }); };
  globalThis.setTimeout = (f, ms, ...a) => ms === 25000 ? (waits.push(ms), rt(f, 0, ...a)) : rt(f, ms, ...a);
  try {
    clearPlanesCache(); await run(2); assert.equal(waits.length, 1); assert.equal(urls.length, 2); assert.ok(urls.some(u => /adsb\.fi/.test(u)) && urls.some(u => /flyitalyadsb/.test(u)));
    assert.equal(s.m.get("cmp:center").n, 1); assert.equal(s.m.get("cmp:center").both, 1);
    urls.length = 0; await run(0); await run(2, { ...env, FLYITALYADSB_API_KEY: "" }); assert.equal(urls.length, 0);
    broken = true; const at = Array.from({ length: 360 }, (_, i) => i).find(i => C.reportDue(T0 + i * MIN)); await run(at); assert.equal(checks, 4);
  } finally { globalThis.fetch = rf; globalThis.setTimeout = rt; clearPlanesCache(); }
});
test("when the metered source is blocked it is not tried again through the backup exit", async () => {
  const W = await readFile(new URL("../worker/src/index.js", import.meta.url), "utf8"); assert.ok(W.includes("tick(hub(env)"));
  clearPlanesCache(); const urls = []; await planesCached(32, 34.8, { sources: [C.FLY], flyKey: "k", fetcher: async u => { urls.push(String(u)); return new Response("no", { status: 403 }); } }); assert.equal(urls.length, 1); clearPlanesCache();
});
