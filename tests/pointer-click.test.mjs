// 2.48.6: setPointerCapture על המכל בזמן pointerdown העביר את ה-click של עכבר מהכפתור אל המכל.
// בדיקת התנהגות: touchSheets האמיתית מ-ui8.js רצה על גיליון מדומה. ניתוב ה-click עצמו נבדק בדפדפן (scripts/user-sim.mjs).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
const js = readFileSync(new URL("../ui8.js", import.meta.url), "utf8");
const cut = (a, b) => { const i = js.indexOf(a), j = js.indexOf(b, i); assert.ok(i >= 0 && j > i, a); return js.slice(i, j); };

function sheet() {
  const on = {}, cls = new Set(), captured = [];
  const el = { id: "sheet", dataset: {}, style: {}, hidden: false, captured, cls,
    classList: { contains: c => cls.has(c), add: c => cls.add(c), remove: c => cls.delete(c) },
    querySelector: () => null, getBoundingClientRect: () => ({ top: 0 }), setPointerCapture: id => captured.push(id),
    addEventListener: (ev, fn) => (on[ev] ||= []).push(fn) };
  let now = 1000;
  const win = {};
  const ctx = { addEventListener: (ev, fn) => (win[ev] ||= []).push(fn), removeEventListener: (ev, fn) => { win[ev] = (win[ev] || []).filter(x => x !== fn); }, setTimeout() {}, $: id => id === "sheet" ? el : null, sheetHandle() {}, dismissPanel() { el.hidden = true; }, shutPanels() {},
    Date: { now: () => now }, MutationObserver: class { observe() {} }, Math };
  vm.runInNewContext(cut("  const released =", "  const SNAPS") + cut("  function touchSheets()", "  // התראה למעלה") + "touchSheets();", ctx);
  el.fire = (type, over = {}) => {
    const e = { type, pointerId: 1, pointerType: "touch", isPrimary: true, buttons: 1, clientX: 50, clientY: 10, target: { closest: () => null },
      stopped: false, preventDefault() {}, stopPropagation() {}, stopImmediatePropagation() { this.stopped = true; }, ...over };
    for (const fn of on[type] || []) fn(e);
    return e;
  };
  el.win = (type, over = {}) => { const e = { stopped: false, preventDefault() {}, stopImmediatePropagation() { this.stopped = true; }, ...over }; for (const fn of [...(win[type] || [])]) fn(e); return e; };
  el.wait = ms => { now += ms; };
  return el;
}

test("a press does not capture the pointer; a drag does, on the sheet itself", () => {
  const el = sheet();
  el.fire("pointerdown"); el.fire("pointermove", { clientY: 14 });
  assert.deepEqual(el.captured, [], "still a click");
  el.fire("pointermove", { clientY: 60 }); el.fire("pointermove", { clientY: 120 });
  assert.deepEqual(el.captured, [1], "captured once, so a redraw of the content cannot lose the drag");
  el.fire("pointerup", { clientY: 120 });
  assert.ok(el.cls.has("min"));
});

test("a drag whose pointerup was lost in a redraw does not block the next touch", () => {
  const el = sheet();
  el.fire("pointerdown", { pointerId: 5 }); // האלמנט שנלחץ נמחק, pointerup לא הגיע
  el.fire("pointerdown", { pointerId: 6 }); el.fire("pointermove", { pointerId: 6, clientY: 120 }); el.wait(200); el.fire("pointerup", { pointerId: 6 });
  assert.ok(el.cls.has("min"));
});

test("a second finger does not take over a running drag", () => {
  const el = sheet();
  el.fire("pointerdown", { pointerId: 5 }); el.fire("pointerdown", { pointerId: 6, isPrimary: false, clientY: 80 });
  el.fire("pointermove", { pointerId: 5, clientY: 120 }); el.fire("pointerup", { pointerId: 5 });
  assert.ok(el.cls.has("min"));
});

test("the click right after a drag is swallowed, a new press is not", () => {
  const el = sheet();
  el.fire("pointerdown"); el.fire("pointermove", { clientY: 40 }); el.wait(300); el.fire("pointerup");
  assert.equal(el.fire("click").stopped, true, "trailing click would expand the sheet again");
  el.wait(100); el.fire("pointerdown", { target: { closest: s => s.startsWith(".x") ? {} : null } });
  assert.equal(el.fire("click").stopped, false, "✕ right after a short drag still closes");
});

test("mouse or pen released outside: the old drag ends on the next hover", () => {
  for (const pointerType of ["mouse", "pen"]) {
    const el = sheet();
    el.fire("pointerdown", { pointerType }); el.fire("pointermove", { pointerType, buttons: 0, clientY: 200 });
    el.fire("pointerup", { pointerType });
    assert.ok(!el.cls.has("min"), pointerType); assert.ok(!el.style.transform, pointerType);
  }
});

test("mouse: the pressed handle is gripped at once, a shaky click is not a drag, a real drag moves to the sheet", () => {
  const el = sheet(), grips = [], target = { closest: () => null, setPointerCapture: id => grips.push(id) }, m = { pointerType: "mouse", target };
  el.fire("pointerdown", m); assert.deepEqual(grips, [1], "a fast flick cannot leave the handle");
  el.fire("pointermove", { ...m, clientY: 30 }); assert.deepEqual(el.captured, [], "20px: the click still belongs to the handle");
  el.wait(300); el.fire("pointerup", m); assert.equal(el.fire("click").stopped, false);
  el.fire("pointerdown", m); el.fire("pointermove", { ...m, clientY: 90 }); assert.deepEqual(el.captured, [1]);
});

test("mouse: releasing away from the pressed button cancels the click, releasing on it does not", () => {
  for (const [x, y, cancelled] of [[50, 20, false], [104, 20, false], [200, 20, true], [50, -30, true]]) {
    const el = sheet(), btn = { getBoundingClientRect: () => ({ left: 0, right: 100, top: 0, bottom: 44 }) };
    el.win("pointerdown");
    el.fire("pointerdown", { pointerType: "mouse", target: { closest: s => s === "button" ? btn : null, setPointerCapture() {} } });
    el.win("pointerup", { clientX: x, clientY: y });
    assert.equal(el.win("click").stopped, cancelled, `${x},${y}`);
  }
});
