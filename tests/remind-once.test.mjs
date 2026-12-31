// MKT-31b: תזכורת חד-פעמית נגמרת בשרת גם כשהאפליקציה סגורה, ומעקב קבוע נשאר
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { clean, dropOnce, upsert, run } from "../lib/pushhub.mjs";
import { pick } from "../lib/alerts.mjs";
const NOW = Date.UTC(2027, 0, 5, 10), b64 = n => Buffer.alloc(n, 4).toString("base64url");
const body = o => ({ sub: { endpoint: "https://fcm.googleapis.com/fcm/send/x", keys: { p256dh: b64(65), auth: b64(16) } }, lat: 32.0853, lon: 34.7818, alerts: [], flights: [], hexes: ["abc123", "def456"], lead: 3, near: 5, ...o });
const plane = hex => ({ hex, flight: "ELY001", lat: 32.0853, lon: 34.7818, alt_baro: 9000, gs: 300, track: 0, seen_pos: 0 });
const alerts = (s, hex, at) => pick({ ...s, quiet: false }, [plane(hex)], () => 0, at).length;

test("תזכורת בלבד, בלי שום סוג התראה, מתריעה; אחרי התוקף כבר לא, והמעקב הקבוע ממשיך", () => {
  const { sub } = clean(body({ at: NOW, once: { h: "ABC123", till: NOW + 720000 } }), NOW);
  assert.deepEqual(sub.once, { h: "abc123", till: NOW + 720000 });
  assert.equal(alerts(dropOnce(sub, NOW), "abc123", NOW), 1, "בזמן התזכורת");
  const later = dropOnce(sub, NOW + 720000);
  assert.equal(alerts(later, "abc123", NOW + 720000), 0, "הטיסה הבאה של אותו מטוס");
  assert.equal(alerts(later, "def456", NOW + 720000), 1, "מעקב קבוע");
  assert.deepEqual(sub.hexes, ["abc123", "def456"], "המנוי השמור לא משתנה");
});
test("תוקף פגום, מטוס שלא במעקב או תוקף רחוק מדי", () => {
  for (const once of [null, 5, "x", {}, { h: "abc123" }, { h: "abc123", till: "zz" }, { h: "ffffff", till: NOW + 1000 }]) assert.equal(clean(body({ once }), NOW).sub.once, undefined, JSON.stringify(once));
  assert.equal(clean(body({ once: { h: "abc123", till: NOW + 9e9 } }), NOW).sub.once.till, NOW + 3 * 3600000);
  const old = clean(body({}), NOW).sub; assert.equal(dropOnce(old, NOW + 9e9), old, "אפליקציה ישנה בלי תוקף: כמו קודם");
});
const mem = () => { const m = new Map(); return { m, get: async k => m.get(k), put: async (k, v) => { m.set(k, v); }, delete: async k => m.delete(k), list: async ({ prefix }) => new Map([...m].filter(([k]) => k.startsWith(prefix))) }; };
const sent = async (bodies, at) => { const st = mem(); for (const b of bodies) assert.equal((await upsert(st, body({ hexes: ["abc123"], quiet: false, ...b }), NOW, "ip")).ok, true); let n = 0; await run(st, async () => [plane("abc123")], async () => { n++; return 201; }, at); return n; };
test("סריקה מלאה: התזכורת שולחת פוש, ומטוס שחוזר אחרי התוקף לא, גם כששעון הטלפון טועה בשעות", async () => {
  for (const off of [-5, -1, 0, 1, 5].map(h => h * 3600000)) {
    const b = [{ at: NOW + off, once: { h: "abc123", till: NOW + off + 720000 } }];
    assert.ok(await sent(b, NOW + 60000) > 0, "בזמן " + off); assert.equal(await sent(b, NOW + 3600000), 0, "אחרי " + off);
  }
});
test("תזכורת שהפכה למעקב קבוע ממשיכה, וסנכרון ישן שנשלח שוב אחרי התוקף לא מחיה אותה", async () => {
  const b = { at: NOW, once: { h: "abc123", till: NOW + 720000 } };
  assert.ok(await sent([b, {}], NOW + 3600000) > 0); assert.equal(await sent([{ ...b, at: NOW + 7200000 }], NOW + 60000), 0);
});
test("האפליקציה: התוקף שורד טעינה מחדש, נשלח בסנכרון, ובלי תזכורת לא נשלח", () => {
  const app = readFileSync(new URL("../app.js", import.meta.url), "utf8"), line = app.split("\n").find(l => l.includes("Array.isArray(raw.watchHex)"));
  const s = {}; vm.runInNewContext(line, { s, raw: { watchHex: [{ h: "ABC123", n: "A", till: 5 }, { h: "def456", n: "B" }, { h: "aaaaaa", till: "x" }] }, cleanHexes: l => l.map(x => x.toLowerCase()) });
  assert.deepEqual(JSON.parse(JSON.stringify(s.watchHex)), [{ h: "abc123", n: "A", till: 5 }, { h: "def456", n: "B" }, { h: "aaaaaa", n: "" }]);
  const a = app.indexOf("let syncBody"), src = app.slice(a, app.indexOf("\nasync function savePushSync", a)) + "\nsyncBody()";
  const go = watchHex => vm.runInNewContext(src, { S: { me: [32, 34], watchHex }, syncPlaces: () => [], pushToken: () => "t", savedFake: () => false, zoneName: () => "z", APP_VERSION: "1", store: { get: () => ({}) } });
  const b = go(s.watchHex); assert.equal(b.once.h, "abc123"); assert.ok(Math.abs(b.at - Date.now()) < 5000); assert.equal(go([{ h: "def456", n: "" }]).once, undefined);
});
test("העיצוב החדש כובה באמצע תזכורת: היא נגמרת, ומעקב קבוע וטאב שלא מכיר אותה לא מושפעים", () => {
  const u8 = readFileSync(new URL("../ui8.js", import.meta.url), "utf8"), a = u8.indexOf("  const endReminder ="), src = u8.slice(a, u8.indexOf("\n", a)) + "\nendReminder()";
  const go = watchHex => { const S = { watchHex }; let n = 0; vm.runInNewContext(src, { S, safe: f => f, save() { n++; }, pushSync() { n++; } }); return [S.watchHex.map(w => w.h), n]; };
  assert.deepEqual(JSON.parse(JSON.stringify(go([{ h: "a", till: 1 }, { h: "b" }, { h: "c", till: 9e15 }]))), [["b", "c"], 2]);
  assert.deepEqual(JSON.parse(JSON.stringify(go([{ h: "b" }]))), [["b"], 0]);
});
test("שתי לשוניות: מעקב שהפך לקבוע בלשונית אחת לא נמחק מהעותק הישן באחרת", () => {
  const u8 = readFileSync(new URL("../ui8.js", import.meta.url), "utf8"), a = u8.indexOf("  const endReminder ="), src = u8.slice(a, u8.indexOf("  setTimeout(endReminder", a));
  const S = { watchHex: [{ h: "a", till: 1 }] }, on = {}; let saves = 0;
  const g = { S, safe: f => f, save() { saves++; }, pushSync() {}, pushSend() {}, syncBody() {}, DEMO: false, store: { get: (k, d) => d }, drawFlights() {}, addEventListener: (k, f) => { on[k] = f; } }; g.window = g; vm.createContext(g); vm.runInContext(src + "\nvar end = endReminder;", g);
  on.storage({ key: "sky-settings", newValue: JSON.stringify({ watchHex: [{ h: "a", n: "" }] }) }); g.end();
  assert.deepEqual(JSON.parse(JSON.stringify(S.watchHex)), [{ h: "a", n: "" }]); assert.equal(saves, 0);
  on.storage({ key: "sky-settings", newValue: null }); on.storage({ key: "sky-theme", newValue: "{}" }); assert.equal(S.watchHex.length, 1);
});
