// SCAN-2 ו-SCAN-C: רענון לא מתריע שוב, ומעבר אחד הוא שורה אחת עם המרחק שבו המטוס יעבור
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { makeClient } from "./client-harness.mjs";
const read = f => readFileSync(new URL("../" + f, import.meta.url), "utf8"), app = read("app.js");
const cut = (s, a, b) => s.slice(s.indexOf(a), s.indexOf(b, s.indexOf(a)));
const HOME = [32.0853, 34.7818];
// מטוס רחב שטס ישר אל הבית ממרחק km
const inbound = (km, more = {}) => ({ hex: "abc123", flight: "DAL234", t: "A339", lat: HOME[0] - km / 111, lon: HOME[1], alt_baro: 12000, baro_rate: 0, gs: 432, track: 0, seen: 0, seen_pos: 0, ...more });
function phone(ls, clock) {
  const D = class extends Date { static now() { return clock.t; } constructor(...a) { a.length ? super(...a) : super(clock.t); } };
  const c = makeClient({ ls, Date: D, S: { alerts: ["sos", "wide", "over"] } });
  return { ...c, see: rec => { c.ingest([rec]); for (const p of c.planes.values()) c.enrich(p); c.checkAlerts(); return c.fired.map(f => f.stage); } };
}
test("SCAN-2: after a refresh the same pass does not alert again, and the later stages still do, each once", () => {
  const ls = new Map(), clock = { t: Date.UTC(2027, 0, 1, 12) }, a = phone(ls, clock);
  const first = a.see(inbound(26)); assert.equal(first.length, 1, String(first));
  for (let i = 0; i < 3; i++) { clock.t += 1000; assert.deepEqual(phone(ls, clock).see(inbound(26 - (i + 1) * .22)), [], "refresh " + i); }
  clock.t += 97e3; const b = phone(ls, clock); assert.deepEqual(b.see(inbound(4)), ["t60"]);
  clock.t += 2000; assert.deepEqual(phone(ls, clock).see(inbound(3.6)), []);
  clock.t += 12e3; const d = phone(ls, clock); assert.deepEqual(d.see(inbound(1)), ["over"]);
  clock.t += 2000; assert.deepEqual(phone(ls, clock).see(inbound(.6)), []);
});
test("SCAN-2: an emergency that starts after the refresh still alerts, and a pass long after the cooldown alerts again", () => {
  const ls = new Map(), clock = { t: Date.UTC(2027, 0, 1, 12) }; phone(ls, clock).see(inbound(26));
  clock.t += 5e3; const b = phone(ls, clock); b.see(inbound(25, { squawk: "7700" })); clock.t += 25e3; b.see(inbound(20, { squawk: "7700" }));
  assert.deepEqual(b.fired.map(f => f.cat), ["sos"]);
  const l2 = new Map(), c2 = { t: clock.t }; phone(l2, c2).see(inbound(26)); c2.t += 3 * 36e5; assert.equal(phone(l2, c2).see(inbound(26)).length, 1);
});
test("SCAN-2: the same plane coming back later alerts again in every stage, when the app was closed in between", () => {
  for (const gap of [6, 15, 25, 60, 119]) for (const seen of [[26, 4, 1], [26]]) {
    const ls = new Map(), clock = { t: Date.UTC(2027, 0, 1, 12) }, pass = list => { const got = []; let at = list[0]; for (const km of list) { clock.t += (at - km) / .222 * 1000; at = km; got.push(...phone(ls, clock).see(inbound(km))); } return got; };
    assert.equal(pass(seen).length, seen.length); clock.t += gap * 6e4 + (seen.length < 2 ? 6e5 : 0); const got = pass([26, 4, 1]); assert.equal(got.length, 3, `${gap} min after ${seen}: ${got}`);
  }
});
test("SCAN-2: a hovering, slow or unknown-motion aircraft that stays overhead alerts once, however often the app is reopened", () => {
  for (const more of [{ gs: 10 }, { gs: 60 }, { gs: undefined, track: undefined }]) {
    const ls = new Map(), clock = { t: Date.UTC(2027, 0, 1, 12) }; let n = 0;
    for (let i = 0; i < 20; i++) { n += phone(ls, clock).see(inbound(1.5, { ...more, flight: "N1", track: more.gs ? 90 : undefined })).length; clock.t += 3e5; }
    assert.equal(n, 1, JSON.stringify(more));
  }
});
test("SCAN-2: a broken saved value does not stop the app, and nothing is saved after the data was deleted", () => {
  for (const bad of ['"x"', "[1,2]", '{"abc123":null}', '{"abc123":[1]}', '{"abc123":[1799000000000000,1,["t180"],{"me":{"alerted":1,"stages":null}}]}', '{"abc123":[1799000000000000,1,["t180"],{"me":{"alerted":1,"stages":5}}]}']) assert.equal(phone(new Map([["sky-alerted", bad]]), { t: Date.UTC(2027, 0, 1) }).see(inbound(26)).length, 1, bad);
  const ls = new Map(), a = phone(ls, { t: Date.UTC(2027, 0, 1) }); a.sb.skyGone = true; a.see(inbound(26)); assert.ok(!ls.has("sky-alerted"));
});
const fold = new Function("const TXT = { he: { myLoc: 'המיקום שלי' }, en: { myLoc: 'My location' } };" + cut(read("more.js"), "function foldRecent(", "async function drawRecent(") + "return foldRecent;")();
const T = 1.8e12, row = (min, more = {}) => ({ hex: "abc123", place: "בית", cat: "wide", at: T + min * 6e4, km: 26, cpaKm: 1, ...more });
test("SCAN-C: one row for a plane, place and pass, with the values of the last stage", () => {
  const r = fold([row(0), row(2, { km: 9 }), row(3, { km: 1 }), row(0.1), row(0, { hex: "def456" }), row(0, { place: "עבודה" })]);
  assert.equal(r.length, 3); assert.deepEqual([r[0].at, r[0].km], [T + 18e4, 1]);
  assert.equal(fold([...r, row(0), row(2)]).length, 3, "the copy from the phone notifications folds into the same row");
  assert.equal(fold([row(0), row(45)]).length, 2, "another pass is another row");
  const many = Array.from({ length: 9 }, (_, i) => row(i * 15)), once = fold(many); assert.ok(once.length >= 5, "a plane that keeps coming back is not one row: " + once.length);
  let kept = []; for (const x of many) kept = fold([x, ...kept]); assert.ok(kept.length >= 4, "also when the list is folded after every alert: " + kept.length);
  assert.equal(fold([row(0, { place: "המיקום שלי" }), row(2, { place: "My location" })]).length, 1, "the language was changed in the middle");
});
test("SCAN-C: an emergency stage keeps the row an emergency", () => {
  const [r] = fold([row(0, { cat: "sos", sos: "general" }), row(2, { cat: "wide" })]); assert.equal(r.cat, "sos"); assert.equal(r.sos, "general");
});
async function list(lang, rows) {
  const box = {}, src = read("more.js"), saved = {};
  const f = new Function("$", "DEMO", "store", "caches", "S", "t", "catName", "CATS", "FLIGHT_CAT", "esc", "foldRecent", "window", cut(src, "async function drawRecent()", "\nfunction drawAlbum()") + "return drawRecent();");
  await f(() => box, false, { get: () => rows, set: (k, v) => { saved[k] = v; } }, { open: async () => ({ match: async () => ({ json: async () => rows.slice(0, 1) }) }) }, { lang }, k => k, c => c.id, [{ id: "wide" }], {}, String, fold, {});
  return [box.innerHTML, saved["sky-recent"]];
}
test("SCAN-C: the list says where it will pass first, then how far it was, in both languages", async () => {
  const [he, saved] = await list("he", [row(2), row(0)]); assert.equal(saved.length, 1); assert.equal(he.match(/<button/g).length, 1);
  assert.match(he, /יעבור במרחק 1 ק"מ.*בזמן ההתראה 26 ק"מ/); assert.match((await list("en", [row(2)]))[0], /Will pass 1 km from you.*26 km at alert time/);
  assert.doesNotMatch((await list("he", [row(2, { km: 1.4, cpaKm: 1 })]))[0], /יעבור במרחק/);
});
