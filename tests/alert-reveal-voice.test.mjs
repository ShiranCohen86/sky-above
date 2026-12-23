// ALERT-reveal-voice-km: הקראה של התראה שחיכתה אומרת את הזמן, המרחק והכיוון של רגע ההקראה.
import test from "node:test";
import assert from "node:assert/strict";
import { setup, KMLAT } from "./alert-live.mjs";
const run = () => { const s = setup({ voice: true }); s.spoken = () => s.said.filter(x => x.text); return s; };

test("an alert that is visible is spoken at once, as before", () => {
  const s = run(), p = s.plane({ km: 40 }); s.alert(p);
  assert.equal(s.spoken().length, 1); assert.match(s.spoken()[0].when, /in 4m/); assert.equal(s.spoken()[0].soon, true);
});
test("my location, still approaching: the time left is right and it is not silenced", () => {
  const s = run(), p = s.plane({ km: 40 }); s.hide(true); s.alert(p); assert.equal(s.spoken().length, 0);
  s.fly(180); const left = p.cpaT; assert.ok(left > 60); s.show(); s.flush();
  assert.equal(s.spoken().length, 1, "spoken once"); const v = s.spoken()[0];
  assert.equal(v.when, `in ${Math.round(left / 60)}m`); assert.equal(v.soon, true); assert.equal(s.said[0].beep, "over");
});
test("saved place, crossed to the other side: current distance and direction, from that place", () => {
  const s = run(), loc = { id: "p1", name: "Work", ll: [32.0853 + 60 / KMLAT, 34.7818] }, p = s.plane({ km: -55 }); // 5 ק"מ דרומית למקום
  s.hide(true); s.alert(p, "t60", loc); s.fly(48); s.show(); s.flush();
  const g = s.c.geom(p, loc.ll), v = s.spoken()[0]; assert.ok(g.km > 2 && g.km < 3 && p.km > 60, "north of the place now");
  assert.equal(Math.round(v.km), Math.round(g.km)); assert.match(v.text, /"d":"N"/); assert.doesNotMatch(v.text, /"d":"S"/); assert.equal(v.soon, false);
});
test("the plane is gone from the list: spoken without distance or direction, or not at all if it is long past", () => {
  const s = run(), loc = { id: "p1", name: "Work", ll: [32.0853 + 60 / KMLAT, 34.7818] };
  for (const l of [{ id: "me" }, loc]) {
    const s = run(), p = s.plane({ km: l === loc ? -20 : 40 }); p.call = "ELY517"; s.hide(true); s.alert(p, "a", l); s.pass(60); s.c.planes.clear(); s.show(); s.flush();
    assert.equal(s.spoken().length, 1); assert.doesNotMatch(s.spoken()[0].text, /look|pnNear|pnOver|"d":/); assert.match(s.spoken()[0].text, /5 1 7/);
  }
  const p = s.plane({ km: 15 }); s.hide(true); s.alert(p); s.pass(400); s.c.planes.clear(); s.show(); s.flush(); assert.equal(s.said.length, 0);
});
test("no longer heading here, or passed: silent, also when it left the list after turning away", () => {
  const s = run(), p = s.plane({ km: 40 }); s.hide(true); s.alert(p); s.fly(30, { track: 90 }); s.show(); s.flush(); assert.equal(s.said.length, 0);
  const s2 = run(), p2 = s2.plane({ km: 3 }); s2.hide(true); s2.alert(p2, "over"); s2.fly(180); s2.show(); s2.flush(); assert.equal(s2.said.length, 0);
  const s3 = run(), p3 = s3.plane({ km: 40 }); s3.hide(true); s3.alert(p3); s3.fly(60, { track: 180 }); s3.flush(); s3.pass(10); s3.c.planes.clear(); s3.show(); s3.flush(); assert.equal(s3.said.length, 0);
});
test("a delayed plane that is late is still announced: the first estimate is not used", () => {
  const s = run(), p = s.plane({ km: 20, gs: 300 }); s.hide(true); s.alert(p); // צפי ראשון: כשתי דקות
  s.fly(220, { gs: 120 }); assert.ok(p.cpaT > 30); s.show(); s.flush(); assert.equal(s.spoken().length, 1); assert.equal(s.spoken()[0].soon, true);
});
test("the app is in the background, or the alert was closed: no sound and no voice", () => {
  const s = run(), p = s.plane({ km: 40 }); s.c.sb.document.hidden = true; s.alert(p); assert.equal(s.said.length, 0);
  const s2 = run(), p2 = s2.plane({ km: 40 }); s2.hide(true); s2.c.sb.dismissAlert(s2.alert(p2)); s2.show(); s2.flush(); assert.equal(s2.said.length, 0);
});
test("the voice never says now about a plane whose text says passed", () => {
  for (const [km, gs, sec] of [[1, 480, 25], [1, 300, 45], [1, 130, 75], [1, 480, 55]]) {
    const s = run(), p = s.plane({ km, gs }); s.hide(true); const b = s.alert(p, "over"); s.fly(sec); s.show(); s.flush();
    assert.match(b.txt.innerHTML, /passed/, `${gs} ${sec} ${p.km}`); assert.equal(s.said.length, 0, JSON.stringify(s.said));
  }
});
test("nothing known about the plane and no position: silent, not an empty sentence", () => {
  const s = run(), p = s.plane({ km: 40, t: "" }); s.hide(true); s.alert(p); s.pass(30); s.c.planes.clear(); s.show(); s.flush(); assert.equal(s.said.length, 0);
});
test("ui8 is not loaded: no time, distance or direction, and nothing after a minute", () => {
  for (const [sec, n] of [[30, 1], [500, 0]]) {
    const s = run(), p = s.plane({ km: 40 }); s.hide(true); delete s.alert(p).__say; s.pass(sec); s.show(); s.flush();
    assert.equal(s.spoken().length, n); if (n) assert.doesNotMatch(s.spoken()[0].text, /look|pnNear|pnOver/);
  }
});
test("an emergency is spoken at once with its own sound, also behind a window; the demo is silent", () => {
  const s = run(), p = s.plane({ km: 10, squawk: "7700" }); s.fly(20); assert.ok(p.sos); s.hide(true); s.alert(p, "sos");
  assert.equal(s.said[0].beep, "sos"); assert.equal(s.spoken().length, 1); assert.match(s.spoken()[0].text, /sosSay/);
  const d = run(), q = d.plane({ km: 40 }); d.c.sb.DEMO = true; d.alert(q); d.hide(true); d.alert(q); d.pass(5); d.show(); d.flush(); assert.equal(d.said.length, 0);
});
