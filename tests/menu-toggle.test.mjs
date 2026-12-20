// Toggle לתפריטים ולפוטר: כפתור פותח, לחיצה נוספת סוגרת; טאב פעיל חוזר למפה.
// מריץ ב-VM את החתיכות האמיתיות מ-app.js (helpers + handlers + route + Escape) מול DOM מדומה.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const app = await readFile(new URL("../app.js", import.meta.url), "utf8");
const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
const more = await readFile(new URL("../more.js", import.meta.url), "utf8");
const ideas2 = await readFile(new URL("../ideas2.js", import.meta.url), "utf8");
const ideas3 = await readFile(new URL("../ideas3.js", import.meta.url), "utf8");

const slice = (from, to) => {
  const i = app.indexOf(from), j = app.indexOf(to, i);
  assert.ok(i >= 0 && j > i, `slice ${from} .. ${to}`);
  return app.slice(i, j + to.length);
};
const line = marker => {
  const i = app.indexOf(marker);
  assert.ok(i >= 0, marker);
  return app.slice(i, app.indexOf("\n", i));
};

function harness() {
  const els = {};
  const document = { activeElement: null, listeners: {},
    addEventListener: (type, fn) => { document.listeners[type] = fn; } };
  const make = id => els[id] ??= {
    id, hidden: !["main", "count"].includes(id), attrs: {}, listeners: {},
    classList: { remove() {}, add() {}, contains: () => false },
    setAttribute(k, v) { this.attrs[k] = String(v); },
    getAttribute(k) { return this.attrs[k] ?? null; },
    removeAttribute(k) { delete this.attrs[k]; },
    addEventListener(type, fn) { this.listeners[type] = fn; },
    focus() { document.activeElement = this; },
    click() { this.listeners.click?.({ currentTarget: this, preventDefault() {}, stopPropagation() {} }); },
  };
  const ctx = {
    $: make, document, console, setTimeout,
    LISTS: ["nearlist", "alerts-sheet", "album-sheet"],
    location: { hash: "#home" },
    lastFocus: null,
    drawNearList() {}, drawCats() {}, pushStatus() {}, scrollTo() {},
    map: { invalidateSize() {} }, tick() {},
    more: () => new Promise(() => {}), // ציור אלבום/היסטוריה אסינכרוני, לא חלק מה-toggle
    unpick() { make("sheet").hidden = true; },
    closeFeedback() {}, closeWelcome() {}, lazyFail() {},
  };
  vm.createContext(ctx);
  const code = [
    slice("const PANELS", '$("info-btn").addEventListener("click", togglePanel("infobox"));'),
    line('$("legend-btn").addEventListener'),
    line('$("layers-btn").addEventListener'),
    slice("function setNav(id)", 'const shutToMap = btn => { closeLists(); $(btn).focus(); };'),
    slice("function route()", "\n}"),
    line('$("nav-map").addEventListener'),
    line('$("nav-settings").addEventListener'),
    slice("function openList(id)", "\n}"),
    line('$("nav-closest").addEventListener'),
    line('$("nav-alerts").addEventListener'),
    line('$("count").addEventListener'),
    slice('document.addEventListener("keydown"', "\n});"),
  ].join("\n");
  vm.runInContext(code, ctx);
  for (const id of ["layers", "legend", "infobox", "nearlist", "alerts-sheet", "album-sheet", "settings", "sheet", "feedback-modal", "welcome", "whatsnew"]) make(id).hidden = true;
  make("main").hidden = false;
  ctx.setNav("nav-map");
  return { els, ctx, document, $: make };
}
const cur = $ => ["nav-map", "nav-closest", "nav-alerts", "nav-settings"].find(n => $(n).getAttribute("aria-current") === "page");

test("small map panels: same button opens and closes, cross-close resets aria-expanded", () => {
  const { $ } = harness();
  $("layers-btn").click();
  assert.equal($("layers").hidden, false);
  assert.equal($("layers-btn").getAttribute("aria-expanded"), "true");
  $("layers-btn").click();
  assert.equal($("layers").hidden, true);
  assert.equal($("layers-btn").getAttribute("aria-expanded"), "false");
  $("legend-btn").click();
  $("info-btn").click(); // פותח info, סוגר legend ומאפס את ה-aria שלו
  assert.equal($("infobox").hidden, false);
  assert.equal($("legend").hidden, true);
  assert.equal($("legend-btn").getAttribute("aria-expanded"), "false");
  assert.equal($("info-btn").getAttribute("aria-expanded"), "true");
  $("info-btn").click();
  assert.equal($("infobox").hidden, true);
  assert.equal($("info-btn").getAttribute("aria-expanded"), "false");
});

test("footer: repeat tap on the active tab closes it and returns to the map", () => {
  const { $, document } = harness();
  $("nav-closest").click();
  assert.equal($("nearlist").hidden, false);
  assert.equal(cur($), "nav-closest");
  assert.equal($("nav-closest").getAttribute("aria-expanded"), "true");
  assert.equal($("count").getAttribute("aria-expanded"), "true");
  $("nav-closest").click(); // לחיצה חוזרת: סוגר, לא פותח מחדש
  assert.equal($("nearlist").hidden, true);
  assert.equal(cur($), "nav-map");
  assert.equal($("nav-closest").getAttribute("aria-expanded"), "false");
  assert.equal($("count").getAttribute("aria-expanded"), "false");
  assert.equal(document.activeElement, $("nav-closest")); // פוקוס נשאר על הכפתור
});

test("footer: switching tabs is one tap, alerts toggles back to the map", () => {
  const { $ } = harness();
  $("nav-alerts").click();
  assert.equal($("alerts-sheet").hidden, false);
  $("nav-closest").click();
  assert.equal($("nearlist").hidden, false);
  assert.equal($("alerts-sheet").hidden, true);
  assert.equal(cur($), "nav-closest");
  $("nav-alerts").click();
  assert.equal($("alerts-sheet").hidden, false);
  assert.equal($("nearlist").hidden, true);
  $("nav-alerts").click();
  assert.equal($("alerts-sheet").hidden, true);
  assert.equal(cur($), "nav-map");
  assert.equal($("nav-alerts").getAttribute("aria-expanded"), "false");
});

test("count pill toggles the closest list", () => {
  const { $, document } = harness();
  $("count").click();
  assert.equal($("nearlist").hidden, false);
  $("count").click();
  assert.equal($("nearlist").hidden, true);
  assert.equal(cur($), "nav-map");
  assert.equal(document.activeElement, $("count"));
});

test("footer settings: repeat tap returns to the map; closest behind settings is shown, not closed", () => {
  const { $, ctx, document } = harness();
  ctx.location.hash = "#settings"; ctx.route();
  assert.equal($("settings").hidden, false);
  assert.equal(cur($), "nav-settings");
  assert.equal($("nav-settings").getAttribute("aria-expanded"), "true");
  $("nav-settings").click(); // toggle סוגר
  assert.equal(ctx.location.hash, "#home");
  ctx.route(); // hashchange
  assert.equal($("settings").hidden, true);
  assert.equal(cur($), "nav-map");
  assert.equal($("nav-settings").getAttribute("aria-expanded"), "false");
  assert.equal(document.activeElement, $("nav-settings"));
  // Closest פתוח מאחורי ההגדרות: לחיצה על הטאב מציגה אותו, הבאה סוגרת למפה
  $("nav-closest").click();
  ctx.location.hash = "#settings"; ctx.route();
  $("nav-closest").click();
  assert.equal(ctx.location.hash, "#home");
  ctx.route();
  assert.equal($("nearlist").hidden, false);
  assert.equal(cur($), "nav-closest");
  $("nav-closest").click();
  assert.equal($("nearlist").hidden, true);
  assert.equal(cur($), "nav-map");
});

test("Map tap closes lists and small panels and stays on the map", () => {
  const { $ } = harness();
  $("nav-closest").click();
  $("legend-btn").click();
  $("nav-map").click();
  assert.equal($("nearlist").hidden, true);
  assert.equal($("legend").hidden, true);
  assert.equal($("legend-btn").getAttribute("aria-expanded"), "false");
  assert.equal(cur($), "nav-map");
  $("nav-map").click(); // כבר במפה: לא מזיק, לא פותח כלום
  assert.equal($("nearlist").hidden, true);
  assert.equal(cur($), "nav-map");
});

test("Escape still closes a panel and returns focus to its button", () => {
  const { $, document } = harness();
  $("legend-btn").click();
  document.listeners.keydown({ key: "Escape" });
  assert.equal($("legend").hidden, true);
  assert.equal($("legend-btn").getAttribute("aria-expanded"), "false");
  assert.equal(document.activeElement, $("legend-btn"));
  $("nav-alerts").click();
  document.listeners.keydown({ key: "Escape" });
  assert.equal($("alerts-sheet").hidden, true);
  assert.equal(cur($), "nav-map");
  assert.equal(document.activeElement, $("nav-alerts"));
});

test("toggle buttons declare aria-expanded/controls; covered openers declare a dialog", () => {
  for (const [id, controls] of [["count", "nearlist"], ["layers-btn", "layers"], ["legend-btn", "legend"],
      ["info-btn", "infobox"], ["nav-closest", "nearlist"], ["nav-alerts", "alerts-sheet"], ["nav-settings", "settings"]])
    assert.match(html, new RegExp(`id="${id}"[^>]*aria-expanded="false"[^>]*aria-controls="${controls}"`), id);
  // משוב: המודל מכסה את הכפתור, אז אין toggle באותו כפתור — אבל aria-expanded מתעדכן
  assert.match(more, /fbReturnFocus\?\.setAttribute\?\.\("aria-expanded", true\)/);
  assert.match(more, /fbReturnFocus\?\.setAttribute\?\.\("aria-expanded", false\)/);
  // צ'יפי Closest פותחים מודל/מסך מלא שמכסה אותם
  assert.match(ideas2, /data-i2="\$\{k\}" aria-haspopup="dialog"/);
  assert.match(ideas3, /data-i3="\$\{k\}" aria-haspopup="dialog"/);
  // מקטעי הגדרות: details/summary — toggle מובנה עם מקלדת
  assert.match(html, /<details class="group" open>\s*<summary>/);
});
