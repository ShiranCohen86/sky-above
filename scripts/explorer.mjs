// הסוכן החוקר (רעיון 58): משתמש מדומה שמשתמש באפליקציה האמיתית בדפדפן, כל פעם אחרת.
// בכל ריצה הוא מגריל מכשיר, שפה, מקום, מצב נתונים (רגיל, ריק, עמוס, מצוקה, שרת איטי או נופל) וסדר פעולות,
// ובודק אחרי כל פעולה: שגיאות בקוד, לחיצה בלי תגובה, חלון שלא נסגר, "חזור" שיוצא מהאפליקציה,
// טקסט שבור (undefined/NaN), גלילה הצידה, עברית במצב אנגלית ופעולות איטיות.
// הוא לומד: פעולות שמצאו בעבר בעיות, ופעולות שנוסו מעט, מקבלות יותר משקל (קובץ זיכרון).
// כל ריצה נשמרת עם מספר (seed), ואפשר לשחזר אותה בדיוק:  node scripts/explorer.mjs --seed=123 --sessions=1
//
// הרצה: npm i --no-save playwright && npx playwright install chromium webkit firefox
//        node scripts/explorer.mjs [--sessions=12] [--steps=40] [--seed=..] [--memory=explorer-memory.json] [--out=explorer-report]
// זה כלי בדיקה בלבד. אין פנייה לשרתים החיים. קוד יציאה (ממצא 35,
// scripts/explorer-exit.mjs): 1 על js-error/crash, 2 על תקלת כלי, 0 אחרת.
// נתיבי ה-workflow (owner step, אי אפשר לערוך workflows מכאן): ראה README.
import { createServer } from "node:http";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { explorerExitCode } from "./explorer-exit.mjs";

let pw;
for (const name of [process.env.PLAYWRIGHT_MODULE, "playwright", "playwright-core"].filter(Boolean)) {
  try { pw = await import(name); pw = pw.default || pw; break; } catch {}
}
if (!pw?.chromium) { console.error("playwright not installed; run: npm i --no-save playwright && npx playwright install chromium webkit firefox"); process.exit(2); }
const { devices } = pw;
const arg = (k, d) => (process.argv.find(a => a.startsWith(`--${k}=`)) || "").split("=")[1] || d;
const SESSIONS = Math.max(1, +arg("sessions", 12)), STEPS = Math.max(5, +arg("steps", 40));
const BASE_SEED = +arg("seed", Date.now() % 1e9), OUT = arg("out", "explorer-report"), MEM = arg("memory", "explorer-memory.json");
const BROWSERS = arg("browsers", "chromium,webkit,firefox").split(",");

// ---------- אקראיות שאפשר לשחזר ----------
function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const pick = (r, list) => list[Math.floor(r() * list.length)];
const between = (r, a, b) => a + Math.floor(r() * (b - a + 1));
function weighted(r, items) { const tot = items.reduce((s, x) => s + x.w, 0); let x = r() * tot; for (const it of items) { x -= it.w; if (x <= 0) return it; } return items[items.length - 1]; }

// ---------- מכשירים, מקומות ומצבי נתונים ----------
const DEVICES = [
  { id: "android-s20fe", browser: "chromium", ctx: { viewport: { width: 412, height: 914 }, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true, userAgent: "Mozilla/5.0 (Linux; Android 13; SM-G780G) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36" } },
  { id: "android-small", browser: "chromium", ctx: devices["Galaxy S8"] },
  { id: "android-tablet", browser: "chromium", ctx: devices["Galaxy Tab S4"] },
  { id: "iphone-14", browser: "webkit", ctx: devices["iPhone 14"] },
  { id: "iphone-se", browser: "webkit", ctx: devices["iPhone SE"] },
  { id: "ipad-mini", browser: "webkit", ctx: devices["iPad Mini"] },
  { id: "desktop-chrome", browser: "chromium", ctx: devices["Desktop Chrome"] },
  { id: "desktop-firefox", browser: "firefox", ctx: devices["Desktop Firefox"] },
  { id: "desktop-safari", browser: "webkit", ctx: devices["Desktop Safari"] },
].filter(d => BROWSERS.includes(d.browser));
const PLACES = [
  { id: "tel-aviv", latitude: 32.0853, longitude: 34.7818 }, { id: "haifa", latitude: 32.794, longitude: 34.9896 },
  { id: "eilat", latitude: 29.5577, longitude: 34.9519 }, { id: "london", latitude: 51.47, longitude: -0.4543 },
  { id: "desert", latitude: 30.5, longitude: 35.1 },
];
const MODES = ["normal", "normal", "normal", "empty", "busy", "sos", "slow", "flaky", "partial"];
const TYPES = [["B738", "ELY", "4X-EK"], ["B77W", "UAE", "A6-EQ"], ["F16", "IAF", ""], ["C172", "", "4X-CB"], ["C17", "RCH", ""], ["A320", "ISR", "4X-AB"], ["H60", "", ""], ["A388", "CPA", "B-KQ"], ["B789", "ELY", "4X-ED"], ["GLF6", "", "N6"]];
function fleet(r, lat, lon, mode) {
  if (mode === "empty") return [];
  const n = mode === "busy" ? between(r, 40, 80) : between(r, 4, 14);
  const ky = 110.57, kx = 111.32 * Math.cos(lat * Math.PI / 180);
  return Array.from({ length: n }, (_, i) => {
    const [t, cs, reg] = pick(r, TYPES), km = 1 + r() * 60, brg = r() * 360, a = brg * Math.PI / 180;
    const x = { hex: (0xa00000 + i * 4099 + between(r, 0, 4000)).toString(16), flight: cs ? cs + between(r, 1, 999) + " " : "", r: reg ? reg + String.fromCharCode(65 + i % 26) : "", t,
      dbFlags: ["F16", "C17", "H60"].includes(t) ? 1 : 0, alt_baro: r() < .05 ? "ground" : between(r, 500, 41000), gs: between(r, 60, 520),
      lat: lat + Math.cos(a) * km / ky, lon: lon + Math.sin(a) * km / kx, track: r() < .1 ? undefined : between(r, 0, 359), seen: 1, seen_pos: r() < .1 ? between(r, 20, 90) : 1 };
    if (r() < .1) x.track_rate = (r() - .5) * 4;
    if (mode === "sos" && i === 0) x.squawk = pick(r, ["7700", "7600", "7500"]);
    if (r() < .03) { delete x.lat; } // רשומה פגומה
    return x;
  });
}

// ---------- שרת סטטי ----------
const root = process.cwd();
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".webmanifest": "application/manifest+json", ".png": "image/png", ".svg": "image/svg+xml", ".json": "application/json" };
const srv = createServer(async (req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, "http://x").pathname)).replace(/^(\.\.[/\\])+/, "");
  // קודם קוראים את הקובץ ורק אז כותבים כותרות: קובץ חסר נתן 200 ואז 404 על אותה תשובה והפיל את כל הריצה
  try { const file = join(root, path === "/" ? "index.html" : path); if (!file.startsWith(root)) throw 0; const body = await readFile(file); res.writeHead(200, { "Content-Type": MIME[extname(file)] || "application/octet-stream" }); res.end(body); }
  catch { if (!res.headersSent) res.writeHead(404); res.end(); console.log("404 " + path); }
});
await new Promise(r => srv.listen(0, "127.0.0.1", r));
const BASE = `http://127.0.0.1:${srv.address().port}`;
const BLANK_TILE = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=", "base64");
const CORS = { "Access-Control-Allow-Origin": "*" };
async function mockNetwork(page, r, place, mode) {
  const list = fleet(r, place.latitude, place.longitude, mode);
  await page.route(/\/api\/(route|track|tlv)/, x => x.fulfill({ status: 404, headers: CORS, body: "" }));
  await page.route(/sky-above\.shiranc86\.workers\.dev/, x => x.fulfill({ status: 200, contentType: "application/json", headers: CORS, body: "{}" }));
  await page.route(/adsb\.fi|adsb\.lol|opensky-network|planespotters|adsbdb|hexdb|open-meteo/, x => x.fulfill({ status: 503, headers: CORS, body: "" }));
  // סריקה 6, 64: אריחי מפה מקומיים (PNG שקוף 1x1), לא תעבורה אוטומטית לשרתי Esri/OSM/OpenTopoMap
  await page.route(/arcgisonline\.com|tile\.openstreetmap\.org|tile\.opentopomap\.org/, x => x.fulfill({ status: 200, contentType: "image/png", body: BLANK_TILE }));
  let calls = 0;
  await page.route(/\/api\/planes/, async x => {
    calls++;
    if (mode === "slow") await new Promise(res => setTimeout(res, 6000));
    if (mode === "flaky" && calls % 2 === 0) return x.fulfill({ status: 502, headers: CORS, body: "" });
    // המטוסים זזים קצת בין קריאות, כמו בחיים
    const ac = list.map(a => a.lat == null || typeof a.track !== "number" ? a : { ...a, lat: a.lat + Math.cos(a.track * Math.PI / 180) * calls * 0.002, lon: a.lon + Math.sin(a.track * Math.PI / 180) * calls * 0.002 });
    await x.fulfill({ contentType: "application/json", headers: CORS, body: JSON.stringify({ ac, now: Date.now(), sources: mode === "partial" ? ["adsb.fi"] : ["adsb.fi", "adsb.lol"], failed: mode === "partial" ? ["adsb.lol"] : [] }) });
  });
}

// ---------- בדיקות אחרי כל פעולה ----------
const OVERLAYS = "#sheet,#nearlist,#alerts-sheet,#album-sheet,#feedback-modal,#welcome,#whatsnew,#legend,#layers,#infobox,#settings";
const stateOnce = page => page.evaluate(sel => ({
  open: [...document.querySelectorAll(sel)].filter(el => !el.hidden).map(el => el.id).concat([...document.querySelectorAll(".modal-backdrop:not([hidden]),.i2-cam")].map(() => "modal")),
  muts: window.__m || 0, focus: document.activeElement === document.body ? "body" : (document.activeElement?.id || document.activeElement?.tagName || ""),
  field: !!document.activeElement?.matches?.("select,input,textarea"), url: location.href, lang: document.documentElement.lang
}), OVERLAYS).catch(() => null);
// ניווט באמצע (חזור ל-about:blank, reload) מפיל evaluate רגעית; זה לא crash.
// ניסיון שני אחרי המתנה קצרה, ורק אז null אמיתי.
const state = async page => await stateOnce(page) || (await page.waitForTimeout(600).catch(() => {}), stateOnce(page));
const WINDOWS = OVERLAYS + ",.modal-backdrop,#discover,.kid,#kids-panel,#search-panel,.srch";
async function checks(page, topWin = "") { // topWin: החלון שנפתח אחרון
  return page.evaluate(([windows, topWin]) => {
    const out = [], vw = innerWidth, vh = innerHeight;
    const vis = el => { const r = el.getBoundingClientRect(), s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none" && r.bottom > 0 && r.right > 0 && r.top < vh && r.left < vw && !el.closest("[hidden]") && el.checkVisibility(); }; // checkVisibility: תוכן של <details> סגור מחזיר מידות אבל לא מוצג
    if (document.documentElement.scrollWidth > vw + 1) out.push(["overflow", "", `הדף רחב מהמסך (${document.documentElement.scrollWidth}px מול ${vw}px)`]);
    const leaves = [...document.querySelectorAll("body *")].filter(el => el.childElementCount === 0 && el.textContent.trim() && vis(el) && !el.closest(".leaflet-tile-pane,.leaflet-control-attribution"));
    const broken = leaves.filter(el => /\bundefined\b|\bNaN\b|\[object Object\]|\{\w+\}|\bnull\b/.test(el.textContent)).map(el => el.textContent.trim().slice(0, 50));
    if (broken.length) out.push(["broken-text", "", `טקסט שבור על המסך: ${[...new Set(broken)].slice(0, 3).join(" | ")}`]);
    if (document.documentElement.lang === "en") {
      const heb = leaves.filter(el => /[\u0590-\u05FF]/.test(el.textContent) && !el.closest("#lang,#welcome-lang,[lang=he]")).map(el => el.textContent.trim().slice(0, 25));
      if (heb.length) out.push(["lang-leak", "", `עברית במצב אנגלית: ${[...new Set(heb)].slice(0, 3).join(" | ")}`]);
    }
    // כפתור מכוסה הוא בעיה רק כשאי אפשר להגיע אליו: חלון שפתוח מעל המפה או מעל חלון אחר מכסה בכוונה,
    // וכפתור מתחת לסרגל דביק שגלילה חושפת הוא תקין (issue 188: 77 מתוך 89 ממצאים היו מהסוג הזה)
    const at = b => { const r = b.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2; return x < 0 || y < 0 || x > vw || y > vh ? null : document.elementFromPoint(x, y); };
    const hit = b => { const c = at(b); return !c || b.contains(c) || c.contains(b) ? null : c; };
    const covered = [...document.querySelectorAll("button")].filter(b => vis(b) && !b.disabled && !b.closest(".leaflet-control,.leaflet-marker-icon")).map(b => {
      let c = hit(b); if (!c) return null;
      // חלון מכסה בכוונה רק אם הוא באמת נראה ויש בו תוכן, והכפתור לא שייך לחלון שנפתח אחריו
      const win = c.closest(windows), own = b.closest(windows), shown = win && win.innerText.trim() && +getComputedStyle(win).opacity > .1;
      if (shown && win !== own && !(own && topWin && own.id === topWin)) return null;
      const pos = []; for (let e = b.parentElement; e; e = e.parentElement) pos.push([e, e.scrollTop, e.scrollLeft]);
      b.scrollIntoView({ block: "center", inline: "center", behavior: "instant" }); c = hit(b);
      for (const [e, t, l] of pos) { e.scrollTop = t; e.scrollLeft = l; }
      return c && `${b.id || b.textContent.trim().slice(0, 20)} (מתחת ל-${c.id || String(c.className?.baseVal ?? c.className).split(" ")[0] || c.tagName})`;
    }).filter(Boolean);
    if (covered.length) out.push(["covered", "", `כפתורים מוסתרים מתחת לאלמנט אחר: ${covered.slice(0, 4).join(", ")}`]);
    return out;
  }, [WINDOWS, topWin]).catch(() => []);
}

// ---------- פעולות ----------
// כל פעולה מחזירה תיאור קצר (מה נלחץ), או null אם לא היה על מה לפעול
const visibleCandidates = (page, sel) => page.evaluate(sel => {
  const vh = innerHeight, vw = innerWidth;
  return [...document.querySelectorAll(sel)].map((el, i) => { el.dataset.xid = "x" + i; const r = el.getBoundingClientRect(), s = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && !el.closest("[hidden]") && !el.disabled && r.top < vh && r.left < vw && r.bottom > 0 && r.right > 0 ? { xid: "x" + i, name: el.id ? "#" + el.id : el.dataset.i2 ? "i2:" + el.dataset.i2 : el.dataset.i3 ? "i3:" + el.dataset.i3 : (el.getAttribute("aria-label") || el.textContent || el.className || el.tagName).trim().slice(0, 30) } : null; }).filter(Boolean);
}, sel).catch(() => []);
async function tapSome(page, r, sel, touch) {
  const c = await visibleCandidates(page, sel);
  if (!c.length) return null;
  const it = pick(r, c), loc = page.locator(`[data-xid="${it.xid}"]`).first();
  if (touch) await loc.tap({ timeout: 3000 }); else await loc.click({ timeout: 3000 });
  return it.name;
}
const SAFE_BTN = "button:not([type=file]):not(#fb-send):not(.share):not([id*=share]), [role=button], .near-row, select";
const TEXTS = ["LY315", "ly 315", "AA", "שלום", "😀✈️", "x".repeat(80), "<b>hi</b>", "  ", "4X-EKJ", "12345", "תל אביב"];
const ACTIONS = {
  tapPlane: { w: 6, click: true, async fn(p, r, s) {
    const box = await p.evaluate(rv => { const els = [...document.querySelectorAll(".leaflet-marker-icon .ac svg")].map(e => e.getBoundingClientRect()).filter(q => q.width && q.top > 60 && q.bottom < innerHeight - 90 && q.left > 0 && q.right < innerWidth); if (!els.length) return null; const q = els[Math.floor(rv * els.length)]; return { x: q.x + q.width / 2, y: q.y + q.height / 2 }; }, r());
    if (!box) return null; if (s.touch) await p.touchscreen.tap(box.x, box.y); else await p.mouse.click(box.x, box.y); return "מטוס על המפה"; } },
  navButton: { w: 5, click: true, fn: (p, r, s) => tapSome(p, r, "#nav-map,#nav-closest,#nav-alerts,#nav-settings,#count,#legend-btn,#layers-btn,#info-btn,#locate,#nav-disc", s.touch) },
  buttonInWindow: { w: 8, click: true, async fn(p, r, s) { const st = await state(p); if (!st || !st.open.length) return null; const id = st.open[st.open.length - 1]; return tapSome(p, r, (id === "modal" ? ".modal-backdrop " : "#" + id + " ") + "button", s.touch); } },
  anyButton: { w: 4, click: true, fn: (p, r, s) => tapSome(p, r, SAFE_BTN, s.touch) },
  ideaButton: { w: 4, click: true, async fn(p, r, s) { if (!(await p.evaluate(() => !!document.querySelector("[data-i2],[data-i3]")))) return null; const st = await state(p); if (!st.open.includes("settings")) { await p.evaluate(() => { location.hash = "#settings"; }); await p.waitForTimeout(300); } return tapSome(p, r, "[data-i2],[data-i3]", s.touch); } },
  switchToggle: { w: 3, async fn(p, r, s) { await p.evaluate(() => { location.hash = "#settings"; }); await p.waitForTimeout(300); return tapSome(p, r, "#settings input.sw, #settings input[type=checkbox]", s.touch); } },
  selectOption: { w: 3, async fn(p, r) { await p.evaluate(() => { location.hash = "#settings"; }); await p.waitForTimeout(300); const c = await visibleCandidates(p, "#settings select"); if (!c.length) return null; const it = pick(r, c); const sel = p.locator(`[data-xid="${it.xid}"]`); const opts = await sel.locator("option").evaluateAll(o => o.map(x => x.value)); const v = pick(r, opts); await sel.selectOption(v); return `${it.name}=${v}`; } },
  typeText: { w: 3, async fn(p, r) { const c = await visibleCandidates(p, "input:not([type=checkbox]):not([type=file]):not([type=date]):not([type=password]), textarea"); if (!c.length) return null; const it = pick(r, c), t = pick(r, TEXTS); await p.locator(`[data-xid="${it.xid}"]`).fill(t); if (r() < .5) await p.keyboard.press("Enter"); return `${it.name} ← "${t.slice(0, 12)}"`; } },
  escape: { w: 5, async fn(p) { await p.keyboard.press("Escape"); return "Escape"; } },
  back: { w: 5, async fn(p) { await p.evaluate(() => history.back()); return "חזור"; } },
  zoom: { w: 2, async fn(p, r) { const z = r() < .5 ? "#map .leaflet-control-zoom-in, .zoomctl button" : "#map .leaflet-control-zoom-out, .zoomctl button:last-child"; const c = await visibleCandidates(p, z); if (!c.length) { await p.mouse.wheel(0, r() < .5 ? -300 : 300); return "גלגלת"; } await p.locator(`[data-xid="${pick(r, c).xid}"]`).click(); return "זום"; } },
  drag: { w: 2, async fn(p, r) { const v = p.viewportSize(); const x = v.width / 2, y = v.height / 2; await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + between(r, -200, 200), y + between(r, -200, 200), { steps: 6 }); await p.mouse.up(); return "גרירת המפה"; } },
  offline: { w: 2, async fn(p, r, s) { await s.ctx.setOffline(true); await p.waitForTimeout(between(r, 3000, 12000)); await s.ctx.setOffline(false); return "ניתוק רשת"; } },
  rotate: { w: 1, async fn(p) { const v = p.viewportSize(); await p.setViewportSize({ width: v.height, height: v.width }); return `סיבוב ל-${v.height}×${v.width}`; } },
  reload: { w: 1, async fn(p) { await p.reload({ waitUntil: "domcontentloaded" }); await p.waitForTimeout(1500); return "טעינה מחדש"; } },
  rapidTaps: { w: 2, async fn(p, r, s) { const c = await visibleCandidates(p, SAFE_BTN); if (!c.length) return null; const it = pick(r, c), loc = p.locator(`[data-xid="${it.xid}"]`).first(); for (let i = 0; i < 4; i++) await (s.touch ? loc.tap({ timeout: 2000 }) : loc.click({ timeout: 2000 })).catch(() => {}); return `4 לחיצות מהירות על ${it.name}`; } },
  tabEnter: { w: 2, async fn(p, r) { const n = between(r, 1, 12); for (let i = 0; i < n; i++) await p.keyboard.press("Tab"); await p.keyboard.press("Enter"); return `${n}×Tab ואז Enter`; } },
  wait: { w: 3, async fn(p, r) { await p.waitForTimeout(between(r, 1500, 9000)); return "המתנה"; } },
  langSwitch: { w: 2, async fn(p) { await p.evaluate(() => { location.hash = "#settings"; }); await p.waitForTimeout(300); const cur = await p.locator("#lang").inputValue().catch(() => null); if (cur == null) return null; await p.locator("#lang").selectOption(cur === "he" ? "en" : "he"); return "החלפת שפה"; } },
};
function weights(mem) {
  return Object.entries(ACTIONS).map(([k, a]) => { const m = mem.actions[k] || { tries: 0, finds: 0 }; return { k, w: a.w * (1 + 4 * m.finds / (m.tries + 1)) * (1 + 2 / (1 + m.tries / 30)) }; });
}

// ---------- ריצה אחת ----------
async function session(seed, browsers, mem) {
  const r = rng(seed), dev = pick(r, DEVICES), place = pick(r, PLACES), mode = pick(r, MODES), lang = r() < .5 ? "he" : "en";
  const ctxOpts = { ...dev.ctx, locale: lang === "he" ? "he-IL" : "en-US", timezoneId: "Asia/Jerusalem", geolocation: place, serviceWorkers: "block" };
  if (dev.browser === "firefox") delete ctxOpts.isMobile;
  const ctx = await browsers[dev.browser].newContext(ctxOpts);
  for (const perm of ["geolocation", "notifications"]) await ctx.grantPermissions([perm], { origin: BASE }).catch(() => {});
  const page = await ctx.newPage(), errors = [];
  page.on("pageerror", e => errors.push(String(e.message || e)));
  page.on("console", m => { if (m.type() === "error" && !/Failed to load resource|net::ERR|404|502|503/.test(m.text())) errors.push(m.text()); });
  await page.addInitScript(() => { window.__m = 0; addEventListener("DOMContentLoaded", () => new MutationObserver(l => { window.__m += l.filter(m => { if (m.attributeName === "data-xid") return false; const el = m.target.nodeType === 1 ? m.target : m.target.parentElement; return !el?.closest?.(".leaflet-pane,#status,#count,.alerts,#nearlist-body"); }).length; }).observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true })); });
  await mockNetwork(page, r, place, mode);
  const s = { touch: !!dev.ctx.hasTouch, ctx }, finds = [], log = [];
  const found = (kind, action, target, msg, step) => finds.push({ kind, action, target, msg, step, seed, device: dev.id, browser: dev.browser, place: place.id, mode, lang });
  await page.goto(BASE + "/", { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(1500);
  // מסך הפתיחה: לפעמים עוברים אותו, לפעמים מדלגים, לפעמים מתעלמים ממנו
  const w = r();
  if (w < .45) await page.locator("#welcome-skip").click({ timeout: 3000 }).catch(() => {});
  else if (w < .9) { await page.locator("#welcome-go").click({ timeout: 3000 }).catch(() => {}); await page.waitForTimeout(300); await page.locator("#welcome-go").click({ timeout: 2000 }).catch(() => {}); }
  await page.waitForTimeout(1200);
  let prevAct = "", prevOpen = [], order = [];
  for (let step = 1; step <= STEPS; step++) {
    const act = weighted(r, weights(mem)).k, A = ACTIONS[act];
    let before = await state(page);
    if (!before || !before.url.startsWith(BASE)) {
      // הפעולה הקודמת יצאה מהאפליקציה (חזור זרק באמצע ניווט, אז בדיקת
      // ה-after לא רצה): ממצא left-app/back-exit והתאוששות, לא crash.
      if (prevOpen.length || prevAct !== "back") found(prevOpen.length ? "back-exit" : "left-app", prevAct || act, "", prevOpen.length ? `"חזור" יצא מהאפליקציה כשהיה פתוח: ${prevOpen.join(", ")}` : "יצא מהאפליקציה", step);
      await page.goto(BASE + "/").catch(() => {}); await page.waitForTimeout(1500);
      before = await state(page);
      if (!before) { found("crash", act, "", "הדף לא עונה", step); break; }
    }
    prevAct = act; prevOpen = before.open;
    const e0 = errors.length, t0 = Date.now();
    let target = null;
    try { target = await A.fn(page, r, s); } catch (e) { target = null; log.push(`${step}. ${act}: ${String(e.message || e).split("\n")[0].slice(0, 80)}`); }
    mem.actions[act] = mem.actions[act] || { tries: 0, finds: 0 }; mem.actions[act].tries++;
    if (target == null) continue;
    log.push(`${step}. ${act}: ${target}`);
    await page.waitForTimeout(900);
    const after = await state(page), n0 = finds.length;
    if (!after) { found("crash", act, target, "הדף הפסיק לענות אחרי הפעולה", step); break; }
    // "חזור" כשאין חלון פתוח אמור לצאת מהאפליקציה
    if (!after.url.startsWith(BASE)) { if (before.open.length || act !== "back") found(before.open.length ? "back-exit" : "left-app", act, target, before.open.length ? `"חזור" יצא מהאפליקציה כשהיה פתוח: ${before.open.join(", ")}` : "יצא מהאפליקציה", step); await page.goto(BASE + "/").catch(() => {}); await page.waitForTimeout(1500); continue; }
    order = order.filter(id => after.open.includes(id)).concat(after.open.filter(id => !order.includes(id)));
    for (const e of errors.slice(e0)) found("js-error", act, target, e.slice(0, 160), step);
    // תגובה = שינוי במסך או בכתובת (תזוזת מטוסים ושעון העדכון לא נספרים). פוקוס לבד אינו תגובה, חוץ משדה או רשימה נפתחת
    if (A.click && !after.field && after.muts === before.muts && after.url === before.url) found("dead-tap", act, target, `לחיצה על ${target} לא עשתה כלום`, step);
    // Escape בשדה או ברשימה נפתחת סוגר או מנקה קודם את השדה
    if ((act === "escape" || act === "back") && before.open.length && after.open.length >= before.open.length && !before.open.includes("welcome") && !(act === "escape" && before.field)) found(act === "escape" ? "escape-stuck" : "back-stuck", act, target, `${act === "escape" ? "Escape" : "חזור"} לא סגר את ${before.open[before.open.length - 1]}`, step);
    if (act === "escape" && before.open.length && after.open.length < before.open.length && after.focus === "body") found("focus-lost", act, target, `אחרי סגירת ${before.open[before.open.length - 1]} הפוקוס הלך לאיבוד`, step);
    const ms = Date.now() - t0 - 900;
    if (ms > 4000 && !["offline", "wait", "reload", "rapidTaps"].includes(act)) found("slow", act, target, `הפעולה לקחה ${Math.round(ms / 1000)} שניות`, step);
    for (const [k, , msg] of await checks(page, order[order.length - 1])) found(k, act, target, msg, step);
    if (finds.length > n0) mem.actions[act].finds++;
  }
  // נגישות (axe-core) על המסך שבו הריצה נגמרה, וביצועים: זמן טעינה, תקיעות וזיכרון
  if (AXE) {
    const v = await page.evaluate(async src => { if (!window.axe) { const sc = document.createElement("script"); sc.textContent = src; document.head.appendChild(sc); }
      const r = await window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa"], resultTypes: ["violations"] }); return r.violations.map(x => [x.id, x.impact, x.nodes.length, x.nodes[0]?.target?.join(" ") || ""]); }, AXE).catch(() => []);
    for (const [id, impact, n, t] of v) found("a11y", "axe", t, `נגישות: ${id} (${impact}, ${n} מקומות)`, STEPS);
  }
  const perf = await page.evaluate(() => { const n = performance.getEntriesByType("navigation")[0]; return { dcl: n ? Math.round(n.domContentLoadedEventEnd) : null, heapMb: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null }; }).catch(() => ({}));
  if (perf.heapMb > 150) found("memory", "end", "", `זיכרון JavaScript גבוה בסוף הריצה: ${perf.heapMb}MB`, STEPS);
  const shot = join(OUT, `seed-${seed}.png`);
  await page.screenshot({ path: shot }).catch(() => {});
  await ctx.close();
  return { seed, device: dev.id, browser: dev.browser, place: place.id, mode, lang, finds, log, perf };
}

// axe-core לבדיקת נגישות, אם הותקן (npm i --no-save axe-core)
let AXE = "";
try { AXE = await readFile(join(root, "node_modules/axe-core/axe.min.js"), "utf8"); } catch {}

// ---------- הרצה ודוח ----------
let mem = { actions: {} };
try { mem = JSON.parse(await readFile(MEM, "utf8")); if (!mem.actions) mem.actions = {}; } catch {}
await mkdir(OUT, { recursive: true });
const browsers = {}, runs = [];
try {
  for (const b of new Set(DEVICES.map(d => d.browser))) browsers[b] = await pw[b].launch(b === "chromium" ? { args: ["--no-sandbox"] } : {});
  const seeds = Array.from({ length: SESSIONS }, (_, i) => BASE_SEED + i);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(3, seeds.length) }, async () => {
    while (next < seeds.length) {
      const seed = seeds[next++];
      try { const r = await session(seed, browsers, mem); runs.push(r); console.log(`seed ${seed}: ${r.device} ${r.mode} ${r.lang} ${r.place} → ${r.finds.length} findings`); }
      catch (e) { runs.push({ seed, crashed: String(e.message || e), finds: [], log: [] }); console.log(`seed ${seed} crashed: ${e.message}`); }
    }
  }));
} finally {
  for (const b of Object.values(browsers)) await b.close().catch(() => {});
  srv.close();
}
mem.runs = (mem.runs || 0) + runs.length; mem.at = new Date().toISOString();
await writeFile(MEM, JSON.stringify(mem, null, 1));

// ממצאים זהים מאוחדים: סוג + מה נלחץ + ההודעה (בלי מספרים משתנים)
const SEV = { a11y: 2, memory: 1, "js-error": 0, crash: 0, "back-exit": 0, "back-stuck": 1, "escape-stuck": 1, "dead-tap": 1, "broken-text": 1, covered: 1, overflow: 2, "lang-leak": 2, "focus-lost": 2, slow: 2, "left-app": 2 };
const groups = new Map();
for (const f of runs.flatMap(r => r.finds)) {
  const sig = f.kind + "|" + f.msg.replace(/\d+/g, "#");
  const g = groups.get(sig) || { ...f, n: 0, seeds: new Set(), devices: new Set(), modes: new Set() };
  g.n++; g.seeds.add(f.seed); g.devices.add(f.device); g.modes.add(f.mode); groups.set(sig, g);
}
const list = [...groups.values()].sort((a, b) => (SEV[a.kind] ?? 3) - (SEV[b.kind] ?? 3) || b.n - a.n);
const SEVHE = ["🔴", "🟠", "🟡", "⚪"];
let md = `# הסוכן החוקר · Sky Above\n\n${new Date().toISOString().slice(0, 16).replace("T", " ")} UTC · ${runs.length} ריצות × עד ${STEPS} פעולות · seed התחלתי ${BASE_SEED}\n\n`;
md += `מכשירים: ${[...new Set(runs.map(r => r.device).filter(Boolean))].join(", ")} · מצבי נתונים: ${[...new Set(runs.map(r => r.mode).filter(Boolean))].join(", ")}\n\n`;
md += list.length ? `## ${list.length} ממצאים\n\n` : "## לא נמצאו בעיות\n";
list.forEach((g, i) => {
  const sd = [...g.seeds];
  md += `${i + 1}. ${SEVHE[SEV[g.kind] ?? 3]} **${g.kind}:** ${g.msg} · אחרי "${g.action}" (${g.target || "-"}) · ${g.n} פעמים ב-${sd.length} ריצות · ${[...g.devices].slice(0, 4).join(", ")} · מצב ${[...g.modes].join("/")}. לשחזור: \`node scripts/explorer.mjs --sessions=1 --seed=${sd[0]}\` (צעד ${g.step})\n`;
});
const crashed = runs.filter(r => r.crashed);
if (crashed.length) md += `\n## ריצות שקרסו בכלי\n${crashed.map(r => `- seed ${r.seed}: ${r.crashed}`).join("\n")}\n`;
const pf = runs.filter(r => r.perf && r.perf.dcl);
if (pf.length) md += `\n## ביצועים\nזמן עד שהדף מוכן: ${Math.min(...pf.map(r => r.perf.dcl))}-${Math.max(...pf.map(r => r.perf.dcl))}ms · זיכרון בסוף ריצה: ${pf.filter(r => r.perf.heapMb).map(r => r.perf.heapMb + "MB").join(", ") || "לא נמדד בדפדפן הזה"}\n`;
md += `\n## משקלי הפעולות (למידה)\n${Object.entries(mem.actions).map(([k, m]) => `${k}: ${m.tries} ניסיונות, ${m.finds} עם ממצא`).join(" · ")}\n`;
md += `\n## מה זה לא בודק\nאמולציה בדפדפנים של Playwright (לא מכשיר אמיתי), נתונים מדומים, בלי פוש אמיתי ובלי התקנה למסך הבית.\n`;
await writeFile(join(OUT, "report.md"), md);
await writeFile(join(OUT, "report.json"), JSON.stringify({ at: new Date().toISOString(), baseSeed: BASE_SEED, runs, findings: list.map(g => ({ ...g, seeds: [...g.seeds], devices: [...g.devices], modes: [...g.modes] })) }, null, 1));
console.log(md);
process.exit(explorerExitCode(runs)); // js-error/crash לא יוצאים 0 (ממצא 35)
