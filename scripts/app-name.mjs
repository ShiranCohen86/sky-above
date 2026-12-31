// MKT-35a: שם האפליקציה במקום אחד. מחליפים כך: node scripts/app-name.mjs "השם בעברית" "Name in English"
// הפקודה מעדכנת את app-name.json ואת כל קובץ שנשלח למשתמש או בודק אותו, ואחריה מריצים bump-cache.
// כתובות, שמות חבילה ומפתחות שמורים (sky-above, sky-*) לא משתנים: הם לא השם שהמשתמש רואה.
import { readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
const FILE = new URL("./app-name.json", import.meta.url), ROOT = new URL("../", import.meta.url);
export const NAME = JSON.parse(readFileSync(FILE, "utf8"));
export const rename = (text, from, to) => text.replaceAll(from.he, to.he).replaceAll(from.en, to.en);
// מסמכים פנימיים והיסטוריה נשארים כמו שנכתבו
export const files = () => execFileSync("git", ["ls-files"], { cwd: ROOT, encoding: "utf8" }).split("\n").filter(f => /\.(js|mjs|html|css|webmanifest|jsonc?)$/.test(f) && !/^(\.claude|docs|legacy|\.github)\//.test(f) && f !== "scripts/app-name.json");
if (process.argv[1] && import.meta.url === `file://${process.argv[1]}`) {
  const [he, en] = process.argv.slice(2).map(s => s.trim());
  if (!he || !en || /["'`\\<>&${}]/.test(he + en)) { console.error('usage: node scripts/app-name.mjs "<Hebrew>" "<English>" (no quotes, brackets or & in the name)'); process.exit(1); }
  let n = 0;
  for (const f of files()) { const u = new URL(f, ROOT), a = readFileSync(u, "utf8"), b = rename(a, NAME, { he, en }); if (a !== b) { writeFileSync(u, b); n++; } }
  writeFileSync(FILE, JSON.stringify({ he, en }) + "\n"); console.log(`${n} files updated. Now run: node scripts/bump-cache.mjs && npm test`);
}
