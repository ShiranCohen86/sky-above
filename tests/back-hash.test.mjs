// כפתור "חזור": מעבר לכתובת (#settings) לא נחשב צעד של חלון, אז לא חוזרים אחורה בטעות.
// (בסימולציית המשתמשים ההגדרות נפתחו ונסגרו מיד אחרי מסך הפתיחה)
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const src = await readFile(new URL("../back.js", import.meta.url), "utf8");
const start = src.indexOf('(() => {\n  if (typeof history === "undefined" || typeof MutationObserver');
const code = src.slice(start, src.indexOf("})();", start) + 5);

function setup({ welcomeOpen }) {
  const calls = [], listeners = {}, entries = [{ state: null, href: "https://x/#myflights" }];
  let idx = 0, observe;
  const welcome = { hidden: !welcomeOpen };
  const history = {
    get state() { return entries[idx].state; },
    pushState(s) { entries.splice(idx + 1); entries.push({ state: s, href: entries[idx].href }); idx++; calls.push("push"); },
    back() { calls.push("back"); },
  };
  const location = { get href() { return entries[idx].href; } };
  const document = {
    body: {},
    querySelectorAll: sel => (sel.includes("#welcome") ? [welcome] : []),
    dispatchEvent: e => calls.push("key:" + e.key),
  };
  const ctx = {
    history, location, document, window: {},
    MutationObserver: class { constructor(f) { observe = f; } observe() {} },
    KeyboardEvent: class { constructor(t, o) { this.key = o.key; } },
    addEventListener: (t, f) => { listeners[t] = f; },
  };
  vm.runInNewContext(code, ctx);
  return {
    calls, welcome,
    mutate: () => observe(),
    hashNav(h) { entries.splice(idx + 1); entries.push({ state: null, href: "https://x/" + h }); idx++; listeners.popstate({ state: null }); },
    sameAddress() { listeners.popstate({ state: null }); }, // לחיצה על קישור לכתובת הנוכחית: הצעד נשאר
    back() { idx--; listeners.popstate({ state: entries[idx].state }); },
    replace(h) { entries[idx] = { state: null, href: "https://x/" + h }; },
  };
}

test("hash navigation after the opening screen does not go back", () => {
  const t = setup({ welcomeOpen: true });
  assert.deepEqual(t.calls, ["push"]); // מסך הפתיחה קיבל צעד
  t.welcome.hidden = true; t.mutate(); // נסגר בכפתור
  t.hashNav("#settings");
  assert.ok(!t.calls.includes("back"), "פתיחת ההגדרות לא אמורה להחזיר אחורה");
});
test("Back still closes an open window", () => {
  const t = setup({ welcomeOpen: true });
  t.back();
  assert.deepEqual(t.calls, ["push", "key:Escape"]);
});

test("a shortcut that replaced the address still closes its window on Back", () => {
  const t = setup({ welcomeOpen: false });
  t.replace("#home"); // קיצור דרך: replaceState ל-#home
  t.welcome.hidden = false; t.mutate(); // החלון של הקיצור נפתח
  t.back();
  assert.ok(t.calls.includes("key:Escape"), JSON.stringify(t.calls));
});

test("leaving settings with a plane card open: Back closes the card, not back into settings", () => {
  const t = setup({ welcomeOpen: false });
  t.welcome.hidden = false; t.mutate(); // כרטיס נפתח על המפה
  t.hashNav("#settings");
  const before = t.calls.length;
  t.hashNav("#home"); // יציאה בלשונית, בחץ או ב-Escape
  assert.deepEqual(t.calls.slice(before), ["push"], "the open card gets a step of its own");
  t.back();
  assert.equal(t.calls.at(-1), "key:Escape");
});
test("leaving settings with nothing open adds no step", () => {
  const t = setup({ welcomeOpen: false });
  t.hashNav("#settings"); t.hashNav("#home");
  assert.deepEqual(t.calls, []);
});
test("Map tab right after opening a plane: one Back closes the card", () => {
  const t = setup({ welcomeOpen: false });
  t.welcome.hidden = false; t.mutate(); // הכרטיס
  t.hashNav("#home"); // הלשונית משנה את הכתובת בפעם הראשונה
  t.back();
  assert.equal(t.calls.at(-1), "key:Escape");
});
test("Map tab while already on the map is not a Back: the next Back still closes the next window", () => {
  const t = setup({ welcomeOpen: false });
  t.welcome.hidden = false; t.mutate(); t.welcome.hidden = true; t.mutate(); // נפתח ונסגר בכפתור: נשאר צעד
  t.sameAddress();
  assert.deepEqual(t.calls, ["push"], "nothing open: no history.back()");
  t.welcome.hidden = false; t.mutate(); t.back();
  assert.equal(t.calls.at(-1), "key:Escape");
});
