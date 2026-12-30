// סבב סריקה 4 (19.12.2026): בדיקות לתיקונים 1-48.
// הרצה: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { clean, upsert, remove, confirmSos, restore, healthOf, noteBusy, run } from "../lib/pushhub.mjs";
import { planesCached, clearPlanesCache } from "../lib/flights.mjs";
import { hashIp, auditLog, listAudit } from "../lib/feedback.mjs";
import { b64u } from "../lib/webpush.mjs";
import { ipKey } from "../lib/ratelimit.mjs";

const read = f => readFile(new URL("../" + f, import.meta.url), "utf8");
const NOW = 1_700_000_000_000;
const p256dh = b64u(Uint8Array.from({ length: 65 }, (_, i) => (i === 0 ? 4 : i)));
const auth = b64u(new Uint8Array(16).fill(7));
const body = (n, extra = {}) => ({ sub: { endpoint: `https://fcm.googleapis.com/fcm/send/${n}`, keys: { p256dh, auth } }, lat: 32, lon: 34.8, alerts: ["over"], lead: 3, near: 5, lang: "he", quiet: false, ...extra });
function memStorage(seed = {}) {
  const m = new Map(Object.entries(seed));
  return { map: m, get: async k => m.get(k), put: async (k, v) => { m.set(k, v); }, delete: async k => m.delete(k), list: async ({ prefix }) => new Map([...m].filter(([k]) => k.startsWith(prefix))) };
}

test("1: my-flights code does not shadow the map library", async () => {
  const i3 = await read("ideas3.js");
  assert.doesNotMatch(i3, /const L = /);
  assert.match(i3, /const LX = \(\) =>/);
});

test("3: client and server guess at most PREDICT_MAX_S ahead for alerts", async () => {
  const [app, cats, alerts] = await Promise.all(["app.js", "cats.js", "lib/alerts.mjs"].map(read));
  assert.match(cats, /window\.PREDICT_MAX_S=60;/);
  assert.match(alerts, /globalThis\.PREDICT_MAX_S \|\| 60/);
  assert.match(app, /pos\(p, PREDICT_MAX_S\)/);
});

test("4: a plane back on a normal code clears its first-seen emergency mark", async () => {
  const s = memStorage({ "sosseen:abc123": NOW - 1000 });
  const out = await confirmSos(s, [{ hex: "abc123", squawk: "1200" }], NOW);
  assert.equal(out[0].squawk, "1200");
  assert.equal(await s.get("sosseen:abc123"), undefined);
});

test("7: the 8-minute lead becomes 5 on server and app", async () => {
  assert.equal(clean(body(1, { lead: 8 })).sub.lead, 5);
  assert.equal(clean(body(1, { lead: 5 })).sub.lead, 5);
  const app = await read("app.js");
  assert.match(app, /\[1, 2, 3, 5\]\.map\(/);
});

test("17/18: backup egress checks a shared key and limits IPv6 by /64", async () => {
  const v = await read("api/planes.mjs");
  assert.match(v, /PLANES_API_KEY/);
  assert.equal(ipKey("2001:db8:1:2:aaaa::1"), ipKey("2001:db8:1:2:bbbb::9"));
  assert.equal(ipKey("1.2.3.4"), "1.2.3.4");
});

test("19: the Worker rate-limits before the shared hub", async () => {
  assert.match(await read("worker/src/index.js"), /allow\("hub:" \+ ipKey\(clientIp\(req\)\), 40\)/);
});

test("20: turning alerts off deletes everything kept for that device", async () => {
  const s = memStorage();
  const r = await upsert(s, body(3), NOW);
  for (const p of ["bz:", "bza:", "dg:", "dgs:", "pk:"]) await s.put(p + r.id, { x: 1 });
  await s.put(`cap:${r.id}:2026-12-19`, 3);
  await remove(s, body(3).sub.endpoint);
  assert.deepEqual([...s.map.keys()].filter(k => k.includes(r.id)), ["gone:" + r.id], "only the deletion mark, so a backup can't bring it back");
});

test("22: IP hash becomes an HMAC with a secret; admin log keeps 30 days", async () => {
  assert.notEqual(await hashIp("1.2.3.4", "a-long-secret-value-123"), await hashIp("1.2.3.4"));
  assert.equal(await hashIp("1.2.3.4", "a-long-secret-value-123"), await hashIp("1.2.3.4", "a-long-secret-value-123"));
  const s = memStorage();
  await auditLog(s, "x", false, "login", NOW - 31 * 86400000);
  await auditLog(s, "y", false, "login", NOW);
  assert.deepEqual((await listAudit(s, NOW)).map(e => e.who), ["y"]);
});

test("24: an old subscription without a token is claimed only with its browser key", async () => {
  const s = memStorage();
  const r = await upsert(s, body(9), NOW);
  const k = "sub:" + r.id, cur = await s.get(k);
  const { tokenHash, ...legacy } = cur; await s.put(k, legacy);
  const bad = body(9); bad.sub = { ...bad.sub, keys: { p256dh, auth: b64u(new Uint8Array(16).fill(9)) } };
  assert.equal((await upsert(s, { ...bad, token: "x".repeat(20) }, NOW)).error, "bad token");
  assert.ok((await upsert(s, { ...body(9), token: "y".repeat(20) }, NOW)).ok);
});

test("25: plane photos only over https", async () => {
  assert.match(await read("lib/photo.mjs"), /x\.protocol === "https:"/);
});

test("26-31: map motion fixes are wired", async () => {
  const [more, css] = await Promise.all(["more.js", "style.css"].map(read));
  assert.match(more, /const here = shown\(p\);/); // 30
  assert.match(css, /\.ac svg\{[^}]*transition:none\}/); // rotation at 30fps, no rubber lag
});
test("32-40: screen fixes are wired", async () => {
  let [app, i1, i2, i3] = await Promise.all(["app.js", "ideas.js", "ideas2.js", "ideas3.js"].map(read));
  i1 += "\n" + await read("back.js"); // 2.47: "חזור" עבר ל-back.js
  assert.match(i1, /addEventListener\("popstate"/); // 32: כפתור חזור, בקובץ שנטען אחרי הפתיחה
  assert.match(i1, /\.modal-backdrop:not\(\[hidden\]\)/); // חלון התגובות המוסתר לא נספר כפתוח
  assert.match(app, /dispatchEvent\(new Event\("skylang"\)\)/); // 35
  for (const f of [i2, i3]) assert.match(f, /addEventListener\("skylang"/);
  assert.match(i2, /h\.tabIndex = -1; h\.focus\(\)/);
  assert.match(i2, /\.i2-row\{display:flex;flex-wrap:wrap/); // 38 + קבוצה B: שורה אחת אחרי הרשימה
  assert.match(i2, /camCalStop/); // 39
  assert.match(i2, /camDist/);
  assert.match(i3, /busyNowLbl/); // 40
  assert.match(i3, /stroke-dasharray/);
});
test("41-46: my flights fixes", async () => {
  const i3 = await read("ideas3.js");
  assert.match(i3, /<bdi dir="ltr">\$\{esc\(place\(x\.from\)\)\} \(\$\{esc\(x\.from\.iata\)\}\) → /); // 41
  assert.match(i3, /!\(\+a\.lat === 0 && \+a\.lon === 0\)/); // 42
  assert.match(i3, /pending\.date = b\.querySelector\("#i3-d"\)\.value/); // 43
  assert.match(i3, /if \(my !== seq\) return;/); // 44
  assert.doesNotMatch(i3, /max="\$\{today\}"/); // 45
  assert.match(i3, /i3-undo/);
  assert.match(i3, /tiles\(l\.url, 8, l\.k, l\.attr\)/); // 46
});

test("47/48: busy samples survive a restart and reset after a move", async () => {
  const s = memStorage();
  const sub = { lat: 32, lon: 34.8, zone: "Asia/Jerusalem" };
  for (let i = 0; i < 60; i++) await noteBusy(s, "id1", sub, [], NOW + i * 40000);
  assert.ok((await s.get("bza:id1")).n >= 60, "saved every 60 samples (scan 6, finding 4: write quota)");
  await noteBusy(s, "id1", { ...sub, lat: 32.5 }, [], NOW + 61 * 40000);
  assert.equal(await s.get("bza:id1"), undefined, "a move of 10 km or more starts over");
});

test("16: first-load budget is measured gzipped", async () => {
  assert.match(await read("tests/static.test.mjs"), /gz < 72 \* 1024/);
});
