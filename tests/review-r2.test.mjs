// סבב 2 של הסוכנים (19.12, 2.17.1): שלבי התראה, מכסה, שלבים מתוזמנים, נדיר, קצב פנייה, מה חדש ותפעול
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import { run, flushTests, upsert, healthOf, rareHist, markRare, turnRates, queuedStillWanted, DAILY_CAP, localTime } from "../lib/pushhub.mjs";
import { pick } from "../lib/alerts.mjs";
import { b64u } from "../lib/webpush.mjs";

globalThis.window ??= globalThis;
await import("../cats.js");
const { alertStageDue, CATS } = globalThis;
const read = p => readFile(new URL("../" + p, import.meta.url), "utf8");
const NOW = 1_700_000_000_000;
const p256dh = b64u(Uint8Array.from({ length: 65 }, (_, i) => (i === 0 ? 4 : i)));
const auth = b64u(new Uint8Array(16).fill(7));
const ME = [32, 34.8];
const sub = (x = {}) => ({ endpoint: "https://fcm.googleapis.com/fcm/send/x", keys: { p256dh, auth }, lat: ME[0], lon: ME[1], alerts: ["narrow"], flights: [], lead: 3, near: 5, lang: "he", quiet: false, updated: NOW, ...x });
// מטוס מצפון שטס דרומה, ישר מעל המשתמש
const ac = (x = {}) => ({ hex: "abc123", flight: "ELY1", t: "B738", lat: ME[0] + 0.2, lon: ME[1], alt_baro: 10000, gs: 400, track: 180, seen_pos: 0, ...x });
function memStorage(seed = {}) {
  const m = new Map(Object.entries(seed));
  return { map: m, get: async k => m.get(k), put: async (k, v) => { m.set(k, v); }, delete: async k => m.delete(k),
    list: async ({ prefix }) => new Map([...m].filter(([k]) => k.startsWith(prefix))) };
}
const st = (x = {}) => ({ motionKnown: true, kmh: 700, km: 30, cpaT: 170, cpaKm: 1, ...x });

test("a plane already inside the radius alerts now, not only 3 minutes before its pass (SOS and followed too)", () => {
  assert.equal(alertStageDue(st({ km: 15, cpaT: 400 }), 180, 20, []), "t180");
  assert.equal(alertStageDue(st({ km: 25, cpaT: 600 }), 180, 30, []), "t180"); // רדיוס מצוקה/טיסה במעקב: 30 ק"מ
  assert.equal(alertStageDue(st({ km: 15, cpaT: 400 }), 60, 20, []), "once");
  assert.equal(alertStageDue(st({ km: 40, cpaT: 400 }), 180, 20, []), null); // מחוץ לרדיוס: מחכים לשלב
  // אחרי שלב ראשון מוקדם: הדקה והמעבר עדיין מגיעים
  assert.equal(alertStageDue(st({ km: 8, cpaT: 55 }), 180, 20, ["t180"]), "t60");
  // השרת: מטוס בתוך הרדיוס שעובר בעוד יותר מ-3 דקות מקבל התראה עכשיו, עם השלבים בתור
  const far = ac({ lat: ME[0] + 0.12, gs: 60 }); // כ-13 ק"מ, 110 קמ"ש: מעבר בעוד ~7 דקות
  const [a] = pick(sub({ near: 20 }), [far], () => 0, NOW);
  assert.ok(a, "alert now, inside the radius");
  assert.equal(a.stage, "t180");
  assert.deepEqual(a.queue.map(q => q.stage), ["t60", "over"]);
});

test("the lead time you picked (5 or 8 minutes) is the first stage, not capped at 3", () => {
  assert.equal(alertStageDue(st({ cpaT: 470 }), 480, 5, []), "t480");
  assert.equal(alertStageDue(st({ cpaT: 290 }), 300, 5, []), "t300");
  assert.equal(alertStageDue(st({ cpaT: 500 }), 480, 5, []), null);
  assert.equal(alertStageDue(st({ cpaT: 55 }), 480, 5, ["t480"]), "t60");
  // אחרי t60 לא חוזרים לשלב רחוק יותר
  assert.equal(alertStageDue(st({ cpaT: 40 }), 480, 5, ["t60"]), null);
  const [a] = pick(sub({ lead: 8 }), [ac({ lat: ME[0] + 0.45 })], () => 0, NOW); // ~50 ק"מ, 740 קמ"ש: ~4 דקות
  assert.ok(a && a.stage === "t480", a && a.stage);
});

test("'right over me' uses the predicted pass, so a fast airliner isn't missed between one-minute samples", () => {
  const over = CATS.find(c => c.id === "over");
  assert.equal(over.t({ km: 12, motionKnown: true, cpaT: 60, cpaKm: 1 }), true);
  assert.equal(over.t({ km: 12, motionKnown: true, cpaT: 60, cpaKm: 5 }), false);
  assert.equal(over.t({ km: 2, motionKnown: false, cpaT: -1, cpaKm: 2 }), true);
  // השרת: מטוס ב-25 ק"מ שיעבור מעליך בעוד ~2 דקות מתריע עם "מעליך" בתור, גם כשהדגימה לא נופלת בתוך 3 ק"מ
  const [a] = pick(sub({ alerts: ["over"] }), [ac({ lat: ME[0] + 0.22 })], () => 0, NOW);
  assert.ok(a);
  assert.ok(a.queue.some(q => q.stage === "over"));
});

test("daily cap: one plane counts once, its later stages aren't blocked, and SOS or a followed flight never count", async () => {
  const day = localTime(sub(), NOW).day, ck = `cap:test1:${day}`;
  // מגיעים לתקרה: מטוס רגיל לא נשלח, מטוס במצוקה כן, ובלי לספור
  const s = memStorage({ "sub:test1": sub({ alerts: ["narrow", "sos"] }), [ck]: DAILY_CAP, sosseen_dummy: 0 });
  const sos = ac({ hex: "def456", flight: "DLH1", squawk: "7700", lat: ME[0] + 0.1 });
  await s.put("sosseen:def456", NOW - 30000); // דיווח חירום קודם, כדי שייחשב מאושר
  const sent = [];
  await run(s, async () => [ac({ lat: ME[0] + 0.1 }), sos], async (_s, p) => { sent.push(p.hex); return 201; }, NOW);
  assert.deepEqual(sent, ["def456"]);
  assert.equal(await s.get(ck), DAILY_CAP);
  // מתחת לתקרה: מטוס רגיל אחד = +1, והשלבים שלו בתור לא מוסיפים
  const s2 = memStorage({ "sub:test1": sub() });
  await run(s2, async () => [ac({ lat: ME[0] + 0.1 })], async () => 201, NOW);
  assert.equal(await s2.get(ck), 1);
  const queued = [...s2.map.keys()].filter(k => k.startsWith("q:"));
  assert.ok(queued.length >= 1);
  await flushTests(s2, async () => 201, NOW + 90000);
  assert.equal(await s2.get(ck), 1);
});

test("a queued stage is re-checked before sending: category still picked, you didn't move, lead still on", async () => {
  const base = { at: NOW, cat: "narrow", near: 5, call: "ELY1", lat: ME[0], lon: ME[1], p: { title: "t", body: "b", hex: "abc123", st: "t60" } };
  const cases = [[sub({ alerts: ["fighter"] }), 0], [sub({ lat: ME[0] + 0.1 }), 0], [sub({ lead: 1 }), 0], [sub(), 1]];
  for (const [c, want] of cases) {
    const s = memStorage({ "sub:test1": c, "q:test1:abc123:t60": base, "pos:abc123": { at: NOW } });
    let n = 0;
    await flushTests(s, async () => { n++; return 201; }, NOW);
    assert.equal(n, want, JSON.stringify(c).slice(0, 80));
  }
  // טיסה שעוקבים אחריה: נשלחת כל עוד הטיסה ברשימה
  assert.equal(queuedStillWanted(sub({ flights: ["ELY1"] }), { ...base, cat: "flight" }, "abc123"), true);
  assert.equal(queuedStillWanted(sub({ flights: [] }), { ...base, cat: "flight" }, "abc123"), false);
  // רשומה ישנה בלי השדות: כמו קודם
  assert.equal(queuedStillWanted(sub(), { at: NOW, p: {} }, "abc123"), true);
});

test("queued stages follow the plane: a turn cancels 'over', a slower plane moves it later", async () => {
  const s = memStorage({ "sub:test1": sub() });
  await run(s, async () => [ac({ lat: ME[0] + 0.1 })], async () => 201, NOW);
  const over0 = await s.get("q:test1:abc123:over");
  assert.ok(over0, "over stage queued");
  // דקה אחר כך המטוס פנה מזרחה: כבר לא יעבור מעליך
  await run(s, async () => [ac({ lat: ME[0] + 0.03, track: 90 })], async () => 201, NOW + 60000);
  assert.equal(await s.get("q:test1:abc123:over"), undefined);
  // מטוס שהאט: הזמן זז קדימה
  const s2 = memStorage({ "sub:test1": sub() });
  await run(s2, async () => [ac({ lat: ME[0] + 0.1 })], async () => 201, NOW);
  const a0 = (await s2.get("q:test1:abc123:over")).at;
  await run(s2, async () => [ac({ lat: ME[0] + 0.07, gs: 150 })], async () => 201, NOW + 30000);
  const a1 = (await s2.get("q:test1:abc123:over")).at;
  assert.ok(a1 > a0 + 30000, `${a0} -> ${a1}`);
});

test("rare stays rare for hours, not only the first cron minute, and old history is pruned", async () => {
  const day = Math.floor(NOW / 86400000);
  const s = memStorage({ rarehist: { since: day - 10, seen: { "t:B738": day, "t:OLD": day - 40 }, hot: { "t:X": NOW - 7 * 3600000 } } });
  const rh = await rareHist(s, NOW);
  assert.equal("t:OLD" in rh.seen, false);
  assert.equal("t:X" in rh.hot, false);
  const a = { hex: "1", t: "A388", flight: "" };
  assert.equal(markRare(rh, [a], NOW)[0].rare, true);
  rh.hits = new Set(); // ריצה חדשה
  assert.equal(markRare(rh, [a], NOW + 5 * 60000)[0].rare, true);
  rh.hits = new Set();
  for (const k in rh.hot) rh.hot[k] = NOW - 7 * 3600000; // עברו 7 שעות
  const rh2 = await rareHist(memStorage({ rarehist: { since: rh.since, seen: rh.seen, hot: rh.hot } }), NOW);
  assert.equal(markRare(rh2, [a], NOW)[0].rare, undefined);
});

test("server estimates the turn rate from two minutes of tracks, like the app", () => {
  const h = "tr" + Math.random().toString(16).slice(2, 8);
  const p = t => ({ hex: h, track: t, lat: 32, lon: 34.8, gs: 400 });
  turnRates([p(100)], NOW);
  assert.equal(turnRates([p(110)], NOW + 60000)[0].track_rate, undefined); // הערכה אחת לא מספיקה
  const r = turnRates([p(120)], NOW + 120000)[0].track_rate;
  assert.ok(r > 0 && r <= .5, String(r));
  // אותו מטוס בקבוצה שנייה באותה ריצה: אותו קצב, ההערכה לא נדרסת
  assert.equal(turnRates([p(120)], NOW + 120000)[0].track_rate, r);
  // קצב מהמקור לא מוחלף
  assert.equal(turnRates([{ ...p(130), track_rate: -1 }], NOW + 180000)[0].track_rate, -1);
});

test("a 400 triggers one heal-verify on the next sync, then clears (audit5 #1)", async () => {
  const body = { sub: { endpoint: "https://fcm.googleapis.com/fcm/send/z", keys: { p256dh, auth } }, lat: 32, lon: 34.8, alerts: ["over"], lead: 3, near: 5, lang: "he", quiet: false };
  const s = memStorage();
  await upsert(s, body, NOW, "ip", async () => 201);
  const k = [...s.map.keys()].find(x => x.startsWith("sub:"));
  await s.put(k, { ...(await s.get(k)), pushError: 400 });
  let verifies = 0;
  assert.equal((await upsert(s, body, NOW + 1000, "ip", async () => { verifies++; return 201; })).ok, true);
  assert.equal(verifies, 1); // אימות חד-פעמי; הצלחה מנקה pushError
});

test("a server-side key fault (every subscriber, same code) pauses subscribers but never deletes them", async () => {
  const dead = x => ({ ...sub({ alerts: ["narrow"] }), endpoint: "https://fcm.googleapis.com/fcm/send/" + x, updated: NOW - 3 * 86400000, authStreak: 40, authSince: NOW - 80 * 3600000, pushError: 403 });
  const s = memStorage({ "sub:a": dead("a"), "sub:b": dead("b") });
  const r = await run(s, async () => [ac({ lat: ME[0] + 0.1 })], async () => 403, NOW);
  assert.equal(r.authFault, true);
  assert.ok(await s.get("sub:a"));
  assert.ok(await s.get("sub:b"));
  assert.ok((await s.get("sub:a")).disabledUntil > NOW);
});

test("health shows today's flight-source use and how often the scan was slowed", () => {
  assert.deepEqual(healthOf({ lastRunAt: NOW, upstream: 1234, capHits: 3 }, NOW).sourceToday, { used: 1234, daily: 900, slowedRuns: 3 }); // תקציב כן מול מכסת adsb.lol (ממצא 2)
  assert.equal(healthOf({ lastRunAt: NOW, vercel: 7 }, NOW).sourceToday.used, 7); // שם ישן של המונה
});

test("wiring: data age, double-buzz guard, lazy files in the version cache, What's new history, pruning", async () => {
  const [worker, sw, app, more, hub, vercel, check, privacy] = await Promise.all(["worker/src/index.js", "sw.js", "app.js", "more.js", "lib/pushhub.mjs", "vercel.json", "scripts/check.mjs", "privacy.js"].map(read));
  assert.match(worker, /Number\(data\.age\)/);
  assert.match(await read("lib/flights.mjs"), /age: Math\.round\(\(now - hit\.at\) \/ 1000\)/);
  assert.match(worker, /seen_pos: \(Number\(a\.seen_pos\) \|\| 0\) \+ age/);
  assert.match(worker, /tag: "source-cap"/);
  assert.match(sw, /getNotifications\(\{ tag \}\)/);
  assert.match(sw, /o\.silent = true; delete o\.vibrate/);
  assert.match(app, /o\.silent = true; delete o\.vibrate/);
  assert.match(sw, /caches\.open\(CACHE\)\.then\(c => c\.match\(rel\)\)\.then\(own => own \|\|/);
  assert.match(check, /LAZY_FILES = \["more\.js", "ideas\.js", "ideas2\.js", "ideas3\.js", "ideas4\.js", "usage\.js", "insights\.js", "privacy-card\.js", "ideas5\.js", "ideas6\.js", "ideas7\.js", "sat\.js", "pointer\.js", "board\.js", "voice\.js", "cats2\.js", "ui8\.js", "back\.js", "sentry\.js", "clarity\.js"\]/);
  assert.match(hub, /prefix: "pk:"/);
  assert.match(privacy, /סיכום ערב/);
  assert.match(privacy, /evening summary/);
  // מה חדש: כל הגרסאות מאז 2.14.0, גם אלו שיצאו מ-changelog.js
  const w = { };
  vm.runInNewContext(await read("changelog.js"), { window: w });
  const old = JSON.parse(more.slice(more.indexOf("window.OLD_NEWS = ") + 18, more.indexOf("];", more.indexOf("window.OLD_NEWS = ")) + 1));
  const all = new Set([...w.CHANGELOG, ...old].map(e => e.version));
  for (const v of ["2.17.2", "2.17.1", "2.17.0", "2.16.5", "2.16.4", "2.16.3", "2.16.2", "2.16.1", "2.16.0", "2.15.2", "2.15.1", "2.15.0", "2.14.0"]) assert.ok(all.has(v), v);
});
