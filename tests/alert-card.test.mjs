// כרטיס ההתראה: הפקדים היחידים הם המטוס עצמו, השתקה וסגירה, ושום דירוג לא נשמר.
// showAlert ומטפל הלחיצה האמיתיים מ-app.js, עם glance האמיתי מ-ui8.js שמוסיף את ההשתקה.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { setup } from "./alert-live.mjs";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const buttons = html => [...html.matchAll(/<button([^>]*)>/g)].map(m => m[1]);
const nameOf = a => a.match(/class="([^"]+)"/)?.[1] ?? a.trim();

function card() {
  const s = setup({ voice: true }), sb = s.c.sb, extra = [];
  const make = sb.document.createElement;
  sb.document.createElement = () => {
    const b = make(), q = b.querySelector;
    b.querySelector = sel => sel === ".u8-mute" ? (extra.length ? {} : null)
      : sel === ".alert-x" ? { insertAdjacentHTML: (where, html) => extra.push(html) } : q(sel);
    return b;
  };
  const b = s.alert(s.plane({ km: 15 }));
  return { s, sb, b, attrs: [...buttons(b.innerHTML), ...buttons(extra.join(""))] };
}

test("the card has exactly three controls: the plane, mute and close", () => {
  const { attrs } = card();
  assert.deepEqual(attrs.map(nameOf).sort(), ["alert-main", "alert-x", "u8-mute"]);
});

test("tapping any control on the card stores no rating, and an old stored one is removed", () => {
  const { sb, b, attrs } = card();
  const saved = new Map([["sky-alert-fb", { seen: 3, missed: 1, late: 0 }]]), writes = [], handlers = [];
  Object.assign(sb, {
    store: { get: (k, d) => saved.get(k) ?? d, set: (k, v) => { writes.push(k); saved.set(k, v); } },
    localStorage: { removeItem: k => saved.delete(k) },
    topTap: () => true, stopAlertSound() {}, dismissAlert() {}, pick() {}, note() {}, syncAlertMore() {}, location: { hash: "" },
  });
  const box = { addEventListener: (ev, fn) => handlers.push(fn) }, $ = sb.$;
  sb.$ = id => id === "alerts" ? box : $(id);
  vm.runInContext(app.slice(app.indexOf("function dropTop("), app.indexOf('let noteKind = ""')).replace(/^const dismissAlert=.*$/m, ""), sb);
  for (const a of attrs) {
    const data = a.match(/data-(\w+)="([^"]+)"/);
    const el = { dataset: data ? { [data[1]]: data[2] } : {} };
    const closest = sel => sel === ".alert" ? Object.assign(b, { remove() {} })
      : sel === ".alert-x" && nameOf(a) === "alert-x" ? el : data && sel === `[data-${data[1]}]` ? el : null;
    for (const fn of handlers) fn({ target: { closest } });
  }
  assert.deepEqual(writes, []);
  assert.ok(!saved.has("sky-alert-fb"), "leftover key removed");
});
