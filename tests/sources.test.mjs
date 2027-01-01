// MKT-13, MKT-14: כל שרת חיצוני שהקוד פונה אליו מופיע במסך המקורות וברשימת הספקים, בשתי השפות
import test from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
const root = new URL("../", import.meta.url), read = f => readFile(new URL(f, root), "utf8");

// מריצים את הדף עם DOM קטן: מה שנבדק הוא מה שהמשתמש רואה, לא טקסט הקובץ
async function page(files, lang) {
  const els = {}, el = id => els[id] ||= { innerHTML: "", textContent: "" };
  const document = { title: "", documentElement: { lang }, getElementById: el, querySelector: () => ({ setAttribute() {} }) };
  for (const f of files) new Function("document", await read(f))(document);
  return ["t", "body", "stored", "vendors"].map(k => (els[k]?.innerHTML || "") + (els[k]?.textContent || "")).join("\n");
}
// שרת => [השם במסך המקורות או null כשזה שירות ולא מקור, השם ברשימת הספקים]
const KNOWN = [
  [/adsb\.fi$/, "adsb.fi", "adsb.fi"], [/^api\.adsb\.lol$|^adsb\.lol$/, "adsb.lol", "adsb.lol"], [/flyitalyadsb\.com$/, "Flight data: FlyItalyADSB (flyitalyadsb.com), CC BY-SA 4.0", "FlyItalyADSB"],
  [/adsbdb\.com$/, "adsbdb", "adsbdb"], [/planespotters\.net$|plnspttrs\.net$/, "Planespotters.net", "Planespotters"],
  [/^data\.gov\.il$/, "data.gov.il", "data.gov.il"], [/^celestrak\.org$/, "CelesTrak", "CelesTrak"], [/open-meteo\.com$/, "Open-Meteo.com", "Open-Meteo"],
  [/arcgisonline\.com$|\.arcgis\.com$|^www\.esri\.com$/, "Powered by Esri", "Esri"], [/tile\.openstreetmap\.org$/, "© OpenStreetMap contributors", "OpenStreetMap"],
  [/basemaps\.cartocdn\.com$|^carto\.com$/, "© CARTO", "CARTO"], [/tts\.speech\.microsoft\.com$/, null, "Azure Speech"], [/clarity\.ms$|^c\.bing\.com$/, null, "Microsoft Clarity"], [/sentry\.io$/, null, "Sentry"]
];
const OWN = /^sky-above\.shiranc86\.workers\.dev$|^github\.com$|^www\.openstreetmap\.org$|^tts-cache\.invalid$|^www\.geonames\.org$|^creativecommons\.org$/; // github: קישור ב-User-Agent. openstreetmap, geonames, creativecommons: קישור שהמשתמש לוחץ עליו, בלי משיכה
async function hosts() {
  const files = (await readdir(root)).filter(f => /\.js$/.test(f) && !["sources.js", "privacy-card.js", "privacy.js", "sat.js"].includes(f)).concat("_headers", (await readdir(new URL("lib/", root))).map(f => "lib/" + f), "worker/src/index.js");
  const out = new Map();
  for (const f of files) for (const m of (await read(f)).matchAll(/https:\/\/((?:\$?\{\w+\}\.|\*\.)?[a-z0-9][a-z0-9.-]*\.[a-z]{2,})(?=[/"'`;\s?:]|$)/gm)) out.set(m[1].replace(/^(\$?\{\w+\}|\*)\./, ""), f);
  return out;
}
test("every outside server in the code is on the sources page and in the privacy vendor list, in both languages", async () => {
  const all = await hosts(); assert.ok(all.size > 12, "the scan found the servers");
  for (const lang of ["he", "en"]) {
    const src = await page(["sources.js"], lang), priv = await page(["privacy.js", "privacy-card.js"], lang);
    for (const [h, f] of all) {
      if (OWN.test(h)) continue;
      const k = KNOWN.find(([re]) => re.test(h)); assert.ok(k, `${h} (${f}) is new: add it to sources.js or privacy-card.js`);
      if (k[1]) assert.ok(src.includes(k[1]), `${lang}: ${k[1]} is missing from the sources page`);
      assert.ok(priv.includes(k[2]), `${lang}: ${k[2]} is missing from the privacy page`);
    }
    for (const v of ["Cloudflare", "Anthropic"]) assert.ok(priv.includes(v), v); assert.ok(!priv.includes("Vercel"), "the backup exit is gone (SCAN-B)");
  }
});
test("the map keeps a short credit for the layer and the live sources, with the full wording and the sources page one tap away", async () => {
  const app = await read("app.js"), els = {}, cut = (a, b) => app.slice(app.indexOf(a), app.indexOf(b, app.indexOf(a)));
  const run = (srcList, layer) => new Function("$", "esc", "t", "S", "curLayer", "srcList", "let base = null, over = null;" + cut("const HERE =", "function tiles(") + cut("const SOURCES=", "\n") + "\n" + cut("function drawInfo()", "\nconst PANELS") + "\ndrawInfo(); return SOURCES;")(id => els[id] ||= {}, x => x, k => k, { layer }, null, srcList);
  const S = run([], "terrain"); run([S[0], S[2]], "terrain");
  const text = x => x.replace(/<[^>]+>/g, "");
  assert.equal(text(els.credit.innerHTML), "© OpenStreetMap contributors · adsb.fi · FlyItalyADSB · sources"); // בלי מפתח: גיבוי OSM
  assert.ok(text(els.infobox.innerHTML).includes("Flight data: FlyItalyADSB (flyitalyadsb.com), CC BY-SA 4.0"));
  for (const id of ["credit", "infobox"]) assert.match(els[id].innerHTML, /<a href="sources\.html"/);
  run([], "street"); assert.match(text(els.credit.innerHTML), /^© OpenStreetMap/); globalThis.ESRI_KEY = "KEY"; try { run([], "street"); assert.match(text(els.credit.innerHTML), /^Powered by Esri \| HERE, Garmin/); assert.match(els.credit.innerHTML, /<a href="https:\/\/www\.esri\.com"/); } finally { globalThis.ESRI_KEY = ""; }
});
test("the privacy page has the sections people look for", async () => {
  for (const [lang, heads] of [["he", ["מה נשאר בטלפון", "מה נשמר בשרת", "מחיקה ועותקי גיבוי", "ילדים", "מי עוד מקבל מידע", "יצירת קשר"]], ["en", ["What stays on your phone", "What the server keeps", "Deletion and backup copies", "Children", "Who else gets data", "Contact"]]]) {
    const p = await page(["privacy.js", "privacy-card.js"], lang); for (const h of heads) assert.ok(p.includes(`<h2>${h}</h2>`), h);
  }
});
test("the privacy page gives one address to write to, and says which way gets a reply", async () => {
  for (const [lang, reply] of [["he", /אנונימי.*בלי תשובה אישית/], ["en", /anonymous.*no personal reply/]]) {
    const p = await page(["privacy.js"], lang), at = p.indexOf(lang === "he" ? "<h2>יצירת קשר" : "<h2>Contact"), part = p.slice(at, p.indexOf("<h2>", at + 5));
    const m = [...p.matchAll(/<a href="mailto:([^"?]+)">([^<]+)<\/a>/g)]; assert.equal(m.length, 1, lang);
    assert.equal(m[0][1], m[0][2]); assert.match(m[0][1], /^[a-z0-9.]+@[a-z0-9.]+\.[a-z]+$/); assert.ok(part.includes(m[0][0])); assert.match(part, reply);
  }
});
test("the version before the current one stays in the what's new history", async () => {
  const w = {}; new Function("window", await read("changelog.js"))(w); const more = await read("more.js"), old = JSON.parse(more.match(/^window\.OLD_NEWS = (\[.*\]);?$/m)[1]).map(e => e.version);
  assert.equal(w.CHANGELOG[0].version, w.APP_VERSION); const n = v => v.split(".").reduce((a, x) => a * 1000 + +x, 0);
  for (const v of ["2.62.1", "2.62.0", "2.61.6", "2.61.5", "2.61.4", "2.61.3", "2.61.2", "2.61.1", "2.61.0", "2.60.2", "2.60.1", "2.60.0"]) assert.ok(old.includes(v), v); assert.deepEqual(old, [...old].sort((a, b) => n(b) - n(a))); assert.equal(old.length, new Set(old).size); assert.ok(n(old[0]) < n(w.APP_VERSION));
});
