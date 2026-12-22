// גרסה 2.46.0 ("גרסה אחת גדולה"): 20 רעיונות. כאן בדיקות השרת (בדיקה שבועית, איחוד התראות)
// והלקוח (ideas7.js) בהמשך הקובץ.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = f => readFileSync(new URL("../" + f, import.meta.url), "utf8");
const N = Date.UTC(2026, 11, 22, 10, 0), ME = [32.0853, 34.7818];
const sub = over => ({ endpoint: "https://fcm.googleapis.com/x", keys: { p256dh: "k", auth: "a" }, lat: ME[0], lon: ME[1],
  alerts: ["heli"], flights: [], lead: 3, near: 5, lang: "en", quiet: false, updated: N, ...over });
function mem(seed = {}) {
  const m = new Map(Object.entries(seed));
  return { map: m, get: async k => m.get(k), put: async (k, v) => { m.set(k, v); },
    delete: async k => m.delete(k), list: async ({ prefix }) => new Map([...m].filter(([k]) => k.startsWith(prefix))) };
}
const quiet = async f => { const l = console.log; console.log = () => {}; try { return await f(); } finally { console.log = l; } };

test("idea 2: three planes in the same minute make one buzz that names the others", async () => {
  const { run, BATCH_MAX } = await import("../lib/pushhub.mjs");
  const { batchLine } = await import("../lib/alerts.mjs");
  assert.equal(BATCH_MAX, 3);
  assert.equal(batchLine("en", ["A", "B"]), "Also right now: A, B");
  assert.match(batchLine("he", ["A"]), /באותה דקה גם: A/);
  const heli = (hex, call, dLat) => ({ hex, flight: call, t: "A139", category: "A7", lat: ME[0] + dLat, lon: ME[1], gs: 60, alt_baro: 900, track: 180, seen_pos: 0 });
  const planes = [heli("aaa001", "HEL1", 0.004), heli("aaa002", "HEL2", 0.005), heli("aaa003", "HEL3", 0.006)];
  const st = mem({ "sub:a": sub() }), out = [];
  await quiet(() => run(st, async () => planes, async (s, p) => { out.push(p); return 201; }, N, null, null, undefined, { groupCap: 99 }));
  assert.equal(out.length, 1, "one push, not three");
  assert.match(out[0].body, /Also right now: /);
  // שלב עם מצוקה לא מצטרף לאיחוד ותמיד מקבל פוש משלו
  const src = read("lib/pushhub.mjs");
  assert.match(src, /batchable = c => c\[0\]\.a\.prio >= 2 && !c\[0\]\.a\.sos/);
});

test("idea 1: a week with no alert sends one 'still on' push in the evening, once a week", async () => {
  const { weeklyCheck, STILL_ON } = await import("../lib/pushhub.mjs");
  const WEEK = 7 * 864e5, eve = Date.UTC(2026, 11, 22, 16, 30); // 18:30 בישראל
  const old = sub({ created: eve - 30 * 864e5, lastOkPushAt: eve - 8 * 864e5 });
  const go = async (s, now = eve) => {
    const st = mem({ "sub:a": s }), out = [];
    const n = await weeklyCheck(st, [["sub:a", s]], async (x, p) => { out.push(p); return 201; }, {}, now);
    return { n, out, st };
  };
  let r = await go(old);
  assert.equal(r.n, 1); assert.equal(r.out[0].title, STILL_ON.en.title);
  assert.equal((await r.st.get("sub:a")).chkAt, eve);
  assert.equal((await go({ ...old, chkAt: eve - 3 * 864e5 })).n, 0, "already checked this week");
  assert.equal((await go({ ...old, lastOkPushAt: eve - 2 * 864e5 })).n, 0, "an alert came this week");
  assert.equal((await go({ ...old, created: eve - 2 * 864e5 })).n, 0, "new subscriber");
  assert.equal((await go(old, Date.UTC(2026, 11, 22, 7, 0))).n, 0, "not in the morning");
  assert.equal((await go({ ...old, quietNow: true })).n, 0, "quiet hours");
  // מנוי שנמחק בשירות הפוש נמחק גם אצלנו
  const st = mem({ "sub:a": old });
  await weeklyCheck(st, [["sub:a", old]], async () => 410, {}, eve);
  assert.equal(await st.get("sub:a"), undefined);
  assert.ok(WEEK > 0);
});

test("idea 5: vibration differs by aircraft type, in the push and in the open app", () => {
  for (const f of ["sw.js", "ideas5.js"]) {
    const s = read(f);
    for (const k of ["heli", "giant", "wide", "prop", "mil", "cargo"]) assert.match(s, new RegExp(`${k}: \\[`), f + " " + k);
  }
});
