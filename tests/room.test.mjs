// מקום לכולם: מנויים זמניים, תגובות, קבוצות וכניסת מנהל לא יכולים למלא או לחסום מקום של אחרים
import { createECDH, randomBytes } from "node:crypto";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { upsert, remove, setMaxSubs, isUnverified, deadSubRank, MAX_UNVERIFIED, RECHECKS, recheckTemp, backup, restore, run } from "../lib/pushhub.mjs";
import { adminAttempt, saveNote, dayRoom, NOTES_PER_DAY } from "../lib/feedback.mjs";
import { groupNew, groupScore, GROUPS_PER_DAY, LONE_GROUP_MS, NEW_PER_HOUR } from "../lib/groups.mjs";
import { OFFICIAL_ORIGINS } from "../lib/cors.mjs";

const NOW = Date.UTC(2026, 11, 30, 10), H = 3600000;
const p256dh = createECDH("prime256v1").generateKeys("base64url"), auth = randomBytes(16).toString("base64url"); // מפתחות חדשים בכל הרצה, כמו של דפדפן
function mem() {
  const m = new Map(), c = v => v === undefined ? v : structuredClone(v), s = { m, writes: 0 };
  s.get = async k => c(m.get(k)); s.put = async (k, v) => { s.writes++; m.set(k, c(v)); };
  s.delete = async k => { s.writes++; return Array.isArray(k) ? k.filter(x => m.delete(x)).length : m.delete(k); };
  s.list = async ({ prefix = "", reverse, limit = Infinity } = {}) => { const a = [...m].filter(([k]) => k.startsWith(prefix)).sort((x, y) => x[0] < y[0] ? -1 : 1); if (reverse) a.reverse(); return new Map(a.slice(0, limit).map(([k, v]) => [k, c(v)])); };
  return s;
}
const body = (n, keys = { p256dh, auth }) => ({ sub: { endpoint: "https://fcm.googleapis.com/fcm/send/" + n, keys }, token: "tok_" + String(n).padStart(20, "x"), lat: 32, lon: 34.8, alerts: ["over"], lead: 3, near: 5, lang: "he", quiet: false });
const subs = s => [...s.m].filter(([k]) => k.startsWith("sub:")).map(([, v]) => v);

test("a key no browser can create is refused before any push or record", async () => {
  const s = mem(); let sent = 0;
  const bad = Buffer.from(Uint8Array.from({ length: 65 }, (_, i) => i ? i : 4)).toString("base64url");
  assert.equal((await upsert(s, body(1, { p256dh: bad, auth }), NOW, "a", async () => { sent++; return 0; })).error, "bad endpoint");
  assert.equal(sent, 0); assert.equal(subs(s).length, 0);
  assert.equal((await upsert(s, body(1), NOW, "a", async () => 201)).ok, true); assert.equal(isUnverified(subs(s)[0]), false);
});
test("unverified devices share a small temporary space and never block a real one", async () => {
  const s = mem(); setMaxSubs(30);
  try {
    for (let i = 0; i < 5; i++) await upsert(s, body("real" + i), NOW, "r" + i, async () => 201);
    for (let i = 0; i < 60; i++) assert.equal((await upsert(s, body("t" + i), NOW + i, "w" + i, async () => 0)).error, i < MAX_UNVERIFIED ? undefined : "full", "told, not dropped later in silence");
    assert.equal(subs(s).filter(isUnverified).length, MAX_UNVERIFIED);
    for (let i = 5; i < 30; i++) assert.equal((await upsert(s, body("real" + i), NOW + 1000, "r" + i, async () => 201)).ok, true, "real " + i);
    assert.equal(subs(s).filter(x => !isUnverified(x)).length, 30, "real devices take the place of temporary ones");
    assert.equal((await upsert(s, body("one-more"), NOW + 2000, "z", async () => 201)).error, "full", "a real device is never pushed out");
  } finally { setMaxSubs(300); }
});
test("a device that joined during a push outage is checked again by the server and stays", async () => {
  const s = mem(); await upsert(s, body("a"), NOW, "a", async () => 0); const x = () => subs(s)[0]; assert.equal(isUnverified(x()), true); assert.equal(deadSubRank(x(), NOW), 0);
  const tick = (at, st, spend) => recheckTemp(s, [...s.m].filter(([k]) => k.startsWith("sub:")), async () => { sent++; return st; }, {}, at, spend); let sent = 0;
  await tick(NOW + H / 2, 201); assert.equal(sent, 0, "at most once an hour"); await tick(NOW + H, 0); await tick(NOW + H + 60000, 0); assert.equal(sent, 1);
  await tick(NOW + 2 * H, 201); assert.equal(sent, 1, "the wait grows after a failure"); await tick(NOW + 3 * H, 201, () => false); assert.equal(sent, 1, "inside the call budget"); await tick(NOW + 3 * H, 201); assert.equal(isUnverified(x()), false); assert.equal(x().pushError, undefined);
  await upsert(s, body("b"), NOW + 80 * H, "b", async () => 201); assert.equal(subs(s).length, 2, "still here days later");
});
test("a temporary device leaves only after a day of failed checks, or when the push service says it is gone", async () => {
  const s = mem(); await upsert(s, body("a"), NOW, "a", async () => 0); await upsert(s, body("g"), NOW, "g", async () => 0);
  const tick = (at, f) => recheckTemp(s, [...s.m].filter(([k]) => k.startsWith("sub:")), f, {}, at);
  await tick(NOW + H, async x => x.endpoint.endsWith("g") ? 410 : 0); assert.equal(subs(s).length, 1);
  await upsert(s, body("n"), NOW + 25 * H, "n", async () => 201); assert.equal(subs(s).length, 2, "a day without enough checks deletes nobody");
  for (let i = 0; i < RECHECKS; i++) await tick(NOW + (26 + i * 6) * H, async () => 0); assert.deepEqual(subs(s).map(x => x.endpoint.slice(-1)), ["n"]);
});
test("a veteran device that got a new address during an outage is accepted even with no temporary room, and becomes regular", async () => {
  const s = mem(); await upsert(s, body("old"), NOW, "a", async () => 201); const T = NOW + 30 * H;
  for (let i = 0; i < MAX_UNVERIFIED; i++) await upsert(s, body("t" + i), T, "w" + i, async () => 0);
  assert.equal((await upsert(s, { ...body("new"), token: body("old").token }, T, "a", async () => 0)).ok, true);
  const x = () => subs(s).find(v => v.endpoint.endsWith("new")); assert.ok(x()); assert.ok(!subs(s).some(v => v.endpoint.endsWith("old")));
  await recheckTemp(s, [...s.m].filter(([, v]) => v?.endpoint?.endsWith("new")), async () => 201, {}, T + H); assert.equal(isUnverified(x()), false);
});
test("one real address cannot be moved again and again to fill the room", async () => {
  const s = mem(); let ok = 0;
  for (let i = 0; i < 60; i++) { const token = "chain_" + String(i).padStart(16, "x"); await upsert(s, { ...body("real"), token }, NOW + i, "a" + i, async () => 201); if ((await upsert(s, { ...body("f" + i), token }, NOW + i, "b" + i, async () => 0)).ok) ok++; }
  assert.equal(ok, MAX_UNVERIFIED); assert.ok(subs(s).filter(v => !isUnverified(v)).length <= 1);
});
test("an old record that was never verified gives no extra room when its address changes", async () => {
  const s = mem(); await upsert(s, body("old"), NOW, "a", async () => 0);
  const [k, v] = [...s.m].find(([k]) => k.startsWith("sub:")); s.m.set(k, { ...v, created: NOW - 99 * H });
  for (let i = 0; i < MAX_UNVERIFIED; i++) s.m.set("sub:pad" + i, { ...v, endpoint: v.endpoint + i, tokenHash: "0".repeat(64) });
  assert.equal((await upsert(s, { ...body("new"), token: body("old").token }, NOW + H, "a", async () => 0)).error, "full");
});
test("the minute run itself checks temporary devices: five at once, side by side, never in quiet hours", async () => {
  const s = mem(); for (let i = 0; i < 7; i++) await upsert(s, body("t" + i), NOW, "w" + i, async () => 0);
  let now = 0, top = 0; const to = []; const send = async x => { to.push(x.endpoint.split("/").pop()); top = Math.max(top, ++now); await new Promise(r => setTimeout(r, 5)); now--; return 201; };
  await run(s, async () => [], send, NOW + H); assert.equal(to.length, 5); assert.equal(top, 5); await run(s, async () => [], send, NOW + H + 60000);
  assert.equal(subs(s).filter(v => !isUnverified(v) && v.endpoint.includes("/t")).length, 7);
  const Q = mem(); await upsert(Q, body("n"), NOW, "n", async () => 0); const [k, v] = [...Q.m].find(([k]) => k.startsWith("sub:")); let n = 0;
  await recheckTemp(Q, [[k, v]].map(([a, b]) => { const c = { ...b, quiet: true, zone: "Asia/Jerusalem", tz: 120 }; Q.m.set(a, c); return [a, c]; }), async () => { n++; return 201; }, {}, Date.UTC(2026, 11, 30, 23)); assert.equal(n, 0, "night");
});
test("a verified sync in the middle of a check wins, and three days are the limit", async () => {
  const s = mem(); await upsert(s, body("a"), NOW, "a", async () => 0); const list = () => [...s.m].filter(([k]) => k.startsWith("sub:"));
  await recheckTemp(s, list(), async () => { await upsert(s, body("a"), NOW + H, "a", async () => 201); return 410; }, {}, NOW + H); assert.equal(subs(s).length, 1); assert.equal(isUnverified(subs(s)[0]), false);
  await upsert(s, body("b"), NOW, "b", async () => 0); await upsert(s, body("c"), NOW + 73 * H, "c", async () => 201); assert.deepEqual(subs(s).map(x => x.endpoint.slice(-1)).sort(), ["a", "c"]);
});
test("a sync alone does not verify, and a backup keeps the mark", async () => {
  const s = mem(); await upsert(s, body("a"), NOW, "a", async () => 0); await upsert(s, body("a"), NOW + H, "a", async () => 0); assert.equal(subs(s)[0].unv, NOW); assert.equal(isUnverified(subs(s)[0]), true);
  const b = await backup(s, NOW + H), t = mem(); await restore(t, b, NOW + 99 * H); assert.equal(subs(t).length, 1); assert.equal(isUnverified(subs(t)[0]), true); assert.equal(subs(t)[0].unv, NOW + 99 * H, "its day starts at the restore");
  await upsert(s, body("a"), NOW + 2 * H, "a", async () => 201); assert.equal(isUnverified(subs(s)[0]), false);
});
test("a temporary device is scanned at its main place only", async () => {
  const at = async st => { const s = mem(), seen = new Set(); await upsert(s, { ...body("a"), places: [{ n: "x", lat: 29.6, lon: 34.9 }] }, NOW, "a", async () => st); await run(s, async (la, lo) => { seen.add(Math.round(la)); return []; }, async () => 201, NOW + 60000); return [...seen].sort(); };
  assert.deepEqual(await at(0), [32]); assert.equal((await at(201)).length, 2);
});
test("removing an unknown device without a token writes nothing", async () => {
  const s = mem(); for (let i = 0; i < 50; i++) assert.equal((await remove(s, "https://fcm.googleapis.com/fcm/send/no" + i, "", NOW, "w")).ok, true);
  assert.equal(s.writes, 0);
});
test("an address stays locked after wrong passwords also in a busy hour", async () => {
  const s = mem(); for (let i = 0; i < 60; i++) await adminAttempt(s, "w" + i, false, NOW);
  assert.equal(await adminAttempt(s, "owner", true, NOW), "ok", "the owner gets in from another address");
  for (let i = 0; i < 20; i++) assert.equal(await adminAttempt(s, "x", false, NOW + i), "blocked");
  assert.equal(await adminAttempt(s, "x", true, NOW + 30), "blocked"); const w = s.writes; for (let i = 0; i < 9; i++) await adminAttempt(s, "x", false, NOW + 40); assert.ok(s.writes - w <= 1, "no write per attempt");
  assert.equal(await adminAttempt(s, "x", true, NOW + 2 * H), "ok");
});
test("feedback: a daily cap, and noise leaves before real notes", async () => {
  const s = mem(); for (let i = 0; i < NOTES_PER_DAY; i++) assert.equal(await dayRoom(s, NOW), true);
  assert.equal(await dayRoom(s, NOW), false); assert.equal(await dayRoom(s, NOW + 24 * H), true);
  const put = (i, x) => { const id = String(NOW - 1e6 + i).padStart(15, "0") + "-aaaaaa"; s.m.set("fbm:" + id, { id, at: NOW - 1e6 + i, text: "note " + i, lang: "he", ...x }); };
  put(0, { triage: { needsFix: true, kind: "bug" } }); put(1, {}); for (let i = 2; i < 499; i++) put(i, {}); put(499, { triage: { needsFix: false, kind: "noise" } });
  await saveNote(s, "new one", "he", NOW); const left = [...s.m.values()].filter(v => v.text).map(v => v.text);
  assert.equal(left.length, 500); assert.ok(left.includes("note 0") && left.includes("new one") && !left.includes("note 499"));
  await saveNote(s, "newer", "he", NOW + 1); const l2 = [...s.m.values()].map(v => v.text); assert.ok(l2.includes("note 0") && !l2.includes("note 1"), "then the oldest unread, not a real bug");
});
test("groups: a limit per address, and idle one-member groups make room", async () => {
  const s = mem();
  for (let i = 0; i < NEW_PER_HOUR; i++) assert.equal((await groupNew(s, NOW, "a")).ok, true);
  assert.equal((await groupNew(s, NOW, "a")).error, "too many"); assert.equal((await groupNew(s, NOW, "b")).ok, true);
  const T = Date.UTC(2026, 11, 30, 1), q = mem(); let two;
  for (let i = 0; i < GROUPS_PER_DAY; i++) { const g = await groupNew(q, T, "w" + i); await groupScore(q, g.id, "aaaaaaaaaaaa", "x", {}, T); if (!i) { two = g.id; await groupScore(q, g.id, "bbbbbbbbbbbb", "y", {}, T); } }
  assert.equal((await groupNew(q, T + H, "n")).error, "too many", "an active group is kept");
  assert.equal((await groupNew(q, T + LONE_GROUP_MS + H, "n")).ok, true); assert.ok(q.m.has("grp:" + two), "a real challenge stays");
});
test("the server log keeps our own lines without a record of every request", () => {
  const c = JSON.parse(readFileSync(new URL("../wrangler.jsonc", import.meta.url), "utf8").replace(/^\s*\/\/.*$/gm, "")).observability;
  assert.equal(c.enabled, true); assert.equal(c.logs.enabled, true); assert.equal(c.logs.invocation_logs, false);
});
test("the server itself applies the daily note cap and the group limit per address", async () => {
  const root = new URL("../", import.meta.url), src = readFileSync(new URL("worker/src/index.js", root), "utf8").replace('import { DurableObject } from "cloudflare:workers";', "class DurableObject { constructor(ctx, env) { this.ctx = ctx; this.env = env; } }")
    .replace('import Anthropic from "@anthropic-ai/sdk";', "class Anthropic {}").replace(/from "\.\.\/\.\.\/lib\//g, `from "${new URL("lib/", root).href}`);
  const f = join(mkdtempSync(join(tmpdir(), "sky-room-")), "w.mjs"); writeFileSync(f, src); const W = await import(pathToFileURL(f).href);
  const s = mem(); s.getAlarm = async () => null; s.setAlarm = async () => {}; const h = new W.Hub({ storage: s }, {});
  assert.equal((await h.feedback("a", "a real note here", "he")).ok, true); s.m.set("fbday", { day: new Date().toISOString().slice(0, 10), n: NOTES_PER_DAY }); assert.equal((await h.feedback("b", "another real note", "he")).error, "too many");
  const env = { HUB: { idFromName: () => 1, get: () => h } }, open = ip => W.default.fetch(new Request("http://localhost/group/new", { method: "POST", body: "{}", headers: { "Content-Type": "application/json", "CF-Connecting-IP": ip, Origin: OFFICIAL_ORIGINS[0] } }), env, { waitUntil() {} });
  const r = await open("192.0.2.7"); assert.equal(r.status, 200, await r.clone().text()); const k = [...s.m.keys()].filter(x => x.startsWith("fb:grp:")); assert.equal(k.length, 1); assert.doesNotMatch(k[0], /192/);
});
