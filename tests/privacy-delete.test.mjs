// MKT-13: מה שדף הפרטיות מבטיח על מחיקה, גיבוי וכרטיס השימוש שהוסר, מול הקוד עצמו
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { upsert, remove, backup, restore, restorePre, tidy } from "../lib/pushhub.mjs";
import { people, forgetCard, pruneCards, cardKey, CARD_DAYS } from "../lib/insights.mjs";
import { b64u } from "../lib/webpush.mjs";
import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const read = f => readFile(new URL("../" + f, import.meta.url), "utf8");
const DAY = 86400000, NOW = Date.parse("2026-12-30T12:00:00Z"), ID = "ab".repeat(16);
const p256dh = b64u(Uint8Array.from({ length: 65 }, (_, i) => (i === 0 ? 4 : i))), auth = b64u(new Uint8Array(16).fill(7));
const EP = n => "https://fcm.googleapis.com/fcm/send/u" + n;
const tok = n => String(n).repeat(24).slice(0, 24);
const body = n => ({ sub: { endpoint: EP(n), keys: { p256dh, auth } }, token: tok(n), lat: 32.085312, lon: 34.781812, alerts: ["over"], flights: [], lead: 3, near: 5, lang: "he", quiet: false });
function mem() {
  const m = new Map(), c = v => v === undefined ? v : structuredClone(v);
  return { map: m, get: async k => c(m.get(k)), put: async (k, v) => { m.set(k, c(v)); }, delete: async k => m.delete(k), getAlarm: async () => null, setAlarm: async () => {},
    list: async ({ prefix = "", limit } = {}) => new Map([...m].filter(([k]) => k.startsWith(prefix)).sort((a, b) => a[0] < b[0] ? -1 : 1).slice(0, limit).map(([k, v]) => [k, c(v)])) };
}
const TOKEN = tok(1);
const add = async (s, n, at) => assert.ok(!(await upsert(s, body(n), at)).error);
const subs = s => [...s.map.values()].filter(v => v?.endpoint).map(v => v.endpoint);

test("backup: someone who deleted does not come back when an older file is restored; the others do", async () => {
  const s = mem(); await add(s, 1, NOW); await add(s, 2, NOW);
  const file = await backup(s, NOW + 1000);
  assert.deepEqual(await remove(s, EP(1), TOKEN, NOW + DAY), { ok: true });
  for (const k of [...s.map.keys()]) if (k.startsWith("sub:")) s.map.delete(k); // תקלה שמחקה מנויים
  const r = await restore(s, file, NOW + 2 * DAY); assert.equal(r.ok, true);
  assert.deepEqual(subs(s), [EP(2)]);
  const mark = [...s.map].filter(([k]) => k.startsWith("gone:"));
  assert.equal(mark.length, 2); for (const [k, v] of mark) { assert.equal(typeof v, "number", "only a hash and a time are kept"); assert.ok(!k.includes("fcm") && !k.includes(TOKEN)); }
});
test("backup: deleting and then turning alerts on again is a new choice, so a file made after it restores", async () => {
  const s = mem(); await add(s, 1, NOW); await remove(s, EP(1), TOKEN, NOW + 1000); await add(s, 1, NOW + 2000);
  const file = await backup(s, NOW + 3000);
  for (const k of [...s.map.keys()]) if (k.startsWith("sub:")) s.map.delete(k);
  await restore(s, file, NOW + 4000); assert.deepEqual(subs(s), [EP(1)]);
});
test("backup: the copy kept before a restore does not bring a deleted user back either", async () => {
  const s = mem(); await add(s, 1, NOW); const file = await backup(s, NOW + 1);
  await restore(s, file, NOW + 1000); await remove(s, EP(1), TOKEN, NOW + 2000);
  await restorePre(s, NOW + 3000); assert.deepEqual(subs(s), []);
});
test("deletion covers the records of an earlier push address of the same device, with or without a current one", async () => {
  for (const ep of [EP(7), undefined]) {
    const s = mem(); await add(s, 1, NOW); await add(s, 2, NOW);
    const [k, old] = [...s.map].find(([, v]) => v?.endpoint === EP(1)); // רשומה מלפני שהדפדפן החליף כתובת
    assert.ok(k && old.tokenHash); await remove(s, ep, TOKEN, NOW + 1); assert.deepEqual(subs(s), [EP(2)]);
  }
});
test("a device whose push address changed keeps one record, not an old one with an old location", async () => {
  const s = mem(); await add(s, 1, NOW);
  assert.ok(!(await upsert(s, { ...body(3), token: TOKEN }, NOW + 1)).error); assert.deepEqual(subs(s), [EP(3)]);
});
test("backup: deleting when the server has no record still stops a restore, also under an earlier address", async () => {
  const s = mem(); await add(s, 1, NOW); await add(s, 2, NOW); const file = await backup(s, NOW + 1);
  for (const k of [...s.map.keys()]) if (k.startsWith("sub:")) s.map.delete(k);
  assert.deepEqual(await remove(s, EP(8), TOKEN, NOW + 2, "ip"), { ok: true });
  await restore(s, file, NOW + 3); assert.deepEqual(subs(s), [EP(2)]);
});
test("backup: the copy kept before a restore has a rounded location and loses whoever deletes", async () => {
  const s = mem(); await add(s, 1, NOW); await restore(s, await backup(s, NOW), NOW + 1);
  const pre = await s.get("preRestore"); assert.deepEqual([pre.subs[0].lat, pre.subs[0].lon], [32.09, 34.78]);
  await remove(s, undefined, TOKEN, NOW + 2); assert.ok(!(await s.get("preRestore"))?.subs?.length);
});
test("times on the page: evening-summary records go after 3 days and a pickup flight within the hour", async () => {
  const s = mem(); await add(s, 1, NOW); const k = [...s.map.keys()].find(x => x.startsWith("sub:"));
  await s.put(k, { ...await s.get(k), dx: { day: "2026-12-30", r: "x" }, pickup: { f: "LY1", at: NOW } });
  await tidy(s, NOW + 29 * 3600000); assert.ok((await s.get(k)).pickup); await tidy(s, NOW + 31.5 * 3600000); assert.equal((await s.get(k)).pickup, undefined); assert.ok((await s.get(k)).dx);
  await tidy(s, NOW + 4 * DAY); assert.equal((await s.get(k)).dx, undefined);
});
test("two records of one device: deletion takes both, and a restore brings back only the newer one", async () => {
  const s = mem(); await add(s, 1, NOW); await add(s, 2, NOW); const ks = [...s.map.keys()].filter(k => k.startsWith("sub:")), a = await s.get(ks.find(k => s.map.get(k).endpoint === EP(1)));
  const k2 = ks.find(k => s.map.get(k).endpoint === EP(2)); await s.put(k2, { ...await s.get(k2), tokenHash: a.tokenHash, updated: NOW + 5 }); // כפילות מגרסה קודמת
  const file = await backup(s, NOW + 6); for (const k of ks) s.map.delete(k);
  await restore(s, file, NOW + 7); assert.deepEqual(subs(s), [EP(2)]);
  await s.put(ks.find(k => k !== k2), a); await remove(s, EP(1), TOKEN, NOW + 8); assert.deepEqual(subs(s), []);
});
test("deletion without a record: a refused request does not read the subscribers, and the hourly IP hash goes within the hour", async () => {
  const s = mem(); for (let i = 1; i < 6; i++) await add(s, i, NOW); let reads = 0; const list = s.list; s.list = async o => { if (o.prefix === "sub:") reads++; return list(o); };
  for (let i = 0; i < 30; i++) await remove(s, "", "Y".repeat(20) + String(i).padStart(4, "0"), NOW, "ip");
  assert.equal(reads, 20); s.list = list; await tidy(s, NOW + 61 * 1000); await tidy(s, NOW + 3600000 + 1000);
  assert.equal([...s.map.keys()].filter(k => k.startsWith("gonerl:")).length, 0);
});
test("deletion marks: a stranger can't create one, and they go after 45 days", async () => {
  const s = mem(); await add(s, 1, NOW);
  assert.ok((await remove(s, EP(1), "X".repeat(24), NOW)).error); assert.equal([...s.map.keys()].filter(k => k.startsWith("gone:")).length, 0);
  let blocked = 0; for (let i = 0; i < 40; i++) if ((await remove(s, "", "Y".repeat(20) + String(i).padStart(4, "0"), NOW, "ip")).error) blocked++;
  assert.equal(blocked, 20, "without a record, only a few marks an hour for one address"); assert.equal(subs(s).length, 1);
  for (const k of [...s.map.keys()]) if (k.startsWith("gone")) s.map.delete(k);
  await remove(s, EP(1), TOKEN, NOW); await tidy(s, NOW + 44 * DAY); assert.equal([...s.map.keys()].filter(k => k.startsWith("gone:")).length, 2);
  await tidy(s, NOW + 46 * DAY); assert.equal([...s.map.keys()].filter(k => k.startsWith("gone:")).length, 0);
});

async function worker() {
  const src = (await read("worker/src/index.js")).replace('import { DurableObject } from "cloudflare:workers";', "class DurableObject { constructor(ctx, env) { this.ctx = ctx; this.env = env; } }")
    .replace('import Anthropic from "@anthropic-ai/sdk";', "class Anthropic {}").replace(/from "\.\.\/\.\.\/lib\//g, `from "${new URL("../lib/", import.meta.url).href}`);
  const f = join(await mkdtemp(join(tmpdir(), "sky-mkt13-")), "worker.mjs"); await writeFile(f, src);
  const W = await import(pathToFileURL(f).href), s = mem(), env = { ADMIN_KEY: "k".repeat(20) }, hub = new W.Hub({ storage: s, blockConcurrencyWhile: fn => fn() }, env);
  env.HUB = { idFromName: () => "h", get: () => hub }; return { s, env, app: W.default };
}
test("usage card: an old app that still sends one gets a normal answer and nothing is kept", async () => {
  const { s, env, app } = await worker();
  const r = await app.fetch(new Request("https://sky-above.shiranc86.workers.dev/visit", { method: "POST", headers: { Origin: "https://sky-above.shiranc86.workers.dev", "Content-Type": "text/plain" }, body: JSON.stringify({ id: ID, s: Date.now(), d: 5, p: [], u: [], f: [], h: 1, via: "web", v: "2.58.0", lang: "he" }) }), env, { waitUntil() {} });
  assert.equal(r.status, 200); assert.equal((await r.json()).ok, true); assert.equal([...s.map.keys()].filter(k => k.startsWith("card:")).length, 0);
});
test("usage card: a stored one can still be deleted by its device, and the rest expire after 90 days", async () => {
  const s = mem(), card = { created: NOW, at: NOW, nick: "x", s: [[NOW / 1000, 60, "web"]], w: {}, f: [] };
  await s.put(await cardKey(ID), card); await s.put(await cardKey("cd".repeat(16)), card);
  assert.deepEqual(await forgetCard(s, ID), { ok: true }); assert.equal(s.map.size, 1);
  await pruneCards(s, NOW + (CARD_DAYS + 1) * DAY); assert.equal(s.map.size, 0);
});
test("usage card: opening the app deletes the stored card, and a failed deletion is tried again next time", async () => {
  const [usage, more] = await Promise.all([read("usage.js"), read("more.js")]);
  const line = usage.split("\n").find(l => l.includes('store.get("sky-card")')), drop = more.slice(more.indexOf("async function dropCard"), more.indexOf("function openFeedback("));
  const open = async ok => {
    const ls = new Map([["sky-card", { on: true, id: "new", del: ["old"] }]]), sent = [];
    new Function("DEMO", "store", "localStorage", "fetch", "pushApi", "location", "more", drop + "\n" + line)(false, { get: (k, d) => ls.get(k) ?? d }, { removeItem: k => ls.delete(k) },
      async (u, o) => { sent.push(u + " " + JSON.parse(o.body).id); return { ok, status: 500 }; }, () => "", { origin: "https://x" }, async () => {});
    await new Promise(r => setTimeout(r, 5)); return { sent, left: ls.has("sky-card") };
  };
  assert.deepEqual(await open(true), { sent: ["https://x/visit/forget old", "https://x/visit/forget new"], left: false });
  assert.equal((await open(false)).left, true, "the id stays, or the card could never be deleted");
});
test("admin: the users list has no visits, planes or guesses about people", () => {
  const out = people([{ id: "a1", updated: 1, meta: { city: "Haifa", country: "IL", device: "iPhone" }, settings: { lang: "he", flights: ["LY1"] } }, { id: "b2", updated: 5, meta: null, settings: null }]);
  assert.deepEqual(out.people.map(u => u.id), ["b2", "a1"]); assert.ok(out.people.every(u => u.nick && !("card" in u)));
  assert.deepEqual(out.totals, { users: 2, followers: 1, cities: [{ k: "Haifa|IL", n: 1 }], countries: [{ k: "IL", n: 1 }], devices: [{ k: "iPhone", n: 1 }], langs: [{ k: "he", n: 1 }] });
});
test("app: deletion reaches the server without a push subscription, and stops when the server or the friends challenge fails", async () => {
  const [appJs, ideas6] = await Promise.all([read("app.js"), read("ideas6.js")]);
  const fn = appJs.slice(appJs.indexOf("async function unsub()"), appJs.indexOf('$("push-off").addEventListener('));
  const run = async (token, ok, sub = null) => { const sent = [];
    await new Function("navigator", "store", "fetch", "pushApi", "pushToken", "const swR = async () => navigator.serviceWorker.ready;" + fn + "return unsub();")({ serviceWorker: { ready: Promise.resolve({ pushManager: { getSubscription: async () => sub } }) } }, { get: () => token },
      async (_u, o) => { sent.push(JSON.parse(o.body)); return { ok, status: 500 }; }, () => "", () => token); return sent; };
  const [m] = await run(TOKEN, true); assert.deepEqual([m.token, Math.abs(m.at - Date.now()) < 5000, Object.keys(m).length], [TOKEN, true, 2], "the time lets the server refuse a registration sent earlier"); assert.deepEqual(await run("", true), []);
  let off = 0; const sub = { endpoint: EP(1), unsubscribe: async () => { off++; } };
  await assert.rejects(run(TOKEN, false, sub)); assert.equal(off, 0); await run(TOKEN, true, sub); assert.equal(off, 1);
  const lv = ideas6.slice(ideas6.indexOf("async function leave("), ideas6.indexOf("function table("));
  const leave = async (must, r) => { let kept = true; await new Function("grp", "post", "setIS", "must", lv + "return leave(must);")(() => ({ id: "a", mid: "b" }), async () => r, () => { kept = false; }, must).catch(() => {}); return kept; };
  assert.equal(await leave(true, { ok: false, status: 429 }), true, "the ID stays, so the row can still be deleted"); assert.equal(await leave(true, { ok: true }), false); assert.equal(await leave(undefined, { ok: false }), false);
});
test("a registration sent before the deletion and arriving after it is refused; turning alerts on again works", async () => {
  for (const was of [true, false]) {
    const s = mem(); if (was) await add(s, 1, NOW);
    assert.deepEqual(await remove(s, EP(1), TOKEN, NOW + 1000, null, 5000), { ok: true });
    assert.ok((await upsert(s, { ...body(1), at: 4000 }, NOW + 1200)).error); assert.ok((await upsert(s, { ...body(3), token: TOKEN, at: 4999 }, NOW + 1300)).error); assert.deepEqual(subs(s), []);
    assert.ok(!(await upsert(s, { ...body(2), at: 4000 }, NOW + 1400)).error, "another device");
    assert.ok(!(await upsert(s, { ...body(1), at: 5001 }, NOW + 1500)).error); assert.deepEqual(subs(s).sort(), [EP(1), EP(2)]);
  }
});
test("a phone clock that moved back does not block alerts for long, and the mark is cleaned up", async () => {
  const s = mem(); await remove(s, EP(1), TOKEN, NOW, null, 9e15); assert.ok((await upsert(s, { ...body(1), at: NOW }, NOW + 1000)).error);
  assert.ok(!(await upsert(s, { ...body(1), at: NOW }, NOW + 11 * 60000)).error);
  await tidy(s, NOW + 2 * 3600000); assert.equal([...s.map.keys()].filter(k => k.startsWith("goneat:")).length, 0);
  const o = mem(); await remove(o, EP(1), TOKEN, NOW, null, "x"); assert.ok(!(await upsert(o, { ...body(1), at: 1 }, NOW + 1)).error, "an older app version sends no time");
});
