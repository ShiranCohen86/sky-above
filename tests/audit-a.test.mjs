// שלב A של סריקת 19.12.2026: ממצאים 2 (boot/update מוקדם + Leaflet fallback),
// 4 (טוען/כשל כן, נסה שוב, aria-live, הכי-קרוב מבחין מצבים) ו-timeout/catch
// ל-lazy/משוב/בדיקת גרסה מממצא 15. ממצאי SW (3/16) ב-sw.test.mjs.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const read = p => readFile(new URL("../" + p, import.meta.url), "utf8");
const app = await read("app.js"), more = await read("more.js"), html = await read("index.html");

test("finding 2: update check, controllerchange and refresh button are wired before any UI/map code", () => {
  const mapAt = app.indexOf("L.map(");
  for (const marker of ['register("sw.js"', "const updFirst = checkForUpdate(true);", '"controllerchange"',
    '$("update-refresh").addEventListener', "function checkForUpdate", "function uiBusy"])
    assert.ok(app.indexOf(marker) !== -1 && app.indexOf(marker) < mapAt, marker + " must precede map init");
  // הבלוק המוקדם לא נוגע בשמות שטרם הוגדרו (S/TXT/DEMO היו מפילים אותו)
  const boot = app.slice(app.indexOf("let swReg"), app.indexOf("const HAD_SETTINGS_EARLY"))
    .split("\n").filter(l => !l.trim().startsWith("//")).join("\n");
  assert.doesNotMatch(boot, /\bTXT\b|\bDEMO\b|[^.]S\.lang/);
  assert.match(boot, /document\.documentElement\.lang/);
});

test("finding 2/4: Leaflet failure shows translated UI, honest status and a retry button", () => {
  const fb = app.slice(app.indexOf('if (typeof L === "undefined")'), app.indexOf('throw new Error("Leaflet failed to load")'));
  assert.match(fb, /applyLang\(\);/);
  assert.match(fb, /\$\("count"\)\.textContent = t\("statusError"\)/);
  assert.match(fb, /t\("retry"\)/);
  assert.match(fb, /location\.reload\(\)/);
});

test("finding 4: dataState distinguishes loading, error, ready and demo", () => {
  const decl = app.slice(app.indexOf("const dataState"), app.indexOf("\n", app.indexOf("const dataState")));
  const run = vars => vm.runInNewContext(decl + "\ndataState();", vars);
  assert.equal(run({ DEMO: false, lastDataAt: 0, fails: 0 }), "loading");
  assert.equal(run({ DEMO: false, lastDataAt: 0, fails: 1 }), "error");
  assert.equal(run({ DEMO: false, lastDataAt: 123, fails: 2 }), "ready");
  assert.equal(run({ DEMO: true, lastDataAt: 0, fails: 0 }), "demo");
});

test("finding 4: first load failure with no data is reported at once with retry, backoff starts at 2s", async () => {
  const notes = [];
  const sandbox = {
    DEMO: false, AbortController, noteKind: "data",
    fetchLive: async () => { throw new Error("down"); },
    ingest: () => {}, $: () => ({ hidden: false }),
    note: (text, retry) => notes.push([text, retry]), t: k => k
  };
  const load = vm.runInNewContext(
    `let loadSeq = 0, fails = 0, loadCtl = null, loadInFlight = false, nextLoadAt = 0, loadTimer = 0, lastDataAt = 0;\n` +
    app.slice(app.indexOf("async function load(force)"), app.indexOf("\n}\n", app.indexOf("async function load(force)")) + 3) +
    `\n({ load, state: () => ({ fails, nextLoadAt }) });`, sandbox);
  const before = Date.now();
  await load.load(true);
  assert.deepEqual(notes, [["noData", true]], "failure note with retry on the first failure, not the second");
  const { fails, nextLoadAt } = load.state();
  assert.equal(fails, 1);
  assert.ok(nextLoadAt - before >= 1500 && nextLoadAt - before <= 2500, "first retry is fast (2s), not 8s");
});

test("finding 4: count, status and closest list show loading/error instead of a false 0/empty", () => {
  assert.match(app, /state === "loading" \? t\("loading"\) : state === "error" \? t\("statusError"\)/);
  assert.match(app, /state === "loading" \? t\("statusWait"\) : state === "error" \? t\("statusError"\)/);
  assert.match(app, /dataState\(\) === "loading" \? `<p class="hint">\$\{esc\(t\("listLoading"\)\)\}/);
  assert.match(app, /dataState\(\) === "error" \? `<p class="hint">\$\{esc\(t\("noData"\)\)\}<\/p><button class="wide" data-retry="1">/);
  assert.match(app, /\[data-retry\]"\)\) \{ load\(true\)/);
  assert.match(app, /id="retry-btn"/);
  assert.match(app, /e\.target\.id === "retry-btn"\) \{ hideNote\(\); load\(true\); \}/);
  // הכרזת מעברי מצב לקורא מסך, בלי להפוך את המונה/סטטוס המתעדכן כל שנייה ל-live
  assert.match(html, /id="data-live" aria-live="polite"/);
  assert.doesNotMatch(html, /id="count"[^>]*aria-live/);
  assert.match(app, /\$\("data-live"\)\.textContent = t\("dataBack"\)/);
  assert.match(html, /id="count"[^>]*>Loading…<\/button>/, "no stuck ellipsis before JS runs");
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
  const el = { innerHTML: "", hidden: true, dataset: {}, querySelector: () => null };
  const sandbox = {
    $: () => el, esc: s => s, t: k => k, DEMO: false, armTop: () => 1, hideNote: () => {},
    clearTimeout: () => {}, setTimeout: () => 1
  };
  const decl = app.slice(app.indexOf("function note(text"), app.indexOf("\n}\n", app.indexOf("function note(text")) + 3);
  const { note, kind } = vm.runInNewContext(
    "let noteKind = \"\", noteTimer = 0;\n" + decl + "\n({ note, kind: () => noteKind });", sandbox);
  note("locExplain", false, "explain");
  assert.equal(el.hidden, false);
  note("noData", true, "data");
  assert.ok(el.innerHTML.startsWith("locExplain") && el.innerHTML.includes("note-x"), "explain note stays, with X");
  assert.equal(kind(), "explain");
  el.hidden = true; // המשתמש סגר את ההסבר: כשל הבא כן מוצג, עם נסה שוב
  note("noData", true, "data");
  assert.match(el.innerHTML, /retry-btn/);
});

test("review fix: applyUpdate does not hang on a stuck reg.update()", () => {
  assert.match(app, /Promise\.race\(\[reg\.update\(\)\.catch\(\(\) => \{\}\), new Promise\(r => setTimeout\(r, 4000\)\)\]\)/);
});
