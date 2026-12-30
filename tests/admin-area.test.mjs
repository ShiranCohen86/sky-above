// MKT-12: אף תשובת ניהול, וגם לא קובץ הגיבוי, לא מחזירה מיקום מדויק. עוברים על כל הכתובות דרך ה-Worker עצמו.
import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { backup, restore, upsert } from "../lib/pushhub.mjs";
import { adminUsers, areaOf } from "../lib/adminusers.mjs";
const NOW = Date.now(), LAT = 32.085312, LON = 34.781812, O = "https://sky-above.shiranc86.workers.dev";
function mem() {
  const m = new Map(), c = v => v === undefined ? v : structuredClone(v);
  return { map: m, get: async k => c(m.get(k)), put: async (k, v) => { m.set(k, c(v)); }, delete: async k => { for (const x of [k].flat()) m.delete(x); }, getAlarm: async () => null, setAlarm: async () => {}, deleteAlarm: async () => {},
    transaction: async f => f(this), list: async ({ prefix = "" } = {}) => new Map([...m].filter(([k]) => k.startsWith(prefix)).map(([k, v]) => [k, c(v)])) };
}
const body = () => ({ sub: { endpoint: "https://fcm.googleapis.com/fcm/send/abc", keys: { p256dh: "BA" + "a".repeat(85), auth: "a".repeat(22) } }, lat: LAT, lon: LON, acc: 12, locAt: NOW, alerts: ["over"], flights: [], lead: 3, near: 5, lang: "he", places: [{ n: "work", lat: 32.812345, lon: 34.998765 }] });
// קואורדינטה בתשובה: מספר עם יותר משתי ספרות אחרי הנקודה שקרוב למיקום של המשתמש
const leaks = text => [...text.matchAll(/-?\d+\.\d+/g)].map(x => x[0]).filter(x => x.split(".")[1].length > 2 && [LAT, LON, 32.812345, 34.998765].some(v => Math.abs(v - x) < 0.02));

test("no admin answer has an exact location, and the address that gave it is gone", async () => {
  const s = mem(); await upsert(s, body(), NOW, "ip1", null, { device: "Android phone", city: "Afula", country: "IL" });
  registerHooks({ resolve(sp, ctx, next) { return sp === "cloudflare:workers" ? { url: "data:text/javascript,export class DurableObject{constructor(c,e){this.ctx=c;this.env=e}}", shortCircuit: true } : sp === "@anthropic-ai/sdk" ? { url: "data:text/javascript,export default class{}", shortCircuit: true } : next(sp, ctx); } });
  const W = await import("../worker/src/index.js"), env = { ADMIN_KEY: "test-admin-key-long-enough-123" }, hub = new W.Hub({ storage: s, blockConcurrencyWhile: f => f() }, env); env.HUB = { idFromName: () => "hub", get: () => hub };
  const go = (p, b) => W.default.fetch(new Request(O + "/admin/" + p, { method: b ? "POST" : "GET", body: b && JSON.stringify(b), headers: { Origin: O, "CF-Connecting-IP": "1.2.3.4", Authorization: "Bearer " + env.ADMIN_KEY } }), env, {});
  const users = await (await go("users")).text(), u = JSON.parse(users).users?.[0] || JSON.parse(users).people[0];
  assert.deepEqual(u.loc, { area: "center", at: NOW }); assert.equal(u.meta.city, "Afula");
  for (const p of ["overview", "users", "notes", "usage", "health", "backup"]) { const r = await go(p), t = await r.text(); assert.ok(r.status < 400 || p === "health", p + " " + r.status); assert.deepEqual(leaks(t), [], p); }
  const r = await go("loc", { id: u.id }); assert.equal(r.status, 404); assert.deepEqual(leaks(await r.text()), []);
  assert.equal([...s.map].find(([k]) => k.startsWith("sub:"))[1].lat, LAT, "the alerts still use the exact point");
});
test("backup: the location is kept to about 1 km, enough for alerts after a restore", async () => {
  const s = mem(), t = mem(); await upsert(s, body(), NOW, "ip1"); const file = await backup(s, NOW);
  assert.deepEqual([file.subs[0].lat, file.subs[0].lon, file.subs[0].acc], [32.09, 34.78, undefined]);
  const r = await restore(t, file, NOW + 1000); assert.equal(r.added, 1);
  const x = [...t.map].find(([k]) => k.startsWith("sub:"))[1]; assert.deepEqual([x.lat, x.lon, x.locExact], [32.09, 34.78, false]); assert.equal(x.locAt, NOW, "the real age, not the time of the restore");
  assert.equal((await restore(s, file, NOW + 1000)).skipped, 1); assert.equal([...s.map].find(([k]) => k.startsWith("sub:"))[1].lat, LAT, "a subscriber who is still here keeps the exact point");
});
test("large areas", () => {
  for (const [lat, lon, a] of [[33.2, 35.57, "north"], [32.7, 35.3, "north"], [32.79, 34.99, "haifa"], [32.08, 34.78, "center"], [31.77, 35.21, "jerusalem"], [31.8, 34.65, "south"], [31.25, 34.79, "south"], [29.55, 34.95, "south"], [51.5, -0.1, "abroad"], [35.1, 33.4, "abroad"]]) assert.equal(areaOf(lat, lon), a, lat + "," + lon);
});
