// התראות: עברית RTL מפורש (dir/lang) בשרת, מקומית וב-SW, ואייקון ראשי שהוא
// תמיד צללית סוג כלי הטיס — לעולם לא לוגו האפליקציה. תמונת Planespotters רק כ-image.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import { pick, routeLines, shapeOf, iconsFor, dirLang } from "../lib/alerts.mjs";

const ME = [32.0853, 34.7818];
const inbound = over => ({
  hex: "abc123", flight: "ELY517", t: "B738", lat: ME[0] + 0.2, lon: ME[1],
  track: 180, gs: 400, alt_baro: 10000, seen_pos: 1, ...over
});
const sub = lang => ({ lat: ME[0], lon: ME[1], lead: 3, near: 5, alerts: ["narrow", "heli", "wide", "fighter", "small", "biz", "cargo", "giant"], lang });

test("server payload: Hebrew is dir=rtl lang=he, English dir=ltr lang=en", () => {
  const he = pick(sub("he"), [inbound()], () => 0)[0].payload;
  assert.equal(he.dir, "rtl"); assert.equal(he.lang, "he");
  assert.match(he.title, /^\u200FEl Al יעבור מעליך/); // שם חברה באנגלית, משפט עברי
  assert.ok(he.body.split("\n").every(l => l.startsWith("\u200F")), he.body);
  const en = pick(sub("en"), [inbound()], () => 0)[0].payload;
  assert.equal(en.dir, "ltr"); assert.equal(en.lang, "en");
  assert.ok(!en.title.includes("\u200F") && !en.body.includes("\u200F"), en.body);
  assert.deepEqual(dirLang("he"), { dir: "rtl", lang: "he" });
  assert.deepEqual(dirLang("en"), { dir: "ltr", lang: "en" });
  assert.deepEqual(dirLang(undefined), { dir: "rtl", lang: "he" }); // מנוי ישן בלי שפה = עברית, כמו שאר השרת
});

test("server body order: distance/direction, model/altitude, then reason; route slots before reason", () => {
  const a = pick(sub("he"), [inbound()], () => 0)[0];
  const lines = a.payload.body.split("\n");
  // 2.47, תיקון 21: עם מקום אחד אין שורת "המיקום שלי"; המרחק והכיוון ראשונים
  assert.match(lines[0], /במרחק 22 ק"מ · הסתכל לכיוון צפון/);
  assert.match(lines[1], /Boeing 737-800 · גובה 3,048 מ' · 741 קמ"ש/); // מספרים ויחידות בלי היפוך
  assert.match(lines[2], /בחרת:/);
  // pushhub מרכיב [bodyTop, route, bodyTail]: המסלול אחרי גובה ולפני הסיבה
  const assembled = [a.bodyTop, ...routeLines("he", { from: { city: "Tel Aviv" }, to: { city: "London" } }), a.bodyTail].join("\n");
  assert.ok(assembled.indexOf("גובה") < assembled.indexOf("Tel Aviv"), assembled);
  assert.ok(assembled.indexOf("Tel Aviv") < assembled.indexOf("בחרת"), assembled);
});

test("route line: cities stay English, arrow points origin to destination in both directions", () => {
  assert.deepEqual(routeLines("en", { from: { city: "Tel Aviv" }, to: { city: "London" } }), ["Tel Aviv → London"]);
  const [he] = routeLines("he", { from: { city: "Tel Aviv" }, to: { city: "London" } });
  // כל עיר באי LTR משלה (FSI/PDI): בלי זה שתי הערים והחץ מתמזגים לרצף LTR אחד
  // והחץ נראה הפוך (London ← Tel Aviv נקרא מלונדון לתל אביב)
  assert.equal(he, "\u200F\u2068Tel Aviv\u2069 ← \u2068London\u2069");
  // סדר ויזואלי: בפסקה RTL האיים מסודרים מימין לשמאל לפי הסדר הלוגי,
  // אז משמאל לימין רואים יעד, חץ שמאלה, מוצא — המוצא מימין והחץ מצביע ליעד
  const islands = [...he.matchAll(/\u2068([^\u2069]+)\u2069/g)].map(m => m[1]);
  assert.deepEqual(islands, ["Tel Aviv", "London"], "logical order is origin, destination");
  const visualLeftToRight = [...islands].reverse();
  assert.deepEqual(visualLeftToRight, ["London", "Tel Aviv"], "origin rightmost, destination leftmost");
  assert.ok(he.includes(" ← "), "arrow points left, from origin (right) to destination (left)");
});

test("silhouette mapping: every main aircraft kind, generic jet fallback", () => {
  const shape = (c, extra = {}) => shapeOf({ info: { c, ...extra }, pre: extra.pre || "ELY", mil: !!extra.mil });
  assert.equal(shape("heli"), "heli");
  assert.equal(shape("fighter"), "fighter");
  assert.equal(shape("narrow", { mil: true }), "jet"); // הכרעת בעלים 23.12.2026: צבאי שסוגו ידוע ואינו קרב (P-8, G550) = סילון רגיל
  assert.equal(shape(null, { mil: true }), "jet"); // MKT-05: צבאי מסוג לא ידוע מצויר כמטוס רגיל
  assert.equal(shape("wide"), "wide");
  assert.equal(shape("giant"), "wide");
  assert.equal(shape("wide", { cargo: 1 }), "wide"); // מטען = גוף רחב
  assert.equal(shape("narrow", { pre: "FDX" }), "wide"); // חברת מטען ידועה
  assert.equal(shape("narrow"), "jet"); // נוסעים רגיל
  assert.equal(shape("biz"), "jet"); // פרטי/עסקי = סילון
  assert.equal(shape("small"), "prop");
  assert.equal(shape("prop"), "prop");
  assert.equal(shape(null), "jet"); // סוג לא ידוע = צללית גנרית, לא לוגו אפליקציה
  assert.equal(shapeOf({}), "jet");
  assert.equal(shapeOf(null), "jet");
  for (const s of ["jet", "wide", "fighter", "prop", "heli"])
    assert.deepEqual(iconsFor(s), { icon: `icons/n-${s}.png`, badge: `icons/b-${s}.png` });
  assert.deepEqual(iconsFor("bogus"), { icon: "icons/n-jet.png", badge: "icons/b-jet.png" });
});

test("server payload icon follows the aircraft kind (heli, fighter, wide, prop)", () => {
  const iconOf = over => pick(sub("he"), [inbound(over)], () => 0)[0]?.payload.icon;
  assert.equal(iconOf({ t: "EC35", flight: "" }), "icons/n-heli.png");
  assert.equal(iconOf({ t: "B77W" }), "icons/n-wide.png");
  assert.equal(iconOf({ t: "F16", flight: "" }), "icons/n-fighter.png"); // A6 בלי דגם כבר לא קרב (2.46.1)
  assert.equal(iconOf({ t: "C172", flight: "", gs: 100, alt_baro: 2000, lat: ME[0] + 0.04 }), "icons/n-prop.png");
});

// --- service worker: מטען פוש -> showNotification ---
const swCode = await readFile(new URL("../sw.js", import.meta.url), "utf8");
async function pushToSw(payload) {
  const handlers = {}, notes = [];
  const self = {
    addEventListener: (n, fn) => { handlers[n] = fn; },
    registration: {
      scope: "https://example.com/",
      showNotification: async (title, opts) => notes.push([title, opts]),
      getNotifications: async () => []
    },
    skipWaiting: async () => {}, clients: { claim: async () => {}, matchAll: async () => [], openWindow: async () => {} }
  };
  const caches = { open: async () => ({ match: async () => undefined, put: async () => {}, keys: async () => [] }), keys: async () => [], delete: async () => true };
  vm.runInNewContext(swCode, { self, caches, location: { origin: "https://example.com" }, fetch: async () => { throw new Error("offline"); }, URL, console, Request: class {}, Response, AbortSignal });
  const waits = [];
  handlers.push({ data: { json: () => payload }, waitUntil: p => waits.push(Promise.resolve(p).catch(() => {})) });
  await Promise.all(waits);
  assert.equal(notes.length, 1);
  return notes[0];
}

test("SW: Hebrew payload keeps dir/lang and heli silhouette; photo stays large image only", async () => {
  const [, o] = await pushToSw({ title: "\u200Fמסוק מעליך", body: "\u200Fעכשיו במרחק 2 ק\"מ", hex: "abc123", dir: "rtl", lang: "he", icon: "icons/n-heli.png", badge: "icons/b-heli.png", image: "https://t.plnspttrs.net/2.jpg" });
  assert.equal(o.dir, "rtl"); assert.equal(o.lang, "he");
  assert.equal(o.icon, "icons/n-heli.png?v=2.56.0"); assert.equal(o.badge, "icons/b-heli.png?v=2.56.0");
  assert.equal(o.image, "https://t.plnspttrs.net/2.jpg");
});

test("SW: missing/foreign/app-logo icon falls back to generic silhouette, never the app logo", async () => {
  for (const icon of [undefined, "icons/icon-192.png", "https://evil.example/logo.png", "icons/n-bogus.png?v=2.56.0"]) {
    const [, o] = await pushToSw({ title: "x", body: "y", hex: "abc123", icon });
    assert.equal(o.icon, "icons/n-jet.png?v=2.56.0", String(icon));
    assert.equal(o.badge, "icons/b-jet.png?v=2.56.0");
    assert.equal(o.image, undefined);
  }
  const [, o] = await pushToSw({ title: "x", body: "y", hex: "abc123", image: "https://evil.example/p.jpg" });
  assert.equal(o.image, undefined, "foreign image dropped");
});

test("SW: old payload without dir derives direction from lang; English is ltr", async () => {
  assert.equal((await pushToSw({ title: "x", body: "y", lang: "he" }))[1].dir, "rtl");
  const [, en] = await pushToSw({ title: "El Al passes over you", body: "22 km away", dir: "ltr", lang: "en", icon: "icons/n-wide.png?v=2.56.0" });
  assert.equal(en.dir, "ltr"); assert.equal(en.lang, "en"); assert.equal(en.icon, "icons/n-wide.png?v=2.56.0");
  assert.equal((await pushToSw({ title: "x", body: "y" }))[1].dir, "auto");
});

test("SW precaches the silhouette icons so they exist offline", () => {
  for (const s of ["jet", "wide", "fighter", "prop", "heli"]) assert.ok(swCode.includes(`icons/n-${s}.png?v=2.56.0`) || swCode.includes("flatMap"), s);
  assert.match(swCode, /flatMap\(s => \[`icons\/n-\$\{s\}\.png\?v=2\.56\.0`, `icons\/b-\$\{s\}\.png\?v=2\.56\.0`\]/);
});

// --- התראה מקומית (app.js pushNote) ---
const app = await readFile(new URL("../app.js", import.meta.url), "utf8");
function localNote(lang) {
  const start = app.indexOf("function pushNote(");
  const fn = app.slice(start, app.indexOf("\n}\n", start) + 3);
  const RLM = "\u200F";
  const sandbox = {
    S: { lang }, OVER_KM: 3,
    label: () => "El Al",
    t: (k, v = {}) => ({ pnOverIn: `El Al יעבור מעליך ${v.when}`, pnDist: `עכשיו במרחק ${v.km} ק"מ`, pnAlt: `גובה ${v.m} מ' · ${v.kmh} קמ"ש`, pnRoute: `\u2068${v.a}\u2069 ← \u2068${v.b}\u2069`, photoBy: `צילום: ${v.n}`, myLoc: lang === "en" ? "My location" : "המיקום שלי" })[k] || k,
    EXTRA: new Map([["abc123", { route: { from: { city: "Tel Aviv" }, to: { city: "London" } } }]]),
    lookLine: () => "הסתכל לכיוון צפון",
    typeName: () => "Boeing 787-9",
    reasonLine: () => "בחרת: מטוסים גדולים (רחבי גוף)",
    dirLine: s => lang === "en" || !s ? s : RLM + s,
    alertShape: () => "wide",
    alertCtxByHex: new Map()
  };
  const pushNote = vm.runInNewContext(fn + "\npushNote;", sandbox);
  return pushNote({ hex: "abc123", km: 22, cpaKm: 1, altM: 3200, kmh: 640, gsKnown: true }, { id: "wide" }, "בעוד 3 דקות", "https://t.plnspttrs.net/2.jpg", "Someone", true);
}

test("local notification: Hebrew rtl + silhouette icon + photo as image, route after altitude", () => {
  const [title, o] = localNote("he");
  assert.equal(o.dir, "rtl"); assert.equal(o.lang, "he");
  assert.equal(o.icon, "icons/n-wide.png?v=2.56.0"); assert.equal(o.badge, "icons/b-wide.png?v=2.56.0");
  assert.equal(o.image, "https://t.plnspttrs.net/2.jpg");
  assert.match(title, /^\u200FEl Al יעבור מעליך/);
  const lines = o.body.split("\n");
  assert.ok(lines.every(l => l.startsWith("\u200F")), o.body);
  assert.match(lines[0], /המיקום שלי/);
  assert.match(lines[1], /במרחק 22 ק"מ/);
  assert.match(lines[2], /Boeing 787-9 · גובה 3,200 מ' · 640 קמ"ש/);
  assert.equal(lines[3], "\u200F\u2068Tel Aviv\u2069 ← \u2068London\u2069");
  assert.match(lines[4], /בחרת:/);
});

test("local notification: English ltr", () => {
  const [, o] = localNote("en");
  assert.equal(o.dir, "ltr"); assert.equal(o.lang, "en");
});

test("staged t60/over payloads carry the photo credit with the image", async () => {
  const { run } = await import("../lib/pushhub.mjs");
  const { b64u } = await import("../lib/webpush.mjs");
  const NOW = 1_700_000_000_000;
  const keys = { p256dh: b64u(Uint8Array.from({ length: 65 }, (_, i) => (i === 0 ? 4 : i))), auth: b64u(new Uint8Array(16).fill(7)) };
  const m = new Map([["sub:test1", { endpoint: "https://fcm.googleapis.com/fcm/send/x", keys, lat: ME[0], lon: ME[1], alerts: ["narrow"], lead: 3, near: 5, lang: "he", quiet: false, updated: NOW }]]);
  const storage = { map: m, get: async k => m.get(k), put: async (k, v) => { m.set(k, v); }, delete: async k => m.delete(k), list: async ({ prefix }) => new Map([...m].filter(([k]) => k.startsWith(prefix))) };
  const sent = [];
  const photo = { icon: "https://t.plnspttrs.net/1.jpg", image: "https://t.plnspttrs.net/2.jpg", by: "Someone" };
  const r = await run(storage, async () => [inbound()], async (s, payload) => { sent.push(payload); return 201; }, NOW,
    async () => ({ airline: "El Al", from: { city: "Tel Aviv" }, to: { city: "London" } }), async () => photo);
  assert.equal(r.pushed, 1);
  assert.match(sent[0].body, /צילום: Someone/);
  const queued = [...m.entries()].filter(([k]) => k.startsWith("q:")).map(([, v]) => v.p);
  assert.ok(queued.length >= 1, "staged alerts queued");
  for (const p of queued) {
    assert.equal(p.image, photo.image, "staged payload shows the photo");
    assert.match(p.body, /צילום: Someone/, "and its credit");
    assert.equal(p.dir, "rtl"); assert.equal(p.lang, "he");
  }
});
