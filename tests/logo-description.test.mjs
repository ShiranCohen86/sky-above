// 2.55.4: לוגו צללית מטוס ברורה (צהוב #eda100, מתאר #16233f, רקע בהיר, בלי עיגול)
// ותיאור אחד: "התראה לפני שמטוס עובר מעליך" / "An alert before a plane passes over you".
// האייקונים מוטמעים כ-base64 ב-lib/logo-icons.mjs ומוגשים מה-Worker (מגבלת
// העלאת PNG בינארי דרך מחבר GitHub) — הטסט מפענח אותם, לא את קבצי icons/.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { inflateSync } from "node:zlib";

const root = new URL("../", import.meta.url);
const read = f => readFile(new URL(f, root), "utf8");
const HE = "התראה לפני שמטוס עובר מעליך", EN = "An alert before a plane passes over you";

// פענוח PNG מינימלי (RGB8 ל-og, palette-256 לאייקונים), כדי לבדוק פיקסלים ולא רק ממדים
function decodePng(buf) {
  assert.deepEqual([...buf.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10], "PNG signature");
  const w = buf.readUInt32BE(16), h = buf.readUInt32BE(20), type = buf[25];
  assert.equal(buf[24], 8, "bit depth"); assert.ok(type === 2 || type === 3, "RGB or palette");
  const bpp = type === 2 ? 3 : 1, idat = []; let plte = null;
  for (let o = 8; o < buf.length;) { const len = buf.readUInt32BE(o), t = buf.toString("ascii", o + 4, o + 8);
    if (t === "IDAT") idat.push(buf.subarray(o + 8, o + 8 + len));
    if (t === "PLTE") plte = buf.subarray(o + 8, o + 8 + len);
    o += 12 + len; }
  const raw = inflateSync(Buffer.concat(idat)), stride = w * bpp, px = Buffer.alloc(h * stride);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)], row = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1)), out = px.subarray(y * stride, (y + 1) * stride), up = y ? px.subarray((y - 1) * stride, y * stride) : null;
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? out[x - bpp] : 0, b = up ? up[x] : 0, c = up && x >= bpp ? up[x - bpp] : 0;
      let v = row[x];
      if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1;
      else if (f === 4) { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      out[x] = v & 255;
    }
  }
  const at = type === 2
    ? (x, y) => [px[(y * w + x) * 3], px[(y * w + x) * 3 + 1], px[(y * w + x) * 3 + 2]]
    : (x, y) => { const i = px[y * w + x] * 3; return [plte[i], plte[i + 1], plte[i + 2]]; };
  return { w, h, at };
}
const BG = [0xf2, 0xf7, 0xfb], YELLOW = [0xed, 0xa1, 0x00], INK = [0x16, 0x23, 0x3f];
const near = (p, q, tol = 2) => p.every((v, i) => Math.abs(v - q[i]) <= tol);

test("description: manifest EN, meta/og/twitter HE exact, name unchanged", async () => {
  const man = JSON.parse(await read("manifest.webmanifest"));
  assert.equal(man.description, HE + " · " + EN);
  assert.equal(man.name, "השמיים מעלינו · Sky Above"); assert.equal(man.short_name, "Sky Above");
  const html = await read("index.html");
  for (const re of [new RegExp(`<meta name="description" content="${HE}">`),
    new RegExp(`<meta property="og:description" content="${HE} · ${EN}">`),
    new RegExp(`<meta name="twitter:description" content="${HE}">`)]) assert.match(html, re);
  assert.match(html, /<img class="welcome-logo" src="icons\/icon-192\.png\?v=2\.63\.15"/, "logo on onboarding");
  assert.match(html, /property="og:image" content="https:\/\/sky-above\.shiranc86\.workers\.dev\/icons\/og\.png\?v=2\.63\.15"/, "og cache-bust");
  // פינות מעוגלות מה-shell (style.css), לא רק מה-lazy של more.js — מהציור הראשון
  assert.match(await read("style.css"), /\.welcome-logo\{border-radius:18px\}/, "welcome logo radius in shell css");
  assert.match(html, /data-i18n="tagline"/, "tagline in About");
});

test("description in app: welcome + about tagline + share text, both languages", async () => {
  const more = await read("more.js"), ideas2 = await read("ideas2.js");
  assert.ok(more.includes(`welcomeSub: "${HE}", tagline: "${HE}"`), "he welcome/about");
  assert.ok(more.includes(`welcomeSub: "${EN}", tagline: "${EN}"`), "en welcome/about");
  assert.ok(ideas2.includes(`shareText: "${HE}"`), "he share");
  assert.ok(ideas2.includes(`shareText: "${EN}"`), "en share");
});

test("icons: light bg, yellow silhouette, dark outline, maskable inside safe zone", async () => {
  const { logoIcon } = await import("../lib/logo-icons.mjs");
  for (const [f, size] of [["/icons/icon-192.png", 192], ["/icons/icon-512.png", 512], ["/icons/apple-touch-icon.png", 180], ["/icons/icon-maskable-512.png", 512]]) {
    const img = decodePng(Buffer.from(await logoIcon(f).arrayBuffer()));
    assert.equal(img.w, size, f); assert.equal(img.h, size, f);
    assert.ok(near(img.at(2, 2), BG), `${f} corner is clean light bg`);
    let yellow = 0, ink = 0, maxR = 0;
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const p = img.at(x, y);
      if (near(p, YELLOW)) yellow++;
      if (near(p, INK)) ink++;
      if (!near(p, BG, 12)) maxR = Math.max(maxR, Math.hypot(x - size / 2, y - size / 2));
    }
    assert.ok(yellow > size * size * 0.05, `${f} yellow silhouette fills (${yellow}px)`);
    assert.ok(ink > size * 2, `${f} dark outline present (${ink}px)`);
    if (f.includes("maskable")) assert.ok(maxR <= size * 0.40, `maskable plane inside 80% safe circle (maxR ${Math.round(maxR)} <= ${size * 0.4})`);
    else assert.ok(maxR < size * 0.48, `${f} plane does not touch edges (maxR ${Math.round(maxR)})`);
  }
  const og = decodePng(Buffer.from(await logoIcon("/icons/og.png").arrayBuffer()));
  assert.equal(og.w, 1200); assert.equal(og.h, 630);
  assert.ok(near(og.at(4, 4), BG), "og light bg");
});

test("logo route: worker serves embedded PNGs before static assets", async () => {
  const { logoIcon, LOGO_ICON_PATHS } = await import("../lib/logo-icons.mjs");
  const want = ["/icons/icon-192.png", "/icons/icon-512.png", "/icons/icon-maskable-512.png", "/icons/apple-touch-icon.png", "/icons/og.png", "/icons/n-jet.png", "/icons/n-wide.png", "/icons/n-fighter.png", "/icons/n-prop.png", "/icons/n-heli.png"];
  assert.deepEqual([...LOGO_ICON_PATHS].sort(), [...want].sort());
  for (const path of want) {
    const r = logoIcon(path);
    assert.equal(r.status, 200, path);
    assert.equal(r.headers.get("content-type"), "image/png", path);
    assert.match(r.headers.get("cache-control"), /public, max-age=31536000, immutable/, path);
    assert.equal(r.headers.get("x-content-type-options"), "nosniff", path);
    const body = Buffer.from(await r.arrayBuffer());
    assert.equal(Number(r.headers.get("content-length")), body.length, path);
    decodePng(body); // תקין כ-PNG, לא הקובץ הפגום/הישן שעל הענף
    const head = logoIcon(path, "HEAD");
    assert.equal(head.status, 200); assert.equal((await head.arrayBuffer()).byteLength, 0);
    assert.equal(logoIcon(path, "GET", r.headers.get("etag")).status, 304, path);
    assert.equal(logoIcon(path, "POST").status, 405, path);
  }
  assert.ok(logoIcon("/icons/n-jet.png"), "notification icons served new style");
  assert.equal(logoIcon("/index.html"), null);
  // ה-route מחובר ב-Worker, ו-wrangler מריץ אותו לפני ה-assets בדיוק בנתיבים האלה
  const worker = await read("worker/src/index.js");
  assert.match(worker, /import \{ logoIcon \} from "..\/..\/lib\/logo-icons\.mjs"/);
  assert.match(worker, /const icon = logoIcon\(u\.pathname, req\.method/);
  const { parseJsonc } = await import("../scripts/wrangler-check.mjs");
  const cfg = parseJsonc(await read("wrangler.jsonc"));
  assert.deepEqual([...cfg.assets.run_worker_first].sort(), [...want].sort());
});

test("installed icon updates: every logo URL is versioned, none bare immutable", async () => {
  const [man, html, admin, sw] = await Promise.all(["manifest.webmanifest","index.html","admin.html","sw.js"].map(read));
  const m = JSON.parse(man);
  const urls = [...m.icons.map(i=>i.src), ...m.shortcuts.flatMap(s=>s.icons.map(i=>i.src))];
  assert.equal(urls.length, 6); // שלושה אייקונים ושלושה קיצורי דרך (קיצור הרעש ירד ב-SCAN-107)
  for (const u of urls) assert.match(u, /^icons\/(icon-192|icon-512|icon-maskable-512)\.png\?v=2\.63\.15$/, u);
  for (const [name, text] of [["index",html],["admin",admin],["sw",sw]]) {
    assert.doesNotMatch(text, /icons\/(icon-192|icon-512|icon-maskable-512|apple-touch-icon)\.png"/, `${name}: bare icon URL would stay cached a year`);
  }
  assert.match(html, /rel="icon" href="icons\/icon-192\.png\?v=2\.63\.15"/);
  assert.match(html, /rel="apple-touch-icon" href="icons\/apple-touch-icon\.png\?v=2\.63\.15"/);
  assert.match(sw, /"icons\/icon-512\.png\?v=2\.63\.15"/);
  assert.match(sw, /ICONS\.find\(p => p\.split\("\?"\)\[0\] === rel\)/, "SW matches versioned icon by pathname");
});

test("installed icon updates: SW serves manifest network-first, never stale cache-first", async () => {
  const sw = await read("sw.js");
  const manifestBranch = sw.indexOf('rel === "manifest.webmanifest"');
  const shellBranch = sw.indexOf("SHELL_PATHS.has(rel)");
  assert.ok(manifestBranch > -1 && manifestBranch < shellBranch, "manifest handled before shell cache-first");
  assert.match(sw, /fetch\(new Request\(e\.request, \{ cache: "no-cache" \}\)\)/);
  assert.match(sw, /rel \+ u\.search !== iconKey/, "new-version icon URL goes to network, not stale cache");
});
