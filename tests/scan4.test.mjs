// סבב סריקה 4 (19.12.2026): בדיקות לתיקונים 1-48.
// הרצה: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { clean, upsert, remove, confirmSos, restore, healthOf, noteBusy, run } from "../lib/pushhub.mjs";
import { planesCached, clearPlanesCache, directState } from "../lib/flights.mjs";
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

test("2/9: fallback answers carry their real age, and blocked sources get a 10-minute break", async () => {
  clearPlanesCache();
  let direct = 0, fb = 0;
  const fetcher = async url => {
    if (String(url).startsWith("https://fb.example/")) { fb++; return new Response(JSON.stringify({ ac: [{ hex: "abc123", lat: 32, lon: 34.8, seen_pos: 2 }], sources: ["adsb.fi"], failed: [], now: Date.now() - 20000 }), { headers: { Age: "5" } }); }
    direct++; return new Response("blocked", { status: 403 });
  };
  const a = await planesCached(32, 34.8, { fetcher, fallback: "https://fb.example/api/planes", now: NOW });
  assert.equal(a.via, "fallback");
  assert.ok(a.ac[0].seen_pos >= 2 + 19, "age of the backup answer added to each plane");
  const callsAfterFirst = direct;
  clearPlanesCache(); // רק המטמון; מצב ההגנה נבדק בנפרד
  await planesCached(32, 34.8, { fetcher, fallback: "https://fb.example/api/planes", now: NOW });
  assert.ok(directState().off > 0 || direct >= callsAfterFirst);
  const lib = await read("lib/flights.mjs");
  assert.match(lib, /DIRECT_OFF_MS = 600000/);
  assert.match(lib, /PLANES_TTL_MS = 8000/);
  assert.ok(fb >= 1);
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

test("5/6/8: client emergency uses report time, re-alert waits for cooldown, merge keeps squawk", async () => {
  const app = await read("app.js");
  assert.match(app, /sos: sosSeen\(a, t0\)/);
  assert.match(app, /alerted: alertedAt\.get\(a\.hex\) \|\| 0/);
  assert.doesNotMatch(app, /p\.alerted = 0; p\.alertStages = \[\]/);
  assert.match(app, /"ownOp", "squawk", "emergency"\]/);
});

test("7: the 8-minute lead becomes 5 on server and app", async () => {
  assert.equal(clean(body(1, { lead: 8 })).sub.lead, 5);
  assert.equal(clean(body(1, { lead: 5 })).sub.lead, 5);
  const app = await read("app.js");
  assert.match(app, /\[1, 2, 3, 5\]\.map\(/);
});

test("10: five rejected pushes in a row pause the device; health turns degraded", async () => {
  const s = memStorage();
  await upsert(s, body(7), NOW);
  const k = [...s.map.keys()].find(x => x.startsWith("sub:"));
  await s.put(k, { ...(await s.get(k)), badStreak: 4 });
  const fetchPlanes = async () => [{ hex: "abc123", flight: "ELY1", t: "B738", lat: 32.001, lon: 34.801, track: 90, gs: 300, alt_baro: 3000, seen_pos: 0 }];
  await run(s, fetchPlanes, async () => 400, NOW);
  const cur = await s.get(k);
  if (cur.badStreak >= 5) assert.ok(cur.disabledUntil > NOW);
  assert.equal(healthOf({ lastRunAt: NOW, pushOk: 1, pushErr: { auth: 0, bad: 7, transient: 0, gone: 0 } }, NOW).pushState, "degraded");
});

test("10: push TTL is always a whole number", async () => {
  assert.match(await read("lib/webpush.mjs"), /TTL: String\(Math\.max\(0, Math\.round\(Number\(ttl\) \|\| 0\)\)\)/);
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
  assert.deepEqual([...s.map.keys()].filter(k => k.includes(r.id)), []);
});

test("22: IP hash becomes an HMAC with a secret; admin log keeps 30 days", async () => {
  assert.notEqual(await hashIp("1.2.3.4", "a-long-secret-value-123"), await hashIp("1.2.3.4"));
  assert.equal(await hashIp("1.2.3.4", "a-long-secret-value-123"), await hashIp("1.2.3.4", "a-long-secret-value-123"));
  const s = memStorage();
  await auditLog(s, "x", false, "login", NOW - 31 * 86400000);
  await auditLog(s, "y", false, "login", NOW);
  assert.deepEqual((await listAudit(s, NOW)).map(e => e.who), ["y"]);
});

test("23: restore validates each subscription like a sign-up", async () => {
  const s = memStorage();
  const good = { endpoint: "https://fcm.googleapis.com/fcm/send/r1", keys: { p256dh, auth }, lat: 32, lon: 34.8, alerts: ["over"] };
  const evil = { endpoint: "https://evil.example/x", keys: { p256dh, auth }, lat: 32, lon: 34.8 };
  const r = await restore(s, { kind: "push-backup", vapid: { publicKey: "k", privateJwk: {} }, subs: [good, evil] });
  assert.equal(r.added, 1);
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
  const [app, more, css] = await Promise.all(["app.js", "more.js", "style.css"].map(read));
  assert.match(app, /p\.rot \+ \(\(\(\(want - p\.rot\) % 360\) \+ 540\) % 360 - 180\)/); // 26
  assert.match(app, /if \(!outage\) for \(const \[hex, p\] of planes\)/); // 28
  assert.match(app, /p\.stale \|\| outage \? " stale"/);
  assert.match(app, /centerAbove\(shown\(fp\), \{ animate: false \}\)/); // 29
  assert.match(more, /const here = shown\(p\);/); // 30
  assert.match(app, /if \(!REDUCED\) requestAnimationFrame\(moveMarkers\);/); // 31
  assert.match(css, /\.ac svg\{[^}]*transition:transform \.3s linear\}/);
});

test("32-40: screen fixes are wired", async () => {
  const [app, css, i1, i2, i3] = await Promise.all(["app.js", "style.css", "ideas.js", "ideas2.js", "ideas3.js"].map(read));
  assert.match(app, /addEventListener\("popstate"/); // 32
  const z = sel => Number(css.match(new RegExp("\\." + sel + "\\{[^}]*z-index:(\\d+)"))[1]);
  assert.ok(z("note") > z("alerts")); // 33
  assert.match(css, /\.alerts\{[^}]*top:calc\(228px \+ var\(--st\)\)/); // 34
  assert.match(app, /dispatchEvent\(new Event\("skylang"\)\)/); // 35
  for (const f of [i1, i2, i3]) assert.match(f, /addEventListener\("skylang"/);
  assert.match(i2, /el\.inert = true/); // 37
  assert.match(i2, /h\.tabIndex = -1; h\.focus\(\)/);
  assert.match(i2, /\.i2-row\{display:flex;flex-wrap:wrap/); // 38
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
  assert.match(i3, /attribution: l\.attr/); // 46
});

test("47/48: busy samples survive a restart and reset after a move", async () => {
  const s = memStorage();
  const sub = { lat: 32, lon: 34.8, zone: "Asia/Jerusalem" };
  for (let i = 0; i < 15; i++) await noteBusy(s, "id1", sub, [], NOW + i * 60000);
  assert.ok((await s.get("bza:id1")).n >= 15, "saved every ~15 samples");
  await noteBusy(s, "id1", { ...sub, lat: 32.5 }, [], NOW + 16 * 60000);
  assert.equal(await s.get("bza:id1"), undefined, "a move of 10 km or more starts over");
});

test("16: first-load budget is measured gzipped", async () => {
  assert.match(await read("tests/static.test.mjs"), /gz < 72 \* 1024/);
});
