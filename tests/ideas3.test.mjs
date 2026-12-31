// 2.18.0: סבב רעיונות שלישי - מתי הכי עמוס מעליך, שמיים ריקים מהרגיל, יומן הטיסות שלי
import { createECDH } from "node:crypto";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import { noteBusy, flushBusy, busyOf, busyCount, upsert, run } from "../lib/pushhub.mjs";
import { b64u } from "../lib/webpush.mjs";
import { GEO } from "./app-geo.mjs";

const root = new URL("../", import.meta.url);
const read = f => readFile(new URL(f, root), "utf8");
const p256dh = createECDH("prime256v1").generateKeys("base64url"); // מפתח חדש בכל הרצה, כמו של דפדפן
const auth = b64u(new Uint8Array(16).fill(7));
function memStorage(seed = {}) {
  const m = new Map(Object.entries(seed));
  return { map: m, get: async k => m.get(k), put: async (k, v) => { m.set(k, v); }, delete: async k => m.delete(k),
    list: async ({ prefix }) => new Map([...m].filter(([k]) => k.startsWith(prefix))) };
}
const NOW = Date.UTC(2026, 11, 19, 12, 0); // 14:00 בישראל
const ME = [32.08, 34.78];
const sub = (x = {}) => ({ endpoint: "https://fcm.googleapis.com/fcm/send/b", keys: { p256dh, auth }, lat: ME[0], lon: ME[1], alerts: ["narrow"], lead: 3, near: 5, lang: "he", quiet: false, updated: NOW, zone: "Asia/Jerusalem", ...x });
const ac = (dLat, x = {}) => ({ hex: Math.random().toString(16).slice(2, 8), t: "B738", lat: ME[0] + dLat, lon: ME[1], alt_baro: 10000, gs: 400, track: 90, seen_pos: 1, ...x });

test("server counts planes within 15 km per local hour, saves once an hour with a daily fade", async () => {
  assert.equal(busyCount([ac(0.05), ac(0.1), ac(0.5), ac(0.01, { alt_baro: "ground" }), ac(0.02, { seen_pos: 90 })], ME[0], ME[1]), 2);
  const s = memStorage(), id = "u1";
  for (let m = 0; m < 3; m++) await noteBusy(s, id, sub(), [ac(0.05), ac(0.08)], NOW + m * 60000);
  assert.equal(await s.get("bz:" + id), undefined, "kept in memory during the hour");
  await noteBusy(s, id, sub(), [ac(0.05)], NOW + 3600000); // השעה הבאה: השעה הקודמת נשמרת
  const b = await s.get("bz:" + id);
  assert.equal(b.s[14], 6); assert.equal(b.n[14], 3);
  // יום אחר כך: הישן דועך פי 0.93
  await flushBusy(s, id, sub(), { day: "2026-12-20", h: 14, sum: 4, n: 2 });
  const b2 = await s.get("bz:" + id);
  assert.equal(b2.s[14], Math.round((6 * 0.93 + 4) * 10) / 10);
  // מיקום שזז יותר מ-10 ק"מ: מתחילים מחדש
  await flushBusy(s, id, sub({ lat: ME[0] + 0.5 }), { day: "2026-12-20", h: 9, sum: 2, n: 1 });
  const b3 = await s.get("bz:" + id);
  assert.equal(b3.s[14], 0); assert.equal(b3.s[9], 2);
});

test("busy data is returned only with the subscriber's own token", async () => {
  const s = memStorage();
  const body = { sub: { endpoint: "https://fcm.googleapis.com/fcm/send/zz", keys: { p256dh, auth } }, token: "tok_abcdefghijklmnop", lat: 32, lon: 34.8, alerts: ["over"], lead: 3, near: 5, lang: "he", quiet: false };
  assert.equal((await upsert(s, body, NOW, "ip", async () => 201)).ok, true);
  assert.equal((await busyOf(s, body.sub.endpoint, "wrong_token_xxxxxxxx")).error, "bad token");
  assert.equal((await busyOf(s, "https://fcm.googleapis.com/fcm/send/none", body.token)).error, "not subscribed");
  const r = await busyOf(s, body.sub.endpoint, body.token);
  assert.equal(r.ok, true); assert.equal(r.s.length, 24);
  // הסריקה של השרת מוסיפה דגימה לשעה הנוכחית
  await run(s, async () => [ac(0.05)], async () => 201, NOW);
  const r2 = await busyOf(s, body.sub.endpoint, body.token);
  assert.ok(r2.n.reduce((a, b) => a + b, 0) >= 1);
});

// טוענים את ideas3.js עם app.js מדומה
async function load(extra = {}) {
  const stored = new Map();
  const notes = [];
  const sb = { ...GEO,
    S: { lang: "he", me: ME, layer: "terrain" }, DEMO: false, planes: new Map(), fails: 0, dataPartial: false, lastDataAt: Date.now(),
    store: { get: (k, d) => stored.has(k) ? stored.get(k) : d, set: (k, v) => stored.set(k, v) },
    note: (t) => notes.push(t), esc: s => String(s), $: () => null,
    document: { hidden: false, createElement: () => ({ textContent: "" }), head: { appendChild() {} } },
    location: { hash: "" }, history: { replaceState() {} }, addEventListener() {}, setInterval() {}, setTimeout() {},
    navigator: {}, fetch: async () => ({ ok: false }), AbortSignal: { timeout: () => undefined },
    window: { skyIdeas2: { icaoCall: f => f.replace(/^LY/, "ELY") } }, ...extra
  };
  sb.window = Object.assign(sb.window, {});
  vm.createContext(sb);
  vm.runInContext(await read("ideas3.js"), sb);
  return { api: sb.window.skyIdeas3, sb, stored, notes };
}

test("busiest hours: averages need enough samples, and the text names busiest, quietest and best before dark", async () => {
  const { api } = await load();
  const s = Array(24).fill(0), n = Array(24).fill(0);
  for (let h = 6; h < 23; h++) { n[h] = 60; s[h] = 60 * (h === 18 ? 12 : h === 9 ? 2 : h === 13 ? 8 : 5); }
  const a = api.busyAvg({ s, n });
  assert.equal(a.avg[3], null);
  assert.equal(a.avg[18], 12);
  const t = api.busyText(a, 23); // אחרי 21:00: בלי משפט "היום" שתלוי בשעון
  assert.equal(t.few, false);
  assert.match(t.lines[0], /18:00/);
  assert.ok(t.lines.some(l => /09:00/.test(l)), "quietest daytime hour");
  assert.ok(t.lines.some(l => /13:00/.test(l)), "best before dark");
  assert.equal(api.busyText(api.busyAvg({ s: Array(24).fill(0), n: Array(24).fill(0) })).few, true);
  assert.match(api.chartSvg(a.avg), /<svg[^>]+viewBox="0 0 288 130"/);
  // צירוף מקומי ושרת: ממוצע משוקלל
  const b = api.busyAvg({ s: Array(24).fill(60), n: Array(24).fill(30) }, { s: Array(24).fill(0), n: Array(24).fill(30) });
  assert.equal(b.avg[10], 1);
});

test("local sampling counts planes within 15 km only when data is fresh", async () => {
  const planes = new Map([["a", { km: 3 }], ["b", { km: 14 }], ["c", { km: 40 }], ["d", { km: 2, stale: true }]]);
  const { api, stored, sb } = await load({ planes }); // דגימה ראשונה כבר בטעינה
  api.sample();
  const b = stored.get("sky-busy"), h = new Date().getHours();
  assert.equal(b.s[h], 4); assert.equal(b.n[h], 2);
  sb.fails = 2; api.sample();
  assert.equal(stored.get("sky-busy").n[h], 2, "no sample while the data connection fails");
});

test("empty sky: a note when far fewer planes than usual, at most once in 3 hours, never on a data failure", async () => {
  const h = new Date().getHours();
  const s = Array(24).fill(0), n = Array(24).fill(0); s[h] = 600; n[h] = 60; // בדרך כלל 10
  const { api, stored, notes, sb } = await load({ planes: new Map([["a", { km: 3 }]]) });
  stored.set("sky-busy", { lat: ME[0], lon: ME[1], day: "2026-12-19", s, n });
  api.emptyCheck();
  assert.equal(notes.length, 1);
  assert.match(notes[0], /ריקים מהרגיל: 1 מטוסים/);
  api.emptyCheck();
  assert.equal(notes.length, 1, "once in 3 hours");
  stored.delete("sky-empty-at"); sb.fails = 3; api.emptyCheck();
  assert.equal(notes.length, 1, "a broken connection is not an empty sky");
  sb.fails = 0; sb.dataPartial = true; api.emptyCheck();
  assert.equal(notes.length, 1, "partial sources are not an empty sky");
});

test("my flights: great-circle distance and path, countries, and a clean airport record", async () => {
  const { api } = await load();
  const tlv = { lat: 32.0114, lon: 34.8867, cc: "IL", country: "Israel", iata: "TLV" }, lhr = { lat: 51.47, lon: -0.4543, cc: "GB", country: "United Kingdom", iata: "LHR" };
  const km = api.gcKm(tlv, lhr);
  assert.ok(km > 3500 && km < 3650, String(km));
  const path = api.gcPath(tlv, lhr);
  assert.equal(path.length, 49);
  assert.ok(Math.abs(path[0][0] - tlv.lat) < 1e-6 && Math.abs(path.at(-1)[1] - lhr.lon) < 1e-6);
  assert.ok(path[24][0] > (tlv.lat + lhr.lat) / 2, "great circle bends north");
  // מעל קו התאריך: בלי קפיצה של 360 מעלות
  const p2 = api.gcPath({ lat: 35.5, lon: 139.8 }, { lat: 37.6, lon: -122.4 });
  for (let i = 1; i < p2.length; i++) assert.ok(Math.abs(p2[i][1] - p2[i - 1][1]) < 30);
  const st = api.myStats([{ from: tlv, to: lhr }, { from: lhr, to: tlv }]);
  assert.equal(st.n, 2); assert.equal(st.countries.length, 2); assert.ok(Math.abs(st.km - 2 * km) < 1);
  assert.equal(api.cleanAp({ lat: "x", lon: 1 }), null);
  assert.equal(JSON.stringify(api.cleanAp({ iata: "TLV", city: "Tel Aviv", cc: "il", lat: "32", lon: "34.8" })), JSON.stringify({ iata: "TLV", city: "Tel Aviv", cc: "", country: "", lat: 32, lon: 34.8 }));
});

test("my flights: the route lookup turns LY into the ICAO callsign and needs both airports", async () => {
  const urls = [];
  const fetch = async u => { urls.push(u); return { ok: true, json: async () => ({ route: { from: { iata: "TLV", city: "Tel Aviv", cc: "IL", lat: 32, lon: 34.8 }, to: { iata: "LHR", city: "London", cc: "GB", lat: 51.5, lon: -0.45 } } }) }; };
  const { api } = await load({ fetch, API_URL: "https://x.example/api" });
  const r = await api.lookup("LY315");
  assert.match(urls[0], /\/route\?call=ELY315$/);
  assert.equal(r.to.iata, "LHR");
  const { api: api2 } = await load({ fetch: async () => ({ ok: true, json: async () => ({ route: { from: { lat: 1, lon: 1 } } }) }), API_URL: "https://x.example/api" });
  assert.equal(await api2.lookup("LY1"), null);
});

test("wiring: loaded after ideas2, cached per version, buttons in the Closest row, server route and privacy", async () => {
  const [app, sw, check, headers, worker, ideas2, privacy0, cl] = await Promise.all(["app.js", "sw.js", "scripts/check.mjs", "_headers", "worker/src/index.js", "ideas2.js", "privacy.js", "changelog.js"].map(read));
  const privacy = privacy0 + await read("privacy-card.js"); // הדף בנוי משני קבצים
  assert.match(app, /\["ideas\.js","ideas2\.js","ideas3\.js","ideas4\.js","usage\.js","ideas6\.js","ideas5\.js"\]\.reduce/);
  assert.match(sw, /"ideas3\.js"/);
  assert.match(check, /"ideas3\.js"/);
  assert.match(headers, /\/ideas3\.js\n  Cache-Control: no-cache/);
  assert.match(worker, /u\.pathname === "\/push\/busy"/);
  assert.match(ideas2, /window\.skyIdeas2 = \{ modal,/);
  assert.match(privacy, /מתי הכי עמוס/);
  assert.match(privacy, /Busiest times/);
  assert.match(cl, /APP_VERSION = "\d+\.\d+\.\d+"/);
  const i3 = await read("ideas3.js");
  assert.match(i3, /sky-myflights/);
});

test("smooth motion: a late or corrected update glides the marker instead of jumping, and planes keep moving up to 60 s", async () => {
  const app = await read("app.js");
  const start = app.indexOf("function shown(");
  const shown = vm.runInNewContext(app.slice(start, app.indexOf("\n", start)) + "\nshown;", { REDUCED: false, Date });
  const now = Date.now();
  const p = { lat: 32, lon: 34.8, eLat: 0.01, eLon: -0.02, eAt: now };
  const [a] = shown(p);
  assert.ok(Math.abs(a - 32.01) < 0.001, "starts where the marker was");
  p.eTau = 900; p.eAt = now - 2500;
  assert.ok(Math.abs(shown(p)[0] - 32) < 0.001, "almost at the computed spot after 2.5 s (900ms soft correction)");
  p.eAt = now - 5000;
  assert.deepEqual([...shown(p)], [32, 34.8]);
  const red = vm.runInNewContext(app.slice(start, app.indexOf("\n", start)) + "\nshown;", { REDUCED: true, Date });
  assert.deepEqual([...red({ ...p, eAt: now })], [32, 34.8], "reduced motion: no glide");
  assert.match(app, /function pos\(p, cap = 60\)/);
  assert.match(app, /Math\.min\(\(Date\.now\(\) - p\.t0\) \/ 1000, cap\)/);
  assert.match(app, /requestAnimationFrame\(fr\)/);
  assert.match(app, /p\.marker\.setLatLng\(shown\(p\)\)/);
});
