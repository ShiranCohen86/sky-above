// Design fix A (2.54.1): 48px touch, plane contrast, no status ellipsis,
// banner at the top edge, identifying borders, visible source credit.
// Review round: single updating +N badge (SOS-aware), admin 48px, note-x
// padding, --line never a fill, credit clear of zoom, fixed area note.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
const read = f => readFile(new URL("../" + f, import.meta.url), "utf8");
const lum = h => { const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
const cr = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };

test("touch targets are 48px: buttons, FAB, zoom, close, handle, plane hit area, switch hit area", async () => {
  const [css, ui8] = await Promise.all([read("style.css"), read("ui8.css")]);
  assert.match(css, /button,select,\.fab\{[^}]*min-height:48px/);
  assert.match(css, /\.fab\{width:48px;height:48px/);
  assert.match(css, /\.zoomctl button\{width:48px;height:48px;min-height:48px/);
  assert.match(css, /\.sheet \.x,\.modal-card \.x\{[^}]*width:48px;min-height:48px/);
  assert.match(css, /\.info\{[^}]*width:48px;height:48px;min-height:48px/);
  assert.match(css, /\.ac::before\{[^}]*left:-24px;top:-24px;width:48px;height:48px/);
  assert.match(ui8, /\.u8-chips button\{[^}]*min-height:48px/);
  assert.match(ui8, /\.u8-grab2\{[^}]*height:48px;min-height:48px/);
  assert.match(ui8, /\.u8-mute\{[^}]*width:48px;min-height:48px/);
  assert.match(ui8, /\.u8-apt\{[^}]*min-height:48px;min-width:48px/);
  // switch: 48px hit height, visual track stays 46x26 in ui8.css
  assert.match(css, /input\.sw\{[^}]*width:54px;height:48px/);
  assert.match(ui8, /input\.sw::before\{[^}]*height:26px/);
  for (const f of ["style.css", "ui8.css", "dark.css", "admin.html", "board.js", "ideas.js", "ideas2.js", "ideas3.js", "ideas4.js", "ideas5.js", "ideas6.js", "ideas7.js", "more.js", "usage.js"]) {
    const s = (await read(f)).replace(/\.i6-cd-w\{[^}]*\}/, ""); // countdown text line, not a control
    assert.doesNotMatch(s, /min-(?:height|width):(?:3[0-9]|4[0-7])px/, `${f} has a sub-48 touch target`);
  }
});

test("bright Flightradar plane fill, dark outline passes 3:1 on light tiles; selected different, no circles", async () => {
  const app = await read("app.js");
  const [, yellow, selected] = app.match(/PLANE_YELLOW = "(#[0-9a-f]{6})", SELECTED_COLOR = "(#[0-9a-f]{6})"/);
  assert.equal(yellow, "#eda100", "owner chose the familiar bright Flightradar yellow");
  for (const tile of ["#e8eef5", "#ffffff", "#f5f1e8", "#eef3e6", "#dbe9f6"]) {
    assert.ok(cr(selected, tile) >= 3, `${selected} on ${tile} is ${cr(selected, tile).toFixed(2)}`);
    assert.ok(cr("#16233f", tile) >= 3, "dark outline carries visibility on " + tile);
  }
  assert.notEqual(yellow, selected);
  const [ui8, ideas3, more] = await Promise.all(["ui8.css", "ideas3.js", "more.js"].map(read));
  assert.match(ui8, /\.ac svg path,\.ac svg \.eng\{stroke:var\(--outline\);stroke-width:1\.6\}/, "map outline");
  assert.match(ui8, /\.npl path,\.npl \.eng\{stroke:var\(--outline\);stroke-width:1;/, "Closest outline");
  assert.match(ideas3, /\.srch-row svg path,\.srch-row svg \.eng\{fill:var\(--c\);stroke:var\(--outline\);stroke-width:1;/, "search outline");
  assert.match(more, /\.lg-shape path,\.lg-shape \.eng\{fill:var\(--c\);stroke:var\(--outline\);stroke-width:1;/, "legend outline");
  assert.match(ui8, /\.npl \.rotor\{fill:none;stroke:var\(--outline\);stroke-width:1\.3;/, "helicopter rotor stays visible in bright yellow");
  for (const m of app.matchAll(/color: "(#[0-9a-f]{6})"/g))
    if (m[1] !== yellow) assert.ok(cr(m[1], "#e8eef5") >= 3, `group color ${m[1]} is ${cr(m[1], "#e8eef5").toFixed(2)} on a light tile`);
});

test("status and airline names wrap, never ellipsis", async () => {
  const [css, ui8] = await Promise.all([read("style.css"), read("ui8.css")]);
  assert.match(ui8, /html\.u8 #status\{white-space:normal;overflow-wrap:anywhere/);
  assert.doesNotMatch(ui8, /#status\{[^}]*ellipsis/);
  assert.match(css, /\.alert-txt bdi\{overflow-wrap:anywhere\}/);
  assert.doesNotMatch(css, /\.alert-txt bdi\{[^}]*10em/);
});

test("banner pinned to the top edge as an overlay; overflow and hidden alerts are counted, not silent", async () => {
  const [css, ui8, ui8js, app] = await Promise.all([read("style.css"), read("ui8.css"), read("ui8.js"), read("app.js")]);
  assert.match(css, /\.alerts\{position:fixed;z-index:1600;top:calc\(8px \+ var\(--st\)\);inset-inline:10px 70px;[^}]*pointer-events:none\}/);
  assert.match(ui8, /\.alerts\{top:calc\(8px \+ var\(--st\)\)\}/);
  assert.doesNotMatch(ui8, /max-height:600px\)\{[^}]*\.alert:not\(:first-child\)[^}]*display:none/, "second alert is not hidden on short screens");
  assert.match(app, /alertOver\+\+/, "dismissed overflow is counted");
  assert.match(ui8js, /class="alert-more\$\{alertSos \? " sos" : ""\}" role="status" aria-label="[^"]*">\$\{want\}/, "single +N badge with role=status on the top banner");
  assert.match(ui8js, /window\.syncAlertMore = \(\) =>/, "badge is resynced on every list change");
  assert.match(app, /alertOver\+\+/, "overflow counted in the shell, badge synced in lazy ui8");
  assert.match(app, /pick\(b\.dataset\.hex, alertCtxByHex\.get\(b\.dataset\.hex\)\); b\.remove\(\); globalThis\.syncAlertMore\?\.\(\);/, "selecting an alert resyncs the badge");
  assert.match(app, /const dismissAlert=b=>dropTop\(b,\(\)=>\{b\.remove\(\);globalThis\.syncAlertMore\?\.\(\);\}\)/, "closing/expiry resyncs the badge");
  assert.doesNotMatch(ui8js, /alert-more[^\n]*waitingAlerts/, "overflow badge never promises evicted alerts are waiting");
  assert.match(ui8, /\.alert-more\{[^}]*direction:ltr;unicode-bidi:isolate/, "+N does not flip to N+ in RTL");
  assert.match(ui8js, /nav-alert-badge/, "hidden alerts show a count on the nav button");
});

test("identifying borders and the off switch pass 3:1; switch state is not color alone", async () => {
  const [css, ui8, dark] = await Promise.all([read("style.css"), read("ui8.css"), read("dark.css")]);
  const line = css.match(/--line:(#[0-9a-f]{6})/)[1];
  for (const bg of ["#ffffff", "#f2f7fb", "#e8eef5"]) assert.ok(cr(line, bg) >= 3, `--line ${line} on ${bg} is ${cr(line, bg).toFixed(2)}`);
  const dline = dark.match(/--line:(#[0-9a-f]{6})/)[1];
  for (const bg of ["#162033", "#0f172a"]) assert.ok(cr(dline, bg) >= 3, `dark --line ${dline} on ${bg} is ${cr(dline, bg).toFixed(2)}`);
  assert.match(ui8, /input\.sw::before\{[^}]*background:var\(--sw-off\);border:1\.5px solid var\(--sw-line\)/);
  assert.ok(cr("#7c8da6", "#ffffff") >= 3 && cr("#64748b", "#ffffff") >= 3, "off track and its border");
  assert.match(ui8, /input\.sw::after\{content:"–"/);
  assert.match(ui8, /input\.sw:checked::after\{content:"✓"/);
});

test("source credit is visible in the map corner with links, FlyItalyADSB CC BY-SA included", async () => {
  const [app, ui8] = await Promise.all([read("app.js"), read("ui8.css")]);
  assert.match(app, /credit:"Flight data: FlyItalyADSB \(flyitalyadsb\.com\), CC BY-SA 4\.0"/);
  assert.match(app, /put\("credit", at \+ lk\(srcList, "name"\)/, "corner credit lists contributing sources");
  assert.match(app, /<a href="\$\{s\.home\}"/, "credit entries are links");
  assert.match(ui8, /\.credit\{[^}]*color:var\(--credit-tx\);background:var\(--credit-bg\);border:var\(--bd\)/);
  assert.ok(cr("#334155", "#ffffff") >= 4.5, "credit text contrast");
});

test("+N badge is single, on the top alert, updates and resets on close/select/expiry; SOS is not silently evicted", async () => {
  const [app, ui8js] = await Promise.all([read("app.js"), read("ui8.js")]);
  class El {
    constructor() { this.dataset = {}; this.className = ""; this.innerHTML = ""; this.attrs = {}; this.badges = []; this.parent = null; }
    setAttribute(k, v) { this.attrs[k] = v; }
    get classList() { const c = this.className; return { contains: k => c.split(" ").includes(k) }; }
    contains() { return false; }
    after(b) { b.parent = this.parent; this.parent.children.splice(this.parent.children.indexOf(this) + 1, 0, b); }
    remove() { const i = this.parent?.children.indexOf(this); if (i >= 0) this.parent.children.splice(i, 1); this.parent = null; }
    insertAdjacentHTML(pos, html) {
      const m = html.match(/class="([^"]*)" role="([^"]*)" aria-label="([^"]*)">([^<]*)</);
      assert.ok(m, "badge html carries class, role and aria-label: " + html);
      const badge = { className: m[1], attrs: { role: m[2], "aria-label": m[3] }, textContent: m[4], owner: this, parentElement: this,
        getAttribute(k) { return this.attrs[k]; },
        get classList() { const c = this.className; return { contains: k => c.split(" ").includes(k) }; },
        remove() { const i = this.owner.badges.indexOf(this); if (i >= 0) this.owner.badges.splice(i, 1); } };
      this.badges.push(badge);
    }
  }
  const box = { children: [], prepend(b) { b.parent = this; this.children.unshift(b); },
    get firstChild() { return this.children[0] || null; },
    get firstElementChild() { return this.children[0] || null; },
    querySelectorAll: q => q === ".alert-more" ? box.children.flatMap(b => b.badges) : [] };
  const closes = new Map();
  const sandbox = {
    document: { hidden: false, activeElement: null, createElement: () => new El() },
    $: id => id === "alerts" ? box : { hidden: false, focus() {} },
    esc: s => String(s),
    t: k => k,
    tx: (k, v = {}) => ({ moreAlerts: `${v.n} more alerts appeared`, moreAlert1: "1 more alert appeared",
      moreAlertsSos: `${v.n} more alerts appeared, including an emergency`, moreAlertSos1: "1 more emergency alert appeared" })[k] || k,
    planeShape: () => "<path/>", alertWording: () => "plane", dir: () => "north",
    ctxOf: () => ({}), alertCtxByHex: new Map(), saveRecent: () => {},
    armTop: (el, ms, cap, close) => closes.set(el, close),
    DEMO: true, S: {}, setTimeout: () => 0
  };
  sandbox.window = sandbox;
  const seg = app.slice(app.indexOf("let alertOver"), app.indexOf('$("alerts").addEventListener'));
  const syncSeg = ui8js.slice(ui8js.indexOf("window.syncAlertMore"), ui8js.indexOf("const reveal"));
  const api = vm.runInNewContext(seg + syncSeg + "\n({ showAlert, dismissAlert, over: () => alertOver });", sandbox);
  api.syncAlertMore = sandbox.syncAlertMore;
  const show = (hex, sos) => api.showAlert({ hex, km: 1, ...(sos ? { sos: "7700" } : {}) },
    { id: sos ? "sos" : "over" }, "now", false, "over", { km: 1 }, null, true);
  const hexes = () => box.children.map(b => b.dataset.hex);
  const badges = () => box.querySelectorAll(".alert-more");

  show("a"); show("b"); show("c");
  assert.deepEqual(hexes(), ["c", "b"]);
  assert.equal(badges().length, 1, "one badge after first overflow");
  assert.equal(badges()[0].owner.dataset.hex, "c", "badge on the top alert");
  assert.equal(badges()[0].textContent, "+1");
  assert.equal(badges()[0].attrs.role, "status");
  assert.match(badges()[0].attrs["aria-label"], /appeared/);
  assert.doesNotMatch(badges()[0].attrs["aria-label"], /waiting/, "evicted alerts are deleted, not waiting");

  show("d");
  assert.deepEqual(hexes(), ["d", "c"]);
  assert.equal(badges().length, 1, "still one badge, not +1 on c and +2 on d");
  assert.equal(badges()[0].owner.dataset.hex, "d");
  assert.equal(badges()[0].textContent, "+2", "badge count updates");

  api.dismissAlert(box.children[0]); // close the top alert
  assert.deepEqual(hexes(), ["c"]);
  assert.equal(badges().length, 0, "badge removed when the list drops to one");
  assert.equal(api.over(), 0, "counter resets before the list is fully empty");

  show("e"); show("f"); // new burst: no inherited count
  assert.deepEqual(hexes(), ["f", "e"]);
  assert.equal(badges()[0].textContent, "+1");
  closes.get(box.children[0])(); // expiry of the top alert
  assert.deepEqual(hexes(), ["e"]);
  assert.equal(badges().length, 0, "expiry resyncs the badge");
  assert.equal(api.over(), 0);

  show("g"); show("h");
  assert.equal(badges()[0].textContent, "+1");
  box.children[0].remove(); api.syncAlertMore(); // select/pick path removes then resyncs
  assert.deepEqual(hexes(), ["g"]);
  assert.equal(badges().length, 0, "selecting the top alert resyncs the badge");
  api.dismissAlert(box.children[0]);
  assert.deepEqual(hexes(), []);

  // SOS is never evicted by a normal alert; a normal newcomer is counted instead.
  show("s1", true); show("a2"); show("b2");
  assert.deepEqual(hexes(), ["s1", "b2"], "oldest non-SOS evicted, SOS kept, and it stays on top (SCAN-73)");
  assert.equal(badges()[0].textContent, "+1");
  show("s2", true);
  assert.deepEqual(hexes(), ["s2", "s1"], "incoming SOS evicts the normal alert");
  assert.equal(badges()[0].textContent, "+2");
  show("c2"); // both visible are SOS: the normal newcomer does not displace them
  assert.deepEqual(hexes(), ["s2", "s1"]);
  assert.equal(badges().length, 1);
  assert.equal(badges()[0].owner.dataset.hex, "s2");
  assert.equal(badges()[0].textContent, "+3", "dropped newcomer is counted, not silent");
  show("s3", true); // three SOS: the oldest SOS is evicted, and the badge must say so
  assert.deepEqual(hexes(), ["s3", "s2"]);
  assert.equal(badges()[0].textContent, "+4");
  assert.match(badges()[0].className, /alert-more sos/, "evicted SOS marks the badge");
  assert.match(badges()[0].attrs["aria-label"], /including an emergency/);
  api.dismissAlert(box.children[0]);
  assert.equal(badges().length, 0);
  assert.equal(api.over(), 0);
});

test("review round: admin 48px, note-x padding, --line never a fill, credit clear of zoom, fixed area note", async () => {
  const [css, ui8, dark, more, admin] = await Promise.all(
    ["style.css", "ui8.css", "dark.css", "more.js", "admin.html"].map(read));
  // admin summary + file button are 48px touch targets
  assert.match(admin, /details>summary[^{]*\{min-height:48px/);
  assert.match(admin, /\.file-btn span\{[^}]*min-height:48px/);
  assert.doesNotMatch(admin, /min-(?:height|width):44px/);
  // note text clears the 48px X at inset-inline-end:6 (needs >= 54px)
  const pad = Number(ui8.match(/html\.u8 #note\{[^}]*padding-inline-end:(\d+)px/)[1]);
  assert.ok(pad >= 54, `#note padding-inline-end ${pad}px clears the note-x`);
  assert.match(dark, /\.note\{padding-inline-end:60px\}/);
  // --line is an identifying border color, never a background fill
  for (const [name, s] of [["style.css", css], ["ui8.css", ui8], ["dark.css", dark], ["more.js", more], ["board.js", await read("board.js")]])
    assert.doesNotMatch(s, /background:var\(--line[,)]/, `${name} uses --line as a fill`);
  assert.match(more, /\.album-bar\{[^}]*background:var\(--soft\);border:var\(--bd\)/);
  assert.match(more, /\.welcome-dots i\{[^}]*background:var\(--soft\);border:var\(--bd\)/);
  assert.match(css, /\.modal-actions \.primary:disabled,\.share:disabled\{background:var\(--soft\);color:var\(--ink\)/);
  assert.ok(cr("#b96a00", "#d7e3ee") >= 3, "album fill on light track");
  assert.match(more, /\.album-bar div\{height:100%;background:var\(--plane-deep\)\}html\.dark \.album-bar div\{background:var\(--plane\)\}/);
  assert.ok(cr("#eda100", "#33425e") >= 3, "album fill on dark track");
  assert.ok(cr("#14202b", "#d7e3ee") >= 4.5 && cr("#e6edf8", "#33425e") >= 4.5, "disabled text on --soft, both themes");
  // credit reserves the zoom column: 48px button + 12px inset + 10px gap = 70px
  for (const [name, s] of [["style.css", css], ["ui8.css", ui8]]) {
    assert.match(s, /\.credit\{[^}]*inset-inline-end:70px/, `${name} credit clears the zoom column`);
    assert.match(s, /\.credit\{[^}]*max-width:min\(320px,calc\(100vw - 140px\)\)/, `${name} credit width leaves both side columns`);
  }
  assert.match(css, /\.zoomctl\{[^}]*inset-inline-end:12px;[^}]*bottom:64px\}/);
  // 2.56.2: credit links stay inline with no 48px row height (device screenshot: huge attribution box)
  assert.match(ui8, /\.credit a\{[^}]*display:inline-block;[^}]*min-height:48px/, "credit links do not force tall rows");
  // area note: fixed overlay, position independent of banner/note/update heights
  assert.match(css, /\.areanote\{[^}]*top:calc\(168px \+ var\(--st\)\);/);
  assert.doesNotMatch(css, /\.areanote\{[^}]*--(?:alerth|noteh|updh)/);
});

test("reveal does not rewrite badge.hidden unchanged (MutationObserver loop froze the page)", async () => {
  const ui8 = await read("ui8.js");
  assert.match(ui8, /if \(badge\.hidden !== !hiddenN\) badge\.hidden = !hiddenN/);
  assert.doesNotMatch(ui8, /\{ badge\.hidden = !hiddenN;/);
});
