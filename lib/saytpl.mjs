// סריקה 6, 57: /api/tts מדבר רק משפטים בצורת ההכרזות של האפליקציה, או שם
// קצר (מקום, סוג מטוס, חברה). טקסט חופשי ארוך נדחה ב-400, והלקוח ממשיך
// מקול המכשיר. התבניות נוצרות מקוד הלקוח (scripts/saytpl-gen.mjs).
import { SAY_TEMPLATES } from "./saytpl-data.mjs";

const CH = "[\\p{L}\\p{M}\\p{N} '’\"״׳\\-–—/&()+,:·،]";
const NAME = new RegExp(`^${CH}{1,40}$`, "u");
const words = s => s.split(/\s+/).filter(w => /[\p{L}\p{N}]/u.test(w)).length;
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function compile(tpl) {
  const parts = tpl.split(/(\{\w+\})/), slots = parts.filter(p => /^\{\w+\}$/.test(p)).length;
  const lit = parts.filter(p => !/^\{\w+\}$/.test(p)).join("").replace(/[\s,:]/g, "");
  if (!lit) return null; // תבנית שכולה משבצות היא "שם", לא תבנית
  const src = parts.map(p => /^\{\w+\}$/.test(p) ? `(${CH}{0,48})` : esc(p.trim()).replace(/\s+/g, "\\s*")).join("\\s*");
  return { re: new RegExp(`^${src}$`, "iu"), slots };
}
function fragments(o) {
  const out = [];
  for (const v of Object.values(o)) for (const s of [].concat(v)) for (const f of String(s).split(/[.!?]/)) if (f.trim()) out.push(f.trim());
  if (o.from) out.push(o.from + " {x}");
  if (o.to) out.push(o.to + " {x}");
  return out;
}
const PATTERNS = [...new Set(Object.values(SAY_TEMPLATES).flatMap(fragments))].map(compile).filter(Boolean);

export function ttsShapeOk(text) {
  const s = String(text || "").replace(/\s+/g, " ").trim().replace(/[.!?]+$/, "").trim();
  if (!s) return false;
  if (NAME.test(s) && words(s) <= 6) return true;
  return PATTERNS.some(({ re }) => { const m = s.match(re); return !!m && m.slice(1).every(x => words(x) <= 8); });
}
