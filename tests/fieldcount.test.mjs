// SRC-fly-fields: האם FlyItalyADSB מוסרים squawk ו-emergency. סופרים ממשיכות קיימות, סכומים בלבד
import "./open-sources.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import * as F from "../lib/fieldcount.mjs";
import * as C from "../lib/srccompare.mjs";
import { planesCached, clearPlanesCache } from "../lib/flights.mjs";
const T0 = Date.UTC(2026, 11, 31, 10, 0), MIN = 60000;
const mem = () => { const m = new Map(), s = { m, puts: 0, get: async k => structuredClone(m.get(k)), put: async (k, v) => { s.puts++; m.set(k, structuredClone(v)); }, delete: async k => { for (const x of [k].flat()) m.delete(x); } }; return s; };
const ac = (hex, o = {}) => ({ hex, lat: 32, lon: 34.8, alt_baro: 8000, flight: "ELY1", gs: 300, track: 90, seen_pos: 2, ...o });
const ok = b => new Response(JSON.stringify(b), { status: 200 });
// ריצה אמיתית של המדידה: tick של MKT-10, משיכות אמיתיות דרך planesCached, אחסון של ה-DO
function rig(answer) {
  const s = mem(), urls = [], logs = [], fresh = () => F.fieldTally(s), log = l => logs.push(JSON.parse(l));
  const hub = { cmpBegin: id => C.begin(s, id, async () => true, T0), cmpStore: (id, d) => C.store(s, id, d, T0), cmpReport: () => C.report(s, T0), fieldsAdd: v => fresh().add(v, T0), fieldsReport: () => fresh().report(T0) /* מופע חדש בכל קריאה: ה-DO נרדם בין דקה לדקה */ };
  const fetcher = async u => { urls.push(String(u)); return answer(String(u)); };
  const pull = (la, lo, n) => planesCached(la, lo, { sources: [n], flyKey: "k", fetcher, ...(n === C.FI ? { fallback: "https://backup.example/api/planes" } : {}) });
  const run = (min, fields = true) => { clearPlanesCache(); const go = p => C.tick(hub, p, T0 + min * MIN, { log, wait: async () => {} }); return fields ? F.withFields(go, pull, hub, log) : go(pull); };
  return { s, urls, logs, hub, tally: fresh(), run };
}
const fi = [ac("aaaaa1", { squawk: "1234", emergency: "none" }), ac("aaaaa2", { squawk: "7700", emergency: "general" }), ac("aaaaa3")];
const both = fly => u => ok({ ac: /flyitaly/.test(u) ? fly : fi });
const REPORT = Array.from({ length: 360 }, (_, i) => i).find(i => C.reportDue(T0 + i * MIN));
const lineOf = x => x.logs.find(l => l.event === "source-fields");

test("present and missing fields are counted from the raw answer, and emergency none counts as present", async () => {
  const x = rig(both([ac("aaaaa1", { squawk: "1234" }), ac("aaaaa2", { squawk: "", emergency: null }), ac("aaaaa4", { squawk: "2000", emergency: "none" }), { hex: "junk", squawk: "1", emergency: "none" }]));
  assert.equal(await x.run(2), "ok"); await x.run(REPORT);
  const l = lineOf(x);
  assert.deepEqual(l.fi, [3, 2, 2, 3]); assert.deepEqual(l.fly, [3, 2, 1, 3], "a broken record is not a plane");
  assert.deepEqual(l.both, [2, 2, 1]); assert.deepEqual(l.alarm, [0, 1, 0, 0, 0], "an emergency only adsb.fi reported"); assert.deepEqual(l.n, [1]); assert.equal(l.cols.src.length, 4);
});
test("adsb.fi through the backup exit was already cleaned: only squawk is counted there", async () => {
  const x = rig(u => /opendata/.test(u) ? new Response("no", { status: 403 }) : /backup/.test(u) ? ok({ ac: fi, sources: ["adsb.fi"], now: Date.now() }) : ok({ ac: fi }));
  await x.run(2); await x.run(REPORT);
  assert.deepEqual(lineOf(x).fi, [3, 2, 0, 0]); assert.deepEqual(lineOf(x).fly, [3, 2, 2, 3]); assert.deepEqual(lineOf(x).alarm, [1, 0, 0, 0, 0]);
});
test("the count makes no request of its own and leaves the running comparison exactly as it was", async () => {
  const a = rig(both(fi)), b = rig(both(fi)); await a.run(2, true); await b.run(2, false);
  assert.deepEqual(a.urls, b.urls); assert.equal(a.urls.length, 2); assert.deepEqual(a.s.m.get("cmp:center"), b.s.m.get("cmp:center"));
  assert.equal(a.s.puts, b.s.puts + 1, "one small write per sample");
  a.hub.fieldsAdd = () => { throw new Error("x"); }; assert.equal(await a.run(2), "ok"); assert.ok(a.logs.some(l => l.event === "source-fields-failed"));
});
test("a failed or empty-handed source is not counted as missing fields", async () => {
  const x = rig(u => /flyitaly/.test(u) ? new Response("no", { status: 500 }) : ok({ ac: fi })); await x.run(2); await x.run(REPORT); assert.equal(lineOf(x), undefined);
});
test("sums only: kept on every sample, also when the object slept in between, no address and no position, gone with the comparison", async () => {
  const x = rig(both(fi)); for (let i = 0; i < 12; i++) await x.run(2); const d = x.s.m.get("srcfields"); assert.deepEqual(d.n, [12]); assert.deepEqual(d.fi, [36, 24, 24, 36]);
  assert.deepEqual(Object.keys(d).sort(), ["alarm", "both", "fi", "fly", "n", "start"]); assert.doesNotMatch(JSON.stringify(d), /aaaaa|34\.8/);
  await x.run(2); assert.deepEqual((await x.tally.report(T0)).n, [13]);
  assert.equal(await x.tally.report(T0 + C.RUN_MS + C.KEEP_MS), null); assert.equal(x.s.m.has("srcfields"), false);
});
test("the server runs it, and the numbers never reach the app", async () => {
  const w = await readFile(new URL("../worker/src/index.js", import.meta.url), "utf8"), api = await readFile(new URL("../lib/api.mjs", import.meta.url), "utf8");
  assert.match(w, /withFields\(p => tick\(hub\(env\), p,/); assert.match(w, /async fieldsAdd\(s\)/); assert.match(w, /async fieldsReport\(\)/);
  assert.match(api, /\(\{ srcStats, \.\.\.rest \}\) => rest/, "the counts live only inside srcStats, which the client API drops");
});
test("an emergency on a plane the other source does not see at all is counted apart", async () => {
  const x = rig(both([ac("aaaaa1"), ac("bbbbb1", { squawk: "7600" })])); await x.run(2); await x.run(REPORT); assert.deepEqual(lineOf(x).alarm, [0, 0, 0, 1, 1]);
});
