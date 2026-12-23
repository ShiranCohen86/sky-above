// BACKUP-coverage: הגיבוי מחזיר גם תגובות וקבוצות חברים, בלי שמות של חברים.
import test from "node:test";
import assert from "node:assert/strict";
import { backup, restore, RESTORE_MAX } from "../lib/pushhub.mjs";
import { saveNote, listNotes, markFixed, fixedOf } from "../lib/feedback.mjs";
import { groupNew, groupScore, groupLeave, groupView, groupPrune, GROUPS_PER_DAY, RESTORED_MS, GROUP_TTL } from "../lib/groups.mjs";
const N = Date.now(), DAY = 864e5, MID = "abcdefghij12";
function mem() {
  const m = new Map(), c = v => v === undefined ? v : structuredClone(v);
  return { map: m, get: async k => c(m.get(k)), put: async (k, v) => { m.set(k, c(v)); }, delete: async k => { for (const x of [k].flat()) m.delete(x); },
    list: async ({ prefix = "", reverse, limit } = {}) => { let e = [...m].filter(([k]) => k.startsWith(prefix)).sort(([a], [b]) => a < b ? -1 : 1); if (reverse) e.reverse(); if (limit) e = e.slice(0, limit); return new Map(e.map(([k, v]) => [k, c(v)])); } };
}
async function full() {
  const s = mem(), a = await saveNote(s, "המפה לא נטענת", "he", N - DAY), b = await saveNote(s, "Love it", "en", N - 2 * DAY); await markFixed(s, b, "2.49.0", N);
  s.map.set("fbm:" + a, { ...s.map.get("fbm:" + a), triage: { needsFix: true, kind: "bug", urgency: "high", summary: "המפה ריקה", fix: "לבדוק", at: N } });
  const g = (await groupNew(s, N - DAY)).id; await groupScore(s, g, MID, "דנה", { q: 5 }, N - DAY); const empty = (await groupNew(s, N)).id; return { s, a, b, g, empty };
}
test("a restore to an empty server brings back the feedback and the groups, and members return by themselves", async () => {
  const { s, a, b, g, empty } = await full(), file = JSON.parse(JSON.stringify(await backup(s, N)));
  assert.doesNotMatch(JSON.stringify(file), /דנה|abcdefghij12/, "no member names in the file");
  const t = mem(), r = await restore(t, file, N); assert.equal(r.ok, true); assert.equal(r.notes, 2); assert.equal(r.groups, 1);
  assert.deepEqual(await listNotes(t), await listNotes(s)); assert.equal(t.map.get("fbm:" + a).triage.urgency, "high"); assert.equal(t.map.get("fbm:" + b).fixed, "2.49.0"); assert.equal(t.map.has("grp:" + empty), false);
  const back = await groupScore(t, g, MID, "דנה", { q: 5 }, N + 1000); assert.equal(back.ok, true); assert.equal(back.members[0].q, 5);
  const again = await restore(t, file, N + 2000); assert.equal(again.notes + again.groups, 0); assert.equal(t.map.get("grp:" + g).m[MID].n, "דנה", "what exists is not touched");
});
test("an old file still works, and a damaged one changes nothing", async () => {
  const { s } = await full(), file = await backup(s, N), { notes, groups, ...old } = structuredClone(file), t = mem();
  const r = await restore(t, old, N); assert.equal(r.ok, true); assert.equal(r.notes, 0); assert.equal([...t.map.keys()].some(k => /^(fbm|grp):/.test(k)), false);
  const u = mem(); assert.equal((await restore(u, { ...file, vapid: { publicKey: "x" } }, N)).error, "bad backup"); assert.equal([...u.map.keys()].some(k => /^(fbm|grp|sub):/.test(k)), false);
});
test("rows in the file are checked: wrong ids, old, future and strange ones are dropped, and extra fields don't get in", async () => {
  const { s } = await full(), file = await backup(s, N), t = mem(), id = i => String(N).padStart(15, "0") + "-" + i;
  file.notes = [null, 5, { id: "../x", at: N, text: "hello" }, { id: id("a1"), at: N - 181 * DAY, text: "hello" }, { id: id("a2"), at: N + DAY, text: "hello" }, { id: id("a3"), at: N, text: "a" }, { id: id("a4"), at: N, text: "hel\u202elo", lang: "xx", fixed: "<b>", evil: 1, triage: { needsFix: "yes" } }];
  file.groups = [null, "x", ["bad", N], ["abcdefghi1", N - 91 * DAY], ["abcdefghi2", N + DAY], ["abcdefghi3", N, { m: { x: 1 } }]];
  const r = await restore(t, file, N); assert.equal(r.notes, 1); assert.equal(r.groups, 1);
  assert.deepEqual(t.map.get("fbm:" + id("a4")), { id: id("a4"), at: N, text: "hello", lang: "he" }); assert.deepEqual(t.map.get("grp:abcdefghi3"), { at: N, m: {}, r: N });
});
const idAt = (at, x = "a") => String(at).padStart(15, "0") + "-" + x, gid = i => "g" + String(i).padStart(9, "0");
const subOf = i => ({ endpoint: "https://fcm.googleapis.com/fcm/send/" + i + "x".repeat(140), keys: { p256dh: "B" + "a".repeat(86), auth: "c".repeat(22) }, lat: 32.08, lon: 34.78, alerts: ["over"], flights: [], lead: 3, near: 5, lang: "he", quiet: false, updated: N, created: N });
test("a flood of long feedback cannot make a file that the restore refuses: subscribers always fit, the oldest feedback is left out and counted", async () => {
  const s = mem(); for (let i = 0; i < 300; i++) s.map.set("sub:" + i, subOf(i));
  for (let i = 0; i < 500; i++) s.map.set("fbm:" + idAt(N - i * 1000), { id: idAt(N - i * 1000), at: N - i * 1000, text: "€".repeat(1000), lang: "he" });
  for (let i = 0; i < 6000; i++) s.map.set("grp:" + gid(i), { at: N - i, m: { [MID]: { n: "x", at: N } } });
  const file = await backup(s, N), bytes = new TextEncoder().encode(JSON.stringify(file)).length;
  assert.ok(bytes <= RESTORE_MAX, String(bytes)); assert.ok(bytes > RESTORE_MAX - 6000, "the room is used"); assert.equal(file.subs.length, 300);
  assert.equal(file.groups.length, 5000); assert.equal(file.groups[0][0], gid(0)); assert.equal(file.left.groups, 1000);
  assert.ok(file.notes.length > 0 && file.notes.length < 500); assert.equal(file.left.notes, 500 - file.notes.length); assert.equal(file.notes[0].at, N, "newest first");
  const t = mem(), r = await restore(t, JSON.parse(JSON.stringify(file)), N); assert.equal(r.notes, file.notes.length); assert.equal(r.groups, 5000);
  const small = await backup((await full()).s, N); assert.deepEqual(small.left, { notes: 0, groups: 0 });
});
test("a file cannot bring in more than the limits, and an expired group is not saved", async () => {
  const s = mem(); s.map.set("grp:" + gid(1), { at: N - GROUP_TTL - 1, m: { [MID]: { n: "x", at: N } } }); const file = await backup(s, N); assert.deepEqual(file.groups, []);
  file.notes = Array.from({ length: 1001 }, (_, i) => ({ id: idAt(N - i), at: N - i, text: "hello" })); file.groups = Array.from({ length: 5001 }, (_, i) => [gid(i), N]);
  const r = await restore(mem(), file, N); assert.equal(r.notes, 1000); assert.equal(r.groups, 5000);
});
test("a restored group waits for its members: a full day of new groups or the first one leaving doesn't delete it, and after two weeks it is an ordinary one", async () => {
  const { s, g } = await full(), t = mem(), day = at => new Date(at).toISOString().slice(0, 10); await restore(t, await backup(s, N), N);
  t.map.set("grpday", { day: day(N), n: GROUPS_PER_DAY }); await groupNew(t, N + 1000); await groupPrune(t, N + 1000); assert.equal((await groupView(t, g, MID, N + 1000)).ok, true);
  await groupScore(t, g, MID, "דנה", { q: 5 }, N + 2000); await groupLeave(t, g, MID, N + 3000); assert.equal((await groupView(t, g, MID, N + 3000)).ok, true, "the others can still come back");
  const o = mem(), file = await backup(s, N); file.groups = [[g, N - GROUP_TTL + DAY]]; await restore(o, file, N); await groupPrune(o, N + 5 * DAY); assert.equal((await groupView(o, g, MID, N + 5 * DAY)).ok, true); assert.equal((await groupScore(o, g, MID, "דנה", { q: 5 }, N + 5 * DAY)).ok, true, "a group that was about to expire waits too");
  const late = N + RESTORED_MS + 1000; t.map.set("grpday", { day: day(late), n: GROUPS_PER_DAY }); await groupNew(t, late); assert.equal((await groupView(t, g, MID, late)).error, "not found");
});
test("who wrote a fixed note still sees the good news after a restore; fields with a wrong type or an unknown value are dropped", async () => {
  const { s, b } = await full(), file = await backup(s, N), t = mem(), tri = { needsFix: true, kind: "bug", urgency: "high", summary: "s", fix: "f", at: 1e300 };
  file.notes.push({ id: idAt(N - 1), at: N - 1, text: "hello", fixed: ["1.2.3"], triage: { ...tri, kind: "evil" } }, { id: idAt(N - 2), at: N - 2, text: "hello", triage: tri }, { id: "999999999999999-a", at: N, text: "always on top" });
  await restore(t, file, N); assert.deepEqual(await fixedOf(t, [b], N), { [b]: "2.49.0" }); assert.deepEqual(t.map.get("fbm:" + idAt(N - 1)), { id: idAt(N - 1), at: N - 1, text: "hello", lang: "he" });
  assert.equal(t.map.get("fbm:" + idAt(N - 2)).triage.at, N - 2); assert.equal(t.map.has("fbm:999999999999999-a"), false);
});
