// שלב A של סריקת 19.12.2026: ממצאים 2 (boot/update מוקדם + Leaflet fallback),
// 4 (טוען/כשל כן, נסה שוב, aria-live, הכי-קרוב מבחין מצבים) ו-timeout/catch
// ל-lazy/משוב/בדיקת גרסה מממצא 15. ממצאי SW (3/16) ב-sw.test.mjs.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const read = p => readFile(new URL("../" + p, import.meta.url), "utf8");
const app = await read("app.js"), more = await read("more.js"), html = await read("index.html"), lang = await read("lang.js");

test("finding 2: update check runs from the head, before Leaflet/map/planes", () => {
  // changelog+lang ב-head, לפני Leaflet ו-app.js: CDN תקוע לא מעכב עדכון
  assert.ok(html.indexOf('src="changelog.js"') < html.indexOf('src="lang.js"'));
  assert.ok(html.indexOf('src="lang.js"') < html.indexOf("unpkg.com/leaflet"));
  assert.ok(html.indexOf("unpkg.com/leaflet") < html.indexOf('src="app.js"'));
  for (const marker of ['register("sw.js", { updateViaCache: "none" })', "checkForUpdate(true)", '"controllerchange"',
    'getElementById("update-refresh")', "function checkForUpdate", "function uiBusy"])
    assert.ok(lang.includes(marker), marker + " must live in lang.js (head)");
  assert.ok(!app.includes("function checkForUpdate"), "update check must not move back behind Leaflet");
  // הבלוק המוקדם לא נוגע בשמות שטרם הוגדרו (S/TXT/DEMO היו מפילים אותו)
  const boot = lang.split("\n").filter(l => !l.trim().startsWith("//")).join("\n");
  assert.doesNotMatch(boot, /\bTXT\b|\bDEMO\b|[^.]S\.lang/);
  assert.match(boot, /document\.documentElement\.lang/);
});

test("finding 2/4: Leaflet failure shows translated UI, honest status and a retry button", () => {
  const fb = app.slice(app.indexOf('if (typeof L === "undefined")'), app.indexOf('throw new Error("Leaflet failed to load")'));
  assert.match(fb, /data-i18n/);
  assert.match(fb, /\$\("count"\)\.textContent = t\("statusError"\)/);
  assert.match(fb, /t\("retry"\)/);
  assert.match(fb, /location\.reload\(\)/);
});

test("finding 4: dataState distinguishes loading, error, ready and demo", () => {
  const decl = app.slice(app.indexOf("const dataState"), app.indexOf("\n", app.indexOf("const dataState")));
  const run = vars => vm.runInNewContext(decl + "\ndataState();", vars);
  assert.equal(run({ DEMO: false, lastDataAt: 0, fails: 0, applyingUpdate: false }), "loading");
  assert.equal(run({ DEMO: false, lastDataAt: 0, fails: 1, applyingUpdate: false }), "error");
  assert.equal(run({ DEMO: false, lastDataAt: 0, fails: 1, applyingUpdate: true }), "loading", "no-connection must not precede an applying update");
  assert.equal(run({ DEMO: false, lastDataAt: 123, fails: 2 }), "ready");
  assert.equal(run({ DEMO: true, lastDataAt: 0, fails: 0 }), "demo");
});

test("finding 4: first load failure is reported at once with retry, backoff starts at 8s", async () => {
  const notes = [];
  const sandbox = {
    DEMO: false, AbortController, noteKind: "data", updGate: null, updFirst: Promise.resolve(), applyingUpdate: false, setTimeout,
    fetchLive: async () => { throw new Error("down"); },
    ingest: () => {}, $: () => ({ hidden: false }),
    note: (text, retry) => notes.push([text, retry]), t: k => k
  };
  const load = vm.runInNewContext(
    `let loadSeq = 0, fails = 0, loadCtl = null, loadInFlight = false, nextLoadAt = 0, lastDataAt = 0;\n` +
    app.slice(app.indexOf("async function load(force)"), app.indexOf("\n}\n", app.indexOf("async function load(force)")) + 3) +
    `\n({ load, state: () => ({ fails, nextLoadAt }) });`, sandbox);
  const before = Date.now();
  await load.load(true);
  assert.deepEqual(notes, [["noData", true]], "failure note with retry on the first failure, not the second");
  const { fails, nextLoadAt } = load.state();
  assert.equal(fails, 1);
  assert.ok(nextLoadAt - before >= 7000 && nextLoadAt - before <= 9000, "first backoff is 8s, not 16s");
});

test("finding 4: count, status and closest list show loading/error instead of a false 0/empty", () => {
  assert.match(app, /state === "loading" \? t\("loading"\) : state === "error" \? t\("statusError"\)/);
  assert.match(app, /state === "loading" \? t\("statusWait"\) : state === "error" \? t\("statusError"\)/);
  assert.match(app, /dataState\(\) === "loading" \? `<p class="hint">\$\{esc\(t\("listLoading"\)\)\}/);
  assert.match(app, /dataState\(\) === "error" \? `<p class="hint">\$\{esc\(t\("noData"\)\)\}<\/p><button class="wide" data-retry="1">/);
  assert.match(app, /\[data-retry\]"\)\) \{ load\(true\)/);
  assert.match(app, /id="retry-btn"/);
  assert.match(app, /e\.target\.id === "retry-btn"\) \{ \$\("note"\)\.hidden = true; load\(true\); \}/);
  // הכרזת מעברי מצב לקורא מסך, בלי להפוך את המונה/סטטוס המתעדכן כל שנייה ל-live
  assert.match(html, /id="data-live" aria-live="polite"/);
  assert.doesNotMatch(html, /id="count"[^>]*aria-live/);
  assert.match(app, /\$\("data-live"\)\.textContent = t\("dataBack"\)/);
  assert.match(html, /id="count">Loading…<\/button>/, "no stuck ellipsis before JS runs");
});

test("finding 15: lazy load times out, stuck script is removed so a retry can reload safely", async () => {
  let created = 0, removed = 0;
  const sandbox = {
    document: {
      createElement: () => { created++; return { dataset: {}, remove() { removed++; } }; },
      head: { appendChild() {} }
    },
    setTimeout: (fn, ms) => { assert.equal(ms, 10000); fn(); return 1; }
  };
  const loadJs = vm.runInNewContext(
    "const lazyJs = {};\n" + app.slice(app.indexOf("function loadJs(f)"), app.indexOf("\n}\n", app.indexOf("function loadJs(f)")) + 3) + "\nloadJs;",
    sandbox);
  await assert.rejects(loadJs("more.js"), /timeout/);
  assert.equal(removed, 1, "stuck script element removed on timeout");
  await assert.rejects(loadJs("more.js"), /timeout/);
  assert.equal(created, 2, "retry appends a fresh script instead of waiting on the hung one forever");
  // ביצוע מאוחר של הסקריפט הישן לא מכפיל מאזינים ולא נופל על הכרזה כפולה
  assert.match(more, /var moreOnce = !window\.__skyMore/);
  assert.doesNotMatch(more, /^let |^const /m);
});

test("finding 15: every user-facing lazy call has a catch, feedback submit times out", () => {
  assert.ok((app.match(/\.catch\(lazyFail\)/g) || []).length >= 6, "share/feedback/album/recent/pointer/board");
  assert.match(more, /signal: AbortSignal\.timeout \? AbortSignal\.timeout\(10000\)/);
  assert.match(more, /finally \{ b\.disabled = false; \}/);
  assert.doesNotMatch(more, /\$\("feedback-fab"\)\.addEventListener/, "no double-open listener in more.js");
  assert.doesNotMatch(more, /\$\("fb-open-settings"\)\.addEventListener/);
});

test("review fix: a data-failure note does not overwrite a visible explain note", () => {
  const el = { innerHTML: "", hidden: true, querySelector: () => null };
  const sandbox = {
    $: () => el, esc: s => s, t: k => k, DEMO: false,
    clearTimeout: () => {}, setTimeout: () => 1
  };
  const decl = app.slice(app.indexOf("function note(text"), app.indexOf("\n}\n", app.indexOf("function note(text")) + 3);
  const { note, kind } = vm.runInNewContext(
    "let noteKind = \"\", noteTimer = 0;\n" + decl + "\n({ note, kind: () => noteKind });", sandbox);
  note("locExplain", false, "explain");
  assert.equal(el.hidden, false);
  note("noData", true, "data");
  assert.equal(el.innerHTML, "locExplain", "explain note stays");
  assert.equal(kind(), "explain");
  el.hidden = true; // המשתמש סגר את ההסבר: כשל הבא כן מוצג, עם נסה שוב
  note("noData", true, "data");
  assert.match(el.innerHTML, /retry-btn/);
});

test("review fix: applyUpdate does not hang on a stuck reg.update()", () => {
  assert.match(lang, /Promise\.race\(\[reg\.update\(\)\.catch\(\(\) => \{\}\), new Promise\(r => setTimeout\(r, 4000\)\)\]\)/);
});
