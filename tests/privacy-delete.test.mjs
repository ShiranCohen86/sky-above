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
const DAY = 86400000, NOW = Date.parse("2026-12-30T12:00:00Z"), TOKEN = "T".repeat(24), ID = "ab".repeat(16);
const p256dh = b64u(Uint8Array.from({ length: 65 }, (_, i) => (i === 0 ? 4 : i))), auth = b64u(new Uint8Array(16).fill(7));
const EP = n => "https://fcm.googleapis.com/fcm/send/u" + n;
const body = n => ({ sub: { endpoint: EP(n), keys: { p256dh, auth } }, token: TOKEN, lat: 32.085312, lon: 34.781812, alerts: ["over"], flights: [], lead: 3, near: 5, lang: "he", quiet: false });
function mem() {
  const m = new Map(), c = v => v === undefined ? v : structuredClone(v);
  return { map: m, get: async k => c(m.get(k)), put: async (k, v) => { m.set(k, c(v)); }, delete: async k => m.delete(k), getAlarm: async () => null, setAlarm: async () => {},
    list: async ({ prefix = "", limit } = {}) => new Map([...m].filter(([k]) => k.startsWith(prefix)).sort((a, b) => a[0] < b[0] ? -1 : 1).slice(0, limit).map(([k, v]) => [k, c(v)])) };
}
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
  assert.equal(mark.length, 1); assert.equal(typeof mark[0][1], "number", "only a hash and a time are kept"); assert.ok(!mark[0][0].includes("fcm"));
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
test("deletion marks: a stranger can't create one, and they go after 45 days", async () => {
  const s = mem(); await add(s, 1, NOW);
  assert.ok((await remove(s, EP(1), "X".repeat(24), NOW)).error); await remove(s, EP(9), TOKEN, NOW);
  assert.equal([...s.map.keys()].filter(k => k.startsWith("gone:")).length, 0);
  await remove(s, EP(1), TOKEN, NOW); await tidy(s, NOW + 44 * DAY); assert.equal([...s.map.keys()].filter(k => k.startsWith("gone:")).length, 1);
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
