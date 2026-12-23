// 2.47.1: נתוני ה-fallback נספרו פעמיים (צילום מהטלפון 22.12: "הנתונים מלפני 71 שניות", 0 מטוסים ליד מטוסים דהויים), ומסך צפוף
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { planesCached, clearPlanesCache } from "../lib/flights.mjs";
const read = f => readFileSync(new URL("../" + f, import.meta.url), "utf8");
const okRes = j => ({ ok: true, status: 200, headers: { get: () => null }, json: async () => j });
const failRes = s => ({ ok: false, status: s, headers: { get: () => null }, json: async () => ({}) });

test("fallback data age is counted once: in age, not also in seen_pos", async () => {
  clearPlanesCache();
  const now = Date.now();
  const fetcher = async url => String(url).includes("fallback.example")
    ? okRes({ ac: [{ hex: "abc123", lat: 32, lon: 34.8, seen_pos: 2 }], sources: ["adsb.fi"], failed: [], now: now - 40000, calls: 1, fiCalls: 1, lolCalls: 0 })
    : failRes(403);
  const d = await planesCached(31.9, 34.8, { fetcher, sources: ["adsb.fi"], fallback: "https://fallback.example/api/planes", now });
  assert.equal(d.via, "fallback");
  assert.ok(d.age >= 39 && d.age <= 42, "age " + d.age);
  assert.equal(d.ac[0].seen_pos, 2, "seen_pos untouched, so seen_pos + age = real age");
  // פגיעת מטמון: הגיל ממשיך מגיל הנתון, לא מתאפס לזמן המשיכה
  const hit = await planesCached(31.9, 34.8, { fetcher, sources: ["adsb.fi"], fallback: "https://fallback.example/api/planes", now: now + 3000 });
  assert.equal(hit.cached, true);
  assert.ok(hit.age >= 42 && hit.age <= 45, "cached age " + hit.age);
  clearPlanesCache();
});

test("old data is kept for less time: Vercel CDN and the worker cache count the age", () => {
  assert.match(read("api/planes.mjs"), /"CDN-Cache-Control": `max-age=\$\{Math\.max\(1, 30 - \(Number\(data\.age\) \|\| 0\)\)\}`/);
  assert.match(read("lib/api.mjs"), /ttl: data\.stale \? 0 : Math\.max\(5, Math\.min\(25, 30 - \(data\.age \|\| 0\)\)\)/);
});

test("when all data is old the counter counts the planes on the map, not 0", () => {
  const app = read("app.js");
  assert.match(app, /if \(p\.km <= 90\) p\.stale \? m\+\+ : n\+\+;/);
  assert.match(app, /n \|\|= Date\.now\(\) - lastDataAt > 3e4 \? m : 0;/);
});

test("layout: labels avoid your dot and the airport pin, alerts sit under the top bar, compact status and alerts", () => {
  assert.match(read("app.js"), /querySelectorAll\("\.hud,\.alerts,\.zoomctl,\.areanote,\.me,\.u8-apt"\)/);
  const css = read("ui8.css"), js = read("ui8.js");
  assert.match(css, /\.alerts\{top:calc\(var\(--u8top,calc\(118px \+ var\(--st\)\)\) \+ 8px\)\}/);
  assert.match(js, /setProperty\("--u8top", b \+ "px"\)/);
  assert.match(css, /body\.zlow \.u8-apt\{display:none\}/);
  assert.match(css, /html\.u8 #status\{white-space:nowrap;overflow:hidden;text-overflow:ellipsis/);
  assert.match(css, /html\.u8 #update-bar\{flex-wrap:nowrap/);
});

test("review 23.12, finding 1: public /health marks a real fault, and live-check turns red on it", async () => {
  const { runChecks } = await import("../scripts/live-check.mjs");
  const make = body => async url => String(url).endsWith("/health")
    ? { status: 503, ok: false, headers: { get: () => null }, json: async () => body, text: async () => JSON.stringify(body) }
    : { status: 200, ok: true, headers: { get: () => null }, json: async () => ({ ac: [], sources: ["adsb.fi"], ok: true, name: "sky-above-api" }), text: async () => "{}" };
  const red = await runChecks("https://x.test", { fetcher: make({ ok: false, degraded: true, fault: true, service: "sky-above" }), retry: false });
  assert.equal(typeof red.health, "string", "a real fault is red, not a warning");
  const old = await runChecks("https://x.test", { fetcher: make({ ok: false, degraded: true, service: "sky-above" }), retry: false });
  assert.equal(typeof old.health, "string", "a server without the fault bit: not ok stays red");
  const paused = await runChecks("https://x.test", { fetcher: make({ ok: false, degraded: true, fault: false, service: "sky-above" }), retry: false });
  assert.deepEqual(paused.health, { warn: "degraded (details in /admin/health)" });
  assert.match(read("worker/src/index.js"), /const fault = !h\.ok && \(h\.lastRunAgeSec == null \|\| h\.lastRunAgeSec > 300 \|\| h\.failStreak >= 5 \|\| h\.scanState === "stopped" \|\| h\.pushState === "auth-fault" \|\| h\.via\?\.fiPath === "down"\);/);
});

test("review 23.12, finding 5: a cell cache hit stops being fresh by total age (at least 5 s)", async () => {
  clearPlanesCache();
  const now = Date.now(); let calls = 0;
  const fetcher = async url => String(url).includes("fallback.example")
    ? (calls++, okRes({ ac: [{ hex: "abc123", lat: 32, lon: 34.8, seen_pos: 1 }], sources: ["adsb.fi"], failed: [], now: now - 20000, calls: 1, fiCalls: 1, lolCalls: 0 }))
    : failRes(403);
  const o = t => ({ fetcher, sources: ["adsb.fi"], fallback: "https://fallback.example/api/planes", now: now + t });
  await planesCached(32.5, 34.9, o(0));
  assert.equal((await planesCached(32.5, 34.9, o(4000))).cached, true, "20 s old data stays 5 s");
  assert.notEqual((await planesCached(32.5, 34.9, o(25000))).cached, true, "not the full 25 s");
  clearPlanesCache();
});

test("review 23.12, findings 2-4: hidden alerts wait and speak the time left; direction line not clamped; selected plane below the real top bar", () => {
  const app = read("app.js"), css = read("ui8.css"), js = read("ui8.js");
  assert.match(app, /st\.cap=Math\.min\(st\.cap\+now-st\.last,st\.born\+6e5\)/);
  assert.match(app, /Date\.now\(\) - t0 > 6e5/);
  assert.match(app, /if \(z && l < -60\) return;/);
  assert.match(app, /speak\(p, s \? t\("in", \{ t: mins\(l\) \}\) : t\("now"\), s, \{ \.\.\.g, cpaT: l \}, loc\)/);
  assert.match(css, /html\.u8 \.alert-txt\{display:block;-webkit-line-clamp:unset;max-height:none/);
  assert.match(js, /map\.panBy\(\[pt\.x - cx, pt\.y - \(hudBot\(\) \+ sheetTopY\(\)\) \/ 2\], opts\)/);
  assert.match(js, /paddingTopLeft: \[50, hudBot\(\) \+ 10\]/);
  assert.match(js, /self\.skyHudBot = hudBot;/);
  assert.match(app, /map\.panBy\(\[0, pt\.y - \(\(self\.skyHudBot\?\.\(\) \|\| 80\) \+ sheetTopY\(\)\) \/ 2\]/);
  assert.doesNotMatch(css, /-webkit-line-clamp:2;max-height:2\.6em/);
});
