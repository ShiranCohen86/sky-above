import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import { clarityId, clarityOn, clarityConfig } from "../lib/clarity.mjs";

const NOW = Date.UTC(2026, 11, 24, 12);
const ID = "abc123XYZ9";
const until = ms => new Date(NOW + ms).toISOString();
const DAY = 86400000;

test("clarity fail-closed: off without id or end date, on only inside a <=7 day trial", () => {
  assert.equal(clarityOn({}, NOW), false);
  assert.equal(clarityOn({ CLARITY_ID: ID }, NOW), false); // no end date: off
  assert.equal(clarityOn({ CLARITY_UNTIL: until(DAY) }, NOW), false); // no id: off
  assert.equal(clarityOn({ CLARITY_ID: ID, CLARITY_UNTIL: until(DAY) }, NOW), true);
  assert.equal(clarityOn({ CLARITY_ID: ID, CLARITY_UNTIL: until(7 * DAY) }, NOW), true);
  assert.equal(clarityOn({ CLARITY_ID: ID, CLARITY_UNTIL: until(-1) }, NOW), false); // expired
  assert.equal(clarityOn({ CLARITY_ID: ID, CLARITY_UNTIL: until(7 * DAY + 1) }, NOW), false); // >7d
  assert.equal(clarityOn({ CLARITY_ID: ID, CLARITY_UNTIL: "not-a-date" }, NOW), false);
});

test("clarity id format: alphanumeric 6-20 only, nothing injectable reaches the script URL", () => {
  for (const bad of ["", "abc12", "a".repeat(21), "abc-1234", "abc/1234", "abc.1234", "abc 1234", "../x12345", "abc123?x=1", null, 123456])
    assert.equal(clarityId({ CLARITY_ID: bad }), null, String(bad));
  assert.equal(clarityId({ CLARITY_ID: " " + ID + " " }), ID);
  assert.equal(clarityOn({ CLARITY_ID: "bad-id!", CLARITY_UNTIL: until(DAY) }, NOW), false);
});

test("clarity config hands out the id only while enabled", () => {
  assert.deepEqual(clarityConfig({}, NOW), { enabled: false, until: 0 });
  assert.deepEqual(clarityConfig({ CLARITY_ID: ID, CLARITY_UNTIL: until(-DAY) }, NOW), { enabled: false, until: 0 });
  assert.deepEqual(clarityConfig({ CLARITY_ID: ID, CLARITY_UNTIL: until(30 * DAY) }, NOW), { enabled: false, until: 0 });
  assert.deepEqual(clarityConfig({ CLARITY_ID: ID, CLARITY_UNTIL: until(DAY) }, NOW),
    { enabled: true, id: ID, until: NOW + DAY });
});

// Run clarity.js the way the browser would, with a fake config answer.
async function runClient(config, pathname = "/", search = "") {
  const appended = [], masked = [], fetches = [], timers = []; let reloads = 0;
  const el = () => ({ nodeType: 1, attrs: {}, matches: () => false,
    setAttribute(k, v) { this.attrs[k] = v; masked.push([k, v]); },
    querySelectorAll: () => [{ setAttribute: (k, v) => masked.push([k, v]) }] });
  const sandbox = {
    location: { pathname, search, reload() { reloads++; } },
    fetch: async url => { fetches.push(url); return { json: async () => config }; },
    document: { documentElement: el(), hidden: false, head: { appendChild: s => appended.push(s) },
      createElement: () => ({}), addEventListener() {} },
    MutationObserver: class { observe() {} },
    setTimeout: (fn, ms) => { timers.push([fn, ms]); return timers.length; }, Date, console,
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(await readFile(new URL("../clarity.js", import.meta.url), "utf8"), sandbox);
  for (let i = 0; i < 10; i++) await Promise.resolve();
  return { appended, masked, fetches, sandbox, timers, reloads: () => reloads };
}

test("clarity client loads the Microsoft script only when the config enables it", async () => {
  const off = await runClient({ enabled: false, until: 0 });
  assert.equal(off.appended.length, 0);
  assert.equal(off.sandbox.clarity, undefined);
  assert.deepEqual(off.fetches, ["/api/clarity-config"]);

  const badId = await runClient({ enabled: true, id: "x/../evil", until: Date.now() + DAY });
  assert.equal(badId.appended.length, 0);
  const stale = await runClient({ enabled: true, id: ID, until: Date.now() - 1000 });
  assert.equal(stale.appended.length, 0);
  const tooLong = await runClient({ enabled: true, id: ID, until: Date.now() + 8 * DAY });
  assert.equal(tooLong.appended.length, 0);

  const on = await runClient({ enabled: true, id: ID, until: Date.now() + DAY });
  assert.equal(on.appended.length, 1);
  assert.equal(on.appended[0].src, "https://www.clarity.ms/tag/" + ID);
  assert.equal(on.appended[0].async, true);
  // consent denied (cookieless, no ads) is queued before the script loads
  const q = on.sandbox.clarity.q.map(a => [...a]);
  assert.equal(q.length, 1); assert.equal(q[0][0], "consentv2");
  assert.equal(q[0][1].ad_Storage, "denied"); assert.equal(q[0][1].analytics_Storage, "denied");
  assert.ok(on.masked.some(([k, v]) => k === "data-clarity-mask" && v === "true"));
});

test("clarity never runs on the admin or privacy pages, and privacy text is honest", async () => {
  for (const p of ["/admin.html", "/privacy.html"]) {
    const r = await runClient({ enabled: true, id: ID, until: Date.now() + DAY }, p);
    assert.equal(r.fetches.length, 0, p);
    assert.equal(r.appended.length, 0, p);
  }
  const read = f => readFile(new URL("../" + f, import.meta.url), "utf8");
  const [index, admin, privacyHtml, privacyJs, privacyCard, headers, worker] =
    await Promise.all(["index.html", "admin.html", "privacy.html", "privacy.js", "privacy-card.js", "_headers", "worker/src/index.js"].map(read));
  const privacy = privacyJs + privacyCard; // trial paragraphs live in the lazy card file (shell budget), like Sentry
  assert.match(index, /<script src="clarity\.js"><\/script>/);
  assert.ok(!admin.includes("clarity") && !privacyHtml.includes("clarity"));
  assert.match(privacy, /Microsoft Clarity \(ניסוי בלבד\)/);
  assert.match(privacy, /Microsoft Clarity \(trial only\)/);
  assert.match(privacy, /שדות טקסט, הגדרות ומשוב הוסתרו מתחילת הניסיון\. שאר האזורים הרגישים [^"]*והמפה הוסתרו במלואם רק מ-25\.12\.2026\./);
  assert.match(privacy, /masked from the start\. The other sensitive areas [^"]*and the map were fully masked only from 2026-12-25\./);
  assert.match(privacy, /חיפוש, גלו והאוסף, מרכז הילדים/);
  assert.match(privacy, /search, Discover and your collection, the kids center/);
  // the trial ended on 1.1.2027: even if someone sets the variables again, the browser refuses the script
  assert.match(headers, /script-src 'self';/); assert.doesNotMatch(headers, /clarity\.ms|bing\.com/);
  assert.match(privacy, /הניסיון הסתיים ב-1\.1\.2027[^"]*Microsoft/); assert.match(privacy, /The trial ended on 2027-01-01[^"]*Microsoft/);
  // Sentry is on during the test period, and the page says so in plain words
  assert.match(privacy, /פועל בתקופת הבדיקה, ונכבה לפני הפתיחה לציבור\./); assert.match(privacy, /on during the test period, and turned off before the public opening\./);
  assert.doesNotMatch(headers, /script-src[^;]*unsafe-inline/);
  assert.match(worker, /\/api\/clarity-config" && req\.method === "GET"\) return json\(req, clarityConfig\(env\), 200, \{ "Cache-Control": "no-store" \}\)/);
});

test("clarity masks every place/location area at runtime (MUSE-6)", async () => {
  const src = await readFile(new URL("../clarity.js", import.meta.url), "utf8");
  const mask = src.match(/var MASK = "([^"]+)"/)[1].split(",");
  for (const sel of ["input","textarea","select","[contenteditable]","#settings","#feedback-modal","#welcome",
    "#alerts","#alerts-sheet","#nearlist","#note","#infobox","#sheet","#album-sheet",
    "#discover","#search-panel","#kids-panel",".kid",".tlvboard",".modal-backdrop","[role=dialog]",
    "#whatsnew","#map","#status","#count","#i2-pkbar",".nomap","#u8-chips","#inactive"])
    assert.ok(mask.includes(sel), sel + " masked");
  const index = await readFile(new URL("../index.html", import.meta.url), "utf8");
  assert.match(index, /id="alerts-sheet"[^>]*>[\s\S]{0,200}id="recent"/);
  const on = await runClient({ enabled: true, id: ID, until: Date.now() + DAY });
  assert.ok(on.masked.length > 0, "mask applied before script load");
});

test("clarity hard-stops at trial end even on a visible page (MUSE-19)", async () => {
  const on = await runClient({ enabled: true, id: ID, until: Date.now() + DAY });
  assert.equal(on.timers.length, 1);
  assert.ok(on.timers[0][1] > 0 && on.timers[0][1] <= DAY);
  on.timers[0][0](); // trial end fires while the page is visible (hidden=false in the harness)
  assert.equal(on.reloads(), 1, "visible page reloads at trial end, recording cannot continue");
});

test("clarity does not record a session opened from a personal shared link", async () => {
  for (const search of ["?group=abc1234567", "?f=LY315", "?x=1&group=abc1234567"]) {
    const r = await runClient({ enabled: true, id: ID, until: Date.now() + DAY }, "/", search);
    assert.equal(r.fetches.length, 0, search);
    assert.equal(r.appended.length, 0, search);
  }
  const plain = await runClient({ enabled: true, id: ID, until: Date.now() + DAY }, "/", "?demo=1");
  assert.equal(plain.appended.length, 1, "ordinary sessions still record");
});
