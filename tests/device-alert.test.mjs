// התראה אמיתית חייבת להגיע גם כהתראת מכשיר כשהאפליקציה פתוחה וגלויה,
// לא רק כבאנר בתוך האפליקציה (דיווח Shiran, 2026-12-19).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const app = await readFile(new URL("../app.js", import.meta.url), "utf8");
const extractFn = (name, sandbox) => {
  const start = name === "showAlert" ? app.indexOf("let alertOver") : app.indexOf(`function ${name}(`);
  assert.notEqual(start, -1, `${name} not found`);
  const end = name === "showAlert" ? app.indexOf("// פוקוס חוזר", start) : app.indexOf("\n}\n", start) + 3;
  return vm.runInNewContext(`${app.slice(start, end)}\n${name};`, sandbox);
};

test("visible app: real alert also fires a device notification, not only a banner", async () => {
  const notes = [];
  let existing = [];
  const alertsEl = { children: [], prepend() {}, lastChild: { remove() {} } };
  const sandbox = {
    document: {
      hidden: false, // האפליקציה פתוחה וגלויה
      createElement: () => ({ className: "", dataset: {}, innerHTML: "", contains: () => false, remove() {} })
    },
    $: () => alertsEl,
    esc: s => s, t: k => k,
    alertShape: () => "jet", shapeFor: () => "<path/>", planeShape: () => "<path/>", dir: () => "north", alertWording: () => "plane", lookLine: () => "",
    ctxOf: () => ({}), alertCtxByHex: new Map(), OVER_KM: 3,
    saveRecent: () => {}, beep: () => {}, speak: () => {}, armTop: () => 0, classOn: () => false,
    DEMO: false, S: { pushOff: false }, canNotify: () => true,
    EXTRA: new Map(),
    pushNote: (p) => ["title", { body: "b", tag: p.hex, renotify: true, vibrate: [300, 150, 300], data: {} }],
    swReg: { showNotification: (title, opts) => notes.push([title, opts]), getNotifications: async () => existing },
    setTimeout: () => 0
  };
  const showAlert = extractFn("showAlert", sandbox);
  showAlert({ hex: "abc123", km: 1 }, { id: "over", icon: "✈" }, "now", false, "over");
  await new Promise(r => setImmediate(r));
  assert.equal(notes.length, 1, "device notification must fire while the app is visible");
  assert.equal(notes[0][1].tag, "abc123");
  assert.equal(notes[0][1].renotify, true);
  // אותו שלב כבר הגיע בפוש מהשרת: מחליפים בשקט, בלי רטט שני
  existing = [{ data: { st: "over" }, timestamp: Date.now() - 20000 }];
  showAlert({ hex: "abc123", km: 1 }, { id: "over", icon: "✈" }, "now", false, "over");
  await new Promise(r => setImmediate(r));
  assert.equal(notes.length, 2);
  assert.equal(notes[1][1].renotify, false);
  assert.equal(notes[1][1].silent, true);
  assert.equal(notes[1][1].vibrate, undefined);
});

test("local device notification renotifies and vibrates like server push", () => {
  const start = app.indexOf("function pushNote(");
  const body = app.slice(start, app.indexOf("\n}\n", start));
  assert.match(body, /renotify: true/);
  assert.match(body, /vibrate: globalThis\.skyVib\?\.\[p\.sos \? "sos" : cat\.id\] \|\| \[300, 150, 300\]/); // רטט לפי סוג (166)
});

test("manual phone-notification opt-out is respected while visible", () => {
  const notes = [];
  const sandbox = {
    document: { hidden: false, createElement: () => ({ className: "", dataset: {}, innerHTML: "", contains: () => false, remove() {} }) },
    $: () => ({ children: [], prepend() {}, lastChild: { remove() {} } }),
    esc: s => s, t: k => k, alertShape: () => "jet", shapeFor: () => "<path/>", planeShape: () => "<path/>", dir: () => "north", alertWording: () => "plane", lookLine: () => "",
    ctxOf: () => ({}), alertCtxByHex: new Map(), OVER_KM: 3, saveRecent: () => {}, beep: () => {}, speak: () => {}, armTop: () => 0, classOn: () => false,
    DEMO: false, S: { pushOff: true }, canNotify: () => true, EXTRA: new Map(),
    pushNote: () => ["t", {}], swReg: { showNotification: () => notes.push(1) }, setTimeout: () => 0
  };
  extractFn("showAlert", sandbox)({ hex: "abc123", km: 1 }, { id: "over", icon: "x" }, "now", false);
  assert.equal(notes.length, 0);
});
