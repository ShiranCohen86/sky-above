// גרסה 2.11: מטוס במצוקה, התראה לפי מספר טיסה, הכרזה קולית, שיתוף ואלבום מטוסים.
// הרצה: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import { pick, cleanFlights } from "../lib/alerts.mjs";
import { clean } from "../lib/pushhub.mjs";
import { b64u } from "../lib/webpush.mjs";

const read = f => readFile(new URL("../" + f, import.meta.url), "utf8");
const app = (await read("app.js")) + "\n" + (await read("more.js")) + "\n" + (await read("extra.js")), html = await read("index.html"), css = await read("style.css");
globalThis.window ??= globalThis;
await import("../cats.js"); await import("../data.js");
const { matchFlight, sosOf, CATS } = globalThis;
const extractFn = (name, sandbox = {}) => {
  const start = app.indexOf(`function ${name}(`);
  assert.notEqual(start, -1, name);
  return vm.runInNewContext(`${app.slice(start, app.indexOf("\n}\n", start) + 3)}\n${name};`, sandbox);
};

const ME = [32.0853, 34.7818];
const sub = (o = {}) => ({ lat: ME[0], lon: ME[1], lead: 3, near: 5, alerts: [], flights: [], lang: "en", ...o });
const plane = (o = {}) => ({ hex: "abc123", flight: "ELY517", t: "B738", lat: ME[0] + 0.2, lon: ME[1], track: 180, gs: 400, alt_baro: 10000, seen_pos: 1, ...o });

test("matchFlight: ticket number, callsign, spaces and shared IATA codes", () => {
  assert.equal(matchFlight("ELY517", ["LY517"]), "LY517");
  assert.equal(matchFlight("ELY517", ["ly 517"]), "LY517");
  assert.equal(matchFlight("ELY517", ["ELY517"]), "ELY517");
  assert.equal(matchFlight("ELY0517", ["LY517"]), "LY517"); // אפסים מובילים
  assert.equal(matchFlight("EJU1234", ["U21234"]), "U21234"); // easyJet: לקוד אחד כמה חברות
  assert.equal(matchFlight("ISR123", ["6H123"]), "6H123"); // קוד שמתחיל בספרה
  assert.equal(matchFlight("ELY517", ["LY518"]), "");
  assert.equal(matchFlight("ELY517A", ["LY517"]), "", "suffix letters must match");
  assert.equal(matchFlight("", ["LY517"]), "");
  assert.equal(matchFlight("ELY517", undefined), "");
});

test("sosOf: squawk codes and emergency status, nothing else", () => {
  assert.equal(sosOf({ squawk: "7700" }), "general");
  assert.equal(sosOf({ squawk: "7600" }), "radio");
  assert.equal(sosOf({ squawk: "7500" }), "hijack");
  assert.equal(sosOf({ emergency: "minfuel" }), "general");
  assert.equal(sosOf({ squawk: "1200" }), "");
  assert.equal(sosOf({ emergency: "none" }), "");
  assert.equal(sosOf(null), "");
  assert.equal(CATS[0].id, "sos", "emergency is checked before any other category");
});

test("server: a followed flight wins over categories and says why", () => {
  const out = pick(sub({ alerts: ["narrow"], flights: ["LY517"] }), [plane()], () => 0);
  assert.equal(out.length, 1);
  assert.equal(out[0].payload.ctx.cat, "flight");
  assert.equal(out[0].payload.ctx.flight, "LY517");
  assert.match(out[0].payload.body, /You follow flight ELY517/);
});

test("server: emergency alert explains the code and reaches 30 km", () => {
  const far = plane({ lon: ME[1] + 0.25, squawk: "7700" }); // עובר כ-23 ק"מ ממני
  const out = pick(sub({ alerts: ["sos"] }), [far], () => 0);
  assert.equal(out.length, 1);
  assert.equal(out[0].payload.ctx.cat, "sos");
  assert.equal(out[0].payload.ctx.sos, "general");
  assert.match(out[0].payload.body, /7700/);
  assert.equal(pick(sub({ alerts: ["sos"] }), [plane({ lon: ME[1] + 0.45, squawk: "7700" })], () => 0).length, 0, "not from 40 km");
});

test("push subscription keeps a clean list of followed flights", () => {
  assert.deepEqual(cleanFlights(["ly 517", "LY517", "x", "<b>", "ELY1", 5, null]), ["LY517", "ELY1"]);
  assert.equal(cleanFlights(Array.from({ length: 20 }, (_, i) => "LY" + (100 + i))).length, 10);
  const p256dh = b64u(Uint8Array.from({ length: 65 }, (_, i) => (i === 0 ? 4 : i))), auth = b64u(new Uint8Array(16).fill(7));
  const r = clean({ sub: { endpoint: "https://fcm.googleapis.com/fcm/send/x", keys: { p256dh, auth } }, lat: 32, lon: 34.8, alerts: [], flights: ["ly517"] });
  assert.deepEqual(r.sub.flights, ["LY517"]);
  assert.deepEqual(r.sub.alerts, []);
});

test("client: emergency default for new and existing users, flights cleaned", () => {
  const src = app.slice(app.indexOf("const HAD_SETTINGS_EARLY = "), app.indexOf("const HAD_SETTINGS = "));
  const { DEF, cleanSettings } = vm.runInNewContext(`${src}\n({ DEF, cleanSettings });`, {
    CATS, flightNorm: globalThis.flightNorm, FLIGHTS_MAX: 10, navigator: { language: "he" }, localStorage: { getItem: () => null }
  });
  assert.ok(DEF.alerts.includes("sos"));
  const old = cleanSettings({ alerts: ["wide"], overAdded: true });
  assert.deepEqual([...old.alerts], ["sos", "wide"], "added once for existing users");
  const off = cleanSettings({ alerts: ["wide"], overAdded: true, sosAdded: true });
  assert.deepEqual([...off.alerts], ["wide"], "turning it off is kept");
  assert.deepEqual([...cleanSettings({ flights: ["ly517", "LY517", "!!"] }).flights], ["LY517"]);
});

test("client: spoken alert is a full sentence and share sends text with the link", () => {
  const sandbox = { t: (k, v = {}) => `${k}(${Object.values(v).join(",")})`, label: () => "El Al", airline: () => "El Al", typeName: () => "Boeing 737-800", dir: () => "north" };
  const lookLine = extractFn("lookLine", { ...sandbox, lookUpOf: globalThis.lookUpOf });
  const say = extractFn("spokenAlert", { ...sandbox, lookLine, S: { lang: "en" }, OVER_KM: 3, voiceLangOf: () => "en", stSay: (l, k) => k });
  const s = say({ cpaT: 120, cpaKm: 1, km: 20, bearing: 0, sos: "", pre: "ELY", call: "ELY517" }, "in 2 minutes", true);
  assert.equal(s, "El Al, sayFlight(5 1 7). Boeing 737-800. pnOverIn(,1,in 2 minutes). look(north)"); // 2.30.4: חברה+מספר, סוג, זמן, כיוון
  assert.match(say({ cpaT: -1, km: 1, sos: "general", pre: "ELY", call: "ELY517" }, "now", false), /^sosSay\(\)\. El Al, sayFlight\(5 1 7\)\. Boeing 737-800\. pnOverNow/); // SOS ראשון, נקי
  assert.match(app, /pickVoice\(speechSynthesis\.getVoices\(\), lang, tower \? "tower" : "normal", retry \? j\.badVoice : null\)/); // lang/style נתפסים בתחילת sayText, לא בזמן ירי הטיימר
  assert.match(app, /if \(id === "voice" && S\.voice\) towerSample\(\);/); // 2.30.4: הדלקת מתג משמיעה דוגמה מלאה, התור מחליף קודמת בלי cancel
  const share = extractFn("shareText", { ...sandbox, ROUTE_OUT: true, EXTRA: new Map([["abc123", { route: { from: { city: "Tel Aviv" }, to: { city: "London" } } }]]), dirLine: s => s });
  assert.equal(share({ hex: "abc123", call: "ELY517", altM: 3000, kmh: 640, gsKnown: true }), "shareHead(El Al)\nBoeing 737-800 · ELY517\npnRoute(Tel Aviv,London)\npnAlt(3,000,640)");
  assert.match(app, /navigator\.share\(\{ title, text, url \}\)/);
  assert.match(app, /writeText\(text \? text \+ "\\n" \+ url : url\)/);
});

test("album: a new type is a new sticker, the same plane counts once", () => {
  let stored = {};
  const store = { get: (k, d) => (k === "sky-album" ? stored : d), set: (k, v) => { stored = JSON.parse(JSON.stringify(v)); } };
  const albumGet = extractFn("albumGet", { store });
  const add = extractFn("albumAdd", { store, albumGet, ACINFO: globalThis.ACINFO, albumSeen: new Set() });
  assert.equal(add({ hex: "a1", t: "B738" }), true);
  assert.equal(add({ hex: "a1", t: "B738" }), false);
  assert.equal(add({ hex: "a2", t: "B738" }), false);
  assert.equal(stored.B738.n, 2);
  assert.equal(add({ hex: "a3", t: "ZZZZ" }), false, "unknown types are not stickers");
  assert.match(app, /Object\.keys\(s\)\.filter\(k => k\.startsWith\("sky-"\)\)/, "delete my data clears the album (every sky-* key, finding 35)");
  assert.match(html, /id="album-sheet" hidden/);
  assert.doesNotMatch(html, /id="album-open"/, "album moved out of main settings to the kids center (2.24.0)");
  assert.match(html, /id="album-open2"/);
});

test("settings and sheet wire the flight list, the watch button and the emergency look", () => {
  assert.match(html, /<label for="flight-in"[^>]*data-i18n="flightsAdd"><\/label><form id="flight-form"[^>]*><input id="flight-in"[^>]*aria-describedby="flights-status"/);
  assert.match(app, /class="watch" aria-pressed="false"/);
  assert.match(app, /flights: S\.flights, hexes: S\.watchHex\.map\(w => w\.h\), lead: S\.lead/);
  assert.match(css, /\.ac\.sos svg\{animation:sos-pulse/);
  assert.match(css, /prefers-reduced-motion:reduce\)\{\.modal-card,\.ac\.sos svg\{animation:none\}/);
  assert.match(app, /class="sos-banner"/);
  for (const k of ["sos_general", "sosWhat_radio", "flightsHint", "watchBtn", "albumProg", "voiceHint", "shareHead"]) {
    assert.equal((app.match(new RegExp(`\\b${k}:`, "g")) || []).length, 2, `${k} in he and en`);
  }
});
