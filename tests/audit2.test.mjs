// טסטי רגרסיה לביקורת החוזרת (A2): שחזור לפני תיקון, הוכחה אחריו.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const app = await readFile(new URL("../app.js", import.meta.url), "utf8");
const extractFn = (name, sandbox) => {
  const start = app.indexOf(`function ${name}(`);
  assert.notEqual(start, -1, `${name} not found`);
  return vm.runInNewContext(`${app.slice(start, app.indexOf("\n}\n", start) + 3)}\n${name};`, sandbox);
};

test("A2-01 no inline script in any page (CSP blocks it)", async () => {
  for (const f of ["index.html", "privacy.html", "admin.html"]) {
    const html = await readFile(new URL("../" + f, import.meta.url), "utf8");
    assert.doesNotMatch(html, /<script(?![^>]*\bsrc=)[^>]*>/, f);
  }
  const privacy = await readFile(new URL("../privacy.html", import.meta.url), "utf8");
  assert.match(privacy, /src="privacy\.js"/);
});

test("A2-02 approaching alert fires once over 10 ticks, not every second", () => {
  let shown = 0;
  const p = { hex: "abc123", hot: true, suspect: false, t0: Date.now(), alerted: 0, km: 30, cpaT: 150, cpaKm: 2, kmh: 800, gsKnown: true, motionKnown: true, cats: ["wide"] };
  const sandbox = {
    planes: new Map([["abc123", p]]), S: { lead: 3, near: 5, me: [32, 34.8], alerts: ["wide"] }, DEMO: false,
    CATS: [{ id: "wide" }, { id: "over" }],
    alertCooldown: () => 20 * 60000,
    alertDecision: () => "soon",
    loadPhoto: () => {}, showAlert: () => shown++, t: k => k, mins: () => "x"
  };
  const check = extractFn("checkAlerts", sandbox);
  for (let i = 0; i < 10; i++) check();
  assert.equal(shown, 1);
});

test("A2-06 no location: no alerts at all", () => {
  let shown = 0;
  const p = { hex: "abc123", hot: true, suspect: false, t0: Date.now(), alerted: 0, km: 1, cpaT: 10, cpaKm: 0, kmh: 800, gsKnown: true, motionKnown: true, cats: ["wide"] };
  const sandbox = {
    planes: new Map([["abc123", p]]), S: { lead: 3, near: 5, me: null, alerts: ["wide"] }, DEMO: false,
    CATS: [{ id: "wide" }, { id: "over" }], alertCooldown: () => 0,
    alertDecision: () => "soon", loadPhoto: () => {}, showAlert: () => shown++, t: k => k, mins: () => "x"
  };
  extractFn("checkAlerts", sandbox)();
  assert.equal(shown, 0);
});

test("A2-13 trail gradient is mirrored in RTL", async () => {
  const css = await readFile(new URL("../style.css", import.meta.url), "utf8");
  assert.match(css, /\[dir=rtl\] \.trailkey \.grad\{background:linear-gradient\(-90deg/);
});

test("every shipped JS file parses (CI syntax gate, locally too)", async () => {
  const { readdir } = await import("node:fs/promises");
  const files = ["app.js", "cats.js", "data.js", "lang.js", "config.js", "changelog.js", "privacy.js", "admin.js", "sw.js"];
  for (const d of ["lib", "api", "worker/src", "scripts"]) {
    for (const f of await readdir(new URL("../" + d, import.meta.url))) if (/\.m?js$/.test(f)) files.push(d + "/" + f);
  }
  for (const f of files) {
    const code = await readFile(new URL("../" + f, import.meta.url), "utf8");
    assert.doesNotThrow(() => new vm.Script(code, { filename: f }), f);
  }
});
