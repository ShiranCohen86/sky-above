// 2.35.0: 17 השיפורים שהבעלים סימן (160, 161, 163-167, 169, 170, 172-178)
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import vm from "node:vm";
import { pick } from "../lib/alerts.mjs";
import { muteHex, upsert, pickups, clean, TAKEOFF_SOON_MIN } from "../lib/pushhub.mjs";
import { markFixed, fixedOf, saveNote } from "../lib/feedback.mjs";
import { b64u } from "../lib/webpush.mjs";

const read = f => readFile(new URL("../" + f, import.meta.url), "utf8");
const p256dh = b64u(Uint8Array.from({ length: 65 }, (_, i) => (i === 0 ? 4 : i)));
const auth = b64u(new Uint8Array(16).fill(7));
function memStorage(seed = {}) {
  const m = new Map(Object.entries(seed));
  return { map: m, get: async k => m.get(k), put: async (k, v) => { m.set(k, v); }, delete: async k => m.delete(k),
    list: async ({ prefix }) => new Map([...m].filter(([k]) => k.startsWith(prefix))) };
}
const NOW = Date.UTC(2026, 11, 21, 12, 0); // 14:00 בישראל
const ME = [32.0853, 34.7818];
const inbound = over => ({ hex: "abc123", flight: "ELY517", t: "B738", lat: ME[0] + 0.2, lon: ME[1], track: 180, gs: 400, alt_baro: 10000, seen_pos: 1, ...over });
const psub = (alerts, over) => ({ lat: ME[0], lon: ME[1], lead: 3, near: 5, alerts, lang: "he", ...over });
const sub = (extra = {}) => ({ endpoint: "https://fcm.googleapis.com/fcm/send/x", keys: { p256dh, auth }, lat: 32.08, lon: 34.78, alerts: [], lead: 3, near: 5, lang: "he", quiet: false, updated: NOW, zone: "Asia/Jerusalem", ...extra });

test("160: a muted plane is skipped for 24 h, emergencies still alert, and the mute survives a resync", async () => {
  assert.equal(pick(psub(["narrow"], { mute: { abc123: NOW + 1000 } }), [inbound()], () => 0, NOW).length, 0);
  assert.equal(pick(psub(["narrow"], { mute: { abc123: NOW - 1000 } }), [inbound()], () => 0, NOW).length, 1, "expired mute");
  assert.equal(pick(psub(["sos"], { mute: { abc123: NOW + 1000 } }), [inbound({ squawk: "7700" })], () => 0, NOW).length, 1, "SOS passes");
  const s = memStorage(), body = { sub: { endpoint: "https://fcm.googleapis.com/fcm/send/m", keys: { p256dh, auth } }, lat: 32, lon: 34.8, alerts: ["narrow"], lang: "he", token: "t".repeat(32) };
  assert.ok((await upsert(s, body, NOW)).ok);
  assert.equal((await muteHex(s, body.sub.endpoint, "wrong-token-wrong-token-wrong-tok", "abc123", NOW)).error, "bad token");
  assert.equal((await muteHex(s, body.sub.endpoint, body.token, "zz", NOW)).error, "bad hex");
  assert.ok((await muteHex(s, body.sub.endpoint, body.token, "ABC123", NOW)).ok);
  const [k] = [...(await s.list({ prefix: "sub:" })).keys()];
  assert.equal((await s.get(k)).mute.abc123, NOW + 864e5);
  await upsert(s, body, NOW + 1000);
  assert.ok((await s.get(k)).mute.abc123, "kept after resync");
  const sw = await read("sw.js"), app = await read("app.js"), worker = await read("worker/src/index.js");
  assert.match(sw, /action: "mute", title: "השתקת המטוס ל-24 שעות"/);
  assert.match(sw, /\/push\/mute/);
  assert.match(worker, /u\.pathname === "\/push\/mute"/);
  assert.match(app, /globalThis\.skyMute\?\.\[p\.hex\] > now && !\(p\.sos && \(S\.alerts\.includes\("sos"\) \|\| p\.followed\)\)/);
});

test("166: sound and vibration differ by alert type", async () => {
  const app = await read("app.js"), sw = await read("sw.js");
  assert.match(app, /o\.frequency\.value = globalThis\.skyHz\?\.\[k\] \|\| 880/);
  assert.match(await read("ideas5.js"), /globalThis\.skyHz = \{ sos: 1320, flight: 990, over: 660, fighter: 520, heli: 440 \}/);
  assert.match(app, /beep\(p\.sos \? "sos" : cat\.id\)/);
  assert.match(sw, /const VIB = \{ sos: \[600, 200, 600, 200, 600\]/);
  assert.match(sw, /vibrate: VIB\[d\.ctx\?\.sos \? "sos" : d\.ctx\?\.cat\] \|\| \[300, 150, 300\]/);
});

test("167: data age reads in minutes and says when offline", async () => {
  const app = await read("app.js");
  assert.match(app, /statusOffline: "אין רשת · עודכן לפני \{s\}"/);
  assert.match(app, /const ago = age < 90 \? t\("secs", \{ n: age \}\) : mins\(age\)/);
  assert.match(app, /!navigator\.onLine \? t\("statusOffline", \{ s: ago \}\)/);
});

test("169: departure takeoff alert from the board, pushed before takeoff and when it departs", async () => {
  const c = clean({ sub: { endpoint: sub().endpoint, keys: { p256dh, auth } }, lat: 32, lon: 34.8, takeoff: { f: "ly 1", at: Date.now() } });
  assert.equal(c.sub.takeoff.f, "LY1");
  const storage = memStorage({ "sub:aa": sub({ takeoff: { f: "LY1", at: NOW - 3600000 } }) }), sent = [], dirs = [];
  let rows = [{ flight: "LY1", sched: "2026-12-21T14:10", est: "2026-12-21T14:15", city: { en: "New York", he: "ניו יורק" }, status: { en: "ON TIME" } }];
  const fetchBoard = async d => { dirs.push(d); return rows; };
  const send = async (s, msg) => { sent.push(msg); return 201; };
  let r = await pickups(storage, [...(await storage.list({ prefix: "sub:" }))], send, {}, NOW, fetchBoard);
  assert.equal(r.sent, 1); assert.deepEqual(dirs, ["D"], "only the departures board, nobody picks anyone up");
  assert.match(sent[0].title, /LY1 ממריאה בקרוב/); assert.match(sent[0].body, /לניו יורק · בעוד כ-15 דקות/);
  rows = [{ ...rows[0], status: { en: "DEPARTED" } }];
  r = await pickups(storage, [...(await storage.list({ prefix: "sub:" }))], send, {}, NOW + 5 * 60000, fetchBoard);
  assert.equal(r.sent, 1); assert.match(sent[1].title, /LY1 המריאה/);
  assert.equal(TAKEOFF_SOON_MIN, 20);
  const board = await read("board.js"), i2 = await read("ideas2.js");
  assert.match(board, /data-tk=/); assert.match(board, /new CustomEvent\(dir === "A" \? "skypickup" : "skytakeoff"/);
  assert.match(board, /\["il", tx\.fIl\], \["late", tx\.fLate\], \["hour", tx\.fHour\]/);
  assert.match(i2, /addEventListener\("skytakeoff"/);
  assert.match(await read("app.js"), /\(\{ digest, pickup, takeoff, dx, watch, vis \}\)/);
});

test("175: an admin marks a note fixed and its writer can ask by id only", async () => {
  const s = memStorage(), id = await saveNote(s, "the map is slow", "he", NOW);
  assert.equal(await markFixed(s, id, "2.35.0", NOW), true);
  assert.equal(await markFixed(s, id, "nope", NOW), false);
  assert.equal(await markFixed(s, "../x", "2.35.0", NOW), false);
  assert.deepEqual(await fixedOf(s, [id, "000000000000001-zz", 5], NOW), { [id]: "2.35.0" });
  assert.deepEqual(await fixedOf(s, [id], NOW + 181 * 864e5), {}, "expires after 180 days");
  assert.equal((await s.get("fbm:" + id)).fixed, "2.35.0");
  const worker = await read("worker/src/index.js"), more = await read("more.js"), i4 = await read("ideas5.js"), admin = await read("admin.js");
  assert.match(worker, /u\.pathname === "\/feedback\/status"/); assert.match(worker, /u\.pathname === "\/admin\/fixed"/);
  assert.match(more, /store\.set\("sky-myfb"/); assert.match(i4, /\/feedback\/status/); assert.match(admin, /\/admin\/fixed/);
});

test("163, 170: flight log exports CSV and an image; busy chart opens with today's best hour", async () => {
  const src = await read("ideas3.js"), LS = {};
  const sb = { S: { lang: "he", me: ME, layer: "terrain" }, DEMO: false, planes: new Map(), fails: 0, dataPartial: false, lastDataAt: Date.now(),
    store: { get: (k, d) => k in LS ? LS[k] : d, set: (k, v) => { LS[k] = v; } }, note() {}, esc: s => String(s), $: () => null,
    document: { hidden: false, createElement: () => ({ textContent: "" }), head: { appendChild() {} } },
    location: { hash: "" }, history: { replaceState() {} }, addEventListener() {}, setInterval() {}, setTimeout() {},
    navigator: {}, fetch: async () => ({ ok: false }), AbortSignal: { timeout: () => undefined }, window: {} };
  vm.createContext(sb);
  vm.runInContext(src, sb);
  const I = sb.window.skyIdeas3;
  assert.ok(I && I.logCsv, "exported");
  LS["sky-myflights"] = [{ id: "a", f: "LY1", date: "2026-12-01", from: { iata: "TLV", city: "Tel Aviv", lat: 32, lon: 34.9 }, to: { iata: "JFK", city: "New \"York\"", lat: 40.6, lon: -73.8 } }];
  const csv = I.logCsv();
  assert.match(csv, /^"תאריך","טיסה","מוצא","עיר מוצא","יעד","עיר יעד","ק""מ"\r\n"2026-12-01","LY1","TLV","Tel Aviv","JFK","New ""York""","\d+"$/);
  const avg = Array(24).fill(null); for (let h = 6; h < 22; h++) avg[h] = h === 17 ? 9 : 2;
  assert.match(I.busyText({ avg, samples: 6000 }, 15).lines[0], /היום הכי כדאי להסתכל למעלה ב-17:00/);
  assert.doesNotMatch(I.busyText({ avg, samples: 6000 }, 22).lines[0], /היום הכי כדאי/, "nothing left today after 21:00");
  assert.match(src, /myShare: "📤 שיתוף כתמונה"/);
});

test("164, 165: kids center reads aloud; quiz levels and a saved streak", async () => {
  const src = await read("ideas.js");
  assert.match(src, /class="kid-say" data-say=/);
  assert.match(src, /sayText\(a && b \? tx\("kidSayRoute"/);
  assert.match(src, /level === "easy" \? QUIZ_KINDS\.filter\(k => k === "model" \|\| k === "airline"\)/);
  assert.match(src, /if \(level === "hard"\) q\.clue = ""/);
  assert.match(src, /streak = ok \? \(base\.streak \|\| 0\) \+ 1 : 0/);
  assert.match(src, /quizStreak: "🔥 רצף: \{s\} · שיא: \{b\}"/);
});

test("173, 174: vibration when aimed; one What's new summary", async () => {
  assert.match(await read("ideas2.js"), /navigator\.vibrate\?\.\(90\)/);
  assert.match(await read("pointer.js"), /navigator\.vibrate\(90\)/);
  const more = await read("more.js");
  assert.match(more, /מאז הביקור הקודם/); assert.match(more, /new Set\(entries\.flatMap/);
  assert.match(await read("ideas5.js"), /store\.set\("sky-last-visit", Date\.now\(\)\)/);
});

test("161, 172, 176, 177, 178: chips, settings search and hints, dark mode", async () => {
  const i4 = await read("ideas5.js"), app = await read("app.js"), html = await read("index.html"), dark = await read("dark.css");
  assert.match(i4, /nearestPlanes = function/); assert.match(i4, /drawNearList = function/);
  assert.match(i4, /id="set-search" type="search"/);
  assert.match(i4, /\["lead", "hLead"\], \["near", "hNear"\]/);
  assert.match(i4, /store\.get\(THEME, "light"\)/, "light stays the default");
  assert.match(app, /retryFocus\(\); loadJs\("ideas5\.js"\)\.catch\(\(\) => \{\}\);/); // ideas5 נטען מיד ולא תלוי בשרשרת (סריקה 6, ממצא 9)
  assert.match(await readFile(new URL("../lang.js", import.meta.url), "utf8"), /localStorage\.getItem\("sky-theme"\)[^;]*;[^\n]*h\.toggle\("dark",dk\)/); // 2.44.0: בטעינה המוקדמת, לפני הצביעה הראשונה h\.toggle\("dark", n \|\|/);
  assert.match(html, /<link rel="stylesheet" href="dark\.css">/);
  assert.match(dark, /^html\.dark\{color-scheme:dark;/m);
  assert.ok(existsSync(new URL("../ideas5.js", import.meta.url)));
});
