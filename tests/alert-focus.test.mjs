// כניסה מהתראה: push/באנר/היסטוריה בוחרים את המטוס ומציגים את מצב ההתראה.
// הרצה: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import { pick } from "../lib/alerts.mjs";

const app = (await readFile(new URL("../app.js", import.meta.url), "utf8")) + "\n" + (await readFile(new URL("../more.js", import.meta.url), "utf8"));
const sw = await readFile(new URL("../sw.js", import.meta.url), "utf8");
function extractFn(name, sandbox, prelude = "") {
  const start = app.indexOf(`function ${name}(`);
  assert.notEqual(start, -1, `${name} not found`);
  const end = app.indexOf("\n}\n", start) + 3;
  return vm.runInNewContext(`${prelude}\n${app.slice(start, end)}\n${name};`, sandbox);
}

test("server push payload carries the alert context for the sheet", () => {
  const sub = { lat: 32.08, lon: 34.78, alerts: ["wide"], lead: 3, near: 5, lang: "en" };
  const list = [{ hex: "abc123", flight: "ELY001", r: "4X-EDA", t: "B789", desc: "BOEING 787-9",
    lat: 32.28, lon: 34.78, alt_baro: 10000, gs: 400, track: 180, seen_pos: 0 }];
  const out = pick(sub, list, () => 0, 1_700_000_000_000);
  assert.equal(out.length, 1);
  const ctx = out[0].payload.ctx;
  assert.equal(ctx.hex, "abc123");
  assert.equal(ctx.cat, "wide");
  assert.equal(ctx.at, 1_700_000_000_000);
  assert.ok(ctx.km > 15 && ctx.cpaKm <= 5, JSON.stringify(ctx));
});

test("notification click focuses an open app with hex+ctx, else opens ?focus=", async () => {
  const handlers = {}; let posted = null, opened = null, focused = false;
  const client = { postMessage: m => { posted = m; }, focus: async () => { focused = true; } };
  const admin = { url: "https://example.com/admin.html", postMessage: () => { throw new Error("admin got the plane"); }, focus: async () => { throw new Error("admin focused"); } };
  let clients = [admin, client]; // דף המנהל פתוח לפני האפליקציה: ההקשה פותחת את האפליקציה (ממצא 92)
  const self = { addEventListener: (n, f) => { handlers[n] = f; },
    registration: { scope: "https://example.com/", showNotification: async () => {} },
    skipWaiting: async () => {},
    clients: { claim: async () => {}, matchAll: async () => clients, openWindow: async u => { opened = u; } } };
  vm.runInNewContext(sw, { self, caches: { open: async () => ({ match: async () => null, put: async () => {} }), keys: async () => [], delete: async () => true },
    location: { origin: "https://example.com" }, fetch: async () => ({ ok: true }), URL, console, Response });
  const ctx = { hex: "abc123", cat: "wide", km: 22, cpaKm: 3 };
  let wait; handlers.notificationclick({ notification: { close() {}, data: { hex: "abc123", ctx } }, waitUntil: p => { wait = p; } });
  await wait;
  assert.equal(focused, true);
  assert.deepEqual({ ...posted, ctx: { ...posted.ctx } }, { hex: "abc123", ctx });
  clients = [];
  handlers.notificationclick({ notification: { close() {}, data: { hex: "abc123", ctx } }, waitUntil: p => { wait = p; } });
  await wait;
  assert.equal(opened, "./?focus=abc123");
});

test("alert status explains why, live distance and pass; gone plane keeps last details", () => {
  const sandbox = {
    alertCtx: { hex: "abc123", cat: "wide", at: Date.now(), km: 22, cpaKm: 3, bearing: 0 },
    picked: "abc123", CATS: [{ id: "wide", name: "רחב", en: "Wide" }], S: { lang: "en", near: 5 },
    t: (k, v = {}) => k + JSON.stringify(v), catName: c => c.en, esc: s => s, mins: s => "2m", dir: () => "north"
  };
  sandbox.catById = id => sandbox.CATS.find(c => c.id === id); sandbox.nearFor = () => 5;
  sandbox.lookLine = p => p.km >= 2 ? sandbox.t("look", { d: "north" }) : "";
  const html = extractFn("alertStatusHtml", sandbox);
  const live = html({ km: 12.34, cpaT: 120, cpaKm: 3.2, bearing: 0 });
  assert.match(live, /alertWhy/); assert.match(live, /alertCat.*Wide/);
  assert.match(live, /alertNow.*12\.3/); assert.match(live, /alertPass/); assert.match(live, /look/);
  const gone = html(null);
  assert.match(gone, /alertGone/); assert.match(gone, /alertLast.*22/);
});

test("pending focus picks the plane when data arrives, and opens an honest sheet after timeout", () => {
  const pickedCalls = [];
  const sandbox = { planes: new Map(), enrich: p => { p.km = 5; }, pick: (hex, ctx) => pickedCalls.push([hex, ctx, sandbox.planes.get(hex)?.km]) };
  const retry = extractFn("retryFocus", sandbox, "let pendingFocus = { hex: 'abc123', ctx: { hex: 'abc123' }, until: Date.now() + 30000 };");
  retry(); assert.deepEqual(pickedCalls, []); // עוד אין נתונים: מחכים, לא מוותרים מיד
  sandbox.planes.set("abc123", {});
  // pendingFocus נסגר בתוך ההקשר; קריאה שנייה אחרי שהמטוס הגיע
  retry();
  assert.equal(pickedCalls.length, 1);
  assert.equal(pickedCalls[0][0], "abc123");
  assert.equal(pickedCalls[0][2], 5, "the distance is known before the card is drawn");
  assert.match(app, /pendingFocus = \{ hex, ctx: c, until: Date\.now\(\) \+ 30000 \}/);
  assert.match(app, /if \(ctx\) pick\(hex, ctx\);/); // timeout מהתראה: גיליון כן, לא מסך ריק
  assert.match(app, /else note\(t\("focusGone"\)/); // קישור ששותף בלי התראה: הודעה, לא "למה קיבלת התראה"
});

test("banner and recent-history clicks select the plane with its alert context", () => {
  assert.match(app, /pick\(b\.dataset\.hex, alertCtxByHex\.get\(b\.dataset\.hex\)\)/);
  assert.match(app, /pick\(b\.dataset\.hex, r \? \{ \.\.\.r \} : alertCtxByHex\.get\(b\.dataset\.hex\)\)/);
  assert.match(app, /enterFromAlert\(e\.data\.hex, e\.data\.ctx\)/);
  assert.doesNotMatch(app, /class="ring"/); // בלי עיגול סביב המטוס
});
