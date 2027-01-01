// SCAN-34: הרבה מנויים סביב מטוס אחד. תקציב הקריאות של הפעלה אחת לא מספיק לכולם, ולכן ההמשך באותה דקה חייב להגיע לכל אחד, פעם אחת
import { test } from "node:test"; import assert from "node:assert/strict";
import { run, setMaxSubs, goOn, CONT_MAX } from "../lib/pushhub.mjs";
function mem(seed) { const m = new Map(seed); return { get: async k => m.get(k), put: async (k, v) => { m.set(k, v); }, delete: async k => m.delete(k), list: async ({ prefix }) => new Map([...m].filter(([k]) => k.startsWith(prefix))) }; }
const NOW = Date.UTC(2026, 11, 20, 10, 0), plane = { hex: "abc123", flight: "ELY517", t: "B738", lat: 32.2853, lon: 34.7818, track: 180, gs: 400, alt_baro: 10000, seen_pos: 1 };
const subs = n => Array.from({ length: n }, (_, i) => ["sub:" + String(i).padStart(4, "0"), { endpoint: "https://fcm.googleapis.com/s" + i, keys: { p256dh: "k", auth: "a" }, lat: 32.0853 + (i % 7) / 1000, lon: 34.7818, alerts: ["narrow"], lead: 3, near: 5, lang: "he", quiet: false, updated: NOW }]);
// כמו ה-Worker: ריצת הדקה, ואחריה המשכים כל עוד נשאר מה לעשות
async function minute(n, status = () => 201, planes = [plane]) {
  setMaxSubs(5000); const s = mem(subs(n)), got = new Map(), tried = new Map(), said = []; let runs = 0;
  const send = async (sub, p) => { const c = status(+sub.endpoint.split("/s")[1]); tried.set(sub.endpoint, (tried.get(sub.endpoint) || 0) + 1); if (c === 201) { got.set(sub.endpoint, (got.get(sub.endpoint) || 0) + 1); said.push([sub.endpoint, p.body]); } return c; };
  let r = await run(s, async () => planes, send, NOW), more = r.more; runs++;
  while (more) { r = await run(s, async () => planes, send, NOW + runs * 1500, null, undefined, { cont: true }); more = goOn(r, runs); runs++; }
  setMaxSubs(); return { got, tried, said, runs, sends: [...tried.values()].reduce((a, b) => a + b, 0) };
}
for (const code of [0, 429, 503]) test(`SCAN-34: ${code} for the first 43 is tried once this minute, and everyone else is still told`, async () => {
  const { got, tried } = await minute(300, i => i < 43 ? code : 201);
  assert.equal(got.size, 257); assert.deepEqual([...new Set(tried.values())], [1]);
});
test("SCAN-34: a provider that refuses everyone is not hammered", async () => {
  const { sends, runs } = await minute(300, () => 429); assert.ok(sends <= 90 && runs <= 3, sends + " sends in " + runs);
});
test("SCAN-34: a plane named in a joined alert does not come again on its own when the budget runs out", async () => {
  const two = [plane, { ...plane, hex: "def456", flight: "ELY2", lat: plane.lat + 0.005 }, { ...plane, hex: "fed789", flight: "ELY3", lat: plane.lat + 0.01 }];
  const { got } = await minute(60, () => 201, two); assert.equal(got.size, 60); assert.deepEqual([...new Set(got.values())], [1]);
});
for (const n of [50, 300, 1000]) test(`SCAN-34: ${n} subscribers around one plane are all told once, in one chain of continuations`, async () => {
  const { got, runs } = await minute(n);
  assert.equal(got.size, n); assert.deepEqual([...new Set(got.values())], [1]);
  assert.ok(runs <= CONT_MAX + 1, runs + " runs"); // כמה זמן זה לוקח תלוי בזמן שליחה אמיתי, ולא נמדד כאן
});
test("SCAN-34: the worker uses the same rule, and a stage that is due goes first once", async () => {
  const w = (await import("node:fs")).readFileSync(new URL("../worker/src/index.js", import.meta.url), "utf8");
  assert.match(w, /if \(goOn\(r, n\)\)/); assert.match(w, /stage = due != null && due <= Date\.now\(\)/);
  assert.deepEqual([{ more: true, unsent: 1, pushed: 0 }, { more: true, unsent: 1, pushed: 1 }, { more: true, unsent: 0, pushed: 0 }].map(r => goOn(r, 5)), [false, true, false]);
});
