// קובע את שם מטמון ה-service worker לפי hash תוכן קבצי ה-shell, ואת VERSION
// לפי APP_VERSION ב-changelog.js (install של ה-SW מאמת מולו את תוכן הרשת).
// להריץ אחרי כל שינוי בקובץ shell, במקום להעלות מספר ידנית.
import { readFile, writeFile } from "node:fs/promises";
import { shellHash } from "./check.mjs";
const url = new URL("../sw.js", import.meta.url);
const sw = await readFile(url, "utf8");
const want = await shellHash();
const changelog = await readFile(new URL("../changelog.js", import.meta.url), "utf8");
const ver = changelog.match(/APP_VERSION = "([\d.]+)"/)[1];
await writeFile(url, sw.replace(/const CACHE = "[^"]+"/, `const CACHE = "${want}"`)
  .replace(/const VERSION = "[\d.]+"/, `const VERSION = "${ver}"`));
console.log("CACHE =", want, "VERSION =", ver);
