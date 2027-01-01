// OPS-fly-retry: ניסיון חוזר אחד אחרי תקלת שרת קצרה (503), לפי הזמן שהספק ביקש ובתוך אותה מכסה. אף פעם לא אחרי 429
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { onePull, scanNote } from "../lib/onepull.mjs";
import { coolingUntil, planes } from "../lib/flights.mjs";

const SKY = [1, 2, 3, 4].map(i => ({ hex: "73800" + i, flight: "ELY" + i, lat: 32, lon: 34.8, alt_baro: 9000, gs: 400, track: 90, seen_pos: 1, seen: 1 }));
const ok = () => new Response(JSON.stringify({ ac: SKY }));
const no = (status, wait) => () => new Response("x", { status, headers: wait == null ? {} : { "Retry-After": String(wait) } });
// answers: לפי הסדר, והאחרונה חוזרת. slow = כמה זמן לוקחת כל תשובה
function rig(answers, { slow = 0, budget = 99 } = {}) {
  const x = { t: 1e12, asked: 0, slept: [], spent: 0, again: 0, log: [] };
  x.hub = onePull({ key: "sk-fake", now: () => x.t, log: o => x.log.push(o.kind + ":" + o.status), sleep: async ms => { x.slept.push(ms); x.t += ms; },
    spend: async e => { const r = e.find(k => k[0] === "fly-retry-day"); if (x.spent >= budget || (r && x.again >= r[2])) return false; if (r) x.again++; x.spent++; return true; }, fetcher: async () => { x.t += slow; return answers[Math.min(x.asked++, answers.length - 1)](); } });
  return x;
}

test("a 503 that asks to wait 2 seconds: one more try, and the sky is there in the same pull", async () => {
  const x = rig([no(503, 2), ok]), v = await x.hub.get();
  assert.equal(v.ac.length, 4); assert.deepEqual(v.failed, []); assert.deepEqual(x.slept, [2000]); assert.equal(v.flyCalls, 2);
  assert.deepEqual(x.log, ["http:503"], "the first failure stays written"); const s = x.hub.stats(); assert.deepEqual([s.pulls, s.fails, s.retries], [2, 0, 1]); assert.equal(x.hub.stats().retries, 0);
  x.t += 11000; await x.hub.get(); assert.equal(x.asked, 2, "the 12 seconds are counted from the second try"); x.t += 1000; await x.hub.get(); assert.equal(x.asked, 3);
});
test("one try only: a second 503 is a failure, and the next one waits its turn", async () => {
  const x = rig([no(503, 2)]); await x.hub.get(); assert.equal(x.asked, 2); assert.deepEqual(x.log, ["http:503", "http:503"]); const s = x.hub.stats(); assert.deepEqual([s.pulls, s.fails, s.retries], [2, 1, 1]);
  await x.hub.get(); assert.equal(x.asked, 2);
});
test("every try goes through the same quota, and when it is used up there is no second try", async () => {
  const x = rig([no(503, 2), ok]); await x.hub.get(); assert.equal(x.spent, 2);
  const y = rig([no(503, 2), ok], { budget: 1 }); const v = await y.hub.get(); assert.equal(y.asked, 1); assert.deepEqual(v.failed, ["FlyItalyADSB"]); const s = y.hub.stats(); assert.deepEqual([s.pulls, s.fails, s.retries], [1, 1, 0]);
});
test("asked to wait 0 seconds: still one second, never at once", async () => { const x = rig([no(503, 0), ok]); await x.hub.get(); assert.deepEqual(x.slept, [1000]); });
test("no try when the source did not say how long, asked for long, or was slow to refuse", async () => {
  for (const [a, o] of [[no(503, null)], [no(503, "soon")], [no(503, 6)], [no(503, 3600)], [no(503, 2), { slow: 3500 }], [no(503, 4), { slow: 500 }]]) { const x = rig([a, ok], o); await x.hub.get(); assert.equal(x.asked, 1); assert.deepEqual(x.slept, []); }
});
test("no try after any other failure", async () => {
  const die = name => () => { throw Object.assign(new Error("x"), { name }); };
  for (const a of [no(500, 2), no(502, 2), no(401, 2), die("TimeoutError"), die("TypeError"), () => new Response("<html>"), () => new Response('{"error":"quota exceeded"}')]) { const x = rig([a, ok]); await x.hub.get(); assert.equal(x.asked, 1); assert.deepEqual(x.slept, []); }
});
test("everyone who asks meanwhile gets the same pull", async () => { const x = rig([no(503, 1), ok]); const all = await Promise.all([1, 2, 3, 4].map(() => x.hub.get())); assert.equal(x.asked, 2); assert.ok(all.every(v => v.ac.length === 4)); });
test("a whole bad day: the second tries have a small cap of their own, so they cannot use up the day of the country", async () => {
  const y = rig([no(503, 1)], { budget: 1e9 });
  for (let i = 0; i < 400; i++) { await y.hub.get(); y.t += 12000; } assert.equal(y.again, 150); assert.equal(y.asked, 550); assert.equal(y.hub.stats().retries, 150);
});
// אחרון בקובץ: אחרי 429 המקור נשאר בהפסקה
test("never after a 429: not as the first answer, and not after the second try met one", async () => {
  const y = rig([no(503, 2), no(429, 5), ok]); await y.hub.get(); assert.equal(y.asked, 2); assert.deepEqual(y.log, ["http:503", "quota:429"]); assert.ok(coolingUntil("FlyItalyADSB") > Date.now());
  const z = rig([ok]); await z.hub.get(); assert.equal(z.asked, 0, "still resting"); assert.deepEqual(z.slept, []);
});
test("another pull met a 429 while we waited: no second try, and no quota is used for it", async () => {
  const keep = Date.now; Date.now = () => keep() + 7200000;
  try {
    let asked = 0, spent = 0; const hub = onePull({ key: "sk-fake", spend: async () => !!++spent, log: () => {}, fetcher: async () => { asked++; return no(503, 1)(); },
      sleep: () => planes(51.5, -0.1, { sources: ["FlyItalyADSB"], flyKey: "sk-fake", fetcher: async () => no(429, 30)() }).catch(() => {}) });
    await hub.get(); assert.deepEqual([asked, spent, hub.stats().retries], [1, 1, 0]);
  } finally { Date.now = keep; }
});
test("a 429 that asks for 1 second gets no second try", async () => {
  const src = readFileSync(new URL("../lib/onepull.mjs", import.meta.url), "utf8"); assert.match(src, /status === 503/);
  const { onePull: fresh } = await import("../lib/onepull.mjs"); const keep = Date.now; Date.now = () => keep() + 14400000;
  try { let asked = 0; const hub = fresh({ key: "sk-fake", spend: async () => true, log: () => {}, sleep: async () => { throw new Error("slept"); }, fetcher: async () => { asked++; return no(429, 1)(); } }); await hub.get(); assert.equal(asked, 1); } finally { Date.now = keep; }
});
test("the admin is told what happened in this scan, and nothing about adsb.lol while it is never asked", () => {
  const all = scanNote({ fetchOk: 0, fetchFail: 2 }), part = scanNote({ fetchOk: 3, fetchFail: 1 }), late = scanNote({ fetchOk: 3, fetchFail: 0 });
  assert.match(all.title, /לא הגיעו מטוסים/); assert.match(part.title, /חלק מהאזורים/); assert.deepEqual(part, late); for (const x of [all, part]) assert.doesNotMatch(x.title + x.body, /lol|10 דקות/);
  const w = readFileSync(new URL("../worker/src/index.js", import.meta.url), "utf8");
  for (const t of ["⛔ הסריקה עצרה: אין נתוני טיסות", "⚠️ חלק מהאזורים פספסו סריקה"]) assert.match(w.slice(w.indexOf(t) - 120, w.indexOf(t)), /tag: "source-cap", \.\.\.\(oneOn\(this\.env\) \? scanNote\(res\) : \{ title: "$/);
  assert.match(w, /כדאי לבדוק את מקורות הטיסות\$\{oneOn\(this\.env\) \? "" : " \(המקור הראשי ו-adsb\.lol\)"\}/);
});
