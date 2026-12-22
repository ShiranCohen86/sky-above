// שער סקירה לפני מיזוג (ממצא 14): גוף PR חייב לנקוב בסוקר מומחה שאינו
// המחבר, ב-commit שנסקר, במה נבדק, בממצאים ובמה לא נבדק. "review running"
// או "טרם רץ" אינם סקירה. תומך בתוויות עברית ואנגלית (גופי PR בפועל באנגלית).
// הכרעת placeholder (הערת סקירה, קבוצה H): pending/running/TBD/טרם/לא רץ
// חסומים בכל שדה נדרש כשהם פותחים את הערך או הם ערכו העיקרי (ערך קצר, עד
// 4 מילים) — "Findings: pending results" ו-"Reviewed commit: pending abc1234"
// אינם סקירה. בשדות הזהות (סוקר, commit) המילה חסומה בכל מקום, כי אין לה
// שימוש לגיטימי שם. בשדות הפרוזה מילה כזו באמצע משפט ממשי וארוך עוברת
// ("fixed the bug where a pending utterance was swallowed") — המחיר: ערך
// לגיטימי שמתחיל במילה כזו ("running on a real device") צריך ניסוח מחדש.
// הרצה: PR_BODY="..." node scripts/check-pr-body.mjs
//   או: node scripts/check-pr-body.mjs path/to/pr-body.md [--head=<sha>]
// --head (או EXPECTED_HEAD ב-CI, למשל github.event.pull_request.head.sha):
// ה-commit שנסקר חייב להיות HEAD של ה-PR או קידומת שלו; בלי זה נבדק רק
// הפורמט, והסוקר/הממזג אחראים לוודא שלא נוסף commit מהותי אחרי הסקירה.
// מחובר ל-CI ב-.github/workflows/pr-review-gate.yml (ביקורת P1-PROC-1). כדי שיחסום מיזוג
// הבעלים מסמן אותו כבדיקה חובה (README "CI and owner settings").
import { readFileSync } from "node:fs";

const FIELDS = [
  ["author", "מחבר / Author", ["מחבר", "Author"]],
  ["reviewer", "סוקר מומחה (לא המחבר) / Reviewer (not the author)", ["סוקר(?:/ים)?", "Reviewer"]],
  ["commit", "Commit שנסקר (hash) / Reviewed commit (hash)", ["Commit שנסקר", "Reviewed commit"]],
  ["checked", "מה נבדק / What was checked", ["מה נבדק", "What was checked", "Checked"]],
  ["findings", "ממצאים ותוצאתם / Findings", ["ממצאים(?: ותוצאתם)?", "Findings"]],
  ["notChecked", "מה לא נבדק / Not checked", ["מה לא נבדק", "What was not checked", "Not checked"]],
];
const PLACEHOLDER = /^(?:_+|-+|tbd|pending|running|טרם.*|לא רץ.*|<[^>]*>)$/i;
const PLACEHOLDER_WORD = /\b(?:pending|running|tbd)\b|טרם|לא רץ/i;

// strict (סוקר/commit): המילה חסומה בכל מקום בערך. אחרת: חסומה כשהיא פותחת
// את הערך (גם אחרי קישוט markdown כמו **pending**) או כשהערך קצר והיא
// ערכו העיקרי; באמצע משפט ממשי היא לגיטימית ועוברת.
function isPlaceholder(v, strict) {
  if (PLACEHOLDER.test(v)) return true;
  const head = v.replace(/^[^0-9a-z\u0590-\u05FF]+/i, "");
  if (/^(?:pending|running|t\.?b\.?d)(?![a-z0-9])/i.test(head)) return true;
  if (/^(?:טרם|לא רץ)(?![\u0590-\u05FF])/.test(head)) return true;
  if (!PLACEHOLDER_WORD.test(v)) return false;
  if (strict) return true;
  return v.split(/\s+/).filter(w => /[0-9a-z\u0590-\u05FF]/i.test(w)).length <= 4;
}

function fieldValue(text, labels) {
  for (const label of labels) {
    const m = text.match(new RegExp(`^[ \\t]*[-*]?[ \\t]*${label}[ \\t]*:[ \\t]*(.*)$`, "im")); // רווח, לא \\s: שדה ריק לא בולע את השורה הבאה
    if (m) return m[1].trim();
  }
  return "";
}

const AGENTS = ["alert-data-specialist", "code-reviewer", "company-audit", "designer", "fixer", "qa-tester", "reliability-ops", "security-auditor", "ui-ux-reviewer"];
// שם זהות מנורמל להשוואת מחבר/סוקר: בלי markdown, @, סוגריים והערת "לא המחבר"
const ident = v => String(v || "").toLowerCase().replace(/\(\s*(?:לא המחבר|not the author)\s*\)/g, "")
  .replace(/[`*_@]/g, "").replace(/[^a-z0-9\u0590-\u05FF-]+/g, " ").trim().split(/\s+/)[0] || "";
export function validatePrBody(body, opts = {}) {
  const text = String(body || "");
  const missing = [], values = {};
  for (const [key, label, labels] of FIELDS) {
    const v = fieldValue(text, labels);
    values[key] = v;
    if (!v || isPlaceholder(v, key === "author" || key === "reviewer" || key === "commit")) { missing.push(label); continue; }
    if (key === "reviewer" && !/לא המחבר|not the author/i.test(v)) missing.push(label);
    // סוקר חייב להיות אחד מתשעת הסוכנים, לא שם חופשי שממציאים בגוף ה-PR
    if (key === "reviewer" && !AGENTS.includes(ident(v)) && !missing.includes(label)) missing.push(label);
    // commit: hash אחד בלבד (7-40 hex, מותר ב-backticks), לא "abc1234 and more"
    if (key === "commit" && !/^`?[0-9a-f]{7,40}`?$/i.test(v)) missing.push(label);
  }
  // מחבר ≠ סוקר בפועל, לא רק הצהרת "(לא המחבר)"
  if (values.author && values.reviewer && ident(values.author) && ident(values.author) === ident(values.reviewer)
      && !missing.includes(FIELDS[1][1])) missing.push(FIELDS[1][1]);
  const head = String(opts.head || "").trim().toLowerCase();
  if (head && values.commit) {
    const reviewed = values.commit.replace(/`/g, "").trim().toLowerCase();
    if (!/^[0-9a-f]{7,40}$/.test(head) || !(head.startsWith(reviewed) || reviewed.startsWith(head)))
      if (!missing.includes(FIELDS[2][1])) missing.push(FIELDS[2][1] + " (אינו HEAD / not HEAD)");
  }
  return missing;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const file = process.argv.slice(2).find(a => !a.startsWith("--"));
  const head = (process.argv.find(a => a.startsWith("--head=")) || "").slice(7) || process.env.EXPECTED_HEAD || "";
  const body = file ? readFileSync(file, "utf8") : process.env.PR_BODY || "";
  const missing = validatePrBody(body, { head });
  if (missing.length) { console.error("PR body missing review fields: " + missing.join(", ")); process.exit(1); }
  console.log("PR review fields: ok");
}
