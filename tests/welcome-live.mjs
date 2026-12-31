// מסך הכניסה הראשונה רץ באמת: הקוד מ-app.js ומ-more.js על מסך קטן, ולוחצים עליו כמו משתמש חדש
import { readFileSync } from "node:fs";
import vm from "node:vm";
const read = f => readFileSync(new URL("../" + f, import.meta.url), "utf8"), app = read("app.js"), more = read("more.js");
const cut = (s, a, b) => { const i = s.indexOf(a), j = s.indexOf(b, i); if (i < 0 || j < 0) throw new Error("not found: " + a); return s.slice(i, j); };
const decode = s => s.replace(/<[^>]*>/g, "").trim();

export function welcome({ saved = {}, S = {}, push = "default", answer = "granted", gps = "ok", planes = [], had = false, noNotif = false } = {}) {
  const els = new Map(), kept = new Map(Object.entries(saved)), log = [], sb = { log };
  let clock = 1e12;
  const el = id => {
    let html = ""; const on = {}, attrs = {}, cls = new Set();
    return { id, hidden: false, disabled: false, inert: false, textContent: "", value: "", dataset: {}, style: {}, children: [], on, attrs,
      get innerHTML() { return html; }, set innerHTML(v) { html = v; },
      classList: { add: c => cls.add(c), remove: c => cls.delete(c), toggle: (c, f) => f ? cls.add(c) : cls.delete(c), contains: c => cls.has(c) },
      setAttribute: (k, v) => { attrs[k] = v; }, getAttribute: k => attrs[k] ?? null, querySelector: () => null, insertAdjacentHTML: (w, h) => { html += h; },
      addEventListener: (t, f) => { (on[t] ||= []).push(f); }, focus() { sb.focused = id; }, click() { log.push("click " + id); }, dispatchEvent() {} };
  };
  const $ = id => { if (!els.has(id)) els.set(id, el(id)); return els.get(id); };
  for (const id of ["welcome", "sheet", "nearlist", "alerts-sheet", "album-sheet"]) $(id).hidden = true;
  $("main").children = [$("map"), $("count"), $("welcome")]; $("welcome-dots").children = [{}, {}, {}];
  class Clock extends Date { static now() { return clock; } }
  const settings = { lang: "he", alerts: ["over", "sos"], lead: 3, me: null, meManual: false, pushOff: false, ...S };
  Object.assign(sb, { console, Math, JSON, Promise, Object, Set, Map, Date: Clock, setTimeout: f => { sb.late = f; }, Event: class {}, $, S: settings, townSearch: () => log.push("towns"), DEMO: false, HAD_SETTINGS: had, moreOnce: true,
    document: { body: el("body"), head: { appendChild() {} }, createElement: () => ({}), querySelector: () => null },
    localStorage: { removeItem: k => kept.delete(k) }, store: { get: (k, d) => kept.has(k) ? kept.get(k) : d, set: (k, v) => kept.set(k, v) },
    CITIES: [["תל אביב", 32.08, 34.78], ["חיפה", 32.79, 34.99]], CATS: ["over", "fighter", "heli", "sos", "giant", "wide", "narrow", "cargo"].map(id => ({ id, icon: "" })),
    planes: new Map(planes.map(p => [p.hex, p])), t: (k, v) => k + (v ? JSON.stringify(v) : ""), esc: s => String(s), catName: c => c.id, label: p => p.hex, typeName: p => p.type, dir: () => "N",
    dataState: () => "ok", save: () => log.push("save"), note: k => log.push("note " + k), drawInactive() {}, pushStatus() {}, restartWatch() {}, pushSync: () => log.push("push on"), pushApi: () => "x", more: async () => {}, showLocExplain() {}, isIOS: false, standalone: false,
    setManual: a => { settings.me = a; settings.meManual = true; log.push("city " + a.join()); },
    locate: (ask, cb) => { log.push("ask location"); if (gps === "none") return; if (gps === "ok") { settings.me = [32, 34.8]; cb(true); } else cb(false, gps === "denied" ? 1 : 3); } });
  if (!noNotif) { sb.Notification = { permission: push, requestPermission: async () => { log.push("ask notifications"); return sb.Notification.permission = answer; } }; sb.PushManager = {}; }
  sb.window = sb.globalThis = sb; vm.createContext(sb);
  vm.runInContext(cut(app, "let welcomeStep = -1;", "async function recentCtx").replace("let welcomeStep", "var welcomeStep").replace("const permAnswers", "var permAnswers"), sb);
  const from = more.indexOf("var welcomeMsg ="), end = "  welcomeDone = true; drawWelcome(); $(\"welcome-go\").focus();\n});\n", to = more.indexOf(end, from);
  if (from < 0 || to < 0) throw new Error("welcome code not found");
  vm.runInContext(more.slice(from, to + end.length), sb);
  const settle = () => new Promise(r => setImmediate(r));
  const chip = (box, name, value) => ({ target: { value, closest: s => s === `[data-${name}]` ? sb.chipEl = { dataset: { [name]: value }, attrs: {}, getAttribute: () => String(settings.alerts.includes(value)), setAttribute(k, v) { this.attrs[k] = String(v); }, insertAdjacentHTML() {}, remove() {} } : null } });
  return { sb, S: settings, log, kept, $, settle,
    start: async () => { const r = sb.showWelcome(); await settle(); return r; },
    tap: async (id, wait = 1000) => { clock += wait; if (!$(id).disabled) for (const f of $(id).on.click) await f({}); await settle(); },
    pick: (box, name, value) => { for (const f of $(box).on.click) f(chip(box, name, value)); return sb.chipEl; },
    city: async i => { for (const f of $("welcome-city").on.change) f({ target: { value: i } }); await settle(); },
    screen: () => ({ open: !$("welcome").hidden, step: sb.welcomeStep, title: $("welcome-title").textContent, why: $("welcome-sub").textContent, msg: $("welcome-warn").hidden ? "" : $("welcome-warn").textContent, plane: decode($("welcome-plane").innerHTML), go: $("welcome-go").textContent, skip: $("welcome-skip").hidden ? "" : $("welcome-skip").textContent }) };
}
