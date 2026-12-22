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
  const hit = await planesCached(31.9, 34.8, { fetcher, sources: ["adsb.fi"], fallback: "https://fallback.example/api/planes", now: now + 10000 });
  assert.equal(hit.cached, true);
  assert.ok(hit.age >= 49 && hit.age <= 52, "cached age " + hit.age);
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
