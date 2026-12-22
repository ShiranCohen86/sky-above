// סריקה 6, 57: תבניות המשפטים שהאפליקציה אומרת בקול מגדל, לשרת (lib/saytpl.mjs).
// השרת מדבר רק משפטים בצורת התבניות האלה או שמות קצרים, כדי ש-/api/tts לא
// ישמש כשירות הקראה חופשי. הרצה: node scripts/saytpl-gen.mjs --write
// הטסט (tests/saytpl.test.mjs) מוודא שהקובץ תואם למקור.
import { readFileSync, writeFileSync } from "node:fs";
import vm from "node:vm";
const R = new URL("../", import.meta.url).pathname;
const KEYS = {
  "app.js": "towerHead sosSay sayFlight sayRoute from to pnOverIn pnMayIn pnNearIn pnOverNow pnNearNow look up_low up_mid up_high in now lt1 m1 mN aircraft",
  "ideas.js": "kidSayTxt kidSayRoute kidOver kidFar",
  "ideas3.js": "voiceSay voiceNone",
  "ideas6.js": "sayEx sayNone sayHead1 sayHead sayOne sayAlt sayNext"
};
const unq = raw => vm.runInNewContext('"' + raw + '"');
export function extract() {
  const out = { he: {}, en: {} };
  for (const [f, ks] of Object.entries(KEYS)) {
    const src = readFileSync(R + f, "utf8");
    for (const k of ks.split(" ")) {
      const m = [...src.matchAll(new RegExp(`[\\s{,]${k}: ?"((?:[^"\\\\]|\\\\.)*)"`, "g"))].map(x => unq(x[1]));
      if (m.length < 2) throw new Error(`${f}: ${k} not found in both languages`);
      out.he[k] = m[0]; out.en[k] = m[1];
    }
  }
  const sb = { window: {} };
  const v = readFileSync(R + "voice.js", "utf8");
  vm.runInNewContext(v.slice(0, v.indexOf("// מפתח ריבוי")), sb);
  for (const [l, o] of Object.entries(sb.window.__skySayTemplates)) out[l] = JSON.parse(JSON.stringify(o));
  return out;
}
if (process.argv.includes("--write")) {
  writeFileSync(R + "lib/saytpl-data.mjs", "// נוצר ב-scripts/saytpl-gen.mjs, לא לערוך ידנית\nexport const SAY_TEMPLATES = " + JSON.stringify(extract()) + ";\n");
  console.log("wrote lib/saytpl-data.mjs");
}
