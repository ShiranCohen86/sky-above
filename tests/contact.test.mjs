// כתובת הקשר שהשרת מוסר למקורות הנתונים ולשירותי הפוש: עמוד באתר עצמו, שנפתח לכל אחד. הרצה: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { OFFICIAL_ORIGINS } from "../lib/cors.mjs";
import { fromSource, planesCached } from "../lib/flights.mjs";
import { photoFor } from "../lib/photo.mjs";
import { route } from "../lib/route.mjs";
import { sendAndNote } from "../lib/pushhub.mjs";

const own = link => {
  const u = new URL(link);
  assert.equal(u.origin, OFFICIAL_ORIGINS[0]);
  assert.ok(existsSync(new URL(".." + u.pathname, import.meta.url)), `${u.pathname} is a page of the app`);
};
const ownUA = ua => own(/^SkyAbove\/1\.0 \(\+(https:\/\/[^)]+)\)$/.exec(ua)[1]);

test("every data source gets a contact link to a page on the app's own site", async () => {
  const seen = [];
  const fetcher = async (url, opt) => { seen.push([new URL(url).host, opt.headers["User-Agent"]]); throw new Error("stop"); };
  await fromSource({ name: "contact-test", url: () => "https://source.example/x" }, 32, 34.8, fetcher).catch(() => {});
  await planesCached(32, 34.8, { fetcher, sources: ["adsb.fi"], fallback: "https://fallback.example/api" }).catch(() => {});
  await photoFor("c0a7ac", fetcher);
  await route("ELY517", fetcher).catch(() => {});
  assert.deepEqual([...new Set(seen.map(s => s[0]))].sort(),
    ["api.adsbdb.com", "api.planespotters.net", "fallback.example", "opendata.adsb.fi", "source.example"]);
  for (const [, ua] of seen) ownUA(ua);
});

test("push services get the same contact link", async () => {
  let subject;
  await sendAndNote({ get: async () => null, put: async () => {}, delete: async () => {} },
    async (_sub, _p, _keys, subj) => { subject = subj; return 201; }, { endpoint: "https://push.example/1" }, { title: "x" }, {}, 60);
  own(subject);
});
