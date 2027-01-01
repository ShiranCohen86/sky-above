// מפיק את כל קובצי האייקונים מהצלליות שב-scripts/shapes.mjs: אייקוני האפליקציה, התמונה לשיתוף וההתראות (lib/logo-icons.mjs), ושורת המצב (icons/b-*.png).
// PLAYWRIGHT_MODULE=<playwright/index.js> node scripts/icons.mjs. אין צורך להריץ אותו בפריסה: התוצאה שמורה בריפו.
import { readFileSync, writeFileSync } from "node:fs";
import { inflateSync, deflateSync, crc32 } from "node:zlib";
import { SHAPES } from "./shapes.mjs";
const root = new URL("../", import.meta.url), BG = "#f2f7fb", FILL = "#eda100", INK = "#16233f";
const pw = await import(process.env.PLAYWRIGHT_MODULE || "playwright"), chromium = pw.chromium || pw.default?.chromium;
const art = (s, size, { k, fill = FILL, ink = INK, w = 1.5, turn = 45 }) => `<svg style="position:absolute;left:0;top:0" width="${size}" height="${size}" viewBox="-10 -10 20 20"><style>path,rect{fill:${fill};stroke:${ink};stroke-width:${w};stroke-linejoin:round;stroke-linecap:round;paint-order:stroke}.rotor{fill:none;stroke-width:${w + 1}}.in{stroke:${fill};stroke-width:1.1}</style><g transform="rotate(${turn}) scale(${k})">${s}${s.includes('class="rotor"') && ink !== fill ? s.match(/<path class="rotor"[^>]*>/)[0].replace('class="rotor"', 'class="rotor in" style="stroke-width:1.1"') : ""}</g></svg>`;
const box = (size, r, inner, bg = BG) => `<div style="position:relative;width:${size}px;height:${size}px;border-radius:${r}px;background:${bg};overflow:hidden">${inner}</div>`;
const face = ["hebrew", "latin"].flatMap(x => ["400", "700"].map(w => `@font-face{font-family:R;font-weight:${w};src:url(data:font/woff2;base64,${readFileSync(new URL(`fonts/rubik-${x}-${w}-normal.woff2`, root)).toString("base64")});unicode-range:${x === "hebrew" ? "U+0590-05FF" : "U+0000-00FF"}}`)).join("");
const og = `<style>${face}</style><div style="position:relative;width:1200px;height:630px;background:${BG};font-family:R;color:${INK};direction:rtl"><div style="position:absolute;right:440px;top:185px;font-size:92px;font-weight:700">השמיים מעלינו</div><div style="position:absolute;right:440px;top:300px;font-size:48px;font-weight:700;color:#b96a00">Sky Above</div><div style="position:absolute;right:440px;top:382px;font-size:42px">התראה לפני שמטוס עובר מעליך</div><div style="position:absolute;left:800px;top:165px;width:300px;height:300px">${art(SHAPES.jet, 300, { k: .82 })}</div></div>`;
const LOGO = [["icon-192", 192, 0, "jet", .8], ["icon-512", 512, 0, "jet", .8], ["icon-maskable-512", 512, 0, "jet", .68], ["apple-touch-icon", 180, 0, "jet", .8], ["og"],
  ...Object.keys(SHAPES).map(k => ["n-" + k, 192, 40, k, k === "heli" ? .62 : .66])];
// PNG עם לוח של עד 256 צבעים, כדי שהקבצים יישארו קטנים: התמונות הן שלושה צבעים והמעברים ביניהם
function palette(png) {
  const w = png.readUInt32BE(16), h = png.readUInt32BE(20), bpp = png[25] === 6 ? 4 : 3; let p = 8; const idat = [];
  while (p < png.length) { const len = png.readUInt32BE(p), t = png.toString("latin1", p + 4, p + 8); if (t === "IDAT") idat.push(png.subarray(p + 8, p + 8 + len)); p += 12 + len; }
  const raw = inflateSync(Buffer.concat(idat)), px = Buffer.alloc(w * h * bpp), stride = w * bpp;
  for (let y = 0; y < h; y++) for (let x = 0, f = raw[y * (stride + 1)]; x < stride; x++) { const v = raw[y * (stride + 1) + 1 + x], a = x >= bpp ? px[y * stride + x - bpp] : 0, b = y ? px[(y - 1) * stride + x] : 0, c = y && x >= bpp ? px[(y - 1) * stride + x - bpp] : 0, e = a + b - c, pa = Math.abs(e - a), pb = Math.abs(e - b), pc = Math.abs(e - c); px[y * stride + x] = v + [0, a, b, (a + b) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? b : c][f]; }
  const at = i => [px[i * bpp], px[i * bpp + 1], px[i * bpp + 2], bpp === 4 ? px[i * bpp + 3] : 255];
  let step = 1, map, idx;
  for (; ; step++) { map = new Map(); idx = Buffer.alloc((w + 1) * h); let ok = true; const exact = ["f2f7fb", "eda100", "16233f", "ffffff"].map(x => [...Buffer.from(x, "hex"), 255].join());
    for (let i = 0; i < w * h && ok; i++) { let c = at(i); if (!exact.includes(c.join())) c = c[3] ? c.map(v => Math.min(255, Math.round(v / step) * step)) : [0, 0, 0, 0]; const k = c.join(); if (!map.has(k)) { if (map.size === 256) { ok = false; break; } map.set(k, map.size); } idx[Math.floor(i / w) * (w + 1) + 1 + i % w] = map.get(k); }
    if (ok) break; }
  const cols = [...map.keys()].map(k => k.split(",").map(Number)), ch = (t, d) => { const b = Buffer.concat([Buffer.from(t, "latin1"), d]), o = Buffer.alloc(b.length + 8); o.writeUInt32BE(d.length); b.copy(o, 4); o.writeUInt32BE(crc32(b), b.length + 4); return o; };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 3;
  return Buffer.concat([png.subarray(0, 8), ch("IHDR", ihdr), ch("PLTE", Buffer.from(cols.flatMap(c => c.slice(0, 3)))), ...(cols.some(c => c[3] < 255) ? [ch("tRNS", Buffer.from(cols.map(c => c[3])))] : []), ch("IDAT", deflateSync(idx, { level: 9 })), ch("IEND", Buffer.alloc(0))]);
}
const b = await chromium.launch(), page = await b.newPage({ viewport: { width: 1200, height: 630 } });
const shot = async (html, width, height) => { await page.setContent(`<body style="margin:0;background:transparent">${html}`); await page.evaluate(() => document.fonts.ready); return palette(await page.screenshot({ clip: { x: 0, y: 0, width, height }, omitBackground: true })); };
const out = [];
for (const [name, size, r, shape, k] of LOGO) out.push([name, name === "og" ? await shot(og, 1200, 630) : await shot(box(size, r, art(SHAPES[shape], size, { k, w: shape === "jet" && !r ? 1.5 : 1.3 })), size, size)]);
for (const k of Object.keys(SHAPES)) writeFileSync(new URL(`icons/b-${k}.png`, root), await shot(art(SHAPES[k], 96, { k: k === "heli" ? .8 : .9, fill: "#fff", ink: "#fff", w: .3 }), 96, 96));
await b.close();
const file = new URL("lib/logo-icons.mjs", root), src = readFileSync(file, "utf8"), i = src.indexOf("const ICONS = {"), j = src.indexOf("\n};", i);
writeFileSync(file, src.slice(0, i) + "const ICONS = {\n" + out.map(([n, d]) => `  "/icons/${n}.png":\n` + d.toString("base64").match(/.{1,48}/g).map(x => `    "${x}"`).join(" +\n")).join(",\n") + src.slice(j));
console.log(out.map(([n, d]) => n + " " + d.length).join("\n"));
