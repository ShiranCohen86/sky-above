// MKT-25: הכניסה הראשונה, מלחיצה ללחיצה. לא מחפשים מילים בקוד, אלא מריצים אותו ובודקים מה המשתמש רואה ומה נשמר
import { test } from "node:test";
import assert from "node:assert/strict";
import { welcome } from "./welcome-live.mjs";

test("a new user goes through the three steps; each permission is asked only after its explanation and only by a tap", async () => {
  const w = welcome(); await w.start();
  assert.deepEqual([w.screen().open, w.screen().title, w.screen().why], [true, "welcomeTitle", "welcomeSub"]);
  assert.equal(w.$("map").inert, true, "the map behind does not react");
  await w.tap("welcome-go");
  assert.deepEqual([w.screen().title, w.screen().why, w.screen().go], ["welcomeLocTitle", "locExplain", "locBtn"]);
  assert.deepEqual(w.log.filter(x => x.startsWith("ask")), []);
  await w.tap("welcome-go");
  assert.deepEqual([w.screen().title, w.screen().why], ["welcomePushTitle", "welcomePushSub"]);
  assert.deepEqual(w.log.filter(x => x.startsWith("ask")), ["ask location"]);
  await w.tap("welcome-go");
  assert.deepEqual(w.log.filter(x => x.startsWith("ask")), ["ask location", "ask notifications"]);
  assert.ok(w.log.includes("push on")); assert.equal(w.screen().msg, "welcomePushOn"); assert.equal(w.screen().skip, "welcomeTest");
  await w.tap("welcome-go");
  assert.equal(w.screen().open, false); assert.equal(w.$("map").inert, false); assert.equal(w.sb.focused, "count");
  assert.equal(w.kept.get("sky-welcomed"), true);
  assert.deepEqual({ ...w.kept.get("sky-perm-answers") }, { loc: "granted", push: "granted" });
  assert.equal(await w.start(), false, "not shown again");
});
test("location refused: stays on the step, says why, and a city works instead", async () => {
  const w = welcome({ gps: "denied" }); await w.start(); await w.tap("welcome-go"); await w.tap("welcome-go");
  assert.deepEqual([w.screen().step, w.screen().msg, w.$("welcome-go").disabled], [1, "gpsFail", false]);
  assert.equal(w.kept.get("sky-perm-answers").loc, "denied");
  assert.match(w.$("welcome-city").innerHTML, /תל אביב/);
  await w.city(1);
  assert.ok(w.log.includes("city 32.79,34.99")); assert.equal(w.screen().step, 2); assert.equal(w.kept.get("sky-perm-answers").loc, "city");
});
test("a location that only took too long is not kept as a refusal", async () => {
  const w = welcome({ gps: "timeout" }); await w.start(); await w.tap("welcome-go"); await w.tap("welcome-go");
  assert.equal(w.screen().step, 1); assert.equal(w.sb.permAnswers().loc, undefined);
});
test("notifications refused: the screen stays, explains, keeps the choices and does not turn anything on", async () => {
  const w = welcome({ answer: "denied" }); await w.start(); for (let i = 0; i < 3; i++) await w.tap("welcome-go");
  assert.deepEqual([w.screen().open, w.screen().msg, w.screen().skip, w.$("welcome-cats").hidden], [true, "welcomePushDenied", "", false]);
  assert.ok(!w.log.includes("push on")); assert.equal(w.kept.get("sky-perm-answers").push, "denied");
});
test("what the last step says is true: no location, no types, no notifications in this browser", async () => {
  const run = async o => { const w = welcome({ saved: { "sky-perm-answers": { loc: "skipped" } }, had: true, ...o }); await w.start(); assert.equal(w.screen().step, 2); await w.tap("welcome-go"); return w.screen().msg; };
  assert.equal(await run({}), "welcomePushNoLoc");
  assert.equal(await run({ S: { me: [32, 34], alerts: [] } }), "catsWarn");
  assert.equal(await run({ noNotif: true }), "pushNone");
  const old = welcome({ saved: { "sky-perm-answers": { loc: "skipped" } }, had: true, noNotif: true }); await old.start(); await old.tap("welcome-go");
  assert.equal(old.kept.get("sky-perm-answers").push, "unsupported", "not asked again");
});
test("skipping: at the start everything is answered and closed, later only that step", async () => {
  const a = welcome(); await a.start(); await a.tap("welcome-skip");
  assert.equal(a.screen().open, false); assert.deepEqual({ ...a.kept.get("sky-perm-answers") }, { loc: "skipped", push: "skipped" });
  assert.deepEqual(a.log.filter(x => x.startsWith("ask")), []);
  const b = welcome(); await b.start(); await b.tap("welcome-go"); await b.tap("welcome-skip");
  assert.deepEqual([b.screen().step, { ...b.kept.get("sky-perm-answers") }], [2, { loc: "skipped" }]);
  await b.tap("welcome-skip");
  assert.equal(b.screen().open, false); assert.deepEqual({ ...b.kept.get("sky-perm-answers") }, { loc: "skipped", push: "skipped" });
});
test("closing in the middle answers nothing, and the next opening goes on from the same step", async () => {
  const w = welcome(); await w.start(); await w.tap("welcome-go"); w.sb.dismissWelcome();
  assert.equal(w.screen().open, false); assert.equal(w.kept.get("sky-welcomed"), undefined);
  const next = welcome({ saved: Object.fromEntries(w.kept), had: true }); await next.start();
  assert.equal(next.screen().step, 1);
});
test("a double tap on Continue does not turn into a location request", async () => {
  const w = welcome(); await w.start(); await w.tap("welcome-go"); await w.tap("welcome-go", 100);
  assert.equal(w.screen().step, 1); assert.ok(!w.log.includes("ask location"));
});
test("the types and the time chosen are saved, and an empty choice is explained", async () => {
  const w = welcome({ saved: { "sky-perm-answers": { loc: "city" } }, had: true, S: { me: [32, 34], alerts: ["over"] } }); await w.start();
  assert.equal(w.pick("welcome-cats", "cat", "heli").attrs["aria-pressed"], "true"); assert.deepEqual([...w.S.alerts], ["over", "heli"]);
  w.pick("welcome-cats", "cat", "heli"); w.pick("welcome-cats", "cat", "over");
  assert.deepEqual([...w.S.alerts], []); assert.equal(w.screen().msg, "catsWarn");
  w.pick("welcome-lead", "lead", "5"); assert.equal(w.S.lead, 5); assert.equal(w.log.filter(x => x === "save").length, 4);
});
test("the first screen shows the nearest live plane, says when it is only an example area, and invents nothing", async () => {
  const p = (hex, km, stale) => ({ hex, km, stale, type: "A320", bearing: 0 });
  const w = welcome({ planes: [p("FAR", 40), p("NEAR", 12), p("OLD", 3, true)] }); await w.start();
  assert.match(w.screen().plane, /welcomeNearTlv.*NEAR.*12\.0/); assert.doesNotMatch(w.screen().plane, /OLD|FAR/);
  const none = welcome({ planes: [p("OUT", 95)] }); await none.start(); assert.equal(none.screen().plane, "welcomePlaneNone");
});

test("the location dialog is left unanswered: the button comes back with a way on", async () => {
  const w = welcome({ gps: "none" }); await w.start(); await w.tap("welcome-go"); await w.tap("welcome-go");
  assert.equal(w.$("welcome-go").disabled, true, "waiting"); assert.equal(w.screen().step, 1);
  w.sb.late(); await w.settle();
  assert.equal(w.$("welcome-go").disabled, false); assert.equal(w.screen().step, 1); assert.match(w.screen().msg, /welcomeLocNoAnswer/);
  await w.tap("welcome-skip"); assert.equal(w.screen().step, 2);
});
