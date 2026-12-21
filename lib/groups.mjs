// אתגר בין חברים (רעיון 184): טבלת ניקוד משותפת דרך קישור קבוצה.
// בלי חשבון ובלי זהות: לכל חבר מזהה אקראי שנשמר רק בטלפון שלו, ושם תצוגה שהוא בחר.
// נשמרים רק השם והניקוד (חידון, דרכון, "נחש לאן", מדבקות באלבום). קבוצה שלא זזה 90 יום נמחקת.
export const GROUP_TTL = 90 * 86400000, GROUP_MAX = 30;
const GID = /^[a-z0-9]{10}$/, MID = /^[a-z0-9]{12}$/;
const rnd = n => [...crypto.getRandomValues(new Uint8Array(n))].map(b => "abcdefghijklmnopqrstuvwxyz0123456789"[b % 36]).join("");
export const cleanName = s => String(s ?? "").replace(/[\u0000-\u001f\u007f<>]/g, "").replace(/\s+/g, " ").trim().slice(0, 20);
const num = v => Number.isFinite(+v) ? Math.max(0, Math.min(1e6, Math.round(+v))) : 0;
const KEYS = ["q", "p", "g", "s"];

export async function groupNew(storage, now = Date.now()) {
  const id = rnd(10);
  await storage.put("grp:" + id, { at: now, m: {} });
  return { ok: true, id };
}
function view(g, mid) {
  return Object.entries(g.m || {}).map(([k, v]) => ({ n: v.n, ...Object.fromEntries(KEYS.map(x => [x, num(v[x])])), me: k === mid, at: v.at }))
    .sort((a, b) => (b.q + b.g + b.p * 5 + b.s * 2) - (a.q + a.g + a.p * 5 + a.s * 2));
}
export async function groupScore(storage, id, mid, name, sc, now = Date.now()) {
  if (!GID.test(String(id || "")) || !MID.test(String(mid || ""))) return { error: "bad id" };
  const g = await storage.get("grp:" + id);
  if (!g || typeof g !== "object" || now - (g.at || 0) > GROUP_TTL) return { error: "not found" };
  const n = cleanName(name);
  if (!n) return { error: "bad name" };
  const m = { ...(g.m || {}) };
  if (!m[mid] && Object.keys(m).length >= GROUP_MAX) return { error: "full" };
  m[mid] = { n, ...Object.fromEntries(KEYS.map(x => [x, num(sc && sc[x])])), at: now };
  await storage.put("grp:" + id, { at: now, m });
  return { ok: true, members: view({ m }, mid) };
}
export async function groupView(storage, id, mid, now = Date.now()) {
  if (!GID.test(String(id || ""))) return { error: "bad id" };
  const g = await storage.get("grp:" + id);
  if (!g || typeof g !== "object" || now - (g.at || 0) > GROUP_TTL) return { error: "not found" };
  return { ok: true, members: view(g, mid) };
}
export async function groupPrune(storage, now = Date.now()) {
  for (const [k, g] of await storage.list({ prefix: "grp:" })) if (!g || typeof g !== "object" || now - (g.at || 0) > GROUP_TTL) await storage.delete(k);
}
