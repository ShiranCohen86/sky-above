// 2.56.2: מפה אפורה אצל שירן (28.12.2026, צילומי מכשיר) — אריחים לא נטענו.
// שורשים: (1) מארחי אריחים היו ב-img-src אבל לא ב-connect-src, ו-fetch
// מה-service worker כפוף ל-CSP שלו; (2) await cache.put לפני החזרת האריח,
// ותשובת opaque מנופחת למכסה הפילה את השמירה ואיתה את האריח עצמו;
// (3) שגיאת אריח אחת החליפה שכבה ל-street ושמרה אותה כבחירת משתמש.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const read = f => readFile(new URL("../" + f, import.meta.url), "utf8");

test("tile hosts are allowed in connect-src, not only img-src", async () => {
  const h = await read("_headers");
  const csp = h.match(/Content-Security-Policy: ([^\n]+)/)[1];
  const connect = csp.split(";").map(s => s.trim()).find(s => s.startsWith("connect-src"));
  for (const host of ["https://server.arcgisonline.com", "https://static-map-tiles-api.arcgis.com", "https://ibasemaps-api.arcgis.com"])
    assert.ok(connect.includes(host), `connect-src missing ${host} — SW tile fetch would be CSP-blocked`);
});

test("SW tile cache never blocks or fails the tile response", async () => {
  const sw = await read("sw.js");
  assert.match(sw, /mode: "cors"/, "CORS first: a normal response, no opaque quota padding");
  assert.match(sw, /e\.waitUntil\(\(async \(\) => \{ try \{[\s\S]*?await c\.put\(e\.request, copy\);[\s\S]*?\} catch \{\} \}\)\(\)\)/,
    "cache put runs in background with its own try/catch");
  assert.ok(!/await c\.put\(e\.request, r\.clone\(\)\)/.test(sw), "old blocking put is gone");
  assert.match(sw, /tiles\.length > 160/, "tile cache cap is low, not 400 opaque tiles");
  assert.match(sw, /arcgis\|openstreetmap\|opentopomap[\s\S]{0,300}st\.delete\(k\)/,
    "activate purges old padded tiles once");
});

test("one tile error does not switch or persist the layer", async () => {
  const app = await read("app.js");
  assert.match(app, /function setLayer\(id, persist = true\)/);
  assert.match(app, /loaded \? 8 : 4/, "fallback only after several failures");
  assert.match(app, /base\.on\("tileload", \(\) => \{ loaded = true; fails = 0; mapDown = false; \}\)/, "a loaded tile cancels fallback");
  assert.match(app, /setLayer\(next, false\)/, "auto fallback is temporary, not saved");
  assert.match(app, /if \(persist\) \{ S\.layer = id; save\(\); autoTried\.clear\(\); \}/);
  assert.ok(!/tileerror.*setLayer\("street"\)/.test(app), "old single-error street switch is gone");
});

test("credit line is compact, links do not force 48px rows", async () => {
  const css = await read("ui8.css");
  assert.match(css, /\.credit a\{[^}]*min-height:48px/);
  assert.match(css, /\.credit\{[^}]*font-size:var\(--fs-1\)/);
});
