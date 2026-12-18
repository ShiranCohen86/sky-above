// זרימת עדכון PWA: משתמש לא נשאר על גרסה ישנה (קרה 3 פעמים ביום אחד).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const read = p => readFile(new URL("../" + p, import.meta.url), "utf8");
const app = await read("app.js"), sw = await read("sw.js"), headers = await read("_headers");

test("version check bypasses the SW cache and runs on open/foreground/interval", () => {
  assert.match(app, /fetch\("changelog\.js\?nocache=" \+ Date\.now\(\), \{ cache: "no-store" \}\)/);
  assert.match(app, /swReg\?\.update\(\)/);
  assert.match(app, /visibilitychange/);
  assert.match(app, /pageshow/);
  assert.match(app, /setInterval\(checkForUpdate, 5 \* 60 \* 1000\)/);
  assert.match(sw, /searchParams\.has\("nocache"\)/);
  assert.match(sw, /skipWaiting/);
  assert.match(sw, /clients\.claim/);
});

test("auto reload is once per version and never over an open sheet/modal", () => {
  assert.match(app, /sessionStorage\.getItem\("sky-updated-to"\) === v/);
  assert.match(app, /"sheet", "feedback-modal", "welcome", "whatsnew", "nearlist", "alerts-sheet", "settings"/);
  // כפתור הרענון מוחק מטמון shell אבל שומר היסטוריית התראות
  assert.match(app, /k !== "sky-recent"/);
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
  const decl = app.slice(app.indexOf("function versionNewer"), app.indexOf("// הרשומות"));
  const versionNewer = vm.runInNewContext(decl + "\nversionNewer;");
  assert.equal(versionNewer(server, "2.9.5"), true);
  assert.equal(versionNewer(server, server), false);
  // גרסה נוכחית מוצגת בהגדרות כדי שאפשר יהיה לוודא
  assert.match(app, /\$\("version"\)\.textContent = t\("version"/);
  assert.match(await read("index.html"), /id="version"/);
});
