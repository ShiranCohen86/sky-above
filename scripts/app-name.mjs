// MKT-35a: שם האפליקציה במקום אחד. מחליפים כך: node scripts/app-name.mjs "השם בעברית" "Name in English"
// הפקודה מעדכנת את app-name.json ואת כל קובץ שנשלח למשתמש או בודק אותו, ואחריה מריצים bump-cache.
// כתובות, שמות חבילה ומפתחות שמורים (sky-above, sky-*) לא משתנים: הם לא השם שהמשתמש רואה.
import { readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
const FILE = new URL("./app-name.json", import.meta.url), ROOT = new URL("../", import.meta.url);
export const NAME = JSON.parse(readFileSync(FILE, "utf8"));
export const rename = (text, from, to) => text.replaceAll(from.he, to.he).replaceAll(from.en, to.en);
// שם זהה בשתי השפות, או שכבר מופיע בקוד במשמעות אחרת, היה שובר את ההחלפה הבאה
export const problem = (to, texts, now = NAME) => {
  if (!to.he || !to.en || /["'`\\<>&${}]/.test(to.he + to.en)) return "two names are needed, without quotes, brackets or &";
  if (to.he === to.en) return "the Hebrew and English names must differ";
  const used = [to.he, to.en].find(n => n !== now.he && n !== now.en && texts.some(t => t.includes(n)));
  return used ? `"${used}" already appears in the code` : "";
};
// תמונות לא מתחלפות לבד
export const BY_HAND = ["icons/og.png"];
// מסמכים פנימיים והיסטוריה נשארים כמו שנכתבו
export const files = () => execFileSync("git", ["ls-files"], { cwd: ROOT, encoding: "utf8" }).split("\n").filter(f => f === "README.md" || /\.(js|mjs|html|css|webmanifest|jsonc?)$/.test(f) && !/^(\.claude|docs|legacy|\.github)\//.test(f) && f !== "scripts/app-name.json");
if (process.argv[1] && import.meta.url === `file://${process.argv[1]}`) {
  const [he = "", en = ""] = process.argv.slice(2).map(s => s.trim()), bad = problem({ he, en }, files().map(f => readFileSync(new URL(f, ROOT), "utf8")));
  if (bad) { console.error(bad + '\nusage: node scripts/app-name.mjs "<Hebrew>" "<English>"'); process.exit(1); }
  let n = 0;
  for (const f of files()) { const u = new URL(f, ROOT), a = readFileSync(u, "utf8"), b = rename(a, NAME, { he, en }); if (a !== b) { writeFileSync(u, b); n++; } }
  writeFileSync(FILE, JSON.stringify({ he, en }) + "\n"); console.log(`${n} files updated. Now run: node scripts/bump-cache.mjs && npm test\nUpdate by hand (the name is drawn in the picture): ${BY_HAND.join(", ")}`);
}
