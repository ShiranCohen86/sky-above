// בדיקת דפדפן קטנה על ?demo=1: שגיאות console, מונה, רשימה נגישה, Escape והחזרת פוקוס.
// הרצה: npm i -D playwright-core (או NODE_PATH) ואז node scripts/demo-check.mjs [url]
// בלי תלות מוצר: זה כלי בדיקה בלבד, לא חלק מהאפליקציה.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";

let chromium;
try { ({ chromium } = await import(process.env.PLAYWRIGHT_CORE || "playwright-core")); }
catch { console.error("playwright-core not installed; run: npm i -D playwright-core"); process.exit(2); }

const root = process.cwd();
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".webmanifest": "application/manifest+json", ".png": "image/png", ".svg": "image/svg+xml" };
const srv = createServer(async (req, res) => {
  const path = new URL(req.url, "http://x").pathname;
  try {
    const file = join(root, path === "/" ? "index.html" : path);
    res.writeHead(200, { "Content-Type": MIME[extname(file)] || "application/octet-stream" });
    res.end(await readFile(file));
  } catch { res.writeHead(404); res.end(); }
});
await new Promise(r => srv.listen(0, "127.0.0.1", r));
const base = process.argv[2] || `http://127.0.0.1:${srv.address().port}`;

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ["--no-sandbox"] });
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
const errors = [];
page.on("console", m => { if (m.type() === "error" && !m.text().startsWith("Failed to load resource")) errors.push(m.text()); }); // אריחי מפה הם רשת, לא שגיאת אפליקציה
page.on("pageerror", e => errors.push(String(e)));
// סביבות בלי גישה ל-CDN: LEAFLET_JS/LEAFLET_CSS מצביעים על עותק מקומי
if (process.env.LEAFLET_JS) {
  const js = await readFile(process.env.LEAFLET_JS, "utf8");
  const css = process.env.LEAFLET_CSS ? await readFile(process.env.LEAFLET_CSS, "utf8") : "";
  await page.route(/unpkg\.com.*leaflet.*\.js/, r => r.fulfill({ contentType: "text/javascript", body: js }));
  await page.route(/unpkg\.com.*leaflet.*\.css/, r => r.fulfill({ contentType: "text/css", body: css }));
  await page.route(/fonts\.googleapis|fonts\.gstatic/, r => r.fulfill({ contentType: "text/css", body: "" }));
}
await page.goto(`${base}/?demo=1`, { waitUntil: "networkidle", timeout: 30000 }).catch(() => {});
await page.waitForTimeout(6000);
const count = await page.textContent("#count");
await page.click("#count");
await page.waitForTimeout(500);
const rows = await page.locator(".near-row").count();
await page.keyboard.press("Escape");
await page.waitForTimeout(300);
const listHidden = await page.evaluate(() => document.getElementById("nearlist").hidden);
const focusBack = await page.evaluate(() => document.activeElement?.id);
await page.screenshot({ path: "demo-check-390.png" });
await browser.close(); srv.close();
console.log(JSON.stringify({ count, rows, listHidden, focusBack, errors }, null, 2));
if (errors.length || !rows || !listHidden || focusBack !== "count") process.exit(1);
