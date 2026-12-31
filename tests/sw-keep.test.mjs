// קובץ שהגיע מהרשת מוחזר גם כשהמטמון לא מצליח לשמור אותו
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const sw = readFileSync(new URL("../sw.js", import.meta.url), "utf8"), line = sw.split("\n").find(l => l.startsWith("async function keep("));
const keep = caches => new Function("caches", "STATIC", line + "return keep;")(caches, "sky-static");
test("a file from the network survives a cache that cannot save it", async () => {
  for (const c of [{ open: async () => { throw new Error("Context is stopped"); } }, { open: async () => ({ put: async () => { throw new Error("quota"); } }) }]) assert.equal(await (await keep(c)("tiles.js", new Response("ok"))).text(), "ok");
  const saved = []; assert.equal(await (await keep({ open: async () => ({ put: async (k, r) => { saved.push([k, await r.text()]); } }) })("tiles.js", new Response("ok"))).text(), "ok"); assert.deepEqual(saved, [["tiles.js", "ok"]]);
  saved.length = 0; await keep({ open: async () => ({ put: async k => { saved.push(k); } }) })("x", new Response("", { status: 404 })); assert.equal(saved.length, 0);
});
