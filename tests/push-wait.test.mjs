// SCAN-1: פעולות התראה לא נתקעות בלי קובץ הרקע. SCAN-49: בזמן שהדפדפן מחכה לתשובה המסך אומר את זה. SCAN-50: המצב והכפתור גם בלשונית "התראות"
import { test, mock } from "node:test"; import assert from "node:assert/strict"; import { readFileSync } from "node:fs";
const read = f => readFileSync(new URL("../" + f, import.meta.url), "utf8"), app = read("app.js"), ui8 = read("ui8.js");
const never = { serviceWorker: { ready: new Promise(() => {}) } }, swLine = app.match(/const swR = [^\n]+/)[0];
test("SCAN-1: a background file that never registers gives an error after 8 seconds, not silence", async () => {
  mock.timers.enable({ apis: ["setTimeout"] }); let res = "waiting"; new Function("navigator", swLine + "return swR;")(never)().then(() => res = "ok", () => res = "failed");
  await null; mock.timers.tick(7900); await new Promise(r => setImmediate(r)); assert.equal(res, "waiting"); mock.timers.tick(200); await new Promise(r => setImmediate(r)); assert.equal(res, "failed"); mock.timers.reset();
  for (const f of ["app.js", "ideas3.js"]) assert.equal(read(f).replace(swLine, "").includes("serviceWorker.ready"), false, f + " never waits without a limit");
});
test("SCAN-1: deleting still reaches the server when the background file is missing", async () => {
  const fn = app.slice(app.indexOf("async function unsub()"), app.indexOf('$("push-off").addEventListener(')), sent = [];
  await new Function("swR", "store", "fetch", "pushApi", "pushToken", fn + "return unsub();")(async () => { throw 0; }, { get: () => "tok" }, async (u, o) => { sent.push([u, JSON.parse(o.body).token]); return { ok: true }; }, () => "", () => "tok"); assert.deepEqual(sent, [["/push/unsub", "tok"]]);
});
const el = (x = {}) => ({ attr: {}, textContent: "", hidden: false, on: {}, children: [], addEventListener(k, f) { this.on[k] = f; }, click() { const e = { stopImmediatePropagation() { this.stopped = true; } }; this.on.click?.(e); return !e.stopped; }, getAttribute(k) { return this.attr[k] ?? null; }, setAttribute(k, v) { this.attr[k] = String(v); }, ...x });
const load = (perm = "default", S = {}, app = false) => {
  const head = el({ children: [el(), el(), el()] }); head.querySelector = () => head.children[1]; let made = null, answer; const src = el(), nodes = { "alerts-sheet-title": el({ after: e => { made = e; } }), "push-status": el({ textContent: "ASK" }), "push-btn": src, "alerts-sheet": el() };
  const N = { permission: perm, requestPermission: () => assert.fail("only app.js asks, once") }; let status; // app.js מבקש, ואז קורא ל-pushStatus(1)
  answer = v => { N.permission = v; status(1); };
  const box = { pushErr: false }, code = ui8.slice(ui8.indexOf("  let pushAskAt = 0,"), ui8.indexOf("  // השעון של הטלפון הוזז אחורה:"));
  const api = new Function("$", "document", "window", "Notification", "S", "DEMO", "tx", "t", "safe", "setInterval", "canNotify", "box", "setTimeout", "standalone", "let pushStatus = () => { $('push-status').textContent = 'ASK'; };" + code.replaceAll("pushErr", "box.pushErr") + "return { pushStatus: x => pushStatus(x) };")(
    id => id === "u8-alh" ? made : nodes[id], { createElement: () => head }, { Notification: N }, N, { flights: [], watchHex: [], ...S }, false, (k, v) => k + (v?.x ? ":" + v.x : ""), k => k, f => f, () => {}, () => N.permission === "granted", box, () => {}, app);
  status = api.pushStatus;
  return { api, nodes, head, src, answer: v => answer(v), box };
};
test("SCAN-49: waiting is said at once, in settings and in the alerts tab, also when something redraws; then the answer", async () => {
  const r = load(); assert.equal(r.head.children[0].textContent, "ASK"); r.head.children[1].click(); assert.equal(r.nodes["push-status"].textContent, "pushWait"); assert.equal(r.head.children[0].textContent, "pushWait"); r.api.pushStatus(); assert.equal(r.nodes["push-status"].textContent, "pushWait");
  r.answer("default"); await new Promise(x => setImmediate(x)); assert.equal(r.nodes["push-status"].textContent, "pushNo"); const g = load(); g.src.click(); g.answer("granted"); await new Promise(x => setImmediate(x)); g.api.pushStatus(); assert.equal(g.head.children[0].textContent, "ASK");
});
test("SCAN-50: the tab shows what I follow, without reminders; a failed sign-up offers to try again", () => {
  const r = load("granted", { flights: ["LY315"], watchHex: [{ h: "abc", n: "El Al" }, { h: "def", n: "Rem", till: 9e15 }] }); assert.match(r.head.children[2].textContent, /alFol:.*LY315.*El Al/); assert.doesNotMatch(r.head.children[2].textContent, /Rem/); assert.equal(load().head.children[2].textContent, "alNone");
  r.src.hidden = true; r.api.pushStatus(); assert.equal(r.head.children[1].hidden, true); r.box.pushErr = true; r.api.pushStatus(); assert.equal(r.src.textContent, "retry"); assert.deepEqual([r.head.children[1].hidden, r.head.children[1].textContent], [false, "retry"]);
  r.src.click(); r.api.pushStatus(1); assert.equal(r.head.children[0].textContent, "pushTry", "the tap gets an answer at once"); assert.equal(r.head.children[1].attr["aria-disabled"], "true"); assert.equal(r.src.disabled, undefined, "keeps the focus and the tap"); assert.equal(r.src.click(), false, "a second tap sends nothing");
  r.api.pushStatus(2); assert.equal(r.head.children[0].textContent, "ASK", "failed again: the message and the button are back"); assert.equal(r.head.children[1].attr["aria-disabled"], "false"); assert.equal(r.src.click(), true); r.box.pushErr = false; r.api.pushStatus(); assert.equal(r.src.attr["aria-disabled"], "false");
  const a = load("default", {}, true); a.src.click(); assert.equal(a.nodes["push-status"].textContent, "pushWaitA", "installed app: no address bar");
});
