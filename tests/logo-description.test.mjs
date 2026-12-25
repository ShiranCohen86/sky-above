// 2.55.4: לוגו צללית מטוס ברורה (צהוב #eda100, מתאר #16233f, רקע בהיר, בלי עיגול)
// ותיאור אחד: "התראה לפני שמטוס עובר מעליך" / "An alert before a plane passes over you".
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { inflateSync } from "node:zlib";

const root = new URL("../", import.meta.url);
const read = f => readFile(new URL(f, root), "utf8");
const HE = "התראה לפני שמטוס עובר מעליך", EN = "An alert before a plane passes over you";

// פענוח PNG RGB8 מינימלי (כך Chromium מייצא את האייקונים), כדי לבדוק פיקסלים ולא רק ממדים
function decodePng(buf) {
  assert.deepEqual([...buf.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10], "PNG signature");
  const w = buf.readUInt32BE(16), h = buf.readUInt32BE(20);
  assert.equal(buf[24], 8, "bit depth"); assert.equal(buf[25], 2, "RGB");
  const idat = [];
  for (let o = 8; o < buf.length;) { const len = buf.readUInt32BE(o), type = buf.toString("ascii", o + 4, o + 8); if (type === "IDAT") idat.push(buf.subarray(o + 8, o + 8 + len)); o += 12 + len; }
  const raw = inflateSync(Buffer.concat(idat)), stride = w * 3, px = Buffer.alloc(h * stride);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)], row = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1)), out = px.subarray(y * stride, (y + 1) * stride), up = y ? px.subarray((y - 1) * stride, y * stride) : null;
    for (let x = 0; x < stride; x++) {
      const a = x >= 3 ? out[x - 3] : 0, b = up ? up[x] : 0, c = up && x >= 3 ? up[x - 3] : 0;
      let v = row[x];
      if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1;
      else if (f === 4) { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      out[x] = v & 255;
    }
  }
  return { w, h, at: (x, y) => [px[(y * w + x) * 3], px[(y * w + x) * 3 + 1], px[(y * w + x) * 3 + 2]] };
}
const BG = [0xf2, 0xf7, 0xfb], YELLOW = [0xed, 0xa1, 0x00], INK = [0x16, 0x23, 0x3f];
const near = (p, q, tol = 2) => p.every((v, i) => Math.abs(v - q[i]) <= tol);

test("description: manifest EN, meta/og/twitter HE exact, name unchanged", async () => {
  const man = JSON.parse(await read("manifest.webmanifest"));
  assert.equal(man.description, EN);
  assert.equal(man.name, "השמיים מעלינו · Sky Above"); assert.equal(man.short_name, "Sky Above");
  const html = await read("index.html");
  for (const re of [new RegExp(`<meta name="description" content="${HE}">`),
    new RegExp(`<meta property="og:description" content="${HE}">`),
    new RegExp(`<meta name="twitter:description" content="${HE}">`)]) assert.match(html, re);
  assert.match(html, /<img class="welcome-logo" src="icons\/icon-192\.png"/, "logo on onboarding");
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
  for (const [f, size] of [["icons/icon-192.png", 192], ["icons/icon-512.png", 512], ["icons/apple-touch-icon.png", 180], ["icons/icon-maskable-512.png", 512]]) {
    const img = decodePng(await readFile(new URL(f, root)));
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
  const og = decodePng(await readFile(new URL("icons/og.png", root)));
  assert.equal(og.w, 1200); assert.equal(og.h, 630);
  assert.ok(near(og.at(4, 4), BG), "og light bg");
});
