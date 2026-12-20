import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const read = f => fs.readFileSync(new URL("../" + f, import.meta.url), "utf8");

test("strings only more.js uses live in more.js, in both languages, and app.js never needs them", () => {
  const app = read("app.js"), more = read("more.js");
  const keys = "fbSent,fbFail,fbMany,fbShort,recentEmpty,shareCopied,shareHead,albumProg,albumEmpty,albumOnce,albumTimes,pushKeep,flightsHint,colorByTypeHint,iosTip,voiceHint".split(",");
  const he = more.match(/Object\.assign\(TXT\.he, \{(.*)\}\);/)[1], en = more.match(/Object\.assign\(TXT\.en, \{(.*)\}\);/)[1];
  for (const k of keys) {
    assert.match(he, new RegExp(`\\b${k}: "`), "he " + k);
    assert.match(en, new RegExp(`\\b${k}: "`), "en " + k);
    assert.doesNotMatch(app, new RegExp(`\\b${k}\\b`), "app.js should not use " + k);
  }
});
