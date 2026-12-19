// זרימת עדכון PWA: משתמש לא נשאר על גרסה ישנה (קרה 3 פעמים ביום אחד).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const read = p => readFile(new URL("../" + p, import.meta.url), "utf8");
const lang = await read("lang.js"), app = lang + "\n" + (await read("app.js")) + "\n" + (await read("more.js")), sw = await read("sw.js"), headers = await read("_headers"), html = await read("index.html"), css = await read("style.css");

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
  assert.match(app, /"sheet", "feedback-modal", "welcome", "whatsnew", "nearlist", "alerts-sheet", "album-sheet", "settings"/);
  // כפתור הרענון מוחק מטמון shell אבל שומר היסטוריית התראות
  assert.match(app, /k !== "sky-recent"/);
  assert.match(app, /getElementById\("update-refresh"\)\.addEventListener\("click", applyUpdate\)/);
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

test("update check runs first on entry, from the head, before Leaflet and planes", () => {
  assert.match(lang, /checkForUpdate\(true\).*\/\/ מיד בכניסה/);
  assert.doesNotMatch(app, /setTimeout\(checkForUpdate/);
  assert.match(lang, /\["pageshow", "focus"\]\) addEventListener\(ev, \(\) => checkForUpdate\(\)\)/);
  assert.match(lang, /addEventListener\("online", \(\) => checkForUpdate\(true\)\)/, "back online: check now, no 60s throttle");
  // changelog+lang ב-head לפני Leaflet: CDN תקוע/איטי לא מעכב בדיקת גרסה
  assert.ok(html.indexOf('src="changelog.js"') < html.indexOf('src="lang.js"'));
  assert.ok(html.indexOf('src="lang.js"') < html.indexOf("unpkg.com/leaflet"), "version check must start before Leaflet loads");
  assert.ok(app.indexOf('register("sw.js", { updateViaCache: "none" })') < app.indexOf("L.map("));
  // טעינת מטוסים ראשונה מחכה לבדיקה (עם timeout), ולא רצה כלל ברענון-עדכון
  assert.match(app, /updGate = Promise\.race\(\[typeof updFirst !== "undefined" \? updFirst : 0, new Promise\(r => setTimeout\(r, 4500\)\)\]\)/);
  assert.match(app, /await updGate;\n  if \(applyingUpdate\) return;/);
  // אין חיבור לא מוצג מעל עדכון שרץ, ובאנר העדכון מעל גיליון/הודעת נתונים
  assert.match(app, /if \(!applyingUpdate\) note\(t\("noData"\), true\)/);
  assert.match(css, /\.updatebar\{[^}]*z-index:2001\}/);
});

test("SW never stores or serves a redirected response (ERR_FAILED on navigation)", async () => {
  assert.match(sw, /async function clean\(r\)/);
  assert.match(sw, /c\.put\(p, await clean\(r\)\)/);
  assert.match(sw, /cached \? clean\(cached\) : fetch\(e\.request\)/);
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

// התנהגותי: מריץ את lang.js האמיתי עם DOM/רשת מדומים (בלי Leaflet, בלי מטוסים)
function bootLang({ fetchImpl, busy = false, busyId = "sheet" }) {
  const els = {
    "update-bar": { hidden: true }, "update-text": { textContent: "" },
    sheet: { hidden: !busy }, settings: { hidden: true }, welcome: { hidden: true },
    whatsnew: { hidden: true }, nearlist: { hidden: true }, "alerts-sheet": { hidden: true }, "album-sheet": { hidden: true }, "feedback-modal": { hidden: true },
  };
  if (busy) els[busyId].hidden = false;
  const state = { reloads: 0, fetches: [] };
  const sandbox = {
    console, URLSearchParams, AbortSignal, setTimeout, clearTimeout, setInterval: () => 0,
    localStorage: { getItem: () => JSON.stringify({ lang: "he" }) },
    sessionStorage: { _v: null, getItem() { return this._v; }, setItem(k, v) { this._v = v; } },
    navigator: { language: "he" },
    location: { search: "", reload: () => state.reloads++ },
    document: {
      documentElement: {}, title: "", hidden: false,
      getElementById: id => els[id] || null, addEventListener: () => {},
    },
    addEventListener: () => {},
    APP_VERSION: "2.18.2", CHANGELOG: [],
    fetch: url => { state.fetches.push(url); return fetchImpl(url); },
  };
  sandbox.window = sandbox;
  const api = vm.runInNewContext(lang + "\n({ updFirst, pending: () => pendingVersion, applying: () => applyingUpdate });", sandbox);
  return { api, els, state };
}
const tick = () => new Promise(r => setTimeout(r, 30));
const newer = async () => ({ ok: true, text: async () => 'window.APP_VERSION = "99.0.0";' });

test("behavior: newer version auto-reloads on entry even with no DOM/planes yet", async () => {
  const { api, state } = bootLang({ fetchImpl: newer });
  await tick();
  assert.equal(state.reloads, 1, "auto-update reloads without waiting for planes/Leaflet");
  assert.equal(api.pending(), "99.0.0");
  const settled = await Promise.race([api.updFirst.then(() => "settled"), tick().then(() => "pending")]);
  assert.equal(settled, "pending", "plane load stays gated while the update reloads");
});

test("behavior: same version or failed check releases the plane gate, no reload, no error", async () => {
  for (const fetchImpl of [
    async () => ({ ok: true, text: async () => 'window.APP_VERSION = "2.18.2";' }),
    async () => { throw new Error("offline"); },
    async () => ({ ok: false, text: async () => "" }),
  ]) {
    const { api, state, els } = bootLang({ fetchImpl });
    await Promise.race([api.updFirst, tick().then(() => { throw new Error("gate never released"); })]);
    assert.equal(state.reloads, 0);
    assert.equal(els["update-bar"].hidden, true, "failed check shows no misleading banner");
  }
});

test("behavior: newer version over an open sheet/album shows the bar instead of reloading", async () => {
  for (const busyId of ["sheet", "album-sheet"]) {
  const { api, state, els } = bootLang({ fetchImpl: newer, busy: true, busyId });
  await Promise.race([api.updFirst, tick().then(() => { throw new Error("gate never released"); })]);
  assert.equal(state.reloads, 0, "never reload over an open sheet");
  assert.equal(els["update-bar"].hidden, false);
  assert.match(els["update-text"].textContent, /99\.0\.0/, busyId);
  }
});

test("behavior: first plane load waits for the version check; applying update blocks it", async () => {
  const appOnly = await read("app.js");
  const loadSrc = appOnly.slice(appOnly.indexOf("async function load(force)"), appOnly.indexOf("\n}\n", appOnly.indexOf("async function load(force)")) + 3);
  const order = [];
  let releaseCheck;
  const sandbox = {
    DEMO: false, AbortController, noteKind: "data", updGate: null, applyingUpdate: false, setTimeout,
    updFirst: new Promise(r => releaseCheck = () => { order.push("check"); r(); }),
    fetchLive: async () => { order.push("planes"); throw new Error("api down"); },
    ingest: () => {}, $: () => ({ hidden: false }),
    note: () => order.push("note"), t: k => k,
  };
  const load = vm.runInNewContext(
    `let loadSeq = 0, fails = 0, loadCtl = null, loadInFlight = false, nextLoadAt = 0, lastDataAt = 0;\n${loadSrc}\nload;`, sandbox);
  const p = load(true);
  await tick();
  assert.deepEqual(order, [], "no plane fetch (and no no-connection) before the version check settles");
  releaseCheck();
  await p;
  assert.deepEqual(order, ["check", "planes", "note"], "planes load after the check; failure note only then");
  // עדכון שרץ: אין טעינת מטוסים ואין הודעת אין-חיבור מעליו
  order.length = 0; sandbox.applyingUpdate = true;
  await load(true);
  assert.deepEqual(order, [], "applying update: no plane load, no no-connection note");
});
