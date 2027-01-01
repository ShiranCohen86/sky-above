// OPS-cf-limits: הערכת השימוש מול המגבלות היומיות של Cloudflare, והודעה אחת למנהל
import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { CAPS, addLimits, edgeMeter, limitKind, limitNotice, limitState, meterCtx, meterStorage, unsent } from "../lib/cflimits.mjs";
import { assess } from "../lib/adminops.mjs";

const MIN = 60000, DAY = 864e5, T = Date.parse("2027-01-04T12:00:00Z");
const db = (map = new Map()) => ({ map, get: async k => structuredClone(map.get(k)), put: async (k, v) => { for (const [a, b] of typeof k === "string" ? [[k, v]] : Object.entries(k)) map.set(a, structuredClone(b)); }, delete: async k => map.delete(k), getAlarm: async () => null, setAlarm: async () => {}, list: async ({ prefix = "" } = {}) => new Map([...map].filter(([k]) => k.startsWith(prefix))) });
const fresh = () => ({ write: 0, read: 0, hub: 0, err: null, rec: null });
const full = msg => Object.assign(db(), { put: async () => { throw new Error(msg); } });
const WRITES = "Exceeded allowed rows written in Durable Objects free tier.";

test("the meter counts rows the way they are billed, and changes nothing in the answers", async () => {
  const raw = db(), { storage: s, meter: m } = meterStorage(raw);
  await s.put("a", 1); await s.put({ b: 2, c: 3 }); await s.delete("c"); await s.setAlarm(5);
  assert.equal(m.write, 5);
  assert.equal(await s.get("a"), 1); await s.get(["a", "b"]); await s.getAlarm(); await s.put("d", 3); assert.equal((await s.list()).size, 3);
  assert.equal(m.read, 1 + 2 + 1 + 3); assert.equal(s.get, s.get);
  const ctx = { storage: raw, n: 7, blockConcurrencyWhile(f) { return this.n && f(); } }, v = meterCtx(ctx);
  assert.equal(await v.ctx.blockConcurrencyWhile(async () => 3), 3); await v.ctx.storage.put("z", 1); assert.equal(v.meter.write, 1);
});
test("three days over 70 percent in a week give one message, two days do not", async () => {
  const s = db(), m = fresh(), out = [], go = async (d, req) => out.push(...await addLimits(s, m, { req }, T + d * DAY));
  await go(0, 71000); await go(2, 75000); assert.deepEqual(out, []); assert.equal((await limitState(s, T + 2 * DAY)).over, 2);
  await go(3, 69000); assert.deepEqual(out, []); await go(4, 90000); assert.deepEqual(out, [{ days: 3, k: "req", pct: 90 }]);
  await go(4, 10); await go(5, 80000); await go(6, 80000); assert.equal(out.length, 1, "once a week");
  const two = db(), m2 = fresh(); let n = 0; for (const d of [0, 8, 16, 17]) n += (await addLimits(two, m2, { req: 80000 }, T + d * DAY)).length; assert.equal(n, 0, "days from different weeks do not add up");
  assert.ok(Object.keys(s.map.get("cf").d).length <= 7);
});
test("the sums survive the server falling asleep, with one write for each report", async () => {
  const s = db(); let puts = 0; const put = s.put; s.put = (...a) => { puts++; return put(...a); };
  for (let i = 0; i < 5; i++) await addLimits(s, { ...fresh(), write: 3, read: 4, hub: 1 }, { req: 2, hub: 6 }, T + i * MIN);
  const t = (await limitState(s, T)).today; assert.deepEqual([t.req.used, t.hub.used, t.write.used, t.read.used], [10, 40, 20, 20]); assert.equal(puts, 5);
  assert.equal(t.write.cap, 100000); assert.equal(CAPS.read, 5e6);
});
test("one limit error gives one message, also when nothing can be saved and the memory is lost every minute", async () => {
  assert.deepEqual([WRITES, "Exceeded allowed rows read in Durable Objects free tier.", "Exceeded allowed duration in Durable Objects free tier.", "Durable Object exceeded its CPU time limit and was reset.", "Too many subrequests by single Worker invocation.", "Network connection lost."].map(x => limitKind(new Error(x))), ["write", "read", "time", "cpu", "sub", null]);
  const ok = db(), m = fresh(); let n = 0; for (let i = 0; i < 60; i++) n += (await addLimits(ok, m, { err: "cpu" }, T + i * MIN)).length; assert.equal(n, 1);
  const s = full(WRITES); s.map.set("cf", { at: T, d: {}, told: "", err: {} }); const sent = [];
  for (let i = 1; i <= 300; i++) sent.push(...await addLimits(s, fresh(), {}, T + i * MIN)); assert.deepEqual(sent, [{ err: "write" }], "a new memory every minute");
  await assert.rejects(addLimits(full("Network connection lost."), fresh(), {}, T), /connection lost/);
});
test("a server that was silent until the daily reset reports it when it is back, an ordinary pause does not", async () => {
  const at = Date.parse("2027-01-04T18:00:00Z"), back = Date.parse("2027-01-05T00:01:00Z"), rec = a => db(new Map([["cf", { at: a, d: {}, told: "", err: {} }]]));
  assert.deepEqual(await addLimits(rec(at), fresh(), {}, back), [{ err: "stop" }]);
  assert.deepEqual(await addLimits(rec(back - 2 * MIN), fresh(), {}, back), []); assert.deepEqual(await addLimits(rec(at), fresh(), {}, at + 3 * 36e5), []);
});
test("the worker sends its count every 50 requests or once a minute, at least 5 seconds apart, and keeps it when the hub is down", async () => {
  const e = edgeMeter(), got = []; let down = true; const hub = { ping: async x => x + 1, limitsAdd: async v => { if (down) throw new Error("x"); got.push(v); } };
  assert.equal(await e.stub(hub).ping(1), 2); e.hit(); await e.send(hub, T); assert.equal(e.due(T + 1000), false); assert.equal(e.due(T + MIN), true);
  for (let i = 0; i < 49; i++) e.hit(); assert.equal(e.due(T + 5000), true); down = false; await e.send(hub, T + 1000); assert.deepEqual(got, [{ req: 50, hub: 1, err: null }]);
});
test("the admin screen and the message use plain words, and a paid plan turns it all off", async () => {
  const h = { lastRunAgeSec: 5, pushState: "ok", scanState: "ok", via: {}, failStreak: 0, sourceToday: {} }, set = { pushOn: true, newSubs: true, feedbackOpen: true, aiCheck: true }, p = cf => assess({ health: h, settings: set, subs: 0, max: 10, cf }).problems;
  assert.deepEqual(p({ hit: "write", over: 3, top: { pct: 99 } }), [{ code: "cf_hit", level: "red" }]); assert.deepEqual(p({ hit: null, over: 3, top: { pct: 9 } }), [{ code: "cf_often", level: "yellow", n: 3 }]); assert.deepEqual(p({ hit: null, over: 1, top: { pct: 72 } }), [{ code: "cf_near", level: "yellow", n: 72 }]); assert.deepEqual(p(null), []);
  for (const k of ["write", "read", "time", "cpu", "sub", "req", "stop"]) assert.doesNotMatch(limitNotice({ err: k }).body, /undefined/); assert.match(limitNotice({ days: 3, k: "write", pct: 82 }).body, /כתיבות לאחסון, 82%/);
  registerHooks({ resolve: (sp, c, next) => sp === "cloudflare:workers" ? { url: "data:text/javascript,export class DurableObject{constructor(c,e){this.ctx=c;this.env=e}}", shortCircuit: true } : sp === "@anthropic-ai/sdk" ? { url: "data:text/javascript,export default class{}", shortCircuit: true } : next(sp, c) });
  const W = await import("../worker/src/index.js"), s = db(), env = {}, hub = new W.Hub({ storage: s, blockConcurrencyWhile: f => f() }, env);
  await hub.limitsAdd({ req: 3, hub: 2 }); assert.equal((await hub.overview()).cf.today.req.used, 3); env.CF_PLAN = "paid"; await hub.limitsAdd({ req: 3 }); assert.equal((await hub.overview()).cf, null);
});
test("a limit error really reaches the admin's phone once: a healthy store, a blocked store, and after a failed delivery", async t => {
  const W = await import("../worker/src/index.js"), kp = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]), b64 = b => Buffer.from(b).toString("base64url");
  const keys = { p256dh: b64(await crypto.subtle.exportKey("raw", kp.publicKey)), auth: b64(crypto.getRandomValues(new Uint8Array(16))) };
  const real = globalThis.fetch; let pushes = 0, status = 201; globalThis.fetch = async u => String(u).startsWith("https://fcm.googleapis.com/") ? (pushes++, new Response(null, { status })) : new Response("{}", { status: 503 }); t.after(() => { globalThis.fetch = real; });
  const make = async (map = new Map()) => { const s = db(map), h = new W.Hub({ storage: s, blockConcurrencyWhile: f => f() }, {}); await h.key(); map.set("adminsub:a", { endpoint: "https://fcm.googleapis.com/fcm/send/a", keys, at: 1 }); return { s, h }; };
  const a = await make(); await a.h.limitsAdd({ err: "cpu" }); await a.h.limitsAdd({ err: "cpu" }); assert.equal(pushes, 1);
  pushes = 0; status = 503; const r = await make(); await r.h.limitsAdd({ err: "cpu" }); const tried = pushes; assert.ok(tried >= 1); status = 201; pushes = 0; await r.h.limitsAdd({}); assert.equal(pushes, 1, "sent again when the push service is back"); await r.h.limitsAdd({}); assert.equal(pushes, 1);
  t.mock.timers.enable({ apis: ["Date"], now: T });
  for (const forget of [true, false]) {
    const b = await make(); await b.h.limitsAdd({}); pushes = 0; let h = b.h; b.s.put = async () => { throw new Error(WRITES); };
    for (let i = 0; i < 90; i++) { t.mock.timers.tick(MIN); if (forget) h = new W.Hub({ storage: b.s, blockConcurrencyWhile: f => f() }, {}); await h.check().catch(() => {}); await h.limitsAdd({ err: "write" }).catch(() => {}); }
    assert.equal(pushes, 1, "memory lost: " + forget);
  }
});
test("an expired device, a server that forgot, and two kinds together do not lose the message or repeat it", async t => {
  const W = await import("../worker/src/index.js"), kp = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]), b64 = b => Buffer.from(b).toString("base64url");
  const keys = { p256dh: b64(await crypto.subtle.exportKey("raw", kp.publicKey)), auth: b64(crypto.getRandomValues(new Uint8Array(16))) };
  const real = globalThis.fetch, got = { good: 0, old: 0 }; let down = false; globalThis.fetch = async u => { const k = String(u).endsWith("old") ? "old" : "good"; got[k]++; return new Response(null, { status: k === "old" ? 410 : down ? 503 : 201 }); }; t.after(() => { globalThis.fetch = real; });
  const hubOn = s => new W.Hub({ storage: s, blockConcurrencyWhile: f => f() }, {}), sub = k => ({ endpoint: "https://fcm.googleapis.com/fcm/send/" + k, keys, at: 1 });
  t.mock.timers.enable({ apis: ["Date"], now: T });
  for (const order of [["old", "good"], ["good", "old"]]) {
    const s = db(), h = hubOn(s); await h.key(); order.forEach((k, i) => s.map.set("adminsub:" + i, sub(k))); await h.limitsAdd({}); got.good = 0;
    s.put = s.delete = async () => { throw new Error(WRITES); }; for (let i = 0; i < 20; i++) { t.mock.timers.tick(5000); await h.limitsAdd({ err: "write" }); } assert.equal(got.good, 1, order.join());
  }
  const s = db(), h = hubOn(s); await h.key(); s.map.set("adminsub:a", sub("good")); down = true; await h.limitsAdd({ err: "cpu" }); down = false; got.good = 0;
  for (let i = 0; i < 4; i++) await hubOn(s).limitsAdd({}); assert.equal(got.good, 1, "the server forgot, the store did not");
  down = true; await hubOn(s).limitsAdd({ err: "sub" }); got.good = 0; for (let i = 0; i < 40; i++) await hubOn(s).limitsAdd({ err: "sub" }); assert.equal(got.good, 5, "five retries, then it stops");
  const two = db(), m = fresh(); await addLimits(two, m, {}, T); await unsent(two, m, "cpu", T); await unsent(two, m, "sub", T); assert.deepEqual((await addLimits(two, m, {}, T)).map(x => x.err), ["cpu", "sub"]); assert.deepEqual(await addLimits(two, m, {}, T), []);
  const at = Date.parse("2027-01-04T18:00:00Z"), back = Date.parse("2027-01-05T00:01:00Z"), rec = e => db(new Map([["cf", { at, d: {}, told: "", err: { [e]: "2027-01-04" } }]]));
  assert.deepEqual([await addLimits(rec("cpu"), fresh(), {}, back), await addLimits(rec("write"), fresh(), {}, back)], [[{ err: "stop" }], []]);
});
test("a saved retry does not repeat every minute when writes are blocked and the memory is lost", async () => {
  const s = full(WRITES); s.map.set("cf", { at: T, d: {}, told: "", err: {}, due: ["write"], tries: { day: "2027-01-04", write: 1 } }); let n = 0;
  for (let i = 1; i <= 300; i++) n += (await addLimits(s, fresh(), { err: "write" }, T + i * MIN)).length; assert.equal(n, 1);
});
test("a passing storage failure keeps the message and does not count the same requests twice", async () => {
  const s = db(), m = fresh(), put = s.put; s.put = async () => { throw new Error("Network connection lost."); }; m.write = 3;
  await assert.rejects(addLimits(s, m, { req: 50, hub: 5, err: "cpu" }, T)); s.put = put;
  assert.deepEqual(await addLimits(s, m, { req: 50, hub: 5, err: "cpu" }, T), [{ err: "cpu" }]); const t = (await limitState(s, T)).today; assert.deepEqual([t.req.used, t.hub.used, t.write.used], [50, 6, 4], "3 writes and the report itself");
});
test("when everything fails, an instance reports at most every 5 seconds", async () => {
  const e = edgeMeter(); let n = 0; const hub = { limitsAdd: async () => { n++; throw new Error("x"); } };
  for (let i = 0; i < 1000; i++) { e.hit(); e.fail(new Error(WRITES)); if (e.due(T + i * 10)) await e.send(hub, T + i * 10); } assert.ok(n <= 3, String(n));
});
