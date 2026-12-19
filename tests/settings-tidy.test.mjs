import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const read = f => readFile(new URL("../" + f, import.meta.url), "utf8");

test("settings are collapsible sections, alerts open, no setting lost", async () => {
  const html = await read("index.html"), ideas = await read("ideas.js");
  const set = html.slice(html.indexOf('id="settings"'), html.indexOf('id="feedback-modal"'));
  assert.equal((set.match(/<details class="group"/g) || []).length, 4, "album group moved to kids center");
  assert.match(set, /<details class="group" open>\s*<summary><h2 data-i18n="alerts"/);
  for (const id of ["lang","push-btn","test-btn","push-off","cats","flights-list","flight-in","lead","near","sound","voice","quiet","layer","labels","only","colorByType","use-gps","city","use-center","fb-open-settings","delete-data","install-btn","version"])
    assert.ok(set.includes(`id="${id}"`), id + " still present");
  assert.match(ideas, /<details class="group" id="ideas-set">/);
});
