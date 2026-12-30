// 2.49: מסך הניהול החדש. מתגים, יומן תקלות, סיכום ערב, כניסה בטביעת אצבע, כרטיסי שימוש, הצעות שטופלו וקיבוץ תגובות.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile, writeFile, mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { webcrypto as wc } from "node:crypto";
import { HELD, upsert, tidy, dropQueued, adminTest, sendAndNote, recordMetrics, metrics } from "../lib/pushhub.mjs";
import { liveMetrics, opsSettings, saveOps, tellAdmin, eveningDigest, incident, flushIncidents, pruneOps, overview, assess } from "../lib/adminops.mjs";
import { challenge, addPasskey, loginPasskey, sessionOk, endSession, dropPasskeys, derToRaw, b64u as pb, SESSION_MS } from "../lib/passkey.mjs";
import { dropCard, totals, MAX_CARDS, saveVisit, forgetCard, pruneCards, people, cardView, whyHere, nickOf, cardKey, CARD_DAYS } from "../lib/insights.mjs";
import { whyNoAlert, worthNoting, adminUsers } from "../lib/adminusers.mjs";
import { auditUsersLog, listUsersAudit, groupNotes, saveNote, markFixed, unmarkFixed, listNotes, fixedOf } from "../lib/feedback.mjs";
import { addUsage, usageView, hideHint } from "../lib/usage.mjs";
import { b64u } from "../lib/webpush.mjs";

const root = new URL("../", import.meta.url), read = f => readFile(new URL(f, root), "utf8");
const DAY = 86400000, NOW = Date.parse("2026-12-22T17:30:00Z"); // 19:30 בישראל
const ORIGIN = "https://sky-above.shiranc86.workers.dev", KEY = "k".repeat(20), ID = "ab".repeat(16);
const p256dh = b64u(Uint8Array.from({ length: 65 }, (_, i) => (i === 0 ? 4 : i))), auth = b64u(new Uint8Array(16).fill(7));
const EP = "https://fcm.googleapis.com/fcm/send/u1", TOKEN = "T".repeat(24);
const subBody = (x = {}) => ({ sub: { endpoint: EP, keys: { p256dh, auth } }, token: TOKEN, lat: 32.085312, lon: 34.781812, alerts: ["over"], flights: [], lead: 3, near: 5, lang: "he", quiet: false, zone: "Asia/Jerusalem", ver: "2.48.0", ...x });
function mem(seed = {}) {
  const m = new Map(Object.entries(seed)), c = v => v === undefined ? v : structuredClone(v);
  return { map: m, puts: 0, get: async k => c(m.get(k)), async put(k, v) { this.puts++; m.set(k, c(v)); }, delete: async k => m.delete(k),
    list: async ({ prefix = "", reverse, limit } = {}) => { let e = [...m].filter(([k]) => k.startsWith(prefix)).sort((a, b) => a[0] < b[0] ? -1 : 1); if (reverse) e.reverse(); if (limit) e = e.slice(0, limit); return new Map(e.map(([k, v]) => [k, c(v)])); },
    getAlarm: async () => null, setAlarm: async () => {} };
}
const visit = (x = {}) => ({ id: ID, s: NOW - 60000, d: 60, h: 19, via: "home", v: "2.48.0", lang: "he", p: [], u: [], f: [], ...x });
const plane = (t = "Boeing 787-9", to = { i: "LHR", c: "London", n: "United Kingdom" }) => ({ t, a: "El Al", to, fr: { i: "TLV", c: "Tel Aviv", n: "Israel" }, g: "wide" });

// ---------- כרטיסי שימוש ----------
test("cards: one visit is one session, repeated sends extend it and never double it", async () => {
  const s = mem();
  assert.deepEqual(await saveVisit(s, visit({ d: 20, p: [plane()], u: ["i2:pickup"], f: ["LY316"] }), { city: "Afula", country: "IL", device: "iPhone", isp: "X", acceptLang: "he" }, NOW), { ok: true });
  await saveVisit(s, visit({ d: 300 }), null, NOW + 280000);
  await saveVisit(s, visit({ d: 40 }), null, NOW + 290000); // מנה שהתעכבה בדרך לא מקצרת
  const c = cardView(await s.get(await cardKey(ID)), NOW + 300000);
  assert.equal(c.visits, 1); assert.equal(c.sessions[0].sec, 300); assert.equal(c.sessions[0].at, NOW - 60000); assert.deepEqual(c.topHours, [19]);
  assert.equal(c.planes, 1); assert.equal(c.types[0].k, "Boeing 787-9"); assert.equal(c.to[0].k, "LHR|London|United Kingdom"); assert.equal(c.tracked[0].f, "LY316");
  assert.equal(c.meta.city, "Afula");
  assert.doesNotMatch(JSON.stringify([...s.map]), new RegExp(ID + "|isp|acceptLang|\"lat\"|\"lon\""), "no raw id, provider or location is stored");
});
test("cards: junk is refused or dropped, never stored", async () => {
  const s = mem();
  for (const b of [null, {}, visit({ id: "x" }), visit({ s: NOW - 3 * DAY }), visit({ s: NOW + DAY }), visit({ d: -5 }), visit({ d: 1e9 }), visit({ d: "a" })]) assert.deepEqual(await saveVisit(s, b, null, NOW), { error: "bad" });
  assert.equal(s.map.size, 0);
  await saveVisit(s, visit({ p: [plane("<b>x|y</b>\u202e", { i: "bad", c: "Q" }), 5, null], u: ["i2:<x>", "evil", "kids", 7], f: ["<LY1>", "HELLO", "12345678901"], via: "zzz", h: 99, v: "9.9", lang: "fr" }), null, NOW);
  const c = cardView(await s.get(await cardKey(ID)), NOW);
  assert.deepEqual(c.types.map(x => x.k), ["bxy/b"]); assert.deepEqual(c.to, []); assert.deepEqual(Object.keys(c.tools), ["kids"]); assert.deepEqual(c.tracked.map(x => x.f), ["LY1"]); assert.equal(c.ver, null); assert.deepEqual(c.hours, {});
  // תקרת מפתחות: אי אפשר לנפח רשומה
  for (let i = 0; i < 5; i++) await saveVisit(s, visit({ p: Array.from({ length: 40 }, (_, j) => plane("T" + i + "-" + j)) }), null, NOW);
  assert.ok(JSON.stringify(await s.get(await cardKey(ID))).length < 8000);
});
test("cards: everything older than 90 days goes away, and an idle card is deleted whole", async () => {
  const s = mem();
  await saveVisit(s, visit({ p: [plane()], f: ["LY1"] }), null, NOW);
  await saveVisit(s, visit({ s: NOW + 60 * DAY, p: [plane("A320", null)] }), null, NOW + 60 * DAY);
  await pruneCards(s, NOW + (CARD_DAYS + 1) * DAY);
  const raw = await s.get(await cardKey(ID));
  assert.equal(raw.s.length, 1); assert.deepEqual(raw.f, []); assert.equal(Object.keys(raw.w).length, 1); assert.doesNotMatch(JSON.stringify(raw), /787/);
  assert.equal(await pruneCards(s, NOW + (60 + CARD_DAYS + 1) * DAY), 1); assert.equal(s.map.size, 0);
});
test("cards: forgetting deletes at once and only by the device's own id", async () => {
  const s = mem(); await saveVisit(s, visit(), null, NOW);
  const { people: ps } = await people(s, [], NOW);
  assert.deepEqual(await forgetCard(s, ps[0].id), { error: "bad" }, "what the admin sees can't delete or write");
  assert.deepEqual(await forgetCard(s, "cd".repeat(16)), { ok: true }); assert.equal(s.map.size, 1);
  assert.deepEqual(await forgetCard(s, ID), { ok: true }); assert.equal(s.map.size, 0);
});
test("cards: linked to alerts only with that device's own token", async () => {
  const s = mem(); const r = await upsert(s, subBody(), NOW, "ip");
  await saveVisit(s, visit({ link: { endpoint: EP, token: "W".repeat(24) } }), null, NOW);
  assert.equal((await s.get(await cardKey(ID))).sub, undefined);
  await saveVisit(s, visit({ link: { endpoint: EP, token: TOKEN } }), null, NOW);
  assert.equal((await s.get(await cardKey(ID))).sub, r.id);
  const id = r.id.slice(0, 8), out = await people(s, [{ id, state: "active", updated: NOW, settings: { flights: [] } }], NOW);
  assert.equal(out.people.length, 1); assert.ok(out.people[0].card); assert.equal(out.people[0].card.sub, undefined, "the link id stays on the server"); assert.equal(out.totals.users, 1);
  await saveVisit(s, visit({ link: null }), null, NOW); assert.equal((await s.get(await cardKey(ID))).sub, undefined, "alerts turned off: unlinked");
  assert.equal(nickOf(id), nickOf(id)); assert.match(nickOf("00000000"), /^[א-ת]+ [א-ת]+ \d\d$/);
});
test("cards: 'why here' always carries its proof, and says too early below 3 visits", () => {
  const v = o => ({ visits: 8, planes: 3, typesN: 2, groups: {}, tools: {}, via: {}, flights: 0, ...o });
  assert.equal(whyHere(v({ visits: 2 })).code, "new");
  assert.equal(whyHere(v({})).code, "curious");
  const w = whyHere(v({ tools: { "i2:pickup": 3 }, flights: 2 })); assert.equal(w.code, "waiting"); assert.deepEqual(w.proof, { pickup: 3, flights: 2, board: 0 });
  assert.equal(whyHere(v({ tools: { kids: 4 } })).code, "family"); assert.equal(whyHere(v({ planes: 60, typesN: 20 })).code, "fan");
  assert.equal(whyHere(v({ via: { alert: 6 } })).code, "alerts"); assert.equal(whyHere(v({ tools: { noise: 3 } })).code, "noise");
});

// ---------- הגדרות, יומן, סיכום ----------
test("switches: only known fields, only what changed, and a stored value survives a new instance", async () => {
  const s = mem();
  for (const b of [null, { evil: true }, { pushOn: "no" }, { notify: { fault: "sms" } }, { notify: { x: "now" } }]) assert.equal((await saveOps(s, b)).error, "bad");
  assert.equal(s.map.size, 0);
  assert.deepEqual((await saveOps(s, { pushOn: false, notify: { usage: "daily" } })).changed, ["switch:pushOn:off", "notify:usage:daily"]);
  assert.deepEqual((await saveOps(s, { pushOn: false })).changed, []);
  const again = mem(Object.fromEntries(s.map)), o = await opsSettings(again);
  assert.equal(o.pushOn, false); assert.equal(o.notify.usage, "daily"); assert.equal(o.newSubs, true); assert.equal(o.notify.fault, "now");
});
const admins = { "adminsub:x": { endpoint: EP, keys: { p256dh, auth }, at: NOW } };
test("notices: now, evening summary or off; the summary goes once, after 19:00", async () => {
  const s = mem(admins), sent = [], send = async (_t, p) => { sent.push(p); return 201; };
  await tellAdmin(s, "fault", { title: "a" }, send, {}, NOW); assert.equal(sent.length, 1);
  await saveOps(s, { notify: { feedback: "daily", usage: "off" } });
  await tellAdmin(s, "feedback", { title: "b" }, send, {}, NOW); await tellAdmin(s, "feedback", { title: "b" }, send, {}, NOW); await tellAdmin(s, "usage", { title: "c" }, send, {}, NOW);
  assert.equal(sent.length, 1);
  assert.equal(await eveningDigest(s, send, async () => ({}), NOW - 2 * 3600000), 0, "17:30 is too early");
  assert.equal(await eveningDigest(s, send, async () => ({}), NOW), 1); assert.equal(sent[1].body, "2 תגובות חדשות.");
  assert.equal(await eveningDigest(s, send, async () => ({}), NOW + 60000), 0);
});
test("incidents: a storm is one row per hour with a true count and few writes; old rows are pruned", async () => {
  const s = mem(); for (let i = 0; i < 100; i++) await incident(s, "server_error", "Range<Error>", NOW + i * 1000);
  assert.equal(s.puts, 2); const [[k, v]] = [...s.map]; assert.match(k, /^inc:2026-12-22T17:server_error:RangeError$/); assert.equal(v.n, 61);
  await s.put("md:2026-10-01", {}); await pruneOps(s, NOW + 15 * DAY); assert.equal(s.map.size, 0);
});
test("incidents: 10 errors in seconds and then silence: the admin screen shows 10 and red, with few writes", async () => {
  const s = mem(); for (let i = 0; i < 10; i++) await incident(s, "server_error", "RangeError", NOW + i * 500);
  assert.equal(s.puts, 1); const o = await overview(s, { daily: 900, now: NOW + 8000 });
  assert.equal(o.incidents[0].n, 10); assert.equal(o.incidents[0].last, NOW + 4500, "the time of the last error, not of the write");
  assert.deepEqual(o.problems.filter(p => p.code === "server_errors").map(p => p.level), ["red"]); assert.equal(s.puts, 2);
  for (let i = 0; i < 5; i++) await overview(s, { daily: 900, now: NOW + 9000 + i }); assert.equal(s.puts, 2, "opening the screen again writes nothing");
});
test("incidents: nobody opens the screen: the minute check saves what is waiting, also across the hour", async () => {
  const s = mem(), H = Date.UTC(2026, 11, 22, 17, 59, 58); for (let i = 0; i < 10; i++) await incident(s, "server_error", "RangeError", H + i * 500);
  await flushIncidents(s); const n = [...(await s.list({ prefix: "inc:" })).values()].map(v => v.n); assert.deepEqual(n.sort(), [4, 6]);
  const puts = s.puts; await flushIncidents(s); assert.equal(s.puts, puts);
});
test("incidents: errors at the same moment, and a failed write, lose nothing", async () => {
  const s = mem(), put = s.put.bind(s); await Promise.all(Array.from({ length: 10 }, () => incident(s, "server_error", "RangeError", NOW)));
  s.put = async () => { throw new Error("down"); }; await assert.rejects(flushIncidents(s)); s.put = put;
  assert.equal((await overview(s, { daily: 900, now: NOW + 1000 })).incidents[0].n, 10);
});
test("status: green, yellow and red come from one place, and a paused alert service is red", async () => {
  const s = mem(); await upsert(s, subBody(), NOW, "ip"); await s.put("ops:backupAt", NOW - DAY);
  await recordMetrics(s, { subs: 1, live: 1, groups: 1, fetchOk: 1, scanState: "ok", scanIntervalMin: 1, pushOk: 2, via: { direct: 1 } }, NOW);
  let o = await overview(s, { daily: 900, now: NOW + 30000 }); assert.equal(o.level, "green", JSON.stringify(o.problems));
  assert.equal(o.series.sent[13], 2); assert.equal(o.series.joined[13], 1); assert.deepEqual(o.versions, { "2.48.0": 1 });
  assert.doesNotMatch(JSON.stringify(o), /fcm\.googleapis|p256dh|privateJwk|32\.08/);
  o = await overview(s, { daily: 900, now: NOW + 10 * 60000 }); assert.deepEqual(o.problems.map(p => p.code), ["cron_dead"]);
  await saveOps(s, { pushOn: false }); o = await overview(s, { daily: 900, now: NOW + 10 * 60000 }); assert.deepEqual(o.problems.map(p => [p.code, p.level]), [["push_paused", "red"]]);
  assert.equal(assess({ health: o.health, settings: { ...o.settings, pushOn: true }, subs: 300, max: 300, backupAt: null, now: NOW }).problems.some(p => p.code === "subs_full" && p.level === "red"), true);
});
test("push counts by type: users only, saved with the minute metrics and kept per day", async () => {
  const s = mem(), sub = { endpoint: EP, keys: { p256dh, auth } };
  await sendAndNote(s, async () => 201, sub, { hex: "a", ctx: { cat: "fighter" } }, {}, 60, NOW);
  await sendAndNote(s, async () => 500, sub, { hex: "a", ctx: { cat: "fighter" } }, {}, 60, NOW);
  await sendAndNote(s, async () => 201, sub, { tag: "digest" }, {}, 60, NOW); await sendAndNote(s, async () => 201, sub, { url: "admin.html", tag: "x" }, {}, 60, NOW);
  await recordMetrics(s, { pushOk: 2 }, NOW); await recordMetrics(s, {}, NOW + 60000);
  assert.deepEqual((await metrics(s)).byCat, { fighter: [1, 1], digest: [1, 0] });
  await recordMetrics(s, {}, NOW + DAY); assert.equal((await s.get("md:2026-12-22")).ok, 2); assert.deepEqual((await metrics(s)).byCat, {});
});

// ---------- למשתמש אחד ----------
test("why no alert: one reason, the most blocking first", () => {
  const s = { alerts: ["over"], updated: NOW, locAt: NOW, quiet: false }, c = { valid: true, paused: false, watch: true, today: 0 };
  assert.equal(whyNoAlert(s, NOW, c), null);
  assert.equal(whyNoAlert(s, NOW, { ...c, valid: false, paused: true }).code, "invalid"); assert.equal(whyNoAlert({ ...s, pushError: 403, disabledUntil: 5 }, NOW, { ...c, paused: true }).code, "auth");
  assert.equal(whyNoAlert(s, NOW, { ...c, watch: false }).code, "no-watch"); assert.equal(whyNoAlert(s, NOW, c), null, "no daily cap reason");
  // מיקום ישן ואפליקציה סגורה לא חוסמים התראות: זו הערה, לא "למה אין לו"
  assert.equal(whyNoAlert({ ...s, locAt: NOW - 9 * DAY, updated: NOW - 20 * DAY }, NOW, c), null);
  assert.deepEqual(worthNoting({ ...s, locAt: NOW - 9 * DAY }, NOW), { code: "old-loc", days: 9 }); assert.equal(worthNoting({ ...s, locAt: NOW - 9 * DAY, manual: true }, NOW), null, "a place chosen by hand doesn't age"); assert.deepEqual(worthNoting({ ...s, updated: NOW - 20 * DAY }, NOW), { code: "away", days: 20 }); assert.equal(worthNoting(s, NOW), null);
  assert.equal(whyNoAlert({ ...s, quiet: true, zone: "Asia/Jerusalem" }, Date.parse("2026-12-22T22:30:00Z"), c).code, "quiet");
});
test("test push: fixed text, one user, at most once in 10 minutes", async () => {
  const s = mem(), r = await upsert(s, subBody(), NOW, "ip"), id = r.id.slice(0, 8), sent = [];
  const send = async (_t, p) => { sent.push(p); return 201; };
  assert.deepEqual(await adminTest(s, id, send, NOW), { ok: true }); assert.equal(sent[0].tag, "admin-test"); assert.match(sent[0].title, /בדיקת התראות/);
  assert.equal((await adminTest(s, id, send, NOW + 60000)).error, "too soon"); assert.deepEqual(await adminTest(s, id, send, NOW + 601000), { ok: true });
  for (const bad of ["", "sub:", id + "0", "zzzzzzzz", null]) assert.ok((await adminTest(s, bad, send, NOW)).error);
  assert.equal(sent.length, 2);
});

// ---------- תגובות והצעות ----------
test("similar notes share one topic; short or different ones don't; fixed and open never mix", () => {
  const n = (id, text, fixed) => ({ id, text, ...(fixed ? { fixed } : {}) });
  const g = Object.fromEntries(groupNotes([n("1", "ההתראות לא מגיעות לטלפון"), n("2", "התראות לא מגיעות לטלפון שלי"), n("3", "אפשר להוסיף מצב כהה?"), n("4", "תודה"), n("5", "תודה"), n("6", "ההתראות לא מגיעות לטלפון", "2.40.0")]).map(x => [x.id, x.g]));
  assert.deepEqual(g, { 1: "1", 2: "1", 3: "3", 4: "4", 5: "5", 6: "6" });
});
test("a note marked fixed can be reopened, and its writer no longer sees the news", async () => {
  const s = mem(), id = await saveNote(s, "הכפתור לא עובד", "he", NOW);
  await markFixed(s, id, "2.48.0", NOW); assert.deepEqual(await fixedOf(s, [id], NOW), { [id]: "2.48.0" });
  assert.equal(await unmarkFixed(s, id), true); assert.deepEqual(await fixedOf(s, [id], NOW), {}); assert.equal((await listNotes(s))[0].fixed, undefined);
  assert.equal(await unmarkFixed(s, "../x"), false);
});
test("handled hints stay away: 'done' returns only from a newer version, 'ignore' never", async () => {
  const s = mem(), dead = v => addUsage(s, { c: { v }, e: Array.from({ length: 4 }, () => ({ k: "dead", t: "#x" })) }, NOW);
  await dead("2.47.0"); const [it] = (await usageView(s, NOW)).today.items; assert.ok(it);
  await hideHint(s, it.key, "done", "2.48.0", NOW); let v = await usageView(s, NOW); assert.equal(v.today.items.length, 0); assert.equal(v.today.hidden, 1);
  await dead("2.49.0"); assert.equal((await usageView(s, NOW)).today.items.length, 1);
  await hideHint(s, it.key, "ignore", null, NOW); assert.equal((await usageView(s, NOW)).today.items.length, 0);
  assert.equal(await hideHint(s, it.key, "done", "latest"), false); assert.equal(await hideHint(s, "", "ignore"), false);
});

// ---------- טביעת אצבע: חתימות אמיתיות ----------
const sha = async b => new Uint8Array(await wc.subtle.digest("SHA-256", b)), enc = t => new TextEncoder().encode(t);
const toDer = raw => { const int = v => { let i = 0; while (i < v.length - 1 && v[i] === 0) i++; v = v.subarray(i); if (v[0] & 128) v = new Uint8Array([0, ...v]); return [2, v.length, ...v]; }; const b = [...int(raw.subarray(0, 32)), ...int(raw.subarray(32))]; return new Uint8Array([48, b.length, ...b]); };
async function device() {
  const k = await wc.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]), id = pb(wc.getRandomValues(new Uint8Array(16))); let n = 0;
  const cd = (type, c, origin) => enc(JSON.stringify({ type, challenge: c, origin, crossOrigin: false }));
  return { id, async create(c, origin = ORIGIN) { c = await c; return { id, alg: -7, publicKey: pb(await wc.subtle.exportKey("spki", k.publicKey)), clientDataJSON: pb(cd("webauthn.create", c, origin)) }; },
    async get(c, { origin = ORIGIN, flags = 5, rp = new URL(ORIGIN).hostname, count = ++n, type = "webauthn.get" } = {}) {
      c = await c; const raw = cd(type, c, origin), a = new Uint8Array(37); a.set(await sha(enc(rp))); a[32] = flags; new DataView(a.buffer).setUint32(33, count);
      const sig = new Uint8Array(await wc.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, k.privateKey, new Uint8Array([...a, ...await sha(raw)])));
      return { id, clientDataJSON: pb(raw), authenticatorData: pb(a), signature: pb(toDer(sig)) };
    } };
}
test("fingerprint: a real signature opens a session; replay, wrong site, no finger, stale counter and a new password don't", async () => {
  const s = mem(), d = await device();
  assert.deepEqual(await addPasskey(s, await d.create(challenge(s, "add", NOW)), ORIGIN, KEY, NOW), { ok: true, n: 1 });
  assert.doesNotMatch(JSON.stringify([...s.map]), new RegExp(KEY), "the password is never stored");
  const good = await d.get(challenge(s, "login", NOW)), tok = await loginPasskey(s, good, ORIGIN, KEY, NOW);
  assert.match(tok, /^s\.[\w-]{43}$/); assert.equal(await sessionOk(s, tok, KEY, NOW), true); assert.ok(!JSON.stringify([...s.map]).includes(tok), "only a hash of the session is stored");
  assert.equal(await loginPasskey(s, good, ORIGIN, KEY, NOW), null, "replay");
  const c = () => challenge(s, "login", NOW), no = async (o, origin = ORIGIN, k = KEY, now = NOW) => assert.equal(await loginPasskey(s, o, origin, k, now), null);
  await no(await d.get(c(), { origin: "https://evil.example" })); await no(await d.get(c(), { origin: "https://evil.example" }), "https://evil.example"); await no(await d.get(c(), { rp: "evil.example" })); await no(await d.get(c(), { flags: 1 }));
  await no(await d.get(c(), { count: 1 })); await no(await d.get(challenge(s, "add", NOW))); await no(await d.get("made-up")); await no(await d.get(c(), { type: "webauthn.create" })); await no(await d.get(c()), ORIGIN, "new-password"); assert.equal(await loginPasskey(s, await d.get(c()), ORIGIN, KEY, NOW + 200000), "expired");
  await no(await (await device()).get(c())); const t = await d.get(c()); t.signature = pb(new Uint8Array(70)); await no(t); await no({}); await no(null);
  assert.equal(await sessionOk(s, tok, "new-password", NOW), false); assert.equal(await sessionOk(s, tok, KEY, NOW + SESSION_MS), false); assert.equal(await sessionOk(s, "s.x", KEY, NOW), false);
  await endSession(s, tok); assert.equal(await sessionOk(s, tok, KEY, NOW), false);
  const t2 = await loginPasskey(s, await d.get(c()), ORIGIN, KEY, NOW); assert.ok(t2); await dropPasskeys(s); assert.equal(await sessionOk(s, t2, KEY, NOW), false); await no(await d.get(c()));
  assert.throws(() => derToRaw(new Uint8Array([48, 2, 2, 0])));
  assert.equal((await addPasskey(s, await d.create("made-up"), ORIGIN, KEY, NOW)).error, "expired"); assert.equal((await addPasskey(s, await d.create(challenge(s, "login", NOW)), ORIGIN, KEY, NOW)).error, "expired");
});

// ---------- ה-Worker עצמו ----------
async function worker() {
  let src = await read("worker/src/index.js");
  src = src.replace('import { DurableObject } from "cloudflare:workers";', "class DurableObject { constructor(ctx, env) { this.ctx = ctx; this.env = env; } }").replace('import Anthropic from "@anthropic-ai/sdk";', "class Anthropic {}").replace(/from "\.\.\/\.\.\/lib\//g, `from "${new URL("lib/", root).href}`);
  const f = join(await mkdtemp(join(tmpdir(), "sky-248-")), "worker.mjs"); await writeFile(f, src);
  const W = await import(pathToFileURL(f).href), s = mem(), env = { ADMIN_KEY: KEY }, hub = new W.Hub({ storage: s, blockConcurrencyWhile: fn => fn() }, env); env.HUB = { idFromName: () => "h", get: () => hub };
  let ip = 10;
  const go = (path, body, k = KEY, h = {}) => W.default.fetch(new Request(ORIGIN + path, { method: body === undefined ? "GET" : "POST", ...(body === undefined ? {} : { body: JSON.stringify(body) }), headers: { Origin: ORIGIN, "CF-Connecting-IP": "1.2.3." + (h.ip || ip++ % 200), ...(k ? { Authorization: "Bearer " + k } : {}), ...h } }), env, {});
  return { W, s, env, hub, go };
}
test("worker: every admin route is closed without the password, and answers are never cached", async () => {
  const { go } = await worker();
  for (const [p, b] of [["overview"], ["users"], ["notes"], ["usage"], ["backup"], ["settings", {}], ["loc", {}], ["test-push", {}], ["hint", {}], ["unfixed", {}], ["backup/done", {}], ["passkey/add-start", {}], ["passkey/add", {}], ["passkey/drop", {}]]) {
    assert.equal((await go("/admin/" + p, b, null)).status, 401, p); assert.equal((await go("/admin/" + p, b, "s." + "x".repeat(43))).status, 401, p + " with a made-up session");
  }
  const r = await go("/admin/overview"); assert.equal(r.status, 200); assert.equal(r.headers.get("cache-control"), "no-store");
  assert.equal((await go("/admin/settings", { evil: 1 })).status, 400); assert.equal((await go("/admin/loc", { id: "nope" })).status, 404);
});
test("worker: the phone's shown count goes through its own route, only with the right token", async () => {
  const { go, s } = await worker(), hex = async (x, n) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(x)))].slice(0, n).map(b => b.toString(16).padStart(2, "0")).join("");
  const E = "https://fcm.googleapis.com/a", token = "A".repeat(24), key = "sub:" + await hex(E, 12);
  s.map.set(key, { endpoint: E, keys: { p256dh: "k", auth: "a" }, lat: 32, lon: 34, updated: Date.now(), planeCount: 5, tokenHash: await hex("sky-push:" + token, 32) });
  const send = async o => (await go("/push/shown", { endpoint: E, token, n: 3, ...o }, null)).status;
  assert.equal(await send({ token: "B".repeat(24) }), 403); assert.equal(await send({ n: 0 }), 400); assert.equal(await send({ endpoint: E + "b" }), 404); assert.equal(await send(), 200); assert.equal(await send(), 429);
  assert.equal(s.map.get(key).shown.n, 3);
});
test("worker: a fingerprint session reads and changes, but can't back up, restore or add devices", async () => {
  const { go, s } = await worker(), d = await device();
  const { challenge: c1 } = await (await go("/admin/passkey/add-start", {})).json(); assert.equal((await go("/admin/passkey/add", await d.create(c1))).status, 200);
  const { challenge: c2 } = await (await go("/admin/passkey/start", {}, null)).json(), { token } = await (await go("/admin/passkey/login", await d.get(c2), null)).json();
  assert.equal((await go("/admin/overview", undefined, token)).status, 200); assert.equal((await go("/admin/settings", { aiCheck: false }, token)).status, 200);
  for (const [p, b] of [["backup"], ["restore", {}], ["backup/done", {}], ["passkey/add-start", {}], ["passkey/drop", {}]]) assert.equal((await go("/admin/" + p, b, token)).status, 403, p);
  await go("/admin/logout", {}, token); assert.equal((await go("/admin/overview", undefined, token)).status, 401);
  assert.ok((await s.get("audit-users")).some(e => e.action === "switch:aiCheck:off"));
  // ניחושי כניסה בטביעת אצבע ננעלים כמו סיסמה, ואסימון שפג לא נועל
  for (let i = 0; i < 5; i++) assert.equal((await go("/admin/passkey/login", {}, null, { ip: 250 })).status, 401); assert.equal((await go("/admin/passkey/login", {}, null, { ip: 250 })).status, 429);
  for (let i = 0; i < 8; i++) await go("/admin/overview", undefined, token, { ip: 251 }); assert.equal((await go("/admin/overview", undefined, KEY, { ip: 251 })).status, 200);
});
test("worker: switches work. Closed sign-up keeps existing users, closed box says so, cards off saves nothing but still deletes", async () => {
  const { go, s, hub } = await worker(); hub.subscribe = async (b, w, m) => upsert(s, b, Date.now(), w, null, m, !(await opsSettings(s)).newSubs);
  assert.equal((await go("/push/sub", subBody(), null)).status, 200);
  await go("/visit", visit({ s: Date.now() }), null); assert.equal((await s.list({ prefix: "card:" })).size, 1);
  await go("/admin/settings", { newSubs: false, feedbackOpen: false, cardsOn: false, pushOn: false });
  assert.equal((await go("/push/sub", subBody({ lead: 5 }), null)).status, 200); assert.equal((await go("/push/sub", subBody({ token: "Z".repeat(24), sub: { endpoint: EP + "2", keys: { p256dh, auth } } }), null)).status, 503);
  assert.equal((await go("/push/sub", subBody({ sub: { endpoint: EP + "3", keys: { p256dh, auth } } }), null)).status, 200, "a known device whose browser changed its address stays in");
  assert.equal((await go("/feedback", { text: "שלום לכם" }, null)).status, 503);
  await go("/visit", visit({ id: "cd".repeat(16), s: Date.now() }), null); assert.equal((await s.list({ prefix: "card:" })).size, 1);
  assert.equal((await go("/visit/forget", { id: ID }, null)).status, 200); assert.equal((await s.list({ prefix: "card:" })).size, 0);
  hub.scan = async () => { throw new Error("must not scan while paused"); }; assert.deepEqual(await hub.check(), { paused: true });
  const h = await go("/health", undefined, null); assert.equal(h.status, 200); assert.deepEqual(await h.json(), { ok: true, degraded: true, fault: false, service: "sky-above" }); assert.equal((await (await go("/admin/health")).json()).pushState, "paused");
});
test("fingerprint: a sign-in that was started stays valid for its 3 minutes, whatever else is started meanwhile", async () => {
  const { go, s } = await worker(), d = await device(), start = async h => go("/admin/passkey/start", {}, null, h);
  assert.equal((await go("/admin/passkey/add", await d.create((await (await go("/admin/passkey/add-start", {})).json()).challenge))).status, 200);
  const c = (await (await start({ ip: 240 })).json()).challenge, add = (await (await go("/admin/passkey/add-start", {})).json()).challenge, before = s.map.size;
  let ok = 0, many = 0; for (let i = 0; i < 1200; i++) { const r = await start({ "CF-Connecting-IP": `9.9.${i % 60}.7` }); r.status === 200 ? ok++ : many++; } assert.equal(ok, 1200);
  assert.equal(s.map.size, before, "nothing is kept for an open sign-in"); assert.equal((await go("/admin/passkey/login", await d.get(c), null, { ip: 240 })).status, 200);
  const e = await device(); assert.equal((await go("/admin/passkey/add", await e.create(add))).status, 200, "adding a device too");
});
test("fingerprint: starts are limited for each address, and another address is not affected", async () => {
  const { go } = await worker(), st = []; for (let i = 0; i < 25; i++) st.push((await go("/admin/passkey/start", {}, null, { "CF-Connecting-IP": "9.8.7.6" })).status);
  assert.deepEqual([st.filter(x => x === 200).length, st.filter(x => x === 429).length], [20, 5]); assert.equal((await go("/admin/passkey/start", {}, null, { "CF-Connecting-IP": "9.8.7.5" })).status, 200);
});
test("fingerprint: an expired sign-in is not a wrong attempt; a made-up one, a wrong signature and a wrong password still are", async t => {
  const { go, hub, s } = await worker(), d = await device(), at = { "CF-Connecting-IP": "9.7.7.7" }, login = async o => (await go("/admin/passkey/login", o, null, at));
  await go("/admin/passkey/add", await d.create((await (await go("/admin/passkey/add-start", {})).json()).challenge));
  const old = await challenge(s, "login", Date.now() - 200000);
  for (let i = 0; i < 8; i++) { const r = await login(await d.get(old)); assert.equal(r.status, 400); assert.equal((await r.json()).error, "expired"); }
  assert.equal((await login(await d.get(await hub.challenge("login")))).status, 200, "not locked");
  assert.equal((await go("/admin/overview", undefined, KEY, at)).status, 200);
  for (const [n, bad] of [["9.7.7.1", async () => d.get("made-up")], ["9.7.7.2", async () => (await device()).get(await hub.challenge("login"))], ["9.7.7.3", async () => d.get(await hub.challenge("add"))], ["9.7.7.4", async () => { const x = await challenge(s, "login", Date.now() - 200000); return d.get(x.slice(0, 5) + (x[5] === "A" ? "B" : "A") + x.slice(6)); }]]) {
    const ip = { "CF-Connecting-IP": n }; for (let i = 0; i < 5; i++) assert.equal((await go("/admin/passkey/login", await bad(), null, ip)).status, 401, n);
    assert.equal((await go("/admin/passkey/login", await d.get(await hub.challenge("login")), null, ip)).status, 429, n + " is locked");
  }
  const p = { "CF-Connecting-IP": "9.7.7.9" }; for (let i = 0; i < 5; i++) assert.equal((await go("/admin/overview", undefined, "guess" + i, p)).status, 401); assert.equal((await go("/admin/overview", undefined, KEY, p)).status, 429);
});
test("fingerprint: open sign-ins survive a server restart, each opens one session, and the signing key is not in the backup", async () => {
  const s = mem(), d = await device(); await addPasskey(s, await d.create(challenge(s, "add", NOW)), ORIGIN, KEY, NOW);
  const a = await challenge(s, "login", NOW), b = await challenge(s, "login", NOW), again = Object.assign(mem(), { map: s.map, get: s.get, put: s.put, list: s.list }); // אותו אחסון, זיכרון חדש
  assert.ok(await loginPasskey(again, await d.get(b), ORIGIN, KEY, NOW + 1000)); assert.ok(await loginPasskey(again, await d.get(a), ORIGIN, KEY, NOW + 2000), "the older of two open tabs");
  for (const c of [a, b]) assert.equal(await loginPasskey(s, await d.get(c), ORIGIN, KEY, NOW + 3000), null, "used");
  const { hub, s: w } = await worker(); await hub.challenge("login"); const key = await w.get("ops:passkey-seal"); assert.equal(key.length, 43); assert.ok(!JSON.stringify(await hub.backup("x")).includes(key));
});
// שגיאות דרך ה-Worker האמיתי: קריאות ל-Hub נספרות, והשעון של ההמתנה בידיים של הבדיקה
async function storm(t) {
  t.mock.timers.enable({ apis: ["setTimeout", "Date"], now: NOW });
  const w = await worker(), jobs = []; let calls = 0, down = false; w.hub.busy = async () => { throw w.err || new RangeError("x"); };
  w.env.HUB.get = () => new Proxy(w.hub, { get: (h, k) => k === "incidents" ? async (...a) => { calls++; if (down) throw new Error("hub down"); return h.incidents(...a); } : typeof h[k] === "function" ? h[k].bind(h) : h[k] });
  let ip = 0; const settle = async () => { for (let i = 0; i < 20; i++) await Promise.resolve(); await new Promise(setImmediate); };
  return { ...w, settle, jobs, calls: () => calls, down: v => { down = v; },
    hit: async (n, name) => { for (let i = 0; i < n; i++) { w.err = Object.assign(new RangeError("secret text"), name ? { name: typeof name === "function" ? name(i) : name } : {}); w.hub.busy = async () => { throw w.err; };
      assert.equal((await w.W.default.fetch(new Request(ORIGIN + "/push/busy", { method: "POST", body: "{}", headers: { Origin: ORIGIN, "CF-Connecting-IP": `8.8.${ip >> 8}.${ip++ & 255}` } }), w.env, { waitUntil: p => jobs.push(p) })).status, 500); } await settle(); },
    pass: async ms => { t.mock.timers.tick(ms); await settle(); },
    rows: async () => { await flushIncidents(w.s); return [...(await w.s.list({ prefix: "inc:" })).values()].filter(i => i.t === "server_error"); } };
}
const sum = rows => rows.reduce((a, i) => a + i.n, 0);
test("worker: many crashes make few Hub calls, and the saved sum equals the number of crashes", async t => {
  const w = await storm(t); await w.hit(1); assert.equal(w.calls(), 1, "a single crash is reported at once");
  await w.hit(299); assert.equal(w.calls(), 1); await w.pass(5000); assert.equal(w.calls(), 2); assert.equal(w.jobs.length, 2, "every send is kept alive after the answer"); assert.equal(sum(await w.rows()), 300);
  await w.pass(60000); assert.equal(w.calls(), 2, "silence makes no calls"); await Promise.all(w.jobs);
  for (let i = 0; i < 12; i++) { await w.hit(20); await w.pass(5000); } await w.pass(5000);
  assert.ok(w.calls() <= 15, "a minute of crashes: " + w.calls()); assert.equal(sum(await w.rows()), 540);
});
test("worker: kinds of crashes are counted apart in one call, and made-up names can't fill the log", async t => {
  const w = await storm(t); await w.hit(1, "A"); await w.hit(5, "B"); await w.hit(3, "C"); await w.pass(5000); assert.equal(w.calls(), 2);
  assert.deepEqual(Object.fromEntries((await w.rows()).map(r => [r.d, r.n])), { A: 1, B: 5, C: 3 });
  await w.hit(200, i => "N" + i); await w.pass(5000); const rows = await w.rows(); assert.equal(sum(rows), 209); assert.ok(rows.length < 30, String(rows.length)); assert.doesNotMatch(JSON.stringify(rows), /secret/);
});
test("worker: the Hub does not answer: the count waits and goes with the next crash", async t => {
  const w = await storm(t); w.down(true); await w.hit(4); await w.pass(5000); assert.equal(sum(await w.rows()), 0); await Promise.all(w.jobs);
  w.down(false); await w.pass(5000); await w.hit(1); await w.pass(5000); assert.equal(sum(await w.rows()), 5);
});
test("worker: the Hub's storage fails, or the clock goes back: nothing is counted twice or stuck", async t => {
  const w = await storm(t), put = w.s.put; w.s.put = async () => { throw new Error("down"); }; await w.hit(3); await w.pass(5000); w.s.put = put; await w.hit(1); await w.pass(5000);
  assert.equal(sum(await w.rows()), 4);
  t.mock.timers.setTime(NOW - 3600000); await w.hit(2); await w.pass(5000); assert.equal(sum(await w.rows()), 6);
});
test("worker: a request whose background work was cut off does not stop later reports", async t => {
  const w = await storm(t); await w.hit(1); const real = globalThis.setTimeout; globalThis.setTimeout = () => 0; await w.hit(2); globalThis.setTimeout = real; // ההמתנה הזו לא תסתיים לעולם
  await w.pass(40000); await w.hit(1); await w.pass(5000); assert.equal(sum(await w.rows()), 4);
});
test("worker: a burst of crashes then silence: the next minute check saves the full count, also when the scan itself fails", async t => {
  const w = await storm(t); await w.hit(10); await w.pass(5000); w.hub.scan = async () => { throw new Error("scan"); }; await assert.rejects(w.hub.check());
  assert.equal(sum([...(await w.s.list({ prefix: "inc:" })).values()].filter(i => i.t === "server_error")), 10);
});
test("incidents: one row that can't be saved does not hold the others, and memory stays limited when nothing can be saved", async () => {
  const s = mem(), put = s.put.bind(s); for (const d of ["A", "B"]) for (let i = 0; i < 3; i++) await incident(s, "server_error", d, NOW + i);
  s.put = async (k, v) => { if (k.endsWith(":A")) throw new Error("down"); return put(k, v); }; await assert.rejects(flushIncidents(s));
  assert.deepEqual([...s.map.values()].map(v => [v.d, v.n]), [["A", 1], ["B", 3]]);
  s.put = async () => { throw new Error("down"); }; for (let i = 0; i < 3000; i++) await incident(s, "server_error", "N" + i, NOW).catch(() => {});
  s.put = put; await flushIncidents(s, NOW + 61000); assert.ok(s.map.size <= 1002, String(s.map.size));
});
test("worker: a crash is written to the incident log, a bad request isn't", async () => {
  const { hub, env, W } = await worker(), jobs = []; hub.busy = async () => { throw new RangeError("secret text"); };
  const req = p => new Request(ORIGIN + p, { method: "POST", body: "{}", headers: { Origin: ORIGIN, "CF-Connecting-IP": "8.8.8.8" } });
  assert.equal((await W.default.fetch(req("/push/busy"), env, { waitUntil: p => jobs.push(p) })).status, 500); await Promise.all(jobs);
  const inc = [...(await hub.ctx.storage.list({ prefix: "inc:" })).values()]; assert.equal(inc.length, 1); assert.equal(inc[0].d, "RangeError"); assert.doesNotMatch(JSON.stringify(inc), /secret/);
});

// ---------- הצד של הטלפון ----------
test("app: the card has its own consent, says what is kept, sends no location, and 'delete my data' covers it", async () => {
  const [ins, usage, app, sw, priv, ui8, admin, html, page] = await Promise.all(["insights.js", "usage.js", "app.js", "sw.js", "privacy-card.js", "ui8.js", "admin.js", "admin.html", "privacy.html"].map(read));
  assert.match(ins, /const on = \(\) => st\(\)\.on === true && !DEMO/); assert.match(ins, /u\.asked && Date\.now\(\) - u\.asked > 12 \* 3600000/, "not in the same visit as the first question");
  assert.doesNotMatch(ins, /S\.me\b|latitude|coords|meAt/); assert.match(ins, /g === "mil" \? ""/);
  for (const t of ["90 יום", "בלי שם", "היסטוריית מיקומים", "העיר והמדינה המשוערות", "הדפדפן", "90 days", "No name", "no location history", "approximate city"]) assert.ok(ins.includes(t), t);
  assert.match(app, /if \(store\.get\("sky-card"\)\) await more\(\), await dropCard\(\);/);
  assert.match(page, /<script src="privacy\.js"><\/script>\n<script src="privacy-card\.js">/); assert.match(priv, /כרטיס שימוש אישי \(רק בהסכמה נפרדת\)/); assert.match(priv, /Personal usage card \(only if you agree separately\)/);
  assert.doesNotMatch(admin, /innerHTML|insertAdjacentHTML|\bprompt\(|[^.\w]confirm\(/, "user text can't become HTML, and no browser pop-ups");
  assert.doesNotMatch(html, /<script(?![^>]*\bsrc=)/);
});
test("admin kit has no HTML sinks", async () => assert.doesNotMatch((await read("adminkit.js")).replace(/^\s*\/\/.*$/gm, ""), /innerHTML|insertAdjacentHTML|outerHTML|document\.write/));

// ---------- ממצאי הסקירה לפני המיזוג ----------
test("kill switch: queued stages and continued scans are dropped, tests stay, and cleanup keeps running", async () => {
  const { go, s, hub } = await worker(), t = Date.now();
  await s.put("q:a:b:t60", { at: t - 1, p: { title: "x" } }); await s.put("scanMore", { at: t, n: 0, due: t - 1 }); await s.put("testq:a", t + 60000);
  await go("/admin/settings", { pushOn: false });
  assert.equal(await s.get("scanMore"), undefined); assert.equal((await s.list({ prefix: "q:" })).size, 0); assert.ok(await s.get("testq:a"));
  // שלב שנכנס לתור תוך כדי: נמחק בהתעוררות הבאה, לפני סריקה או שליחה
  await s.put("q:a:b:t60", { at: t - 1, p: { title: "x" } }); await s.put("scanMore", { at: t, n: 0, due: t - 1 });
  hub.scan = async () => { throw new Error("must not scan"); }; await hub.alarm();
  assert.equal((await s.list({ prefix: "q:" })).size, 0); assert.equal(await s.get("scanMore"), undefined);
  await s.put("fb:hash", { n: 1, at: t - 5 * 3600000 }); await s.put("sub:old", { updated: t - 46 * DAY }); await hub.check();
  assert.equal(await s.get("fb:hash"), undefined, "ip hashes still go after an hour"); assert.equal(await s.get("sub:old"), undefined);
  assert.match(await read("worker/src/index.js"), /pushOn \? sendPush\(\.\.\.a\) : HELD/, "a scan already running stops sending");
});
test("a send held by the switch isn't a failure, and a whole group marked fixed is one line in the log", async () => {
  const s = mem(); assert.equal(await sendAndNote(s, async () => HELD, { endpoint: EP }, { ctx: { cat: "over" } }, {}, 60, NOW), HELD); assert.equal(s.puts, 0);
  const w = await worker(), ids = []; for (let i = 0; i < 60; i++) ids.push(await saveNote(w.s, "התראות לא מגיעות", "he", Date.now() - i));
  await w.s.put("audit", [{ at: Date.now(), who: "x", ok: false, action: "login" }]);
  assert.deepEqual(await (await w.go("/admin/fixed", { ids, ver: "2.49.0" })).json(), { ok: true });
  assert.equal((await listUsersAudit(w.s)).filter(e => e.action === "fixed").length, 1); assert.equal((await w.s.get("audit"))[0].ok, false, "failed sign-ins stay");
});
test("turning alerts back on isn't a fault: age counts from the resume, and grows if the scan really died", async () => {
  const s = mem(); await recordMetrics(s, { subs: 1, live: 1, groups: 1, scanned: 1, fetchOk: 1, scanState: "ok", pushOk: 1 }, NOW - 3 * 3600000);
  await saveOps(s, { pushOn: false }, NOW - 3 * 3600000); await saveOps(s, { pushOn: true }, NOW);
  const codes = async t => (await overview(s, { now: t })).problems.map(p => p.code);
  assert.ok(!(await codes(NOW + 30000)).includes("cron_dead")); assert.ok((await codes(NOW + 600000)).includes("cron_dead"));
  assert.equal((await liveMetrics(s)).lastRunAt, NOW);
});
test("log: views are the first to go when it is full, exact-location looks stay", async () => {
  const s = mem(); await auditUsersLog(s, "a", NOW, "exact-loc:1"); for (let i = 0; i < 400; i++) await auditUsersLog(s, "a", NOW + i, "users");
  const log = await listUsersAudit(s, NOW + 500); assert.equal(log.length, 200); assert.ok(log.some(e => e.action === "exact-loc:1"));
});
test("totals count everything, not only what one card shows", async () => {
  const s = mem(), start = NOW - 13 * DAY;
  for (let i = 0; i < 90; i++) { const t = start + i * 3.4 * 3600000; await saveVisit(s, visit({ s: t, p: Array.from({ length: 8 }, (_, j) => plane("Type " + j)) }), null, t); }
  const { totals: t, people: p } = await people(s, [], NOW);
  assert.equal(t.visitsByDay.reduce((a, b) => a + b, 0), 90); assert.equal(t.types.length, 8); assert.equal(p[0].card.types.length, 6); assert.equal(p[0].card.sessions.length, 60);
});
test("cards: a stranger can't fill the store, and the admin can delete a card by its hash only", async () => {
  const s = mem(), id = i => i.toString(16).padStart(32, "0");
  for (let i = 0; i < 10; i++) assert.ok((await saveVisit(s, visit({ id: id(i) }), null, NOW, "ip")).ok);
  assert.equal((await saveVisit(s, visit({ id: id(19) }), null, NOW, "ip")).error, "full"); assert.ok((await saveVisit(s, visit({ id: id(1), d: 90 }), null, NOW, "ip")).ok, "an existing card isn't limited");
  for (let i = 0; i < MAX_CARDS - 10; i++) await s.put("card:" + String(i).padStart(24, "a"), { created: NOW, at: NOW - 2 * DAY, s: i ? [[1, 1], [2, 2]] : [[1, 1]], w: {}, f: [] });
  assert.ok((await saveVisit(s, visit({ id: id(20) }), null, NOW)).ok, "the oldest one-visit card makes room"); assert.equal((await saveVisit(s, visit({ id: id(21) }), null, NOW)).error, "full");
  const k = (await cardKey(id(1))).slice(5); assert.equal(await dropCard(s, id(1)), false); assert.equal(await dropCard(s, k), true); assert.equal(await s.get("card:" + k), undefined);
});
test("app: 'delete my data' reaches the card without insights.js, and an unfinished deletion survives turning it on again", async () => {
  const [more, ins] = await Promise.all([read("more.js"), read("insights.js")]);
  const src = more.slice(more.indexOf("async function dropCard"), more.indexOf("function openFeedback(")), calls = [];
  const run = (card, ok) => new Function("window", "store", "fetch", "pushApi", "location", src + "; return dropCard();")({}, { get: () => card }, async (_u, o) => { calls.push(JSON.parse(o.body).id); return { ok, status: 500 }; }, () => "", { origin: "https://x" });
  await run({ id: "new", del: ["old"] }, true); assert.deepEqual(calls, ["old", "new"]); await assert.rejects(run({ id: "new" }, false));
  assert.match(ins, /function agree\(\) \{ const del = owed\(st\(\)\);[^\n]*\{ del \}/); assert.match(ins, /button\[data-u8\]/);
});

test("worker: the scheduled run saves the space station's orbit, and /api/iss serves it when the source is down", async () => {
  const { W, env, go, s, hub } = await worker(), real = globalThis.fetch, log = console.log; hub.check = async () => ({});
  const l1 = "1 25544U 98067A   24001.50000000  .00016717  00000-0  30035-3 0  9993", l2 = "2 25544  51.6416 247.4627 0006703 130.5360 325.0288 15.50064687432791";
  const cron = async min => { const w = []; await W.default.scheduled({ scheduledTime: Date.UTC(2026, 11, 30, 0, min) }, env, { waitUntil: p => w.push(p) }); await Promise.all(w); };
  let calls = 0; console.log = () => {};
  try {
    globalThis.fetch = async () => { calls++; return { ok: true, text: async () => `ISS\n${l1}\n${l2}` }; };
    await cron(16); assert.equal(calls, 0); await cron(17); assert.equal(calls, 1); assert.equal((await s.get("tle")).l1, l1);
    globalThis.fetch = async () => { calls++; throw new Error("down"); };
    await cron(137); assert.equal((await s.get("tle")).l1, l1, "a failed try keeps the last good one");
    const r = await go("/api/iss", undefined, null); assert.equal(r.status, 200); assert.equal((await r.json()).l2, l2); assert.equal(calls, 2);
  } finally { globalThis.fetch = real; console.log = log; }
});
