// זרימת עדכון PWA: משתמש לא נשאר על גרסה ישנה (קרה 3 פעמים ביום אחד).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const read = p => readFile(new URL("../" + p, import.meta.url), "utf8");
const app = (await read("app.js")) + "\n" + (await read("more.js")), sw = await read("sw.js"), headers = await read("_headers");

test("version check bypasses the SW cache and runs on open/foreground/interval", () => {
  assert.match(app, /fetch\("changelog\.js\?nocache=" \+ Date\.now\(\), \{ cache: "no-store", signal: AbortSignal\.timeout/); // עם timeout (ממצא 15)
  assert.match(app, /\(swReg \|\| await swReady\)\?\.update\(\)/);
  assert.match(app, /visibilitychange/);
  assert.match(app, /pageshow/);
  assert.match(app, /setInterval\(\(\) => \{ if \(!document\.hidden\) checkForUpdate\(\); \}, 5 \* 60 \* 1000\)/);
  assert.match(app, /Date\.now\(\) - lastUpdateCheck < 60000/);
  assert.match(sw, /searchParams\.has\("nocache"\)/);
  assert.match(sw, /skipWaiting/);
  assert.match(sw, /clients\.claim/);
});

test("auto reload is once per version and never over an open sheet/modal", () => {
  // מגן לולאה עם חותמת זמן, לא חסימה לכל חיי הדף
  assert.match(app, /prev\.v === v && Date\.now\(\) - prev\.at < 2 \* 60 \* 1000/);
  assert.match(app, /"sheet", "album-sheet", "feedback-modal", "welcome", "whatsnew", "nearlist", "alerts-sheet", "settings"/);
  // כפתור הרענון לא מוחק מטמוני shell (ממצא 11): מחיקה הרסה פתיחה בלי רשת
  const apply = app.slice(app.indexOf("async function applyUpdate"), app.indexOf("function reloadOnceFor"));
  assert.doesNotMatch(apply, /caches\.delete/);
  assert.match(apply, /postMessage\("SKIP_WAITING"\)/);
  assert.match(sw, /addEventListener\("message", e => \{ if \(e\.data === "SKIP_WAITING"\) self\.skipWaiting\(\);/);
  assert.match(sw, /else if \(typeof e\.data\?\.muteHex === "string" && \/\^~\?\[0-9a-f\]\{6\}\$\/i\.test\(e\.data\.muteHex\)\) e\.waitUntil\(muteHex\(/, "2.47: mute from the in-app banner, only a valid hex");
  assert.match(app, /\$\("update-refresh"\)\.addEventListener\("click", applyUpdate\)/);
});

test("shell files are served no-cache so revalidation always happens", () => {
  for (const f of ["index.html", "sw.js", "app.js", "style.css", "changelog.js", "lang.js", "data.js", "cats.js", "config.js", "manifest.webmanifest"])
    assert.match(headers, new RegExp("/" + f.replace(".", "\\.") + "\\n  Cache-Control: no-cache"), f);
});

test("old client + newer server version is detected in one open", async () => {
  // שחזור: לקוח על 2.9.5, שרת על הגרסה הנוכחית בקובץ
  const changelog = await read("changelog.js");
  const server = changelog.match(/APP_VERSION\s*=\s*"([\d.]+)"/)[1];
  const decl = app.slice(app.indexOf("function versionNewer"), app.indexOf("function whatsNewEntries"));
  const versionNewer = vm.runInNewContext(decl + "\nversionNewer;");
  assert.equal(versionNewer(server, "2.9.5"), true);
  assert.equal(versionNewer(server, server), false);
  // גרסה נוכחית מוצגת בהגדרות כדי שאפשר יהיה לוודא
  assert.match(app, /\$\("version"\)\.textContent = t\("version"/);
  assert.match(await read("index.html"), /id="version"/);
});

test("update check runs immediately on entry, not after a delay", () => {
  assert.match(app, /\nconst updFirst = checkForUpdate\(true\);/); // מיד בכניסה, והטעינה הראשונה מחכה לו (2.46.1)
  assert.doesNotMatch(app, /setTimeout\(checkForUpdate/);
  assert.match(app, /\["pageshow", "focus", "online"\]\) addEventListener\(ev, \(\) => checkForUpdate\(\)\)/);
  // רישום SW מוקדם, לפני המפה, ותמיד מול הרשת
  assert.ok(app.indexOf('register("sw.js", { updateViaCache: "none" })') < app.indexOf("L.map("),
    "SW registration must precede map init so a CDN failure cannot block updates");
});

test("SW never stores or serves a redirected response (ERR_FAILED on navigation)", async () => {
  assert.match(sw, /async function clean\(r\)/);
  assert.match(sw, /c\.put\(p, await clean\(r\)\)/);
  assert.match(sw, /if \(cached\) return clean\(cached\);/);
  assert.match(sw, /e\.waitUntil\(keep\(key, r\)\)/, "shell miss kept in static for offline (finding 11)");
  assert.doesNotMatch(sw, /waitUntil\(fresh/, "no per-file background revalidation mixing versions (finding 3)");
  // יחידה: clean הופך תשובה מופנית לרגילה עם אותו תוכן
  const decl = sw.slice(sw.indexOf("async function clean"), sw.indexOf("// ספריית המפה"));
  const clean = vm.runInNewContext(decl + "\nclean;", { Response, Headers });
  const fake = { redirected: true, status: 200, headers: new Headers({ "content-type": "text/html", "content-length": "2" }),
    clone: () => ({ arrayBuffer: async () => new TextEncoder().encode("hi").buffer }) };
  const out = await clean(fake);
  assert.equal(out.redirected, false);
  assert.equal(await out.text(), "hi");
  assert.equal(out.headers.get("content-length"), null);
  const plain = new Response("ok");
  assert.equal(await clean(plain), plain);
});
