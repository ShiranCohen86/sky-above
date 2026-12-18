// קובע את שם מטמון ה-service worker לפי hash תוכן קבצי ה-shell.
// להריץ אחרי כל שינוי בקובץ shell, במקום להעלות מספר ידנית.
import { readFile, writeFile } from "node:fs/promises";
import { shellHash } from "./check.mjs";
const url = new URL("../sw.js", import.meta.url);
const sw = await readFile(url, "utf8");
const want = await shellHash();
await writeFile(url, sw.replace(/const CACHE = "[^"]+"/, `const CACHE = "${want}"`));
console.log("CACHE =", want);
