// טסטים לממצאים שנשארו מהסקירה (2.10.9). הרצה: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { ipGroup, hashIp } from "../lib/feedback.mjs";

const read = f => readFile(new URL("../" + f, import.meta.url), "utf8");

test("IPv6 addresses in the same /64 share one rate limit, IPv4 stays per address", async () => {
  assert.equal(ipGroup("2a02:6680:1100:22e0:aaaa:bbbb:cccc:dddd"), "2a02:6680:1100:22e0::/64");
  assert.equal(ipGroup("2a02:6680:1100:22e0::1"), "2a02:6680:1100:22e0::/64");
  assert.equal(ipGroup("2a02:6680::1"), "2a02:6680:0:0::/64");
  assert.equal(await hashIp("2a02:6680:1100:22e0::1"), await hashIp("2a02:6680:1100:22e0:ffff::9"));
  assert.notEqual(await hashIp("2a02:6680:1100:22e0::1"), await hashIp("2a02:6680:1100:22e1::1"));
  assert.equal(ipGroup("1.2.3.4"), "1.2.3.4");
  assert.notEqual(await hashIp("1.2.3.4"), await hashIp("1.2.3.5"));
});

test("service worker re-subscribes on its own when the browser replaces the push subscription", async () => {
  const sw = await read("sw.js"), app = (await read("app.js")) + "\n" + (await read("more.js")) + "\n" + (await read("extra.js"));
  assert.match(sw, /addEventListener\("pushsubscriptionchange"/);
  assert.match(sw, /match\("push-sync"\)/);
  assert.match(app, /savePushSync\(key\)/);
  assert.match(app, /S\.pushOff = true; save\(\); pushStatus\(\); dropPushSync\(\)/); // כיבוי לא נרשם מחדש מהרקע
  assert.match(app, /caches\.delete\("sky-recent"\)/); // מחיקת נתונים מוחקת גם את ההעתק והאריחים
});

test("small fixes: no demo button after 'just look at the map', shared link from afar shows a note, sheet is a labelled dialog", async () => {
  const app = (await read("app.js")) + "\n" + (await read("more.js")), html = await read("index.html"), css = await read("style.css");
  assert.doesNotMatch(app, /note\(t\("noLoc"\), true/);
  assert.match(app, /else note\(t\("focusGone"\)/);
  assert.doesNotMatch(app, /pick\(hex, ctx \|\| \{ hex, at: Date\.now\(\) \}\)/);
  assert.doesNotMatch(app, /alert-status" role="status"/);
  assert.match(app, /setAttribute\("role", "dialog"\)/);
  assert.doesNotMatch(html, /id="count" data-i18n-aria/);
  assert.match(css, /\[dir=rtl\] \.prog \.plane-at\{transform:translate\(50%,-50%\) scaleX\(-1\)\}/);
});

test("privacy page mentions the hashed IP, host logs, time zone and quiet hours", async () => {
  const p = await read("privacy.js") + await read("privacy-card.js");
  assert.match(p, /hash/); assert.match(p, /Cloudflare/); assert.match(p, /time zone and quiet hours/); assert.match(p, /אזור הזמן ושעות השקט/);
});
