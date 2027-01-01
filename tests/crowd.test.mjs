// SCAN-34: הרבה מנויים סביב מטוס אחד. תקציב הקריאות של הפעלה אחת לא מספיק לכולם, ולכן ההמשך באותה דקה חייב להגיע לכל אחד, פעם אחת
import { test } from "node:test"; import assert from "node:assert/strict";
import { run, setMaxSubs, CONT_MAX } from "../lib/pushhub.mjs";
function mem(seed) { const m = new Map(seed); return { get: async k => m.get(k), put: async (k, v) => { m.set(k, v); }, delete: async k => m.delete(k), list: async ({ prefix }) => new Map([...m].filter(([k]) => k.startsWith(prefix))) }; }
const NOW = Date.UTC(2026, 11, 20, 10, 0), plane = { hex: "abc123", flight: "ELY517", t: "B738", lat: 32.2853, lon: 34.7818, track: 180, gs: 400, alt_baro: 10000, seen_pos: 1 };
const subs = n => Array.from({ length: n }, (_, i) => ["sub:" + String(i).padStart(4, "0"), { endpoint: "https://fcm.googleapis.com/s" + i, keys: { p256dh: "k", auth: "a" }, lat: 32.0853 + (i % 7) / 1000, lon: 34.7818, alerts: ["narrow"], lead: 3, near: 5, lang: "he", quiet: false, updated: NOW }]);
// כמו ה-Worker: ריצת הדקה, ואחריה המשכים כל עוד נשאר מה לעשות
async function minute(n) {
  setMaxSubs(5000); const s = mem(subs(n)), got = new Map(); let runs = 0;
  const send = async sub => { got.set(sub.endpoint, (got.get(sub.endpoint) || 0) + 1); return 201; };
  let r = await run(s, async () => [plane], send, NOW); runs++;
  while (r.more && runs <= CONT_MAX) { r = await run(s, async () => [plane], send, NOW + runs * 1500, null, undefined, { cont: true }); runs++; }
  setMaxSubs(); return { got, runs };
}
for (const n of [50, 300, 1000]) test(`SCAN-34: ${n} subscribers around one plane are all told once, within the same minute`, async () => {
  const { got, runs } = await minute(n);
  assert.equal(got.size, n); assert.deepEqual([...new Set(got.values())], [1]);
  assert.ok(runs * 1.5 < 60, runs + " runs");
});
test("SCAN-34: the worker keeps going while alerts are waiting, and stops at 3 when only areas are left", async () => {
  const w = (await import("node:fs")).readFileSync(new URL("../worker/src/index.js", import.meta.url), "utf8");
  assert.match(w, /\(more\.n \|\| 0\) < \(r\.unsent \? CONT_MAX : 3\)/);
});
