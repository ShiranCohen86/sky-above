// 2.42.0: ריבוי משתמשים — מיקומים בזיכרון, סריקה רחבה אחת, תקרת מנויים מוגדרת.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { jumpGuard, run, flushTests, setMaxSubs, maxSubsNow, upsert } from "../lib/pushhub.mjs";
import { nmOf, fromSource, planesCached, clearPlanesCache, SOURCE_NAMES } from "../lib/flights.mjs";

const read = f => readFile(new URL("../" + f, import.meta.url), "utf8");
function memStorage(seed = {}) {
  const m = new Map(Object.entries(seed)), puts = [];
  return { map: m, puts, get: async k => m.get(k), put: async (k, v) => { puts.push(k); m.set(k, v); },
    delete: async k => m.delete(k), list: async ({ prefix }) => new Map([...m].filter(([k]) => k.startsWith(prefix))) };
}
const NOW = Date.UTC(2026, 11, 20, 10, 0);
const TLV = [32.0853, 34.7818], JLM = [31.7683, 35.2137];
const inboundTo = (ll, hex = "abc123") => ({ hex, flight: "ELY517", t: "B738", lat: ll[0] + 0.2, lon: ll[1], track: 180, gs: 400, alt_baro: 10000, seen_pos: 1 });
const sub = ll => ({ endpoint: "https://fcm.googleapis.com/x" + ll[0], keys: { p256dh: "k", auth: "a" },
  lat: ll[0], lon: ll[1], alerts: ["narrow"], lead: 3, near: 5, lang: "he", quiet: false, updated: NOW });

test("jumpGuard with a memory map writes no pos: keys to storage and still catches a jump", async () => {
  const st = memStorage(), mem = new Map();
  const at = lat => [{ hex: "abc123", lat, lon: 34.8, gs: 400, track: 0, seen_pos: 0 }];
  assert.equal((await jumpGuard(st, at(31.82), NOW, mem)).length, 1);
  assert.equal((await jumpGuard(st, at(32.0), NOW + 60000, mem)).length, 0); // קפיצה
  assert.equal((await jumpGuard(st, at(32.0), NOW + 120000, mem)).length, 1); // שני עקבי מאשר
  assert.equal(st.puts.filter(k => k.startsWith("pos:")).length, 0);
  assert.ok(mem.has("pos:abc123"));
  // אחרי הפעלה מחדש (זיכרון ריק) מיקום ישן נקרא מהאחסון, בלי לכתוב אליו
  const st2 = memStorage({ "pos:abc123": { lat: 31.82, lon: 34.8, at: NOW, kmh: 740 } }), mem2 = new Map();
  assert.equal((await jumpGuard(st2, at(32.0), NOW + 60000, mem2)).length, 0);
  assert.equal(st2.puts.length, 0);
});

test("run with posMem keeps positions out of storage, and the queued stage reads them from memory", async () => {
  const st = memStorage({ "sub:a": sub(TLV) }), mem = new Map(), sent = [];
  await run(st, async () => [inboundTo(TLV)], async (x, p) => { sent.push(p); return 201; }, NOW, null, null, undefined, { groupCap: 99, posMem: mem });
  assert.equal(sent.length, 1);
  assert.equal([...st.map.keys()].filter(k => k.startsWith("pos:")).length, 0);
  assert.ok(mem.has("pos:abc123"));
  assert.ok([...st.map.keys()].some(k => k.startsWith("q:a:")), "a later stage is queued");
  mem.set("pos:abc123", { ...mem.get("pos:abc123"), at: NOW + 100000 }); // המטוס עדיין בסריקות
  const staged = [];
  await flushTests(st, async (x, p) => { staged.push(p); return 201; }, NOW + 120000);
  assert.ok(staged.length >= 1, "queued stage found the plane in memory");
});

test("wide scan: one fi fetch with a wide radius serves every group in range", async () => {
  const subs = { "sub:a": sub(TLV), "sub:b": sub(JLM) };
  const planes = [inboundTo(TLV), inboundTo(JLM, "def456")];
  const calls = [];
  const fetchPlanes = async (la, lo, o = {}) => { calls.push({ la, lo, ...o }); return Object.assign([...planes], { sources: ["adsb.fi"], fiCalls: 1, lolCalls: 0, calls: 1 }); };
  const narrow = await run(memStorage(subs), fetchPlanes, async () => 201, NOW, null, null, undefined, { groupCap: 99 });
  assert.equal(calls.length, 2); // בלי סריקה רחבה: משיכה לכל קבוצה
  assert.equal(narrow.wide, 0);
  calls.length = 0;
  const sent = [];
  const wide = await run(memStorage(subs), fetchPlanes, async (x, p) => { sent.push(p); return 201; }, NOW, null, null, undefined, { groupCap: 99, wideNm: 250 });
  const wideCalls = calls.filter(c => c.nm === 250);
  assert.equal(wideCalls.length, 1); // משיכה רחבה אחת בלבד
  assert.deepEqual(wideCalls[0].sources, ["adsb.fi"]);
  // קבוצה שקיבלה העשרת lol נמשכת לבד; כל השאר מהמשיכה הרחבה
  assert.equal(wide.wide + wide.lolEnrich, 2);
  assert.equal(calls.length, 1 + wide.lolEnrich);
  assert.ok(sent.length >= 2, "both groups still alert: " + sent.length);
});

test("wide scan failure falls back to a normal fetch per group", async () => {
  const calls = [];
  const fetchPlanes = async (la, lo, o = {}) => { calls.push(o.nm || 60); if (o.nm) throw new Error("down"); return Object.assign([inboundTo(TLV)], { sources: ["adsb.fi"], fiCalls: 1, lolCalls: 0 }); };
  const r = await run(memStorage({ "sub:a": sub(TLV), "sub:b": sub(JLM) }), fetchPlanes, async () => 201, NOW, null, null, undefined, { groupCap: 99, wideNm: 250 });
  assert.equal(calls.filter(n => n === 250).length, 1); // ניסיון רחב אחד
  assert.equal(calls.filter(n => n === 60).length, 2); // ואז משיכה רגילה לכל קבוצה
  assert.equal(r.wide, 0);
});

test("radius: nmOf clamps, sources and the fallback URL carry the wide radius", async () => {
  assert.equal(nmOf(undefined), 60);
  assert.equal(nmOf(30), 60);
  assert.equal(nmOf(250), 250);
  assert.equal(nmOf(900), 250);
  assert.deepEqual(SOURCE_NAMES, ["adsb.fi", "adsb.lol"]);
  const urls = [];
  const fake = async u => { urls.push(String(u)); return { ok: true, status: 200, json: async () => ({ ac: [] }) }; };
  await fromSource({ name: "adsb.fi", url: (la, lo, nm) => `https://x/${la}/${lo}/${nm}` }, 32, 34.8, fake, Date.now(), "", 250);
  assert.match(urls[0], /\/250$/);
  clearPlanesCache(); urls.length = 0;
  const failing = async u => { urls.push(String(u)); if (!String(u).includes("fallback")) throw new Error("blocked"); return { ok: true, status: 200, json: async () => ({ ac: [], sources: ["adsb.fi"], failed: [], now: Date.now() }) }; };
  await planesCached(32, 34.8, { sources: ["adsb.fi"], nm: 250, fetcher: failing, fallback: "https://fallback.example/api/planes", fallbackKey: "k" });
  assert.ok(urls.some(u => /\/dist\/250/.test(u)), "direct fi asks for 250");
  assert.ok(urls.some(u => u.includes("fallback") && /&dist=250/.test(u)), "fallback asks for dist=250: " + urls);
  clearPlanesCache();
});

test("MAX_SUBS is configurable and capped", async () => {
  assert.equal(maxSubsNow(), 300);
  assert.equal(setMaxSubs("1000"), 1000);
  assert.equal(setMaxSubs(99999), 5000);
  assert.equal(setMaxSubs("x"), 300);
  setMaxSubs(1);
  const st = memStorage({ "sub:old": sub(TLV) });
  const r = await upsert(st, { sub: { endpoint: "https://fcm.googleapis.com/new", keys: { p256dh: "BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM", auth: "tBHItJI5svbpez7KI4CCXg" } }, lat: 32, lon: 34.8 }, NOW);
  assert.equal(r.error, "full");
  setMaxSubs();
  assert.equal(maxSubsNow(), 300);
});

test("worker wiring: posMem on by default, wide scan only with WIDE_SCAN_NM and PLANES_API_KEY, MAX_SUBS from env", async () => {
  const w = await read("worker/src/index.js"), api = await read("api/planes.mjs"), ops = await read(".claude/OPS.md");
  assert.match(w, /posMem: env\.POS_MEM === "0" \? null : \(this\.posMem \|\|= new Map\(\)\)/);
  assert.match(w, /wideNm: env\.PLANES_API_KEY && Number\(env\.WIDE_SCAN_NM\) > 60/);
  assert.match(w, /nm: want\.nm/);
  assert.match(w, /setMaxSubs\(env\?\.MAX_SUBS\)/);
  assert.match(api, /nm: keyed \? u\.searchParams\.get\("dist"\) : undefined/);
  assert.match(ops, /WIDE_SCAN_NM/);
  assert.match(ops, /חלוקה לאזורים \(תוכנית, לא פעילה\)/);
});
