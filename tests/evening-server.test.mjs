// תיקוני הערב, 24.12.2026 (2.53.3): שרת, מסך הניהול ושירות הרקע.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile, writeFile, mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import vm from "node:vm";
import { cleanRecord } from "../lib/flights.mjs";
import { run, weeklyCheck, expiryNotice, digests, pickups, STILL_ON, WEEK_MS } from "../lib/pushhub.mjs";
import { overview } from "../lib/adminops.mjs";
import { captureBrowser, captureWorker, SENT_RESET_MS } from "../lib/sentry.mjs";
const root = new URL("../", import.meta.url), read = f => readFile(new URL(f, root), "utf8");
const DAY = 864e5, EVE = Date.UTC(2026, 11, 22, 16, 30); // 18:30 בישראל
const quiet = async f => { const l = console.log; console.log = () => {}; try { return await f(); } finally { console.log = l; } };
function mem(seed = {}) {
  const m = new Map(Object.entries(seed)), c = v => v === undefined ? v : structuredClone(v); let puts = 0;
  return { map: m, get puts() { return puts; }, get: async k => c(m.get(k)), put: async (k, v) => { puts++; m.set(k, c(v)); }, delete: async k => m.delete(k), getAlarm: async () => null, setAlarm: async () => {},
    list: async ({ prefix = "" } = {}) => new Map([...m].filter(([k]) => k.startsWith(prefix)).map(([k, v]) => [k, c(v)])) };
}
const sub = (o = {}) => ({ endpoint: "https://fcm.googleapis.com/x", keys: { p256dh: "k", auth: "a" }, lat: 32.08, lon: 34.78, alerts: ["over"], flights: [], lead: 3, near: 5, lang: "en", quiet: false, zone: "Asia/Jerusalem", updated: EVE - DAY, locAt: EVE - DAY, created: EVE - 30 * DAY, lastOkPushAt: EVE - 8 * DAY, ...o });

test("weekly check: a failed one is tried again the next evening, not the same evening, and arrives once", async () => {
  for (const bad of [500, 0]) {
    const s = mem({ "sub:a": sub() }), got = []; let code = bad, tries = 0;
    const go = now => weeklyCheck(s, [["sub:a", s.map.get("sub:a")]], async (_, p) => { tries++; if (!code) throw new Error("net"); if (code === 201) got.push(p.title); return code; }, {}, now);
    await go(EVE); await go(EVE + 60000); await go(EVE + 2 * 3600000); assert.equal(tries, 1, "one try in an evening");
    code = 201; await go(EVE + DAY); await go(EVE + DAY + 60000); await go(EVE + 2 * DAY);
    assert.deepEqual(got, [STILL_ON.en.title]);
    await go(EVE + DAY + WEEK_MS); assert.equal(got.length, 2, "and again a week later");
  }
});
test("a rejected (400) push pauses the subscriber in all four side messages, like a regular alert", async () => {
  const send = async () => 400, paused = s => s.map.get("sub:a").disabledUntil > 0 && s.map.get("sub:a").pushError === 400;
  const a = mem({ "sub:a": sub() }); await weeklyCheck(a, [["sub:a", sub()]], send, {}, EVE); assert.ok(paused(a), "weekly check");
  const x = sub({ updated: EVE - 40 * DAY }), b = mem({ "sub:a": x }); await expiryNotice(b, [["sub:a", x]], send, {}, EVE); assert.ok(paused(b), "expiry");
  const n8 = Date.UTC(2026, 11, 22, 18, 5), d = sub({ digest: true }), c = mem({ "sub:a": d, "dg:a": { day: "2026-12-22", n: 2, names: [] } }); await digests(c, [["sub:a", d]], send, {}, n8); assert.ok(paused(c), "digest");
  const p = sub({ pickup: { f: "LY316", at: EVE - 3600000 } }), e = mem({ "sub:a": p });
  await pickups(e, [["sub:a", p]], send, {}, EVE, async dir => dir === "A" ? [{ flight: "LY316", est: "2026-12-22T18:50", sched: "2026-12-22T18:50", status: { en: "ON TIME" }, city: { en: "London" } }] : []); assert.ok(paused(e), "pickup");
});
test("weekly check says only what the server knows: what it sent, not what flew over", () => {
  assert.doesNotMatch(STILL_ON.he.body, /לא עבר|הכל עובד/); assert.doesNotMatch(STILL_ON.en.body, /passed over|Everything works/);
  assert.match(STILL_ON.he.body, /לא שלחנו/); assert.match(STILL_ON.en.body, /We sent you no/);
});

const raw = (hex, o = {}) => cleanRecord({ hex, t: "B738", lat: 32.9, lon: 34.78, track: 0, gs: 300, alt_baro: 9000, seen_pos: 0, type: "adsb_icao", ...o });
test("planes in the air without a direction or speed are counted per day, with no extra storage writes, and shown to the admin", () => quiet(async () => {
  const N = Date.UTC(2026, 11, 24, 12), full = [raw("abc121"), raw("abc122")], mixed = [raw("abc121"), raw("abc122", { track: undefined }), raw("abc123", { gs: undefined }), raw("abc124", { alt_baro: "ground", track: undefined }), raw("abc125", { track: undefined, true_heading: 90 })];
  const go = async list => { const s = mem({ "sub:aaaaaaaaaaaa": sub({ updated: N, locAt: N }) }); await run(s, async () => list, async () => 201, N); return s; };
  const a = await go(full), b = await go(mixed), q = async s => { const { air, nomo } = (await overview(s, { daily: 900, now: N })).posq; return { air, nomo }; };
  assert.deepEqual(await q(a), { air: 2, nomo: 0 }); assert.deepEqual(await q(b), { air: 4, nomo: 2 }); assert.equal(a.puts, b.puts);
  assert.deepEqual((({ air, nomo }) => ({ air, nomo }))((await overview(mem({ "md:2026-12-23": { posq: { n: 5, est: 0, low: 0, jump: 0 } } }), { daily: 900, now: N })).posq), { air: 0, nomo: 0 }, "days from before the counter");
}));
test("the admin is warned when alerts are sent but not shown, only for phones with enough alerts and a fresh report", async () => {
  const N = Date.UTC(2026, 11, 24, 12), at = N - 3600000;
  const warn = async shown => (await overview(mem({ "sub:a": sub({ updated: N, ...(shown ? { shown } : {}) }) }), { daily: 900, now: N })).problems.find(p => p.code === "push_gap");
  assert.deepEqual(await warn({ n: 4, base: 0, sent: 20, at }), { code: "push_gap", level: "yellow", n: 1 });
  assert.equal(await warn({ n: 17, base: 0, sent: 20, at }), undefined, "small gap");
  assert.equal(await warn({ n: 1, base: 0, sent: 6, at }), undefined, "few alerts");
  assert.equal(await warn(null), undefined, "never reported"); assert.equal(await warn({ n: 4, base: 0, sent: 20, at: N - 10 * DAY }), undefined, "an old report");
});

const env = { SENTRY_DSN: "https://0123456789abcdef0123456789abcdef@o1.ingest.us.sentry.io/42", SENTRY_UNTIL: new Date(Date.now() + 2 * DAY).toISOString() };
test("sentry: a fault repeated by the scheduled run is sent once a day, and browser errors never silence the server", async () => {
  let n = 0; const ok = async () => { n++; return { ok: true, status: 200 }; }, now = Date.now(), at = { path: "/scheduled" };
  const down = async () => { n++; return { ok: false, status: 500 }; };
  assert.equal((await captureWorker(env, new RangeError("x"), at, down, now)).sent, false); for (let i = 1; i < 500; i++) await captureWorker(env, new RangeError("x"), at, down, now + i * 10); assert.equal(n, 1, "no storm while Sentry is down"); n = 0;
  for (let i = 1; i <= 10; i++) await captureWorker(env, new RangeError("x"), at, ok, now + i * 60000);
  assert.equal(n, 1, "a failed delivery is tried again, a delivered one is not"); await captureWorker(env, new RangeError("x"), at, ok, now + SENT_RESET_MS + 60000); assert.equal(n, 2, "still broken a day later");
  for (let i = 0; i < 70; i++) await captureBrowser(env, { name: "E" + i, frames: [] }, ok); assert.equal(n, 62, "browser cap");
  assert.equal((await captureWorker(env, new SyntaxError("x"), { path: "/api/planes" }, ok, now + SENT_RESET_MS + 60000)).sent, true);
  assert.equal((await captureWorker({}, new Error("x"), at, ok)).off, true);
});

async function worker() {
  let src = await read("worker/src/index.js");
  src = src.replace('import { DurableObject } from "cloudflare:workers";', "class DurableObject { constructor(ctx, env) { this.ctx = ctx; this.env = env; } }").replace('import Anthropic from "@anthropic-ai/sdk";', "class Anthropic {}").replace(/from "\.\.\/\.\.\/lib\//g, `from "${new URL("lib/", root).href}`);
  const f = join(await mkdtemp(join(tmpdir(), "sky-eve-")), "worker.mjs"); await writeFile(f, src);
  const W = await import(pathToFileURL(f).href), s = mem(), e = {}, hub = new W.Hub({ storage: s, blockConcurrencyWhile: fn => fn() }, e); e.HUB = { idFromName: () => "h", get: () => hub };
  return { W, s, hub, env: e };
}
const O = "https://sky-above.shiranc86.workers.dev", post = (p, body, ip = "8.8.4.4") => new Request(O + p, { method: "POST", body, headers: { Origin: O, "CF-Connecting-IP": ip } });
test("worker: our own TypeError is a 500 in the incident log; broken input is still a 400 and is not logged", () => quiet(async () => {
  const { W, s, hub, env: e } = await worker(), jobs = [], ctx = { waitUntil: p => jobs.push(p) };
  for (const [i, b] of ["{", "null", "[]", "5", '{"sub":5}', '{"sub":{"endpoint":{}}}', '{"lat":{"valueOf":1,"toString":1}}'].entries()) assert.equal((await W.default.fetch(post("/push/sub", b, "7.7.7." + i), e, ctx)).status, 400, b);
  for (const [i, p] of ["/push/unsub", "/push/mute", "/push/shown", "/push/busy", "/push/test", "/group/score", "/group/view", "/group/leave"].entries()) { const v = '{"toString":1,"valueOf":1}', r = await W.default.fetch(post(p, `{"endpoint":${v},"token":${v},"code":${v},"id":${v},"n":${v},"score":${v},"hex":${v},"name":${v}}`, "7.7.8." + i), e, ctx); assert.ok(r.status < 500, p + r.status); }
  await Promise.all(jobs); assert.equal((await s.list({ prefix: "inc:" })).size, 0);
  hub.busy = async () => { throw new TypeError("secret text"); }; const r = await W.default.fetch(post("/push/busy", "{}"), e, ctx);
  assert.equal(r.status, 500); assert.deepEqual(await r.json(), { error: "server error" }); await Promise.all(jobs);
  const inc = [...(await s.list({ prefix: "inc:" })).values()]; assert.equal(inc.length, 1); assert.equal(inc[0].d, "TypeError");
}));
test("worker: the scheduled run sends the same fault to Sentry once", () => quiet(async () => {
  const { W, env: e } = await worker(), f0 = globalThis.fetch; let n = 0; globalThis.fetch = async () => { n++; return new Response("{}"); };
  e.HUB = { idFromName: () => "h", get: () => ({ check: async () => { throw new URIError("x"); } }) }; Object.assign(e, env);
  try { for (let i = 0; i < 10; i++) { let p; await W.default.scheduled({}, e, { waitUntil: x => { p = x; } }); await p; } } finally { globalThis.fetch = f0; }
  assert.equal(n, 1);
}));

// ---------- שירות הרקע: עדכון שבו קובץ עיצוב אחד נכשל ----------
const res = (body, ok = true) => ({ ok, status: ok ? 200 : 503, body, clone() { return res(body, ok); }, text: async () => body });
async function sw(fail) {
  const code = await read("sw.js"), ver = code.match(/const VERSION = "([\d.]+)"/)[1], stores = new Map([["sky-old", new Map([["app.js", res("old")]])], ["sky-static", new Map(["ui8.css", "dark.css", "lf.js"].map(f => [f, res("old")]))]]), on = {}; let skipped = false;
  const st = n => stores.get(n) || stores.set(n, new Map()).get(n), key = k => typeof k === "string" ? k : k.url;
  const caches = { keys: async () => [...stores.keys()], delete: async n => stores.delete(n), open: async n => ({ match: async k => st(n).get(key(k)), put: async (k, v) => { st(n).set(key(k), v); }, delete: async k => st(n).delete(key(k)), keys: async () => [...st(n).keys()].map(u => ({ url: "https://e.com/" + u })) }) };
  const self = { addEventListener: (k, f) => { on[k] = f; }, registration: { scope: "https://e.com/" }, skipWaiting: async () => { skipped = true; }, clients: { claim: async () => {} } };
  vm.runInNewContext(code, { self, caches, location: { origin: "https://e.com" }, URL, Response, AbortSignal, Request: class { constructor(url) { this.url = url; } }, console,
    fetch: async r => { const p = key(r).replace("https://e.com/", ""); return p === fail ? res("", false) : res(p === "changelog.js" ? `APP_VERSION = "${ver}"` : "new"); } });
  const fire = async k => { const w = []; on[k]({ waitUntil: p => w.push(p) }); await w[0]; await Promise.all(w); };
  let failed = false; try { await fire("install"); } catch { failed = true; } if (!failed) await fire("activate");
  const get = async p => { const e = { request: { url: "https://e.com/" + p, method: "GET" }, waitUntil() {}, respondWith(x) { this.r = x; } }; on.fetch(e); return (await e.r).body; };
  return { failed, skipped: () => skipped, get, stores };
}
test("update: a style or map file that fails to download keeps the whole old version; otherwise everything is new", async () => {
  for (const f of ["ui8.css", "dark.css", "lf.js"]) { const w = await sw(f); assert.equal(w.failed, true, f); assert.equal(w.skipped(), false); assert.ok(w.stores.has("sky-old")); }
  const w = await sw(null); assert.equal(w.failed, false); for (const f of ["app.js", "ui8.css", "dark.css", "lf.js"]) assert.equal(await w.get(f), "new", f);
});
test("speech route: an odd language value is a 400, not a crash", async () => {
  const { handleTts } = await import("../lib/tts.mjs");
  const r = await handleTts(post("/api/tts", '{"text":"hi","lang":{"toString":1,"valueOf":1}}'), { AZURE_SPEECH_KEY: "k", AZURE_SPEECH_REGION: "westeurope" }, {}, "x"); assert.equal(r.status, 400);
});
test("worker: a body cut off in the middle is a 400, not a server error", () => quiet(async () => {
  const { W, env: e } = await worker(), body = new ReadableStream({ pull(c) { c.error(new TypeError("cut")); } });
  assert.equal((await W.default.fetch(new Request(O + "/push/sub", { method: "POST", body, duplex: "half", headers: { Origin: O, "CF-Connecting-IP": "7.7.9.1" } }), e, { waitUntil() {} })).status, 400);
}));
