// 2.41.0: 12 הרעיונות שהבעלים סימן (180, 181, 183-186, 188-192, 195)
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { groupNew, groupScore, groupView, groupPrune, cleanName, GROUP_MAX } from "../lib/groups.mjs";
import { clean } from "../lib/pushhub.mjs";
import { b64u } from "../lib/webpush.mjs";
import "../cats.js";

const read = f => readFile(new URL("../" + f, import.meta.url), "utf8");
function memStorage(seed = {}) {
  const m = new Map(Object.entries(seed));
  return { map: m, get: async k => m.get(k), put: async (k, v) => { m.set(k, v); }, delete: async k => m.delete(k),
    list: async ({ prefix }) => new Map([...m].filter(([k]) => k.startsWith(prefix))) };
}
const NOW = Date.UTC(2026, 11, 21, 12, 0);
const p256dh = b64u(Uint8Array.from({ length: 65 }, (_, i) => (i === 0 ? 4 : i))), auth = b64u(new Uint8Array(16).fill(7));

test("184: friends group keeps only a name and scores, sorted, capped and expiring", async () => {
  const s = memStorage(), { id } = await groupNew(s, NOW);
  assert.match(id, /^[a-z0-9]{10}$/);
  assert.equal((await groupScore(s, id, "bad", "Dana", {}, NOW)).error, "bad id");
  assert.equal((await groupScore(s, id, "aaaaaaaaaaaa", "  ", {}, NOW)).error, "bad name");
  await groupScore(s, id, "aaaaaaaaaaaa", "Dana", { q: 3, p: 1 }, NOW);
  const r = await groupScore(s, id, "bbbbbbbbbbbb", "<b>Noa</b>", { q: 10, g: 50, s: 4, x: 9 }, NOW);
  assert.deepEqual(r.members.map(m => [m.n, m.me]), [["bNoa/b", true], ["Dana", false]]);
  assert.equal(Object.keys(r.members[0]).includes("x"), false, "only known scores");
  assert.equal(cleanName("a".repeat(40)).length, 20);
  const v = await groupView(s, id, "aaaaaaaaaaaa", NOW);
  assert.equal(v.members.find(m => m.me).n, "Dana");
  const g = await s.get("grp:" + id);
  for (let i = 0; i < GROUP_MAX; i++) g.m["m" + String(i).padStart(11, "0")] = { n: "x", at: NOW };
  await s.put("grp:" + id, g);
  assert.equal((await groupScore(s, id, "cccccccccccc", "New", {}, NOW)).error, "full");
  await groupPrune(s, NOW + 91 * 864e5);
  assert.equal(await s.get("grp:" + id), undefined);
  const worker = await read("worker/src/index.js");
  assert.match(worker, /u\.pathname\.startsWith\("\/group\/"\)/);
});

test("188: watch mode keeps a one-line body and no big photo", async () => {
  const c = clean({ sub: { endpoint: "https://fcm.googleapis.com/fcm/send/w", keys: { p256dh, auth } }, lat: 32, lon: 34.8, watch: true });
  assert.equal(c.sub.watch, true);
  const hub = await read("lib/pushhub.mjs"), alerts = await read("lib/alerts.mjs");
  assert.match(hub, /if \(s\.watch && a\.watchLine\) \{/); // ההתנהגות נבדקת ב-scan6.test.mjs (ממצא 8)
  assert.match(hub, /photo && !s\.watch \? \{ image: photo\.image \}/);
  assert.match(alerts, /watchLine: rtl\(lang, where \|\| name\)/);
});

test("180: special flights include state and vintage planes", () => {
  const sp = CATS.find(c => c.id === "special");
  const base = { info: { c: "narrow" }, altM: 9000 };
  assert.equal(sp.t({ ...base, t: "DC3", call: "" }), true);
  assert.equal(sp.t({ ...base, t: "B752", call: "SAM28000" }), true);
  assert.equal(sp.t({ ...base, t: "B738", call: "ELY001" }), false);
  assert.match(sp.name, /נשיאותי, היסטורי/);
});

test("181-195: the ideas file wires every idea into the Closest row, settings and the plane sheet", async () => {
  const s = await read("ideas6.js"), app = await read("app.js"), sw = await read("sw.js");
  for (const k of ["guess", "grp", "mom", "res", "heat", "week", "cd", "say"]) assert.match(s, new RegExp(`${k}[:,]`));
  assert.match(s, /\["watch", "watchHint", "quiet"\], \["night", "nightHint", "colorByType"\]/);
  assert.match(s, /new MutationObserver\(\(\) => injectCard\(\)\)/);
  assert.match(s, /p\.cpaKm <= OVER_KM && \(!best \|\| p\.cpaT < best\.cpaT\)/);
  assert.match(await read("dark.css"), /html\.night::after\{[^}]*mix-blend-mode:multiply/); // סריקה 6, 25: הצפייה הלילית עברה ל-dark.css כדי לפעול כבר בטעינה
  assert.match(await read("lang.js"), /h\.toggle\("night",ni\)/);
  assert.match(s, /\/group\/score/); assert.match(s, /\?group=/);
  assert.match(app, /\["ideas\.js","ideas2\.js","ideas3\.js","ideas4\.js","usage\.js","ideas6\.js","ideas5\.js"\]\.reduce/);
  assert.match(sw, /"ideas6\.js"/);
  assert.match(app, /\(\{ digest, pickup, takeoff, dx, watch, vis \}\)/);
});
