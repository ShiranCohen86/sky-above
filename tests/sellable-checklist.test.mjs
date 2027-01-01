import "./open-sources.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { planes } from "../lib/flights.mjs";
import { backup, restore, restorePre } from "../lib/pushhub.mjs";
import { addAdminSub, hasAdminSub } from "../lib/triage.mjs";
import { opsSettings } from "../lib/adminops.mjs";
import { simExitCode } from "../scripts/user-sim-exit.mjs";

const read = p => readFileSync(new URL("../" + p, import.meta.url), "utf8");

test("toast: no server code, one retry button; map fallback after load", () => {
  const app = read("app.js");
  assert.doesNotMatch(app, /note\(t\("noData"\)\+/);
  assert.doesNotMatch(app, /id="demo-btn"/);
  assert.match(app, /fails = 0/);
  assert.match(app, /loaded \? 8 : 4/);
});

test("update never auto-reloads a visible app; dismiss snoozes", () => {
  const app = read("app.js");
  assert.match(app, /updSnooze/);
  assert.doesNotMatch(app, /!uiBusy\(\) && !document\.hidden\) reloadOnceFor/);
  assert.match(app, /appinstalled/);
});

test("srcStats: per-source count, unique hexes, freshness", async () => {
  const mk = (hex, seen) => ({ hex, lat: 32.1, lon: 34.9, alt_baro: 10000, gs: 400, track: 90, seen_pos: seen, type: "adsb_icao" });
  const fetcher = async url => ({ ok: true, json: async () => ({ ac: String(url).includes("adsb.fi") ? [mk("aaa111", 1), mk("bbb222", 3)] : [mk("aaa111", 2), mk("ccc333", 4)] }) });
  const r = await planes(32.07, 34.88, { fetcher, sources: ["adsb.fi", "adsb.lol"] });
  assert.equal(r.srcStats["adsb.fi"].ac, 2);
  assert.equal(r.srcStats["adsb.fi"].unique, 1);
  assert.equal(r.srcStats["adsb.lol"].unique, 1);
  assert.ok(Number.isFinite(r.srcStats["adsb.fi"].medSeen));
});

test("terms page exists HE/EN, linked, clarity excluded", () => {
  assert.match(read("terms.js"), /לא לניווט/);
  assert.match(read("terms.js"), /Not for navigation/);
  assert.match(read("index.html"), /terms\.html/);
  assert.match(read("clarity.js"), /admin\|privacy\|terms/);
  assert.match(read("clarity.js"), /visibilitychange/);
});

test("admin fingerprint button not gated on localStorage flag; restore-pre wired", () => {
  assert.doesNotMatch(read("admin.js"), /finger"\)\.hidden = !\(canFinger &&/);
  assert.match(read("worker/src/index.js"), /restore-pre/);
  assert.match(read("admin.html"), /restore-pre/);
});

test("phone-390 QA gate fails on layout overflow/small-target", () => {
  assert.match(read("scripts/user-sim.mjs"), /"phone-390"/);
  assert.match(read(".github/workflows/user-sim.yml"), /phone-390/);
  assert.equal(simExitCode([{ device: "phone-390", steps: [{ status: "ok", issues: [{ kind: "overflow" }] }], errors: [] }]), 1);
  assert.equal(simExitCode([{ device: "desktop-chrome", steps: [{ status: "ok", issues: [{ kind: "overflow" }] }], errors: [] }]), 0);
});

test("backup carries ops+adminSubs; restore-pre returns prior state once", async () => {
  const mk = () => { const m = new Map(); return { m, get: async k => m.get(k), put: async (k, v) => m.set(k, v),
    delete: async k => m.delete(k), list: async ({ prefix }) => new Map([...m].filter(([k]) => k.startsWith(prefix))) }; };
  const a = mk(), b = mk();
  await a.put("ops:settings", { pushOn: false, notify: { feedback: "off", fault: "daily" } });
  const ep = "https://fcm.googleapis.com/fcm/send/abc";
  assert.equal((await addAdminSub(a, { endpoint: ep, keys: { p256dh: "B" + "A".repeat(86), auth: "A".repeat(22) } })).ok, true);
  const bk = await backup(a);
  const r = await restore(b, bk);
  assert.equal(r.adminSubs, 1);
  assert.equal(await hasAdminSub(b, ep), true);
  assert.equal((await opsSettings(b)).pushOn, false);
  assert.equal((await opsSettings(b)).notify.feedback, "off");
  // crafted cap: 20 adminSubs -> at most 5 total
  const c = mk();
  await restore(c, { ...bk, adminSubs: Array.from({ length: 20 }, (_, i) => ({ endpoint: ep + i, keys: bk.adminSubs[0].keys })) });
  assert.ok((await c.list({ prefix: "adminsub:" })).size <= 5);
  // restore-pre: one-shot, no toggle
  const pre = await restorePre(b);
  assert.equal(pre.ok, true);
  assert.equal((await restorePre(b)).error, "no preRestore");
});
