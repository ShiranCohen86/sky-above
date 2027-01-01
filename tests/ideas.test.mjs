// 2.15.0: תשעת הרעיונות - שלב טיסה, מסלול פעיל, "אראה אותו?", אורח נדיר, מקומות שמורים,
// חידון, דרכון מדינות, מצב ילדים וסיכום ערב.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import { run, markRare, rareHist, digests, DIGEST_HOUR } from "../lib/pushhub.mjs";
import { pick } from "../lib/alerts.mjs";
import { route } from "../lib/route.mjs";
import { b64u } from "../lib/webpush.mjs";
import { GEO } from "./app-geo.mjs";

const root = new URL("../", import.meta.url);
const read = f => readFile(new URL(f, root), "utf8");
const p256dh = b64u(Uint8Array.from({ length: 65 }, (_, i) => (i === 0 ? 4 : i)));
const auth = b64u(new Uint8Array(16).fill(7));
function memStorage(seed = {}) {
  const m = new Map(Object.entries(seed));
  return { map: m, get: async k => m.get(k), put: async (k, v) => { m.set(k, v); }, delete: async k => m.delete(k),
    list: async ({ prefix }) => new Map([...m].filter(([k]) => k.startsWith(prefix)).sort(([a], [b]) => (a < b ? -1 : 1))) };
}
const NOW = Date.UTC(2026, 11, 19, 12, 0);
const sub = { endpoint: "https://fcm.googleapis.com/fcm/send/x", keys: { p256dh, auth }, lat: 32, lon: 34.8, alerts: ["land"], lead: 3, near: 5, lang: "he", quiet: false, updated: NOW, zone: "Asia/Jerusalem" };

test("flight phase: low and descending is landing, climbing is take-off", () => {
  const { phaseOf, CATS } = globalThis;
  assert.equal(phaseOf({ altM: 800, vs: -4 }), "land");
  assert.equal(phaseOf({ altM: 800, vs: 6 }), "up");
  assert.equal(phaseOf({ altM: 9000, vs: -4 }), "");
  assert.equal(phaseOf({ altM: 800, vs: null }), "");
  for (const id of ["land", "up", "rare"]) assert.ok(CATS.some(c => c.id === id), id);
  // השרת יודע את מהירות הירידה ומתריע על "נוחת בקרוב"
  const out = pick(sub, [{ hex: "abc123", flight: "ELY1", t: "B738", lat: 32.01, lon: 34.8, alt_baro: 2500, baro_rate: -900, gs: 160, track: 0 }], () => 0, NOW);
  assert.equal(out.length, 1);
  assert.equal(out[0].payload.ctx.cat, "land");
});

test("rare visitor: nothing is rare in the first week, then a type unseen for 30 days is", async () => {
  const day = Math.floor(NOW / 86400000);
  const fresh = await rareHist(memStorage(), NOW);
  const a = { hex: "abc123", flight: "ELY1", t: "A388", lat: 32, lon: 34.8 };
  assert.equal(markRare(fresh, [a], NOW)[0].rare, undefined);
  const rh = { since: day - 10, seen: { "t:B738": day - 1, "a:ELY": day - 1, "t:A388": day - 40 }, hits: new Set(), dirty: false };
  assert.equal(markRare(rh, [{ ...a, t: "B738" }], NOW)[0].rare, undefined);
  assert.equal(markRare(rh, [a], NOW)[0].rare, true);
  // באותה ריצה הוא נשאר נדיר גם לקבוצת מיקום שנייה
  assert.equal(markRare(rh, [a], NOW)[0].rare, true);
  assert.equal(rh.seen["t:A388"], day);
  // השרת שומר את ההיסטוריה בין ריצות
  const s = memStorage({ "sub:t1": { ...sub, alerts: ["rare"] }, rarehist: { since: day - 10, seen: { "t:A388": day - 40, "a:ELY": day } } });
  let sends = 0;
  const r = await run(s, async () => [{ ...a, lat: 32.01, gs: 0, alt_baro: 3000 }], async () => { sends++; return 201; }, NOW);
  assert.equal(r.pushed, 1);
  assert.equal(s.map.get("rarehist").seen["t:A388"], day);
});

test("evening digest: once at 8 PM local, with what was sent today", async () => {
  // 20:10 בישראל ביום חורף = 18:10 UTC
  const at = Date.UTC(2026, 11, 19, 18, 10);
  const s = memStorage({ "sub:t1": { ...sub, digest: true }, "dg:t1": { day: "2026-12-19", n: 3, names: ["Boeing 787-9", "F-16"] } });
  const got = [];
  const send = async (_s, p) => { got.push(p); return 201; };
  assert.equal(DIGEST_HOUR, 20);
  const subs = [...(await s.list({ prefix: "sub:" })).entries()];
  assert.equal(await digests(s, subs, send, {}, at), 1);
  assert.match(got[0].body, /3 מטוסים/);
  assert.match(got[0].body, /Boeing 787-9/);
  assert.equal(await digests(s, subs, send, {}, at + 60000), 0); // פעם אחת ביום
  const off = memStorage({ "sub:t1": { ...sub, digest: false }, "dg:t1": { day: "2026-12-19", n: 3, names: [] } });
  assert.equal(await digests(off, [...(await off.list({ prefix: "sub:" })).entries()], send, {}, at), 0);
});

test("evening digest: alerts sent during the day are counted", async () => {
  const s = memStorage({ "sub:t1": { ...sub, digest: true } });
  await run(s, async () => [{ hex: "abc123", flight: "ELY1", t: "B738", lat: 32.01, lon: 34.8, alt_baro: 2500, baro_rate: -900, gs: 0, track: 0 }], async () => 201, NOW);
  const d = s.map.get("dg:t1");
  assert.equal(d.n, 1);
  assert.equal(d.day, "2026-12-19");
});

test("route keeps the country code for the passport", async () => {
  const fetcher = async () => ({ ok: true, status: 200, json: async () => ({ response: { flightroute: { airline: { name: "El Al" },
    origin: { iata_code: "TLV", municipality: "Tel Aviv", country_name: "Israel", country_iso_name: "IL", latitude: 32, longitude: 34.8 },
    destination: { iata_code: "LHR", municipality: "London", country_name: "United Kingdom", country_iso_name: "GB", latitude: 51.4, longitude: -0.4 } } } }) });
  const r = await route("ELY315", fetcher);
  assert.equal(r.from.cc, "IL");
  assert.equal(r.to.cc, "GB");
});

// ideas.js רץ בסביבה מדומה
async function loadIdeas(planes, extra = {}) {
  const store = { m: new Map(), get(k, d) { return this.m.has(k) ? this.m.get(k) : d; }, set(k, v) { this.m.set(k, v); } };
  const sb = { ...GEO, S: { lang: "he", me: [32.08, 34.78] }, me: [32.08, 34.78], store, planes, ACINFO: globalThis.ACINFO, AIRLINES_EN: globalThis.AIRLINES_EN,
    phaseOf: globalThis.phaseOf, OVER_KM: 3, DEMO: false, EXTRA: new Map(), picked: null, esc: s => String(s), note() {},
    $: () => null, document: { hidden: false, createElement: () => ({}), head: { appendChild() {} }, addEventListener() {} },
    location: { hash: "" }, setInterval() {}, MutationObserver: class { observe() {} }, Intl, ...extra };
  sb.window = sb; sb.globalThis = sb;
  vm.runInNewContext(await read("ideas.js"), sb);
  return sb;
}

test("active runway at Ben Gurion from low planes near the field", async () => {
  const planes = new Map([
    ["a", { hex: "a", lat: 32.03, lon: 34.95, altM: 600, vs: -4, track: 297, trackKnown: true }],
    ["b", { hex: "b", lat: 32.02, lon: 34.93, altM: 400, vs: -3, track: 300, trackKnown: true }],
    ["c", { hex: "c", lat: 32.0, lon: 34.85, altM: 500, vs: 8, track: 258, trackKnown: true }],
    ["c2", { hex: "c2", lat: 32.01, lon: 34.82, altM: 900, vs: 9, track: 260, trackKnown: true }],
    ["d", { hex: "d", lat: 32.3, lon: 35.2, altM: 500, vs: -4, track: 297, trackKnown: true }] // רחוק מהשדה
  ]);
  const w = await loadIdeas(planes);
  assert.equal(w.runwayNow(), "🛬 נוחתים עכשיו במסלול 30 · 🛫 ממריאים ממסלול 26");
  assert.equal((await loadIdeas(new Map())).runwayNow(), "");
  // MKT-06: אותו סף כמו לוח השמיים. מטוס אחד, או מטוס אחד על כל מסלול, לא קובעים מסלול פעיל
  const { a, c, b } = Object.fromEntries(planes);
  assert.equal((await loadIdeas(new Map([["a", a], ["c", c]]))).runwayNow(), "");
  assert.equal((await loadIdeas(new Map([["a", a], ["b", b], ["x", { ...a, track: 117 }], ["y", { ...a, track: 118 }]]))).runwayNow(), "", "a tie is not an answer");
  const app = await read("app.js"), board = await read("board.js");
  assert.match(app, /runway: window\.runwayNow\?\.\(\)/);
  assert.match(board, /window\.runwayNow\(\)/); // הלוח שואל שוב בכל ציור, לא רק בפתיחה
});

test("will I see it: angle, night and clouds", async () => {
  const w = await loadIdeas(new Map());
  // צהרי קיץ בתל אביב: השמש גבוהה; חצות: מתחת לאופק
  assert.ok(w.sunAlt(32.08, 34.78, Date.UTC(2026, 5, 21, 9, 40)) > 70);
  assert.ok(w.sunAlt(32.08, 34.78, Date.UTC(2026, 5, 21, 21, 40)) < -20);
  assert.equal(w.seeKind({ altM: 3000, km: 3 }, 40, 10), "easy");
  assert.equal(w.seeKind({ altM: 1000, km: 30 }, 40, 10), "low");
  assert.equal(w.seeKind({ altM: 3000, km: 3 }, -20, 10), "night");
  assert.equal(w.seeKind({ altM: 3000, km: 3 }, 40, 95), "cloud");
  assert.equal(w.seeKind({ altM: 10000, km: 80 }, 40, 0), "far");
  const app = await read("app.js"), headers = await read("_headers"), privacy = await read("privacy.js") + await read("privacy-card.js");
  assert.match(app, /window\.seeLine \? seeLine\(p\) : ""/);
  assert.match(headers, /connect-src[^;]*https:\/\/api\.open-meteo\.com/);
  assert.match(privacy, /Open-Meteo/);
});

test("rare visitor on the device: only after a week of history", async () => {
  const p = { hex: "abc123", t: "A388", pre: "UAE" };
  const w = await loadIdeas(new Map([["abc123", p]]));
  assert.equal(w.rareOf(p), false); // יום ראשון: הכול חדש, כלום לא נדיר
  const day = Math.floor(Date.now() / 86400000);
  const w2 = await loadIdeas(new Map([["abc123", p]]));
  w2.store.m.set("sky-seen2", { since: day - 10, seen: { "t:A388": day - 40, "a:UAE": day - 1 } });
  const w3 = await loadIdeas(new Map([["abc123", p]]), { store: w2.store });
  assert.equal(w3.rareOf(p), true);
});

test("passport: flags from the route of an opened plane", async () => {
  const extra = new Map([["abc123", { route: { from: { cc: "IL" }, to: { cc: "GB" } } }]]);
  const w = await loadIdeas(new Map(), { EXTRA: extra, picked: "abc123" });
  w.skyIdeas.recordPassport();
  const html = w.skyIdeas.passportHtml();
  assert.match(html, /2 מדינות/);
  assert.match(html, /🇮🇱/);
  assert.match(html, /🇬🇧/);
  const ideas = await read("ideas.js");
  assert.match(ideas, /127397 \+ c\.charCodeAt\(0\)/); // דגל מקוד מדינה
  assert.match(ideas, /sky-passport/);
});

test("app wiring: ideas.js loads after start, digest is synced, new categories grouped as conditions", async () => {
  const app = await read("app.js"), sw = await read("sw.js"), check = await read("scripts/check.mjs");
  assert.match(app, /\["ideas\.js","ideas2\.js"/);
  assert.match(app, /\(\{ digest, pickup, takeoff, dx, watch, vis \}\) => \(\{ digest: !!digest, pickup, takeoff, dx, watch, vis \}\)\)\(store\.get\("sky-ideas", \{\}\) \|\| \{\}\)/);
  assert.match(app, /const cond = \["sos", "low", "over", "land", "up", "rare"\]/);
  assert.match(sw, /"ideas\.js"/);
  assert.match(check, /"ideas\.js"/);
  const { SHELL_FILES } = await import("../scripts/check.mjs");
  assert.ok(!SHELL_FILES.includes("ideas.js"), "not part of the first load");
  const ideas = await read("ideas.js");
  for (const k of ["kid", "quiz", "passportHint", "places", "digest", "see_easy", "rwyLand"]) {
    assert.equal((ideas.match(new RegExp(`\\b${k}:`, "g")) || []).length, 2, `${k} in he and en`);
  }
});

test("quiz: varied question kinds, names always in English", async () => {
  const w = await loadIdeas(new Map());
  const { buildQuiz, quizPick, QUIZ_KINDS } = w.skyIdeas;
  const p = { hex: "abc123", t: "B738", pre: "ELY", altM: 10668, kmh: 850, gsKnown: true };
  const r = { airline: "El Al", from: { city: "Tel Aviv", country: "Israel", cc: "IL" }, to: { city: "London", country: "United Kingdom", cc: "GB" } };
  const want = { model: "Boeing 737-800", airline: "El Al", country: "United Kingdom", dest: "London", alt: "> 9,000 m", speed: "> 800 km/h" };
  assert.deepEqual([...QUIZ_KINDS].sort(), Object.keys(want).sort());
  for (const k of QUIZ_KINDS) {
    const q = buildQuiz(p, r, k);
    assert.ok(q, k);
    assert.equal(q.right, want[k], k);
    assert.equal(q.opts.length, 4, k);
    assert.equal(new Set(q.opts).size, 4, k);
    assert.ok(q.opts.includes(q.right), k);
    assert.doesNotMatch(q.opts.join(" ") + q.clue, /[\u0590-\u05FF]/, `${k}: no Hebrew names or terms`);
  }
  // בלי מסלול אין שאלת יעד או מדינה, ובלי גובה אין שאלת גובה
  assert.equal(buildQuiz(p, null, "dest"), null);
  assert.equal(buildQuiz(p, null, "country"), null);
  assert.equal(buildQuiz({ ...p, altM: null }, r, "alt"), null);
  assert.equal(buildQuiz({ ...p, gsKnown: false }, r, "speed"), null);
  // שם יעד לא באנגלית (למשל מסלול דוגמה בעברית) לא נכנס לחידון
  assert.equal(buildQuiz(p, { ...r, to: { city: "לונדון", country: "", cc: "" } }, "dest"), null);
  // רמז מוצא ליעד, שלב טיסה לגובה, וערך אמיתי במשוב
  assert.match(buildQuiz(p, r, "dest").clue, /from Tel Aviv/);
  assert.match(buildQuiz(p, r, "alt").clue, /cruising/);
  assert.equal(buildQuiz(p, r, "alt").fact, "10,668 m");
  assert.equal(buildQuiz(p, r, "dest").fact, "Tel Aviv \u2192 London");
  // קרוב לגבול רצועה לא שואלים
  assert.equal(buildQuiz({ ...p, altM: 8950 }, r, "alt"), null);
  assert.equal(buildQuiz({ ...p, kmh: 790 }, r, "speed"), null);
  // מסיחי דגם: לא מאותה משפחה, ורובם מאותה קטגוריה
  for (let i = 0; i < 50; i++) {
    const q = buildQuiz(p, r, "model");
    assert.ok(!q.opts.some(o => o !== q.right && o.startsWith("Boeing 737")), q.opts.join());
  }
});

test("quiz: deck cycles every kind once, never the same kind twice in a row", async () => {
  const w = await loadIdeas(new Map());
  const { quizPick, QUIZ_KINDS } = w.skyIdeas;
  let deck = [], last = "", seen = [];
  for (let i = 0; i < 18; i++) {
    const got = quizPick(deck, last, QUIZ_KINDS);
    assert.notEqual(got.kind, last, `round ${i}`);
    deck = got.deck; last = got.kind; seen.push(got.kind);
  }
  assert.equal(new Set(seen.slice(0, 6)).size, 6, "first cycle covers all kinds");
  // כשסוג אחד לא זמין (אין מסלול), הוא נשאר בחפיסה ולא חוסם את השאר
  const got = quizPick(["dest", "alt"], "model", ["model", "alt", "speed"]);
  assert.equal(got.kind, "alt");
  assert.deepEqual([...got.deck], ["dest"]);
});

test("PHOTO-credit-link: the quiz photo itself links to its page, unchanged, and the photographer stays beside it", async () => {
  const link = "https://www.planespotters.net/photo/1234567/4x-eda-el-al?utm_source=api&x=1", made = [];
  const el = () => ({ setAttribute() {}, addEventListener() {}, classList: { contains: () => false }, querySelector: () => ({ focus() {}, addEventListener() {} }), querySelectorAll: () => [], focus() {}, remove() {} });
  const p = { hex: "abc123", t: "B738", pre: "ELY", altM: 10668, kmh: 850, gsKnown: true };
  const w = await loadIdeas(new Map([["abc123", p]]), {
    EXTRA: new Map([["abc123", { photo: { src: "https://t.plnspttrs.net/2.jpg", link, by: "Jane Doe" }, route: null }]]),
    esc: s => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;"), loadExtra() {}, setTimeout: f => f(),
    document: { hidden: false, activeElement: null, createElement: () => { const e = el(); made.push(e); return e; }, head: { appendChild() {} }, body: { appendChild() {} }, addEventListener() {} }
  });
  await w.skyIdeas.quiz(el());
  const html = made.find(e => /quiz-opts/.test(e.innerHTML || ""))?.innerHTML;
  assert.ok(html, "a question was asked");
  const [, href, inside] = /<a [^>]*href="([^"]+)"[^>]*target="_blank"[^>]*>(.*?)<\/a>/.exec(html);
  assert.equal(href.replace(/&amp;/g, "&"), link);
  assert.match(inside, /^<img [^>]*src="https:\/\/t\.plnspttrs\.net\/2\.jpg"/);
  assert.match(html, /צילום: Jane Doe/);
  assert.doesNotMatch(/alt="([^"]*)"/.exec(inside)[1], /737|Boeing|El Al/, "the link text does not give the answer away");
});

test("quiz focus trap: Shift+Tab from the photo and from the heading stays inside", async () => {
  const doc = { hidden: false, activeElement: null, head: { appendChild() {} }, body: { appendChild() {} }, addEventListener() {} }, keys = [];
  const item = n => ({ n, offsetParent: {}, focus() { doc.activeElement = this; } }), h = item("h"), a = item("a"), b = item("b"), z = item("z");
  const box = { setAttribute() {}, classList: { contains: () => false }, remove() {}, addEventListener: (ev, f) => { if (ev === "keydown") keys.push(f); }, querySelector: s => s === "h2" || s === "#quiz-h" ? h : null,
    querySelectorAll: s => [...(/\[tabindex\](?!:not)/.test(s) ? [h] : []), ...(/a\[href\]/.test(s) ? [a] : []), b, z] };
  doc.createElement = () => box;
  const w = await loadIdeas(new Map([["abc123", { hex: "abc123", t: "B738", pre: "ELY", altM: 10668, kmh: 850, gsKnown: true }]]), {
    EXTRA: new Map([["abc123", { photo: { src: "https://t.plnspttrs.net/2.jpg", link: "https://www.planespotters.net/photo/1", by: "J" }, route: null }]]),
    esc: String, loadExtra() {}, setTimeout: f => f(), document: doc });
  await w.skyIdeas.quiz({ focus() {} });
  const press = (from, shiftKey) => { doc.activeElement = from; let stopped = false; keys.at(-1)({ key: "Tab", shiftKey, preventDefault() { stopped = true; } }); return [stopped, doc.activeElement.n]; };
  assert.deepEqual(press(a, true), [true, "z"]); assert.deepEqual(press(h, true), [true, "z"]); assert.deepEqual(press(z, false), [true, "a"]); assert.deepEqual(press(b, true), [false, "b"]);
});
