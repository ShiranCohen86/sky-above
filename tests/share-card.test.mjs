// 2.27.0: כרטיס מטוס לשיתוף — canvas עם תמונה+קרדיט Planespotters, מסלול ונתונים,
// Web Share עם קובץ כשנתמך, fallback הורדת PNG + העתקת טקסט/קישור, ונפילה חיננית
// בלי תמונה כש-CORS חוסם. הרצה: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import vm from "node:vm";

const read = f => readFile(new URL("../" + f, import.meta.url), "utf8");
const [app, more, cl] = await Promise.all([read("app.js"), read("more.js"), read("changelog.js")]);
const extractFn = (name, sandbox = {}) => {
  let start = more.indexOf(`function ${name}(`);
  assert.notEqual(start, -1, name);
  if (more.slice(start - 6, start) === "async ") start -= 6;
  const src = more.slice(start, more.indexOf("\n}\n", start) + 3);
  return vm.runInNewContext(`${src}\n${name};`, sandbox);
};

const TXT = {
  he: { dist: "מרחק ממך", alt: "גובה", speed: "מהירות", km: "ק\"מ", m: "מ'", kmh: "קמ\"ש", photoBy: "צילום: {n}", title: "השמיים מעלינו", shareNow: "בשמיים עכשיו" },
  en: { dist: "Distance", alt: "Altitude", speed: "Speed", km: "km", m: "m", kmh: "km/h", photoBy: "Photo: {n}", title: "Sky Above", shareNow: "In the sky right now" }
};
const dataSandbox = (lang, extra) => ({
  EXTRA: new Map([["abc123", extra]]),
  S: { lang },
  t: (k, v = {}) => (TXT[lang][k] || k).replace(/\{(\w+)\}/g, (_, x) => v[x] ?? ""),
  label: () => "El Al",
  typeName: () => "Boeing 787-9",
  routeProgress: () => ({ pct: 42, leftKm: 100, etaSec: null }),
  planeGroup: () => "wide",
  shapeFor: () => '<path d="M0-9.9L1 2z"/>', planeShape: () => '<path d="M0-9.9L1 2z"/>',
  SHAPES: { jet: '<path d="M0-9.8L1 2z"/>' }
});
const plane = { hex: "abc123", call: "ELY001", reg: "4X-EDA", km: 12.34, altM: 10668, kmh: 912, gsKnown: true, lat: 33, lon: 30, info: { c: "wide" } };
const route = { from: { iata: "TLV", city: "Tel Aviv", country: "Israel", lat: 32, lon: 34.9 }, to: { iata: "LHR", city: "London", country: "United Kingdom", lat: 51.5, lon: -0.45 } };

test("card data: English names, route, distance/altitude/speed, photo credit", () => {
  const fn = extractFn("shareCardData", dataSandbox("he", { route, photo: { src: "https://cdn.plnspttrs.net/x.jpg", by: "Jane Doe", link: "https://www.planespotters.net/photo/123" } }));
  const d = fn(plane);
  assert.equal(d.name, "El Al");
  assert.equal(d.sub, "Boeing 787-9 · ELY001 · 4X-EDA");
  assert.deepEqual(JSON.parse(JSON.stringify(d.route)), {
    from: { code: "TLV", city: "Tel Aviv, Israel" },
    to: { code: "LHR", city: "London, United Kingdom" }, pct: 42
  });
  assert.deepEqual(JSON.parse(JSON.stringify(d.stats)), [
    { label: "מרחק ממך", value: "12.3 ק\"מ" },
    { label: "גובה", value: "10,668 מ'" },
    { label: "מהירות", value: "912 קמ\"ש" }
  ]);
  assert.equal(d.credit, "צילום: Jane Doe · Planespotters"); // קרדיט צלם + מקור על הכרטיס
  assert.equal(d.photo.link, "https://www.planespotters.net/photo/123"); // קישור הצלם עובר לכיתוב (תנאי Planespotters)
  assert.equal(d.app, "השמיים מעלינו");
  assert.equal(d.shape, "M0-9.9L1 2z");
});

test("card data: missing route/photo/numbers stay honest, credit never duplicates", () => {
  const fn = extractFn("shareCardData", dataSandbox("en", { route: null, photo: { src: "https://cdn.plnspttrs.net/x.jpg", by: "" } }));
  const d = fn({ ...plane, km: NaN, altM: null, gsKnown: false });
  assert.equal(d.route, null);
  assert.deepEqual([...d.stats.map(s => s.value)], ["—", "—", "—"]); // חסר מוצג כחסר, לא 0
  assert.equal(d.credit, "Planespotters");
  const noPhoto = extractFn("shareCardData", dataSandbox("en", {}))(plane);
  assert.equal(noPhoto.photo, null);
  assert.equal(noPhoto.credit, "");
});

// canvas מזויף שמקליט מה צויר
function fakeCanvas() {
  const texts = [], calls = [];
  const ctx = {
    fillStyle: "", strokeStyle: "", lineWidth: 1, font: "", textAlign: "", direction: "", lineCap: "",
    measureText: t => ({ width: String(t).length * 18 }),
    createLinearGradient: () => ({ addColorStop() {} }),
    fillRect() {}, save() {}, restore() {}, beginPath() {}, rect() {}, clip() {}, closePath() {},
    moveTo() {}, lineTo() {}, arcTo() {}, arc() {}, quadraticCurveTo() {}, setLineDash() {}, translate() {}, rotate() {}, scale() {},
    drawImage() { calls.push("drawImage"); },
    fill(p) { if (p) calls.push("fillPath"); },
    stroke(p) { if (p) calls.push("strokePath"); },
    fillText(t, x, y) { texts.push({ t: String(t), x, y, align: this.textAlign, dir: this.direction }); }
  };
  const canvas = { width: 0, height: 0, getContext: () => ctx };
  return { canvas, texts, calls };
}
const drawWith = (lang, extra, img) => {
  const d = extractFn("shareCardData", dataSandbox(lang, extra))(plane);
  const f = fakeCanvas();
  const draw = extractFn("drawShareCard", {
    document: { createElement: () => f.canvas },
    Path2D: class { constructor(d) { this.d = d; } }
  });
  const c = draw(d, img);
  return { ...f, c, d };
};

test("draw: photo banner with readable credit, route arrow follows language direction", () => {
  const img = { naturalWidth: 420, naturalHeight: 280 };
  const he = drawWith("he", { route, photo: { src: "x", by: "Jane Doe" } }, img);
  assert.equal(he.c.width, 1080); assert.equal(he.c.height, 1280);
  assert.ok(he.calls.includes("drawImage"), "photo drawn");
  const all = he.texts.map(x => x.t);
  for (const want of ["צילום: Jane Doe · Planespotters", "El Al", "Boeing 787-9 · ELY001 · 4X-EDA", "TLV", "LHR", "←", "12.3 ק\"מ", "sky-above.shiranc86.workers.dev"])
    assert.ok(all.includes(want), "missing on card: " + want);
  assert.ok(all.some(t => t.includes("השמיים מעלינו") && t.includes("Sky Above")), "app name HE+EN");
  // עברית: שם החברה מיושר לימין (צד ההתחלה), TLV מימין ל-LHR
  const name = he.texts.find(x => x.t === "El Al");
  assert.equal(name.align, "right"); assert.ok(name.x > 540);
  assert.ok(he.texts.find(x => x.t === "TLV").x > he.texts.find(x => x.t === "LHR").x);

  const en = drawWith("en", { route, photo: { src: "x", by: "Jane Doe" } }, img);
  const enAll = en.texts.map(x => x.t);
  assert.ok(enAll.includes("→") && !enAll.includes("←"), "EN arrow points right");
  assert.ok(enAll.includes("Photo: Jane Doe · Planespotters"));
  assert.equal(en.texts.find(x => x.t === "El Al").align, "left");
  assert.ok(en.texts.find(x => x.t === "TLV").x < en.texts.find(x => x.t === "LHR").x);
});

test("draw without photo: sky banner + one yellow silhouette, no credit line", () => {
  const f = drawWith("en", { route }, null);
  assert.ok(!f.calls.includes("drawImage"));
  assert.ok(f.calls.includes("fillPath"), "silhouette drawn from the plane shape");
  assert.ok(!f.texts.some(x => x.t.includes("Planespotters")), "no photo, no credit");
});

test("canvasBlob: tainted canvas resolves null instead of throwing at the user", async () => {
  const fn = extractFn("canvasBlob");
  assert.equal(await fn({ toBlob() { throw new Error("SecurityError"); } }), null);
  assert.equal(await fn({ toBlob(cb) { cb(null); } }), null);
  const blob = { type: "image/png" };
  assert.equal(await fn({ toBlob(cb) { cb(blob); } }), blob);
});

test("loadSharePhoto: CORS mode on, failure/timeout resolve null (graceful no-photo card)", async () => {
  const imgs = [];
  class FakeImage { constructor() { imgs.push(this); } set src(v) { this._src = v; queueMicrotask(() => this.onerror?.()); } }
  const fn = extractFn("loadSharePhoto", { Image: FakeImage, setTimeout, Promise });
  assert.equal(await fn("https://cdn.plnspttrs.net/x.jpg"), null);
  assert.equal(imgs[0].crossOrigin, "anonymous"); // בלי זה canvas מזדהם
});

// sharePlane עם סביבה מבוקרת: בודקים את מסלולי השיתוף עצמם
function shareEnv({ canShareFiles = true, shareImpl, blobSeq = [{ type: "image/png" }], clipboardOk = true, card = { photo: { src: "https://cdn.plnspttrs.net/x.jpg" } } } = {}) {
  const events = { share: [], downloads: [], copied: [], notes: [], draws: [] };
  let blobI = 0;
  const sandbox = {
    planes: new Map([["abc123", plane]]),
    label: () => "El Al",
    t: k => k,
    shareText: () => "✈️ El Al in the sky right now",
    shareCardData: () => card,
    loadSharePhoto: async () => ({ naturalWidth: 420 }),
    drawShareCard: (d, img) => { events.draws.push(!!img); return {}; },
    canvasBlob: async () => blobSeq[Math.min(blobI++, blobSeq.length - 1)],
    location: { origin: "https://sky-above.shiranc86.workers.dev", pathname: "/" },
    navigator: {
      canShare: d => canShareFiles && !!d.files,
      share: async d => { events.share.push(d); if (shareImpl) return shareImpl(d); },
      clipboard: { writeText: async t => { if (!clipboardOk) throw new Error("denied"); events.copied.push(t); } }
    },
    document: {
      querySelector: () => ({ disabled: false }),
      createElement: () => ({ click() { events.downloads.push(this.download); }, remove() {} }),
      body: { appendChild() {} }
    },
    URL: { createObjectURL: () => "blob:x", revokeObjectURL() {} },
    File: class { constructor(parts, name, opts) { this.name = name; this.type = opts.type; } },
    note: (text, retry, kind) => events.notes.push({ text, kind }),
    setTimeout
  };
  return { fn: extractFn("sharePlane", sandbox), events };
}

test("share: Web Share with PNG file, text and focus link when supported", async () => {
  const { fn, events } = shareEnv();
  await fn("abc123");
  assert.equal(events.share.length, 1);
  const d = events.share[0];
  assert.equal(d.files[0].name, "sky-above-ELY001.png");
  assert.equal(d.files[0].type, "image/png");
  assert.match(d.text, /El Al/);
  assert.match(d.text, /\?focus=abc123/, "link survives inside the caption");
  assert.deepEqual(events.downloads, []);
});

test("share caption: photographer credit+link included only when the photo is on the card", async () => {
  const card = { photo: { src: "https://cdn.plnspttrs.net/x.jpg", link: "https://www.planespotters.net/photo/123" }, credit: "Photo: Jane Doe · Planespotters" };
  const ok = shareEnv({ card });
  await ok.fn("abc123");
  assert.match(ok.events.share[0].text, /Photo: Jane Doe · Planespotters: https:\/\/www\.planespotters\.net\/photo\/123/, "credit+link in caption");
  assert.match(ok.events.share[0].text, /\?focus=abc123/, "app link still there");
  const tainted = shareEnv({ card, blobSeq: [null, { type: "image/png" }] }); // ציור מחדש בלי תמונה
  await tainted.fn("abc123");
  assert.deepEqual(tainted.events.draws, [true, false]);
  assert.doesNotMatch(tainted.events.share[0].text, /planespotters\.net\/photo/, "no photo on card, no photographer link");
});

test("share: user cancelling the share sheet does not trigger a download", async () => {
  const abort = new Error("cancelled"); abort.name = "AbortError";
  const { fn, events } = shareEnv({ shareImpl: () => { throw abort; } });
  await fn("abc123");
  assert.deepEqual(events.downloads, []);
  assert.deepEqual(events.notes, []);
});

test("share fallback: no file-share support downloads PNG and copies text+link", async () => {
  const { fn, events } = shareEnv({ canShareFiles: false });
  await fn("abc123");
  assert.deepEqual(events.share, []);
  assert.deepEqual(events.downloads, ["sky-above-ELY001.png"]);
  assert.equal(events.copied.length, 1);
  assert.match(events.copied[0], /\?focus=abc123/);
  assert.deepEqual(events.notes, [{ text: "shareSaved", kind: "win" }]);
});

test("share fallback: clipboard denied still saves the PNG and says only that", async () => {
  const { fn, events } = shareEnv({ canShareFiles: false, clipboardOk: false });
  await fn("abc123");
  assert.deepEqual(events.downloads, ["sky-above-ELY001.png"]);
  assert.deepEqual(events.notes, [{ text: "shareDl", kind: "win" }]);
});

test("share: tainted photo canvas redraws without the photo, never errors", async () => {
  const { fn, events } = shareEnv({ blobSeq: [null, { type: "image/png" }] });
  await fn("abc123");
  assert.deepEqual(events.draws, [true, false], "first with photo, then without");
  assert.equal(events.share.length, 1, "card still shared");
});

test("share: no card possible falls back to plain text share with the link", async () => {
  const { fn, events } = shareEnv({ blobSeq: [null, null] });
  await fn("abc123");
  assert.equal(events.share.length, 1);
  assert.equal(events.share[0].files, undefined);
  assert.match(events.share[0].url, /\?focus=abc123/);
});

test("wiring: one clear share action in the main row, code lazy, version 2.27.0", async () => {
  assert.match(app, /<div class="sheet-btns">[^<]*<button class="follow"[^>]*><\/button><button class="skyptr-btn"[^>]*><\/button><button class="watch"[^>]*><\/button><button class="share"><\/button><\/div>/);
  assert.match(app, /btn\("\.share", t\("shareShort"\), t\("share"\), null, !p\)/);
  assert.match(app, /shareShort: "📤 שיתוף"/);
  assert.match(app, /shareShort: "📤 Share"/);
  assert.doesNotMatch(app, /drawShareCard|shareCardData/, "card code is lazy (more.js), not in the shell");
  for (const k of ["shareNow", "shareSaved", "shareDl", "shareFail"]) {
    assert.equal((more.match(new RegExp(`\\b${k}:`, "g")) || []).length, 2, k + " in he and en");
  }
  assert.match(cl, /APP_VERSION = "\d+\.\d+\.\d+"/);
  assert.match(more, /"version": "2\.27\.0"[^}]*כרטיס מטוס לשיתוף[^}]*Shareable plane card/, "2.27.0 entry moved to OLD_NEWS (shell budget), whats-new stays complete");
  assert.match(more, /"version": "2\.25\.0"[^]*קול מגדל/, "2.25.0 moved to OLD_NEWS, what's-new stays complete");
  const { SHELL_FILES } = await import("../scripts/check.mjs");
  let total = 0;
  for (const f of SHELL_FILES) total += (await stat(new URL("../" + f, import.meta.url))).size;
  assert.ok(total < 200 * 1024, `shell is ${total} bytes, budget 204800`);
});
