// 2.34.0: החלטות הבעלים 49, 53, 72, 81/115, 134, 149, 159
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { pick } from "../lib/alerts.mjs";
import { inQuiet, quietHours } from "../lib/pushhub.mjs";

const read = f => readFile(new URL("../" + f, import.meta.url), "utf8");
const ME = [32.0853, 34.7818];
const inbound = over => ({ hex: "abc123", flight: "ELY517", t: "B738", lat: ME[0] + 0.2, lon: ME[1], track: 180, gs: 400, alt_baro: 10000, seen_pos: 1, ...over });
const sub = (alerts, over) => ({ lat: ME[0], lon: ME[1], lead: 3, near: 5, alerts, lang: "he", ...over });

test("53: in quiet hours the server sends only SOS and followed flights", () => {
  assert.equal(pick(sub(["narrow"], { quietNow: true }), [inbound()], () => 0).length, 0, "regular plane silent");
  assert.equal(pick(sub(["narrow"]), [inbound()], () => 0).length, 1, "outside quiet hours it alerts");
  assert.equal(pick(sub(["narrow"], { quietNow: true, flights: ["ELY517"] }), [inbound()], () => 0).length, 1, "followed flight passes");
  assert.equal(pick(sub(["sos"], { quietNow: true }), [inbound({ squawk: "7700" })], () => 0).length, 1, "SOS passes");
});

test("159: quiet hours are configurable, wrap midnight, and equal hours mean off", () => {
  const at = h => Date.UTC(2026, 11, 20, h - 2); // Asia/Jerusalem = UTC+2
  const s = { zone: "Asia/Jerusalem" };
  assert.deepEqual(quietHours({}), [23, 7], "default 23:00-07:00");
  assert.deepEqual(quietHours({ quietFrom: 99, quietTo: -1 }), [23, 7], "bad values fall back");
  assert.equal(inQuiet(s, at(23)), true); assert.equal(inQuiet(s, at(6)), true); assert.equal(inQuiet(s, at(12)), false);
  assert.equal(inQuiet({ ...s, quietFrom: 13, quietTo: 15 }, at(14)), true);
  assert.equal(inQuiet({ ...s, quietFrom: 13, quietTo: 15 }, at(23)), false);
  assert.equal(inQuiet({ ...s, quietFrom: 5, quietTo: 5 }, at(5)), false);
  assert.equal(inQuiet({ ...s, quiet: false }, at(23)), false);
});

test("159: client sends and keeps quiet hours, settings have from/until pickers", async () => {
  const app = await read("app.js"), html = await read("index.html"), hub = await read("lib/pushhub.mjs");
  assert.match(app, /quietFrom: S\.quietFrom, quietTo: S\.quietTo/);
  assert.match(app, /quietFrom: 23, quietTo: 7/);
  assert.match(html, /id="qf"/); assert.match(html, /id="qt"/);
  assert.match(hub, /quietFrom/);
  assert.match(app, /quietNow && !p\.followed && !\(p\.sos && S\.alerts\.includes\("sos"\)\)/);
});

test("49: a turning plane says it may pass near you, server and client", async () => {
  const near = { lat: ME[0] + 0.05, lon: ME[1] + 0.01 };
  const turn = pick(sub(["narrow"]), [inbound({ ...near, track_rate: 0.5 })], () => 0);
  const straight = pick(sub(["narrow"]), [inbound(near)], () => 0);
  assert.match(turn[0].payload.title + turn[0].payload.body, /עשוי לעבור לידך/);
  assert.doesNotMatch(straight[0].payload.title + straight[0].payload.body, /עשוי לעבור/);
  const app = await read("app.js");
  assert.match(app, /pnMayIn: "\{call\} עשוי לעבור לידך \{when\}"/);
  assert.match(app, /pnMayIn: "\{call\} may pass near you \{when\}"/);
  assert.equal((app.match(/Math\.abs\(p\.rateNow \?\? p\.rate \?\? 0\) > \.3 \? "pnMayIn"/g) || []).length, 2, "push and voice");
});

test("81/115: Rubik is served locally, no Google Fonts", async () => {
  for (const f of ["index.html", "admin.html", "_headers"]) assert.doesNotMatch(await read(f), /fonts\.(googleapis|gstatic)/, f);
  const css = await read("fonts/rubik.css");
  for (const w of [400, 500, 700]) for (const s of ["hebrew", "latin"]) {
    assert.ok(existsSync(new URL(`../fonts/rubik-${s}-${w}-normal.woff2`, import.meta.url)), `${s} ${w}`);
    assert.match(css, new RegExp(`rubik-${s}-${w}-normal\\.woff2`));
  }
  assert.ok(existsSync(new URL("../fonts/OFL.txt", import.meta.url)), "license kept");
  assert.match(await read("sw.js"), /fonts\/rubik\.css/);
});

test("72, 134, 149: backup warning, darker plane outline, admin link only on admin device", async () => {
  const priv = await read("privacy.js") + await read("privacy-card.js"), admin = await read("admin.html"), adminJs = await read("admin.js");
  assert.match(priv, /מוצפן בסיסמת המנהל/); assert.match(priv, /encrypted with the admin password/); assert.match(admin, /מוצפן בסיסמת המנהל/);
  assert.match(await read("style.css"), /\.ac svg path,\.ac svg \.eng\{fill:var\(--c\);stroke:var\(--ol-a90\);stroke-width:1\.05/);
  assert.match(await read("index.html"), /<span id="adm" hidden>/);
  assert.match(await read("ideas5.js"), /\$\("adm"\)\.hidden = !store\.get\("sky-admin-dev", 0\)/);
  assert.match(adminJs, /localStorage\.setItem\("sky-admin-dev", "1"\)/);
});
