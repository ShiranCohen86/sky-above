// חיזוי מסלול מתעקם: קצב פנייה דועך x0.94, משותף ללקוח ולשרת (cats.js)
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import { cleanRecord, bestReport } from "../lib/flights.mjs";
import { plane } from "../lib/alerts.mjs";

globalThis.window ??= globalThis;
await import("../cats.js");
const { pathOf, cpaOf } = globalThis;
const app = await readFile(new URL("../app.js", import.meta.url), "utf8");
const more = await readFile(new URL("../more.js", import.meta.url), "utf8");
const alerts = await readFile(new URL("../lib/alerts.mjs", import.meta.url), "utf8");
const ME = [32.0853, 34.7818];

test("pathOf: straight without turn rate, bounded decaying turn with it", () => {
  const straight = pathOf(360, 90, 0, 60, 10); // מזרחה, 0.1 ק"מ/שנייה
  assert.ok(Math.abs(straight.at(-1)[0] - 6) < 1e-9 && Math.abs(straight.at(-1)[1]) < 1e-9);
  const turned = pathOf(360, 90, 1, 300, 5); // פנייה ימינה 1°/ש' דועכת: סך הכול כ-16°
  const [dx, dy] = turned.at(-1);
  assert.ok(dy < -2, `turns south, dy=${dy}`);
  const endHeading = Math.atan2(dx, dy) * 180 / Math.PI;
  assert.ok(endHeading > 90 && endHeading < 107, `total turn bounded, avg heading ${endHeading}`);
  // clamp: קצב מופרז לא מסובב את המטוס אחורה
  const wild = pathOf(360, 0, 99, 60, 5);
  assert.ok(wild.at(-1)[1] > 0);
});

test("cpaOf: exact straight formula without turn, curved CPA with turn", () => {
  // 10 ק"מ צפון, טס דרומה 360 קמ"ש: מעבר מעליך בעוד 100 שניות
  const [t0, d0] = cpaOf(0, 10, 360, 180, 0); assert.ok(Math.abs(t0 - 100) < 1e-6 && d0 < 1e-9);
  // 10 ק"מ צפון-מזרח, טס מזרחה: ישר עובר 10 ק"מ ממך; פנייה ימינה (דרומה) מקרבת אותו
  const [, straightKm] = cpaOf(-20, 10, 720, 90, 0);
  const [tTurn, turnKm] = cpaOf(-20, 10, 720, 90, 0.5);
  assert.ok(Math.abs(straightKm - 10) < 1e-9);
  assert.ok(turnKm < straightKm - 1, `turning toward: ${turnKm} < ${straightKm}`);
  assert.ok(tTurn > 0 && tTurn < 300);
  // פנייה שמאלה מרחיקה
  const [, awayKm] = cpaOf(-20, 10, 720, 90, -0.5);
  assert.ok(awayKm > straightKm);
  // מתרחק בלי פנייה: זמן שלילי כמו קודם
  assert.ok(cpaOf(0, 10, 360, 0, 0)[0] < 0);
});

test("track_rate survives cleanRecord on server and client, out-of-range dropped", () => {
  const base = { hex: "abc123", lat: 32, lon: 34, gs: 400, track: 90 };
  assert.equal(cleanRecord({ ...base, track_rate: 0.42 }).track_rate, 0.42);
  assert.equal(cleanRecord({ ...base, track_rate: 9 }).track_rate, undefined);
  assert.equal(cleanRecord({ ...base, track_rate: "fast" }).track_rate, undefined);
  const start = app.indexOf("function cleanRecord(");
  const clientClean = vm.runInNewContext(`${app.slice(start, app.indexOf("\n}\n", start) + 3)}\ncleanRecord;`, {});
  assert.equal(clientClean({ ...base, track_rate: -1.5 }).track_rate, -1.5);
  assert.equal(clientClean({ ...base, track_rate: 9 }).track_rate, undefined);
  // תורם ממקור אחר כשחסר בדיווח הנבחר
  const merged = bestReport([{ ...base, seen_pos: 1 }, { ...base, seen_pos: 2, track_rate: 0.3 }]);
  assert.equal(merged.track_rate, 0.3);
});

test("server plane() CPA bends with track_rate; client and server share cpaOf", () => {
  const a = { hex: "abc123", flight: "ELY1", t: "B738", lat: ME[0] + 0.09, lon: ME[1] - 0.21, track: 90, gs: 400, alt_baro: 10000, seen_pos: 0 };
  const straight = plane(a, ME), turning = plane({ ...a, track_rate: 0.5 }, ME);
  assert.ok(turning.cpaKm < straight.cpaKm - 0.5, `${turning.cpaKm} < ${straight.cpaKm}`);
  assert.match(app, /geom\(q \? \{ \.\.\.p, lat: q\[0\], lon: q\[1\] \} : p, me\)/);
  assert.match(alerts, /cpaOf\(x, y, p\.kmh, hdg/);
  assert.doesNotMatch(app + alerts, /vv = vx \* vx/, "no straight-line CPA copy left");
  // קו חזוי מתעקם במפה, שונה מהקשת ליעד
  assert.match(more, /predline/);
  assert.match(more, /pathOf\(p\.kmh, p\.hdg/);
});

test("malformed rate/age cannot invent or erase an alert", () => {
  const a = { hex: "abc123", flight: "ELY1", t: "B738", lat: ME[0] + 0.2, lon: ME[1], track: 180, gs: 400, alt_baro: 10000, seen_pos: 0 };
  assert.deepEqual(plane({ ...a, track_rate: NaN }, ME).cpaKm, plane(a, ME).cpaKm);
  assert.ok(Math.abs(plane({ ...a, track_rate: 99 }, ME).cpaKm - plane({ ...a, track_rate: 3 }, ME).cpaKm) < 0.01);
  assert.ok(Math.abs(plane({ ...a, seen_pos: -40, track_rate: 1 }, ME).cpaKm - plane({ ...a, track_rate: 1 }, ME).cpaKm) < 0.01);
  // הערכת קצב בלקוח בלבד, מוגנת: שני שינויים עוקבים באותו סימן, חתוכה ל-±0.5 (פער מכוון מהשרת)
  assert.match(app, /Math\.sign\(est\) === Math\.sign\(p\.est\)/);
  assert.match(app, /Math\.max\(-\.5, Math\.min\(\.5/);
});
