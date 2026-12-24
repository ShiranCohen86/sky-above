// תיקוני ערב 24.12.2026. כל טסט מריץ את הקוד עצמו (vm / import), חוץ מ-CSP שהוא חוזה של קובץ כותרות.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import { handleApi } from "../lib/api.mjs";
import { spendGlobal } from "../lib/budget.mjs";

const read = f => readFile(new URL("../" + f, import.meta.url), "utf8");
const flush = async (n = 20) => { for (let i = 0; i < n; i++) await new Promise(r => setImmediate(r)); };

test("CLARITY-mask-sheets: every area that can show a saved place is masked", async () => {
  const ids = ["alerts-sheet", "nearlist", "note", "alerts", "settings", "sheet", "infobox"];
  const els = ids.map(id => ({ id, nodeType: 1, attrs: {}, setAttribute(k, v) { this.attrs[k] = v; }, matches(sel) { return sel.split(",").includes("#" + this.id); } }));
  const root = { nodeType: 1, matches: () => false, setAttribute() {}, querySelectorAll(sel) { return els.filter(e => e.matches(sel)); } };
  const sb = { location: { pathname: "/", reload() {} }, Date, setTimeout: () => 0,
    fetch: async () => ({ json: async () => ({ enabled: true, id: "abc123XYZ9", until: Date.now() + 3600000 }) }),
    document: { documentElement: root, hidden: false, head: { appendChild() {} }, createElement: () => ({}), addEventListener() {} },
    MutationObserver: class { observe() {} } };
  sb.window = sb;
  vm.createContext(sb);
  vm.runInContext(await read("clarity.js"), sb);
  await flush();
  for (const e of els) assert.equal(e.attrs["data-clarity-mask"], "true", "#" + e.id);
});

test("OPS-weather-budget: one fetch is counted as the 2 upstream calls; same fetches per minute, 8000 calls per day", async () => {
  const mem = () => { const m = new Map(); return { get: async k => m.get(k), put: async (k, v) => { m.set(k, v); } }; };
  let calls = 0, cell = 0; // תא חדש בכל בקשה: מטמון השרת משותף לכל הטסט
  const fetcher = async () => { calls++; return { ok: true, json: async () => ({ current: { cloud_cover: 10 } }) }; };
  const run = async (storage, n, env = {}) => {
    let ok = 0;
    for (let i = 0; i < n; i++) {
      const r = await handleApi(new Request(`https://x/api/weather?lat=${(10 + ++cell / 10).toFixed(2)}&lon=34.78`, { headers: { "CF-Connecting-IP": "10.9." + (i % 250) + ".1" } }),
        env, { cache: null, fetcher, spend: e => spendGlobal(storage, e) });
      if ((await r.json()).ok) ok++;
    }
    return ok;
  };
  const one = mem();
  await run(one, 1);
  const gb = await one.get("gb");
  assert.equal(calls, 2);
  assert.equal(gb["weather-min"].n, calls);
  assert.equal(gb["weather-day"].n, calls);
  calls = 0;
  assert.equal(await run(mem(), 25), 20, "20 fetches a minute, as before");
  assert.equal(calls, 40);
  calls = 0;
  const day = mem();
  await day.put("gb", { "weather-day": { n: 7998, at: Date.now() } });
  assert.equal(await run(day, 3), 1, "the day cap stays 8000 calls");
  assert.equal(calls, 2);
});
