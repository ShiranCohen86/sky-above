// OPS-fly-fail: לכל כישלון של FlyItalyADSB יש סיבה ביומן, ודחיית מכסה לא מתערבבת עם תקלה אחרת
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { onePull } from "../lib/onepull.mjs";
import { askedWait, watchFly } from "../lib/flyfail.mjs";
import { handleApi, clearApiMemCache } from "../lib/api.mjs";
import { clearPlanesCache, coolingUntil } from "../lib/flights.mjs";

const SKY = [1, 2, 3, 4].map(i => ({ hex: "73800" + i, flight: "ELY" + i, lat: 32, lon: 34.8, alt_baro: 9000, gs: 400, track: 90, seen_pos: 1, seen: 1 }));
const ok = ac => new Response(JSON.stringify({ ac }));
function rig(answer) { const x = { t: 1e12, out: [], answer }; x.hub = onePull({ key: "sk-fake", spend: x.spend = async () => !x.shut, now: () => x.t, log: o => x.out.push(o), fetcher: async () => x.answer() }); return x; }
const err = name => () => { throw Object.assign(new Error("secret text 32.08"), { name }); };

test("every kind of failure has its own name, and only a 429 is a quota refusal", async () => {
  const cases = [["http", 503, 120, () => new Response("down", { status: 503, headers: { "Retry-After": "120" } })], ["http", 401, null, () => new Response("bad key sk-fake", { status: 401 })],
    ["timeout", null, null, err("TimeoutError")], ["network", null, null, err("TypeError")], ["body", null, null, () => new Response("<html>")]];
  for (const [kind, status, waitS, answer] of cases) { const x = rig(answer); await x.hub.get(); assert.deepEqual(x.out, [{ pull: "shared", kind, status, waitS }], kind + status); assert.equal(x.hub.stats().fails, 1); }
});
test("good answers write nothing, and an empty one after many planes is 'empty'", async () => {
  const x = rig(() => ok(SKY)); await x.hub.get(); assert.deepEqual(x.out, []); x.answer = () => ok([]); x.t += 13000; await x.hub.get(); assert.deepEqual(x.out, [{ pull: "shared", kind: "empty", status: null, waitS: null }]);
  const y = rig(() => ok([])); await y.hub.get(); assert.deepEqual(y.out, [], "an empty sky at the start is not a failure");
});
test("our own guard is not a refusal of the source", async () => {
  const x = rig(() => ok(SKY)); x.shut = true; await x.hub.get(); assert.deepEqual(x.out, []); assert.equal(x.hub.stats().gated, 1);
});
test("the wait the source asked for: seconds, a date, or nothing. Never free text", () => {
  const now = Date.parse("2027-01-01T12:00:00Z"); for (const [v, want] of [["7", 7], ["0", 0], ["3600", 3600], ["Fri, 01 Jan 2027 12:01:30 GMT", 90], ["Fri, 01 Jan 2027 11:00:00 GMT", 0], [null, null], [undefined, null], ["", null], ["soon", null], ["-5", null], ["9e99", null], ["99999999999", 31 * 86400]]) assert.equal(askedWait(v, now), want, String(v));
});
test("the wrapper changes nothing for the caller, also when the log itself fails", async () => {
  const r = new Response("x", { status: 500 }), e = new Error("x"), bad = () => { throw new Error("log"); };
  assert.equal(await watchFly(async () => r, "other", bad)("u"), r); await assert.rejects(watchFly(async () => { throw e; }, "other", bad)("u"), x => x === e);
});
test("outside the country: also written, in a line without the place, the key or the text of the source", async () => {
  const lines = [], keep = console.log; clearPlanesCache(); clearApiMemCache(); console.log = s => lines.push(String(s));
  try { await handleApi(new Request("https://x.example/api/planes?lat=51.5&lon=-0.1", { headers: { "CF-Connecting-IP": "10.9.9.9" } }), { PLANES_ONE: "on", FLYITALYADSB_API_KEY: "sk-fake" }, { cache: null, spend: async () => true, one: async () => { throw new Error("not used"); }, fetcher: async () => new Response("quota for sk-fake at 51.5", { status: 500 }) }); }
  finally { console.log = keep; clearPlanesCache(); clearApiMemCache(); }
  const got = lines.filter(l => l.includes("fly-fail")); assert.ok(got.length >= 1); for (const l of got) assert.deepEqual(Object.keys(JSON.parse(l)).sort(), ["event", "kind", "pull", "status", "waitS"]); assert.doesNotMatch(got.join(), /sk-fake|51\.5|http:|quota for/);
  assert.match(readFileSync(new URL("../worker/src/index.js", import.meta.url), "utf8"), /one \? \{ fetcher: watchFly\(fetch, "other"\) \}/);
});
// אחרון בקובץ: 429 משאיר את המקור בקירור לשאר התהליך
test("a quota refusal: 429 with the wait, then 'cooling' while we do not ask, and the refusal is counted once", async () => {
  const x = rig(() => new Response("slow down", { status: 429, headers: { "Retry-After": "900" } })); await x.hub.get();
  assert.deepEqual(x.out, [{ pull: "shared", kind: "quota", status: 429, waitS: 900 }]); assert.ok(coolingUntil("FlyItalyADSB") > Date.now());
  x.t += 13000; await x.hub.get(); assert.deepEqual(x.out[1], { pull: "shared", kind: "cooling", status: null, waitS: null }); assert.equal(x.out.filter(o => o.kind === "quota").length, 1); assert.equal(x.hub.stats().pulls, 1);
});
