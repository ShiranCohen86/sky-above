// טסטים להיסטוריית מסלול מ-OpenSky ולמיזוג עקבות בלקוח.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import { parseTrack, validHex, track } from "../lib/track.mjs";

test("parseTrack keeps airborne points, downsamples and keeps the last point", () => {
  const path = [];
  for (let i = 0; i < 900; i++) path.push([1000 + i, 32 + i * .001, 34.8, i * 10, 90, i < 5]);
  const t = parseTrack({ icao24: "abc123", callsign: "ELY100 ", startTime: 1000, endTime: 1899, path });
  assert.equal(t.hex, "abc123");
  assert.equal(t.callsign, "ELY100");
  assert.ok(t.points.length <= 401);
  assert.equal(t.points[0][3], 1005); // נקודות קרקע נזרקו
  assert.equal(t.points[t.points.length - 1][3], 1899);
  assert.equal(parseTrack({ path: [[1, 32, 34, 0, 0, true]] }), null);
  assert.equal(parseTrack(null), null);
  assert.equal(validHex("abc123"), true);
  assert.equal(validHex("d0"), false);
});

test("track returns null on 404/429 instead of throwing", async () => {
  const fetcher = async () => ({ status: 404, ok: false });
  assert.equal(await track("def456", fetcher), null);
});

test("mergeTrail and routeProgress on the client", async () => {
  const app = (await readFile(new URL("../app.js", import.meta.url), "utf8")) + "\n" + (await readFile(new URL("../more.js", import.meta.url), "utf8"));
const kyAt = lat => 111.13292 - 0.55982 * Math.cos(2 * lat * Math.PI / 180) + 0.00117 * Math.cos(4 * lat * Math.PI / 180);
const kxAt = lat => Math.max(5, 111.32 * Math.cos(lat * Math.PI / 180));
  const extractFn = (name, sandbox = {}) => {
    const start = app.indexOf(`function ${name}(`);
    assert.notEqual(start, -1, name);
    return vm.runInNewContext(`${app.slice(start, app.indexOf("\n}\n", start) + 3)}\n${name};`, sandbox);
  };
  const mergeTrail = extractFn("mergeTrail", { kyAt, kxAt });
  const hist = [[32, 34.8, 100, 1], [32.1, 34.8, 200, 2]];
  assert.equal(mergeTrail(hist, [[32.1, 34.8, 200], [32.3, 34.8, 300]]).length, 3);
  assert.equal(mergeTrail(null, hist).length, 2);
  const distKm = extractFn("distKm", { dlon: (a, b) => ((a - b + 540) % 360) - 180, kyAt, kxAt });
  const routeProgress = extractFn("routeProgress", { distKm });
  const pr = routeProgress([32, 34.8], [33, 34.8], [32.5, 34.8], 500);
  assert.equal(pr.pct, 50);
  assert.ok(Math.abs(pr.leftKm - 55.5) < 1);
  assert.ok(pr.etaSec > 300 && pr.etaSec < 500);
});
