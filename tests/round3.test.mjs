// סבב 3 של הסוכנים: פוש אחרי רישום מחדש, כמה גבוה להסתכל, כללי התראה משותפים, התראה על מטוס מסוים
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import { pick } from "../lib/alerts.mjs";

const app = (await readFile(new URL("../app.js", import.meta.url), "utf8")) + "\n" + (await readFile(new URL("../more.js", import.meta.url), "utf8"));
globalThis.window ??= globalThis;
await import("../cats.js");
const { alertCooldownMin, alertStageDue, lookUpOf } = globalThis;
const extractFn = (name, sandbox = {}) => {
  const start = app.indexOf(`function ${name}(`);
  assert.notEqual(start, -1, name);
  return vm.runInNewContext(`${app.slice(start, app.indexOf("\n}\n", start) + 3)}\n${name};`, sandbox);
};
const ME = [32.0853, 34.7818];
const base = { hex: "abc123", flight: "ELY517", t: "B738", lat: ME[0] + 0.2, lon: ME[1], track: 180, gs: 400, alt_baro: 10000, seen_pos: 1 };
const sub = (extra = {}) => ({ lat: ME[0], lon: ME[1], lead: 3, near: 5, alerts: ["narrow"], flights: [], lang: "he", ...extra });

test("push copy for the background worker is saved after every successful registration, the 403 retry too", () => {
  const fn = app.slice(app.indexOf("async function pushSend("), app.indexOf("\n}\n", app.indexOf("async function pushSend(")));
  const save = fn.indexOf("await savePushSync(key)"), retry = fn.indexOf("r.status === 403"), ok = fn.indexOf("if (!r.ok) throw");
  assert.ok(save > retry && save > ok, "savePushSync runs after the retry and the success check");
  assert.equal(fn.match(/savePushSync/g).length, 1);
});

test("how high to look: angle above the horizon from altitude and distance", () => {
  assert.equal(lookUpOf(1000, 20), "low");   // כ-3 מעלות
  assert.equal(lookUpOf(3000, 5), "mid");    // כ-31 מעלות
  assert.equal(lookUpOf(3000, 1.5), "high"); // כ-63 מעלות
  assert.equal(lookUpOf(0, 5), "");
  assert.equal(lookUpOf(undefined, 5), "");
  const t = (k, v = {}) => k + (v.d ? "(" + v.d + ")" : "");
  const lookLine = extractFn("lookLine", { t, dir: () => "north", lookUpOf });
  assert.equal(lookLine({ km: 5, altM: 3000, bearing: 0 }), "look(north), up_mid");
  assert.equal(lookLine({ km: 1, altM: 3000, bearing: 0 }), "");
  const [a] = pick(sub({ lang: "en" }), [base], () => 0);
  assert.match(a.payload.body, /Look north, (low, near the horizon|about halfway up the sky|high, almost overhead)/);
});

test("app and server use one shared alert rule, not two copies", async () => {
  const alerts = await readFile(new URL("../lib/alerts.mjs", import.meta.url), "utf8");
  assert.match(app, /return alertCooldownMin\(kmh, motionKnown\) \* 60000/);
  assert.doesNotMatch(app, /function alertDecision/); // בלי עטיפה מתה: ההחלטה המשותפת ב-cats.js
  assert.match(alerts, /alertCooldownMin\(p\.kmh, p\.motionKnown\)/);
  assert.match(alerts, /alertStageDue\(p, lead, nearOf\(c\), \[\]\)/);
  assert.doesNotMatch(alerts, /p\.kmh < 200 \? 120 : 20/);
  assert.equal(alertCooldownMin(50, true), 120);
  assert.equal(alertCooldownMin(700, true), 20);
  assert.equal(alertCooldownMin(700, false), 120);
  // ממצא 12: אין alertDecide מת — בודקים את alertStageDue האמיתי, ובשום
  // קובץ ייצור לא נשארה הפונקציה המתה שהסתירה פערי לקוח/שרת
  assert.equal(globalThis.alertDecide, undefined);
  assert.doesNotMatch(app, /alertDecide/); assert.doesNotMatch(alerts, /alertDecide/);
  assert.equal(alertStageDue({ motionKnown: true, kmh: 700, cpaT: 60, cpaKm: 1, km: 10 }, 180, 5, []), "t60");
  assert.equal(alertStageDue({ motionKnown: false, kmh: 0, cpaT: -1, cpaKm: 3, km: 3 }, 180, 5, []), "over");
  assert.equal(alertStageDue({ motionKnown: true, kmh: 700, cpaT: 600, cpaKm: 1, km: 10 }, 180, 5, []), null);
});

test("alert on a chosen plane: by its code, on any flight, server and app agree", async () => {
  const { clean } = await import("../lib/pushhub.mjs");
  const plane = { ...base, flight: "ISR42", lon: ME[1] + 0.21 }; // 20 ק"מ, סוג שלא נבחר
  assert.equal(pick(sub({ alerts: [] }), [plane], () => 0).length, 0);
  const [a] = pick(sub({ alerts: [], hexes: ["abc123"], lang: "en" }), [plane], () => 0);
  assert.equal(a.payload.ctx.cat, "flight");
  assert.match(a.payload.body, /You asked for alerts on this plane/);
  assert.deepEqual(globalThis.cleanHexes(["ABC123", "abc123", "zzz", 5, "0aBcDe"]), ["abc123", "0abcde"]);
  const keys = { p256dh: Buffer.from(Uint8Array.from({ length: 65 }, (_, i) => (i ? i : 4))).toString("base64url"), auth: Buffer.alloc(16, 7).toString("base64url") };
  const c = clean({ sub: { endpoint: "https://fcm.googleapis.com/fcm/send/x", keys }, lat: 32, lon: 34, alerts: [], hexes: ["abc123", "bad"] });
  assert.deepEqual(c.sub.hexes, ["abc123"]);
  // באפליקציה: כפתור בגיליון, שמירה בהגדרות ושליחה לשרת
  assert.match(app, /<button class="pwatch" aria-pressed="false"><\/button>/);
  assert.match(app, /hexes: S\.watchHex\.map\(w => w\.h\)/);
  const cleanSettings = extractFn("cleanSettings", { DEF: { watchHex: [] }, CATS: [], flightNorm: x => x, FLIGHTS_MAX: 10, cleanHexes: globalThis.cleanHexes });
  assert.equal(JSON.stringify(cleanSettings({ watchHex: [{ h: "ABC123", n: "4X-EKA" }, { h: "abc123" }, { h: "nope" }] }).watchHex), JSON.stringify([{ h: "abc123", n: "4X-EKA" }]));
});

test("compass: loaded only on tap, turns toward the plane and asks for iOS permission", async () => {
  const ptr = await readFile(new URL("../pointer.js", import.meta.url), "utf8");
  const { SHELL_FILES } = await import("../scripts/check.mjs");
  assert.ok(!SHELL_FILES.includes("pointer.js"), "not part of the first load");
  assert.match(app, /loadJs\("pointer\.js"\)/);
  assert.match(ptr, /DeviceOrientationEvent\.requestPermission/);
  assert.match(ptr, /webkitCompassHeading/);
  assert.match(ptr, /deviceorientationabsolute/);
  // החץ מסתובב לפי ההפרש בין כיוון המטוס לכיוון הטלפון
  const win = { addEventListener() {}, removeEventListener() {} };
  vm.runInNewContext(ptr, { window: win });
  assert.equal(typeof win.openSkyPointer, "function");
  assert.equal(typeof win.closeSkyPointer, "function");
});

test("alert stages: over a minute of lead means 3 min, 1 min, overhead; a minute or less means once", () => {
  const p = over => ({ motionKnown: true, kmh: 700, km: 30, cpaT: 170, cpaKm: 1, ...over });
  assert.equal(alertStageDue(p(), 180, 5, []), "t180");
  assert.equal(alertStageDue(p({ cpaT: 55 }), 180, 5, ["t180"]), "t60");
  assert.equal(alertStageDue(p({ cpaT: 5, km: 2 }), 180, 5, ["t180", "t60"]), "over");
  assert.equal(alertStageDue(p({ cpaT: 170 }), 480, 5, []), "t480"); // ביקשו 8 דקות: השלב הראשון לפי הבחירה
  assert.equal(alertStageDue(p({ cpaT: 110 }), 120, 5, []), "t120");
  assert.equal(alertStageDue(p({ cpaT: 55 }), 60, 5, []), "once");
  assert.equal(alertStageDue(p({ cpaT: 5, km: 2 }), 60, 5, ["once"]), null); // בלי כפילות
  assert.equal(alertStageDue(p({ cpaT: 5, km: 4, cpaKm: 4 }), 180, 5, ["t180", "t60"]), null); // 4 ק"מ זה לא ממש מעליך
  // מרחף: בלי שלבים נוספים, שעתיים השקט נשמרות
  assert.equal(alertStageDue(p({ kmh: 30, cpaT: 55 }), 180, 5, ["t180"]), null);
  assert.equal(alertStageDue({ motionKnown: false, kmh: 0, km: 2, cpaT: -1, cpaKm: 2 }, 180, 5, ["t180"]), null);
  // שרת: שלבים מתוזמנים בתור
  const [a] = pick(sub(), [base], () => 0);
  assert.equal(a.stage, "t180");
  assert.deepEqual(a.queue.map(q => q.stage), ["t60", "over"]);
  assert.equal(alertStageDue(p({ km: 15, cpaT: 400 }), 180, 20, []), "t180"); // כבר בתוך הרדיוס: מתריעים עכשיו, לא מחכים
  assert.equal(alertStageDue(p({ cpaT: 55 }), 180, 5, ["over"]), null); // over סופי
  assert.equal(alertStageDue(p({ cpaT: 75 }), 180, 5, []), "t60"); // בלי פרץ t180+t60
  const [slow] = pick(sub(), [{ ...base, gs: 22, lat: ME[0] + 0.04 }], () => 0);
  assert.deepEqual(slow.queue, []); // איטי: שרת כמו לקוח, בלי שלבים
  const [b] = pick(sub({ lead: 1 }), [{ ...base, lat: ME[0] + 0.07 }], () => 0);
  assert.equal(b.stage, "once"); assert.deepEqual(b.queue, []);
});
