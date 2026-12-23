// Master Audit 2026-12-22, שלב 1: UX-01 (התראות מכסות דיאלוגים) + UX-12 (hash לא סוגר גלו)
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const read = f => readFile(new URL("../" + f, import.meta.url), "utf8");
const [app, css, ui8, ui8css] = await Promise.all(["app.js", "style.css", "ui8.js", "ui8.css"].map(read));

test("UX-01: non-SOS alert hides behind every open dialog, SOS stays visible", () => {
  const m = ui8css.match(/body:has\(:is\(([^)]+)\):not\(\[hidden\]\)\) \.alert:not\(\.sos\)\{display:none\}/);
  assert.ok(m, "dialog-aware alert hiding rule exists");
  for (const sel of ["#discover", "#search-panel", "#kids-panel", ".kid",
    ".modal-backdrop", ".tlvboard", ".i2-cam", ".i7-wall", ".gb-class", ".i6-cd", ".skyptr", "#legend", ".menu"])
    assert.ok(m[1].split(",").includes(sel), sel + " is covered");
});

test("UX-01: voice of a hidden alert is deferred until its banner shows; SOS speaks at once", () => {
  assert.match(app, /if \(p\.sos \|\| typeof getComputedStyle !== "function" \|\| getComputedStyle\(b\)\.display !== "none"\) sound\(\);/);
  assert.match(app, /if \(getComputedStyle\(b\)\.display !== "none"\) \{ clearInterval\(wait\); sound\(\); \}/);
  // סקירה 23.12, ממצא 2: מחכה עד 10 דקות (התראה מוסתרת כבר לא נסגרת אחרי דקה), וקול מאחר אומר את הזמן שנשאר
  assert.match(app, /b\.isConnected === false \|\| Date\.now\(\) - t0 > 6e5/, "dismissed/expired alert never speaks late");
});

test("UX-12: route() and ui8 hashchange close Discover, settings nav wins", () => {
  assert.match(app, /function route\(\) \{\n  globalThis\.skyUi8\?\.closeDisc\?\.\(false\); \/\/ UX-12/);
  assert.match(ui8, /if \(location\.hash === "#settings"\) \{ closeDisc\(false\); try \{ setNav\("nav-settings"\); \} catch \{\} regroupSoon\(\); \}/);
});
