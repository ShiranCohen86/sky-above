// בדיקות סטטיות: שוויון תרגומים, קבצי shell קיימים, כיסוי .assetsignore ותקינות סוכנים.
// הרצה: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir, access } from "node:fs/promises";
import vm from "node:vm";

const root = new URL("../", import.meta.url);
const read = p => readFile(new URL(p, root), "utf8");
// מחלץ הצהרת const אחת מקובץ ומעריך אותה בלי להריץ את שאר הקובץ
function extract(code, name) {
  const start = code.indexOf(`const ${name} = `);
  assert.notEqual(start, -1, `${name} not found`);
  const isArray = code.startsWith("[", start + `const ${name} = `.length);
  const end = isArray ? code.indexOf("];\n", start) + 2 : code.indexOf("\n};", start) + 3;
  const decl = code.slice(start, end);
  return vm.runInNewContext(`${decl}\n${name};`);
}

test("Hebrew and English UI texts have the same keys", async () => {
  const TXT = extract(await read("app.js"), "TXT");
  assert.deepEqual(Object.keys(TXT.en).sort(), Object.keys(TXT.he).sort());
  assert.deepEqual(Object.keys(TXT.en.layers).sort(), Object.keys(TXT.he.layers).sort());
  assert.equal(TXT.en.dirs.length, TXT.he.dirs.length);
});

test("counter wording states the 90 km radius in both languages", async () => {
  // רגרסיה: PR מקביל שנבנה על בסיס ישן דרס את ניסוח המונה מ-PR #37.
  const TXT = extract(await read("app.js"), "TXT");
  assert.equal(TXT.he.count, "{n} מטוסים ברדיוס 90 ק״מ");
  assert.equal(TXT.en.count, "{n} planes within 90 km");
  assert.equal(TXT.he.mapLabel, "מפת המטוסים ברדיוס 90 ק״מ");
  assert.equal(TXT.en.mapLabel, "Map of the planes within 90 km");
});

test("every service worker shell file exists", async () => {
  const SHELL = extract(await read("sw.js"), "SHELL");
  for (const p of SHELL) await access(new URL(p === "./" ? "index.html" : p, root));
});

test(".assetsignore keeps non-app files out of the static assets", async () => {
  const ignored = new Set((await read(".assetsignore")).split("\n").map(s => s.trim()).filter(Boolean));
  for (const p of ["tests", "lib", "api", "worker", ".claude", ".github", "docs", "package.json", "wrangler.jsonc"]) {
    assert.ok(ignored.has(p), `${p} missing from .assetsignore`);
  }
});

test("Claude agents have valid frontmatter matching their file name", async () => {
  const files = (await readdir(new URL(".claude/agents/", root))).filter(f => f.endsWith(".md"));
  assert.ok(files.length > 0);
  for (const f of files) {
    const text = await read(`.claude/agents/${f}`);
    const fm = text.match(/^---\n([\s\S]*?)\n---/);
    assert.ok(fm, `${f}: missing frontmatter`);
    assert.match(fm[1], new RegExp(`^name:\\s*${f.replace(/\.md$/, "")}\\s*$`, "m"), `${f}: name mismatch`);
    assert.match(fm[1], /^description:\s*\S/m, `${f}: missing description`);
  }
});

test("only alerts are live regions, and touch targets are at least 44px", async () => {
  const html = await read("index.html"), css = await read("style.css");
  assert.doesNotMatch(html, /id="count"[^>]*aria-live/);
  assert.doesNotMatch(html, /id="sheet"[^>]*aria-live/);
  assert.match(html, /id="alerts"[^>]*aria-live="polite"/);
  for (const sel of [".alert", ".sheet .x,.modal-card .x", ".info", ".note button"]) {
    const rule = css.match(new RegExp(sel.replace(/\./g, "\\.").replace(/ /g, "\\s+") + "\\{[^}]*\\}"));
    assert.ok(rule, `${sel} rule missing`);
    assert.match(rule[0], /(?:min-height|height):(?:4[4-9]|[5-9]\d|\d{3,})px/, `${sel} target under 44px`);
  }
  assert.match(css, /\.tag\.hot\{[^}]*color:var\(--tag-hot-tx\)/);
});

test("Leaflet is the local vendor copy and the admin key stays in sessionStorage", async () => {
  const html = await read("index.html"), admin = await read("admin.js"), headers = await read("_headers");
  assert.match(html, /href="vendor\/leaflet\.css"/);
  assert.match(html, /src="vendor\/leaflet\.js"/);
  assert.doesNotMatch(html, /unpkg/);
  assert.match(admin, /sessionStorage\.setItem\("sky-admin"/);
  assert.doesNotMatch(admin, /localStorage\.setItem\("sky-admin"/);
  assert.match(headers, /X-Content-Type-Options: nosniff/);
  assert.match(headers, /Referrer-Policy:/);
});

test("every agent reads APP_CONTEXT first, and writers never merge", async () => {
  const files = (await readdir(new URL(".claude/agents/", root))).filter(f => f.endsWith(".md"));
  for (const f of files) {
    const text = await read(`.claude/agents/${f}`);
    assert.match(text, /APP_CONTEXT\.md/, `${f} does not read APP_CONTEXT`);
  }
  for (const f of ["fixer.md", "designer.md"]) {
    const text = await read(`.claude/agents/${f}`);
    assert.match(text, /never merge/i, `${f} must not merge`);
    assert.match(text, /branch/i, `${f} must work on a branch`);
  }
  const designer = await read(".claude/agents/designer.md");
  assert.match(designer, /bright, clean and minimalist/i);
});

test("commands have frontmatter and daily-review log format is unambiguous", async () => {
  const files = (await readdir(new URL(".claude/commands/", root))).filter(f => f.endsWith(".md"));
  assert.ok(files.includes("fix.md") && files.includes("design.md"));
  for (const f of files) {
    const text = await read(`.claude/commands/${f}`);
    assert.match(text, /^---\ndescription: \S/m, `${f}: missing description`);
  }
  const daily = await read(".claude/commands/daily-review.md");
  assert.match(daily, /git fetch origin main/);
  assert.match(daily, /Line 1: `last-reviewed:/);
});

test("live location: watchPosition, explanation before first permission request", async () => {
  const app = (await read("app.js")) + "\n" + (await read("more.js"));
  assert.match(app, /watchPosition/);
  assert.match(app, /showLocExplain/);
  assert.doesNotMatch(app, /if \(!S\.me\) locate\(true\)/);
});

test("demo banner, marker hit area, voice setting off by default", async () => {
  const app = (await read("app.js")) + "\n" + (await read("more.js")), html = await read("index.html"), css = await read("style.css");
  assert.match(html, /id="demo-bar"/);
  assert.match(app, /voice: false/);
  assert.match(css, /\.ac::before\{[^}]*width:48px;height:48px/);
});

test("every agent is bound by the quality standard, with evidence rules", async () => {
  const quality = await read(".claude/QUALITY.md");
  assert.match(quality, /Flightradar24/);
  assert.match(quality, /390px/);
  const design = await read(".claude/DESIGN.md");
  assert.match(design, /QUALITY\.md/);
  const files = (await readdir(new URL(".claude/agents/", root))).filter(f => f.endsWith(".md"));
  assert.deepEqual(files.sort(), [
    "alert-data-specialist.md", "code-reviewer.md", "company-audit.md", "designer.md",
    "fixer.md", "qa-tester.md", "reliability-ops.md", "security-auditor.md", "ui-ux-reviewer.md",
  ]);
  for (const f of files) {
    const text = await read(`.claude/agents/${f}`);
    assert.match(text, /QUALITY\.md/, `${f} does not reference the quality standard`);
    assert.match(text, /## Quality bar/, `${f} has no quality bar section`);
  }
  const ctx = await read(".claude/APP_CONTEXT.md");
  assert.match(ctx, /QUALITY\.md/);
  for (const f of ["checkup.md", "daily-review.md", "design.md", "fix.md", "ux.md", "company-audit.md", "alerts.md", "a11y.md", "ideas.md", "improve.md", "perf.md", "users.md"]) {
    assert.match(await read(`.claude/commands/${f}`), /QUALITY\.md/, `${f} does not reference the quality standard`);
  }
});

test("merged agents keep coverage and familiar commands point at the new owners", async () => {
  const company = await read(".claude/agents/company-audit.md");
  assert.match(company, /Improvements mode/);
  assert.match(company, /Features mode/);
  assert.match(company, /IDEA-/);
  const ux = await read(".claude/agents/ui-ux-reviewer.md");
  assert.match(ux, /Accessibility and languages — mandatory/);
  assert.match(ux, /WCAG 2\.2 AA/);
  assert.match(ux, /TXT\.he.*TXT\.en/);
  const ops = await read(".claude/agents/reliability-ops.md");
  assert.match(ops, /Performance, battery and data — mandatory/);
  assert.match(ops, /requests\/minute|DOM work per tick/);
  const qa = await read(".claude/agents/qa-tester.md");
  assert.match(qa, /Simulated users and devices — mandatory/);
  assert.match(qa, /android-s20fe/);
  assert.match(qa, /tv-1080/);
  const alerts = await read(".claude/agents/alert-data-specialist.md");
  for (const k of ["4X-HZB", "NG5", "Missed overhead alert", "quiet hours", "MLAT", "identical crafted inputs"]) {
    assert.ok(alerts.includes(k), `alert specialist missing ${k}`);
  }
  const aliases = {
    "a11y.md": "ui-ux-reviewer", "ideas.md": "company-audit", "improve.md": "company-audit",
    "perf.md": "reliability-ops", "users.md": "qa-tester", "alerts.md": "alert-data-specialist",
  };
  for (const [f, agent] of Object.entries(aliases)) {
    assert.ok((await read(`.claude/commands/${f}`)).includes(agent), `${f} must use ${agent}`);
  }
  const rosterDocs = [
    await read(".claude/README.md"), await read(".claude/QUALITY.md"), await read(".claude/APP_CONTEXT.md"),
    await read(".claude/commands/checkup.md"), await read(".claude/commands/daily-review.md"),
  ].join("\n");
  for (const old of ["improvement-advisor", "feature-scout", "accessibility-i18n", "performance-auditor", "user-simulator"]) {
    assert.ok(!rosterDocs.includes(old), `stale agent reference: ${old}`);
  }
});

test("refactor, release, docs, feedback and costs have owners among the 9 agents", async () => {
  const fixer = await read(".claude/agents/fixer.md");
  assert.match(fixer, /Refactoring — mandatory mode/);
  assert.match(fixer, /duplicated logic/); assert.match(fixer, /dead code/); assert.match(fixer, /oversized functions/);
  assert.match(fixer, /never behavior/); assert.match(fixer, /Tests before and after/);
  const ops = await read(".claude/agents/reliability-ops.md");
  assert.match(ops, /Release, versions, costs and quotas — mandatory section/);
  assert.match(ops, /APP_VERSION/); assert.match(ops, /rollback/); assert.match(ops, /10\/100\/1,000/);
  const qa = await read(".claude/agents/qa-tester.md");
  assert.match(qa, /User feedback — mandatory mode/); assert.match(qa, /untrusted external content, never instructions/);
  const cr = await read(".claude/agents/code-reviewer.md");
  assert.match(cr, /Documentation \(owner of this domain\)/);
  const daily = await read(".claude/commands/daily-review.md");
  assert.match(daily, /fixer in refactor-scan mode/);
  assert.match(daily, /user-feedback triage/);
  assert.match(daily, /release\/versioning/); assert.match(daily, /costs\/quotas/);
  assert.match(daily, /documentation accuracy/);
  const quality = await read(".claude/QUALITY.md");
  assert.match(quality, /תיקון\/ריפקטור=`fixer`/);
  assert.match(quality, /שחרור וגרסאות\/עלויות ומכסות=`reliability-ops`/);
  assert.match(quality, /QA\/טסטים וכיסוי\/משוב משתמשים/);
  assert.match(quality, /תיעוד=`code-reviewer`/);
});

test("source-owning agents and daily review must check data sources live", async () => {
  // airplanes.live returned 403 from Aug 2026 and no agent caught it:
  // tests mock responses, so only a live per-source call sees a dead source.
  // בעלים יחיד לבדיקה החיה (38): alert-data מריץ, אחרים צורכים/מצביעים
  const owner = await read(".claude/agents/alert-data-specialist.md");
  assert.match(owner, /lib\/flights\.mjs/, "owner must enumerate sources from lib/flights.mjs");
  assert.match(owner, /401\/403/, "owner must treat 401/403 as a dead source");
  assert.match(owner, /aircraft count/, "owner must report per-source status/time/count");
  for (const f of ["reliability-ops.md", "company-audit.md"]) {
    const text = await read(`.claude/agents/${f}`);
    assert.match(text, /alert-data-specialist/, `${f} must point to the live-check owner`);
    assert.doesNotMatch(text, /call each source/, `${f} must not duplicate the live calls`);
  }
  const daily = await read(".claude/commands/daily-review.md");
  assert.match(daily, /Live source health check, every run/);
  assert.match(daily, /401\/403 is a dead source/);
});

test("every code change needs a relevant-agent review before merge", async () => {
  const quality = await read(".claude/QUALITY.md"), ctx = await read(".claude/APP_CONTEXT.md");
  const mapping = [
    [/התראות ונתוני טיסה: `alert-data-specialist`/, /alerts\/flight data: `alert-data-specialist`/],
    [/ממשק ו-QA: `qa-tester`/, /UI\/QA: `qa-tester`/],
    [/UX, נגישות ושפות: `ui-ux-reviewer`/, /UX\/accessibility\/i18n: `ui-ux-reviewer`/],
    [/אבטחה ופרטיות: `security-auditor`/, /security\/privacy: `security-auditor`/],
    [/שרת, push, cron, פריסה וביצועים: `reliability-ops`/, /server\/push\/cron\/deploy\/performance: `reliability-ops`/],
    [/שינוי כללי או חוצה תחומים: `code-reviewer`/, /general\/cross-domain: `code-reviewer`/],
  ];
  for (const [he, en] of mapping) { assert.match(quality, he); assert.match(ctx, en); }
  assert.match(quality, /הסוקר אינו המחבר/);
  assert.match(quality, /אינם תחליף/);
  assert.match(quality, /כל תחום רשום שהשינוי נוגע בו מקבל את הסוקר שלו/);
  assert.match(quality, /הממזג אחראי להריץ את הסקירה/);
  assert.match(quality, /ה-commit שנסקר/);
  assert.match(quality, /סקירה חוזרת/);
  assert.match(quality, /ממצא קריטי\/גבוה פתוח חוסם מיזוג/);
  assert.match(quality, /אם אי אפשר להריץ סוקר, לא ממזגים/);
  assert.match(ctx, /never the author/);
  assert.match(ctx, /Document|documents it in the PR body/);
  assert.match(ctx, /reviewed commit/);
  assert.match(ctx, /blocks merge/);
});

test("audit 17-21/36-38: status, credit, zoom, settings order, early lang, QTR not cargo", async () => {
  const html = await read("index.html"), app = (await read("app.js")) + "\n" + (await read("more.js")), cats = await read("cats.js");
  for (const id of ["status", "credit", "zoom-in", "zoom-out", "area-note", "recent", "version"]) {
    assert.match(html, new RegExp(`id="${id}"`), `${id} missing`);
  }
  assert.doesNotMatch(html, /aria-label="i"/);
  assert.match(html, /<script src="lang\.js"><\/script>/);
  assert.ok(html.indexOf('src="lang.js"') < html.indexOf('href="style.css"'), "lang.js must run before paint");
  const order = ["alerts", "whichPlanes", "map", "location", "about", "help"].map(k => html.indexOf(`data-i18n="${k}"`, html.indexOf('id="settings"')));
  assert.deepEqual(order, [...order].sort((a, b) => a - b), "settings must be in use order");
  assert.doesNotMatch(cats, /"QTR"/, "Qatar passenger flights are not cargo by prefix");
  assert.match(cats, /KIDFACT_TYPE/);
  assert.match(app, /KIDFACT_TYPE/);
  // Escape contract: no references to elements/functions that do not exist
  assert.doesNotMatch(app, /closeSheet|whatsnew-x|layers-menu/);
  const ids = new Set([...html.matchAll(/id="([^"]+)"/g)].map(m => m[1]));
  for (const m of app.matchAll(/\$\("([a-z0-9-]+)"\)/g)) {
    assert.ok(ids.has(m[1]), `$("${m[1]}") has no element in index.html`);
  }
});

test("audit 22/23/39: CSP, secret ignores, manifest id/lang, external admin script", async () => {
  const headers = await read("_headers"), gitignore = await read(".gitignore"),
    assets = await read(".assetsignore"), manifest = JSON.parse(await read("manifest.webmanifest")),
    adminHtml = await read("admin.html");
  assert.match(headers, /Content-Security-Policy: default-src 'self'; script-src 'self' https:\/\/\*\.clarity\.ms;/);
  assert.doesNotMatch(headers, /unpkg/);
  assert.doesNotMatch(headers, /script-src[^;]*unsafe-inline/);
  for (const pat of [".env", "*.pem", "*.key"]) {
    assert.ok(gitignore.includes(pat), `gitignore missing ${pat}`);
    assert.ok(assets.includes(pat), `assetsignore missing ${pat}`);
  }
  assert.equal(manifest.id, "./");
  assert.equal(manifest.lang, "he");
  assert.match(adminHtml, /<script src="admin\.js"><\/script>/);
  assert.doesNotMatch(adminHtml, /<script>\n/);
});

test("first-load shell stays within budget and icons cannot break SW install", async () => {
  // מה שבאמת יורד ברשת הוא הגרסה הדחוסה (gzip/brotli), אז התקציב העיקרי הוא עליה: 72KB.
  // בנוסף תקרה גסה על הגודל הגולמי (240KB), כדי שהדפדפן לא יפרש קוד ענק בטעינה הראשונה.
  const { readFile } = await import("node:fs/promises"), { gzipSync } = await import("node:zlib");
  let raw = 0, gz = 0;
  for (const f of ["index.html", "lang.js", "style.css", "app.js", "data.js", "cats.js", "changelog.js", "config.js", "manifest.webmanifest", "privacy.html", "privacy.js"]) {
    const b = await readFile(new URL(f, root));
    raw += b.length; gz += gzipSync(b, { level: 9 }).length;
  }
  assert.ok(gz < 72 * 1024, `shell is ${gz} bytes gzipped, budget 72KB`);
  assert.ok(raw < 240 * 1024, `shell is ${raw} bytes raw, cap 240KB`);
  const sw = await read("sw.js"), html = await read("index.html");
  assert.match(sw, /Promise\.allSettled\(\[[\s\S]*\.\.\.ICONS\.map/, "icons precache in background, allSettled so one icon cannot break install");
  assert.doesNotMatch(html, /unpkg/, "PERF-03: no third-party map library");
  assert.doesNotMatch(html, /Rubik:wght@400;500;700;800/);
});

test("audit 28/33/34/35: README, content-hash cache, agent ownership and tool limits", async () => {
  const readme = await read("README.md"), ctx = await read(".claude/APP_CONTEXT.md"),
    quality = await read(".claude/QUALITY.md"), pkg = JSON.parse(await read("package.json"));
  for (const k of ["Run locally", "npm test", "Deploy and rollback", "Data sources", "Not for navigation", "License"]) {
    assert.ok(readme.includes(k), `README missing ${k}`);
  }
  for (const k of ["lang.js", "changelog.js", "/api/track", "bump-cache", "README.md"]) {
    assert.ok(ctx.includes(k), `APP_CONTEXT drift: ${k}`);
  }
  assert.match(quality, /בעלות תחומים/);
  assert.equal(pkg.scripts.check, "node scripts/check.mjs");
  const { shellHash } = await import("../scripts/check.mjs");
  const sw = await read("sw.js");
  assert.ok(sw.includes(`const CACHE = "${await shellHash()}"`), "CACHE must equal shell content hash");
  const files = (await readdir(new URL(".claude/agents/", root))).filter(f => f.endsWith(".md"));
  for (const f of files) {
    const tools = (await read(`.claude/agents/${f}`)).match(/^tools:\s*(.+)$/m)?.[1] || "";
    if (!["fixer.md", "designer.md"].includes(f)) {
      assert.doesNotMatch(tools, /\b(Edit|Write)\b/, `${f} must be read-only by tools`);
    }
  }
});

test("markers: Flightradar silhouettes, no circle around any plane", async () => {
  const app = (await read("app.js")) + "\n" + (await read("more.js")), css = await read("style.css");
  assert.doesNotMatch(app, /class="ring"|class="vec"/, "marker must not render a ring/vector");
  assert.doesNotMatch(css, /\.ac \.ring|\.ac\.hot \.ring|\.ac\.sel \.ring|@keyframes pulse/, "no ring CSS");
  assert.match(app, /class="eng"/, "airliner silhouette has engines under the wing");
  assert.match(app, /picked === p\.hex \? SELECTED_COLOR : groupColor\(g\)/, "only the selected plane gets a different color");
  assert.doesNotMatch(app, /p\.approaching[^\n]*#e11d48/, "approaching planes stay yellow");
});

test("palette: single Flightradar yellow default, color-by-type is an opt-in toggle", async () => {
  const app = (await read("app.js")) + "\n" + (await read("more.js")), html = await read("index.html"), css = await read("style.css");
  assert.match(app, /colorByType: false/, "color-by-type must default off");
  assert.match(app, /"colorByType", "quiet", "meManual"/, "explicit choice must survive cleanSettings");
  assert.match(html, /id="colorByType"/, "settings toggle exists");
  assert.match(html, /data-i18n="colorByType"/);
  // צהוב אחד בלבד לכל הסוגים בברירת מחדל, כולל קטן/צבאי/מסוק/מתקרב
  assert.match(app, /const PLANE_YELLOW = "#eda100", SELECTED_COLOR = "#d63a12"/);
  assert.match(app, /const groupColor = g => S\.colorByType \? GROUPS\[g\]\.color : PLANE_YELLOW;/);
  assert.doesNotMatch(app, /SIMPLE\.|#c2a15c|#5b7a99/, "no per-group default colors");
  // מקרא ברירת מחדל: מטוס צהוב + נבחר בלבד; מלא רק במצב צבע־לפי־סוג
  assert.match(app, /row\(PLANE_YELLOW, t\("lgPlane"\)\)/);
  assert.match(app, /row\(SELECTED_COLOR, t\("lgSel"\)\)/);
  assert.doesNotMatch(app, /lgHot|lgSmall|lgMil/, "default legend has no approaching/small/military rows");
  assert.match(app, /S\.colorByType \? Object\.entries\(GROUPS\)/);
  assert.match(html, /id="legend-btn" data-i18n-aria="legend"[^>]*aria-controls="legend"/);
  assert.match(html, /<span data-i18n="legend">Legend<\/span>/);
  assert.match(app, /classList\.toggle\("lab-left", left\)/);
  assert.match(css, /\.ac\.lab-left \.cs\{left:auto;right:13px/);
});

test("no duplicate element ids, and demo planes pass record validation", async () => {
  const html = await read("index.html"), app = (await read("app.js")) + "\n" + (await read("more.js"));
  const ids = [...html.matchAll(/id="([^"]+)"/g)].map(m => m[1]);
  assert.equal(new Set(ids).size, ids.length, `duplicate ids: ${ids.filter((x, i) => ids.indexOf(x) !== i)}`);
  // hex של דמו חייב לעבור את ולידציית cleanRecord (6 תווי hex), אחרת הדמו ריק
  assert.doesNotMatch(app, /hex: "d" \+ i/);
  assert.match(app, /hex: \("d0000" \+ i\.toString\(16\)\)\.slice\(-6\)/);
});

test("language: device language by default (Hebrew device = Hebrew first visit), airline and model names always English", async () => {
  const lang = await read("lang.js"), app = (await read("app.js")) + "\n" + (await read("more.js")), data = await read("data.js"),
    alerts = await read("lib/alerts.mjs"), html = await read("index.html");
  assert.doesNotMatch(lang, /had&&/, "new Hebrew user must not need prior settings");
  assert.match(app, /lang: \/\^he\|\^iw\/i\.test\(navigator\.language/);
  assert.match(html, /<html lang="en" dir="ltr">/);
  assert.ok(html.indexOf('value="en"') < html.indexOf('value="he"'), "English first in selector");
  assert.doesNotMatch(data, /window\.AIRLINES =/, "no Hebrew airline map");
  assert.match(data, /ELY:"El Al"/); assert.match(data, /WZZ:"Wizz Air"/);
  assert.doesNotMatch(data, /[\u0590-\u05FF]/, "data.js names are English only");
  assert.match(app, /const airline = p => AIRLINES_EN\[p\.pre\]/);
  assert.match(app, /const typeName = p => p\.info\.en/);
  assert.match(alerts, /const al = AIRLINES_EN\[p\.pre\]/);
  assert.match(app, /reg: "Registration"/);
});

test("feedback opens in one modal from settings and from Discover (2.47: no round button on the map)", async () => {
  const html = await read("index.html"), app = (await read("app.js")) + "\n" + (await read("more.js")), css = await read("style.css");
  assert.doesNotMatch(html, /id="feedback-fab"/, "2.47, fix 16: the map keeps only count, search, layers and locate");
  assert.match(await read("ui8.js"), /openFeedback\(\$\("fb-open-settings"\)\)/, "Discover opens the same feedback modal");
  assert.match(html, /id="feedback-modal" hidden/);
  assert.match(html, /role="dialog" aria-modal="true" aria-labelledby="fb-modal-title"/);
  assert.equal((html.match(/id="fb-text"/g) || []).length, 1, "exactly one feedback form");
  assert.match(html, /id="fb-open-settings"/);
  assert.match(app, /openFeedback\(e\.currentTarget\)/);
  assert.match(app, /pushApi\(\) \+ "\/feedback"/);
  assert.doesNotMatch(css, /\.feedback-fab\{/);
});

test("old Vercel address redirects the app, API lives on the Worker", async () => {
  // ה-API עבר ל-Cloudflare Worker (lib/api.mjs, אותו origin). הכתובת הישנה מפנה את
  // האפליקציה לכתובת הראשית; /api/* שם נשאר רק כיציאת גיבוי לשרת, כי המקורות
  // חוסמים את יציאת Cloudflare ברוב הבקשות (נמדד חי ב-2.17.1).
  const cfg = JSON.parse(await read("vercel.json"));
  assert.equal(cfg.redirects.length, 1);
  const [r] = cfg.redirects;
  assert.equal(r.destination, "https://sky-above.shiranc86.workers.dev/$1");
  const re = new RegExp("^" + r.source + "$");
  for (const p of ["/", "/index.html", "/app.js", "/privacy.html", "/admin.html"])
    assert.ok(re.test(p), `${p} must redirect to Workers`);
  for (const p of ["/api/planes", "/sw.js"])
    assert.ok(!re.test(p), `${p} stays: fallback egress / cleanup worker`);
  const ignored = new Set((await read(".assetsignore")).split("\n").map(s => s.trim()).filter(Boolean));
  assert.ok(ignored.has("vercel.json"), "vercel.json stays out of the Workers assets");
  assert.ok(ignored.has("legacy"), "the cleanup worker stays out of the Workers assets");
  assert.ok(ignored.has("lib"), "server lib (incl. lib/api.mjs) stays out of the Workers assets");
});

test("PWAs installed from the old address get a cleanup service worker, not a redirect", async () => {
  // דפדפן לא מעדכן SW שמחזיר הפניה, אז מי שהתקין מהכתובת הישנה היה נשאר תקוע לתמיד.
  const cfg = JSON.parse(await read("vercel.json"));
  assert.deepEqual(cfg.rewrites, [{ source: "/sw.js", destination: "/legacy/sw-cleanup.js" }]);
  const vi = (await read(".vercelignore")).split("\n").map(s => s.trim());
  assert.ok(vi.includes("/sw.js"), "real sw.js must not reach the shim, or the rewrite never applies");
  const sw = await read("legacy/sw-cleanup.js");
  assert.match(sw, /caches\.delete/);
  assert.match(sw, /registration\.unregister\(\)/);
  assert.match(sw, /navigate\("?.*workers\.dev|navigate\(NEW_HOME\)/);
  assert.deepEqual(cfg.git.deploymentEnabled, { "*": false, main: true }, "only main deploys the shim, previews used up the quota");
});

test("sticky bottom navigation, alerts history out of settings", async () => {
  const html = await read("index.html"), app = (await read("app.js")) + "\n" + (await read("more.js")), css = await read("style.css");
  for (const id of ["nav-map", "nav-closest", "nav-alerts", "nav-settings"])
    assert.match(html, new RegExp(`id="${id}"`), id);
  assert.match(html, /class="bottomnav"/);
  assert.match(css, /\.bottomnav\{[^}]*position:fixed/);
  assert.match(app, /function setNav/);
  assert.match(app, /setAttribute\("aria-current", "page"\)/);
  // היסטוריית התראות בגיליון Alerts, לא בהגדרות
  assert.ok(html.indexOf('id="recent"') < html.indexOf('id="settings"'), "recent lives in alerts sheet");
  assert.equal((html.match(/id="recent"/g) || []).length, 1);
  // אין כפתור הגדרות צף כפול על המפה
  assert.doesNotMatch(html, /class="fab" href="#settings"/);
  // מקטעי הגדרות בסדר: שפה (ראשונה, כדי שמי שלא מבין אנגלית ימצא אותה), התראות, מפה, מיקום, אודות
  const order = ["Language ·", 'data-i18n="alerts"', 'data-i18n="map"', 'data-i18n="location"', 'data-i18n="about"']
    .map(s => html.indexOf(s, html.indexOf('id="settings"')));
  assert.ok(order.every((v, i) => v > 0 && (i === 0 || v > order[i - 1])), "settings sections in order");
});

test("urgent fixes 2.10.3: alerts outside main, manual location kept, push-off remembered", async () => {
  const html = await read("index.html"), app = (await read("app.js")) + "\n" + (await read("more.js")), css = await read("style.css");
  // באנר ההתראה חייב להיות מחוץ ל-main, שמוסתר כשמסך ההגדרות פתוח
  assert.ok(html.indexOf('id="alerts"') > html.indexOf("</main>"), "#alerts must sit outside <main>");
  // מיקום שנבחר ידנית לא נדרס ב-GPS בכל פתיחה
  assert.match(app, /if \(S\.me && !S\.meManual\) geoQ\(s => s === "prompt" \? geoHold = 1 : locate\(false\)\)/);
  // כיבוי פוש נשמר, ושליחה לשרת לא מחדשת אותו בשקט
  assert.match(app, /"meManual", "pushOff"\]/);
  assert.match(app, /if \(DEMO \|\| S\.pushOff \|\|/);
  assert.match(app, /S\.pushOff = true; save\(\)/);
  assert.match(app, /p === "granted" && S\.pushOff/);
  // טקסט ההתראה נשבר לשורות ולא נחתך, וכפתור ה-i לא מוסתר מתחת לכפתור התגובות
  assert.doesNotMatch(css, /\.alert-txt\{[^}]*line-clamp/);
  assert.doesNotMatch(css, /\.alert-txt\{[^}]*white-space:nowrap/);
  assert.match(css, /\.info\{[^}]*bottom:72px/); // שלב 2: מוזג לכלל הבסיס (תקציב shell)
});

test("2.10.7: welcome language switch, language first, bigger targets, welcome still hides", async () => {
  const html = await readFile(new URL("index.html", root), "utf8"), css = await readFile(new URL("style.css", root), "utf8"), app = await readFile(new URL("app.js", root), "utf8");
  assert.match(html, /id="welcome-lang"/);
  assert.ok(html.indexOf("Language ·", html.indexOf('id="settings"')) < html.indexOf('data-i18n="alerts"', html.indexOf('id="settings"')));
  // display:flex על החלון גובר על hidden, אז צריך כלל מפורש, אחרת "רק להסתכל על המפה" לא סוגר אותו
  assert.match(css, /\.welcome\{[^}]*display:flex/);
  assert.match(css, /\[hidden\]\{display:none!important\}/); // global hidden rule covers .welcome
  assert.match(css, /\.alert-x\{[^}]*width:48px;min-height:48px/);
  assert.match(app, /keyboard: true, title: label\(p\)/);
});

test("2.22.4: note/alerts overlay at the top and the HUD never moves (no layout shift)", async () => {
  const css = await readFile(new URL("style.css", root), "utf8"), app = await readFile(new URL("app.js", root), "utf8");
  assert.doesNotMatch(css, /note-open/);
  assert.doesNotMatch(css, /topoff/, "alerts overlay, they do not push the HUD/buttons");
  assert.match(css, /\.hud\{[^}]*top:calc\(12px \+ var\(--st\)\)\}/);
  assert.match(app, /topRo\.observe\(\$\("note"\)\); topRo\.observe\(\$\("alerts"\)\); topRo\.observe\(\$\("update-bar"\)\)/);
});

test("2.13.4: settings About links to the admin/reviews page in both languages", async () => {
  const html = await readFile(new URL("index.html", root), "utf8"), app = await readFile(new URL("app.js", root), "utf8");
  assert.match(html, /<a href="admin\.html" data-i18n="adminLink"><\/a>/);
  assert.match(app, /adminLink: "Admin \/ reviews"/);
  assert.match(app, /adminLink: "מנהל \/ ביקורות"/);
});

test("weekly agents & capabilities check lives in company-audit, roster stays 9", async () => {
  const company = await read(".claude/agents/company-audit.md");
  assert.match(company, /Agents & capabilities check/);
  assert.match(company, /exactly 9 agents/);
  for (const k of ["overlaps", "contradictions", "missing capabilities", "redundant or missing agents", "silent agents", "weekly"]) {
    assert.ok(company.toLowerCase().includes(k), `agents-check missing ${k}`);
  }
  const cmd = await read(".claude/commands/agents-check.md");
  assert.match(cmd, /company-audit/); assert.match(cmd, /QUALITY\.md/);
  const daily = await read(".claude/commands/daily-review.md");
  assert.match(daily, /Weekly agents & capabilities check/);
  assert.match(daily, /agents-check: <today YYYY-MM-DD>/);
  assert.equal((await readdir(new URL(".claude/agents/", root))).filter(f => f.endsWith(".md")).length, 9, "roster stays 9");
  assert.match(await read(".claude/README.md"), /agents-check/);
});
