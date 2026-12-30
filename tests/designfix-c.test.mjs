// Design fix C (2.55.0): Settings from a warehouse to 4 grouped rows with a
// live status line each; Discover from a button grid to 3 insight cards plus
// a quiet list. No control or tool is lost: nodes move, ids stay.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import vm from "node:vm";
const read = f => readFile(new URL("../" + f, import.meta.url), "utf8");
const [ui8, css, html, ideas5] = await Promise.all(["ui8.js", "ui8.css", "index.html", "ideas5.js"].map(read));

test("settings: exactly 4 grouped rows, info first, open state persisted, second tap closes", () => {
  assert.match(ui8, /const G4 = \[\["alerts", "gAlerts"\], \["voice", "gVoice"\], \["map", "gMap"\], \["app", "gApp"\]\]/);
  // summary = title + live status line, 64px touch row
  assert.match(ui8, /<summary><span class="u8-gt"><h2><\/h2><span class="u8-gsub"><\/span><\/span><\/summary>/);
  assert.match(css, /details\.group\.u8-g4>summary\{min-height:64px/);
  assert.match(css, /\.u8-gsub\{[^}]*color:var\(--muted\);font-size:var\(--fs-2\)/);
  // native details toggle = second tap closes; open set survives navigation/minimize
  assert.match(ui8, /g\.addEventListener\("toggle"/);
  assert.match(ui8, /setU\("setOpen", open\)/);
  assert.match(ui8, /const open = Array\.isArray\(U\(\)\.setOpen\) \? U\(\)\.setOpen : \[\]/);
  // status lines are computed from real settings, never invented
  assert.match(ui8, /tx\("subAlerts", \{ n, km: S\.near, lead: S\.lead \}\)/);
  assert.match(ui8, /tx\("subQuiet", \{ from: hh\(S\.quietFrom\), to: hh\(S\.quietTo\) \}\)/);
});

test("settings: every existing control stays reachable inside a group (nodes move, ids kept)", () => {
  // all settings ids from the shell HTML are still in the shell HTML
  const set = html.slice(html.indexOf('<section id="settings"'), html.indexOf('<div class="modal-backdrop"'));
  const ids = [...set.matchAll(/id="([A-Za-z0-9-]+)"/g)].map(m => m[1]);
  assert.ok(ids.length >= 30, `settings ids in shell: ${ids.length}`);
  for (const id of ["lang", "push-btn", "test-btn", "push-off", "cats", "flights-list", "flight-in", "lead", "near",
    "sound", "voice", "voice-style", "voice-lang", "voice-sample", "quiet", "qf", "qt",
    "layer", "labels", "only", "colorByType", "where", "use-gps", "city", "use-center",
    "fb-open-settings", "delete-data", "install-btn", "version"])
    assert.ok(ids.includes(id), `#${id} still in settings HTML`);
  // regroup moves existing nodes (listeners survive), it never rebuilds controls
  assert.match(ui8, /const moveKids = \(src, dst\) => \{ if \(src && src !== dst\) for \(const el of \[\.\.\.src\.children\]\) if \(el\.tagName !== "SUMMARY"\) dst\.appendChild\(el\); \}/);
  assert.match(ui8, /moveKids\(snd, voiceG\); snd\.remove\(\);/, "sound/voice/quiet sub is promoted to its own row");
  assert.match(ui8, /subHead\(mapG, "gLoc"\)/, "location + saved places live under Map & places");
  assert.match(ui8, /subHead\(appG, "gKids"/, "kids/classroom live under App & privacy");
  assert.match(ui8, /for \(const g of body\.querySelectorAll\(":scope > \.group:not\(\[data-u8g2\]\)"\)\) \{[\s\S]*?moveKids\(g, appG\);[\s\S]*?g\.hidden = true;/,
    "a late foreign group is emptied into App, never dropped with its controls");
  assert.match(ui8, /if \(diag && diag\.parentNode !== alertsG\) alertsG\.appendChild\(diag\)/);
  for (const id of ["gb-win", "gb-voice", "digest-sw", "i7-vis", "i6-watch", "i7-flip", "i7-save", "usage-sw", "card-sw"])
    assert.match(ui8, new RegExp(`moveLine\\("${id}", (alertsG|voiceG|mapG|appG)`), `${id} has a group`);
});

test("discover: 3 insight cards first, rest a quiet list, no tool lost or duplicated", () => {
  assert.match(ui8, /const INSIGHTS = \[\["say", "insNow", "plane"\], \["go", "insGo", "walk"\], \["sky7", "insNight", "timer"\]\]/);
  // every insight is an existing ITEMS tool, and its list row hides only while the card shows
  const items = ui8.match(/const ITEMS = \[([\s\S]*?)\n  \];/)[1];
  for (const k of ["say", "go", "sky7"]) assert.match(items, new RegExp(`\\["${k}", "`), `${k} still a tool`);
  assert.match(ui8, /card\.hidden = !have;/);
  assert.match(ui8, /row\.hidden = true;/);
  assert.match(ui8, /const ins = e\.target\.closest\("\[data-ins\]"\); if \(ins\) \{ runItem\(ins\.dataset\.ins\); return; \}/);
  // quiet list, not a button grid
  assert.match(css, /\.u8-grid\{display:block\}/);
  assert.doesNotMatch(css.slice(css.indexOf("Design fix C")), /grid-template-columns:repeat\(auto-fill/);
  assert.match(css, /\.u8-it\{[^}]*min-height:52px;[^}]*border-bottom:var\(--bds\);[^}]*background:none/);
  assert.match(css, /\.u8-insight\{[^}]*min-height:72px/);
  // labs stays a collapsed details under the list
  assert.match(ui8, /<details class="u8-sec u8-labs" data-sec="labs">/);
});

test("insight status lines: live data only, honest empty states (HE + EN)", () => {
  const txSrc = ui8.slice(ui8.indexOf("const TX = {"), ui8.indexOf("const U = () =>"));
  const insSrc = ui8.slice(ui8.indexOf("const INSIGHTS ="), ui8.indexOf("function buildDisc()"));
  const run = (lang, S, planes, extra = {}) => {
    const sb = { S: { lang, near: 5, quiet: true, quietFrom: 23, quietTo: 7, me: [32, 34], ...S },
      planes: new Map(planes.map((p, i) => [String(i), p])), DEMO: false, lastDataAt: Date.now(),
      label: p => p.name, mins: s => Math.round(s / 60) + "m", ...extra };
    vm.runInNewContext(txSrc + insSrc + "\nthis.out = { say: insightSub('say'), go: insightSub('go'), night: insightSub('night') };", sb);
    return sb.out;
  };
  const near = [{ name: "EL AL", km: 4.2, cpaT: 240, cpaKm: 3, motionKnown: true },
                { name: "Arkia", km: 18, cpaT: 600, cpaKm: 9, motionKnown: true }];
  const he = run("he", {}, near);
  assert.match(he.say, /2 מטוסים עד 30 ק"מ · הכי קרוב EL AL, 4\.2 ק"מ/);
  assert.match(he.go, /EL AL יעבור בעוד 4m, 3 ק"מ ממך/);
  assert.match(he.night, /שקט 23:00–07:00/);
  const en = run("en", { quiet: false }, []);
  assert.equal(en.say, "No planes nearby right now");
  assert.equal(en.go, "No close pass in the next 15 minutes");
  assert.match(en.night, /Quiet hours are off/);
  assert.equal(run("he", { me: null }, near).say, "בחרו מיקום כדי לראות מה מעליכם");
  // stale planes never feed an insight
  assert.equal(run("en", {}, [{ name: "X", km: 2, stale: true }]).say, "No planes nearby right now");
});

test("insights: no invented or old data — same guard on say/go/sky7 (no location, demo, stale)", () => {
  const txSrc = ui8.slice(ui8.indexOf("const TX = {"), ui8.indexOf("const U = () =>"));
  const insSrc = ui8.slice(ui8.indexOf("const INSIGHTS ="), ui8.indexOf("function buildDisc()"));
  const run = (lang, S, extra = {}) => {
    const sb = { S: { lang, near: 5, quiet: true, quietFrom: 23, quietTo: 7, me: [32, 34], ...S },
      planes: new Map([["0", { name: "EL AL", km: 4.2, cpaT: 240, cpaKm: 3, motionKnown: true }]]),
      DEMO: false, lastDataAt: Date.now(), label: p => p.name, mins: s => Math.round(s / 60) + "m", ...extra };
    vm.runInNewContext(txSrc + insSrc + "\nthis.out = { say: insightSub('say'), go: insightSub('go'), sky7: insightSub('sky7') };", sb);
    return sb.out;
  };
  // fresh + located: the real claim still shows (guard does not blank live data)
  assert.match(run("he", {}, { lastDataAt: Date.now() - 60000 }).go, /יעבור בעוד/);
  // no location: go used to invent a pass "from you"; all three cards are an honest empty state
  const noLoc = run("he", { me: null });
  assert.deepEqual({ ...noLoc }, { say: "בחרו מיקום כדי לראות מה מעליכם", go: "בחרו מיקום כדי לראות מה מעליכם", sky7: "בחרו מיקום כדי לראות מה מעליכם" });
  // demo: invented planes never feed a personal claim, even with a location and fresh-looking data
  const demo = run("he", {}, { DEMO: true });
  assert.deepEqual({ ...demo }, { say: "מצב דוגמה — אין נתון אמיתי", go: "מצב דוגמה — אין נתון אמיתי", sky7: "מצב דוגמה — אין נתון אמיתי" });
  assert.equal(run("en", {}, { DEMO: true }).go, "Demo mode — no real data");
  // old / disconnected data (lastDataAt age, like fresh() in ideas6): "no up-to-date data", never "passes in X"
  for (const lastDataAt of [Date.now() - 121000, 0, undefined]) {
    const stale = run("he", {}, { lastDataAt });
    assert.deepEqual({ ...stale }, { say: "אין נתון עדכני", go: "אין נתון עדכני", sky7: "אין נתון עדכני" }, `lastDataAt=${lastDataAt}`);
    assert.doesNotMatch(stale.go, /יעבור בעוד/);
  }
  assert.equal(run("en", {}, { lastDataAt: Date.now() - 3600000 }).go, "No up-to-date data");
  // demo marking is not hidden by Discover: bar above the sheet, and never inert under it
  assert.match(css, /body\.u8-disc-open \.demobar\{z-index:1460\}/);
  assert.ok(1460 > Number(css.match(/\.u8-disc\{[^}]*z-index:(\d+)/)[1]), "demo bar stacks above Discover");
  assert.match(ui8, /discInert = \[\.\.\.\(\$\("main"\)\?\.children \|\| \[\]\)\]\.filter\(el => !el\.inert && el\.id !== "demo-bar"\)/);
});

test("settings search does not pollute saved open state; clearing restores the user's state", () => {
  // ui8: a toggle while searching is never persisted to setOpen
  const helper = ui8.match(/const searchingSettings = [^\n]+/)[0];
  const probe = value => { const sb = { $: () => value == null ? null : { value } }; vm.runInNewContext(helper + "\nthis.out = searchingSettings();", sb); return sb.out; };
  assert.equal(probe(" voice "), true); assert.equal(probe(""), false); assert.equal(probe("  "), false); assert.equal(probe(null), false);
  assert.match(ui8, /g\.addEventListener\("toggle", \(\) => \{\s*if \(!setOpenApplied \|\| searchingSettings\(\)\) return;/);
  // leaving settings clears the search through the same restore path
  assert.match(ideas5, /addEventListener\("hashchange", \(\) => \{ if \(location\.hash !== "#settings" && \$\("set-search"\)\?\.value\) \{ \$\("set-search"\)\.value = ""; filterSettings\(\); \} \}\)/);

  // ideas5 filterSettings, run for real on a fake DOM: search opens groups/subs, user toggles
  // mid-search, clearing restores exactly the pre-search open state (groups and subs)
  const src = ideas5.slice(ideas5.indexOf("const norm ="), ideas5.indexOf("// ---------- 178:"));
  const el = (textContent = "") => { const classes = new Set();
    return { textContent, open: false, tagName: "DIV", parentElement: null,
      classList: { toggle: (c, f) => f ? classes.add(c) : classes.delete(c), remove: c => classes.delete(c), contains: c => classes.has(c) },
      getAttribute: () => "", querySelector: () => null, closest: () => null, matches: () => false, contains: () => true }; };
  const sub = el("quiet hours"); sub.tagName = "DETAILS";
  const voiceItem = el("voice style"); voiceItem.parentElement = { closest: s => s === "details.sub" ? sub : null };
  sub.parentElement = { closest: () => null };
  const alerts = el(); alerts.tagName = "DETAILS"; alerts.open = true;
  alerts.querySelector = s => s === "summary" ? el("Alerts") : null;
  alerts.querySelectorAll = () => [el("radius distance")];
  const voice = el(); voice.tagName = "DETAILS"; voice.open = false;
  voice.querySelector = s => s === "summary" ? el("Voice") : null;
  voice.querySelectorAll = () => [voiceItem];
  const search = { value: "" }, none = { hidden: true };
  const body = { querySelectorAll: s => s.includes("details.sub") ? [alerts, voice, sub] : [alerts, voice] };
  const sb = { S: { quiet: true, voice: true }, document: { querySelector: () => body },
    $: id => id === "set-search" ? search : id === "set-none" ? none : null };
  vm.runInNewContext(src + "\nthis.filterSettings = filterSettings;", sb);

  search.value = "voice"; sb.filterSettings();
  assert.equal(voice.open, true, "search opens the matching group");
  assert.equal(sub.open, true, "search opens the matching sub");
  alerts.open = false; voice.open = false; // user toggles during the search: not their saved state
  search.value = ""; sb.filterSettings();
  assert.equal(alerts.open, true, "clearing restores the group the user had open");
  assert.equal(voice.open, false, "clearing closes the group only the search opened");
  assert.equal(sub.open, false, "clearing restores subs too");

  // a later search snapshots the then-current state, not the first snapshot
  voice.open = true;
  search.value = "radius"; sb.filterSettings();
  assert.equal(alerts.open, true);
  search.value = ""; sb.filterSettings();
  assert.equal(voice.open, true, "second clear restores the newer pre-search state");
  assert.equal(alerts.open, true);
});

test("stage C text exists in both languages; new CSS uses tokens only", () => {
  for (const k of ["gVoice", "subAlerts", "subVoiceOff", "subQuiet", "subPlacesNone", "subApp",
    "insNow", "insGo", "insNight", "insNowSub", "insGoNone", "insNightOff", "insStale", "insDemo"])
    assert.equal((ui8.match(new RegExp(`\\b${k}: "`, "g")) || []).length, 2, `${k} in HE and EN`);
  const block = css.slice(css.indexOf("Design fix C"));
  assert.doesNotMatch(block, /#[0-9a-fA-F]{3,8}\b/, "no raw hex in stage C CSS");
  assert.doesNotMatch(block, /font-size:[\d.]+px/, "no raw font-size in stage C CSS");
  assert.doesNotMatch(ui8.slice(ui8.indexOf("const INSIGHTS ="), ui8.indexOf("function buildDisc()")), /#[0-9a-fA-F]{3,8}\b/);
});

test("version 2.55.5, changelog HE/EN, shell keeps 90+ bytes free", async () => {
  const [cl, more, sw] = await Promise.all(["changelog.js", "more.js", "sw.js"].map(read));
  // בלי מספר קבוע: תיקון דחוף שרק מעלה גרסה לא נחסם בשער הפריסה. הסדר והעקביות ב-version.test.mjs
  const v = cl.match(/APP_VERSION = "(\d+\.\d+\.\d+)"/)[1].replaceAll(".", "\\.");
  assert.match(cl, new RegExp(`version: "${v}"[^}]*he: \\[[^\\]]+\\], en: \\[[^\\]]+\\]`));
  assert.match(more, /OLD_NEWS = \[\{"version": "\d+\.\d+\.\d+"/);
  assert.match(sw, new RegExp(`const VERSION = "${v}"`));
  const { SHELL_FILES } = await import("../scripts/check.mjs");
  let total = 0;
  for (const f of SHELL_FILES) total += (await stat(new URL("../" + f, import.meta.url))).size;
  assert.ok(216000 - total >= 90, `shell free ${216000 - total} bytes, need >= 90`);
});
