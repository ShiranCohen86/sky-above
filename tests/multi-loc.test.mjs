// 2.29.0: כמה מיקומים במקביל — חי + מקומות שמורים מופעלים, בלקוח ובשרת.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { pick } from "../lib/alerts.mjs";
import { clean, cleanPlaces, locsOf, run, queuedStillWanted, DAILY_CAP } from "../lib/pushhub.mjs";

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

test("pick for the live location names it too (every alert carries a place)", () => {
  const out = pick(sub(), [inboundTo(TLV)], () => 0);
  assert.match(out[0].payload.body, /המיקום שלי/);
  assert.equal(out[0].payload.ctx.place, "המיקום שלי");
  const en = pick(sub({ lang: "en" }), [inboundTo(TLV)], () => 0);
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
  // אותו מטוס מתקרב גם לתל אביב וגם לירושלים באותה ריצה (שתי קבוצות)
  const fetchPlanes = async la => [inboundTo([+la, +la > 32 ? TLV[1] : JLM[1]])];
  await run(st, fetchPlanes, async (s, p) => { sent.push(p); return 201; }, NOW);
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
  const fetchPlanes = async la => [inboundTo([+la, +la > 32 ? TLV[1] : JLM[1]])];
  await run(st, fetchPlanes, async (s, p) => { sent.push(p); return 201; }, NOW);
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
  assert.match(app, /function alertLocs\(\)/);
  assert.match(app, /x\?\.on/); // רק מקומות מופעלים
  assert.match(app, /movedKm\(f\.loc\.ll, d\.loc\.ll\) <= 12/); // dedup קרובים בלקוח
  assert.match(app, /p\.ls\[loc\.id\]/); // שלבים/cooldown לכל מיקום
  assert.match(app, /places: alertLocs\(\)\.slice\(1\)/); // סנכרון מקומות לשרת
  assert.match(app, /📍 \$\{esc\(loc\?\.name/); // באנר עם שם מקום
  assert.match(app, /place: ctx\?\.place/); // היסטוריה
  assert.match(app, /if \(c\.place\) lines\.push/); // alert-why
  assert.match(app, /if \(S\.meManual\) return;/); // watch לא דורס ידני
  assert.match(app, /function setManual\(ll\) \{ if \(watchId != null/); // setManual עוצר watch
  assert.match(ideas, /data-on=/); // מתג הפעלה למקום
  assert.match(ideas, /placeHint/);
  assert.match(sw, /place: d\.ctx\?\.place/); // היסטוריית פוש ב-SW
  assert.match(more, /r\.place/); // היסטוריה מוצגת עם מקום
});
