// MKT-31b: תזכורת חד-פעמית נגמרת בשרת גם כשהאפליקציה סגורה, ומעקב קבוע נשאר
import test from "node:test";
import assert from "node:assert/strict";
import { clean, dropOnce, upsert, run } from "../lib/pushhub.mjs";
import { pick } from "../lib/alerts.mjs";
const NOW = Date.UTC(2027, 0, 5, 10), b64 = n => Buffer.alloc(n, 4).toString("base64url");
const body = o => ({ sub: { endpoint: "https://fcm.googleapis.com/fcm/send/x", keys: { p256dh: b64(65), auth: b64(16) } }, lat: 32.0853, lon: 34.7818, alerts: [], flights: [], hexes: ["abc123", "def456"], lead: 3, near: 5, ...o });
const plane = hex => ({ hex, flight: "ELY001", lat: 32.0853, lon: 34.7818, alt_baro: 9000, gs: 300, track: 0, seen_pos: 0 });
const alerts = (s, hex, at) => pick({ ...s, quiet: false }, [plane(hex)], () => 0, at).length;

test("תזכורת בלבד, בלי שום סוג התראה, מתריעה; אחרי התוקף כבר לא, והמעקב הקבוע ממשיך", () => {
  const { sub } = clean(body({ once: { h: "ABC123", till: NOW + 720000 } }), NOW);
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
test("סריקה מלאה: התזכורת שולחת פוש, ומטוס שחוזר אחרי התוקף לא", async () => {
  const sent = async at => {
    const m = new Map(), st = { get: async k => m.get(k), put: async (k, v) => { m.set(k, v); }, delete: async k => m.delete(k), list: async ({ prefix }) => new Map([...m].filter(([k]) => k.startsWith(prefix))) };
    assert.equal((await upsert(st, body({ hexes: ["abc123"], quiet: false, once: { h: "abc123", till: NOW + 720000 } }), NOW, "ip")).ok, true);
    let n = 0; await run(st, async () => [plane("abc123")], async () => { n++; return 201; }, at); return n;
  };
  assert.ok(await sent(NOW + 60000) > 0); assert.equal(await sent(NOW + 3600000), 0);
});
