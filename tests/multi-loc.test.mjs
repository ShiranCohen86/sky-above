// 2.29.0: כמה מיקומים במקביל — חי + מקומות שמורים מופעלים, בלקוח ובשרת.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import { pick } from "../lib/alerts.mjs";
import { clean, cleanPlaces, locsOf, run, queuedStillWanted, DAILY_CAP, backup, restore, flushTests } from "../lib/pushhub.mjs";
import { b64u, newVapidKeys } from "../lib/webpush.mjs";

const read = f => readFile(new URL("../" + f, import.meta.url), "utf8");
const TLV = [32.0853, 34.7818], JLM = [31.7683, 35.2137]; // ~54 ק"מ
const sub = over => ({ lat: TLV[0], lon: TLV[1], lead: 3, near: 5, alerts: ["narrow"], lang: "he", quiet: false, ...over });
// מטוס כ-22 ק"מ צפונית לנקודה, טס דרומה ישר אליה
const inboundTo = ll => ({ hex: "abc123", flight: "ELY517", t: "B738", lat: ll[0] + 0.2, lon: ll[1], track: 180, gs: 400, alt_baro: 10000, seen_pos: 1 });

test("pick for a saved place names the place in body, stages and ctx", () => {
  const loc = { id: "p1", name: "בית", lat: JLM[0], lon: JLM[1] };
  const out = pick(sub(), [inboundTo(JLM)], () => 0, Date.now(), loc);
  assert.equal(out.length, 1);
  assert.match(out[0].payload.body, /בית/);
  assert.match(out[0].overBody, /בית/);
  assert.equal(out[0].payload.ctx.place, "בית");
  assert.equal(out[0].place, "בית");
});

test("2.47, fix 21: the live location is named only when there are other places too", () => {
  const out = pick(sub(), [inboundTo(TLV)], () => 0);
  assert.doesNotMatch(out[0].payload.body, /המיקום שלי/, "one place: no 'my location' line");
  assert.doesNotMatch(out[0].overBody, /המיקום שלי/);
  assert.equal(out[0].payload.ctx.place, "המיקום שלי", "the app still knows which place it was");
  const many = pick(sub({ places: [{ id: "p1", n: "בית", lat: 32.1, lon: 34.8 }] }), [inboundTo(TLV)], () => 0);
  assert.match(many[0].payload.body, /^\u200F?המיקום שלי/, "with saved places, the live alert says it's the live location");
  const en = pick(sub({ lang: "en", places: [{ id: "p1", n: "Home", lat: 32.1, lon: 34.8 }] }), [inboundTo(TLV)], () => 0);
  assert.match(en[0].payload.body, /My location/);
});

test("cleanPlaces: max 3, dedupe by name, strips control/bidi, rounds coords", () => {
  const out = cleanPlaces([
    { n: "בית\u202e<script>", lat: 32.123456, lon: 34.8 },
    { n: "בית<script>", lat: 32, lon: 34.8 },
    { n: "עבודה", lat: 31.7, lon: 35.2 },
    { n: "אמא", lat: 32.7, lon: 35 },
    { n: "רביעי", lat: 32.7, lon: 35 },
    { n: "", lat: 32, lon: 34 }, { n: "רע", lat: 999, lon: 34 }, null, "x"
  ]);
  assert.equal(out.length, 3);
  assert.ok(!/[<>\u202e]/.test(out[0].n));
  assert.equal(out[0].lat, 32.1235);
  assert.ok(out.every(x => /^p[0-9a-f]+$/.test(x.id)));
  assert.deepEqual(cleanPlaces("nope"), []);
});

test("clean() stores enabled places; a sync without places drops them (disable = delete)", () => {
  const body = { sub: { endpoint: "https://fcm.googleapis.com/x", keys: { p256dh: Buffer.alloc(65, 4).toString("base64url"), auth: Buffer.alloc(16, 7).toString("base64url") } },
    lat: TLV[0], lon: TLV[1], alerts: ["narrow"], lead: 3, near: 5, places: [{ n: "בית", lat: JLM[0], lon: JLM[1] }] };
  // p256dh חייב להתחיל ב-0x04
  body.sub.keys.p256dh = Buffer.from([4, ...Array(64).fill(1)]).toString("base64url");
  assert.equal(clean(body).sub.places.length, 1);
  delete body.places;
  assert.equal(clean(body).sub.places, undefined);
});

function memStorage(seed = {}) {
  const m = new Map(Object.entries(seed));
  return { map: m, get: async k => m.get(k), put: async (k, v) => m.set(k, v),
    delete: async k => m.delete(k), list: async ({ prefix }) => new Map([...m].filter(([k]) => k.startsWith(prefix))) };
}
const NOW = Date.UTC(2026, 11, 20, 10, 0); // לא שעות שקט
const liveSub = places => ({ endpoint: "https://fcm.googleapis.com/x", keys: { p256dh: "k", auth: "a" },
  lat: TLV[0], lon: TLV[1], alerts: ["narrow"], lead: 3, near: 5, lang: "he", quiet: false, updated: NOW, places });

test("run: far places alert independently, each named; close places dedupe to one", async () => {
  const places = cleanPlaces([{ n: "ירושלים", lat: JLM[0], lon: JLM[1] }]);
  const st = memStorage({ "sub:a": liveSub(places) });
  const sent = [];
  // מטוס מתקרב לתל אביב ואחר לירושלים באותה ריצה (שתי קבוצות). hex שונה לכל קבוצה:
  // אותו hex בשני מיקומים רחוקים באותה ריצה הוא קפיצת מיקום ונזרק (jumpGuard, 2.30.3).
  // groupCap מפורש: תקציב המקור הכן (2.30.1) מגביל לרוב לקבוצה לדקה, והטסט בודק מיקומים, לא מכסה
  const fetchPlanes = async la => [{ ...inboundTo([+la, +la > 32 ? TLV[1] : JLM[1]]), hex: +la > 32 ? "abc123" : "def456" }];
  await run(st, fetchPlanes, async (s, p) => { sent.push(p); return 201; }, NOW, null, null, undefined, { groupCap: 99 });
  assert.equal(sent.length, 2, JSON.stringify(sent.map(p => p.body)));
  assert.ok(sent.some(p => /המיקום שלי/.test(p.body)) && sent.some(p => /ירושלים/.test(p.body)));

  // מקום קרוב לחי (כ-5 ק"מ): התראה אחת בלבד לאותו מטוס
  const near = cleanPlaces([{ n: "קרוב", lat: TLV[0] + 0.045, lon: TLV[1] }]);
  const st2 = memStorage({ "sub:a": liveSub(near) });
  const sent2 = [];
  await run(st2, async () => [inboundTo(TLV)], async (s, p) => { sent2.push(p); return 201; }, NOW);
  assert.equal(sent2.length, 1);
});

test("run: daily cap is per location; legacy sent key still blocks the live location", async () => {
  const places = cleanPlaces([{ n: "ירושלים", lat: JLM[0], lon: JLM[1] }]);
  const day = new Date(NOW).toISOString().slice(0, 10);
  const st = memStorage({ "sub:a": liveSub(places), [`cap:a:${day}`]: DAILY_CAP, [`sent:a:abc123`]: NOW - 60000 });
  const sent = [];
  const fetchPlanes = async la => [{ ...inboundTo([+la, +la > 32 ? TLV[1] : JLM[1]]), hex: +la > 32 ? "abc123" : "def456" }];
  await run(st, fetchPlanes, async (s, p) => { sent.push(p); return 201; }, NOW, null, null, undefined, { groupCap: 99 });
  assert.equal(sent.length, 1); // החי חסום (מכסה+cooldown ותיק), ירושלים מתריעה
  assert.match(sent[0].body, /ירושלים/);
});

test("queued stage for a place dies when the place is disabled or moved", () => {
  const places = cleanPlaces([{ n: "בית", lat: JLM[0], lon: JLM[1] }]);
  const s = liveSub(places);
  const v = { cat: "narrow", lat: JLM[0], lon: JLM[1], locId: places[0].id };
  assert.equal(queuedStillWanted(s, v, "abc123"), true);
  assert.equal(queuedStillWanted({ ...s, places: [] }, v, "abc123"), false);
  assert.equal(queuedStillWanted(s, { ...v, lat: JLM[0] + 0.1 }, "abc123"), false);
  assert.equal(locsOf(s).length, 2);
  assert.equal(locsOf({ lat: 1, lon: 2 }).length, 1); // מנוי ותיק בלי מקומות
});

test("client: parallel locations, place name everywhere, manual not overwritten (finding 15)", async () => {
  const [app, ideas, sw, more] = await Promise.all([read("app.js"), read("ideas.js"), read("sw.js"), read("more.js")]);
  assert.match(app, /function alertLocs\(fresh\)/);
  assert.match(app, /x\?\.on/); // רק מקומות מופעלים
  assert.match(app, /movedKm\(f\.loc\.ll, d\.loc\.ll\) <= 12/); // dedup קרובים בלקוח
  assert.match(app, /p\.ls\[loc\.id\]/); // שלבים/cooldown לכל מיקום
  assert.match(app, /syncPlaces = \(\) => \[store\.get\("sky-ideas"/); // סנכרון מקומות לשרת, קריאה טרייה
  assert.match(app, /<bdi>\$\{esc\(loc\?\.name/); // באנר עם שם מקום, בלי אימוג'י (קבוצה B)
  assert.match(app, /place: ctx\?\.place/); // היסטוריה
  assert.match(app, /if \(c\.place\) lines\.push/); // alert-why
  assert.match(app, /if \(S\.meManual \|\| gpsFake\(pos\.coords\)\) return;/); // watch לא דורס ידני
  assert.match(app, /function setManual\(ll\) \{ if \(watchId != null/); // setManual עוצר watch
  assert.match(ideas, /data-on=/); // מתג הפעלה למקום
  assert.match(ideas, /placeHint/);
  assert.match(sw, /place: d\.ctx\?\.place/); // היסטוריית פוש ב-SW
  assert.match(more, /r\.place/); // היסטוריה מוצגת עם מקום
});

// ---------- ממצאי סקירה PR #135 (2.29.0): טסט שחזור לכל ממצא ----------

test("review1: no live location and no enabled places -> fetchLive uses a display cell, not an alert location", async () => {
  const app = await read("app.js");
  const src = app.slice(app.indexOf("async function fetchLive"), app.indexOf("\n}\n", app.indexOf("async function fetchLive")) + 3);
  const runFetch = async (me, S, locs) => {
    const cells = [];
    const sandbox = { API_URL: "/api", me, S, alertLocs: () => locs,
      fetchServer: async (la, lo) => { cells.push([la, lo]); return { ac: [{ hex: "abc123", seen_pos: 1 }], now: 123, partial: false, stale: false, age: 0 }; } };
    const res = await vm.runInNewContext(src + "\nfetchLive;", sandbox)(undefined);
    return { cells, res };
  };
  const none = await runFetch(TLV, { me: null }, []); // לפני התיקון: אפס תאים -> "no data"
  assert.deepEqual(none.cells, [["32.10", "34.80"]]); // תא התצוגה של TLV/me
  assert.equal(none.res.ac.length, 1);
  // בלי S.me תא התצוגה נמשך תמיד, גם כשיש מקומות מופעלים (המפה מציגה את אזור התצוגה)
  const places = await runFetch(TLV, { me: null }, [{ id: "p1", name: "ירושלים", ll: JLM }]);
  assert.deepEqual(places.cells, [["32.10", "34.80"], ["31.75", "35.20"]]);
  // עם S.me אין תא תצוגה נוסף מעבר למיקומי ההתראה
  const live = await runFetch(TLV, { me: JLM }, [{ id: "me", name: "המיקום שלי", ll: JLM }]);
  assert.deepEqual(live.cells, [["31.75", "35.20"]]);
});

test("review2: server dedup picks smallest CPA in a <=12km cluster (home keeps its over stage)", async () => {
  // חי מערבית לגבול תא קבוצה, בית כ-4 ק"מ מזרחה מעבר לגבול: קבוצות שונות, אשכול אחד
  const live = [TLV[0], 34.93], home = [TLV[0], 34.97];
  const places = cleanPlaces([{ n: "בית", lat: home[0], lon: home[1] }]);
  const s = { ...liveSub(places), lat: live[0], lon: live[1] };
  const st = memStorage({ "sub:a": s });
  const sent = [];
  await run(st, async () => [inboundTo(home)], async (x, p) => { sent.push(p); return 201; }, NOW, null, null, undefined, { groupCap: 99 });
  assert.equal(sent.length, 1, JSON.stringify(sent.map(p => p.body)));
  assert.match(sent[0].body, /בית/); // CPA של הבית ~0, של החי ~4 ק"מ
  assert.ok([...st.map.keys()].some(k => k === `q:a:${places[0].id}:abc123:over`), "over stage queued for home: " + [...st.map.keys()]);
  assert.ok(st.map.has("sent:a:abc123") && st.map.has(`sent:a:${places[0].id}:abc123`), "both locations marked sent");
});

test("review3: a scheduled stage that is actually sent still names the place in its body", async () => {
  const places = cleanPlaces([{ n: "ירושלים", lat: JLM[0], lon: JLM[1] }]);
  const st = memStorage({ "sub:a": liveSub(places) });
  const first = [], staged = [];
  // מטוס אחר לכל מיקום: אותו hex בשני מקומות רחוקים באותה ריצה הוא קפיצה ונזרק (סריקה 6, ממצא 1)
  await run(st, async la => [{ ...inboundTo([+la, +la > 32 ? TLV[1] : JLM[1]]), hex: +la > 32 ? "abc123" : "abc124" }], async (x, p) => { first.push(p); return 201; }, NOW, null, null, undefined, { groupCap: 99 });
  assert.ok([...st.map.keys()].some(k => k.startsWith("q:")), "stages queued");
  // המטוס עדיין בסריקות: סריקה נוספת מרעננת את המיקומים בזיכרון (posSeenAt)
  await run(st, async la => [{ ...inboundTo([+la - 0.1, +la > 32 ? TLV[1] : JLM[1]]), hex: +la > 32 ? "abc123" : "abc124" }], async () => 201, NOW + 60000, null, null, undefined, { groupCap: 99 });
  await flushTests(st, async (x, p) => { staged.push(p); return 201; }, NOW + 120000);
  assert.ok(staged.length >= 1, "a staged push was sent");
  for (const p of staged) assert.match(p.body, /ירושלים|המיקום שלי/, "staged body names its place: " + p.body);
  assert.ok(staged.some(p => /ירושלים/.test(p.body)), "the place stage names the place");
});

test("review4: places cache never syncs stale state; SW push-sync copy updated on place change", async () => {
  const app = await read("app.js"), ideas = await read("ideas.js");
  const seg = app.slice(app.indexOf("let placesCache"), app.indexOf("\nfunction geom"));
  let stored = [{ n: "בית", ll: JLM, on: true }];
  const sandbox = { store: { get: () => ({ places: stored }) }, S: { me: TLV }, DEMO: false, me: TLV, t: () => "המיקום שלי", placeActiveHour: (a, b, h) => a == null || b == null || a === b || (a < b ? h >= a && h < b : h >= a || h < b) };
  const alertLocs = vm.runInNewContext(seg + "\nalertLocs;", sandbox);
  assert.equal(alertLocs().length, 2);
  stored = [{ n: "בית", ll: JLM, on: false }]; // כיבוי מיד אחרי קריאה (בתוך חלון ה-cache)
  assert.equal(alertLocs(true).length, 1, "syncBody fresh read sees the disable at once");
  // placesChanged (ideas.js): מבטל cache ומעדכן מיד את עותק ה-SW למצב הטרי (מקום כבוי/מחוק = רשימה ריקה)
  const iseg = ideas.slice(ideas.indexOf("const refreshPushSyncPlaces"), ideas.indexOf("const places ="));
  let put = null;
  const isandbox = { S: { pushOff: false }, syncPlaces: () => [], dropPushSync: async () => {}, Response,
    placesCache: [{ id: "x" }], placesAt: 123,
    caches: { open: async () => ({ match: async () => ({ json: async () => ({ url: "https://x", key: "k", body: { places: [{ n: "בית" }] } }) }),
      put: async (k, r) => { put = [k, await r.json()]; }, delete: async () => {} }) } };
  const placesChanged = vm.runInNewContext(iseg + "\nplacesChanged;", isandbox);
  await placesChanged();
  assert.equal(isandbox.placesCache, null, "placesChanged invalidates the cache");
  assert.deepEqual(put, ["push-sync", { url: "https://x", key: "k", body: { places: [] } }], "SW copy rewritten fresh at once");
  // כל שינוי מקומות ב-ideas מבטל cache ומעדכן את עותק ה-SW מיד
  assert.equal((ideas.match(/setIS\("places"/g) || []).length, (ideas.match(/placesChanged\(\)/g) || []).length);
  assert.match(ideas, /saved\.body\.places = syncPlaces\(\)/); // העותק ב-SW cache נכתב מחדש עם המצב הטרי
  assert.match(app, /places: syncPlaces\(\)/); // syncBody לא קורא מה-cache
});

test("review5: server push tag is hex|locId, identical to the client tag", async () => {
  const places = cleanPlaces([{ n: "בית", lat: JLM[0], lon: JLM[1] }]);
  const loc = { id: places[0].id, name: "בית", lat: JLM[0], lon: JLM[1] };
  assert.equal(pick(sub(), [inboundTo(JLM)], () => 0, Date.now(), loc)[0].payload.tag, "abc123|" + places[0].id);
  assert.equal(pick(sub(), [inboundTo(TLV)], () => 0)[0].payload.tag, "abc123"); // חי: hex בלבד, כמו בלקוח
  // מזהה המקום בלקוח זהה למזהה בשרת, ולכן גם ה-tag זהה
  const app = await read("app.js");
  const seg = app.slice(app.indexOf("let placesCache"), app.indexOf("\nfunction geom"));
  const sandbox = { store: { get: () => ({ places: [{ n: "בית", ll: JLM, on: true }] }) }, S: { me: TLV }, DEMO: false, me: TLV,
    t: () => "המיקום שלי", placeActiveHour: () => true };
  const alertLocs = vm.runInNewContext(seg + "\nalertLocs;", sandbox);
  assert.equal(alertLocs()[1].id, places[0].id);
  assert.match(app, /getNotifications\(\{ tag: o\.tag \}\)/); // בדיקת כפילות לפי אותו tag
});

test("review6: SOS suppressed for a close location also marks sos1 (server and client)", async () => {
  const home = [TLV[0], TLV[1] + 0.042]; // כ-4 ק"מ מהחי
  const places = cleanPlaces([{ n: "בית", lat: home[0], lon: home[1] }]);
  const s = { ...liveSub(places), alerts: ["sos"] };
  const st = memStorage({ "sub:a": s, "sosseen:abc123": NOW - 30000 });
  const sent = [];
  await run(st, async () => [{ ...inboundTo(home), squawk: "7700" }], async (x, p) => { sent.push(p); return 201; }, NOW);
  assert.equal(sent.length, 1);
  assert.ok(st.map.has("sos1:a:abc123"), "live sos1 marked: " + [...st.map.keys()]);
  assert.ok(st.map.has(`sos1:a:${places[0].id}:abc123`), "place sos1 marked");

  const app = await read("app.js");
  const seg = app.slice(app.indexOf("function checkAlerts()"), app.indexOf("\nfunction alertWording("));
  const storeMap = new Map(), shown = [];
  const place = { id: places[0].id, name: "בית", ll: home };
  const p = { hex: "abc123", hot: true, suspect: false, t0: Date.now(), cats: ["sos"], followed: "", sos: "general",
    km: 4, cpaKm: 4, cpaT: 100, motionKnown: true, kmh: 700, alerted: 0, alertStages: [] };
  const sandbox = { planes: new Map([["abc123", p]]), alertLocs: () => [{ id: "me", name: "המיקום שלי", ll: TLV }, place],
    S: { quiet: false, lead: 3, alerts: ["sos"] }, DEMO: false, document: { hidden: false }, canNotify: () => true,
    nearFor: () => 30, geom: () => ({ km: 22, cpaKm: 0, cpaT: 100, bearing: 0 }), loadPhoto: () => {},
    alertableOf: x => !x?.dis && x?.disputed !== 1 && !(x?.rel < 40), alertStageDue: () => "t180", alertCooldown: () => 0, movedKm: () => 4, CATS: [{ id: "sos" }], FLIGHT_CAT: { id: "flight" },
    store: { get: (k, d) => storeMap.get(k) ?? d, set: (k, v) => storeMap.set(k, v) }, SOS_ONCE_MS: 86400000,
    showAlert: (x, cat, when, soon, stage, g, loc) => shown.push(loc), t: k => k, mins: () => "x" };
  vm.runInNewContext(seg + "\ncheckAlerts();", sandbox);
  assert.equal(shown.length, 1);
  assert.equal(shown[0].id, places[0].id); // CPA קטן יותר מנצח גם בלקוח
  const once = storeMap.get("sky-sos1") || {};
  assert.ok(once["abc123|" + places[0].id] && once["abc123|me"], "client sos1 marked for both: " + JSON.stringify(once));
});

test("review7: admin backup omits places; restore passes places through cleanPlaces", async () => {
  const places = cleanPlaces([{ n: "בית", lat: JLM[0], lon: JLM[1] }]);
  const st = memStorage({ "sub:a": liveSub(places), vapid: { publicKey: "k", privateJwk: {} } });
  const b = await backup(st, NOW);
  assert.equal(b.subs[0].places, undefined);
  assert.ok(!JSON.stringify(b).includes("בית"), "place names/locations do not leave in a backup");
  const fresh = memStorage();
  // 2.30.8: שחזור עובר ולידציית הרשמה מלאה, אז המפתחות חייבים להיות בצורת P-256 אמיתית
  const evil = { ...liveSub(undefined),
    keys: { p256dh: b64u(Uint8Array.from({ length: 65 }, (_, i) => (i === 0 ? 4 : i))), auth: b64u(new Uint8Array(16).fill(7)) },
    places: [
    { n: "בית<script>\u202e", lat: JLM[0], lon: JLM[1], id: "x:y:z" },
    { n: "עבודה", lat: 32, lon: 34.8, id: "me" }, { n: "אמא", lat: 32.7, lon: 35 },
    { n: "רביעי", lat: 32.7, lon: 35 }, { n: "רע", lat: 999, lon: 35 }] };
  const r = await restore(fresh, { kind: "push-backup", vapid: await newVapidKeys(), subs: [evil] }); // 2.30.8: זוג VAPID מזויף נדחה (ממצא 8)
  assert.equal(r.added, 1);
  const stored = [...fresh.map.values()].find(v => v && v.endpoint);
  assert.equal(stored.places.length, 3);
  assert.ok(stored.places.every(x => /^p[0-9a-f]+$/.test(x.id)), "ids recomputed, no key injection");
  assert.ok(!/[<>\u202e]/.test(stored.places[0].n));
});

test("delta: close place whose group failed is still marked sent/sos1, no re-alert next run", async () => {
  // חי ובית כ-4 ק"מ זה מזה אבל בתאי מקור שונים: כשל בקבוצת הבית מוציא אותו מהאשכול
  const live = [TLV[0], 34.93], home = [TLV[0], 34.97];
  const places = cleanPlaces([{ n: "בית", lat: home[0], lon: home[1] }]);
  for (const sos of [false, true]) {
    const s = { ...liveSub(places), lat: live[0], lon: live[1], ...(sos ? { alerts: ["sos"] } : {}) };
    const st = memStorage({ "sub:a": s, ...(sos ? { "sosseen:abc123": NOW - 30000 } : {}) });
    const sent = [], plane = { ...inboundTo(home), ...(sos ? { squawk: "7700" } : {}) };
    const send = async (x, p) => { sent.push(p); return 201; };
    // ריצה 1: קבוצת הבית (תא lon 35.10) נכשלת, רק החי נאסף ומתריע
    await run(st, async (la, lo) => { if (lo === "35.10") throw new Error("source down"); return [plane]; }, send, NOW, null, null, undefined, { groupCap: 99 });
    assert.equal(sent.length, 1, `sos=${sos} first run alerts once`);
    assert.ok(st.map.has(`sent:a:${places[0].id}:abc123`), `sos=${sos} failed-group place marked sent: ` + [...st.map.keys()]);
    if (sos) assert.ok(st.map.has(`sos1:a:${places[0].id}:abc123`), "failed-group place marked sos1");
    // ריצה 2: שתי הקבוצות תקינות, אותו מטוס — הבית לא מתריע שוב על אותה התראה
    await run(st, async () => [plane], send, NOW + 60000, null, null, undefined, { groupCap: 99 });
    assert.equal(sent.length, 1, `sos=${sos} no duplicate alert next run`);
  }
});
