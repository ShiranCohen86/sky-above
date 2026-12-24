// תיקוני הביקורת המלאה (2026-12-22): ניטור חי, מגבלות מ-env, שער סקירה ב-CI, כותרות מטמון,
// דיווח שגיאת ingest, הסתרת מטוסים מחוץ לתצוגה, כלל הסרה אחד, אפליקציה במנוחה, Escape בהגדרות,
// תרגום ההגדרות של ideas.js, והקשה במסך הפתיחה שלא נבלעת.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import vm from "node:vm";

const read = f => readFileSync(new URL("../" + f, import.meta.url), "utf8");

test("P1-REL-1: limitOf reads a planes limit from env and falls back on anything invalid", async () => {
  const { limitOf } = await import("../lib/api.mjs");
  assert.equal(limitOf({}, "PLANES_MISS_PER_IP", 40), 40);
  assert.equal(limitOf({ PLANES_MISS_PER_IP: "120" }, "PLANES_MISS_PER_IP", 40), 120);
  assert.equal(limitOf({ PLANES_MISS_PER_IP: 75.9 }, "PLANES_MISS_PER_IP", 40), 75);
  for (const bad of ["", "abc", "0", "-5", "1e9", null, undefined, NaN]) assert.equal(limitOf({ X: bad }, "X", 40), 40, String(bad));
  assert.equal(limitOf(null, "X", 7), 7);
});

test("P1-REL-1: PLANES_MISS_PER_IP from env changes when new cells are refused", async () => {
  const { handleApi, clearApiMemCache } = await import("../lib/api.mjs");
  const { clearPlanesCache } = await import("../lib/flights.mjs");
  const plane = { hex: "abc123", flight: "ELY1", t: "B738", lat: 32.05, lon: 34.8, alt_baro: 10000, gs: 400, track: 90, seen_pos: 1 };
  const fetcher = async () => ({ ok: true, status: 200, headers: { get: () => null }, json: async () => ({ ac: [plane] }), text: async () => "" });
  const req = (la, ip) => new Request(`https://sky-above.shiranc86.workers.dev/api/planes?lat=${la}&lon=34.81`,
    { headers: { "cf-connecting-ip": ip, origin: "https://sky-above.shiranc86.workers.dev" } });
  const realNow = Date.now; let now = realNow() + 7200e3; Date.now = () => now;
  try {
    const statuses = async (env, ip) => {
      const out = [];
      for (let i = 0; i < 5; i++) { clearApiMemCache(); clearPlanesCache(); out.push((await handleApi(req(10 + i * 0.3, ip), env, { cache: null, fetcher })).status); }
      return out;
    };
    assert.deepEqual(await statuses({ PLANES_MISS_PER_IP: "3" }, "10.88.0.1"), [200, 200, 200, 429, 429]);
    now += 61000;
    assert.deepEqual(await statuses({}, "10.88.0.2"), [200, 200, 200, 200, 200], "default 40 when env is not set");
  } finally { Date.now = realNow; clearApiMemCache(); clearPlanesCache(); }
});

test("P1-OBS-1: the live check passes on a healthy service and names what broke otherwise", async () => {
  const { runChecks, isFail, summarize } = await import("../scripts/live-check.mjs");
  const make = over => async url => {
    const path = new URL(url).pathname, o = over[path];
    if (o instanceof Error) throw o;
    const body = o ?? (path === "/" ? '<script src="app.js?v=1"></script>'
      : path === "/health" ? { ok: true, degraded: false, service: "sky-above" }
      : { ac: [], sources: ["adsb.fi"], now: 1 });
    const status = o && o.status ? o.status : 200;
    return { status, text: async () => typeof body === "string" ? body : JSON.stringify(body), json: async () => body };
  };
  const opts = f => ({ fetcher: f, retry: false });
  assert.deepEqual(await runChecks("https://x.test", opts(make({}))), { app: null, planes: null, health: null });
  const r429 = await runChecks("https://x.test", opts(make({ "/api/planes": { status: 429, error: "too many requests" } })));
  assert.match(r429.planes, /429/);
  const stale = await runChecks("https://x.test", opts(make({ "/api/planes": { ac: [], sources: ["adsb.fi"], stale: true } })));
  assert.match(stale.planes, /stale/);
  const sick = await runChecks("https://x.test", opts(make({ "/health": { status: 503, ok: false, pushState: "source-stopped", scanState: "stopped", lastRunAgeSec: 30 } })));
  assert.match(sick.health, /scan stopped/);
  const deadCron = await runChecks("https://x.test", opts(make({ "/health": { status: 503, ok: false, pushState: "ok", scanState: "ok", lastRunAgeSec: 900 } })));
  assert.match(deadCron.health, /cron not running/);
  const authFault = await runChecks("https://x.test", opts(make({ "/health": { status: 503, ok: false, pushState: "auth-fault", scanState: "ok", lastRunAgeSec: 30 } })));
  assert.match(authFault.health, /auth-fault/);
  // מצב מתמשך שאינו תקלה (כל המנויים מושהים): אזהרה, לא ריצה אדומה כל שעה
  const paused = await runChecks("https://x.test", opts(make({ "/health": { status: 503, ok: false, degraded: true, fault: false, service: "sky-above" } })));
  assert.deepEqual(paused.health, { warn: "degraded (details in /admin/health)" });
  assert.equal(isFail(paused.health), false);
  assert.match(summarize(paused), /⚠️ health: degraded/);
  const limited = await runChecks("https://x.test", opts(make({ "/health": { status: 429, error: "too many" } })));
  assert.equal(limited.health, null, "the health endpoint's own rate limit is not an outage");
  const down = await runChecks("https://x.test", opts(make({ "/": new Error("fetch failed") })));
  assert.match(down.app, /fetch failed/);
  // ניסיון חוזר אחד: תקלה רגעית לא שולחת התראת שווא
  let n = 0;
  const flaky = async (url, init) => { if (new URL(url).pathname === "/api/planes" && n++ === 0) throw new Error("reset"); return make({})(url, init); };
  assert.equal((await runChecks("https://x.test", { fetcher: flaky, retry: true, wait: async () => {} })).planes, null);
});

test("P1-OBS-1 / P1-PROC-1: workflows run the live check, the review gate and a daily simulation", () => {
  const live = read(".github/workflows/live-check.yml");
  assert.match(live, /cron: "23 \* \* \* \*"/);
  assert.match(live, /node scripts\/live-check\.mjs/);
  const gate = read(".github/workflows/pr-review-gate.yml");
  assert.match(gate, /types: \[opened, edited, synchronize, reopened, ready_for_review\]/);
  assert.match(gate, /PR_BODY: \$\{\{ github\.event\.pull_request\.body \}\}/);
  assert.match(gate, /EXPECTED_HEAD: \$\{\{ github\.event\.pull_request\.head\.sha \}\}/);
  assert.match(gate, /node scripts\/check-pr-body\.mjs/);
  assert.match(read("wrangler.jsonc"), /"keep_vars": true/, "limits raised in the dashboard survive the next deploy");
  const sim = read(".github/workflows/user-sim.yml");
  assert.match(sim, /schedule:\s*\n\s*- cron: "15 3 \* \* \*"/);
  // simulate היא בדיקת חובה: רצה על כל PR שמוכן לסקירה. התנאי היחיד שמותר הוא טיוטה, אחרת PR ממתין לנצח או עובר בלי שנבדק
  const types = "types: [opened, synchronize, reopened, ready_for_review]";
  assert.ok(sim.includes(`\n  pull_request:\n    ${types}\n\npermissions:`), "all the default types and no other filter under pull_request");
  const job = sim.split("\njobs:\n")[1];
  assert.match(job, /^  simulate:\n/, "the required check is called simulate");
  const DRAFT = "    if: github.event.pull_request.draft != true";
  assert.deepEqual(job.match(/^    (if|name|continue-on-error):.*$/gm), [DRAFT], "a skipped or forgiven job counts as passed: only a draft may skip");
  assert.match(sim, /github\.event_name == 'pull_request' && 'android-small,iphone-se,desktop-chrome,desktop-safari' \|\| github\.event\.inputs\.devices \}\}/, "four devices on a PR, all of them otherwise");
  assert.match(sim, /if: failure\(\) \|\| github\.event_name == 'workflow_dispatch'\n\s+continue-on-error: true/); assert.match(sim, /retention-days: 3\b/);
  for (const [wf, name] of [[gate, "body"], [read(".github/workflows/ci.yml"), "test"]]) {
    const own = wf.split("\njobs:\n")[1]; assert.ok(own.startsWith(`  ${name}:\n${DRAFT}\n    runs-on: ubuntu-slim`));
    assert.deepEqual(own.match(/^    "?(if|name|needs|continue-on-error)"?:.*$/gm), [DRAFT], name); assert.doesNotMatch(wf, /^\s*paths(-ignore)?:/m);
  }
  assert.doesNotMatch(job, /^    "?needs"?:/m); assert.doesNotMatch(job, /if: false/);
  assert.match(sim, /chromium webkit \$\{\{ github\.event_name != 'pull_request' && 'firefox' \|\| '' \}\}/, "firefox is needed for the daily run only");
  assert.match(read(".claude/QUALITY.md"), /מתעלמים מריצות `skipped`/); assert.match(live, /runs-on: ubuntu-slim/);
  const step = job.split("- name: Run simulated users\n")[1].split("\n      - ")[0];
  assert.doesNotMatch(step, /^        (if|continue-on-error):/m, "the simulation step always runs and always counts");
  assert.match(step, /run: node scripts\/user-sim\.mjs (?!.*\|\|)/, "its exit code is not swallowed");
  const ci = read(".github/workflows/ci.yml");
  assert.ok(ci.includes(types));
  assert.match(ci, /timeout-minutes: 10/);
  assert.match(ci, /npm run check:worker/);
});

test("P2-OPS-1: every script and stylesheet the app loads has a no-cache rule; font files stay immutable", () => {
  const headers = read("_headers");
  const rules = new Map();
  let cur = null;
  for (const line of headers.split("\n")) {
    if (/^\S/.test(line)) { cur = line.trim(); rules.set(cur, []); } else if (cur && line.trim()) rules.get(cur).push(line.trim());
  }
  const root = readdirSync(new URL("../", import.meta.url));
  const assets = root.filter(f => /\.(js|css|html|webmanifest)$/.test(f) && f !== "sw.js").concat("fonts/rubik.css");
  for (const f of assets) assert.deepEqual(rules.get("/" + f), ["Cache-Control: no-cache"], f);
  assert.equal(rules.has("/fonts/*"), false, "a wildcard would make fonts/rubik.css immutable too");
  for (const f of readdirSync(new URL("../fonts/", import.meta.url)).filter(f => f.endsWith(".woff2")))
    assert.deepEqual(rules.get("/fonts/" + f), ["Cache-Control: public, max-age=31536000, immutable"], f);
});

// מוציא פונקציה אחת מ-app.js ומריץ אותה ב-vm עם מפה ומטוסים מדומים
const app = read("app.js");
const fnSrc = name => { const i = app.indexOf(`function ${name}(`); let d = 0, j = app.indexOf("{", i); for (; j < app.length; j++) { if (app[j] === "{") d++; else if (app[j] === "}" && !--d) break; } return app.slice(i, j + 1); };

test("P3-3: one removal rule keeps the alert memory (ghost) whether the plane goes in ingest or in tick", () => {
  assert.equal((app.match(/dropOld\(/g) || []).length, 3, "defined once, called from ingest and tick");
  assert.match(app, /dropOld\(now, partial \? 9e4 : 2e4\)/);
  assert.match(app, /dropOld\(Date\.now\(\), 9e4\)/);
  const removed = [];
  const ctx = { planes: new Map(), ghost: new Map(), sosFirst: new Map([["a1", 1]]), EXTRA: new Map([["a1", 1], ["b2", 1]]), picked: "b2",
    map: { removeLayer: m => removed.push(m) } };
  vm.createContext(ctx);
  vm.runInContext(fnSrc("dropOld"), ctx);
  const now = 1e9;
  ctx.planes.set("a1", { seen: now - 95000, marker: "m1", alerted: true, alertStages: { s5: 1 }, ls: 0 });
  ctx.planes.set("b2", { seen: now - 95000, marker: "m2" });
  ctx.planes.set("c3", { seen: now - 1000, marker: "m3" });
  ctx.dropOld(now, 9e4);
  assert.deepEqual([...ctx.planes.keys()], ["c3"]);
  assert.deepEqual(removed, ["m1", "m2"]);
  assert.equal(JSON.stringify(ctx.ghost.get("a1")), JSON.stringify([now, true, { s5: 1 }, 0]), "alerted plane remembered after a tick removal too");
  assert.equal(ctx.ghost.has("b2"), false);
  assert.equal(ctx.sosFirst.has("a1"), false);
  assert.equal(ctx.EXTRA.has("a1"), false);
  assert.equal(ctx.EXTRA.has("b2"), true, "the picked plane keeps its extra info");
});

test("P2-MAP-1 / P2-OBS-2: planes outside the view are hidden, and a bad record is reported once", () => {
  assert.match(app, /if \(el && !\(el\.style\.display = picked === p\.hex \|\| view\.contains\(\[p\.lat, p\.lon\]\) \? "" : "none"\)\) \{/);
  assert.match(app, /catch \(e\) \{ ingest\.e \|\|= \(window\.__skyErr \|\|= \[\]\)\.push\(\{ m: "ingest " \+ e \}\) \?\? 1; \}/);
  // km קודם: למטוס שעוד לא עבר enrich אין km ואין lat, ו-view.contains([undefined, undefined]) זורק ב-Leaflet
  // (ה-user-sim ב-CI תפס את זה: tick נפל כל שנייה ולא הופיעו מטוסים)
  assert.match(app, /!p\.stale && p\.km <= \(m\?\.km \?\? 90\) && view\.contains\(\[p\.lat, p\.lon\]\) \? p : m/, "the one Tab stop is a plane that is shown");
  assert.match(app, /old = age > \(self\.staleS \|\| 30\);/);
  // ההשמה מחזירה "" (מוצג) או "none" (מוסתר), והעיצוב רץ רק על מוצג
  const el = { style: {} };
  for (const [inView, shown] of [[true, true], [false, false]]) {
    const styled = !!(el && !(el.style.display = inView ? "" : "none"));
    assert.equal(styled, shown); assert.equal(el.style.display, shown ? "" : "none");
  }
  // דוח השגיאות: מערך לפני ש-usage.js נטען, ותור אחריו; בשני המקרים רק פעם אחת
  const run = sky => { const ingest = {}, window = { __skyErr: sky }; for (let i = 0; i < 3; i++) ingest.e ||= (window.__skyErr ||= []).push({ m: "ingest x" }) ?? 1; return window.__skyErr; };
  assert.equal(run(undefined).length, 1);
  let calls = 0; run({ push: () => { calls++; } }); assert.equal(calls, 1);
  assert.match(read("index.html"), /<div id="map" dir="ltr" role="region" data-i18n-aria="mapLabel">/, "aria-label on #map needs a role");
});

test("P1-SCALE-1 / P2-UX-1: idle polling and Escape in settings live in ideas5", () => {
  const i5 = read("ideas5.js");
  assert.match(i5, /const IDLE_MS = 180000, IDLE_GAP = 20000;/);
  assert.match(i5, /idle = !fails && !picked && Date\.now\(\) - lastAct > IDLE_MS;/);
  assert.match(i5, /if \(idle\) nextLoadAt = Math\.max\(nextLoadAt, Date\.now\(\) \+ IDLE_GAP\);/);
  assert.match(i5, /for \(const ev of \["pointerdown", "keydown", "wheel", "touchstart"\]\) addEventListener\(ev, woke, \{ capture: true, passive: true \}\);/);
  assert.match(i5, /load\.__i5 = true;/);
  assert.match(i5, /if \(e\.key !== "Escape" \|\| \$\("settings"\)\.hidden \|\| location\.hash !== "#settings"\) return;/);
  assert.match(i5, /e\.stopImmediatePropagation\(\);\n    if \(typeof closeLists === "function"\) closeLists\(\);/);
  assert.match(i5, /\}, true\);\n  applyTheme\(\);/, "capture on window, before the app.js chain that would unpick the plane");
  assert.match(i5, /location\.hash = "#home"; \$\("nav-settings"\)\?\.focus\(\);/);
});

test("P1-SCALE-1: the idle wrapper stretches the next poll only after 3 quiet minutes, and a touch pulls at once", async () => {
  const i5 = read("ideas5.js");
  const start = i5.indexOf("  const IDLE_MS"), end = i5.indexOf("  // ביקורת P2-UX-1");
  const listeners = {}; let now = 1e9, loads = 0;
  const ctx = { Date: { now: () => now }, fails: 0, picked: null, nextLoadAt: 0, self: null,
    addEventListener: (ev, fn) => { listeners[ev] = fn; }, load: async () => { loads++; ctx.nextLoadAt = 0; } };
  ctx.self = ctx;
  vm.createContext(ctx);
  vm.runInContext(i5.slice(start, end), ctx);
  await ctx.load();
  assert.equal(ctx.nextLoadAt, 0, "active user: the normal 8 s poll");
  now += 181000; await ctx.load();
  assert.equal(ctx.nextLoadAt, now + 20000, "idle: next poll in 20 s");
  assert.equal(ctx.staleS, 60, "idle: the status turns stale only after 60 s");
  ctx.picked = "abc"; await ctx.load();
  assert.equal(ctx.nextLoadAt, 0, "a picked plane keeps the full rate");
  ctx.picked = null; await ctx.load();
  const before = loads;
  listeners.pointerdown();
  assert.equal(loads, before + 1, "first touch after idle loads now");
  assert.equal(ctx.staleS, undefined);
  assert.equal(ctx.nextLoadAt, 0);
});

test("P2-UX-1: ideas.js relabels its settings when the language changes", () => {
  const ideas = read("ideas.js");
  assert.match(ideas, /if \(typeof addEventListener === "function"\) addEventListener\("skylang", relabelSettings\);/);
  for (const k of ["places", "placeName", "placeSave", "placePick", "group", "digest", "digestHint"]) assert.match(ideas, new RegExp(`tx\\("${k}"\\)`), k);
  assert.match(ideas, /set\(\$\("places"\)\?\.previousElementSibling, tx\("places"\)\);/);
});

test("P3-2: the welcome double-tap guard counts from the previous tap, not from the step change", () => {
  const more = read("more.js");
  assert.match(more, /const goAt = welcomeGoAt; welcomeGoAt = Date\.now\(\);\n  if \(welcomeStep > 0 && welcomeGoAt - goAt < 350\) return;/);
  assert.doesNotMatch(more, /Date\.now\(\) - welcomeStepAt < 350/);
  // הדמיה: מעבר צעד אוטומטי ואז הקשה אחרי 100ms עוברת; הקשה שנייה תוך 100ms נבלעת
  let welcomeGoAt = 0, now = 5000;
  const tap = step => { const goAt = welcomeGoAt; welcomeGoAt = now; return !(step > 0 && welcomeGoAt - goAt < 350); };
  now += 100; assert.equal(tap(2), true, "tap right after an automatic step change");
  now += 100; assert.equal(tap(2), false, "double tap");
});

test("P2-UX-1: Escape closes settings even with the hidden feedback card in the page, but not over an open window or a ringing alert", () => {
  const i5 = read("ideas5.js");
  const start = i5.indexOf("  addEventListener(\"keydown\", e => {\n    if (e.key !== \"Escape\" || $(\"settings\")"), end = i5.indexOf("  applyTheme(); setup();");
  assert.ok(start > 0 && end > start);
  const el = (shown, extra = {}) => ({ getClientRects: () => shown ? [{}] : [], ...extra });
  const run = ({ modals = [el(false)], alerts = [], search = null, active = null } = {}) => {
    let handler, stopped = false, closed = 0;
    const ids = { settings: { hidden: false }, "set-search": search, alerts: { children: alerts }, "nav-settings": { focus() {} },
      "feedback-modal": el(false), welcome: el(false), whatsnew: el(false) };
    const ctx = { $: id => ids[id] ?? null, location: { hash: "#settings" }, closeLists: () => { closed++; },
      document: { querySelectorAll: () => modals, activeElement: active },
      addEventListener: (ev, fn, cap) => { assert.equal(ev, "keydown"); assert.equal(cap, true); handler = fn; } };
    vm.createContext(ctx);
    vm.runInContext(i5.slice(start, end), ctx);
    handler({ key: "Escape", stopImmediatePropagation: () => { stopped = true; } });
    return { closed: ctx.location.hash === "#home", stopped, lists: closed };
  };
  assert.deepEqual(run(), { closed: true, stopped: true, lists: 1 }, "the feedback card's aria-modal inside a hidden parent does not block");
  assert.equal(run({ modals: [el(true)] }).closed, false, "an open window above settings closes first");
  assert.equal(run({ alerts: [el(true)] }).closed, false, "a ringing alert closes first");
  assert.equal(run({ alerts: [el(false)] }).closed, true, "an alert hidden under settings does not block");
  const sr = { value: "קול" };
  assert.equal(run({ search: sr, active: sr }).closed, false, "the search field clears itself first");
  assert.equal(run({ search: { value: "" }, active: null }).closed, true);
});

// ---- 5 ממצאי סקירת הסוכנים של 2026-12-22 (אושרו: "את כל ה-5") ----
const N5 = Date.UTC(2026, 11, 22, 10, 0), ME5 = [32.0853, 34.7818];
const sub5 = over => ({ endpoint: "https://fcm.googleapis.com/x", keys: { p256dh: "k", auth: "a" }, lat: ME5[0], lon: ME5[1],
  alerts: ["over", "heli"], flights: [], lead: 3, near: 5, lang: "en", quiet: false, updated: N5, ...over });
function mem5(seed = {}) {
  const m = new Map(Object.entries(seed));
  return { map: m, get: async k => m.get(k), put: async (k, v) => { m.set(k, v); },
    delete: async k => m.delete(k), list: async ({ prefix }) => new Map([...m].filter(([k]) => k.startsWith(prefix))) };
}

test("review 1: a manual location keeps 'above you' after 3 days; an old live location still says 'near'", async () => {
  const { pick } = await import("../lib/alerts.mjs");
  const a = [{ hex: "ccc333", flight: "ELY1", t: "B738", lat: ME5[0], lon: ME5[1], gs: 0, alt_baro: 9000, track: 0 }];
  const old = N5 - 5 * 864e5;
  assert.doesNotMatch(pick(sub5({ locAt: old }), a, () => 0, N5)[0].payload.title, /above you/i);
  assert.match(pick(sub5({ locAt: old, manual: true }), a, () => 0, N5)[0].payload.title, /above you/i);
  // השרת שומר את הסימון רק כשהלקוח שולח true, והלקוח שולח אותו
  assert.match(read("lib/pushhub.mjs"), /\.\.\.\(body\.manual === true \? \{ manual: true \} : \{\}\)/);
  assert.match(app, /acc: S\.meAcc \?\? null, manual: S\.meManual, locAt:/);
});

test("review 2: muting a followed flight drops its queued stages; an emergency still goes", async () => {
  const { queuedStillWanted } = await import("../lib/pushhub.mjs");
  const cur = sub5({ alerts: ["sos", "over"], flights: ["ELY1"], mute: { ccc333: N5 + 864e5 } });
  const v = { cat: "flight", call: "ELY1", lat: ME5[0], lon: ME5[1] };
  assert.equal(queuedStillWanted(cur, v, "ccc333", N5), false, "muted followed flight");
  assert.equal(queuedStillWanted(cur, { ...v, sos: true }, "ccc333", N5), true, "muted but squawking an emergency");
  assert.equal(queuedStillWanted(cur, { ...v, cat: "sos" }, "ccc333", N5), true);
  assert.equal(queuedStillWanted({ ...cur, mute: {} }, v, "ccc333", N5), true, "not muted");
  // pick מסמן מטוס במצוקה, והסימון נשמר בשלב שבתור
  const { pick } = await import("../lib/alerts.mjs");
  const sos = pick(sub5({ alerts: ["sos", "over"] }), [{ hex: "ddd444", flight: "ELY2", t: "B738", lat: ME5[0], lon: ME5[1], gs: 0, alt_baro: 9000, track: 0, squawk: "7700" }], () => 0, N5);
  assert.equal(sos[0].sos, true);
  // מצוקה שנבחרה בקטגוריה אחרת (sos כבוי) לא עוקפת השתקה, בדיוק כמו ב-pick
  const heliSos = pick(sub5({ alerts: ["heli"] }), [{ hex: "fff666", t: "A139", category: "A7", lat: ME5[0], lon: ME5[1], gs: 20, alt_baro: 800, track: 90, squawk: "7700" }], () => 0, N5);
  assert.ok(heliSos.length && !heliSos[0].sos);
  assert.match(read("lib/pushhub.mjs"), /place: a\.place, \.\.\.\(a\.sos \? \{ sos: true \} : \{\}\)/);
});

test("review 3: the alert that fills the daily cap says it is the last one today", async () => {
  const { run } = await import("../lib/pushhub.mjs");
  const { capLastLine } = await import("../lib/alerts.mjs");
  assert.match(capLastLine("en", 20), /last alert today \(20 a day\)/);
  assert.match(capLastLine("he", 20), /האחרונה להיום/);
  assert.match(capLastLine("en", 14, true), /last 'above you' alert today \(14 a day\)\. Other alerts continue/);
  const plane = { hex: "eee555", flight: "ELY9", t: "A139", category: "A7", lat: ME5[0] + 0.004, lon: ME5[1], gs: 60, alt_baro: 900, track: 180, seen_pos: 0 };
  const bodies = async capNow => {
    const st = mem5({ "sub:a": sub5({ alerts: ["heli"] }), "cap:a:2026-12-22": capNow }), out = [];
    const l = console.log; console.log = () => {};
    try { await run(st, async () => [plane], async (s, p) => { out.push(p.body); return 201; }, N5, null, null, undefined, { groupCap: 99 }); }
    finally { console.log = l; }
    return out;
  };
  const last = await bodies(19), earlier = await bodies(3);
  // "מעליך" נעצר ב-capFor (נמוך מ-20): גם הוא אומר שזו האחרונה מסוגה
  const { capFor, DAILY_CAP } = await import("../lib/pushhub.mjs");
  const overCap = capFor({ cat: "over" });
  assert.ok(overCap < DAILY_CAP);
  const overPlane = { hex: "abc999", flight: "ELY7", t: "B738", lat: ME5[0], lon: ME5[1] + 0.02, gs: 250, alt_baro: 6000, track: 270, seen_pos: 0 };
  const st = mem5({ "sub:a": sub5({ alerts: ["over"] }), "cap:a:2026-12-22": overCap - 1 }), overOut = [];
  { const l = console.log; console.log = () => {}; try { await run(st, async () => [overPlane], async (s, p) => { overOut.push(p.body); return 201; }, N5, null, null, undefined, { groupCap: 99 }); } finally { console.log = l; } }
  assert.equal(overOut.length, 1);
  assert.match(overOut[0], /last 'above you' alert today/);
  assert.equal(last.length, 1); assert.equal(earlier.length, 1);
  assert.match(last[0], /last alert today/);
  assert.doesNotMatch(earlier[0], /last alert today/);
});

test("review 4: five runs with no adsb.fi (direct or Vercel) turn health red even when the lol rescue keeps data coming", async () => {
  const { recordMetrics, healthOf } = await import("../lib/pushhub.mjs");
  const st = mem5(); let t = N5;
  const base = { subs: 1, live: 1, groups: 1, fetchOk: 1, fetchFail: 0, scanState: "ok" };
  for (let i = 0; i < 4; i++) { t += 60000; await recordMetrics(st, { ...base, via: { direct: 0, fallback: 0, rescue: 1 } }, t); }
  let h = healthOf(await st.get("metrics"), t);
  assert.equal(h.ok, true); assert.equal(h.via.fiDownStreak, 4);
  t += 60000; await recordMetrics(st, { ...base, via: { direct: 0, fallback: 0, rescue: 1 } }, t);
  h = healthOf(await st.get("metrics"), t);
  assert.equal(h.ok, false); assert.equal(h.via.fiPath, "down"); assert.equal(h.degraded, true);
  t += 60000; await recordMetrics(st, { ...base, via: { direct: 0, fallback: 1, rescue: 0 } }, t);
  h = healthOf(await st.get("metrics"), t);
  assert.equal(h.ok, true); assert.equal(h.via.fiPath, "fallback-only", "fi through Vercel works again, the dependency stays visible");
  // מקצה לקצה דרך run(): ה-Worker מסמן נתוני lol בלבד כ-direct; noteVia מזהה שאין בהם adsb.fi
  const { run } = await import("../lib/pushhub.mjs");
  const st2 = mem5({ "sub:a": sub5({ alerts: ["heli"] }) });
  const lolOnly = async () => Object.assign([], { sources: ["adsb.lol"], via: "direct", calls: 1, lolCalls: 1 });
  { const l = console.log; console.log = () => {}; try { for (let i = 0; i < 5; i++) await run(st2, lolOnly, async () => 201, N5 + i * 60000, null, null, undefined, { groupCap: 99 }); } finally { console.log = l; } }
  const m2 = await st2.get("metrics");
  assert.ok(m2.fiDownStreak >= 5, `fiDownStreak ${m2.fiDownStreak}`);
  assert.equal(healthOf(m2, N5 + 4 * 60000 + 1000).via.fiPath, "down");
  const st3 = mem5({ "sub:a": sub5({ alerts: ["heli"] }) });
  { const l = console.log; console.log = () => {}; try { await run(st3, async () => Object.assign([], { sources: ["adsb.fi"], via: "fallback" }), async () => 201, N5, null, null, undefined, { groupCap: 99 }); } finally { console.log = l; } }
  assert.equal((await st3.get("metrics")).fiDownStreak, 0);
  const { runChecks } = await import("../scripts/live-check.mjs");
  const f = body => async url => { const p = new URL(url).pathname, b = p === "/health" ? body : p === "/" ? '<script src="app.js"></script>' : { ac: [], sources: ["adsb.fi"] };
    return { status: 200, text: async () => typeof b === "string" ? b : JSON.stringify(b), json: async () => b }; };
  const down = await runChecks("https://x.test", { fetcher: f({ ok: false, degraded: true, lastRunAgeSec: 30, scanState: "ok", via: { fiPath: "down" } }), retry: false });
  assert.match(down.health, /Vercel fallback/);
  const only = await runChecks("https://x.test", { fetcher: f({ ok: true, lastRunAgeSec: 30, scanState: "ok", via: { fiPath: "fallback-only" } }), retry: false });
  assert.deepEqual(only.health, { warn: "all data today came through the Vercel fallback" });
});

test("review 5: a full daily group limit frees the slots of groups nobody joined within an hour", async () => {
  const { groupNew, groupScore, GROUPS_PER_DAY } = await import("../lib/groups.mjs");
  const st = mem5({ grpday: { day: "2026-12-22", n: GROUPS_PER_DAY } });
  for (let i = 0; i < 5; i++) st.map.set("grp:empty0000" + i, { at: N5 - 2 * 3600000, m: {} });
  st.map.set("grp:fresh00000", { at: N5 - 600000, m: {} });
  st.map.set("grp:joined0000", { at: N5 - 5 * 3600000, m: { abcdefghijkl: { n: "Dana", q: 1, at: N5 - 5 * 3600000 } } });
  const r = await groupNew(st, N5);
  assert.equal(r.ok, true);
  assert.equal([...st.map.keys()].filter(k => k.startsWith("grp:empty")).length, 0);
  assert.ok(st.map.has("grp:fresh00000"), "a group made minutes ago is kept for its creator");
  assert.ok(st.map.has("grp:joined0000"));
  assert.equal(st.map.get("grpday").n, GROUPS_PER_DAY - 5 + 1);
  // בלי קבוצות ריקות ישנות התקרה עדיין עוצרת
  const full = mem5({ grpday: { day: "2026-12-22", n: GROUPS_PER_DAY } });
  assert.deepEqual(await groupNew(full, N5), { error: "too many" });
  // הסריקה רצה לכל היותר פעם ב-10 דקות: בקשה נדחית נוספת לא קוראת שוב את כל הקבוצות
  let lists = 0; const l0 = full.list; full.list = async o => { lists++; return l0(o); };
  full.map.set("grp:empty99999", { at: N5 - 2 * 3600000, m: {} });
  assert.deepEqual(await groupNew(full, N5 + 60000), { error: "too many" });
  assert.equal(lists, 0);
  assert.equal((await groupNew(full, N5 + 11 * 60000)).ok, true, "after 10 minutes it scans again and frees the slot");
  assert.equal(typeof groupScore, "function");
});
