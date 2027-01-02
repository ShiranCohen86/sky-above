// SCAN-35: מסך ריק אומר שהכיסוי חלקי
import { test } from "node:test"; import assert from "node:assert/strict"; import { readFileSync } from "node:fs"; import vm from "node:vm";
const read = f => readFileSync(new URL("../" + f, import.meta.url), "utf8"), ui8 = read("ui8.js");
test("מפה: השורה מופיעה רק כשאין אף מטוס והמקור יחיד", () => {
  const code = ui8.slice(ui8.indexOf("  window.lowShort = "), ui8.indexOf("    for (const [id, at] of [[\"u8-low-set\"")) + "}); lowNote();";
  const fresh = Date.now() - 45000, old = Date.now() - 70000; // במקור יחיד נתון בן 45 שניות הוא טרי (staleS 60)
 
  for (const [one, planes, data, want] of [[true, [], fresh, true], [true, [{ km: 5 }], fresh, false], [true, [{ km: 150 }], fresh, true], [true, [{ km: 5, stale: true }], old, false], [false, [], fresh, false], [true, [], 0, false]]) {
    const els = { status: { insertAdjacentElement: (_, n) => els[n.id] = n } };
    const g = { window: { oneSrc: () => one }, safe: f => f, tx: k => k, lastDataAt: data, Date, self: { staleS: 60 }, planes: new Map(planes.map((p, i) => [i, p])), $: id => els[id], document: { createElement: () => ({}) } };
    vm.runInNewContext(code, g); assert.equal(!!els["u8-low-map"] && !els["u8-low-map"].hidden, want, JSON.stringify([one, planes, data]));
    assert.equal(g.window.lowShort(), one && data === fresh ? "lowShort" : "");
  }
});
test("מצב ילדים ו\"לצאת עכשיו?\" מוסיפים את המשפט כשאין מטוס, ולשתי השפות יש נוסח", () => {
  assert.match(read("ideas.js"), /esc\(tx\("kidNone"\)\)\}<\/p>` \+ low;/);
  assert.match(read("ideas.js"), /esc\(none\)\}<\/p>` \+ low :/);
  assert.match(read("ideas7.js"), /goVisNone"\)\)\}<\/p>` \+ \(window\.lowShort\?\.\(\)/);
  assert.equal(ui8.match(/lowShort: "/g).length, 2);
});
