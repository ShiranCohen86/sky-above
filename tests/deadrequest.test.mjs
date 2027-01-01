// OPS-dead-request: בקשה שנקטעה באמצע (טלפון שהתנתק) לא תוקעת את מי שבא אחריה. קרה באתר החי ב-1.1.2027:
// בקשה אחת מתה בזמן שחיכתה ל-Hub, וכל הבקשות למפה באותו מופע של השרת נכשלו עד הפעלה מחדש
import test from "node:test";
import assert from "node:assert/strict";
import { oneCopy, onePull, GAP_MS } from "../lib/onepull.mjs";
import { handleApi, clearApiMemCache } from "../lib/api.mjs";
import { clearPlanesCache } from "../lib/flights.mjs";
import { joinWait } from "../lib/join.mjs";

const sky = (n = 4, age = 0) => ({ ac: Array.from({ length: n }, (_, i) => ({ hex: "73800" + i, lat: 32, lon: 34.8 })), sources: ["FlyItalyADSB"], failed: [], age });
const never = () => new Promise(() => {});
const soon = (p, ms = 1500) => Promise.race([p, new Promise((_, no) => setTimeout(no, ms, new Error("stuck")).unref())]);

test("the first request dies before the hub answered: the next one asks by itself after a few seconds", async () => {
  const copy = oneCopy(() => 1e12); copy(never); assert.equal((await soon(copy(async () => sky()), 6000)).ac.length, 4); assert.equal((await soon(copy(never))).ac.length, 4, "from the copy");
});
test("a request dies while there is a copy: nobody waits for it, and the next question goes out soon", async () => {
  let t = 1e12, asks = 0; const copy = oneCopy(() => t), good = async () => { asks++; return sky(); }; await copy(good); t += GAP_MS + 1; copy(never);
  const v = await soon(copy(good)); assert.equal(v.ac.length, 4); assert.equal(v.age, 12); assert.equal(asks, 1, "the copy, without a second question"); t += 8001; const w = await soon(copy(good)); assert.equal(asks, 2); assert.equal(w.age, 0);
});
test("the hub itself never answers: an honest answer, not an endless wait", async () => {
  const copy = oneCopy(() => 1e12, 50), v = await soon(copy(never)); assert.deepEqual([v.sources, v.failed], [[], ["FlyItalyADSB"]]);
});
test("a late answer of a slow request does not replace a newer one", async () => {
  let t = 1e12, late; const copy = oneCopy(() => t); const slow = copy(() => new Promise(r => { late = r; })); t += 8001; await copy(async () => ({ ...sky(5), now: t })); late({ ...sky(2, 9), now: t - 9000 }); await slow; assert.equal((await copy(never)).ac.length, 5);
});
test("inside the hub: a pull that never ends is given up after a while", async () => {
  let t = 1e12, n = 0; const hub = onePull({ key: "sk-fake", now: () => t, log: () => {}, spend: async () => n++ ? true : never(), fetcher: async () => new Response(JSON.stringify({ ac: sky().ac.map(a => ({ ...a, alt_baro: 9000, gs: 400, track: 90, seen: 1, seen_pos: 1 })) })) });
  hub.get(); t += 30000; assert.equal((await soon(hub.get())).ac.length, 4);
});
test("the other answers of the server (weather and more): a dead request does not hold the next ones", async () => {
  clearApiMemCache(); joinWait.ms = 60; let n = 0; const day = { current: { temperature_2m: 20 } };
  const ask = fetcher => handleApi(new Request("https://x.example/api/weather?lat=32.1&lon=34.8", { headers: { "CF-Connecting-IP": "10.9.9." + ++n } }), {}, { cache: null, spend: async () => true, fetcher });
  ask(never); await new Promise(r => setTimeout(r, 10)); const r = await soon(ask(async () => new Response(JSON.stringify(day)))); assert.equal(r.status, 200);
});
test("a place outside the country: the same, in the map and in the pull itself", async () => {
  clearApiMemCache(); clearPlanesCache(); joinWait.ms = 60; let n = 0;
  const ask = fetcher => handleApi(new Request("https://x.example/api/planes?lat=51.5&lon=-0.1", { headers: { "CF-Connecting-IP": "10.9.8." + ++n } }), { FLYITALYADSB_API_KEY: "sk-fake" }, { cache: null, spend: async () => true, one: never, fetcher });
  ask(never); await new Promise(r => setTimeout(r, 10)); const r = await soon(ask(async () => new Response(JSON.stringify({ ac: sky().ac })))); assert.equal(r.status, 200);
});
test("requests that come together still share one pull", async () => {
  clearApiMemCache(); clearPlanesCache(); joinWait.ms = 8000; let n = 0, asked = 0; const urls = new Set();
  const all = await Promise.all(Array.from({ length: 20 }, () => handleApi(new Request("https://x.example/api/planes?lat=48.8&lon=2.3", { headers: { "CF-Connecting-IP": "10.9.7." + ++n } }), { FLYITALYADSB_API_KEY: "sk-fake" }, { cache: null, spend: async () => true, one: never, fetcher: async u => { asked++; urls.add(String(u)); await new Promise(r => setTimeout(r, 20)); return new Response(JSON.stringify({ ac: sky().ac })); } })));
  assert.ok(all.every(r => r.status === 200)); assert.equal(asked, urls.size);
});
test("500 people wait together when a request dies: one question to the hub, not 500", async () => {
  let asks = 0; const copy = oneCopy(); copy(never); const all = await soon(Promise.all(Array.from({ length: 500 }, () => copy(async () => { asks++; await new Promise(r => setTimeout(r, 300)); return sky(); }))), 7000);
  assert.ok(all.every(v => v.ac.length === 4)); assert.equal(asks, 1);
});
test("whoever already waits inside the hub for a pull that never ends is let go", async () => {
  const hub = onePull({ key: "sk-fake", log: () => {}, spend: never, fetcher: never, holdMs: 60 }); hub.get(); assert.deepEqual((await soon(hub.get())).sources, []);
});
