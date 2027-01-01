// Harness: load cats.js/data.js + extracted app.js alert functions into a vm sandbox.
import { readFileSync } from "node:fs";
import vm from "node:vm";
const R = new URL("../", import.meta.url).pathname;
const app = readFileSync(R + "app.js", "utf8");
function fnSrc(name) {
  let start = app.indexOf(`function ${name}(`);
  if (start < 0) throw new Error("no fn " + name);
  const end = app.indexOf("\n}\n", start) + 3;
  return app.slice(start, end);
}
function lineSrc(prefix) { const i = app.indexOf(prefix); if (i < 0) throw new Error("no " + prefix); return app.slice(i, app.indexOf("\n", i) + 1); }
export function makeClient(opts = {}) {
  const lsStore = opts.ls || new Map(); // אותו ls בשני לקוחות = רענון
  const sb = {
    console, Math, Date: opts.Date || Date, Number, String, Array, Object, Set, Map, WeakMap, JSON, Intl, RegExp, isFinite, globalThis: null,
    document: { hidden: false, body: { classList: { contains: () => false } } },
    Notification: { permission: "granted" },
    store: { get: (k, d) => lsStore.has(k) ? JSON.parse(lsStore.get(k)) : d, set: (k, v) => lsStore.set(k, JSON.stringify(v)) },
    map: { removeLayer() {} }, picked: null, tracked: null, trailDirty: false, trailGrew: false, REDUCED: true,
    EXTRA: new Map(), extraSweep() {}, loadPhoto() {}, fired: [],
    t: (k, v) => k + (v ? JSON.stringify(v) : ""), mins: s => Math.round(s) + "s",
  };
  sb.globalThis = sb; sb.window = sb;
  vm.createContext(sb);
  vm.runInContext(readFileSync(R + "data.js", "utf8"), sb);
  vm.runInContext(readFileSync(R + "cats.js", "utf8"), sb);
  const S = { alerts: ["sos", "fighter", "giant", "wide", "heli", "over"], flights: [], watchHex: [], lead: 3, near: 5, quietFrom: 23, quietTo: 7, quiet: false, me: [32.0853, 34.7818], ...opts.S };
  sb.S = S; sb.me = S.me; sb.DEMO = false;
  const code = [
    "var planes = new Map(); var DEMO = false;",
    lineSrc("const kyAt ="), lineSrc("const kxAt ="), lineSrc("const dlon ="), fnSrc("movedKm"),
    lineSrc("const title = s =>"), fnSrc("cleanRecord"), fnSrc("infoFor"), lineSrc("const sosFirst ="), lineSrc("let alertedKey ="), fnSrc("keepAlerted"), fnSrc("sosSeen"),
    fnSrc("dropOld"), fnSrc("ingest"), fnSrc("pos"), lineSrc("function shown(p)"), "let placesCache = null, placesAt = 0;", lineSrc("const placeId ="), fnSrc("alertLocs"),
    fnSrc("geom"), fnSrc("enrich"), fnSrc("nearFor"), lineSrc("const canNotify ="), fnSrc("alertCooldown"),
    "function showAlert(p, cat, when, soon, stage, g = p, loc = null) { if (globalThis.__entry && calmed(p, g, loc)) return 1; fired.push({ hex: p.hex, cat: cat.id, when, soon, stage, km: g.km, cpaKm: g.cpaKm, cpaT: g.cpaT, loc: loc && loc.id }); }",
    "var DEMO = false, lastDataAt = 1, okAt = 1, dataStale = false;", ...(opts.entry ? [lineSrc("let alertOver ="), lineSrc("const popped="), "function calmTick() {", lineSrc(" if(Date.now()-okAt>9e4"), "}"] : ["var calmTick;"]), fnSrc("checkAlerts"),
    "globalThis.__c = { calmTick, planes, ingest, enrich, checkAlerts, alertLocs, geom, nearFor, sosFirst, cleanRecord, infoFor };"
  ].join("\n");
  sb.__entry = !!opts.entry; // רק בבדיקות של רגע הכניסה
  vm.runInContext(code, sb);
  return { sb, S, ...sb.__c, fired: sb.fired };
}
