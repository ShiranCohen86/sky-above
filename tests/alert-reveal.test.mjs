// ALERT-reveal-stale: התראה שחיכתה מאחורי חלון מתעדכנת ברגע שהיא נראית.
// הקוד האמיתי של ההתראות מ-ui8.js רץ על הגאומטריה האמיתית של app.js, עם מטוס ושעון שזזים.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { makeClient } from "./client-harness.mjs";
const ui8 = readFileSync(new URL("../ui8.js", import.meta.url), "utf8");
const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const seg = (s, a, b) => { const i = s.indexOf(a), j = s.indexOf(b, i); assert.ok(i >= 0 && j > i, a); return s.slice(i, j); };
const KMLAT = 110.57;

function setup() {
  let now = Date.UTC(2026, 11, 23, 12), hidden = false, observers = [], timers = [];
  class FakeDate extends Date { constructor(...a) { a.length ? super(...a) : super(now); } static now() { return now; } }
  const c = makeClient({ Date: FakeDate }), sb = c.sb;
  const box = { children: [], prepend(b) { this.children.unshift(b); }, get firstElementChild() { return this.children[0]; }, addEventListener() {} };
  const mk = p => { const txt = { innerHTML: "" }, cls = new Set(); return { dataset: { hex: p.hex }, txt, cls, classList: { toggle: (k, v) => v ? cls.add(k) : cls.delete(k) },
    querySelector: q => q === ".alert-txt" ? txt : q === ".u8-mute" ? {} : null }; };
  Object.assign(sb, {
    $: id => id === "alerts" ? box : null, esc: s => String(s), num: s => String(s), fmt: n => String(Math.round(n)), svg: () => "", typeName: p => p.info?.en || "plane",
    dir: b => ["N", "NE", "E", "SE", "S", "SW", "W", "NW"][Math.round(b / 45) % 8], safe: f => f, U: () => ({}),
    t: (k, v) => k === "in" ? "in " + v.t : k, mins: s => Math.round(s / 60) + "m", tx: (k, v) => v ? `${k} ${Object.values(v)[0]}` : k,
    getComputedStyle: b => ({ display: b.hide ?? hidden ? "none" : "flex" }), addEventListener: (ev, f) => observers.push(f), setInterval: f => { timers.push(f); return 1; },
    MutationObserver: class { constructor(f) { observers.push(f); } observe() {} }, showAlert: p => { box.prepend(mk(p)); }
  });
  sb.document.addEventListener = (ev, f) => observers.push(f); sb.document.body = { classList: { contains: () => false } };
  vm.runInContext("{" + seg(ui8, "  const single = () =>", '  $("alerts")?.addEventListener("click"') + "}", sb);
  const flush = () => { for (const f of [...observers, ...timers]) f(); };
  const api = {
    c, box, flush, hide() { hidden = true; flush(); }, show() { hidden = false; flush(); }, pass(s) { now += s * 1000; },
    // מטוס מדרום למיקום, km ממנו, טס צפונה. fly: עובר זמן ומגיע דיווח חדש מהמקום שאליו הגיע
    plane({ km = 15, gs = 300, ...x } = {}) { api.at = { km, gs, x }; return api.report(); },
    report(fresh = true) { const { km, gs, x } = api.at; c.ingest([{ hex: "abc123", t: "B738", lat: 32.0853 - km / KMLAT, lon: 34.7818, track: 0, gs, alt_baro: 9000, seen_pos: 0, ...x }], 0, fresh); const p = c.planes.get("abc123"); c.enrich(p); return p; },
    fly(s, x = {}) { while (s > 0) { const d = Math.min(20, s); s -= d; now += d * 1000; const q = api.at, tr = x.track ?? q.x.track ?? 0; q.km -= Math.cos(tr * Math.PI / 180) * (q.x.gs ?? q.gs) * 1.852 / 3600 * d; api.at.x = { ...api.at.x, ...x }; api.report(); } },
    alert(p, stage = "a", loc = { id: "me" }) { const g = loc.id === "me" ? p : c.geom(p, loc.ll), soon = stage !== "over" && stage !== "sos"; sb.showAlert(p, { id: "over" }, soon ? "in " + Math.round(g.cpaT / 60) + "m" : "now", soon, stage, g, loc); flush(); return box.children[0]; }
  };
  return api;
}

test("still approaching: the time left and the distance are from the moment it appears", () => {
  const s = setup(), p = s.plane({ km: 40, gs: 300 }); s.hide();
  const b = s.alert(p), first = b.txt.innerHTML; assert.match(first, /in 4m/);
  s.fly(120); s.show();
  assert.match(b.txt.innerHTML, /in 2m/); assert.doesNotMatch(b.txt.innerHTML, /in 4m/);
});
test("already passed: not shown as if it happens now, and the direction is the current one", () => {
  const s = setup(), p = s.plane({ km: 2, gs: 300 }); s.hide();
  const b = s.alert(p, "over"); assert.match(b.txt.innerHTML, /now/);
  s.fly(180); s.show();
  assert.doesNotMatch(b.txt.innerHTML, /\bnow\b|\bin \d/); assert.match(b.txt.innerHTML, /passed 3m/);
  assert.match(b.txt.innerHTML, /\bN\b/, "it is north by now"); assert.ok(!b.cls.has("over"));
});
test("no longer in the list: no distance and no direction", () => {
  const s = setup(), p = s.plane({ km: 15 }); s.hide(); const b = s.alert(p);
  s.pass(400); s.c.planes.clear(); s.show();
  assert.match(b.txt.innerHTML, /passed/); assert.doesNotMatch(b.txt.innerHTML, / km|\bin \d|\bnow\b/);
  const s2 = setup(), p2 = s2.plane({ km: 40 }); s2.hide(); const b2 = s2.alert(p2);
  s2.pass(60); s2.c.planes.clear(); s2.show();
  assert.match(b2.txt.innerHTML, /noData/, "the pass time has not come yet: no claim that it passed"); assert.doesNotMatch(b2.txt.innerHTML, / km|\bin \d/);
});
test("turned away before passing: not coming any more", () => {
  const s = setup(), p = s.plane({ km: 40 }); s.hide(); const b = s.alert(p);
  s.fly(20, { track: 90 }); s.show();
  assert.match(b.txt.innerHTML, /notComing/);
});
test("emergency keeps its label, with the current distance", () => {
  const s = setup(), p = s.plane({ km: 10, squawk: "7700" }); s.fly(20); assert.ok(p.sos, "two reports confirm an emergency");
  const b = s.alert(p, "sos"); s.hide(); s.fly(120); s.show();
  assert.ok(p.km > 1); assert.match(b.txt.innerHTML, /alert-sos/); assert.doesNotMatch(b.txt.innerHTML, /passed|notComing/); assert.ok(b.txt.innerHTML.includes(Math.round(p.km) + " km N"), b.txt.innerHTML);
  s.hide(); s.c.planes.clear(); s.show();
  assert.match(b.txt.innerHTML, /alert-sos.*noData/); assert.doesNotMatch(b.txt.innerHTML, / km/);
});
test("saved place: measured from that place, not from the user", () => {
  const s = setup(), loc = { id: "p1", name: "Work", ll: [32.0853 + 60 / KMLAT, 34.7818] }, p = s.plane({ km: 5 }); s.hide();
  const b = s.alert(p, "a", loc); s.fly(120); s.show();
  const g = s.c.geom(p, loc.ll); assert.ok(b.txt.innerHTML.includes("in " + Math.round(g.cpaT / 60) + "m"), b.txt.innerHTML);
});
test("second alert waiting on a short screen is refreshed when the first is closed", () => {
  const s = setup(), p = s.plane({ km: 40 }), b = s.alert(p); b.hide = true; s.flush();
  s.fly(120); b.hide = false; s.flush();
  assert.match(b.txt.innerHTML, /in 2m/);
});
test("an alert that was visible all along is left alone", () => {
  const s = setup(), p = s.plane({ km: 40 }), b = s.alert(p), was = b.txt.innerHTML;
  s.fly(5); s.flush(); assert.equal(b.txt.innerHTML, was);
});

// ---- מהסקירה ----
test("emergency after a stale answer: the label stays, so the alert stays visible", () => {
  const s = setup(), p = s.plane({ km: 10, squawk: "7700" }); s.fly(20); assert.ok(p.sos);
  const b = s.alert(p, "sos"); s.hide(); s.pass(20); s.report(false); assert.equal(p.sos, "", "a stale answer does not confirm an emergency");
  s.show(); assert.match(b.txt.innerHTML, /alert-sos/); assert.doesNotMatch(b.txt.innerHTML, /\bin \d/);
});
test("no report for minutes: an old position is not shown as current, and fresh data corrects the text", () => {
  const s = setup(), p = s.plane({ km: 40 }); s.hide(); const b = s.alert(p);
  s.pass(150); s.show();
  assert.match(b.txt.innerHTML, /noData/); assert.doesNotMatch(b.txt.innerHTML, / km|\bin \d|\bnow\b/);
  s.at.km -= 300 * 1.852 / 3600 * 150; s.report(); s.flush();
  assert.match(b.txt.innerHTML, /in 2m/, "the next report arrived a moment later");
});
test("a jump that was not confirmed, or a plane on the ground, is not shown as now or coming", () => {
  for (const x of [{ suspect: true }, { gnd: true }]) {
    const s = setup(), p = s.plane({ km: 2 }); s.hide(); const b = s.alert(p, "over");
    s.pass(5); Object.assign(p, x); s.show(); assert.doesNotMatch(b.txt.innerHTML, /\bnow\b|\bin \d| km/, JSON.stringify(x));
  }
});
test("a helicopter hovering inside the radius is still here", () => {
  const s = setup(), p = s.plane({ km: 4, gs: 0, t: "EC35" }); s.hide(); const b = s.alert(p, "over");
  s.fly(180); s.show(); assert.match(b.txt.innerHTML, /\bnow\b.*4\.0 km/); assert.doesNotMatch(b.txt.innerHTML, /passed/);
});
test("turned away and revealed after the expected time: it never passed", () => {
  const s = setup(), p = s.plane({ km: 30 }); s.hide(); const b = s.alert(p);
  s.fly(40); s.fly(280, { track: 180 }); assert.ok(p.km > 40); s.show();
  assert.match(b.txt.innerHTML, /notComing/); assert.doesNotMatch(b.txt.innerHTML, /passed/);
});
test("passed is counted from the closest point, not from when the alert was created", () => {
  const s = setup(), p = s.plane({ km: 2.9, gs: 60 }); s.hide(); const b = s.alert(p, "over"); // 2.9 ק"מ ב-111 קמ"ש: כדקה וחצי עד הנקודה הקרובה
  s.fly(360); s.show(); assert.match(b.txt.innerHTML, /passed 4m/);
});
test("a smaller radius chosen while the alert waited does not turn a coming plane into not coming", () => {
  const s = setup(); s.c.S.near = 10; const p = s.plane({ km: 40, lon: 34.7818 + 7 / 94.3 }); s.hide(); const b = s.alert(p);
  s.c.S.near = 5; s.fly(60); s.show(); assert.match(b.txt.innerHTML, /\bin \dm/);
});
test("the same text is not written again, so a screen reader does not repeat it", () => {
  const s = setup(), p = s.plane({ km: 40 }); s.hide(); const b = s.alert(p); let writes = 0, v = b.txt.innerHTML;
  Object.defineProperty(b.txt, "innerHTML", { get: () => v, set: x => { writes++; v = x; } });
  s.pass(100); s.show(); for (let i = 0; i < 6; i++) s.flush(); assert.equal(writes, 1);
});
test("a gradual turn back outside the radius, watched while waiting: it never passed", () => {
  for (const [near, km, gs, t, turnAt] of [[5, 12, 120, "EC35", 8], [10, 35, 300, "B738", 20]]) {
    const s = setup(); s.c.S.near = near; const p = s.plane({ km, gs, t }); s.hide(); const b = s.alert(p);
    let tr = 0, min = 99; for (let i = 0; i < 40; i++) { if (s.at.km <= turnAt) tr = Math.min(180, tr + 30); s.fly(10, { track: tr }); s.flush(); min = Math.min(min, p.km); }
    assert.ok(min > near && p.km > min + 3, `${t} closest ${min}`); s.show();
    assert.match(b.txt.innerHTML, /notComing/, t); assert.doesNotMatch(b.txt.innerHTML, /passed/, t);
  }
});
test("no report and no predicted pass (hovering, or unknown motion): no current data, not passed", () => {
  const s = setup(), p = s.plane({ km: 4, gs: 0, t: "EC35" }); s.hide(); const b = s.alert(p, "over");
  s.pass(100); s.show(); assert.match(b.txt.innerHTML, /noData/); assert.doesNotMatch(b.txt.innerHTML, /passed/);
});
test("a fast plane that passed while the screen was off for 45 seconds: passed", () => {
  const s = setup(), p = s.plane({ km: 6, gs: 520 }); s.hide(); const b = s.alert(p);
  s.fly(45); s.show(); assert.match(b.txt.innerHTML, /passed/);
});
test("a short gap that has nothing to do with the pass does not make a turned-away plane passed", () => {
  for (const [near, km, gs, t, turnAt] of [[5, 12, 120, "EC35", 8], [10, 35, 300, "B738", 20]]) {
    const s = setup(); s.c.S.near = near; const p = s.plane({ km, gs, t }); s.hide(); const b = s.alert(p);
    let tr = 0, min = 99; for (let i = 0; i < 40; i++) { if (s.at.km <= turnAt) tr = Math.min(180, tr + 30); s.fly(10, { track: tr }); if (i < 1 || i > 3) s.flush(); min = Math.min(min, p.km); } // 30 שניות מסך כבוי
    assert.ok(min > near); s.show(); assert.match(b.txt.innerHTML, /notComing/, t);
  }
});
