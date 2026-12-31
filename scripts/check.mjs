// בדיקות סטטיות קלות (ממצאים 28/35): מזהי אלמנטים, hash של מטמון shell,
// דפוסי סודות, ורשימת קבצי root מותרים לפרסום. הרצה: npm run check
import { readFile, readdir } from "node:fs/promises";
import { createHash } from "node:crypto";

const root = new URL("../", import.meta.url);
const read = p => readFile(new URL(p, root), "utf8");
export const SHELL_FILES = ["index.html", "lang.js", "style.css", "app.js", "data.js", "cats.js", "changelog.js", "config.js", "manifest.webmanifest", "privacy.html", "privacy.js", "terms.html", "terms.js"];
// קבצי lazy נכנסים ל-hash: הם נשמרים במטמון של אותה גרסה, כדי ש-app.js ישן לא ירוץ עם lazy חדש
export const LAZY_FILES = ["more.js", "extra.js", "ideas.js", "ideas2.js", "ideas3.js", "ideas4.js", "usage.js", "privacy-card.js", "ideas5.js", "ideas6.js", "ideas7.js", "sat.js", "pointer.js", "board.js", "voice.js", "cats2.js", "ui8.js", "back.js", "sentry.js", "clarity.js"];
export async function shellHash() {
  const h = createHash("sha256");
  // lib/logo-icons.mjs במקום קבצי icons/*.png: האייקונים מוטמעים שם כ-base64
  // (מגבלת העלאת בינארי דרך מחבר GitHub, ראו הקובץ), אז ה-hash עוקב אחריהם שם
  for (const f of [...SHELL_FILES, ...LAZY_FILES, "dark.css", "ui8.css", "design.css", "now.js", "less.js", "towns.js", "tiles.js", "sources.html", "sources.js", "lf.js", "fonts/rubik.css", "lib/logo-icons.mjs"]) h.update(await read(f));
  return "sky-" + h.digest("hex").slice(0, 10);
}

async function main() {
  let failed = 0;
  const fail = msg => { console.error("✖ " + msg); failed++; };
  const [html, app, sw] = await Promise.all([read("index.html"), read("app.js"), read("sw.js")]);
  // 1) כל $("id") ב-app.js קיים ב-index.html
  const ids = new Set([...html.matchAll(/id="([^"]+)"/g)].map(m => m[1]));
  for (const m of app.matchAll(/\$\("([a-z0-9-]+)"\)/g)) if (!ids.has(m[1])) fail(`app.js references missing #${m[1]}`);
  // 2) שם מטמון ה-SW נגזר מתוכן קבצי ה-shell
  const cache = sw.match(/const CACHE = "([^"]+)"/)?.[1], want = await shellHash();
  if (cache !== want) fail(`sw.js CACHE is ${cache}, content hash is ${want} — run: node scripts/bump-cache.mjs`);
  // 2ב) VERSION ב-SW חייב להיות APP_VERSION: install מאמת מולו את תוכן הרשת,
  // וסטייה ביניהם מפילה כל התקנה ומשאירה משתמשים על גרסה ישנה (ממצא 11)
  const swVer = sw.match(/const VERSION = "([\d.]+)"/)?.[1];
  const changelog = await read("changelog.js");
  const appVer = changelog.match(/APP_VERSION = "([\d.]+)"/)?.[1];
  if (!swVer || swVer !== appVer) fail(`sw.js VERSION is ${swVer}, APP_VERSION is ${appVer} — run: node scripts/bump-cache.mjs`);
  // מקור אמת יחיד לגרסה (ממצא 40): הרשומה הראשונה ב-changelog היא APP_VERSION,
  // עם he+en; רשומות ישנות ב-OLD_NEWS (more.js), לא כאן ולא בתיעוד.
  const first = changelog.match(/CHANGELOG = \[\s*\{ version: "([\d.]+)"/)?.[1];
  if (!first || first !== appVer) fail(`changelog.js first entry is ${first}, APP_VERSION is ${appVer}`);
  if (!/he: \[[^\]]+\], en: \[[^\]]+\]/.test(changelog)) fail("changelog.js current entry needs he+en");
  // 3) דפוסי סודות בקבצים שמתפרסמים
  const SECRET = [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, /\bghp_[A-Za-z0-9]{30,}/, /\bgithub_pat_[A-Za-z0-9_]{30,}/, /\bAKIA[0-9A-Z]{16}\b/, /\bxox[baprs]-[A-Za-z0-9-]{10,}/];
  for (const f of [...SHELL_FILES, "admin.html", "admin.js", "adminkit.js"]) {
    const text = await read(f);
    for (const re of SECRET) if (re.test(text)) fail(`possible secret in ${f}`);
  }
  // 4) קבצי root: רק רשימה מותרת; קובץ חדש חייב החלטה מפורשת
  const ALLOWED_ROOT = new Set([".assetsignore", ".gitignore", ".vercelignore", "_headers", "admin.html", "admin.js", "adminkit.js", "adminkit.css", "app.js", "board.js",
    "cats.js", "cats2.js", "changelog.js", "config.js", "data.js", "ideas.js", "ideas2.js", "ideas3.js", "ideas4.js", "ideas5.js", "ideas6.js", "ideas7.js", "sat.js", "tiles.js", "sentry.js", "clarity.js", "dark.css", "ui8.js", "ui8.css", "design.css", "now.js", "less.js", "towns.js", "back.js", "lf.js", "index.html", "lang.js", "manifest.webmanifest", "more.js",
    "package.json", "package-lock.json", "pointer.js", "extra.js", "privacy.html", "privacy.js", "privacy-card.js", "terms.html", "terms.js", "sources.html", "sources.js", "README.md", "style.css", "sw.js", "usage.js", "vercel.json", "voice.js", "wrangler.jsonc"]);
  for (const e of await readdir(root, { withFileTypes: true })) {
    if (e.isFile() && !ALLOWED_ROOT.has(e.name)) fail(`unexpected root file ${e.name} — decide allowlist + .assetsignore`);
  }
  // 4ב) תת־תיקיות שמתפרסמות: icons רק PNG מוכרים, legacy רק קובץ הניקוי
  const ALLOWED_DIRS = { icons: /^icon(-maskable)?-\d+\.png$|^apple-touch-icon\.png$|^og\.png$|^[bn]-(fighter|heli|jet|prop|wide)\.png$/, legacy: /^sw-cleanup\.js$/, fonts: /^rubik-(hebrew|latin)-(400|500|700)-normal\.woff2$|^rubik\.css$|^fredoka-(hebrew|latin)-wght-normal\.woff2$|^OFL\.txt$/, vendor: /^leaflet\.(js|css)$|^leaflet-LICENSE\.txt$/ };
  for (const [dir, re] of Object.entries(ALLOWED_DIRS)) {
    for (const e of await readdir(new URL(dir + "/", root), { withFileTypes: true })) {
      if (!e.isFile() || !re.test(e.name)) fail(`unexpected published file ${dir}/${e.name}`);
    }
  }
  // 5) אין סקריפט inline בשום דף: ה-CSP חוסם אותו (דף הפרטיות נטען ריק בגלל זה)
  for (const f of ["index.html", "privacy.html", "terms.html", "sources.html", "admin.html"]) {
    const text = await read(f);
    if (/<script(?![^>]*\bsrc=)[^>]*>/.test(text)) fail(`inline <script> in ${f} — CSP will block it`);
  }
  // 6) גיבוי פוש לעולם לא מתפרסם (ממצא 6): התבנית חייבת להיות בכל ignore
  for (const f of [".gitignore", ".assetsignore", ".vercelignore"])
    if (!(await read(f)).includes("*backup*.json")) fail(`${f} missing *backup*.json ignore`);
  console.log(failed ? `check: ${failed} failures` : "check: ok");
  process.exit(failed ? 1 : 0);
}
if (import.meta.url === `file://${process.argv[1]}`) main();
