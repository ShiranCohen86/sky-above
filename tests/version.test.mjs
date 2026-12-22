// סריקה 6, 61: מקור אחד לבדיקת הגרסה, כדי ששחרור לא יצטרך לערוך עשרות קבצי בדיקה
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const read = f => readFile(new URL("../" + f, import.meta.url), "utf8");

test("version: APP_VERSION, the service worker and the top changelog entry agree; the entry is newer than the last old one", async () => {
  const [cl, sw, more] = await Promise.all(["changelog.js", "sw.js", "more.js"].map(read));
  const v = cl.match(/APP_VERSION = "(\d+\.\d+\.\d+)"/)[1];
  assert.equal(sw.match(/const VERSION = "([\d.]+)"/)[1], v);
  const top = cl.match(/window\.CHANGELOG = \[\s*\{ version: "([\d.]+)", date: "(\d{4}-\d{2}-\d{2})", he: \[("[^"]+")\], en: \[("[^"]+")\] \}/);
  assert.ok(top, "top changelog entry has a date, Hebrew and English");
  assert.equal(top[1], v);
  const old = JSON.parse(more.match(/window\.OLD_NEWS = (\[.*?\]);\n/)[1]);
  const num = s => s.split(".").map(Number), newer = (a, b) => { const x = num(a), y = num(b); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i]; return false; };
  assert.ok(newer(v, old[0].version), `${v} is newer than ${old[0].version}`);
  for (let i = 1; i < old.length; i++) assert.ok(newer(old[i - 1].version, old[i].version), `OLD_NEWS order at ${old[i].version}`);
  for (const e of old) assert.ok(e.he.length && e.en.length, e.version);
});
