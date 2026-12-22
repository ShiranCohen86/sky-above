// 2.47: סידור הממשק (סריקת UI/UX): מסך "גלו", מפה נקייה, רשימה ב-3 גבהים, הגדרות ב-5 מקטעים,
// התראה במבט אחד, גיבוי למפה ו"חזור" מוקדם. רוב הבדיקה החזותית בסימולציית המשתמשים (צילומים לכל צעד).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import vm from "node:vm";

const read = f => readFile(new URL("../" + f, import.meta.url), "utf8");
const [html, ui8, css, sw, i5, back, more, i2, lf, app] = await Promise.all(["index.html", "ui8.js", "ui8.css", "sw.js", "ideas5.js", "back.js", "more.js", "ideas2.js", "lf.js", "app.js"].map(read));

test("2.47: the new layer is wired in: CSS in the head, Discover loads with ideas5, Back loads at boot, all cached offline", async () => {
  assert.ok(html.indexOf('href="ui8.css"') > html.indexOf('href="dark.css"'), "ui8.css after dark.css, so it wins");
  assert.match(i5, /loadJs\("ui8\.js"\)/);
  assert.match(app, /loadJs\("back\.js"\)\.catch\(\(\)=>\{\}\);\nconst focus/, "Back handler loads at boot, before any data (fix 11)");
  assert.match(sw, /"ui8\.js", "back\.js"\]\);/);
  assert.match(sw, /\.concat\("dark\.css", "ui8\.css", "lf\.js", /);
  assert.match(back, /BACK_OVERLAYS = "[^"]*#discover[^"]*"/, "Back closes Discover too");
  assert.doesNotMatch(await read("ideas.js"), /addEventListener\("popstate"/, "only one Back handler");
});

test("2.47, Discover: every one of the 29 tools from the old Closest row has a place (5 sections + Labs)", () => {
  const keys = new Set();
  for (const [f, attr] of [["ideas2.js", "i2"], ["ideas3.js", "i3"], ["ideas4.js", "i4"], ["ideas6.js", "i6"], ["ideas7.js", "i7"]]) keys.add(attr);
  const items = ui8.match(/const ITEMS = \[([\s\S]*?)\n  \];/)[1];
  const sels = [...items.matchAll(/\["(\w+)", "(\w+)", (?:'([^']+)'|"([^"]+)"|null)/g)].map(m => ({ k: m[1], sec: m[2], sel: m[3] || m[4] || null }));
  assert.deepEqual([...new Set(sels.map(s => s.sec))].sort(), ["labs", "mine", "now", "play", "special", "tlv"]);
  const want = ['[data-i2="departs"]', '[data-i2="pickup"]', '[data-i2="camera"]', '[data-i2="records"]', '[data-i2="challenge"]', "#tlv-open", "#album-open2",
    '[data-i3="busy"]', '[data-i3="my"]', '[data-i4="sky"]',
    ...["guess", "grp", "mom", "res", "heat", "week", "cd", "say"].map(k => `[data-i6="${k}"]`),
    ...["go", "sky", "year", "day", "link", "iss", "spots", "replay", "wall", "fly"].map(k => `[data-i7="${k}"]`)];
  for (const w of want) assert.ok(sels.some(s => s.sel === w), `missing ${w}`);
  // דוח הרעש החודשי לא אבד: הוא במרכז הרעש, יחד עם "מה רועש עכשיו" ו"רעש צפוי"
  assert.match(ui8, /\["month", "noiseMonth", \(\) => orig\('\[data-i7="noise"\]'\)\]/);
  assert.match(ui8, /\["now", "noiseNow", \(\) => \$\("noise-btn"\)\]/);
  assert.equal(want.length + 1, 29, "28 buttons in the row + the noise report through the hub");
  // מצלמה אחרונה במיוחד (שיפור 22 כפי ש-Muse ביקש: קודם אמינות)
  const special = sels.filter(s => s.sec === "special").map(s => s.k);
  assert.equal(special.at(-1), "camera");
});

test("2.47, map: only count, search, layers and locate on the map; legend and info moved into the layers menu", async () => {
  assert.match(css, /html\.u8 #legend-btn,html\.u8 #info-btn,html\.u8 #noise-btn,html\.u8 #kids-btn\{display:none!important\}/, "hidden only once ui8.js runs (review 1, 3)");
  assert.match(css, /html\.u8\.u8-kid #kids-btn\{display:grid!important\}/, "the kids button comes back in kid mode only");
  assert.doesNotMatch(css, /\.zoomctl\{display:none\}/, "zoom buttons stay: a single-pointer way to zoom (review 1, 12)");
  assert.match(sw, /PRELOAD_LAZY = \[[^\]]*"ui8\.js"/, "precached, so the new layout works offline right after an update");
  assert.match(ui8, /data-lx="legend"/); assert.match(ui8, /data-lx="info"/);
  assert.doesNotMatch(html, /id="feedback-fab"/);
  assert.match(css, /#layers,\.legend\{top:calc\(12px \+ var\(--st\)\);inset-inline-end:68px/, "menus open beside the buttons, not over them (fix 20)");
});

test("2.47, Closest: only the list, solid, sorted by distance, in three heights; no warehouse of buttons under it", () => {
  assert.match(css, /html\.u8 #nearlist \.i2-h,html\.u8 #nearlist \.i2-row,html\.u8 #near-chips\{display:none!important\}/);
  assert.match(css, /#nearlist,#alerts-sheet,#album-sheet,#sheet\{background:var\(--solid\);opacity:1/);
  assert.match(css, /#nearlist\[data-snap=peek\]/); assert.match(css, /#nearlist\[data-snap=full\]/);
  assert.match(css, /#nearlist \.near-ul\{max-height:none;overflow:visible\}/, "one scroll, not a scroll inside a scroll");
  assert.match(ui8, /l\.filter\(passes\)\.sort\(\(a, b\) => a\.km - b\.km\)/, "fix 7: by distance");
  assert.match(ui8, /Date\.now\(\) - touchedAt < 2500/, "fix 5: no reordering while the finger is on the list");
  assert.match(css, /\.near-row \.rel-tag\[data-k=adsb\],\.near-row \.rel-tag\[data-k=old\],\.near-row \.rel-tag\[data-k=stale\]\{display:none\}/, "fix 6: one stale line at the top, not on every row");
});

test("2.47, plane card: 'above you in X, look this way' comes first; long names wrap to two lines", () => {
  assert.match(ui8, /if \(u\.nextElementSibling !== top\) sh\.insertBefore\(u, top\);/, "the line moves above the photo and the name");
  assert.match(css, /#sheet \.live \.skyline,#sheet\.min \.u8-sky\{display:none\}/);
  assert.doesNotMatch(css, /display:contents/, "no flex/order reshuffle: it hid the card in WebKit on a small screen");
  assert.match(css, /#sheet h2\{white-space:normal;[^}]*-webkit-line-clamp:2/);
  assert.match(ui8, /\[eta, lookLine\(p\)\]\.filter\(Boolean\)\.join\(" · "\)/);
});

test("2.47, alerts: one glance line, mute from the banner, info at the bottom, 'my location' only with several places", () => {
  assert.match(ui8, /class="u8-g1"/); assert.match(ui8, /class="u8-mute"/);
  assert.match(ui8, /navigator\.serviceWorker\?\.ready\.then\(r => r\.active\?\.postMessage\(\{ muteHex: hex \}\)\)/, "also when the page is not controlled yet (review 1, 8)");
  assert.match(css, /#note\{top:auto;bottom:calc\(var\(--navh\) \+ 12px \+ var\(--updh,0px\)\)\}/);
  assert.match(ui8, /if \(single\(\) && r\?\.\[1\]\?\.body\) r\[1\]\.body = r\[1\]\.body\.split\("\\n"\)\.slice\(1\)\.join\("\\n"\)/);
  assert.match(ui8, /if \(kind === "promo"\) \{ if \(U\(\)\.hintDay === day\(\) \|\| ageDays\(\) < 1\) return;/, "at most one hint a day, none on the first day");
});

test("2.47, first open: one layer at a time; no What's new and no red dot for a new user; three types in the welcome", () => {
  assert.match(css, /body:has\(#welcome:not\(\[hidden\]\)\) #inactive/);
  assert.match(more, /if \(seen == null \|\| \$\("welcome"\) && !\$\("welcome"\)\.hidden\) \{ if \(seen == null\) store\.set\("sky-seen-version", APP_VERSION\); return; \}/);
  assert.match(i2, /function newHint\(\) \{ if \(!DEMO && !store\.get\(NEWK, 0\)\) store\.set\(NEWK, 1\); \}/);
  assert.match(more, /const picks = \["over", "fighter", "heli", \.\.\.\(welcomeMore \?/);
});

test("2.47, fix 30: the map library has a local copy, identical to the one from unpkg", async () => {
  for (const [f, re] of [["vendor/leaflet.js", /leaflet\.js" integrity="sha256-([^"]+)"/], ["vendor/leaflet.css", /leaflet\.css" integrity="sha256-([^"]+)"/]]) {
    const buf = await readFile(new URL("../" + f, import.meta.url));
    assert.equal(createHash("sha256").update(buf).digest("base64"), html.match(re)[1], f);
  }
  assert.match(await read("vendor/leaflet-LICENSE.txt"), /BSD 2-Clause/);
  // בלי L: טוען את העותק המקומי ואז בודק שוב; גם בלי עותק: רשימה במקום מסך ריק
  const writes = [], ev = {};
  const mk = src => ({ window: {}, document: { currentScript: { src }, write: h => writes.push(h), documentElement: { lang: "he" } }, addEventListener: (t, f) => { ev[t] = f; } });
  const c1 = mk("https://x/lf.js"); c1.window = c1; vm.runInNewContext(lf, c1);
  assert.match(writes[0], /vendor\/leaflet\.js/); assert.match(writes[0], /lf\.js\?2/);
  const c2 = mk("https://x/lf.js?2"); c2.window = c2; vm.runInNewContext(lf, c2);
  assert.equal(c2.SKY_NOMAP, true); assert.equal(typeof ev.DOMContentLoaded, "function");
  const c3 = mk("https://x/lf.js"); c3.window = c3; c3.L = {}; writes.length = 0; vm.runInNewContext(lf, c3);
  assert.equal(writes.length, 0, "Leaflet loaded: nothing to do");
});

test("2.47, settings: five sections; the three 2.46 switches in the right place; delete looks dangerous", () => {
  for (const k of ["gAlerts", "gMap", "gLoc", "gKids", "gApp"]) assert.match(ui8, new RegExp(`\\b${k}: "`));
  assert.match(ui8, /moveLine\("i7-vis", alertsG/); assert.match(ui8, /moveLine\("i7-flip", mapG\)/); assert.match(ui8, /moveLine\("i7-save", appG/);
  assert.match(ui8, /ln\.parentNode === target\) return;/, "moving is idempotent, so the observer doesn't loop");
  assert.match(css, /#delete-data\{color:#b91c1c/);
  assert.match(ui8, /store\.set\("sky-bak-247"/, "improvement 20: a copy of all settings before the new layout");
});

test("2.47: line icons replace leading emoji (fix 15), kept for plane types and kids", () => {
  const { deEmoji } = (() => { const EMOJI = new RegExp(ui8.match(/const EMOJI = \/(.+)\/u;/)[1], "u"); return { deEmoji: s => s.replace(EMOJI, "") }; })();
  assert.equal(deEmoji("🇮🇱 מטס יום העצמאות"), "מטס יום העצמאות");
  assert.equal(deEmoji("✈️ הטיסות שלי"), "הטיסות שלי");
  assert.equal(deEmoji("⏱️ המטוס הבא מעליי"), "המטוס הבא מעליי");
  assert.equal(deEmoji("F-16 מעליך"), "F-16 מעליך");
  assert.match(ui8, /if \(el\.closest\("#cats,\.kid,#kids-panel"\)\) continue;/);
});

test("review 2.47: switching language relabels the window/voice/class controls in place, never rebuilds a duplicate group", async () => {
  const i3 = await read("ideas3.js"), i1 = await read("ideas.js");
  assert.match(i3, /addEventListener\("skylang", \(\) => \{ relabelB\(\);/);
  assert.doesNotMatch(i3, /\$\("gb-set"\)\?\.remove\(\); buildGroupB\(\)/, "a rebuild made copies with the same ids and no listeners");
  assert.match(i1, /const dl = \$\("digest-sw"\)\?\.closest\("\.line"\);/, "the evening summary line is relabelled by id, wherever it sits");
});
