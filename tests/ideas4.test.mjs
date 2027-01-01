// קבוצה C: לוח צלם שמש/ירח, עננות, רעש חזוי, מסלול נדיר, ICS ליומן (ideas4.js lazy)
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import { GEO } from "./app-geo.mjs";

const root = new URL("../", import.meta.url);
const read = f => readFile(new URL(f, root), "utf8");
const ME = [32.08, 34.78];
const plane = (x = {}) => ({ hex: "abc123", call: "ELY001", reg: "4X-EDA", lat: ME[0], lon: ME[1], altM: 3000, kmh: 500,
  track: 90, trackKnown: true, gsKnown: true, vs: 0, vsKnown: true, km: 5, cpaT: 300, cpaKm: 2, stale: false,
  info: { c: "narrow", e: 2, en: "Boeing 737" }, ...x });

async function load(extra = {}) {
  const stored = new Map(), notes = [];
  const sb = { ...GEO,
    S: { lang: "he", me: ME }, DEMO: false, planes: new Map(), me: ME, picked: null, EXTRA: new Map(),
    store: { get: (k, d) => stored.has(k) ? stored.get(k) : d, set: (k, v) => stored.set(k, v) },
    note: t => notes.push(t), esc: s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;"),
    $: () => null, label: p => p.call || p.hex, code: p => p.call || p.hex,
    phaseOf: p => p.vs != null ? p.vs < -2.5 ? "land" : p.vs > 2.5 ? "up" : "" : "",
    document: { hidden: false, createElement: () => ({ textContent: "", click() {}, remove() {} }),
      head: { appendChild() {} }, body: { appendChild() {} }, querySelectorAll: () => [] },
    location: { hash: "" }, addEventListener() {}, setInterval() {}, setTimeout,
    navigator: {}, fetch: async () => { throw new Error("offline"); },
    AbortSignal: { timeout: () => undefined }, TextEncoder, URL, Blob,
    window: { skyIdeas2: { modal: (title, body) => ({ title, body, querySelector: () => null, isConnected: true }) } },
    ...extra
  };
  vm.createContext(sb);
  vm.runInContext(await read("ideas4.js"), sb);
  return { api: sb.window.skyIdeas4, sb, stored, notes };
}

test("9 sun/moon position: winter noon over Tel Aviv, night below horizon, moon lit fraction sane", async () => {
  const { api } = await load();
  const noon = api.sunPos(ME[0], ME[1], Date.UTC(2026, 11, 20, 10, 0)); // 12:00 IST, סמוך להיפוך חורף
  assert.ok(noon.alt > 30 && noon.alt < 39, "alt " + noon.alt);
  assert.ok(noon.az > 160 && noon.az < 200, "az " + noon.az);
  assert.ok(api.sunPos(ME[0], ME[1], Date.UTC(2026, 11, 20, 22, 0)).alt < -10);
  const moon = api.moonPos(ME[0], ME[1], Date.UTC(2026, 11, 20, 18, 0));
  assert.ok(moon.illum >= 0 && moon.illum <= 1 && moon.alt > -90 && moon.alt < 90);
  assert.equal(Math.round(api.sepDeg({ az: 90, alt: 30 }, { az: 90, alt: 30 })), 0);
});

test("SCAN-71: only a plane near the moon is offered; near the sun nothing is, at any hour of daylight", async () => {
  const { api } = await load();
  const at = (b, more = {}) => { const h = 3 / Math.tan(b.alt * Math.PI / 180), az = b.az * Math.PI / 180; return plane({ kmh: 0, km: Math.min(h, 80), lat: ME[0] + Math.cos(az) * h / 111, lon: ME[1] + Math.sin(az) * h / 94, ...more }); };
  let moonUp = 0, sunUp = 0, far = 0;
  for (let h = 0; h < 24 * 28; h += 3) {
    const t = Date.UTC(2026, 11, 20) + h * 36e5, sun = api.sunPos(ME[0], ME[1], t), moon = api.moonPos(ME[0], ME[1], t);
    if (sun.alt > 5) { sunUp++; const r = api.photoScan([at(sun)], ME, t); assert.equal(r.hits.length, 0, "sun at " + new Date(t).toISOString()); assert.equal(r.best, null); }
    if (moon.alt > 15 && moon.illum > 0.13) { moonUp++; const r = api.photoScan([at(moon)], ME, t); assert.equal(r.hits.length, 1); assert.ok(r.hits[0].t <= 900, "only 15 minutes ahead"); assert.ok(r.hits[0].sep < 2, "sep " + r.hits[0].sep); assert.ok(api.sepDeg(sun, { az: r.hits[0].az, alt: r.hits[0].el }) > 30, "never close to the sun");
      if (!far && moon.alt < 50) { far = 1; assert.equal(api.photoScan([at(moon, { trackKnown: false })], ME, t).hits.length, 0); assert.equal(api.photoScan([at(moon, { km: 200 })], ME, t).hits.length, 0); assert.equal(api.photoScan([at({ az: moon.az + 180, alt: moon.alt })], ME, t).best, null, "far from the moon"); } }
    if (moon.alt < -8) assert.equal(api.photoScan([at({ az: moon.az, alt: 2 })], ME, t).hits.length, 0, "moon below the horizon");
  }
  assert.ok(far && sunUp > 50 && moonUp > 30, `${sunUp} ${moonUp}`);
});
test("SCAN-71: the board does not mention looking at the sun, and kids mode has no look-at-the-sky part", async () => {
  const { api, sb } = await load({ planes: new Map([["a", plane()]]) });
  for (const [lang, head, bad] of [["he", "מול הירח", /מול השמש|מהשמש|השמש עכשיו/], ["en", "In front of the moon", /sun or moon|from the sun|The sun is now/]]) {
    sb.S.lang = lang; sb.window.skyUi8 = undefined; const h = api.boardHtml(null); assert.ok(h.includes(head)); assert.doesNotMatch(h, bad);
    sb.window.skyUi8 = { kidMode: () => true }; assert.ok(!api.boardHtml(null).includes(head), "kids");
  }
});

test("10 clouds: LCL base estimate and hidden/maybe/dim verdicts, no data means no verdict", async () => {
  const { api } = await load();
  const w = api.parseWx({ cloud_cover: 85, cloud_cover_low: 80, cloud_cover_mid: 10, cloud_cover_high: 0, temperature_2m: 20, dew_point_2m: 12 });
  assert.equal(w.base, 1000);
  assert.equal(api.cloudVerdict(plane({ altM: 3000 }), w), "seeHiddenLow");
  assert.equal(api.cloudVerdict(plane({ altM: 800 }), w), "", "below the base it is visible");
  assert.equal(api.cloudVerdict(plane({ altM: 3000 }), { ...w, low: 50 }), "seeMaybe");
  assert.equal(api.cloudVerdict(plane({ altM: 4000 }), { total: 90, low: 0, mid: 85, high: 0, base: 3000 }), "seeHiddenMid");
  assert.equal(api.cloudVerdict(plane({ altM: 9000 }), { total: 95, low: 0, mid: 0, high: 95, base: 3000 }), "seeDim");
  assert.equal(api.cloudVerdict(plane({ altM: 3000 }), null), "");
  assert.equal(api.cloudVerdict(plane({ altM: 3000 }), { total: 10, low: 5, mid: 0, high: 0, base: 1000 }), "");
  // עננות 0%: אין בסיס ענן להציג, ולא "בסיס כ-0 מ׳"
  assert.equal(api.parseWx({ cloud_cover: 0, cloud_cover_low: 0, cloud_cover_mid: 0, cloud_cover_high: 0,
    temperature_2m: 20, dew_point_2m: 12 }).base, null);
  const clear = api.boardHtml({ total: 0, low: 0, mid: 0, high: 0, base: 1000 });
  assert.match(clear, /כיסוי עננים 0%/); assert.doesNotMatch(clear, /בסיס ענן/);
  assert.doesNotMatch(api.boardHtml({ total: 50, low: 50, mid: 0, high: 0, base: null }), /כ-0 מ/);
});

test("10 weather fetch: via /api/weather with 2-decimal location, failure falls back to null", async () => {
  const ok = await load({ fetch: async url => {
    assert.match(url, /^\/api\/weather\?lat=32\.08&lon=34\.78$/, "rounded to ~1 km on device, exact location stays home");
    return { ok: true, json: async () => ({ ok: true, cloudCover: 40, cloudLow: 30, cloudMid: 10, cloudHigh: 5,
      cloudBaseM: 1000, visibilityM: 18000, weatherCode: 2, isDay: true, precipitationMm: 0 }) };
  } });
  const w = await ok.api.weather();
  assert.equal(w.total, 40); assert.equal(w.base, 1000); assert.equal(w.vis, 18000); assert.equal(w.day, true);
  const bad = await load();
  assert.equal(await bad.api.weather(), null);
  const quiet = await load({ fetch: async () => ({ ok: true, json: async () => ({ ok: false }) }) });
  assert.equal(await quiet.api.weather(), null, "server { ok: false } invents no sky");
});

test("10 go verdict: go now/wait and eye/map from low cloud, visibility, rain, night", async () => {
  const { api, sb } = await load();
  const base = { total: 20, low: 10, mid: 5, high: 5, base: null, vis: 25000, code: 1, day: true, precip: 0 };
  assert.deepEqual({ ...api.goVerdict(base) }, { go: "now", see: "eye", why: "low" });
  assert.deepEqual({ ...api.goVerdict({ ...base, low: 85, total: 90 }) }, { go: "wait", see: "map", why: "low" });
  assert.deepEqual({ ...api.goVerdict({ ...base, low: 55 }) }, { go: "now", see: "maybe", why: "low" });
  assert.deepEqual({ ...api.goVerdict({ ...base, code: 63, precip: 1.2 }) }, { go: "wait", see: "map", why: "rain" });
  assert.deepEqual({ ...api.goVerdict({ ...base, code: null, precip: 0.6 }) }, { go: "wait", see: "map", why: "rain" });
  assert.deepEqual({ ...api.goVerdict({ ...base, vis: 1200, code: 45 }) }, { go: "wait", see: "map", why: "vis" });
  assert.deepEqual({ ...api.goVerdict({ ...base, vis: 4500 }) }, { go: "now", see: "maybe", why: "vis" });
  assert.deepEqual({ ...api.goVerdict({ ...base, day: false }) }, { go: "now", see: "eye", why: "night" });
  assert.deepEqual({ ...api.goVerdict({ ...base, precip: 0.6 }) }, { go: "now", see: "eye", why: "low" }, "rain in the last hour, clear code now: not raining now");
  assert.equal(api.goVerdict(null), null);
  assert.equal(api.goVerdict({ total: NaN }), null);
  // שורת הציון בעברית ובאנגלית, עם סיבה קצרה ולא דיוק מומצא
  assert.match(api.goLine(base), /צא עכשיו · כנראה נראה בעין — עננות נמוכה 10% · ראות 20\+ ק"מ/);
  assert.match(api.goLine({ ...base, low: 85 }), /חכה · כנראה רק במפה/);
  sb.S.lang = "en";
  assert.match(api.goLine(base), /Go out now · probably visible to the eye — low cloud 10% · visibility 20\+ km/);
  assert.match(api.goLine({ ...base, code: 95 }), /Wait · probably map-only — raining now/);
  // הלוח מציג את הציון בראש מקטע העננות
  sb.S.lang = "he";
  assert.match(api.boardHtml(base), /i4-go[^<]*<\/p>|צא עכשיו/);
});

test("11 predicted noise: distance decay, class ordering, forecast window and bands", async () => {
  const { api } = await load();
  assert.equal(api.dbAt(plane(), 300), 80);
  assert.equal(api.dbAt(plane(), 3000), 60);
  assert.ok(api.dbAt(plane({ info: { c: "fighter", e: 1 } }), 500) > api.dbAt(plane({ info: { c: "small", e: 1 } }), 500));
  assert.equal(api.bandOf(40), "bandQuiet"); assert.equal(api.bandOf(80), "bandVery");
  const f = api.noiseForecast([plane({ hex: "a", cpaT: 600 }), plane({ hex: "b", cpaT: 120 }),
    plane({ hex: "c", cpaT: -5 }), plane({ hex: "d", cpaT: 300, cpaKm: 40 }), plane({ hex: "e", cpaT: 4000 })]);
  assert.deepEqual(f.map(x => x.p.hex), ["b", "a"], "only upcoming close passes, by time");
  assert.ok(f[0].db % 5 === 0, "coarse rounding, not fake precision");
});

test("13 rare runway: two planes on 12 alert, one plane or the usual 30 do not", async () => {
  const near = (track, vs, hex) => plane({ hex, lat: 32.05, lon: 34.83, altM: 600, track, vs, km: 8 });
  const { api, sb, notes, stored } = await load();
  assert.equal(api.rareRunways([near(117, -5, "a"), near(120, -6, "b")]).rare.length, 1);
  assert.equal(api.rareRunways([near(117, -5, "a")]).rare.length, 0, "one plane is not proof");
  assert.equal(api.rareRunways([near(297, -5, "a"), near(295, -6, "b")]).rare.length, 0, "30 is the usual landing runway");
  assert.ok(api.rwyShare("land", "30") > 0.5 && api.rwyShare("land", "12") < 0.12);
  sb.planes = new Map([["a", near(117, -5, "a")], ["b", near(120, -6, "b")]]);
  api.watchRunway();
  assert.equal(notes.length, 0, "opt-in: default is silent");
  assert.doesNotMatch(api.boardHtml(null), /id="i4-rwy-sw" checked/, "toggle starts off");
  stored.set("sky-ideas", { rwyAlert: true });
  api.watchRunway(); api.watchRunway();
  assert.equal(notes.length, 1, "alert once, not every minute");
  assert.match(notes[0], /מסלול נדיר/);
  assert.ok(Number.isFinite(stored.get("sky-ideas").rwyAlertAt?.land12), "rwyAlertAt persisted");
  assert.match(api.boardHtml(null), /id="i4-rwy-sw" checked/);
  assert.match(api.boardHtml(null), /נוחתים על 12/, "two agreeing planes shown");
  // כניסה מחדש עם rwyAlertAt שמור: לא מתריע שוב באותו חלון 6 שעות
  const again = await load({ planes: sb.planes });
  again.stored.set("sky-ideas", { rwyAlert: true, rwyAlertAt: { land12: Date.now() - 60000 } });
  again.api.watchRunway();
  assert.equal(again.notes.length, 0, "persisted rwyAlertAt survives reload");
  // סף תצוגה: מטוס אחד לא קובע מסלול על הלוח
  const one = await load({ planes: new Map([["a", near(117, -5, "a")]]) });
  assert.doesNotMatch(one.api.boardHtml(null), /נוחתים על 12/);
});

test("14 ICS: valid calendar file, escaping, folding, reminder; event choice overhead/landing/follow", async () => {
  const { api } = await load();
  const ics = api.buildIcs({ title: "✈️ ELY001, מעליך; בקרוב", startMs: Date.UTC(2026, 11, 20, 12, 0),
    endMs: Date.UTC(2026, 11, 20, 12, 10), desc: "שורה\nשנייה " + "ארוכה ".repeat(30), uid: "x@sky", now: Date.UTC(2026, 11, 20, 11, 0) });
  assert.match(ics, /^BEGIN:VCALENDAR\r\n/);
  assert.match(ics, /DTSTART:20261220T120000Z/);
  assert.match(ics, /TRIGGER:-PT15M/);
  assert.match(ics, /ELY001\\, מעליך\\;/);
  assert.ok(ics.endsWith("END:VCALENDAR\r\n"));
  for (const line of ics.split("\r\n")) assert.ok(new TextEncoder().encode(line).length <= 75, "folded: " + line);
  const now = Date.UTC(2026, 11, 20, 11, 0);
  const soon = api.buildIcs({ title: "x", startMs: now + 600000, endMs: now + 1200000, now });
  assert.match(soon, /TRIGGER:-PT5M/, "relative trigger: half the remaining time");
  assert.match(api.buildIcs({ title: "x", startMs: now + 180000, endMs: now + 780000, now }), /TRIGGER:-PT1M/,
    "event in 3 min must not get a trigger in the past");
  assert.match(api.icsEventFor(plane({ cpaT: 600, cpaKm: 1.2 }), null, now).title, /מעליך \(כ-1\.2 ק"מ\)/);
  const nearT = api.icsEventFor(plane({ cpaT: 600, cpaKm: 8 }), null, now).title;
  assert.match(nearT, /עובר כ-8\.0 ק"מ ממך/); assert.doesNotMatch(nearT, /מעליך/, "CPA 8 km is not overhead");
  const land = api.icsEventFor(plane({ cpaT: -1, kmh: 800, lat: 33.6, lon: 35.2 }), { from: { iata: "LHR" }, to: { iata: "TLV", lat: 32.01, lon: 34.89 } }, now);
  assert.match(land.title, /נוחתת/); assert.equal(land.loc, "LHR → TLV");
  assert.match(api.icsEventFor(plane({ cpaT: -1 }), null, now).title, /לעקוב/);
});

test("board renders all four sections in Hebrew and English; sheet line only when relevant", async () => {
  const { api, sb } = await load({ planes: new Map([["a", plane()]]) });
  const he = api.boardHtml({ total: 85, low: 80, mid: 10, high: 0, base: 1000 });
  for (const s of ["מול הירח", "עננות", "רעש חזוי", "המסלול בנתב", "i4-rwy-sw"]) assert.ok(he.includes(s), s);
  assert.doesNotMatch(he, /עכשיו [א-ת],/, "direction is a word, not one letter");
  sb.S.lang = "en";
  const en = api.boardHtml(null);
  for (const s of ["In front of the moon", "Clouds", "Predicted noise", "Runway at Ben Gurion", "No cloud data"]) assert.ok(en.includes(s), s);
  sb.S.lang = "he";
  assert.match(sb.window.skyLine4(plane({ cpaT: 300, cpaKm: 2 })), /רעש חזוי|במעבר בעוד/);
  assert.equal(sb.window.skyLine4(plane({ cpaT: -1, cpaKm: 40 })), "", "nothing to say, no warehouse line");
});

test("wiring: lazy load chain, SW/check lists, headers, version in sync", async () => {
  const [app, sw, check, headers, changelog] = await Promise.all([read("app.js"), read("sw.js"), read("scripts/check.mjs"), read("_headers"), read("changelog.js")]);
  assert.match(app, /ideas4: "skyIdeas4"/);
  assert.match(app, /\["ideas\.js","ideas2\.js","ideas3\.js","ideas4\.js","usage\.js","ideas6\.js","ideas5\.js"\]\.reduce/);
  assert.match(app, /skyLine4\?\.\(p\)/);
  assert.match(app, /class="ics"/);
  assert.match(app, /TXT\[S\.lang\]\.icsShort \|\| "📅"/, "before ideas4 loads the button shows the emoji, never the raw key");
  assert.doesNotMatch(app, /t\("icsShort"\)/);
  assert.match(sw, /"ideas4\.js"/);
  assert.match(check, /LAZY_FILES = \[[^\]]*"ideas4\.js"/);
  assert.match(headers, /\/ideas4\.js\n {2}Cache-Control: no-cache/);
  const ver = changelog.match(/APP_VERSION = "([\d.]+)"/)[1];
  assert.equal(sw.match(/const VERSION = "([\d.]+)"/)[1], ver);
  assert.match(await read("ideas4.js"), /icsShort = "📅 ליומן"/); assert.match(await read("ideas4.js"), /icsShort = "📅 Calendar"/);
});

test("modal background inert: refcounted for nested modals, restored to prior state, close idempotent", async () => {
  const src = await read("ideas2.js");
  assert.match(src, /const bg = \[\.\.\.document\.body\.children\]/);
  assert.match(src, /inertN = new Map\(\)/, "refcount map");
  assert.match(src, /r\.n\+\+/, "open increments");
  assert.match(src, /--r\.n > 0/, "nested close does not release the outer modal's background");
  assert.match(src, /el\.inert = r\.was/, "restores pre-modal inert state");
  assert.match(src, /if \(closed\) return; closed = true;/, "double close cannot splice another modal");
});

test("10 air quality: one AQ line HE+EN under clouds, US bands, absent means no line", async () => {
  const { api, sb } = await load();
  const base = { total: 20, low: 10, mid: 5, high: 5, base: null, vis: 25000, code: 1, day: true, precip: 0 };
  const w = api.parseWx({ cloudCover: 20, aqiUs: 87, pm25: 21.4, pm10: 38, dust: 12 });
  assert.equal(w.aqi, 87); assert.equal(w.pm25, 21.4);
  assert.match(api.aqLine(w), /איכות אוויר: AQI 87 \(בינוני\) · PM2\.5 21 µg\/m³/);
  const he = api.boardHtml({ ...base, aqi: 87, pm25: 21.4 });
  assert.ok(he.indexOf("איכות אוויר") > he.indexOf("כיסוי עננים"), "AQ line under the cloud section");
  assert.ok(he.indexOf("איכות אוויר") < he.indexOf("רעש חזוי"), "still inside cloud section, before noise");
  sb.S.lang = "en";
  assert.match(api.aqLine({ aqi: 42, pm25: 9.6 }), /Air quality: AQI 42 \(good\) · PM2\.5 10 µg\/m³/);
  assert.match(api.boardHtml({ ...base, aqi: 42, pm25: 9.6 }), /Air quality: AQI 42 \(good\)/);
  for (const [a, label] of [[50, "good"], [51, "moderate"], [101, "unhealthy for sensitive groups"],
    [151, "unhealthy"], [201, "very unhealthy"], [301, "hazardous"]])
    assert.ok(api.aqLine({ aqi: a, pm25: null }).includes(`(${label})`), a + " " + label);
  assert.equal(api.aqLine({ ...base }), "", "no AQ data, no line");
  assert.equal(api.aqLine(null), "");
  assert.doesNotMatch(api.boardHtml(base), /Air quality|AQI/, "absent AQ invents nothing");
  assert.match(api.aqLine({ aqi: null, pm25: 33 }), /PM2\.5 33/, "PM alone still shows");
});

test("seeLine cloud duplication: ideas.js skips its cloud line when ideas4 has a layered verdict", async () => {
  const [i1, i4] = await Promise.all([read("ideas.js"), read("ideas4.js")]);
  assert.match(i4, /window\.skyCloud4 = p => cloudVerdict\(p, wx\.v\)/);
  assert.match(i1, /k === "cloud" && window\.skyCloud4\?\.\(p\)/);
});

test("future compass calibration: camOff.h shifts only the phone-compass reading, capped at 60", async () => {
  const { api, stored } = await load();
  assert.equal(api.calH(), 0); assert.equal(api.compassAz(100), 100, "no calibration, no change");
  stored.set("sky-ideas", { camOff: { h: 20, p: 3 } }); // corrected = raw + 20, so raw reads az - 20
  assert.equal(api.calH(), 20); assert.equal(api.compassAz(100), 80); assert.equal(api.compassAz(10), 350);
  stored.set("sky-ideas", { camOff: { h: -15, p: 0 } });
  assert.equal(api.compassAz(100), 115);
  stored.set("sky-ideas", { camOff: { h: 90, p: 0 } });
  assert.equal(api.calH(), 0, "oversized saved correction is not applied (future calibration cap)");
  assert.equal(api.compassAz(100), 100);
  stored.set("sky-ideas", { camOff: { h: "x" } });
  assert.equal(api.calH(), 0, "junk never breaks the board");
  const src = await read("ideas4.js");
  assert.match(src, /calHint/, "photo row can show the calibrated compass reading");
  assert.doesNotMatch(src, /setIS\("camOff"/, "board reads calibration, never writes it");
});

test("golden/blue hour and sunrise/sunset computed locally, sane for Tel Aviv winter", async () => {
  const { api } = await load();
  const noon = Date.UTC(2026, 11, 20, 10, 0); // 12:00 IST
  const st = api.sunTimes(ME[0], ME[1], noon);
  assert.ok(st.sunrise < noon && st.sunset > noon, "sunrise before, sunset after noon");
  const dayH = (st.sunset - st.sunrise) / 3600000;
  assert.ok(dayH > 9.5 && dayH < 10.5, "winter day length " + dayH);
  assert.ok(st.golden && !st.golden.now && st.golden.start > noon && st.golden.end > st.golden.start);
  assert.ok(api.sunPos(ME[0], ME[1], st.golden.start).alt > -4.2 && api.sunPos(ME[0], ME[1], st.golden.start).alt < 6.2);
  // בתוך שעת זהב בערב: now=true והסוף אחרי ההתחלה
  const eve = st.golden.start + 600000;
  const st2 = api.sunTimes(ME[0], ME[1], eve);
  assert.ok(st2.golden.now && st2.golden.end > eve);
  const html = api.boardHtml(null);
  assert.match(html, /שעת הזהב|שעת זהב|שעה כחולה/);
});

test("golden window end survives sun peak inside the band (Reykjavik winter)", async () => {
  const { api } = await load();
  const st = api.sunTimes(64.15, -21.94, Date.UTC(2026, 11, 21, 12, 0));
  assert.ok(st.golden && st.golden.end != null && st.golden.end > st.golden.start,
    JSON.stringify(st.golden));
});
