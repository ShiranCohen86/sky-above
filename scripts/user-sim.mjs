// סימולציית משתמשים: מריצה את האפליקציה כמו משתמשים אמיתיים על הרבה מכשירים ומערכות.
// משתמש פחות טכנולוגי (עברית, מקיש על מה שבולט) ומשתמש טכנולוגי (אנגלית, מנסה הכל),
// על אנדרואיד, iPhone/iPad, טאבלט, מחשב (Chrome/Firefox/Safari) וטלוויזיה (שלט = מקלדת).
// הנתונים מדומים: אין פנייה לשרתים החיים ואין רישום לפוש אמיתי.
//
// הרצה: npm i --no-save playwright && npx playwright install chromium webkit firefox
//        node scripts/user-sim.mjs [--devices=android-s20fe,iphone-14] [--personas=novice,tech] [--out=user-sim-report]
// התוצאה: report.md + report.json + צילומי מסך לכל מכשיר ומשתמש בתיקיית --out.
// זה כלי בדיקה בלבד, לא חלק מהאפליקציה. קוד יציאה (ממצא 13): 1 על קריסה/שגיאת JS/צעד נכשל,
// 2 על תקלה בכלי עצמו (אין הרצות או כולן קרסו), 0 אחרת. warn/בעיות תצוגה/לא-נבדק בדוח בלבד.
import { createServer } from "node:http";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { simExitCode } from "./user-sim-exit.mjs";

let pw;
for (const name of [process.env.PLAYWRIGHT_MODULE, "playwright", "playwright-core"].filter(Boolean)) {
  try { pw = await import(name); pw = pw.default || pw; break; } catch {}
}
if (!pw?.chromium) { console.error("playwright not installed; run: npm i --no-save playwright && npx playwright install chromium webkit firefox"); process.exit(2); }
const { devices } = pw;

const arg = (k, d) => (process.argv.find(a => a.startsWith(`--${k}=`)) || "").split("=")[1] || d;
const OUT = arg("out", "user-sim-report");
// --log-shots: מדפיס צילומים מוקטנים של צעדים בעייתיים ללוג (לסביבה שקוראת לוגים אבל לא artifacts)
const LOG_SHOTS = process.argv.includes("--log-shots");
const logShots = [];

// ---------- מכשירים ----------
const TIZEN_UA = "Mozilla/5.0 (SMART-TV; LINUX; Tizen 7.0) AppleWebKit/537.36 (KHTML, like Gecko) 94.0.4606.31/7.0 TV Safari/537.36";
const DEVICES = {
  "android-s20fe": { he: "Galaxy S20 FE (אנדרואיד, Chrome)", os: "Android", kind: "phone", browser: "chromium",
    ctx: { viewport: { width: 412, height: 914 }, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true,
      userAgent: "Mozilla/5.0 (Linux; Android 13; SM-G780G) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36" } },
  "phone-390": { he: "טלפון 390px (שער איכות)", os: "Android", kind: "phone", browser: "chromium",
    ctx: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
      userAgent: "Mozilla/5.0 (Linux; Android 13; SM-G780G) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36" } },
  "android-small": { he: "טלפון אנדרואיד קטן (Galaxy S8)", os: "Android", kind: "phone", browser: "chromium", ctx: devices["Galaxy S8"] },
  "android-tablet": { he: "טאבלט אנדרואיד (Galaxy Tab S4)", os: "Android", kind: "tablet", browser: "chromium", ctx: devices["Galaxy Tab S4"] },
  "iphone-14": { he: "iPhone 14 (iOS, Safari)", os: "iOS", kind: "phone", browser: "webkit", ctx: devices["iPhone 14"] },
  "iphone-se": { he: "iPhone SE (מסך קטן)", os: "iOS", kind: "phone", browser: "webkit", ctx: devices["iPhone SE"] },
  "ipad-mini": { he: "iPad Mini (iPadOS)", os: "iPadOS", kind: "tablet", browser: "webkit", ctx: devices["iPad Mini"] },
  "desktop-chrome": { he: "מחשב, Chrome", os: "Windows/Linux", kind: "desktop", browser: "chromium", ctx: devices["Desktop Chrome"] },
  "desktop-firefox": { he: "מחשב, Firefox", os: "Windows/Linux", kind: "desktop", browser: "firefox", ctx: devices["Desktop Firefox"] },
  "desktop-safari": { he: "Mac, Safari", os: "macOS", kind: "desktop", browser: "webkit", ctx: devices["Desktop Safari"] },
  "tv-1080": { he: "טלוויזיה חכמה (Tizen, שלט)", os: "Tizen TV", kind: "tv", browser: "chromium",
    ctx: { viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1, isMobile: false, hasTouch: false, userAgent: TIZEN_UA } },
};
const PERSONAS = {
  novice: { he: "משתמש פחות טכנולוגי", locale: "he-IL" },
  tech: { he: "משתמש טכנולוגי", locale: "en-US" },
};
const pickList = (v, all) => (v ? v.split(",").map(s => s.trim()).filter(Boolean) : Object.keys(all)).filter(k => all[k]);
const devList = pickList(arg("devices"), DEVICES), perList = pickList(arg("personas"), PERSONAS);

// ---------- שרת סטטי ונתונים מדומים ----------
const root = process.cwd();
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".webmanifest": "application/manifest+json", ".png": "image/png", ".svg": "image/svg+xml", ".json": "application/json" };
const srv = createServer(async (req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, "http://x").pathname)).replace(/^(\.\.[/\\])+/, "");
  try {
    const file = join(root, path === "/" ? "index.html" : path);
    if (!file.startsWith(root)) throw 0;
    const body = await readFile(file); // קודם הקובץ, אחר כך כותרות: קובץ חסר לא מפיל את השרת
    res.writeHead(200, { "Content-Type": MIME[extname(file)] || "application/octet-stream" });
    res.end(body);
  } catch { if (!res.headersSent) res.writeHead(404); res.end(); }
});
await new Promise(r => srv.listen(0, "127.0.0.1", r));
const BASE = `http://127.0.0.1:${srv.address().port}`;

const HOME = { latitude: 32.0853, longitude: 34.7818 }; // תל אביב
const FLEET = [ // [callsign, registration, type, mil, alt ft, kt, km from home, bearing deg]
  ["ELY001", "4X-EKA", "B738", 0, 6500, 250, 4, 40], ["UAE7FC", "A6-EQA", "B77W", 0, 33000, 470, 18, 200],
  ["IAF101", "", "F16", 1, 9000, 480, 9, 120], ["", "4X-CBZ", "C172", 0, 1500, 95, 6, 300],
  ["RCH455", "", "C17", 1, 22000, 420, 30, 80], ["ISR202", "4X-ABF", "A320", 0, 12000, 300, 22, 10],
  ["", "", "H60", 1, 1200, 110, 3, 250], ["CPA651", "B-KQA", "A388", 0, 37000, 490, 45, 160],
];
function fixture(lat, lon) {
  const ky = 110.57, kx = 111.32 * Math.cos(lat * Math.PI / 180);
  return FLEET.map(([cs, r, t, mil, alt, gs, km, brg], i) => {
    const a = brg * Math.PI / 180;
    return { hex: (0xa00000 + i * 4097).toString(16), flight: cs ? cs + " " : "", r, t, dbFlags: mil, alt_baro: alt, gs,
      lat: lat + Math.cos(a) * km / ky, lon: lon + Math.sin(a) * km / kx, track: (brg + 180 + i * 7) % 360, seen: 1, seen_pos: 1 };
  });
}
const BLANK_TILE = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=", "base64");
const CORS = { "Access-Control-Allow-Origin": "*" }; // האפליקציה פונה לשרת מדומיין אחר, אז התשובה המדומה צריכה CORS
async function mockNetwork(page) {
  // Playwright בודק קודם את הנתיב שנרשם אחרון, אז הכלליים קודם ו-planes בסוף
  await page.route(/\/api\/(route|track|tlv)/, r => r.fulfill({ status: 404, headers: CORS, body: "" })); // מסלול/תמונה: כאילו אין מידע
  await page.route(/sky-above\.shiranc86\.workers\.dev/, r => r.fulfill({ status: 200, contentType: "application/json", headers: CORS, body: "{}" })); // בלי פוש/משוב אמיתי
  await page.route(/adsb\.fi|adsb\.lol|planespotters|adsbdb|hexdb|open-meteo/, r => r.fulfill({ status: 503, headers: CORS, body: "" }));
  // סריקה 6, 64: אריחי מפה מקומיים (PNG שקוף 1x1), לא תעבורה אוטומטית לשרתי Esri
  await page.route(/arcgisonline\.com|arcgis\.com/, r => r.fulfill({ status: 200, contentType: "image/png", body: BLANK_TILE }));
  await page.route(/\/api\/planes/, async r => {
    const u = new URL(r.request().url());
    const lat = +u.searchParams.get("lat") || HOME.latitude, lon = +u.searchParams.get("lon") || HOME.longitude;
    await r.fulfill({ contentType: "application/json", headers: CORS, body: JSON.stringify({ ac: fixture(lat, lon), now: Date.now(), sources: ["adsb.fi", "adsb.lol"], failed: [] }) });
  });
}

// ---------- בדיקות פריסה אחרי כל צעד ----------
async function layoutIssues(page, dev, lang) {
  return page.evaluate(({ touch, lang }) => {
    const out = [], vw = innerWidth, vh = innerHeight;
    const vis = el => { const r = el.getBoundingClientRect(), s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none" && r.bottom > 0 && r.right > 0 && r.top < vh && r.left < vw && !el.closest("[hidden]"); };
    const name = el => el.id ? "#" + el.id : (el.getAttribute("aria-label") || el.textContent || el.className || el.tagName).toString().trim().slice(0, 30);
    if (document.documentElement.scrollWidth > vw + 1) out.push({ kind: "overflow", msg: `הדף רחב מהמסך (${document.documentElement.scrollWidth}px מול ${vw}px) — יש גלילה הצידה` });
    if (touch) {
      const small = [...document.querySelectorAll("button, a[href], select, input, [role=button]")]
        .filter(el => vis(el) && !el.closest(".leaflet-control-attribution, .leaflet-marker-icon"))
        .filter(el => { const r = (el.matches("input[type=checkbox], input[type=radio]") ? el.closest("label") || el : el).getBoundingClientRect(); return r.width < 44 || r.height < 44; })
        .map(el => { const r = el.getBoundingClientRect(); return `${name(el)} ${Math.round(r.width)}×${Math.round(r.height)}`; });
      if (small.length) out.push({ kind: "small-target", msg: `כפתורים קטנים מ-44px למגע: ${small.slice(0, 6).join(", ")}${small.length > 6 ? ` ועוד ${small.length - 6}` : ""}` });
    }
    const tiny = [...document.querySelectorAll("body *")].filter(el => el.childElementCount === 0 && el.textContent.trim() && vis(el) && !el.closest(".leaflet-control-attribution, .leaflet-marker-icon") && parseFloat(getComputedStyle(el).fontSize) < 12)
      .map(el => `${name(el)} (${getComputedStyle(el).fontSize})`);
    if (tiny.length) out.push({ kind: "tiny-text", msg: `טקסט קטן מ-12px: ${[...new Set(tiny)].slice(0, 5).join(", ")}` });
    if (lang === "en") {
      const heb = [...document.querySelectorAll("body *")].filter(el => el.childElementCount === 0 && /[\u0590-\u05FF]/.test(el.textContent) && vis(el) && !el.closest("#lang, #welcome-lang, [lang=he], .leaflet-tile-pane"))
        .map(el => el.textContent.trim().slice(0, 25));
      if (heb.length) out.push({ kind: "lang-leak", msg: `עברית במצב אנגלית: ${[...new Set(heb)].slice(0, 4).join(" | ")}` });
    }
    return out;
  }, { touch: !!dev.ctx.hasTouch, lang });
}

// ---------- איך המשתמש מפעיל דברים בכל מכשיר ----------
function actor(page, dev) {
  const tv = dev.kind === "tv", touch = !!dev.ctx.hasTouch;
  async function reach(sel, max = 60) { // שלט/מקלדת: Tab עד שהפוקוס על האלמנט
    for (let i = 0; i < max; i++) {
      if (await page.evaluate(s => !!document.activeElement?.matches?.(s), sel)) return i;
      await page.keyboard.press("Tab");
    }
    return -1;
  }
  return {
    tv, touch, reach,
    async press(sel) {
      if (!sel.startsWith(".alert")) await clearOverlays(page);
      const loc = page.locator(sel).first();
      await loc.waitFor({ state: "visible", timeout: 8000 });
      if (tv) { const n = await reach(sel); if (n < 0) throw new Error(`אי אפשר להגיע עם השלט אל ${sel}`); await page.keyboard.press("Enter"); return n; }
      if (touch) await loc.tap(); else await loc.click();
      return 0;
    },
    async choose(sel, value) {
      if (tv && (await reach(sel)) < 0) throw new Error(`אי אפשר להגיע עם השלט אל ${sel}`);
      await page.locator(sel).selectOption(value);
    },
  };
}
// כמו משתמש אמיתי: סוגרים כרטיסי התראה והודעה קופצת שמכסים את מה שרוצים ללחוץ עליו
// (סריקה 6, ממצא 6: הם הופיעו מעל הפאנלים מיד אחרי מסך הפתיחה וכל לחיצה חיכתה 30 שניות)
async function clearOverlays(page) {
  await page.evaluate(() => {
    for (const x of document.querySelectorAll("#alerts .alert-x")) x.click();
    const n = document.getElementById("note"); if (n && !n.hidden && n.dataset.kind !== "data") n.hidden = true;
  }).catch(() => {});
}
const openGroup = (page, sel) => page.evaluate(s => { const d = document.querySelector(s)?.closest("details"); if (d && !d.open) d.querySelector("summary")?.click(); }, sel);
const visible = (page, sel) => page.locator(sel).first().isVisible().catch(() => false);
const waitVisible = (page, sel, ms = 6000) => page.locator(sel).first().waitFor({ state: "visible", timeout: ms });
const waitHidden = (page, sel, ms = 6000) => page.locator(sel).first().waitFor({ state: "hidden", timeout: ms });
class Warn extends Error {}
class NotTested extends Error {} // מגבלה של כלי הבדיקה, לא באג באפליקציה
const warn = m => { throw new Warn(m); };

async function pickPlaneOnMap(page, a) {
  // מקישים על המטוס הקרוב למרכז המסך, כמו משתמש (‎.ac עצמו ברוחב 0, אז מודדים את הציור)
  const box = await page.evaluate(() => {
    const els = [...document.querySelectorAll(".leaflet-marker-icon .ac svg")].map(e => e.getBoundingClientRect()).filter(r => r.width && r.top > 60 && r.bottom < innerHeight - 90 && r.left > 0 && r.right < innerWidth);
    els.sort((p, q) => Math.hypot(p.x - innerWidth / 2, p.y - innerHeight / 2) - Math.hypot(q.x - innerWidth / 2, q.y - innerHeight / 2));
    return els[0] ? { x: els[0].x + els[0].width / 2, y: els[0].y + els[0].height / 2 } : null;
  });
  if (!box) throw new Error("לא רואים אף מטוס על המפה במסך");
  await clearOverlays(page);
  if (a.touch) await page.touchscreen.tap(box.x, box.y); else await page.mouse.click(box.x, box.y);
  await waitVisible(page, "#sheet");
}
async function closeSheet(page, a) {
  await a.press("#sheet .x");
  await waitHidden(page, "#sheet");
}
async function swipe(page, sel, dy) { // גרירה באצבע מהכותרת של החלון
  // מגע אמיתי דרך CDP: מ-2.48.0 הגיליונות מאזינים ל-Pointer Events, ו-TouchEvent שנוצר ב-JS לא מייצר אותם
  let cdp;
  try { cdp = await page.context().newCDPSession(page); }
  catch { throw new NotTested("הדפדפן המדומה של אייפון לא מאפשר לדמות גרירה באצבע, לבדוק ידנית"); }
  const r = await page.locator(sel).boundingBox(), x = r.x + r.width / 2, y = r.y + 20;
  const fire = (type, yy) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y: yy }] });
  await fire("touchStart", y);
  for (let i = 1; i <= 6; i++) { await fire("touchMove", y + dy * i / 6); await page.waitForTimeout(16); }
  await fire("touchEnd");
  await cdp.detach();
  await page.waitForTimeout(100);
  return page.evaluate(s => document.querySelector(s).classList.contains("min"), sel);
}

// ---------- התרחישים ----------
const SCENARIOS = {
  novice: [
    ["first-open", "פותח את האפליקציה בפעם הראשונה", async (page) => {
      await page.goto(BASE + "/", { waitUntil: "domcontentloaded" });
      await waitVisible(page, "#welcome", 10000);
      const fits = await page.evaluate(() => { const r = document.getElementById("welcome-go").getBoundingClientRect(); return r.bottom <= innerHeight && r.top >= 0; });
      if (!fits) warn("הכפתור הראשי של מסך הפתיחה לא נראה בלי גלילה");
    }],
    ["find-hebrew", "מחפש עברית במסך הפתיחה", async (page) => {
      const lang = await page.evaluate(() => document.documentElement.lang);
      const hebrewOption = await page.locator("#welcome :text('עברית')").count();
      if (lang !== "he" && !hebrewOption) warn("משתמש שמדבר עברית מקבל מסך פתיחה באנגלית, ואין בו דרך לעבור לעברית");
    }],
    ["turn-on-alerts", "עובר שלושה צעדים: מטוס ראשון, מיקום, בחירת מטוסי קרב והתראות", async (page, a) => {
      let at = "צעד 1";
      const state = () => page.evaluate(() => { const w = document.getElementById("welcome"), g = document.getElementById("welcome-go");
        return `${w && w.hidden ? "closed" : "open"} · ${(document.getElementById("welcome-step") || {}).textContent} · go="${g && g.textContent}"${g && g.disabled ? " disabled" : ""} · perm=${"Notification" in window ? Notification.permission : "none"} · ${(w && w.innerText || "").replace(/\s+/g, " ").slice(-140)}`; }).catch(() => "");
      try {
        await a.press("#welcome-go"); // צעד 2: מיקום, עם הסבר לפני הבקשה
        await page.waitForTimeout(500); // קורא את ההסבר לפני שלוחץ (גם מגן הלחיצה הכפולה)
        at = "צעד 2"; await a.press("#welcome-go");
        at = "מעבר לצעד 3"; await waitVisible(page, "#welcome-cats", 8000); // צעד 3: קטגוריות וזמן מראש
        const chip = page.locator('#welcome-cats [data-cat="fighter"]');
        at = "בחירת מטוסי קרב"; if ((await chip.getAttribute("aria-pressed")) !== "true") await a.press('#welcome-cats [data-cat="fighter"]');
        // משתמש קורא את הבחירות לפני שלוחץ: האפליקציה מתעלמת בכוונה מלחיצה ב-350ms הראשונים של צעד (מגן לחיצה כפולה)
        await page.waitForTimeout(600);
        at = "הפעלת התראות"; await a.press("#welcome-go"); // בקשת התראות, אחרי ההסבר
        // אחרי התשובה (אישור, סירוב, או "אין התראות בדפדפן הזה") הכפתור הופך ל"סיום"; לוחצים עליו כמו משתמש
        for (let k = 0; k < 3 && await visible(page, "#welcome"); k++) {
          at = "סיום"; await page.waitForFunction(() => { const g = document.getElementById("welcome-go"); return !g || !g.disabled; }, null, { timeout: 12000 });
          await page.waitForTimeout(400); await a.press("#welcome-go");
        }
        at = "סגירת המסך"; await waitHidden(page, "#welcome", 8000);
      } catch (e) { throw new Error(`${at}: ${String(e.message || e).split("\n")[0]} | ${await state()}`); }
    }],
    ["see-planes", "רואה מטוסים על המפה", async (page) => {
      await page.waitForFunction(() => document.querySelectorAll(".leaflet-marker-icon .ac").length > 0, null, { timeout: 15000 })
        .catch(() => { throw new Error("אין מטוסים על המפה אחרי 15 שניות"); });
    }],
    ["tap-plane", "מקיש על מטוס כדי לראות מה זה", async (page, a) => {
      if (a.tv) { // בשלט: Tab עד מטוס על המפה ו-Enter
        const n = await a.reach(".leaflet-marker-icon[tabindex]", 80);
        if (n < 0) warn("בטלוויזיה אי אפשר להגיע עם השלט למטוסים שעל המפה, רק דרך 'הכי קרוב אליי'");
        await page.keyboard.press("Enter"); await waitVisible(page, "#sheet");
      } else await pickPlaneOnMap(page, a);
      const txt = (await page.locator("#sheet").innerText()).trim();
      if (txt.length < 10) throw new Error("חלון הפרטים נפתח ריק");
      const thin = await page.evaluate(() => [...document.querySelectorAll("#sheet button")].filter(b => b.offsetWidth && b.offsetWidth < 44).map(b => `${b.textContent.trim()} ${b.offsetWidth}px`));
      if (thin.length) throw new Error("כפתורים מעוכים בכרטיס המטוס: " + thin.join(", "));
    }],
    ["close-plane", "סוגר את חלון המטוס", async (page, a) => { await closeSheet(page, a); }],
    ["now", "פותח 'עכשיו' ורואה את המטוס על המפה", async (page, a) => {
      await a.press("#nav-closest"); await waitVisible(page, "#now");
      await waitVisible(page, '#now [data-a="more"]', 10000);
      if (await visible(page, "#nearlist")) throw new Error("רשימת הקרובים נפתחה מתחת ל'עכשיו'");
      await a.press('#now [data-a="more"]'); await waitHidden(page, "#now"); await waitVisible(page, "#sheet");
      await closeSheet(page, a);
    }],
    ["closest-list", "לוחץ על מונה המטוסים ובוחר מטוס מהרשימה", async (page, a) => {
      await a.press("#count");
      await waitVisible(page, "#nearlist .near-row");
      await a.press("#nearlist .near-row");
      await waitVisible(page, "#sheet");
      if (await visible(page, "#nearlist")) throw new Error("הרשימה נשארה פתוחה מתחת לחלון המטוס");
      await closeSheet(page, a);
    }],
    ["discover", "פותח 'גלו', רואה את המקטעים ופותח את לוח הטיסות", async (page, a) => {
      await page.waitForSelector("#nav-disc", { timeout: 15000 }).catch(() => { throw new Error("אין לשונית 'גלו' בסרגל"); });
      await a.press("#nav-disc"); await waitVisible(page, "#discover");
      const secs = await page.evaluate(() => [...document.querySelectorAll("#discover .u8-sec")].filter(s => !s.hidden && s.offsetHeight).length);
      if (secs < 3) throw new Error(`רק ${secs} מקטעים גלויים ב'גלו'`);
      await waitVisible(page, '#discover [data-u8="tlv"]', 15000);
      if (await visible(page, '#discover [data-u8="album"]')) throw new Error("האלבום כבוי (SCAN-107) ועדיין מוצג ב'גלו'");
      await a.press('#discover [data-u8="tlv"]'); await waitVisible(page, ".tlvboard");
      if (await visible(page, "#discover")) throw new Error("'גלו' נשאר פתוח מתחת ללוח");
      await a.press(".tlvboard .tb-x"); await waitHidden(page, ".tlvboard");
    }],
    ["switch-hebrew", "נכנס להגדרות ומחליף לעברית", async (page, a) => {
      await a.press("#nav-settings");
      await waitVisible(page, "#settings");
      const screens = await page.evaluate(() => { const r = document.getElementById("lang").getBoundingClientRect(); const s = document.querySelector("#settings .setbody") || document.scrollingElement; return Math.round((r.top + (s.scrollTop || 0)) / innerHeight * 10) / 10; });
      await openGroup(page, "#lang"); await a.choose("#lang", "he");
      await page.waitForFunction(() => document.documentElement.dir === "rtl", null, { timeout: 5000 });
      if (screens > 2) warn(`בחירת השפה נמצאת בערך ${screens} מסכים למטה בהגדרות, קשה למצוא אותה`);
    }],
    ["back-to-map", "חוזר למפה", async (page, a) => {
      await a.press("#settings .back");
      await waitHidden(page, "#settings");
      await waitVisible(page, "#map");
    }],
  ],
  tech: [
    ["open-skip", "פותח ומדלג ישר למפה", async (page, a) => {
      await page.goto(BASE + "/", { waitUntil: "domcontentloaded" });
      await waitVisible(page, "#welcome", 10000);
      await a.press("#welcome-skip");
      await waitHidden(page, "#welcome");
      await page.waitForFunction(() => document.querySelectorAll(".leaflet-marker-icon .ac").length > 0, null, { timeout: 15000 });
    }],
    ["map-info", "פותח וסוגר את 'על המפה והמקורות' (מתפריט השכבות)", async (page, a) => {
      await a.press("#layers-btn"); await waitVisible(page, "#layers");
      await page.waitForSelector('#layers [data-lx="info"]', { timeout: 8000 }).catch(() => { throw new Error("אין 'על המפה והמקורות' בתפריט השכבות"); });
      if (await visible(page, '#layers [data-lx="legend"]')) throw new Error("המקרא הוסר ועדיין מופיע בתפריט");
      await a.press('#layers [data-lx="info"]'); await waitVisible(page, "#infobox");
      await a.press("#layers-btn"); await waitHidden(page, "#infobox");
      await a.press("#layers-btn"); await waitHidden(page, "#layers");
    }],
    ["map-type", "מחליף סוג מפה", async (page, a) => {
      await a.press("#layers-btn"); await waitVisible(page, "#layers");
      await a.press('#layers [data-id="sat"][aria-checked="false"]');
      await waitHidden(page, "#layers").catch(() => warn("תפריט סוג המפה נשאר פתוח אחרי בחירה"));
    }],
    ["swipe-sheet", "בוחר מטוס וגורר את החלון למטה ובחזרה", async (page, a) => {
      if (a.tv) { await a.press("#count"); await waitVisible(page, "#nearlist .near-row"); await a.press("#nearlist .near-row"); await waitVisible(page, "#sheet"); }
      else await pickPlaneOnMap(page, a);
      if (!a.touch && !a.tv) { // עכבר: לחיצה על הידית ממזערת ומחזירה
        const min = () => page.evaluate(() => document.getElementById("sheet").classList.contains("min"));
        await a.press("#sheet > .u8-grab2"); if (!(await min())) throw new Error("לחיצת עכבר על הידית לא מזערה את החלון");
        await a.press("#sheet > .u8-grab2"); if (await min()) throw new Error("לחיצת עכבר על הידית לא החזירה את החלון");
      }
      if (!a.touch) { await page.keyboard.press("Escape"); await waitHidden(page, "#sheet"); return; }
      if (!(await swipe(page, "#sheet", 140))) throw new Error("גרירה למטה לא מזערה את החלון");
      await page.waitForTimeout(600); // מחכים שהאנימציה תיגמר, כמו שמשתמש מחכה
      const b = await page.locator("#sheet").boundingBox();
      await page.evaluate(() => { window.__ev = []; for (const t of ["touchstart", "touchend", "touchcancel", "pointerdown", "pointerup", "click"]) addEventListener(t, e => window.__ev.push(t + ":" + (e.target?.tagName || "?").toLowerCase() + (document.getElementById("sheet").classList.contains("min") ? "+min" : "")), true); });
      await page.touchscreen.tap(b.x + b.width / 2, b.y + 24);
      await page.waitForTimeout(400);
      if (!(await visible(page, "#sheet"))) throw new Error("נגיעה בפס הממוזער סגרה את החלון במקום להחזיר אותו");
      if (await page.evaluate(() => document.getElementById("sheet").classList.contains("min"))) {
        // מה יושב מעל הפס בנקודת הנגיעה, כדי שיהיה אפשר לתקן בלי לנחש
        const hit = await page.evaluate(({ x, y }) => { const e = document.elementFromPoint(x, y); return e ? (e.id ? "#" + e.id : e.tagName.toLowerCase()) + (e.className && typeof e.className === "string" ? "." + e.className.trim().split(/\s+/).join(".") : "") + (e.closest("#sheet") ? " (בתוך החלון)" : " (מחוץ לחלון)") : "כלום"; }, { x: b.x + b.width / 2, y: b.y + 24 });
        const ev = await page.evaluate(() => (window.__ev || []).join(" "));
        throw new Error("נגיעה בפס לא החזירה את החלון; בנקודת הנגיעה: " + hit + "; אירועים: " + ev);
      }
      await closeSheet(page, a);
    }],
    ["one-panel", "פותח מטוס ואז את הרשימה: רק חלון אחד פתוח", async (page, a) => {
      await a.press("#count"); await waitVisible(page, "#nearlist .near-row");
      await a.press("#nearlist .near-row"); await waitVisible(page, "#sheet");
      await a.press("#nav-alerts"); await waitVisible(page, "#alerts-sheet");
      if (await visible(page, "#sheet")) throw new Error("חלון המטוס נשאר פתוח מתחת לרשימת ההתראות");
      await a.press("#alerts-x"); await waitHidden(page, "#alerts-sheet");
    }],
    ["settings-persist", "משנה הגדרות, טוען מחדש ובודק שנשמרו", async (page, a) => {
      await a.press("#nav-settings"); await waitVisible(page, "#settings");
      const opts = await page.locator("#lead option").evaluateAll(o => o.map(x => x.value));
      const want = opts[opts.length - 1];
      await openGroup(page, "#lead"); await a.choose("#lead", want);
      await page.reload({ waitUntil: "domcontentloaded" });
      await page.waitForTimeout(1500);
      if (!(await visible(page, "#settings"))) { await a.press("#nav-settings"); await waitVisible(page, "#settings"); }
      const got = await page.locator("#lead").inputValue();
      if (got !== want) throw new Error(`ההגדרה לא נשמרה אחרי רענון (${got} במקום ${want})`);
    }],
    ["lang-roundtrip", "מחליף לעברית ובחזרה לאנגלית", async (page, a) => {
      await openGroup(page, "#lang"); await a.choose("#lang", "he");
      await page.waitForFunction(() => document.documentElement.dir === "rtl", null, { timeout: 5000 });
      await a.choose("#lang", "en");
      await page.waitForFunction(() => document.documentElement.dir === "ltr", null, { timeout: 5000 });
      await a.press("#settings .back"); await waitHidden(page, "#settings");
    }],
    ["feedback", "פותח את חלון המשוב וסוגר בלי לשלוח", async (page, a) => {
      await page.waitForSelector("#nav-disc", { timeout: 10000 }).catch(() => { throw new Error("אין לשונית 'גלו' בסרגל"); });
      await a.press("#nav-disc"); await waitVisible(page, "#discover");
      await a.press("#discover .u8-fb"); await waitVisible(page, "#feedback-modal");
      if (a.touch) await a.press("#fb-close"); else await page.keyboard.press("Escape");
      await waitHidden(page, "#feedback-modal");
    }],
    ["keyboard", "מקלדת/שלט: מגיע לרשימה, פותח וסוגר, והפוקוס חוזר", async (page, a) => {
      if (a.touch && !a.tv) return "לא רלוונטי למכשיר מגע";
      // מתחילים מראש הדף (הקישור "לדלג לרשימה"): אחרי שכלי מ"גלו" נסגר הפוקוס חוזר ללשונית "גלו" בסרגל,
      // ו-WebKit לא חוזר מסוף הדף להתחלה ב-Tab (blur משאיר את נקודת ההתחלה של Tab במקום)
      await page.evaluate(() => { const s = document.getElementById("u8-skip"); if (s) s.focus(); else document.activeElement?.blur?.(); });
      const n = await a.reach("#count");
      if (n < 0) throw new Error("אי אפשר להגיע למונה המטוסים עם Tab");
      const ring = await page.evaluate(() => { const s = getComputedStyle(document.activeElement); return s.outlineStyle !== "none" && parseFloat(s.outlineWidth) > 0 || s.boxShadow !== "none"; });
      await page.keyboard.press("Enter"); await waitVisible(page, "#nearlist");
      await page.keyboard.press("Escape"); await waitHidden(page, "#nearlist");
      const back = await page.evaluate(() => document.activeElement?.id);
      if (back !== "count") throw new Error(`אחרי סגירה הפוקוס עבר ל-${back || "שום מקום"} ולא חזר למונה`);
      if (!ring) warn("אין סימון פוקוס נראה על המונה, במקלדת או בשלט לא רואים איפה עומדים");
      return `${n} לחיצות Tab עד המונה`;
    }],
  ],
};

// ---------- הרצה ----------
async function runOne(devKey, perKey, browsers) {
  const dev = DEVICES[devKey], per = PERSONAS[perKey], dir = join(OUT, `${devKey}--${perKey}`);
  await mkdir(dir, { recursive: true });
  const browser = browsers[dev.browser];
  const ctxOpts = { ...dev.ctx, locale: per.locale, timezoneId: "Asia/Jerusalem", geolocation: HOME, serviceWorkers: "block" };
  if (dev.browser === "firefox") delete ctxOpts.isMobile;
  const ctx = await browser.newContext(ctxOpts);
  for (const perm of ["geolocation", "notifications"]) await ctx.grantPermissions([perm], { origin: BASE }).catch(() => {});
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", e => errors.push(String(e.message || e)));
  page.on("console", m => { if (m.type() === "error" && !/Failed to load resource|net::ERR|404/.test(m.text())) errors.push(m.text()); });
  await mockNetwork(page);
  const a = actor(page, dev), steps = [];
  let i = 0, broken = false;
  for (const [id, he, fn] of SCENARIOS[perKey]) {
    i++;
    const t0 = Date.now(), shot = `${String(i).padStart(2, "0")}-${id}.png`;
    let status = "ok", note = "";
    if (broken) { status = "skip"; note = "דולג כי צעד קודם נכשל"; }
    else {
      try { const r = await fn(page, a); if (typeof r === "string") note = r; }
      catch (e) { if (e instanceof NotTested) { status = "skip"; note = "לא נבדק: " + e.message; } else if (e instanceof Warn) { status = "warn"; note = e.message; } else { status = "fail"; note = (m => m[0] + (m.find(l => /intercepts pointer events|not visible|not stable/.test(l)) ? " · " + m.find(l => /intercepts pointer events|not visible|not stable/.test(l)).trim().slice(0, 160) : ""))(String(e.message || e).split("\n")); if (["first-open", "open-skip", "see-planes"].includes(id)) broken = true; } }
      await page.waitForTimeout(400);
    }
    let issues = [];
    if (status !== "skip") {
      await page.screenshot({ path: join(dir, shot) }).catch(() => {});
      if (LOG_SHOTS && (status !== "ok" || ["first-open", "tap-plane", "switch-hebrew", "open-skip", "discover", "closest-list"].includes(id) && /s20fe|iphone-se|desktop-chrome/.test(devKey))) {
        const buf = await page.screenshot({ type: "jpeg", quality: 45, scale: "css" }).catch(() => null);
        if (buf) logShots.push([`${devKey}--${perKey}--${shot.replace(".png", ".jpg")}`, buf.toString("base64")]);
      }
      const lang = await page.evaluate(() => document.documentElement.lang).catch(() => "");
      issues = await layoutIssues(page, dev, lang).catch(() => []);
    }
    steps.push({ id, he, status, note, ms: Date.now() - t0, shot: status === "skip" ? null : `${devKey}--${perKey}/${shot}`, issues });
  }
  await ctx.close();
  return { device: devKey, deviceHe: dev.he, os: dev.os, kind: dev.kind, browser: dev.browser, persona: perKey, personaHe: per.he, steps, errors: [...new Set(errors)].slice(0, 10) };
}

const runs = [];
const browsers = {};
try {
  for (const b of new Set(devList.map(d => DEVICES[d].browser))) browsers[b] = await pw[b].launch(b === "chromium" ? { args: ["--no-sandbox"] } : {});
  const jobs = devList.flatMap(d => perList.map(p => [d, p]));
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(4, jobs.length) }, async () => {
    while (next < jobs.length) {
      const [d, p] = jobs[next++];
      try { runs.push(await runOne(d, p, browsers)); console.log(`done ${d} ${p}`); }
      catch (e) { runs.push({ device: d, deviceHe: DEVICES[d].he, os: DEVICES[d].os, persona: p, personaHe: PERSONAS[p].he, crashed: String(e.message || e), steps: [], errors: [] }); console.log(`crash ${d} ${p}: ${e.message}`); }
    }
  }));
} finally {
  for (const b of Object.values(browsers)) await b.close().catch(() => {});
  srv.close();
}

// ---------- דוח ----------
runs.sort((x, y) => devList.indexOf(x.device) - devList.indexOf(y.device) || perList.indexOf(x.persona) - perList.indexOf(y.persona));
const cnt = (r, s) => r.steps.filter(x => x.status === s).length;
const icon = { ok: "✅", warn: "⚠️", fail: "❌", skip: "⏭️" };
let md = `# סימולציית משתמשים · Sky Above\n\n${new Date().toISOString().slice(0, 16).replace("T", " ")} UTC · ${runs.length} הרצות · נתוני טיסה מדומים (אין פנייה לשרתים החיים)\n\n`;
md += `| מכשיר | מערכת | משתמש | ✅ | ⚠️ | ❌ | בעיות תצוגה |\n|---|---|---|---|---|---|---|\n`;
for (const r of runs) md += `| ${r.deviceHe} | ${r.os} | ${r.personaHe} | ${r.crashed ? "-" : cnt(r, "ok")} | ${r.crashed ? "-" : cnt(r, "warn")} | ${r.crashed ? "קרס" : cnt(r, "fail")} | ${r.crashed ? "-" : new Set(r.steps.flatMap(s => s.issues.map(i => i.kind))).size} |\n`;
const bad = runs.filter(r => r.crashed || r.errors.length || r.steps.some(s => s.status === "fail" || s.status === "warn" || (s.status === "skip" && s.note.startsWith("לא נבדק")) || s.issues.length));
if (bad.length) md += `\n## פירוט\n`;
for (const r of bad) {
  md += `\n### ${r.deviceHe} · ${r.personaHe}\n`;
  if (r.crashed) { md += `- ❌ ההרצה קרסה: ${r.crashed}\n`; continue; }
  for (const s of r.steps) {
    if (s.status === "skip" && s.note.startsWith("לא נבדק")) md += `- ⏭️ **${s.he}:** ${s.note}\n`;
    if (s.status === "fail" || s.status === "warn") md += `- ${icon[s.status]} **${s.he}:** ${s.note}${s.shot ? ` (\`${s.shot}\`)` : ""}\n`;
  }
  const seen = new Set();
  for (const s of r.steps) for (const i of s.issues) { const k = i.kind + i.msg; if (seen.has(k)) continue; seen.add(k); md += `- 📐 ${i.msg} — בצעד "${s.he}"${s.shot ? ` (\`${s.shot}\`)` : ""}\n`; }
  for (const e of r.errors) md += `- 🐞 שגיאת JavaScript: \`${e.slice(0, 160)}\`\n`;
}
md += `\n## מה זה לא בודק\nזו אמולציה: מנוע WebKit במקום Safari אמיתי באייפון, Chromium עם גודל ו-UA של המכשיר במקום המכשיר עצמו, וטלוויזיה כמקלדת (Tab/Enter/Escape) במקום שלט אמיתי. אין פוש אמיתי, אין התקנה למסך הבית ואין ביצועים של טלפון חלש.\n`;
await mkdir(OUT, { recursive: true });
await writeFile(join(OUT, "report.json"), JSON.stringify({ at: new Date().toISOString(), runs }, null, 2));
await writeFile(join(OUT, "report.md"), md);
// הכל בכתיבה אחת, ויציאה רק כשהיא נגמרה: process.exit מיד אחרי console.log על pipe זרק את רוב הצילומים מהלוג
const out = md + "\n" + logShots.map(([n, b64]) => `SIMSHOT ${n} ${b64}\n`).join("");
process.stdout.write(out, () => process.exit(simExitCode(runs))); // ממצא 13: fail/שגיאה/קריסה לא יוצאים 0 בשקט
