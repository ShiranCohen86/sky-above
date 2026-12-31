// MKT-25: מה קורה כשנוגעים בהתראה. המטפל האמיתי מ-app.js רץ, ובודקים את התוצאה ולא את המילים בקוד
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const cut = (a, b) => { const i = app.indexOf(a), j = app.indexOf(b, i); assert.ok(i >= 0 && j > i, a); return app.slice(i, j); };

function screen({ hash = "", settings = false, focusInside = true, second = false } = {}) {
  const log = [], on = [], el = id => ({ id, hidden: id === "main" && settings, focus: () => log.push("focus " + id), addEventListener: (t, f) => on.push(f), contains: () => false });
  const els = Object.fromEntries(["alerts", "note", "main", "count", "nav-settings"].map(id => [id, el(id)])), active = {};
  const card = hex => ({ dataset: { hex }, remove() { log.push("closed " + hex); cards.splice(cards.indexOf(this), 1); }, contains: x => focusInside && x === active, querySelector: () => ({ focus: () => log.push("focus " + hex) }) });
  const cards = [card("aaa111")]; if (second) cards.push(card("bbb222"));
  Object.defineProperty(els.alerts, "firstChild", { get: () => cards[0] });
  const sb = { $: id => els[id], document: { activeElement: active }, location: { hash }, localStorage: { removeItem() {} }, alertCtxByHex: new Map([["aaa111", { why: "over" }]]),
    allow: true, topTap: () => sb.allow, stopAlertSound: (keep, hex) => log.push(`quiet ${hex} keep:${keep}`), pick: (hex, ctx) => log.push(`open ${hex} ${ctx?.why}`) };
  sb.globalThis = sb; vm.createContext(sb); vm.runInContext(cut("function dropTop(", 'let noteKind = ""'), sb);
  return { log, sb, cards, tap: what => { for (const f of on) f({ target: { closest: s => s === ".alert" ? cards[0] ?? null : s === what ? {} : null } }); } };
}

test("tapping the alert opens that plane with the reason, and the alert goes away", () => {
  const s = screen(); s.tap(".alert-main");
  assert.deepEqual(s.log, ["open aaa111 over", "closed aaa111"]);
});
test("tapping it from the settings goes back to the map first, or the plane would open on a hidden screen", () => {
  const s = screen({ hash: "#settings", settings: true }); s.tap(".alert-main");
  assert.equal(s.sb.location.hash, "#home"); assert.equal(s.log[0], "open aaa111 over");
});
test("the close button stops the sound of that plane and closes, without opening anything", () => {
  const s = screen(); s.tap(".alert-x");
  assert.deepEqual(s.log, ["quiet aaa111 keep:true", "closed aaa111", "focus count"]);
});
test("after closing, the focus goes to the next alert, or to the settings when they are the open screen; it is not stolen", () => {
  const next = screen({ second: true }); next.tap(".alert-x"); assert.equal(next.log.at(-1), "focus bbb222");
  const set = screen({ settings: true }); set.tap(".alert-x"); assert.equal(set.log.at(-1), "focus nav-settings");
  const other = screen({ focusInside: false }); other.tap(".alert-x"); assert.equal(other.log.at(-1), "closed aaa111");
});
test("a tap that the just-appeared guard rejects does nothing", () => {
  const s = screen(); s.sb.allow = false; s.tap(".alert-main"); s.tap(".alert-x");
  assert.deepEqual(s.log, []); assert.equal(s.cards.length, 1);
});
