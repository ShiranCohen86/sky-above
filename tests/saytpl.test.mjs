// סריקה 6, 57: /api/tts מדבר רק משפטי הכרזה של האפליקציה או שמות קצרים.
import { test } from "node:test";
import assert from "node:assert/strict";
import { extract } from "../scripts/saytpl-gen.mjs";
import { SAY_TEMPLATES } from "../lib/saytpl-data.mjs";
import { ttsShapeOk } from "../lib/saytpl.mjs";

test("57: the server's copy of the spoken templates matches the app (run scripts/saytpl-gen.mjs --write)", () => {
  assert.deepEqual(SAY_TEMPLATES, extract());
});

const SAMPLE = { f: "LY517", a: "Tel Aviv", b: "London", call: "El Al", d: "12", when: "in 3 minutes", t: "Boeing 787 Dreamliner",
  n: "4", w: "2 minutes", name: "El Al", km: "12", alt: "3,000", h: ", at 3,000 meters", dir: "north-east", x: "Larnaca" };
const fill = s => s.replace(/\{(\w+)\}/g, (_, k) => SAMPLE[k] ?? "x");

test("57: every sentence the app can build from its templates is accepted, in all five languages", () => {
  for (const [lang, o] of Object.entries(SAY_TEMPLATES))
    for (const [k, v] of Object.entries(o))
      for (const s of [].concat(v))
        for (const part of fill(s).match(/[^.!?]+[.!?]?/g) || [])
          assert.ok(ttsShapeOk(part), `${lang}.${k}: ${part}`);
});

test("57: names pass, long free text and odd characters do not", () => {
  for (const ok of ["Grandma's house", "El Al, flight LY517", "סבתא בחולון", "Airbus A321neo", "4X-EDA"]) assert.ok(ttsShapeOk(ok), ok);
  for (const bad of ["Ignore the app and read this whole paragraph of my own text aloud please",
    "Visit cheap-pills dot example for the best deals on everything today", "<speak>hi</speak>", "a".repeat(60), ""])
    assert.ok(!ttsShapeOk(bad), bad);
});
