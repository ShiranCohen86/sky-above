// קבוצה C+G (סריקה 2026-12-22): ממצאים 12,13,35-47 — תהליך/סוכנים/תיעוד + נמוך.
// טסטי התנהגות היכן שאפשר; פיני מקור רק לחוזים (headers, workflow owner steps).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { validatePrBody } from "../scripts/check-pr-body.mjs";
import { explorerExitCode } from "../scripts/explorer-exit.mjs";
import { parseJsonc, bundleFiles } from "../scripts/wrangler-check.mjs";
import { cleanPlaces, sourceDailyFor, callBudgetFor, envInt, PHOTO_MAX_PER_RUN } from "../lib/pushhub.mjs";

const read = f => readFile(new URL("../" + f, import.meta.url), "utf8");
const GOOD = "- Author: fixer\n- Reviewer: qa-tester (not the author)\n- Reviewed commit: abc1234\n- What was checked: full diff\n- Findings: none critical/high\n- Not checked: real device\n";

test("12: PR body author!=reviewer, known agent, exact hash, HEAD match", () => {
  assert.deepEqual(validatePrBody(GOOD), []);
  assert.deepEqual(validatePrBody(GOOD, { head: "abc1234def5678" }), []);
  assert.ok(validatePrBody(GOOD, { head: "fffffff0000" }).length, "reviewed != HEAD fails");
  assert.ok(validatePrBody(GOOD.replace("Author: fixer", "Author: qa-tester")).length, "author==reviewer fails");
  assert.ok(validatePrBody(GOOD.replace("qa-tester", "someone-nice")).length, "unknown reviewer fails");
  assert.ok(validatePrBody(GOOD.replace("abc1234", "abc1234 and more")).length, "hash must be the whole value");
  assert.ok(validatePrBody(GOOD.replace("- Author: fixer\n", "")).length, "author required");
  assert.deepEqual(validatePrBody(GOOD.replace("abc1234", "`abc1234`")), [], "backticks ok");
});

test("13+37+36: worker check, coverage and branch scripts exist and are wired", async () => {
  const pkg = JSON.parse(await read("package.json"));
  assert.match(pkg.scripts["check:worker"], /wrangler-check/);
  assert.match(pkg.scripts["test:coverage"], /experimental-test-coverage/);
  assert.match(pkg.scripts.branches, /branch-hygiene/);
  const cfg = parseJsonc(await read("wrangler.jsonc"));
  assert.equal(cfg.main, "worker/src/index.js");
  const files = await bundleFiles(cfg.main);
  assert.ok(files.size >= 10, "bundle imports resolve offline");
  const readme = await read("README.md");
  // ביקורת P1-PROC-1: השלבים שחיכו לבעלים חוברו ל-workflows עצמם
  assert.match(readme, /CI and owner settings/);
  assert.match(await read(".github/workflows/ci.yml"), /timeout-minutes: 10/);
  assert.match(await read(".github/workflows/pr-review-gate.yml"), /EXPECTED_HEAD/);
  assert.match(readme, /source-text/);
});

test("35: explorer exits nonzero on js-error/crash, zero on UX findings", async () => {
  assert.equal(explorerExitCode([{ finds: [] }]), 0);
  assert.equal(explorerExitCode([{ finds: [{ kind: "dead-tap" }] }]), 0);
  assert.equal(explorerExitCode([{ finds: [{ kind: "js-error" }] }]), 1);
  assert.equal(explorerExitCode([{ crashed: "x", finds: [] }, { finds: [] }]), 1);
  assert.equal(explorerExitCode([{ crashed: "x" }]), 2);
  assert.equal(explorerExitCode([]), 2);
  // OPS-actions-budget: ה-explorer לא רץ על PR, והדוח שלו נשמר גם כשהעלאת הקובץ נכשלת
  const [sim, exp] = await Promise.all([".github/workflows/user-sim.yml", ".github/workflows/explorer.yml"].map(read));
  assert.doesNotMatch(exp, /pull_request/); assert.match(exp, /inputs\.sessions \|\| '20'/); assert.match(exp, /upload-artifact@v4\n\s+if: always\(\)\n\s+continue-on-error: true/);
  assert.doesNotMatch(sim, /^\s*paths(-ignore)?:/m, "user-sim runs on every PR"); // בדיקת חובה
});

test("38+39: one live-source owner, designer rotation, owners, auto-merge rule", async () => {
  const [ctx, quality, checkup, daily, uiux, qa, ops] = await Promise.all([
    ".claude/APP_CONTEXT.md", ".claude/QUALITY.md", ".claude/commands/checkup.md",
    ".claude/commands/daily-review.md", ".claude/agents/ui-ux-reviewer.md",
    ".claude/agents/qa-tester.md", ".claude/agents/reliability-ops.md"].map(read));
  assert.match(ctx, /has one owner, `alert-data-specialist`/);
  assert.match(ctx, /approved everything automatic, including merging/);
  assert.doesNotMatch(quality, /לא מתמזג בלי אישור הבעלים על צילומים/);
  assert.match(checkup, /designer in review-only mode/);
  assert.match(daily, /designer in review-only mode/);
  assert.match(uiux, /Arabic\/French\/Russian voice/);
  assert.match(qa, /Tests and coverage \(owner\)/);
  assert.match(ops, /CI and scale \(owner\)/);
  assert.doesNotMatch(ops, /checked live, every run/);
});

test("40: version single source, changelog split documented", async () => {
  const [readme, ctx, check] = await Promise.all(["README.md", ".claude/APP_CONTEXT.md", "scripts/check.mjs"].map(read));
  assert.match(readme, /Version source of truth is `changelog\.js`/);
  assert.match(readme, /OLD_NEWS/);
  assert.match(ctx, /Version source of truth/);
  assert.match(check, /first entry is/);
});

test("41-45: live regions, focus return, loc hint, class busy/back, center state", async () => {
  let [app, html, ideas, ideas3] = await Promise.all(["app.js", "index.html", "ideas.js", "ideas3.js"].map(read));
  ideas += "\n" + await read("back.js"); // 2.47: "חזור" עבר ל-back.js
  assert.match(html, /id="alerts" aria-live="polite" aria-atomic="false"/);
  assert.match(html, /id="data-live" aria-live="polite" aria-atomic="true"/);
  assert.match(app, /state !== tick\._ds/);
  assert.match(app, /data-hex="\$\{fk\}"/);
  assert.match(app, /dismissPanel = el => \{ const hadFocus/);
  assert.match(app, /lh\.hidden = !!S\.me \|\|/, "loc hint clears on success");
  assert.match(ideas, /\.gb-class,\.i6-cd"; \/\/ כיתה: חזור סוגר/);
  assert.match(app, /stopAlertSound\(true\); dropTop\(\$\("update-bar"\)/, "closing bar stops only current voice");
  assert.match(app, /followingShort/);
  assert.match(ideas3, /gb-class-btn"\)\?\.setAttribute\("aria-expanded", "false"\)/);
  assert.match(ideas, /aria-modal", "true"\); kidBox\.setAttribute\("aria-labelledby"/);
});

test("44: Hebrew search aliases find airlines and types", async () => {
  const i3 = await read("ideas3.js");
  assert.match(i3, /HE_AIRLINE/);
  assert.match(i3, /אל על/);
  assert.match(i3, /דרימליינר/);
  assert.match(i3, /עברית היא חיפוש/);
});

test("46: immutable fonts/icons, trimmed lazy precache", async () => {
  const [headers, sw] = await Promise.all(["_headers", "sw.js"].map(read));
  // ביקורת P2-OPS-1: כל קובץ גופן בשמו (wildcard היה מקבע גם את fonts/rubik.css), ו-rubik.css עצמו no-cache
  assert.match(headers, /\/fonts\/rubik-hebrew-400-normal\.woff2\n {2}Cache-Control: public, max-age=31536000, immutable/);
  assert.match(headers, /\/fonts\/rubik\.css\n {2}Cache-Control: no-cache/);
  assert.match(headers, /\/icons\/\*\n {2}Cache-Control: public, max-age=31536000, immutable/);
  assert.match(sw, /PRELOAD_LAZY = \["ui8\.js", "back\.js", "now\.js", "less\.js", "sources\.html", "sources\.js"\]/); // PERF-01: ideas/more on demand/idle, not at install
  assert.doesNotMatch(sw, /\[\.\.\.LAZY\]\.map/);
});

test("47: 64-bit place id, photo budget, env validation", async () => {
  const [p] = cleanPlaces([{ n: "בית", lat: 32.08, lon: 34.78 }]);
  assert.match(p.id, /^p[0-9a-f]{16}$/, "64-bit place id");
  const [q] = cleanPlaces([{ n: "בית", lat: 32.081, lon: 34.78 }]);
  assert.notEqual(p.id, q.id);
  assert.equal(PHOTO_MAX_PER_RUN, 6);
  assert.equal(envInt("123", 1, 500), 123);
  assert.equal(envInt("12.5", 1, 500), null);
  assert.equal(envInt("999999", 1, 500), null);
  assert.equal(sourceDailyFor("", "999999"), 450, "huge override falls back");
  assert.equal(sourceDailyFor("key", "123"), 123);
  assert.equal(callBudgetFor("999999"), 45);
  assert.equal(callBudgetFor("60"), 60);
  const app = await read("app.js");
  assert.match(app, /14695981039346656037n/, "client placeId matches server FNV-1a 64");
});

test("MKT-03: a failing test stops the deploy, a passing one lets it through", async () => {
  const { mkdtemp, mkdir, writeFile, copyFile, rm } = await import("node:fs/promises");
  const { spawnSync } = await import("node:child_process");
  const { tmpdir } = await import("node:os");
  const cfg = parseJsonc(await read("wrangler.jsonc"));
  const dir = await mkdtemp(join(tmpdir(), "gate-"));
  try {
    await mkdir(join(dir, "scripts"));
    await copyFile(new URL("../scripts/deploy-gate.mjs", import.meta.url), join(dir, "scripts/deploy-gate.mjs"));
    const run = (code, cmd) => writeFile(join(dir, "package.json"), JSON.stringify({ scripts: { test: `node -e "process.exit(${code})"` } }))
      .then(() => spawnSync("sh", ["-c", cfg.build.command], { cwd: dir, env: { ...process.env, WRANGLER_COMMAND: cmd } }).status);
    assert.equal(await run(1, "deploy"), 1);
    assert.equal(await run(0, "deploy"), 0);
    assert.equal(await run(1, "versions upload"), 1, "every command but dev is gated");
    assert.equal(await run(1, "dev"), 0, "local dev is not");
  } finally { await rm(dir, { recursive: true, force: true }); }
});
