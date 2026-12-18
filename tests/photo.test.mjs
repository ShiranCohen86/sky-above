// טסטים לתמונת מטוס להתראה מ-Planespotters. הרצה: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { photoFor } from "../lib/photo.mjs";

const ok = photos => async () => ({ ok: true, json: async () => ({ photos }) });
const PH = [{ thumbnail: { src: "https://t.plnspttrs.net/1.jpg" }, thumbnail_large: { src: "https://t.plnspttrs.net/2.jpg" }, link: "https://www.planespotters.net/photo/1", photographer: "Someone" }];

test("photoFor returns icon and large image, and caches", async () => {
  let calls = 0;
  const fetcher = async (...a) => { calls++; return ok(PH)(...a); };
  assert.deepEqual(await photoFor("abc123", fetcher, 1000), { icon: "https://t.plnspttrs.net/1.jpg", image: "https://t.plnspttrs.net/2.jpg", by: "Someone" });
  await photoFor("abc123", fetcher, 2000);
  assert.equal(calls, 1); // מהמטמון
});

test("photoFor falls back to null: no photo, bad link, fetch failure, bad hex", async () => {
  assert.equal(await photoFor("def456", ok([]), 1000), null);
  assert.equal(await photoFor("def457", ok([{ ...PH[0], link: "https://evil.example/x" }]), 1000), null);
  assert.equal(await photoFor("def458", async () => { throw new Error("down"); }, 1000), null);
  assert.equal(await photoFor("not-hex!", ok(PH), 1000), null);
});

test("2.10.9: a failed photo lookup is retried after 10 minutes, a real 'no photo' is kept a day", async () => {
  let calls = 0;
  const down = async () => { calls++; throw new Error("down"); };
  await photoFor("aaa111", down, 0);
  await photoFor("aaa111", down, 5 * 60000);
  assert.equal(calls, 1);
  assert.deepEqual(await photoFor("aaa111", ok(PH), 11 * 60000), { icon: "https://t.plnspttrs.net/1.jpg", image: "https://t.plnspttrs.net/2.jpg", by: "Someone" });
  let n = 0;
  const none = async (...a) => { n++; return ok([])(...a); };
  await photoFor("aaa222", none, 0);
  await photoFor("aaa222", none, 3 * 3600000);
  assert.equal(n, 1);
});
