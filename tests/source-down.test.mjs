// SCAN-39: כשמקור המטוסים לא עונה אומרים את זה, גם לטלפון סגור. SCAN-38: לא שואלים את השרת מהר יותר מהקצב שבו הנתון מתחדש
import { test } from "node:test"; import assert from "node:assert/strict"; import { readFileSync } from "node:fs"; import vm from "node:vm";
import { sourceDownNotice, SRC_TOLD_MS } from "../lib/pushhub.mjs";
const read = f => readFileSync(new URL("../" + f, import.meta.url), "utf8"), app = read("app.js");
const NOW = Date.parse("2026-12-20T10:00:00Z");
const sub = (n, x = {}) => ({ endpoint: "https://fcm.googleapis.com/fcm/send/" + n, keys: { p256dh: "p", auth: "a" }, lat: 32, lon: 34.8, alerts: ["over"], lang: "he", updated: NOW, quiet: false, ...x });
const mem = o => { const m = new Map(Object.entries(o)); return { m, get: async k => m.get(k), put: async (k, v) => { m.set(k, v); }, delete: async k => m.delete(k), list: async ({ prefix }) => new Map([...m].filter(([k]) => k.startsWith(prefix))) }; };
test("outage: each phone that waits for an alert is told once, not in quiet hours, and only again after six hours", async () => {
  const s = mem({ "sub:a": sub("a"), "sub:b": sub("b", { lang: "en" }), "sub:idle": sub("idle", { alerts: [] }), "sub:paused": sub("paused", { disabledUntil: NOW + 1e9 }), "sub:night": sub("night", { quiet: true, quietFrom: 0, quietTo: 23, tz: 0 }) });
  const sent = [], send = async (x, p) => { sent.push([x.endpoint.split("/").pop(), p.title]); return 201; }, go = at => sourceDownNotice(s, send, {}, at);
  await go(NOW); assert.deepEqual(sent.map(x => x[0]).sort(), ["a", "b"]); assert.match(sent[0][1] + sent[1][1], /מקור המטוסים לא עונה/); assert.match(sent[0][1] + sent[1][1], /not responding/);
  await go(NOW + 60000); await go(NOW + SRC_TOLD_MS - 1); assert.equal(sent.length, 2, "one message for one outage"); await go(NOW + SRC_TOLD_MS); assert.equal(sent.length, 4);
});
test("outage: the run's call budget is kept, and a dead address is removed", async () => {
  const s = mem({ "sub:a": sub("a"), "sub:b": sub("b"), "sub:c": sub("c") }); let left = 2; const sent = [];
  await sourceDownNotice(s, async x => { sent.push(x.endpoint.split("/").pop()); return x.endpoint.endsWith("/a") ? 410 : 201; }, {}, NOW, () => left-- > 0); assert.deepEqual(sent, ["a", "b"]); assert.deepEqual([...s.m.keys()].filter(k => k.startsWith("sub:")).sort(), ["sub:b", "sub:c"]);
});
test("outage: a send that was not delivered is tried again after ten minutes, not every minute", async () => {
  for (const code of [0, 429, 500]) { const s = mem({ "sub:a": sub("a") }); let n = 0; const send = async () => { n++; return code; };
    for (const m of [0, 1, 9, 10]) await sourceDownNotice(s, send, {}, NOW + m * 60000); assert.equal(n, 2, "status " + code); }
});
test("outage: the server sends it after ten failed minutes", () => {
  const w = read("worker/src/index.js"); assert.match(w, /res\.failStreak >= FAIL_ALERT_RUNS && res\.fetchFail > 0\) await sourceDownNotice\(/);
});
const cut = app.slice(app.indexOf("async function load(force)"), app.indexOf("\n}\n", app.indexOf("async function load(force)")) + 3);
const load = async (planes, { picked = null, stale = false, fail = 0 } = {}) => {
  const notes = [], box = { DEMO: false, AbortController, noteKind: "data", planes, picked, store: { set() {} }, noSrc: () => "NOSRC", fetchLive: async () => { if (fail) throw Object.assign(new Error("x"), { code: fail }); return { ac: [], stale }; }, ingest() {}, $: () => ({}), note: t => notes.push(t), t: k => k }; box.self = box;
  const l = vm.runInNewContext("let loadSeq = 0, fails = 0, loadCtl = null, loadInFlight = false, nextLoadAt = 0, loadTimer = 0, lastDataAt = 0, okAt = 0, failWhy = '', dataPartial, dataStale;\n" + cut + "\n({ load, state: () => ({ nextLoadAt, failWhy }) });", box);
  const t = Date.now(); await l.load(true); return { wait: Math.round((l.state().nextLoadAt - t) / 1000), why: l.state().failWhy, notes };
};
const plane = x => new Map([["a", x]]);
test("SCAN-38: never faster than every 12 seconds, and slower when the sky is empty", async () => {
  assert.equal((await load(plane({}))).wait, 15);
  for (const o of [{ picked: "a" }, { stale: true }]) assert.equal((await load(plane({}), o)).wait, 12); assert.equal((await load(plane({ approaching: true }))).wait, 12);
});
test("SCAN-38: an empty sky is asked about every 30 seconds, a failure keeps its quick retry", async () => {
  const src = read("ideas5.js"), i = src.indexOf("const IDLE_MS"), ctx = { Date: { now: () => NOW }, fails: 0, picked: null, nextLoadAt: 0, planes: new Map(), self: {}, addEventListener() {}, load: async () => { ctx.nextLoadAt = NOW + 15000; } };
  vm.createContext(ctx); vm.runInContext(src.slice(i, src.indexOf("load.__i5 = true;", i)) + "load.__i5 = true; }", ctx);
  await ctx.load(); assert.equal(ctx.nextLoadAt, NOW + 30000); assert.equal(ctx.self.staleS, 60);
  ctx.fails = 1; await ctx.load(); assert.equal(ctx.nextLoadAt, NOW + 15000);
});
test("SCAN-39: a 502 from our server says that the plane source is down", async () => {
  const r = await load(new Map(), { fail: 502 }); assert.deepEqual([r.why, r.notes], ["NOSRC", ["NOSRC"]]);
  assert.deepEqual((await load(new Map(), { fail: 500 })).notes, ["noData"]);
  assert.match(read("ui8.js"), /noSrc: "מקור המטוסים לא עונה, אין התראות כרגע"/); assert.match(read("now.js"), /srcT: "מקור המטוסים לא עונה/);
  assert.match(app, /fails>2&&failWhy==self\.noSrc\?\.\(\)\?failWhy:t\("statusReconnect"/); // גם אחרי שכבר היו נתונים
});
