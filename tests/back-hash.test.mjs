// כפתור "חזור": מעבר לכתובת (#settings) לא נחשב צעד של חלון, אז לא חוזרים אחורה בטעות.
// (בסימולציית המשתמשים ההגדרות נפתחו ונסגרו מיד אחרי מסך הפתיחה)
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const src = await readFile(new URL("../ideas.js", import.meta.url), "utf8");
const start = src.indexOf('(() => {\n  if (typeof history === "undefined" || typeof MutationObserver');
const code = src.slice(start, src.indexOf("})();", start) + 5);

function setup({ welcomeOpen }) {
  const calls = [], listeners = {}, entries = [{ state: null, href: "https://x/#home" }];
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
    back() { idx--; listeners.popstate({ state: entries[idx].state }); },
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
