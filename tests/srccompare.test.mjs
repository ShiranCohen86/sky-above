// MKT-10: השוואת מקורות. מדידה בלבד, סכומים בלבד, בתוך המכסה.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile, writeFile, mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import * as C from "../lib/srccompare.mjs";
import { spendGlobal } from "../lib/budget.mjs";
import { clearPlanesCache } from "../lib/flights.mjs";

const T0 = Date.UTC(2026, 11, 31, 10, 0), MIN = 60000, center = C.AREAS[1];
const mem = () => { const m = new Map(); return { m, get: async k => structuredClone(m.get(k)), put: async (k, v) => { m.set(k, structuredClone(v)); }, delete: async k => { for (const x of [k].flat()) m.delete(x); } }; };
const ac = (hex, o = {}) => ({ hex, lat: 32, lon: 34.8, alt_baro: 8000, flight: "ELY1", t: "B738", r: "4X-EKA", gs: 300, track: 90, baro_rate: 0, seen_pos: 2, ...o });

const total = r => r.bands.reduce((a, b) => a.map((v, i) => v + b[i]), [0, 0, 0, 0, 0]);
const from = (fi, fly) => async (la, lo, n) => { const d = n === C.FI ? fi : fly; return Array.isArray(d) ? { sources: [n], ac: d } : { sources: [n], ...d }; };
test("a pair of answers is counted by altitude: both, only the first, only the second", () => {
  const r = C.compare([ac("aaaaa1"), ac("aaaaa2", { alt_baro: 35000 }), ac("aaaaa3", { alt_baro: "ground" })], [ac("aaaaa1"), ac("aaaaa4", { alt_baro: 1000 })], center);
  assert.deepEqual(r.bands, [[0, 1, 0, 0, 0], [0, 0, 1, 0, 0], [1, 0, 0, 0, 0], [0, 0, 0, 0, 0], [0, 1, 0, 0, 0], [0, 0, 0, 0, 0]]); assert.equal(r.both, 1);
});
test("only comparable planes count: real address, inside the area and the margin, one area per plane", () => {
  const out = [ac("aaaaa1", { seen_pos: 61 }), ac("~aaaa2"), ac("aaaaa3", { category: "C2" }), ac("aaaaa4", { lat: 32.5 }), ac("aaaaa5", { lon: 35.84 })];
  assert.deepEqual(total(C.compare(out, [], center)), [0, 0, 0, 0, 0]);
  const a = [ac("aaaaa1", { lat: 32.399 })], b = [ac("aaaaa1", { lat: 32.401 })];
  assert.equal([C.AREAS[0], center].reduce((n, x) => n + C.compare(a, b, x).both, 0), 1);
});
test("a difference in age or in category is not a difference in coverage", () => {
  assert.deepEqual(total(C.compare([ac("aaaaa1", { seen_pos: 61 })], [ac("aaaaa1", { seen_pos: 59 })], center)), [0, 0, 0, 0, 1]);
  assert.deepEqual(total(C.compare([ac("aaaaa1")], [ac("aaaaa1", { seen_pos: 90 })], center)), [0, 0, 0, 1, 0]);
  assert.deepEqual(total(C.compare([ac("aaaaa1", { category: "C2" })], [ac("aaaaa1")], center)), [0, 0, 0, 0, 0], "a vehicle by one source is a vehicle");
  assert.deepEqual(total(C.compare([ac("aaaaa1")], [ac("aaaaa1", { category: "C1" })], center)), [0, 0, 0, 0, 0]);
  const r = C.compare([ac("aaaaa1")], [ac("aaaaa1", { seen_pos: undefined }), ac("aaaaa2", { seen_pos: undefined })], center);
  assert.deepEqual([r.src.fi.seen, r.src.fly.seen], [[1, 0], [2, 2]], "planes without an age are visible in the summary");
});
test("Eilat, Ramon, Beer Sheva and the north are inside exactly one area", () => {
  for (const [lat, lon] of [[29.561, 34.96], [29.727, 35.014], [31.25, 34.79], [32.0, 34.88], [32.81, 35.04], [33.2, 35.57]])
    assert.equal(C.AREAS.reduce((n, x) => n + C.compare([ac("aaaaa1", { lat, lon })], [], x).bands.flat().reduce((a, b) => a + b), 0), 1, lat + "," + lon);
});
test("the age of a cached or backup answer is part of the position's age", async () => {
  const r = await C.sample(center, from({ ac: [ac("aaaaa1", { seen_pos: 4 }), ac("aaaaa2", { seen_pos: 45 })], age: 28 }, [ac("aaaaa1", { seen_pos: 4 })]));
  assert.deepEqual(r.src.fi.age, [0, 0, 0, 1, 0]); assert.deepEqual(r.src.fly.age, [1, 0, 0, 0, 0]); assert.deepEqual(total(r), [1, 0, 0, 0, 0], "73 seconds old is not a live plane");
});
test("missing fields and age are measured only on planes both sources see", () => {
  const r = C.compare([ac("aaaaa1", { seen_pos: 1 }), ac("aaaaa2", { t: undefined })], [ac("aaaaa1", { t: undefined, flight: "", baro_rate: undefined, seen_pos: 20 })], center);
  assert.deepEqual(r.src.fi.miss, [0, 0, 0, 0, 0, 0, 0]); assert.deepEqual(r.src.fly.miss, [1, 1, 0, 0, 0, 1, 0]);
  assert.deepEqual(r.src.fi.age, [1, 0, 0, 0, 0]); assert.deepEqual(r.src.fly.age, [0, 0, 1, 0, 0]);
});
test("a source that fails, is stale or answers with nothing is counted apart, not as an empty sky", async () => {
  const s = mem(), some = [ac("aaaaa1"), ac("aaaaa2"), ac("aaaaa3")], put = async p => C.store(s, "center", await C.sample(center, p), T0);
  await put(from(some, { sources: [], ac: [] })); await put(async () => { throw new Error("x"); }); await put(from({ ac: some, stale: true }, some)); await put(from(some, [])); await put(from([], some));
  const h = s.m.get("cmp:center").hours[12]; assert.deepEqual(h.fail, [0, 2, 2, 1, 1]); assert.equal(h.n, 0); assert.deepEqual(h.alone, [3, 3], "how many the other source saw"); assert.deepEqual(h.bands, []);
  await put(from(some.slice(0, 2), [])); assert.equal(s.m.get("cmp:center").hours[12].n, 1, "a quiet sky is still a sample");
});
test("sums grow by Israel hour and hold no plane, user or position", async () => {
  const s = mem(), one = await C.sample(center, from([ac("aaaaa1")], [ac("aaaaa1")]));
  await C.store(s, "center", one, T0); await C.store(s, "center", one, T0 + 5 * MIN); await C.store(s, "center", one, T0 + 60 * MIN);
  const d = s.m.get("cmp:center"); assert.deepEqual(Object.keys(d.hours), ["12", "13"]); assert.equal(d.hours[12].n, 2); assert.deepEqual(d.hours[12].bands[2], [2, 0, 0, 0, 0]); assert.deepEqual(d.fi.seen, [3, 0]);
  assert.doesNotMatch(JSON.stringify([...s.m]), /aaaaa1|ELY|4X|34\.8|"hex"/);
});
test("it runs exactly a week, then only reports, then deletes itself for good", async () => {
  const s = mem(), yes = async () => true;
  assert.equal(await C.begin(s, "center", yes, T0), "go"); await C.store(s, "center", { fail: ["flyFail"] }, T0);
  assert.equal(await C.begin(s, "center", yes, T0 + C.RUN_MS - 1), "go"); assert.equal(await C.begin(s, "center", yes, T0 + C.RUN_MS), "done");
  const r = await C.report(s, T0 + C.RUN_MS); assert.equal(r.length, 1); assert.equal(r[0].area, "center"); assert.equal(r[0].done, true);
  assert.deepEqual(await C.report(s, T0 + C.RUN_MS + C.KEEP_MS), []); assert.deepEqual([...s.m.keys()], ["cmp:start"]);
  assert.equal(await C.begin(s, "center", yes, T0 + 90 * 86400000), "done", "does not start a second week");
});
test("the shared free quota: stops at 6,000 a day and leaves the rest to users and alerts", async () => {
  const s = mem(); s.m.set("gb", { "fly-day": { n: 5999, at: Date.now() } }); const spend = e => spendGlobal(s, e);
  assert.equal(await C.begin(s, "center", spend), "go"); assert.equal(await C.begin(s, "center", spend), "quota"); assert.equal(s.m.get("cmp:center").hours[C.hourOf(Date.now())].fail[0], 1);
  assert.equal(await spendGlobal(s, [["fly-day", 1, 8000, 86400000]]), true, "a user's request still passes");
  const low = mem(); low.m.set("gb", { "fly-day": { n: 3000, at: Date.now() } }); assert.equal(await C.begin(low, "center", e => spendGlobal(low, e), Date.now(), 4000), "quota", "a lower cap set by the owner is respected");
  const busy = mem(); busy.m.set("gb", { "fly-min": { n: 12, at: Date.now() } }); assert.equal(await C.begin(busy, "center", e => spendGlobal(busy, e)), "quota", "a busy minute belongs to users");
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
async function rig(answer, hubEnv = {}) {
  const W = await worker(), s = mem(), H = new W.Hub({ storage: s }, hubEnv), x = { s, urls: [], waits: [], logs: [], checks: 0, broken: false };
  const stub = { check: async () => { x.checks++; return {}; }, cmpBegin: id => H.cmpBegin(id), cmpStore: (id, d) => H.cmpStore(id, d), cmpReport: () => { if (x.broken) throw new Error("x"); return H.cmpReport(); }, fieldsAdd: v => H.fieldsAdd(v), fieldsReport: () => H.fieldsReport() };
  x.env = { HUB: { idFromName: () => 1, get: () => stub }, FLYITALYADSB_API_KEY: "k", PLANES_API: "https://backup.example/api/planes" };
  x.start = async (min, e = x.env) => { const w = []; await W.default.scheduled({ scheduledTime: T0 + min * MIN }, e, { waitUntil: p => w.push(p) }); return Promise.all(w); };
  const rf = globalThis.fetch, rt = globalThis.setTimeout, rl = console.log; clearPlanesCache();
  globalThis.fetch = async u => { x.urls.push(String(u)); return answer(String(u)); };
  globalThis.setTimeout = (f, ms, ...a) => ms === 25000 ? (x.waits.push(f), 0) : rt(f, ms, ...a);
  console.log = m => x.logs.push(String(m));
  x.done = () => { globalThis.fetch = rf; globalThis.setTimeout = rt; console.log = rl; clearPlanesCache(); };
  x.run = async (min, e) => { const p = x.start(min, e); await new Promise(r => rt(r, 5)); while (x.waits.length) x.waits.shift()(); return p; };
  return x;
}
const ok = body => new Response(JSON.stringify(body), { status: 200 });
test("the scheduled run: the alert scan starts at once, the sources are asked 25 seconds in, sums are saved and logged", async () => {
  const x = await rig(() => ok({ ac: [ac("aaaaa1")] }));
  try {
    const p = x.start(2); await new Promise(r => setImmediate(r)); assert.equal(x.checks, 1, "the scan does not wait for the measurement"); assert.equal(x.waits.length, 1); assert.equal(x.urls.length, 0);
    x.waits.shift()(); await p; assert.equal(x.urls.length, 2); assert.ok(x.urls.some(u => /adsb\.fi/.test(u)) && x.urls.some(u => /flyitalyadsb/.test(u)));
    assert.deepEqual(total(x.s.m.get("cmp:center").hours[12] || Object.values(x.s.m.get("cmp:center").hours)[0]), [1, 0, 0, 0, 0]);
    x.urls.length = 0; await x.run(0); await x.run(2, { ...x.env, FLYITALYADSB_API_KEY: "" }); assert.equal(x.urls.length, 0);
    const at = Array.from({ length: 360 }, (_, i) => i).find(i => C.reportDue(T0 + i * MIN)); await x.run(at);
    const line = x.logs.map(l => JSON.parse(l)).find(l => l.event === "source-compare"); assert.equal(line.area, "center"); assert.equal(line.done, false); assert.ok(line.hours); assert.deepEqual(line.cols.fail, C.FAILS); assert.equal(line.cols.band.length, 5);
    x.broken = true; const n = x.checks; await x.run(at); assert.equal(x.checks, n + 1, "a failure never touches the scan"); assert.ok(x.logs.some(l => /source-compare-failed/.test(l)));
  } finally { x.done(); }
});
test("only the source without a quota may use the backup exit", async () => {
  const x = await rig(u => /backup\.example/.test(u) ? ok({ ac: [ac("aaaaa1")], sources: ["adsb.fi"], now: Date.now() }) : new Response("no", { status: 403 }));
  try {
    await x.run(2); const b = x.urls.filter(u => /backup\.example/.test(u)); assert.equal(b.length, 1); assert.match(b[0], /src=fi$/); assert.equal(x.urls.filter(u => /flyitalyadsb/.test(u)).length, 1);
    assert.deepEqual(Object.values(x.s.m.get("cmp:center").hours)[0].fail, [0, 0, 1, 0, 0]);
  } finally { x.done(); }
});
test("the owner's daily cap reaches the measurement through the server", async () => {
  const x = await rig(() => ok({ ac: [] }), { FLYITALY_DAY: "4000" }); x.s.m.set("gb", { "fly-day": { n: 3000, at: Date.now() } });
  try { await x.run(2); assert.equal(x.urls.length, 0); assert.equal(Object.values(x.s.m.get("cmp:center").hours)[0].fail[0], 1); } finally { x.done(); }
});
