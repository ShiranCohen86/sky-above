// בדיקת bundle/config של ה-Worker בלי רשת ובלי תלות חדשה (ממצא 13):
// 1) wrangler.jsonc תקין (JSONC), main קיים, assets dir קיים;
// 2) כל import יחסי מ-worker/src/index.js (רקורסיבית) נפתר לקובץ קיים,
//    והגודל הכולל של ה-bundle המשוער מדווח (תקרת Workers free: 3MB gzip;
//    כאן בודקים גודל גולמי כסף אזהרה שמרני, לא תחליף ל-dry-run אמיתי);
// 3) binding של Durable Object תואם migration, cron בפורמט תקין,
//    ואין ערך שנראה כמו סוד ב-vars (סודות רק ב-Variables and Secrets).
// אם wrangler מותקן (node_modules/.bin או PATH) רץ גם
// `wrangler deploy --dry-run` אמיתי; אם לא, מדווח skipped ולא נכשל —
// התקנת wrangler היא צעד בעלים/CI (ראה README "CI and owner settings").
// הרצה: npm run check:worker
import { readFile, stat } from "node:fs/promises";
import { existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
let failed = 0;
const fail = m => { console.error("✖ " + m); failed++; };

// JSONC: מסירים הערות // ו-/* */ מחוץ למחרוזות, ואז JSON.parse
export function parseJsonc(text) {
  let out = "", i = 0, inStr = false;
  while (i < text.length) {
    const c = text[i], n = text[i + 1];
    if (inStr) { out += c; if (c === "\\") { out += n || ""; i += 2; continue; } if (c === '"') inStr = false; i++; continue; }
    if (c === '"') { inStr = true; out += c; i++; continue; }
    if (c === "/" && n === "/") { while (i < text.length && text[i] !== "\n") i++; continue; }
    if (c === "/" && n === "*") { i += 2; while (i < text.length && !(text[i] === "*" && text[i + 1] === "/")) i++; i += 2; continue; }
    out += c; i++;
  }
  return JSON.parse(out.replace(/,(\s*[}\]])/g, "$1"));
}

export async function bundleFiles(entry, seen = new Set()) {
  const abs = normalize(join(root, entry));
  if (seen.has(abs)) return seen;
  seen.add(abs);
  const src = await readFile(abs, "utf8");
  for (const m of src.matchAll(/(?:from\s+|import\s*\(\s*)["'](\.[^"']+)["']/g)) {
    const rel = normalize(join(dirname(entry), m[1]));
    if (!existsSync(join(root, rel))) throw new Error(`${entry} imports missing ${m[1]}`);
    await bundleFiles(rel, seen);
  }
  return seen;
}

async function main() {
  const cfg = parseJsonc(await readFile(join(root, "wrangler.jsonc"), "utf8"));
  if (!cfg.name) fail("wrangler.jsonc: missing name");
  if (!cfg.main || !existsSync(join(root, cfg.main))) fail(`wrangler.jsonc: main ${cfg.main} not found`);
  const assets = cfg.assets?.directory;
  if (!assets || !existsSync(join(root, assets))) fail(`wrangler.jsonc: assets.directory ${assets} not found`);
  if (!cfg.compatibility_date || !/^\d{4}-\d{2}-\d{2}$/.test(cfg.compatibility_date))
    fail("wrangler.jsonc: compatibility_date missing/invalid");
  const bindings = cfg.durable_objects?.bindings || [];
  const migrated = new Set((cfg.migrations || []).flatMap(m => [...(m.new_sqlite_classes || []), ...(m.new_classes || [])]));
  for (const b of bindings)
    if (!migrated.has(b.class_name)) fail(`DO binding ${b.name}/${b.class_name} has no migration`);
  for (const cron of cfg.triggers?.crons || [])
    if (!/^[\d*/,\- ]+$/.test(cron) || cron.trim().split(/\s+/).length !== 5) fail(`bad cron: ${cron}`);
  const SECRET = /-----BEGIN|ghp_[A-Za-z0-9]{20,}|sk-[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16}/;
  for (const [k, v] of Object.entries(cfg.vars || {}))
    if (SECRET.test(String(v))) fail(`vars.${k} looks like a secret — secrets belong in Variables and Secrets, not wrangler.jsonc`);

  let files = new Set(), bytes = 0;
  try {
    files = await bundleFiles(cfg.main);
    for (const f of files) bytes += (await stat(f)).size;
  } catch (e) { fail("bundle: " + e.message); }
  console.log(`worker bundle: ${files.size} files, ${(bytes / 1024).toFixed(0)}KB raw (imports resolved offline)`);
  if (bytes > 2_500_000) fail("worker bundle raw size over 2.5MB warning threshold (free limit 3MB gzip)");

  const local = join(root, "node_modules/.bin/wrangler");
  const bin = existsSync(local) ? local : spawnSync("which", ["wrangler"]).status === 0 ? "wrangler" : null;
  if (bin) {
    const r = spawnSync(bin, ["deploy", "--dry-run", "--outdir", "/tmp/sky-wrangler-dry"], { cwd: root, encoding: "utf8", timeout: 120000 });
    process.stdout.write(r.stdout || ""); process.stderr.write(r.stderr || "");
    if (r.status !== 0) fail("wrangler deploy --dry-run failed");
    else console.log("wrangler deploy --dry-run: ok");
  } else console.log("wrangler deploy --dry-run: skipped (wrangler not installed; offline bundle check above only)");
  console.log(failed ? `check:worker: ${failed} failures` : "check:worker: ok");
  process.exit(failed ? 1 : 0);
}
if (import.meta.url === `file://${process.argv[1]}`) main();
