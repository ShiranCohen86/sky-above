// מעקב שימוש לשיפור (57) והסוכן החוקר (58)
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { addUsage, buildReport, dailyUsageReport, keyOf, scrub, usageView } from "../lib/usage.mjs";

const read = f => readFile(new URL("../" + f, import.meta.url), "utf8");
const NOW = Date.parse("2026-12-19T12:00:00Z");
function memStorage(seed = {}) {
  const m = new Map(Object.entries(seed));
  return { map: m, get: async k => m.get(k), put: async (k, v) => { m.set(k, v); }, delete: async k => m.delete(k), list: async ({ prefix }) => new Map([...m].filter(([k]) => k.startsWith(prefix))) };
}

test("57: nothing identifying survives: urls, mails and long numbers are scrubbed", () => {
  assert.equal(scrub("fail https://x.example/a?lat=32.1 by a@b.com id 1234567"), "fail <url> by <mail> id <n>");
  assert.equal(keyOf({ k: "err", m: "boom", f: "app.js", l: 12 }), "err|app.js:12|boom");
  assert.equal(keyOf({ k: "evil" }), null);
  assert.equal(keyOf({ k: "dead", t: "#nav-closest" }), "dead|#nav-closest|");
});

test("57: batches are counted per day, capped, and turned into a numbered report", async () => {
  const s = memStorage();
  const e = [...Array(4)].map(() => ({ k: "dead", t: "#legend-btn" })).concat([{ k: "err", m: "x is undefined", f: "ideas3.js", l: 36 }, { k: "slow", u: "planes", ms: 9000 }, { k: "session", dev: "phone", br: "chrome" }]);
  assert.ok((await addUsage(s, { c: { v: "2.18.2", lang: "he" }, e }, NOW)).ok);
  assert.equal((await addUsage(s, { e: "nope" }, NOW)).error, "bad");
  const ug = await s.get("ug:2026-12-19");
  assert.equal(ug.n["dead|#legend-btn|"].c, 4);
  const rep = buildReport("2026-12-19", ug);
  assert.equal(rep.sessions, 1);
  assert.ok(rep.items[0].he.includes("ideas3.js"), "errors first");
  assert.ok(rep.items.some(x => x.key === "dead|#legend-btn"));
  assert.ok(!rep.items.some(x => x.key.startsWith("slow")), "one slow load is below the threshold");
});

test("57: once a day the admin gets yesterday's report, and old days are pruned", async () => {
  const s = memStorage({ "ug:2026-12-18": { n: { "err|app.js:1|boom": { c: 3, v: ["2.18.2"] } }, sess: 2 }, "ug:2026-11-01": { n: {} } });
  const sent = [];
  const rep = await dailyUsageReport(s, NOW, async p => { sent.push(p); return 1; });
  assert.equal(rep.items.length, 1);
  assert.equal(sent.length, 1);
  assert.match(sent[0].title, /1 הצעות לשיפור/);
  assert.equal(await dailyUsageReport(s, NOW + 60000, async () => sent.push(1)), null, "only once a day");
  assert.equal(await s.get("ug:2026-11-01"), undefined);
  assert.equal((await usageView(s, NOW)).reports[0].day, "2026-12-18");
});

test("57: the app asks once, sends only with consent, and the privacy page says so", async () => {
  const [u, app, privacy0, worker, sw] = await Promise.all(["usage.js", "app.js", "privacy.js", "worker/src/index.js", "sw.js"].map(read));
  const privacy = privacy0 + await read("privacy-card.js"); // הדף בנוי משני קבצים
  assert.match(u, /const on = \(\) => st\(\)\.on === true && !DEMO;/);
  assert.match(u, /if \(!on\(\) \|\| buf\.length >= 120\) return;/);
  assert.match(u, /if \(\(s\.visits \|\| 0\) \+ 1 < 2\) return;/);
  assert.doesNotMatch(u, /S\.me|latitude|coords/, "no location in usage data");
  assert.match(app, /\["ideas\.js","ideas2\.js","ideas3\.js","ideas4\.js","usage\.js","ideas6\.js","ideas5\.js"\]\.reduce/);
  assert.match(await readFile(new URL("../usage.js", import.meta.url), "utf8"), /addEventListener\("error"/);
  assert.match(privacy, /נתוני שימוש \(רק בהסכמה\)/);
  assert.match(privacy, /Usage data \(only if you agree\)/);
  assert.match(worker, /u\.pathname === "\/usage" && req\.method === "POST"/);
  assert.match(worker, /dailyUsageReport\(this\.ctx\.storage/);
  assert.match(sw, /"usage\.js"/);
});

test("58: the explorer agent varies its runs, learns, and can replay a run by seed", async () => {
  const x = await read("scripts/explorer.mjs"), wf = await read(".github/workflows/explorer.yml");
  for (const k of ["tapPlane", "back", "escape", "offline", "rotate", "rapidTaps", "typeText", "langSwitch", "ideaButton"]) assert.match(x, new RegExp(`\\b${k}: \\{`));
  assert.match(x, /function rng\(seed\)/);
  assert.match(x, /a\.w \* \(1 \+ 4 \* m\.finds \/ \(m\.tries \+ 1\)\) \* \(1 \+ 2 \/ \(1 \+ m\.tries \/ 30\)\)/);
  assert.match(x, /const MODES = \["normal", "normal", "normal", "empty", "busy", "sos", "slow", "flaky", "partial"\]/);
  assert.match(x, /--sessions=1 --seed=/);
  assert.match(wf, /cron: "30 2 \* \* 1,4"/);
  assert.match(wf, /explorer-memory/);
  // issue 188: כפתור בתוך <details> סגור, מתחת לחלון פתוח או שגלילה חושפת אותו אינו ממצא; כפתור שבאמת חסום כן
  assert.match(x, /!el\.closest\("\[hidden\]"\) && el\.checkVisibility\(\)/);
  assert.match(x, /if \(shown && win !== own && !\(own && topWin && own\.id === topWin\)\) return null;/);
  assert.match(x, /m\.attributeName === "data-xid"\) return false/, "the agent's own marks are not a reaction to a tap");
  assert.match(x, /b\.scrollIntoView\([^)]*\); c = hit\(b\);/);
  assert.match(x, /open-meteo/);
});
