// דוח היגיינת ענפים/PR (ממצא 36) — קריאה בלבד, לעולם לא מוחק.
// מיזוגי squash גורמים לענף שמוזג להיראות "לא ממוזג" ב-git, ולכן הדוח
// מסווג לפי גיל ומרחק מ-main ומסמן מועמדים לבדיקת בעלים, לא למחיקה עיוורת.
// הרצה: npm run branches  (אופציונלי: --base=origin/main)
import { execFileSync } from "node:child_process";

const base = (process.argv.find(a => a.startsWith("--base=")) || "--base=origin/main").slice(7);
const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();
const lines = git("for-each-ref", "refs/remotes/origin",
  `--format=%(refname:short)%09%(committerdate:unix)%09%(objectname:short)%09%(ahead-behind:${base})`).split("\n").filter(Boolean);
const now = Math.floor(Date.now() / 1000);
const rows = [];
for (const line of lines) {
  const [ref, at, sha, ab] = line.split("\t");
  if (ref === "origin" || ref === base) continue;
  const [ahead = "?", behind = "?"] = String(ab || "").split(/\s+/);
  rows.push({ ref, sha, ageD: Math.floor((now - +at) / 86400), ahead: +ahead || 0, behind: +behind || 0 });
}
rows.sort((a, b) => b.ageD - a.ageD);
const stale = rows.filter(r => r.ageD >= 30), fresh = rows.filter(r => r.ageD < 7);
console.log(`branch hygiene (report only, nothing deleted): base=${base}`);
console.log(`remote branches: ${rows.length} · fresh(<7d): ${fresh.length} · stale(>=30d): ${stale.length}`);
console.log("newest:");
for (const r of [...rows].sort((a, b) => a.ageD - b.ageD).slice(0, 10))
  console.log(`  ${r.ref} ${r.sha} age=${r.ageD}d ahead=${r.ahead} behind=${r.behind}`);
console.log("oldest (owner review candidates — squash merges hide merged branches, verify PR state before any deletion):");
for (const r of rows.slice(0, 15))
  console.log(`  ${r.ref} ${r.sha} age=${r.ageD}d ahead=${r.ahead} behind=${r.behind}`);
