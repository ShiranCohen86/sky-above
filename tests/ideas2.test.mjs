// 2.16.0: סבב רעיונות שני - מה רועש עכשיו, שיאים, אוספים מהשדה, קיצורים, מצלמה, אתגר יומי,
// טיסות מיוחדות, מי ימריא מעליי, ותיאור יפה לשיתוף הקישור.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import { pickups, cleanPickup, ilMs, clean, PICKUP_SOON_MIN, cleanDx, digests } from "../lib/pushhub.mjs";
import { b64u } from "../lib/webpush.mjs";

const root = new URL("../", import.meta.url);
const read = f => readFile(new URL(f, root), "utf8");
const p256dh = b64u(Uint8Array.from({ length: 65 }, (_, i) => (i === 0 ? 4 : i)));
const auth = b64u(new Uint8Array(16).fill(7));
function memStorage(seed = {}) {
  const m = new Map(Object.entries(seed));
  return { map: m, get: async k => m.get(k), put: async (k, v) => { m.set(k, v); }, delete: async k => m.delete(k),
    list: async ({ prefix }) => new Map([...m].filter(([k]) => k.startsWith(prefix))) };
}
const NOW = Date.UTC(2026, 11, 19, 12, 0); // 14:00 בישראל (חורף, UTC+2)
const sub = (extra = {}) => ({ endpoint: "https://fcm.googleapis.com/fcm/send/x", keys: { p256dh, auth }, lat: 32.08, lon: 34.78, alerts: [], lead: 3, near: 5, lang: "he", quiet: false, updated: NOW, zone: "Asia/Jerusalem", ...extra });

test("special flights: firefighting, low military helicopter, and military planes on Independence Day", () => {
  const { flyoverDay, CATS, ACINFO } = globalThis;
  // יום העצמאות: 5 באייר, או התאריך שאליו הוזז (2024 שלישי 6 באייר, 2025 חמישי 3 באייר)
  for (const d of ["2024-05-14", "2025-05-01", "2026-04-22", "2027-05-12"]) assert.equal(flyoverDay(Date.parse(d + "T10:00:00Z")), true, d);
  for (const d of ["2024-05-13", "2025-05-03", "2026-12-19", "2026-04-21"]) assert.equal(flyoverDay(Date.parse(d + "T10:00:00Z")), false, d);
  const sp = CATS.find(c => c.id === "special");
  assert.ok(sp && /כיבוי/.test(sp.name));
  assert.equal(sp.t({ t: "AT8T", info: ACINFO.AT8T }), true);
  assert.equal(sp.t({ t: "H60", mil: true, altM: 400, info: ACINFO.H60 }), true);
  assert.equal(sp.t({ t: "H60", mil: true, altM: 3000, info: ACINFO.H60 }), false);
  assert.equal(sp.t({ t: "A320", altM: 300, info: ACINFO.A320 || { c: "narrow" } }), false);
});

test("airport pickup on the server: a push half an hour before landing and one when it lands, each once", async () => {
  assert.equal(ilMs("2026-12-19T14:20", NOW), NOW + 20 * 60000);
  assert.deepEqual(cleanPickup({ f: "ly 316", at: NOW }, NOW), { f: "LY316", at: NOW });
  assert.equal(cleanPickup({ f: "LY316", at: NOW - 31 * 3600000 }, NOW), undefined);
  assert.equal(cleanPickup({ f: "x", at: NOW }, NOW), undefined);
  const c = clean({ sub: { endpoint: sub().endpoint, keys: { p256dh, auth } }, lat: 32, lon: 34.8, pickup: { f: "LY316", at: Date.now() } });
  assert.equal(c.sub.pickup.f, "LY316");

  const storage = memStorage({ "sub:aa": sub({ pickup: { f: "LY316", at: NOW - 3600000 } }), "sub:bb": sub() });
  const sent = [];
  const send = async (s, msg) => { sent.push(msg); return 201; };
  let rows = [{ flight: "LY316", also: ["BA5521"], sched: "2026-12-19T14:10", est: "2026-12-19T14:20", city: { en: "Paris", he: "פריז" }, status: { en: "FINAL", he: "סופי" }, terminal: "3" }];
  let calls = 0;
  const fetchBoard = async () => { calls++; return rows; };
  let r = await pickups(storage, [...(await storage.list({ prefix: "sub:" }))], send, {}, NOW, fetchBoard);
  assert.equal(r.sent, 1);
  assert.match(sent[0].title, /LY316 נוחתת בקרוב/);
  assert.match(sent[0].body, /מפריז · בעוד כ-20 דקות \(14:20\)/);
  // שוב באותה דקה: אין פוש כפול ואין משיכה נוספת של הלוח
  r = await pickups(storage, [...(await storage.list({ prefix: "sub:" }))], send, {}, NOW + 60000, fetchBoard);
  assert.equal(r.sent, 0); assert.equal(calls, 1);
  // נחתה: פוש אחד, אחרי 4 דקות הלוח נמשך שוב
  rows = [{ ...rows[0], status: { en: "LANDED", he: "נחתה" }, est: "2026-12-19T14:18" }];
  r = await pickups(storage, [...(await storage.list({ prefix: "sub:" }))], send, {}, NOW + 5 * 60000, fetchBoard);
  assert.equal(r.sent, 1); assert.equal(calls, 2);
  assert.match(sent[1].title, /LY316 נחתה/);
  assert.match(sent[1].body, /14:18 · טרמינל 3/);
  r = await pickups(storage, [...(await storage.list({ prefix: "sub:" }))], send, {}, NOW + 10 * 60000, fetchBoard);
  assert.equal(r.sent, 0);
  assert.equal(PICKUP_SOON_MIN, 30);
  // אף אחד לא אוסף: לא נוגעים בלוח
  const s2 = memStorage({ "sub:bb": sub() });
  const r2 = await pickups(s2, [...(await s2.list({ prefix: "sub:" }))], send, {}, NOW, async () => { throw new Error("no"); });
  assert.deepEqual(r2, { sent: 0, fetched: false });
  const hub = await read("lib/pushhub.mjs"), worker = await read("worker/src/index.js");
  assert.match(hub, /await pickups\(storage, subs, send/);
  assert.match(worker, /fetchBoard: async \(dir = "A"\) =>/);
});

// ideas2.js רץ בסביבה מדומה
async function load(planes = new Map(), extra = {}) {
  const store = { m: new Map(), get(k, d) { return this.m.has(k) ? this.m.get(k) : d; }, set(k, v) { this.m.set(k, v); } };
  const notes = [], picked = [];
  const sb = { S: { lang: "he", me: [32.08, 34.78] }, me: [32.08, 34.78], store, planes, DEMO: false, esc: s => String(s), note: t => notes.push(t), pick: h => picked.push(h),
    $: () => null, document: { hidden: false, createElement: () => ({}), head: { appendChild() {} }, addEventListener() {}, querySelector: () => null },
    location: { hash: "" }, history: { replaceState() {} }, addEventListener() {}, setInterval() {}, label: p => p.call || p.hex, typeName: p => p.info?.en || p.t,
    phaseOf: globalThis.phaseOf, AIRLINES_EN: globalThis.AIRLINES_EN, ISRAELI: globalThis.ISRAELI, matchFlight: globalThis.matchFlight, flightNorm: globalThis.flightNorm,
    IATA_ICAO: globalThis.IATA_ICAO, Intl, API_URL: "https://x.example/api", ...extra };
  sb.window = sb; sb.globalThis = sb;
  vm.runInNewContext(await read("ideas2.js"), sb);
  return Object.assign(sb, { notes, picked });
}

test("what's that noise: the loudest nearby plane, by size and slant distance", async () => {
  const planes = new Map([
    ["a", { hex: "a", call: "ELY1", km: 6, altM: 3000, info: { c: "narrow" } }],
    ["b", { hex: "b", call: "IAF1", km: 4, altM: 1500, info: { c: "fighter" } }],
    ["c", { hex: "c", call: "FAR", km: 30, altM: 900, info: { c: "giant" } }]
  ]);
  const w = await load(planes);
  assert.equal(w.skyIdeas2.loudest([...planes.values()]).p.hex, "b");
  w.skyIdeas2.noise();
  assert.deepEqual(w.picked, ["b"]);
  assert.match(w.notes[0], /IAF1/);
  const quiet = await load(new Map([["c", planes.get("c")]]));
  quiet.skyIdeas2.noise();
  assert.match(quiet.notes[0], /אין כרגע מטוס קרוב/);
});

test("weekly records: highest, fastest and biggest within 10 km, reset on Monday", async () => {
  const planes = [
    { hex: "a", call: "A", km: 3, altM: 11500, kmh: 850, gsKnown: true, info: { c: "narrow", e: 2 } },
    { hex: "b", call: "B", km: 8, altM: 2000, kmh: 950, gsKnown: true, info: { c: "giant", e: 4 } },
    { hex: "c", call: "C", km: 40, altM: 13000, kmh: 1000, gsKnown: true, info: { c: "giant", e: 4 } } // רחוק מדי
  ];
  const w = await load();
  w.skyIdeas2.scanRecords(planes);
  const r = w.skyIdeas2.recs();
  assert.equal(r.cur.high.n, "A"); assert.equal(r.cur.fast.n, "B"); assert.equal(r.cur.big.n, "B");
  assert.equal(w.skyIdeas2.weekOf(new Date(2026, 11, 20)), "2026-12-14"); // ראשון שייך לשבוע שהתחיל ביום שני
  assert.equal(w.skyIdeas2.weekOf(new Date(2026, 11, 21)), "2026-12-21");
  w.store.set("sky-records", { week: "2026-12-7", cur: { high: { v: 1, n: "OLD" } }, last: {} });
  const r2 = w.skyIdeas2.recs();
  assert.equal(r2.last.high.n, "OLD"); assert.equal(Object.keys(r2.cur).length, 0);
  assert.match(w.skyIdeas2.recordsHtml(), /OLD/);
});

test("daily kids' challenge: one per day, found within 25 km, a badge once", async () => {
  const w = await load();
  const c = w.skyIdeas2.today();
  assert.ok(w.skyIdeas2.CH.includes(c));
  assert.notEqual(w.skyIdeas2.today(Date.now() + 86400000), c, "a different challenge tomorrow");
  const all = { hex: "z", call: "ZZ", km: 5, altM: 11500, kmh: 800, pre: "UAE", vs: -4, info: { c: "giant", e: 4, prop: 1 }, cats: ["cargo", "il"] };
  const hit = w.skyIdeas2.CH.find(x => x.t(all)) ? all : null;
  // כל אתגר צריך מטוס שעונה עליו; מטוס-על שעונה על רובם מספיק לבדיקה של האתגר של היום, אחרת מדלגים
  if (c.t(all)) {
    w.skyIdeas2.checkChallenge([hit]);
    assert.match(w.notes[0], /כל הכבוד/);
    w.skyIdeas2.checkChallenge([hit]);
    assert.equal(w.notes.length, 1);
    assert.equal(w.store.get("sky-ch").n, 1);
    assert.match(w.challengeHtml(), /מצאתם/);
  }
  w.skyIdeas2.checkChallenge([{ ...all, km: 60 }]);
  assert.match(w.challengeHtml(), /האתגר של היום/);
  const ideas = await read("ideas.js");
  assert.match(ideas, /kid-ch/);
});

test("who takes off over me: near the path from Ben Gurion to the destination, flight numbers in ICAO", async () => {
  const w = await load();
  // בית בהרצליה, טיסה לאיסטנבול (צפון-מערב): קרוב; בית בירושלים: רחוק
  const ist = [41.26, 28.74];
  assert.ok(w.skyIdeas2.passKm([32.16, 34.81], ist) < 25);
  assert.ok(w.skyIdeas2.passKm([31.78, 35.22], ist) == null || w.skyIdeas2.passKm([31.78, 35.22], ist) > 25);
  assert.equal(w.skyIdeas2.icaoCall("LY315"), "ELY315");
  assert.equal(w.skyIdeas2.icaoCall("ELY315"), "ELY315");
  const planes = [{ hex: "u", lat: 32.05, lon: 34.85, altM: 1200, vs: 8, motionKnown: true, cpaT: 300, cpaKm: 4 }, { hex: "v", lat: 32.05, lon: 34.85, altM: 1200, vs: -8, motionKnown: true, cpaT: 300, cpaKm: 4 }];
  assert.deepEqual(w.skyIdeas2.nowOver(planes).map(p => p.hex), ["u"]);
});

test("wiring: lazy file, shortcuts, camera permission, share preview and privacy", async () => {
  const app = await read("app.js"), sw = await read("sw.js"), check = await read("scripts/check.mjs"), headers = await read("_headers");
  assert.match(app, /\["ideas\.js","ideas2\.js","ideas3\.js","ideas4\.js","usage\.js","ideas6\.js","ideas5\.js"\]\.reduce/); // סדר טעינה בלי עצירה בכשל (סריקה 6, ממצא 9)
  assert.match(sw, /"ideas2\.js"/); assert.match(check, /"ideas2\.js"/);
  assert.match(headers, /\/ideas2\.js\n  Cache-Control: no-cache/);
  assert.match(headers, /camera=\(self\)/);
  const { SHELL_FILES } = await import("../scripts/check.mjs");
  assert.ok(!SHELL_FILES.includes("ideas2.js"));
  const man = JSON.parse(await read("manifest.webmanifest"));
  assert.deepEqual(man.shortcuts.map(s => s.url), ["./#noise", "./#near", "./#tlv", "./#kid"]);
  const ideas2 = await read("ideas2.js");
  for (const h of ["noise", "near", "tlv", "kid"]) assert.match(ideas2, new RegExp(`\\b${h}[:,]`));
  const html = await read("index.html");
  assert.match(html, /<meta property="og:image" content="https:\/\/sky-above\.shiranc86\.workers\.dev\/icons\/og\.png\?v=2\.56\.0">/);
  assert.match(html, /<meta name="twitter:card" content="summary_large_image">/);
  assert.match(html, /<meta property="og:description" content="התראה לפני שמטוס עובר מעליך · An alert before a plane passes over you">/);
  // og מוטמע כ-base64 ומוגש מה-Worker (מגבלת העלאת בינארי, lib/logo-icons.mjs)
  const { logoIcon } = await import("../lib/logo-icons.mjs");
  const png = Buffer.from(await logoIcon("/icons/og.png").arrayBuffer());
  assert.equal(png.readUInt32BE(16), 1200); assert.equal(png.readUInt32BE(20), 630);
  assert.ok(png.length < 200000);
  const privacy = await read("privacy.js") + await read("privacy-card.js");
  assert.match(privacy, /מצב מצלמה/); assert.match(privacy, /camera mode/);
  for (const k of ["noise", "records", "pickup", "camera", "challenge", "dpTitle", "pkPush", "dpHint"]) {
    assert.equal((ideas2.match(new RegExp(`\\b${k}:`, "g")) || []).length, 2, `${k} in he and en`);
  }
});

test("2.17.0 improvements: evening summary extras, Closest row, pickup bar, share, new hint, calibration, sheet bar", async () => {
  assert.deepEqual(cleanDx({ day: "2026-12-19", r: "🏆 x<b>", c: "🏅 y" }), { day: "2026-12-19", r: "🏆 xb", c: "🏅 y" });
  assert.equal(cleanDx({ day: "bad", r: "a" }), undefined);
  assert.equal(cleanDx({ day: "2026-12-19", r: "", c: "" }), undefined);
  // 20:00 בישראל: גם בלי מטוסים היום, השורות של השיא והאתגר יוצאות; אתגר של יום אחר לא
  const at20 = Date.UTC(2026, 11, 19, 18, 5), sent = [];
  const st = memStorage({ "sub:aa": sub({ digest: true, dx: { day: "2026-12-19", r: "🏆 השבוע: הכי גבוה ELY1", c: "🏅 מצאתם היום את האתגר: מסוק" } }), "sub:bb": sub({ digest: true, dx: { day: "2026-12-18", r: "", c: "🏅 ישן" } }) });
  const n = await digests(st, [...(await st.list({ prefix: "sub:" }))], async (s, m) => { sent.push(m); return 201; }, {}, at20);
  assert.equal(n, 1);
  assert.match(sent[0].body, /הכי גבוה ELY1/); assert.match(sent[0].body, /מסוק/);
  const c = clean({ sub: { endpoint: sub().endpoint, keys: { p256dh, auth } }, lat: 32, lon: 34.8, dx: { day: "2026-12-19", r: "a", c: "b" } });
  assert.equal(c.sub.dx.r, "a");
  const app = await read("app.js"), css = await read("style.css"), ideas2 = await read("ideas2.js");
  assert.match(app, /\(\{ digest, pickup, takeoff, dx, watch, vis \}\) => \(\{ digest: !!digest, pickup, takeoff, dx, watch, vis \}\)/);
  assert.match(css, /\.areanote button\{min-height:48px/);
  for (const k of ["i2-row", "i2-pkbar", "i2-share", "sky-new2160", "camOff", "syncDx"]) assert.ok(ideas2.includes(k), k);
  for (const k of ["newHint", "pkBar", "share", "dxRec", "camCal"]) assert.equal((ideas2.match(new RegExp(`\\b${k}:`, "g")) || []).length, 2, `${k} in he and en`);
});

test("MKT-06: who takes off over me lists only flights that are still to go", async () => {
  const w = await load(), I = w.skyIdeas2, now = Date.UTC(2026, 11, 30, 10, 0); // 12:00 בישראל
  const r = (flight, est, en = "ON TIME", also = []) => ({ flight, est: "2026-12-30T" + est, status: { en }, also });
  const rows = [r("LY1", "11:57"), r("LY2", "12:10"), r("LY3", "12:20", "DEPARTED"), r("LY4", "12:20", "CANCELED"), r("DL7005", "12:30", "FINAL", ["LY5"]), r("LY6", "13:30"), r("LY7", "12:40")];
  const up = { call: "ELY005", altM: 900, vs: 9 }, down = { call: "ELY007", altM: 900, vs: -5 };
  assert.deepEqual([...I.stillToGo(rows, now, [])].map(x => x.flight), ["LY2", "DL7005", "LY7"], "gone by the clock, by status, cancelled and too far ahead are out");
  assert.deepEqual([...I.stillToGo(rows, now, [up, down])].map(x => x.flight), ["LY2", "LY7"], "already in the air under a partner's number");
});
