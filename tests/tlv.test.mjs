// לוח נתב"ג: נתונים פתוחים של רשות שדות התעופה, חלון זמן, ושורות נקיות בלבד
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import { tlvBoard, slimFlight, ilTime } from "../lib/tlv.mjs";

const NOW = Date.UTC(2026, 11, 19, 10, 0); // 12:00 בישראל
const rec = (over = {}) => ({ CHOPER: "LY", CHFLTN: "316", CHOPERD: "EL AL ISRAEL AIRLINES", CHSTOL: "2026-12-19T12:30:00", CHPTOL: "2026-12-19T12:45:00", CHAORD: "A", CHLOC1: "LHR", CHLOC1D: "HEATHROW", CHLOC1T: "LONDON", CHLOC1TH: "לונדון", CHLOCCT: "UNITED KINGDOM", CHTERM: 3, CHRMINE: "DELAYED", CHRMINH: "עיכוב", ...over });

test("ilTime is Israel local time in the board's format", () => {
  assert.equal(ilTime(NOW), "2026-12-19T12:00");
  assert.equal(ilTime(Date.UTC(2026, 6, 1, 10, 0)), "2026-07-01T13:00"); // שעון קיץ
});

test("a record becomes a short board row, broken records are dropped", () => {
  assert.deepEqual(slimFlight(rec()), { flight: "LY316", airline: "EL AL ISRAEL AIRLINES", sched: "2026-12-19T12:30", est: "2026-12-19T12:45",
    city: { en: "LONDON", he: "לונדון" }, country: "UNITED KINGDOM", status: { en: "DELAYED", he: "עיכוב" }, terminal: "3" });
  assert.equal(slimFlight(rec({ CHSTOL: "" })), null);
  assert.equal(slimFlight(rec({ CHOPER: "<b>", CHFLTN: "" })), null);
  assert.equal(slimFlight(null), null);
});

test("board asks the open data API for one direction and keeps a window around now", async () => {
  let asked = "", ua = "";
  const fetcher = async (url, opts) => { asked = url; ua = opts.headers["User-Agent"];
    return { ok: true, json: async () => ({ result: { records: [
      rec({ CHFLTN: "1", CHSTOL: "2026-12-19T08:00:00", CHPTOL: "2026-12-19T08:00:00" }), // לפני החלון
      rec({ CHFLTN: "2", CHSTOL: "2026-12-19T13:00:00", CHPTOL: "2026-12-19T13:00:00" }),
      rec({ CHFLTN: "3", CHSTOL: "2026-12-19T10:00:00", CHPTOL: "2026-12-19T11:00:00" }), // איחור לתוך החלון
      rec({ CHFLTN: "4", CHSTOL: "2026-12-19T23:00:00", CHPTOL: "2026-12-19T23:00:00" })  // אחרי החלון
    ] } }) }; };
  const b = await tlvBoard("A", NOW, fetcher);
  const q = new URL(asked).searchParams;
  assert.equal(q.get("resource_id"), "e83f763b-b7d7-479e-b172-ae981ddc6de5");
  assert.deepEqual(JSON.parse(q.get("filters")), { CHAORD: "A" });
  assert.equal(ua, "datagov-external-client");
  assert.deepEqual(b.flights.map(f => f.flight), ["LY3", "LY2"]);
  await assert.rejects(tlvBoard("X", NOW, fetcher));
  await assert.rejects(tlvBoard("A", NOW, async () => ({ ok: false, status: 503 })));
});

test("the board loads only on tap, from the Closest list", async () => {
  const app = (await readFile(new URL("../app.js", import.meta.url), "utf8")) + "\n" + (await readFile(new URL("../more.js", import.meta.url), "utf8"));
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
  const board = await readFile(new URL("../board.js", import.meta.url), "utf8");
  const { SHELL_FILES } = await import("../scripts/check.mjs");
  assert.ok(!SHELL_FILES.includes("board.js"));
  assert.match(html, /id="tlv-open" data-i18n="tlvOpen"/);
  assert.match(app, /loadJs\("board\.js"\)\.then\(\(\) => window\.openTlvBoard/);
  assert.match(board, /\/tlv\?dir=\$\{want\}/);
  assert.match(board, /e\.key === "Escape"/);
  const win = {};
  vm.runInNewContext(board, { window: win, document: {} });
  assert.equal(typeof win.openTlvBoard, "function");
});

test("codeshares show once, with the partner numbers; only real final statuses are green", async () => {
  const { mergeCodeshares } = await import("../lib/tlv.mjs");
  const a = slimFlight(rec({ CHOPER: "DL", CHFLTN: "248" })), b = slimFlight(rec({ CHOPER: "VS", CHFLTN: "3905" })), c = slimFlight(rec({ CHOPER: "LY", CHFLTN: "4007", CHLOC1T: "PARIS" }));
  const m = mergeCodeshares([a, b, c]);
  assert.deepEqual(m.map(f => [f.flight, f.also]), [["DL248", ["VS3905"]], ["LY4007", []]]);
  const board = await readFile(new URL("../board.js", import.meta.url), "utf8");
  // סטטוסים במילים פשוטות: "NOT FINAL" הוא שעה משוערת, לא "סופי" ירוק
  const STATUS = vm.runInNewContext("(" + board.match(/const STATUS = (\{[\s\S]*?\n  \});/)[1] + ")");
  assert.equal(STATUS["NOT FINAL"].he, "שעה משוערת");
  assert.equal(STATUS["NOT FINAL"].tone, "muted");
  assert.equal(STATUS["LANDED"].tone, "ok");
  assert.equal(STATUS["DELAYED"].tone, "warn");
});

test("board rows: big updated time, minutes late or early, title-case airline, plain status", async () => {
  const board = await readFile(new URL("../board.js", import.meta.url), "utf8");
  const win = {};
  const sandbox = { window: win, document: {}, Intl, Date };
  vm.runInNewContext(board.replace("window.openTlvBoard =", "window.rowHtml = rowHtml; window.openTlvBoard ="), sandbox);
  const tx = { from: "מוצא", to: "יעד", term: "טרמינל {t}", late: "באיחור של {m}", early: "מוקדם ב-{m}", onTime: "בזמן", was: "במקום {t}", min: "{n} דק'", hr: "{h} שע' {n} דק'", also: "גם {f}" };
  const f = { flight: "DL248", airline: "DELTA AIRLINES", sched: "2026-12-19T08:50", est: "2026-12-19T08:01", city: { en: "NEW YORK", he: "ניו יורק" }, status: { en: "FINAL", he: "סופי" }, terminal: "3", also: ["VS3905", "LY4007"] };
  const nowMin = Date.UTC(2026, 11, 19, 7, 54) / 60000;
  const html = win.rowHtml(f, "A", "he", tx, nowMin);
  assert.match(html, /tb-time">08:01</);
  assert.match(html, /מוקדם ב-49 דק&#39;/);
  assert.match(html, /במקום 08:50/);
  assert.match(html, /Delta Airlines/);
  assert.match(html, /ניו יורק/);
  assert.match(html, /שעה סופית/);
  assert.match(html, /גם VS3905, LY4007/);
  const late = win.rowHtml({ ...f, est: "2026-12-19T10:20", status: { en: "DELAYED" }, also: [] }, "D", "en", { ...tx, from: "From", to: "To" }, nowMin);
  assert.match(late, /באיחור של 1 שע&#39; 30 דק&#39;/);
  assert.match(late, /t-warn/);
  assert.match(late, /New York/);
});

test("board: updated time is Israel time, auto-refresh does not yank the scroll", async () => {
  const board = await readFile(new URL("../board.js", import.meta.url), "utf8");
  // שעת "עודכן" באותו שעון כמו שעות הלוח, גם כשהמכשיר באזור זמן אחר
  assert.match(board, /toLocaleTimeString\(lang === "he" \? "he-IL" : "en-US", \{ timeZone: "Asia\/Jerusalem"/);
  // רענון אוטומטי כל שתי דקות מעדכן בלי לגלול; גלילה ל"עכשיו" רק בפתיחה, לשונית או רענון ידני
  assert.match(board, /setInterval\(\(\) => \{ if \(!document\.hidden\) load\(false\); \}, 120000\)/);
  assert.match(board, /if \(scrollToNow && nowEl && !words\) list\.scrollTop/);
  assert.match(board, /tabs\(\); load\(true\);/);
});

// ---------- MKT-06: מי מטיס טיסה עם כמה מספרים ----------
const perms = a => a.length < 2 ? [a] : a.flatMap((x, i) => perms([...a.slice(0, i), ...a.slice(i + 1)]).map(r => [x, ...r]));
const share = (op, n, name, over = {}) => slimFlight(rec({ CHOPER: op, CHFLTN: n, CHOPERD: name, ...over }));
const EL = share("LY", "316", "EL AL"), DLp = share("DL", "7001", "DELTA"), VSp = share("VS", "8202", "VIRGIN ATLANTIC");

test("codeshare: the operating airline is the same whatever order the rows arrive in", async () => {
  const { mergeCodeshares } = await import("../lib/tlv.mjs");
  for (const p of perms([EL, DLp, VSp])) {
    const [f, ...more] = mergeCodeshares(p);
    assert.equal(more.length, 0);
    assert.deepEqual([f.flight, f.airline, f.also, f.names, !!f.unsure], ["LY316", "EL AL", ["DL7001", "VS8202"], ["EL AL", "DELTA", "VIRGIN ATLANTIC"], false]);
  }
});
test("codeshare: when the numbers don't tell, no airline is picked and every number is there", async () => {
  const { mergeCodeshares } = await import("../lib/tlv.mjs");
  for (const pair of [[EL, share("AF", "962", "AIR FRANCE")], [DLp, VSp]]) {
    const [x, y] = perms(pair).map(p => mergeCodeshares(p));
    assert.deepEqual(x, y, "same row in both orders"); assert.equal(x[0].unsure, true);
    assert.deepEqual([x[0].flight, ...x[0].also].sort(), pair.map(f => f.flight).sort());
  }
  assert.deepEqual(mergeCodeshares([EL, { ...EL }])[0].also, [], "the same row twice is one flight");
});
test("codeshare on the board: a live plane decides, otherwise an unsure row names every airline", async () => {
  await import("../lib/alerts.mjs"); // טוען את cats.js ו-data.js: matchFlight ו-IATA_ICAO
  const { mergeCodeshares } = await import("../lib/tlv.mjs");
  const src = (await readFile(new URL("../board.js", import.meta.url), "utf8")).replace("window.openTlvBoard =", "window.rowHtml = rowHtml; window.openTlvBoard =");
  const tx = { from: "From", to: "To", term: "T{t}", onTime: "on time", late: "{m}", early: "{m}", was: "{t}", min: "{n}", hr: "{h}:{n}", also: "also {f}" };
  const html = (row, planes, tk) => { const win = {}; vm.runInNewContext(src, { window: win, document: {}, Intl, Date, planes: new Map(planes.map(p => [p.call, p])), matchFlight: globalThis.matchFlight }); return win.rowHtml(row, "A", "en", tx, 0, tk); };
  const [unsure] = mergeCodeshares([EL, share("AF", "962", "AIR FRANCE")]), [sure] = mergeCodeshares([DLp, EL]);
  const none = html(unsure, []);
  for (const x of [/El Al · <bdi>LY316/, /Air France · <bdi>AF962/]) assert.match(none, x);
  assert.doesNotMatch(none, /also/);
  assert.match(html(unsure, [{ call: "ELY316" }]), /El Al · <bdi>LY316<\/bdi> · also AF962/);
  assert.match(html(unsure, [{ call: "AFR962" }]), /Air France · <bdi>AF962<\/bdi> · also LY316/);
  assert.match(html(unsure, [{ call: "ELY316", stale: true }]), /Air France/, "an old report decides nothing");
  assert.match(html(sure, []), /El Al · <bdi>LY316<\/bdi> · also DL7001/);
  assert.match(html(sure, [{ call: "DAL7001" }]), /Delta · <bdi>DL7001<\/bdi> · also LY316/, "the plane in the air beats the rule");
  // עוקבים אחרי מספר אחד, והמטוס החי מחליף את המספר שבראש השורה: הכפתור נשאר לחוץ ומכבה את מה שנשמר
  assert.match(html(unsure, [{ call: "AFR962" }], "LY316"), /data-tk="LY316" aria-pressed="true"/);
  assert.match(html(unsure, [{ call: "AFR962" }], "LY999"), /data-tk="AF962" aria-pressed="false"/);
});
test("two flights of airlines that do not share seats stay two rows", async () => {
  const { mergeCodeshares } = await import("../lib/tlv.mjs");
  assert.equal(mergeCodeshares([EL, share("W6", "4322", "WIZZ AIR")]).length, 2);
});
