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
