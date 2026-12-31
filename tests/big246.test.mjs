// גרסה 2.46.0 ("גרסה אחת גדולה"): 20 רעיונות. כאן בדיקות השרת (בדיקה שבועית, איחוד התראות)
// והלקוח (ideas7.js) בהמשך הקובץ.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = f => readFileSync(new URL("../" + f, import.meta.url), "utf8");
const N = Date.UTC(2026, 11, 22, 10, 0), ME = [32.0853, 34.7818];
const sub = over => ({ endpoint: "https://fcm.googleapis.com/x", keys: { p256dh: "k", auth: "a" }, lat: ME[0], lon: ME[1],
  alerts: ["heli"], flights: [], lead: 3, near: 5, lang: "en", quiet: false, updated: N, ...over });
function mem(seed = {}) {
  const m = new Map(Object.entries(seed));
  return { map: m, get: async k => m.get(k), put: async (k, v) => { m.set(k, v); },
    delete: async k => m.delete(k), list: async ({ prefix }) => new Map([...m].filter(([k]) => k.startsWith(prefix))) };
}
const quiet = async f => { const l = console.log; console.log = () => {}; try { return await f(); } finally { console.log = l; } };

test("idea 2: three planes in the same minute make one buzz that names the others", async () => {
  const { run, BATCH_MAX } = await import("../lib/pushhub.mjs");
  const { batchLine } = await import("../lib/alerts.mjs");
  assert.equal(BATCH_MAX, 3);
  assert.equal(batchLine("en", ["A", "B"]), "Also on the way: A, B");
  assert.match(batchLine("he", ["A"]), /גם בדרך אליך: A/);
  const heli = (hex, call, dLat) => ({ hex, flight: call, t: "A139", category: "A7", lat: ME[0] + dLat, lon: ME[1], gs: 60, alt_baro: 900, track: 180, seen_pos: 0 });
  const planes = [heli("aaa001", "HEL1", 0.030), heli("aaa002", "HEL2", 0.034), heli("aaa003", "HEL3", 0.038)]; // 3-4 ק"מ, בדרך אליך: יקבלו גם שלב "בדקה לפני"
  const st = mem({ "sub:a": sub() }), out = [];
  await quiet(() => run(st, async () => planes, async (s, p) => { out.push(p); return 201; }, N, null, undefined, { groupCap: 99 }));
  assert.equal(out.length, 1, "one push, not three");
  assert.match(out[0].body, /Also on the way: /);
  const q = [...st.map.keys()].filter(k => k.startsWith("q:"));
  assert.ok(q.some(k => k.includes("aaa002")) && q.some(k => k.includes("aaa003")), "the joined planes keep their own later alert");
  // מטוסים בלי שלב מאוחר (כבר ממש קרובים) לא מתאחדים: כל אחד מקבל פוש משלו
  const st2 = mem({ "sub:a": sub() }), out2 = [];
  await quiet(() => run(st2, async () => [heli("bbb001", "HEL4", 0.004), heli("bbb002", "HEL5", 0.005)], async (s, p) => { out2.push(p); return 201; }, N, null, undefined, { groupCap: 99 }));
  assert.equal(out2.length, 2);
  // שלב עם מצוקה לא מצטרף לאיחוד ותמיד מקבל פוש משלו
  const src = read("lib/pushhub.mjs");
  assert.match(src, /batchable = c => c\[0\]\.a\.prio >= 2 && !c\[0\]\.a\.sos/);
});

test("idea 1: a week with no alert sends one 'still on' push in the evening, once a week", async () => {
  const { weeklyCheck, STILL_ON } = await import("../lib/pushhub.mjs");
  const WEEK = 7 * 864e5, eve = Date.UTC(2026, 11, 22, 16, 30); // 18:30 בישראל
  const old = sub({ created: eve - 30 * 864e5, lastOkPushAt: eve - 8 * 864e5 });
  const go = async (s, now = eve) => {
    const st = mem({ "sub:a": s }), out = [];
    const n = await weeklyCheck(st, [["sub:a", s]], async (x, p) => { out.push(p); return 201; }, {}, now);
    return { n, out, st };
  };
  let r = await go(old);
  assert.equal(r.n, 1); assert.equal(r.out[0].title, STILL_ON.en.title);
  assert.equal((await r.st.get("sub:a")).chkAt, eve);
  assert.equal((await go({ ...old, chkAt: eve - 3 * 864e5 })).n, 0, "already checked this week");
  assert.equal((await go({ ...old, lastOkPushAt: eve - 2 * 864e5 })).n, 0, "an alert came this week");
  assert.equal((await go({ ...old, created: eve - 2 * 864e5 })).n, 0, "new subscriber");
  assert.equal((await go(old, Date.UTC(2026, 11, 22, 7, 0))).n, 0, "not in the morning");
  assert.equal((await go({ ...old, quietNow: true })).n, 0, "quiet hours");
  // מנוי שנמחק בשירות הפוש נמחק גם אצלנו
  const st = mem({ "sub:a": old });
  await weeklyCheck(st, [["sub:a", old]], async () => 410, {}, eve);
  assert.equal(await st.get("sub:a"), undefined);
  assert.ok(WEEK > 0);
});

test("idea 5: vibration differs by aircraft type, in the push and in the open app", () => {
  for (const f of ["sw.js", "ideas5.js"]) {
    const s = read(f);
    for (const k of ["heli", "giant", "wide", "prop", "mil", "cargo"]) assert.match(s, new RegExp(`${k}: \\[`), f + " " + k);
  }
});

// ---------- צד האפליקציה: ideas7.js בתוך vm ----------
import vm from "node:vm";
const src7 = read("ideas7.js"), sat = read("sat.js");
function load7({ LS = {}, planes = [], lang = "he", sunAlt = () => 30, now = Date.now(), search = "", fetcher = null, me = [32.08, 34.78] } = {}) {
  const notes = [], modals = [], picks = [], el = () => ({ classList: { toggle() {}, add() {}, remove() {}, contains: () => false }, querySelector: () => null, querySelectorAll: () => [], addEventListener() {}, setAttribute() {}, insertAdjacentHTML() {}, remove() {}, appendChild() {}, focus() {} });
  const sb = {
    S: { lang, me, alerts: [], near: 3 }, me, DEMO: false, lastDataAt: now, picked: null, nextLoadAt: 0, fails: 0,
    planes: new Map(planes.map(p => [p.hex, p])), ACINFO: { B738: { en: "Boeing 737-800" } },
    store: { get: (k, d) => k in LS ? LS[k] : d, set: (k, v) => { LS[k] = v; } },
    esc: s => String(s ?? ""), $: () => null, t: k => k, mins: s => Math.round(s / 60) + " min", typeName: p => p.type || "Airbus A320", label: p => p.call,
    note: (...a) => notes.push(a), pushSync() {}, pick: h => picks.push(h), load: async () => 1, loadPhoto: () => "photo", loadJs: async () => {},
    flightNorm: s => String(s || "").toUpperCase().replace(/[^A-Z0-9]/g, ""), matchFlight: (c, l) => l.includes(String(c || "").toUpperCase()),
    navigator: {}, document: { hidden: false, head: { appendChild() {} }, body: el(), createElement: el, querySelector: () => null, querySelectorAll: () => [], addEventListener() {}, documentElement: { classList: { add() {}, remove() {} } } },
    location: { hash: "", search, pathname: "/", origin: "https://x", href: "https://x/" + search }, history: { replaceState() {}, state: null },
    addEventListener() {}, setInterval() {}, setTimeout() {}, URLSearchParams, URL, Date, Math, JSON, Promise, Set, Map, Proxy, Object, Array, String, Number, Infinity,
    fetch: fetcher || (async () => ({ ok: false, json: async () => ({}) })), AbortSignal: { timeout: () => undefined },
    sunAlt,
    skyIdeas2: { modal: (title, body, onClick) => { const box = { title, body, onClick, inner: body, querySelector: s => s === ".i2-body" ? { set innerHTML(v) { box.inner = v; } } : { set textContent(v) { box.inner = v; }, set innerHTML(v) { box.inner = v; } }, querySelectorAll: () => [], addEventListener() {} }; modals.push(box); return box; } },
    skyIdeas4: { dbAt: (p, s) => s < 1200 ? 80 : 50, runwayCounts: () => ({ land: {}, up: {} }) }
  };
  sb.window = sb; sb.self = sb; sb.globalThis = sb;
  vm.createContext(sb);
  vm.runInContext(src7, sb);
  return { I: sb.skyIdeas7, LS, notes, modals, picks, sb };
}
const pl = over => ({ hex: "4x0001", call: "ELY001", t: "B738", km: 3, altM: 3000, lat: 32.08, lon: 34.80, bearing: 90, track: 90, trackKnown: true, stale: false, kmh: 700, motionKnown: true, cpaT: 300, cpaKm: 1, ...over });

test("idea 7: visible to the eye counts height and distance; hidden planes don't ring in the open app", () => {
  const { I, sb, LS } = load7({ planes: [pl(), pl({ hex: "4x0002", km: 25, altM: 11000, cpaKm: 25 }), pl({ hex: "4x0008", km: 30, altM: 3000, cpaKm: 1, cpaT: 300 })] });
  assert.equal(I.visible(pl()), true);
  assert.equal(I.visible(pl({ km: 14, altM: 11000 })), false, "11 km up and 14 km away is over 15 km slant by day");
  assert.equal(I.visible(pl({ km: 14, altM: 11000 }), -10), true, "at night the lights are seen farther");
  assert.equal(I.visible(pl({ gnd: true })), false);
  // הסינון כבוי: שום מטוס לא נראה "מושתק"
  assert.equal(sb.skyMute["4x0002"], undefined);
  LS["sky-ideas"] = { vis: true };
  assert.equal(sb.skyMute["4x0002"], Infinity, "too far to see: the app's mute check skips it");
  assert.equal(sb.skyMute["4x0001"], undefined, "visible plane still rings");
  assert.equal(sb.skyMute["4x0008"], undefined, "30 km away now but passing overhead: judged by the closest point, like the server");
  assert.deepEqual(Object.keys(sb.skyMute), [], "the mute list itself stays empty");
  sb.planes.get("4x0002").followed = true;
  assert.equal(sb.skyMute["4x0002"], undefined, "a followed flight always rings");
  // השרת: אותו כלל בלי עננים
  assert.match(read("lib/alerts.mjs"), /if \(sub\.vis && cat\.id !== "sos" && cat\.id !== "flight" && Math\.hypot\(/);
  assert.match(read("lib/pushhub.mjs"), /\.\.\.\(body\.vis === true \? \{ vis: true \} : \{\}\)/);
});

test("idea 7: the server skips a plane too far to see only when the subscriber asked", async () => {
  const { pick } = await import("../lib/alerts.mjs");
  // 12 ק"מ צפונה ובגובה 39,000 רגל (כ-11.9 ק"מ): כ-17 ק"מ באלכסון
  const far = [{ hex: "abc001", flight: "ELY1", t: "B738", lat: ME[0] + 0.108, lon: ME[1], gs: 0, alt_baro: 39000, track: 0 }];
  assert.equal(pick(sub({ alerts: ["narrow"], near: 15 }), far, () => 0, N).length, 1);
  assert.equal(pick(sub({ alerts: ["narrow"], near: 15, vis: true }), far, () => 0, N).length, 0, "too far to see");
  const low = [{ ...far[0], alt_baro: 3000 }];
  assert.equal(pick(sub({ alerts: ["narrow"], near: 15, vis: true }), low, () => 0, N).length, 1, "low enough to see");
  const sos = [{ ...far[0], squawk: "7700" }];
  assert.equal(pick(sub({ alerts: ["sos", "narrow"], near: 15, vis: true }), sos, () => 0, N).length, 1, "an emergency always alerts");
});

test("idea 4: data saver slows checks and skips preloaded photos, but a plane you open still gets its photo", async () => {
  const { I, sb, LS } = load7();
  assert.equal(I.saver(), false);
  LS["sky-ideas"] = { save: true };
  assert.equal(sb.loadPhoto("abc123"), undefined, "no preload");
  assert.equal(sb.loadPhoto("abc123", () => {}), "photo", "opened plane");
  await sb.load();
  assert.ok(sb.nextLoadAt > Date.now() + 15000);
  LS["sky-ideas"] = {};
  sb.navigator.connection = { saveData: true };
  assert.equal(I.saver(), true, "the phone's own data saver turns it on");
});

test("idea 9: contrails need below -40°C; ice humidity decides how long they stay", () => {
  const { I } = load7();
  assert.equal(I.contrailClass(-35, 90), 0);
  assert.equal(I.contrailClass(-50, 20), 1);
  assert.equal(I.contrailClass(-50, 50), 2);
  assert.equal(I.contrailClass(-50, 70), 3, "70% over water at -50°C is above 100% over ice");
});

test("idea 10: the best hour mixes how busy each hour was with tomorrow's clouds, and says when it's still learning", () => {
  const { I, LS } = load7();
  const day = new Date(), d = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}-${String(day.getDate()).padStart(2, "0")}`;
  const h = { time: [], cloud_cover: [] };
  for (let i = 0; i < 24; i++) { h.time.push(`${d}T${String(i).padStart(2, "0")}:00`); h.cloud_cover.push(i === 22 ? 100 : 0); }
  assert.equal(I.bestHour(h).few, true);
  const c = Array(24).fill(10), n = Array(24).fill(10); c[22] = 500; c[21] = 300;
  LS["sky-hours7"] = { c, n };
  const b = I.bestHour(h);
  if (new Date().getHours() < 21) assert.equal(b.h, 21, "22:00 is busier but fully clouded");
  else assert.ok(b.late || b.h > new Date().getHours());
});

test("idea 15: space station passes are worked out from the orbit, only when dark here and lit up there", () => {
  const { I, sb } = load7({ sunAlt: () => -20 });
  vm.runInContext(sat, sb);
  assert.equal(typeof sb.satellite.twoline2satrec, "function");
  const tle = { l1: "1 25544U 98067A   24001.50000000  .00016717  00000-0  30035-3 0  9993", l2: "2 25544  51.6416 247.4627 0006703 130.5360 325.0288 15.50064687432791" };
  const from = Date.UTC(2024, 0, 1, 12);
  const ps = I.issPasses(tle, [32.08, 34.78], from, 2);
  assert.ok(ps.length >= 1, "the ISS passes over Israel within two days");
  for (const p of ps) { assert.ok(p.max >= 10 && p.max <= 90); assert.ok(p.end >= p.start && p.end - p.start < 15 * 60000); }
  const dayOnly = load7({ sunAlt: () => 30 }); vm.runInContext(sat, dayOnly.sb);
  assert.equal(dayOnly.I.issPasses(tle, [32.08, 34.78], from, 2).length, 0, "never in daylight");
  // הצל של כדור הארץ: לוויין מאחורי כדור הארץ, בתוך הגליל, חשוך
  assert.equal(I.sunlit({ x: -7000, y: 0, z: 0 }, [1, 0, 0]), false);
  assert.equal(I.sunlit({ x: -7000, y: 0, z: 7000 }, [1, 0, 0]), true);
});

test("idea 15: the server passes on only the two standard orbit lines", async () => {
  const { parseTle } = await import("../lib/tle.mjs");
  const l1 = "1 25544U 98067A   24001.50000000  .00016717  00000-0  30035-3 0  9993", l2 = "2 25544  51.6416 247.4627 0006703 130.5360 325.0288 15.50064687432791";
  assert.deepEqual(parseTle(`ISS (ZARYA)\n${l1}\r\n${l2}\n`), { name: "ISS", l1, l2 });
  assert.equal(parseTle("<html>nope</html>"), null);
});

test("idea 12: landing time from the plane's live position, only when it heads to Ben Gurion", () => {
  const toward = pl({ call: "ELY002", lat: 32.0114, lon: 34.8867 - 0.9, track: 90, kmh: 600, km: 80 }); // כ-85 ק"מ ממערב, טס מזרחה
  const away = pl({ hex: "4x0003", call: "ELY003", lat: 32.0114, lon: 34.8867 - 0.9, track: 270, kmh: 600 });
  const { I } = load7({ planes: [toward, away] });
  const e = I.etaFor("ELY002");
  assert.ok(e && e.m >= 10 && e.m <= 15, JSON.stringify(e));
  assert.match(e.line, /נחיתה בעוד כ-\d+ דקות/);
  assert.equal(I.etaFor("ELY003"), null, "flying away");
  assert.equal(I.etaFor("ELY999"), null);
  assert.match(read("ideas2.js"), /window\.skyIdeas7\?\.etaFor\?\.\(p\.f\)/);
});

test("idea 14: a ?f= link focuses the flight once it shows up, and says so if it never does", () => {
  const a = load7({ search: "?f=ly001", planes: [pl({ call: "LY001" })] });
  assert.deepEqual(a.picks, ["4x0001"]);
  assert.match(a.notes[0][0], /LY001/);
  const b = load7({ search: "?f=LY777" });
  assert.equal(b.picks.length, 0);
  b.sb.planes.set("4x0009", pl({ hex: "4x0009", call: "LY777" }));
  b.I.linkTry();
  assert.deepEqual(b.picks, ["4x0009"]);
  assert.equal(load7({ search: "?f=<script>" }).picks.length, 0);
  assert.equal(b.I.linkOf("LY001"), "https://x/?f=LY001");
});

test("idea 16: a plane turning a full circle near you is told once; a climb after a low approach is a go-around", () => {
  const p = pl({ hex: "4x0004", call: "ELY4", km: 4 });
  const { I, sb, notes } = load7({ planes: [p] });
  const realNow = Date.now; let t = realNow();
  try {
    Date.now = () => t;
    for (let i = 0; i < 10; i++) { p.track = (i * 40) % 360; sb.lastDataAt = t; I.trackHist(); t += 6000; }
    I.detect(); I.detect();
    assert.equal(notes.length, 1); assert.match(notes[0][0], /מסתובב/);
    // נחיתה שבוטלה ליד נתב"ג
    const g = pl({ hex: "4x0005", call: "ELY5", lat: 32.0114, lon: 34.85, km: 20 });
    sb.planes.set(g.hex, g);
    for (const alt of [900, 700, 450, 300, 400, 650, 800]) { g.altM = alt; sb.lastDataAt = t; I.trackHist(); t += 6000; }
    I.detect();
    assert.ok(notes.some(n => /נחיתה שבוטלה/.test(n[0])));
    assert.equal(I.turnSum([{ trk: 350 }, { trk: 10 }]), 20, "turning across north is +20, not -340");
  } finally { Date.now = realNow; }
});

test("ideas 3, 10, 11: one minute of collecting counts the year, the busy hour and loud passes", () => {
  const { I, LS } = load7({ planes: [pl({ km: 1, altM: 600 }), pl({ hex: "4x0006", km: 40 })] });
  I.collect(); I.collect(); I.noiseRec(); I.noiseRec();
  const y = LS["sky-year7"];
  assert.equal(JSON.stringify(y.seen), '["4x0001"]', "a plane counts once a day, only within 15 km");
  assert.equal(y.types.B738, 1);
  assert.equal(y.low.m, 600);
  assert.equal(LS["sky-hours7"].n[new Date().getHours()], 2);
  assert.equal(LS["sky-noise7"].length, 1, "one loud pass per plane per 15 minutes");
  assert.equal(I.yearStats().n, 1);
});

test("idea 18: low passes near Ben Gurion are kept in about 500 m cells", () => {
  const { I, LS } = load7({ planes: [pl({ lat: 32.03, lon: 34.85, altM: 400 }), pl({ hex: "4x0007", lat: 32.03, lon: 34.85, altM: 2000 })] });
  I.lowRec();
  const cells = Object.values(LS["sky-low7"].c);
  assert.equal(cells.length, 1); assert.equal(cells[0].n, 1); assert.equal(cells[0].m, 400);
});

test("idea 20: the flyover says plainly that the route isn't out yet", () => {
  const { I, modals } = load7();
  I.flyover();
  assert.match(modals[0].body, /עוד לא פורסם/);
});

test("2.46 wiring: ideas7 and sat.js are lazy, cached, published and loaded after ideas6", () => {
  assert.match(read("ideas6.js"), /loadJs\("ideas7\.js"\)/);
  assert.match(read("sw.js"), /"ideas7\.js", "sat\.js"/);
  assert.match(read("_headers"), /\/ideas7\.js\n  Cache-Control: no-cache\n\/sat\.js/);
  assert.match(read("sat.js"), /License: MIT/);
  assert.match(read("lib/api.mjs"), /u\.pathname === "\/api\/iss"/);
});

test("review: a re-sync keeps the weekly check's date, so the 'still on' push stays once a week", async () => {
  const { upsert, weeklyCheck } = await import("../lib/pushhub.mjs");
  const eve = Date.UTC(2026, 11, 22, 16, 30);
  const { b64u } = await import("../lib/webpush.mjs");
  const keys = { p256dh: b64u(Uint8Array.from({ length: 65 }, (_, i) => (i === 0 ? 4 : i))), auth: b64u(new Uint8Array(16).fill(7)) };
  const body = { sub: { endpoint: "https://fcm.googleapis.com/fcm/send/wk", keys }, lat: ME[0], lon: ME[1], alerts: ["heli"], lead: 3, near: 5, lang: "en", quiet: false };
  const st = mem();
  const r = await upsert(st, body, eve - 30 * 864e5);
  assert.ok(!r.error, JSON.stringify(r));
  const k = [...st.map.keys()].find(x => x.startsWith("sub:"));
  const s0 = await st.get(k);
  await st.put(k, { ...s0, lastOkPushAt: eve - 8 * 864e5 });
  const send = async () => 201;
  assert.equal(await weeklyCheck(st, [[k, await st.get(k)]], send, {}, eve), 1);
  await upsert(st, body, eve + 3600e3); // הטלפון סנכרן שוב
  assert.equal((await st.get(k)).chkAt, eve);
  assert.equal(await weeklyCheck(st, [[k, await st.get(k)]], send, {}, eve + 864e5), 0, "not again the next evening");
});

test("review: batching only joins planes that get their own later alert, and the cap line counts them", () => {
  const src = read("lib/pushhub.mjs");
  assert.match(src, /const joins = e => batchable\(e\) && e\[0\]\.a\.stage !== "over" && e\[0\]\.a\.queue\?\.length > 0;/);
  assert.doesNotMatch(src, /DAILY_CAP|capFor/);
  assert.match(src, /keep\.chkAt = existing\.chkAt/);
});

test("review: a low pass counts once per plane, and the noise CSV can't start a formula", () => {
  const p = pl({ lat: 32.03, lon: 34.85, altM: 400 });
  const { I, LS } = load7({ planes: [p] });
  I.lowRec(); I.lowRec(); I.lowRec();
  assert.equal(Object.values(LS["sky-low7"].c)[0].n, 1);
  assert.match(src7, /replace\(\/\^\[=\+\\-@\\t\\r\]\/, "'\$&"\)/);
  assert.match(read("lib/api.mjs"), /out\.status === 200 \? "public, max-age=3600" : "no-store"/);
});

test("2.55.9: batching joins up to BATCH_MAX planes with no daily cap", async () => {
  const { run } = await import("../lib/pushhub.mjs");
  const heli = (hex, call, dLat) => ({ hex, flight: call, t: "A139", category: "A7", lat: ME[0] + dLat, lon: ME[1], gs: 60, alt_baro: 900, track: 180, seen_pos: 0 });
  const st = mem({ "sub:a": sub(), "cap:a:2026-12-22": 999 }), out = [];
  await quiet(() => run(st, async () => [heli("ccc001", "HEL1", 0.030), heli("ccc002", "HEL2", 0.034), heli("ccc003", "HEL3", 0.038)], async (s, p) => { out.push(p.body); return 201; }, N, null, undefined, { groupCap: 99 }));
  assert.equal(out.length, 1);
  assert.equal((out[0].match(/Also on the way: (.*)/)?.[1] || "").split(", ").length, 2, "both extra planes join");
  assert.doesNotMatch(out[0], /last alert today/);
});

test("review 2: the runway-flip note waits for a clear, steady lead, so two busy runways don't flicker", () => {
  const { I, sb, notes, LS } = load7();
  LS["sky-ideas"] = { flip: true, rwyLast: "30" };
  let counts = { "30": 2, "21": 2 };
  sb.skyIdeas4.runwayCounts = () => ({ land: counts, up: {} });
  for (let i = 0; i < 5; i++) I.watchFlip();
  assert.equal(notes.length, 0, "a tie is not a flip");
  counts = { "12": 3, "30": 1 };
  I.watchFlip(); I.watchFlip();
  assert.equal(notes.length, 0, "not yet steady");
  I.watchFlip();
  assert.equal(notes.length, 1); assert.match(notes[0][0], /12/);
  I.watchFlip();
  assert.equal(notes.length, 1, "told once");
});

// ---------- 2.46.1: מה שחסר מ-PR 98 ו-PR 114 ----------
test("2.46.1 (PR 98): two equally trusted sources far apart mark the plane as disputed; it doesn't alert unless it's an emergency", async () => {
  const { bestReport, slim } = await import("../lib/flights.mjs");
  const r = (lat, over = {}) => ({ hex: "abc123", flight: "ELY1", t: "B738", lat, lon: ME[1], gs: 0, alt_baro: 9000, track: 0, seen_pos: 2, type: "adsb_icao", ...over });
  const far = slim(bestReport([r(ME[0]), r(ME[0] + 0.2)]));
  assert.equal(far.disputed, 1);
  assert.equal(slim(bestReport([r(ME[0]), r(ME[0] + 0.01)])).disputed, undefined, "1 km apart agree");
  assert.equal(slim(bestReport([r(ME[0]), r(ME[0] + 0.2, { type: "mlat" })])).disputed, undefined, "real ADS-B beats MLAT");
  assert.equal(slim(bestReport([r(ME[0]), r(ME[0] + 0.005), r(ME[0] + 0.2)])).disputed, undefined, "two of three agree");
  assert.equal(slim(bestReport([r(ME[0]), r(ME[0] + 0.2, { seen_pos: 50 })])).disputed, undefined, "a much older report doesn't make a dispute");
  assert.equal(slim({ ...r(ME[0]), disputed: true }).disputed, undefined, "only the merge can set it");
  // מחלוקת שנמצאה ב-Vercel שורדת את האיחוד מחדש ב-Worker, אלא אם מקור נוסף מסכים
  assert.equal(slim(bestReport([{ ...r(ME[0]), disputed: 1 }])).disputed, 1);
  assert.equal(slim(bestReport([{ ...r(ME[0]), disputed: 1 }, r(ME[0] + 0.005)])).disputed, undefined);
  // מטוס מהיר (480 קשר) שנקרא משני מקורות ברגעים שונים: כ-9 ק"מ, בתוך 5 ק"מ ועוד 30 שניות טיסה. גם כשרק לאחד יש מהירות
  const fast = o2 => r(ME[0], { gs: 480, track: 0, ...o2 });
  assert.equal(slim(bestReport([fast(), { ...fast(), lat: ME[0] + 0.08 }])).disputed, undefined);
  assert.equal(slim(bestReport([fast({ gs: undefined }), { ...fast(), lat: ME[0] + 0.08 }])).disputed, undefined);
  assert.equal(slim(bestReport([r(ME[0], { gs: 80 }), r(ME[0] + 0.06, { gs: 80 })])).disputed, 1, "a slow plane 6.7 km apart is still a dispute");
  assert.equal(slim(bestReport([{ ...r(ME[0]), disputed: 1, seen_pos: 150 }])).disputed, undefined, "an old carried mark doesn't count");
  // האפליקציה עצמה מעבירה את השדה הלאה (cleanRecord של הלקוח)
  assert.match(read("app.js"), /num\("disputed", 1, 1\);/);
  const { pick } = await import("../lib/alerts.mjs");
  const p = { ...r(ME[0]), disputed: 1 };
  assert.equal(pick(sub({ alerts: ["narrow", "over"] }), [p], () => 0, N).length, 0);
  const sos = pick(sub({ alerts: ["sos"] }), [{ ...p, squawk: "7700" }], () => 0, N);
  assert.equal(sos.length, 1);
  assert.match(sos[0].payload.body, /position uncertain: sources disagree/);
});

test("2.55.9: in the open app there is no daily alert cap; disputed still doesn't alert", () => {
  const { sb, LS, notes } = load7();
  sb.planes.set("new1", pl({ hex: "new1" }));
  assert.equal(sb.skyMute["new1"], undefined, "no cap: a new plane rings");
  sb.planes.set("d1", pl({ hex: "d1", dis: true }));
  assert.equal(sb.skyMute["d1"], Infinity, "sources disagree: no alert");
  sb.planes.set("f1", pl({ hex: "f1", followed: true }));
  assert.equal(sb.skyMute["f1"], undefined, "followed flights always ring");
  assert.equal(notes.filter(n => /המכסה היומית/.test(n[0])).length, 0);
  assert.equal(LS["sky-cap7"], undefined);
});

test("PERF-02: first plane load runs parallel to the version check, update bar over settings, open album blocks reload", () => {
  const app = read("app.js"), html = read("index.html");
  assert.match(app, /load\(\)\.then\(\(\)=>\{tick\(\);retryFocus\(\)\}\);/);
  assert.doesNotMatch(app, /Promise\.race\(\[updFirst/);
  assert.match(app, /AbortSignal\.timeout\(4000\)/);
  assert.match(app, /"sheet", "album-sheet", "feedback-modal"/);
  assert.ok(html.indexOf('id="update-bar"') > html.indexOf("</main>"), "outside main, which settings hides");
  assert.match(read("style.css"), /\.updatebar\{position:fixed;/);
});

test("review 2.46.1: the app's own record cleaner keeps the disputed mark, so the in-app filter can act on it", () => {
  const app = read("app.js"), i = app.indexOf("function cleanRecord(a) {"), j = app.indexOf("\n}\n", i);
  const ctx = { Number, Math, String };
  vm.createContext(ctx); vm.runInContext(app.slice(i, j + 2), ctx);
  const base = { hex: "abc123", lat: 32, lon: 34.8 };
  assert.equal(ctx.cleanRecord({ ...base, disputed: 1 }).disputed, 1);
  assert.equal(ctx.cleanRecord({ ...base, disputed: true }).disputed, undefined);
  assert.match(app, /dis: a\.disputed === 1/);
});

test("2.47 review r3, finding 1: a disputed plane still alerts for a followed flight or plane, with the warning", async () => {
  const { pick } = await import("../lib/alerts.mjs");
  const p = { hex: "abc123", flight: "ELY001", lat: ME[0], lon: ME[1], alt_baro: 9000, gs: 300, track: 0, seen_pos: 0, disputed: 1 };
  const byFlight = pick(sub({ alerts: [], flights: ["ELY001"] }), [p], () => 0, N);
  assert.equal(byFlight.length, 1, "followed flight");
  assert.match(byFlight[0].payload.body, /position uncertain: sources disagree/);
  const byPlane = pick(sub({ alerts: [], hexes: ["abc123"] }), [p], () => 0, N);
  assert.equal(byPlane.length, 1, "followed plane");
  assert.match(byPlane[0].payload.body, /position uncertain: sources disagree/);
  assert.equal(pick(sub({ alerts: ["narrow", "over"] }), [p], () => 0, N).length, 0, "others still skip it");
});

test("2.55.9: joined planes are not checked against any cap", () => {
  const src = read("lib/pushhub.mjs");
  assert.doesNotMatch(src, /capFor|DAILY_CAP/);
});

test("2.47 review r3, finding 4: the weekly check counts 401/403 like other sends and doesn't delete", async () => {
  const { weeklyCheck } = await import("../lib/pushhub.mjs");
  const eve = Date.UTC(2026, 11, 22, 16, 30);
  const old = sub({ created: eve - 30 * 864e5, lastOkPushAt: eve - 8 * 864e5 });
  const st = mem({ "sub:a": old });
  await weeklyCheck(st, [["sub:a", old]], async () => 403, {}, eve);
  const s = await st.get("sub:a");
  assert.ok(s, "not deleted");
  assert.equal(s.authStreak, 1, "auth failure noted");
  assert.match(read("lib/pushhub.mjs"), /await mutate\(storage, \(\) => storage\.delete\(k\)\)/);
  // גם רצף ארוך לא נמחק מהבדיקה השבועית: רק משהים
  const dead = sub({ created: eve - 30 * 864e5, lastOkPushAt: eve - 8 * 864e5, authStreak: 9, authSince: eve - 5 * 864e5, updated: eve - 9 * 864e5 });
  const st2 = mem({ "sub:b": dead });
  await weeklyCheck(st2, [["sub:b", dead]], async () => 403, {}, eve);
  assert.ok(await st2.get("sub:b"), "weekly check never deletes on 401/403");
});

// ---------- MKT-08: מסלול תחנת החלל כשהמקור לא עונה ----------
const L1 = "1 25544U 98067A   24001.50000000  .00016717  00000-0  30035-3 0  9993", L2 = "2 25544  51.6416 247.4627 0006703 130.5360 325.0288 15.50064687432791";
const upOk = async () => new Response(`ISS\n${L1}\n${L2}\n`), upDead = async () => { throw new DOMException("timed out", "TimeoutError"); };
async function iss(saved) {
  const { handleApi } = await import("../lib/api.mjs?iss" + Math.random()); // מודול חדש: בלי מטמון זיכרון מהבדיקה הקודמת
  let calls = 0; const r = await handleApi(new Request("https://sky-above.shiranc86.workers.dev/api/iss"), {}, { tle: { get: async () => saved }, fetcher: async () => { calls++; throw new Error("no"); } });
  return { status: r.status, body: await r.json(), calls, cc: r.headers.get("Cache-Control") };
}
const ago = d => ({ name: "ISS", l1: L1, l2: L2, at: Date.now() - d * 864e5 });
test("ISS: a user's request serves what is saved and never asks the source", async () => {
  for (const d of [1, 10, 29]) { const r = await iss(ago(d)); assert.equal(r.status, 200); assert.equal(r.body.l1, L1); assert.equal(r.calls, 0); }
  for (const v of [null, ago(31)]) { const r = await iss(v); assert.equal(r.status, 502, "a month-old orbit no longer predicts a pass"); assert.equal(r.calls, 0); assert.equal(r.cc, "no-store"); }
});
// מקור מדומה ושעון: ריצה כל דקה, כמו ב-Worker
async function rig(answer) {
  const T = await import("../lib/tle.mjs"), { UA } = await import("../lib/contact.mjs"), db = mem(), sent = []; let now = Date.UTC(2026, 11, 30);
  const store = { turn: () => T.tleTurn(db, now), done: (c, s) => T.tleDone(db, c, s), put: v => db.put("tle", v) };
  const ask = () => T.refreshTle(store, async (u, o) => { sent.push({ at: now, u, o }); return answer(); }, now);
  return { T, UA, db, sent, ask, run: async min => { for (let i = 0; i < min; i++) { if (T.tleDue(now)) await ask(); now += 60000; } }, add: ms => { now += ms; } };
}
test("ISS: one request in two hours for the whole system, also when the source fails", async () => {
  for (const f of [upOk, upDead, async () => new Response("x", { status: 503 }), async () => new Response("x", { status: 500 }), async () => new Response("<html>")]) {
    const r = await rig(f); await r.run(1440); assert.ok(r.sent.length >= 11 && r.sent.length <= 12, String(r.sent.length));
    for (let i = 1; i < r.sent.length; i++) assert.ok(r.sent[i].at - r.sent[i - 1].at >= 2 * 3600e3);
    assert.equal((await r.T.tleState(r.db)).stopped, false);
  }
  const r = await rig(upOk); await r.ask(); assert.equal(r.sent[0].o.headers["User-Agent"], r.UA); assert.equal(r.sent[0].o.redirect, "manual"); assert.equal((await r.db.get("tle")).l1, L1);
  const o = await rig(upOk); await o.db.put("tle", { l1: L1, at: Date.UTC(2026, 11, 30) - 3600e3 }); await o.run(50); assert.equal(o.sent.length, 0, "the update itself does not ask early");
});
test("ISS: a refusal is saved also when the first save fails, and the screen credits the source", async () => {
  const { refreshTle } = await import("../lib/tle.mjs"); let n = 0; const saved = [];
  await refreshTle({ turn: async () => true, done: async (c, s) => { if (!n++) throw new Error("busy"); saved.push([c, s]); }, put: async () => {} }, async () => new Response(null, { status: 403 }));
  assert.deepEqual(saved, [[403, true]]);
  assert.match(read("ideas7.js"), /tleAge\(tle\.l1\)\)\}<br>\$\{esc\(tx\("issBy"\)\)\} <a href="https:\/\/celestrak\.org"[^>]*>CelesTrak<\/a>/);
});
test("ISS: any other answer stops the requests until the admin restarts them", async () => {
  for (const code of [301, 403, 404, 429]) {
    const r = await rig(async () => new Response(null, { status: code })); await r.run(2880); assert.equal(r.sent.length, 1, String(code));
    const st = await r.T.tleState(r.db); assert.equal(st.stopped, true); assert.equal(st.code, code);
    assert.equal(await r.T.tleResume(r.db), true); assert.equal(await r.T.tleResume(r.db), false); await r.run(20); assert.equal(r.sent.length, 2);
  }
  const q = await rig(async () => new Response(null, { status: 403 })); await q.ask(); await q.T.tleResume(q.db); await q.run(100); assert.equal(q.sent.length, 1, "a restart does not shorten the two hours");
});
test("ISS: the app shows how old the orbit is, from the date inside it", () => {
  const { I } = load7(), day = Date.UTC(2024, 0, 1, 12);
  assert.equal(I.tleAge(L1, day + 3600e3), I.TX.he.issAge0);
  assert.equal(I.tleAge(L1, day + 1.2 * 864e5), I.TX.he.issAge1);
  assert.match(I.tleAge(L1, day + 5.5 * 864e5), /5 ימים\.$/);
  assert.match(I.tleAge(L1, day + 12 * 864e5), /12 ימים\. ייתכן/);
});
