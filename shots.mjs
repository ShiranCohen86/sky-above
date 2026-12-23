import { chromium, webkit } from "playwright"; import { pathToFileURL } from "node:url";
const url = pathToFileURL(process.cwd() + "/index.html").href, out = [];
for (const [name, eng, w, h, scheme] of [["phone", chromium, 390, 844, "light"], ["dark", chromium, 390, 844, "dark"], ["iphone-se", webkit, 320, 568, "light"], ["desktop", chromium, 1280, 900, "light"]]) {
  const b = await eng.launch(), p = await b.newPage({ viewport: { width: w, height: h }, colorScheme: scheme, locale: "he-IL", timezoneId: "Asia/Jerusalem", hasTouch: w < 500 });
  p.on("pageerror", e => console.log("PAGEERR", name, e.message)); await p.goto(url); await p.waitForTimeout(900);
  const snap = async (n, full) => { const o = await p.evaluate(() => ({ over: document.documentElement.scrollWidth - innerWidth, small: [...document.querySelectorAll("button,summary,select,input")].filter(e => e.getClientRects().length && e.getBoundingClientRect().height < 40).map(e => (e.id || e.textContent).slice(0, 25) + ":" + Math.round(e.getBoundingClientRect().height)).slice(0, 8), cut: [...document.querySelectorAll("main *")].filter(e => e.getClientRects().length && (e.getBoundingClientRect().left < -1 || e.getBoundingClientRect().right > innerWidth + 1)).length })); console.log("LAYOUT", name, n, JSON.stringify(o));
    const s = await p.screenshot({ type: "jpeg", quality: 55, scale: "css", fullPage: full }); console.log(`SIMSHOT ${name}-${n} ${s.toString("base64")}`); };
  for (const t of ["home", "people", "notes", "system"]) {
    await p.click("#t-" + t); await p.waitForTimeout(250); await p.evaluate(() => scrollTo(0, 0));
    if (name === "phone" || t === "home" || (name !== "phone" && t === "people")) await snap(t, name === "phone" && t !== "people");
    if (t === "people" && w === 390) { const c = p.locator("#users details").first(); await c.locator("summary").first().click(); await p.waitForTimeout(200); await snap("card", true); if (name === "phone") { await p.locator("#peopleTop button").nth(1).click(); await p.waitForTimeout(200); await snap("totals", true); } }
  }
  if (name === "phone") { await p.locator('[id="sw:שליחת התראות"]').scrollIntoViewIfNeeded(); await p.locator('[id="sw:שליחת התראות"]').click(); await p.waitForTimeout(300); await snap("dialog", false); }
  await b.close();
}
