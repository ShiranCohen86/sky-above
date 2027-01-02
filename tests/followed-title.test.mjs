// SCAN-82: התראה על טיסה או מטוס במעקב אומרת שזה מה שעוקבים אחריו
import { test } from "node:test"; import assert from "node:assert/strict"; import { readFileSync } from "node:fs"; import vm from "node:vm";
import { pick } from "../lib/alerts.mjs";
const ME = { lat: 32.08, lon: 34.78 };
const plane = (x = {}) => ({ hex: "a1b2c3", flight: "DAL234", t: "A339", lat: 32.08, lon: 34.66, alt_baro: 5000, gs: 300, track: 90, seen_pos: 1, ...x });
const run = (sub, p = plane()) => pick({ lat: ME.lat, lon: ME.lon, lead: 5, near: 5, alerts: ["over"], mute: {}, ...sub }, [p], () => 0, Date.now());
for (const [lang, flight, own] of [["he", /^\u200f?הטיסה שעקבת אחריה, DL234: /, /^\u200f?המטוס שעקבת אחריו, DAL234: /], ["en", /^The flight you follow, DL234: /, /^The plane you follow, DAL234: /]]) {
  test(`${lang}: הכותרת ושאר השלבים אומרים שזו הטיסה שבמעקב`, () => {
    const [a] = run({ lang, flights: ["DL234"] }); assert.ok(a, "יש התראה");
    for (const t of [a.payload.title, a.overTitle, ...a.queue.flatMap(q => [q.title, q.ot].filter(Boolean))]) assert.match(t, flight);
    assert.ok(a.named, "שם חברה לא מחליף את הכותרת אחר כך");
    assert.match(run({ lang, hexes: ["a1b2c3"] })[0].payload.title, own);
  });
}
test("בלי מעקב הכותרת לא משתנה, ובמצוקה הכותרת הרגילה", () => {
  assert.doesNotMatch(run({ lang: "en" })[0].payload.title, /you follow/);
  assert.doesNotMatch(run({ lang: "en", flights: ["DL234"] }, plane({ squawk: "7700" }))[0].payload.title, /you follow/);
});
test("גם ההתראה המקומית באפליקציה (ideas5) אומרת זאת, בשתי השפות", () => {
  const s = readFileSync(new URL("../ideas5.js", import.meta.url), "utf8"), i = s.indexOf('  if (typeof pushNote === "function" && !pushNote.__i5)'), code = s.slice(i, s.indexOf("  // סריקה 6, 89", i));
  const TX = new Function("return " + s.slice(s.indexOf("const TX = ") + 11, s.indexOf("\n  };", s.indexOf("const TX = ")) + 4))();
  for (const l of ["he", "en"]) {
    for (const k of ["myFlight", "myPlane", "fMayIn", "fOverIn", "fNearIn", "fOver", "fNear"]) assert.ok(TX[l][k], l + " " + k);
    const g = { pushNote: () => ["x", {}], matchFlight: () => "DL234", S: { flights: ["DL234"] }, OVER_KM: 3, dirLine: t => t, tx: k => TX[l][k] };
    vm.runInNewContext(code, g);
    const head = g.pushNote({ hex: "a1", call: "DAL234" }, { id: "flight" }, "X", true, { km: 9, cpaKm: 8 })[0];
    assert.ok(head.startsWith(TX[l].myFlight.replace("{f}", "DL234") + ": ") && head.includes("8") && head.includes("X"), head);
    assert.equal(g.pushNote({ hex: "a1" }, { id: "over" }, "X", true, { km: 9, cpaKm: 8 })[0], "x");
  }
});
