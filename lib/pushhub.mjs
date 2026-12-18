// השמיים מעלינו - ניהול המנויים להתראות ובדיקה של השמיים לכל מנוי.
// storage: { get, put, delete, list({prefix}) } כמו באחסון של Durable Object.
import { newVapidKeys, sendPush } from "./webpush.mjs";
import { pick, routeLines, CAT_IDS } from "./alerts.mjs";

const SUBJECT = "https://github.com/ShiranCohen86/sky-above";
const MAX_SUBS = 300, STALE = 45 * 86400000, SENT_TTL = 20 * 60000;
// רק שירותי הפוש של הדפדפנים
const PUSH_HOSTS = [/^fcm\.googleapis\.com$/, /^updates\.push\.services\.mozilla\.com$/, /^web\.push\.apple\.com$/, /\.push\.apple\.com$/, /\.notify\.windows\.com$/, /^android\.googleapis\.com$/];

export async function vapid(storage) {
  let v = await storage.get("vapid");
  if (!v) { v = await newVapidKeys(); await storage.put("vapid", v); }
  return v;
}

const idOf = async endpoint => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(endpoint)))].slice(0, 12).map(b => b.toString(16).padStart(2, "0")).join("");

// בדיקה של מה שהאפליקציה שלחה. מחזיר מנוי תקין או הודעת שגיאה
export function clean(body) {
  const s = body && body.sub, keys = s && s.keys;
  let host = "";
  try { const u = new URL(s.endpoint); if (u.protocol === "https:") host = u.hostname; } catch {}
  if (!host || !PUSH_HOSTS.some(r => r.test(host)) || s.endpoint.length > 1000) return { error: "bad endpoint" };
  if (!keys || typeof keys.p256dh !== "string" || typeof keys.auth !== "string" || keys.p256dh.length > 200 || keys.auth.length > 100) return { error: "bad keys" };
  const lat = Number(body.lat), lon = Number(body.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return { error: "bad location" };
  const alerts = Array.isArray(body.alerts) ? [...new Set(body.alerts.filter(a => CAT_IDS.includes(a)))] : [];
  const lead = [1, 2, 3, 5, 8].includes(+body.lead) ? +body.lead : 3, near = [2, 5, 10, 20].includes(+body.near) ? +body.near : 5;
  return { sub: { endpoint: s.endpoint, keys: { p256dh: keys.p256dh, auth: keys.auth }, lat: +lat.toFixed(3), lon: +lon.toFixed(3), alerts, lead, near, lang: body.lang === "en" ? "en" : "he" } };
}

export async function upsert(storage, body, now = Date.now()) {
  const c = clean(body);
  if (c.error) return c;
  const id = await idOf(c.sub.endpoint), key = "sub:" + id;
  if (!(await storage.get(key))) {
    const all = await storage.list({ prefix: "sub:" });
    if (all.size >= MAX_SUBS) return { error: "full" };
  }
  await storage.put(key, { ...c.sub, updated: now });
  return { ok: true, id };
}

export async function remove(storage, endpoint) {
  await storage.delete("sub:" + (await idOf(String(endpoint || ""))));
  return { ok: true };
}

// ריצה אחת (כל דקה): מושכים מטוסים לכל מיקום, ושולחים למנויים את מה שמתקרב
export async function run(storage, fetchPlanes, send = sendPush, now = Date.now(), fetchRoute = null) {
  const routes = new Map(); // מסלול לכל מספר טיסה, פעם אחת בכל ריצה
  const routeOf = call => { if (!fetchRoute || !call) return null; if (!routes.has(call)) routes.set(call, Promise.resolve().then(() => fetchRoute(call)).catch(() => null)); return routes.get(call); };
  const subs = [...(await storage.list({ prefix: "sub:" })).entries()];
  const sent = await storage.list({ prefix: "sent:" });
  for (const [k, t] of sent) if (now - t > SENT_TTL) await storage.delete(k);
  const live = [];
  for (const [k, s] of subs) {
    if (now - (s.updated || 0) > STALE) { await storage.delete(k); continue; }
    if (s.alerts && s.alerts.length) live.push([k, s]);
  }
  if (!live.length) return { subs: subs.length, pushed: 0 };
  const v = await vapid(storage);
  const groups = new Map();
  for (const [k, s] of live) { const g = `${s.lat.toFixed(2)},${s.lon.toFixed(2)}`; if (!groups.has(g)) groups.set(g, []); groups.get(g).push([k, s]); }
  let pushed = 0, errors = 0;
  await Promise.all([...groups].map(async ([g, members]) => {
    let list;
    try { const [la, lo] = g.split(","); list = await fetchPlanes(la, lo); } catch { errors++; return; }
    for (const [k, s] of members) {
      const id = k.slice(4);
      const picks = pick(s, list, hex => sent.get(`sent:${id}:${hex}`) || 0, now);
      for (const a of picks) {
        const r = await routeOf(a.call), rl = routeLines(s.lang, r);
        let body = a.payload.body;
        if (!a.named && r && r.airline && a.label) body = body.replace(a.label, r.airline);
        if (rl.length) body = [...rl, body].join("\n");
        a.payload = { ...a.payload, body };
        let status = 0;
        try { status = await send(s, a.payload, v, SUBJECT); } catch { status = 0; }
        if (status === 404 || status === 410) { await storage.delete(k); break; }
        if (status >= 200 && status < 300) {
          pushed++; await storage.put(`sent:${id}:${a.hex}`, now);
          // התראה שנייה בדיוק כשהמטוס הכי קרוב, דרך השעון של השרת
          if (a.order > 0) await storage.put(`q:${id}:${a.hex}`, { at: now + a.order * 1000, p: { ...a.payload, title: a.overTitle } });
        } else errors++;
      }
    }
  }));
  return { subs: subs.length, pushed, errors };
}

// התראת בדיקה למכשיר אחד, רק אם הוא כבר רשום. לכל היותר פעם ב-20 שניות.
const TEST = {
  he: { title: "🧪 בדיקה: ככה תיראה התראה", body: "🛫 מ: Tel Aviv, Israel (TLV)\n🛬 אל: London, United Kingdom (LHR)\n📍 אל על יעבור עד 5 ק\"מ ממך\n⛰️ גובה 3,200 מ', 640 קמ\"ש" },
  en: { title: "🧪 Test: this is how an alert looks", body: "🛫 From: Tel Aviv, Israel (TLV)\n🛬 To: London, United Kingdom (LHR)\n📍 El Al will pass within 5 km of you\n⛰️ 3,200 m up, 640 km/h" }
};
export async function test(storage, endpoint, send = sendPush, now = Date.now()) {
  const id = await idOf(String(endpoint || "")), s = await storage.get("sub:" + id);
  if (!s) return { error: "not subscribed" };
  const last = (await storage.get("test:" + id)) || 0;
  if (now - last < 20000) return { error: "too soon" };
  await storage.put("test:" + id, now);
  let status = 0;
  try { status = await send(s, { ...TEST[s.lang] || TEST.he, hex: "" }, await vapid(storage), SUBJECT, 60); } catch { status = 0; }
  if (status === 404 || status === 410) { await storage.delete("sub:" + id); return { error: "gone", status }; }
  return status >= 200 && status < 300 ? { ok: true } : { error: "push failed", status };
}

// בדיקה מושהית: ההתראה יוצאת אחרי כמה שניות, כדי שאפשר יהיה לסגור את האפליקציה ולראות איך היא נראית.
export const TEST_DELAY = 10000;
export async function queueTest(storage, endpoint, now = Date.now(), delay = TEST_DELAY) {
  const id = await idOf(String(endpoint || ""));
  if (!(await storage.get("sub:" + id))) return { error: "not subscribed" };
  const last = (await storage.get("test:" + id)) || 0;
  if (now - last < 20000) return { error: "too soon" };
  await storage.put("test:" + id, now);
  await storage.put("testq:" + id, now + delay);
  return { ok: true, at: now + delay };
}
// שולח את הבדיקות שהגיע זמנן. מחזיר את הזמן של הבדיקה הבאה שעוד מחכה, או null.
export async function flushTests(storage, send = sendPush, now = Date.now()) {
  let next = null;
  const later = at => { next = next == null ? at : Math.min(next, at); };
  const deliver = async (id, payload) => {
    const s = await storage.get("sub:" + id);
    if (!s) return;
    let status = 0;
    try { status = await send(s, payload(s), await vapid(storage), SUBJECT, 60); } catch { status = 0; }
    if (status === 404 || status === 410) await storage.delete("sub:" + id);
  };
  for (const [k, at] of await storage.list({ prefix: "testq:" })) {
    if (at > now) { later(at); continue; }
    await storage.delete(k);
    await deliver(k.slice(6), s => ({ ...TEST[s.lang] || TEST.he, hex: "" }));
  }
  // התראות "ממש מעליך" שתוזמנו לרגע שבו המטוס הכי קרוב
  for (const [k, v] of await storage.list({ prefix: "q:" })) {
    if (v.at > now) { later(v.at); continue; }
    await storage.delete(k);
    if (now - v.at > 120000) continue; // התפספס יותר מדי, כבר לא רלוונטי
    await deliver(k.split(":")[1], () => v.p);
  }
  return next;
}
// מתי ההתראה המתוזמנת הבאה, או null
export async function nextDue(storage) {
  let next = null;
  for (const [, at] of await storage.list({ prefix: "testq:" })) next = next == null ? at : Math.min(next, at);
  for (const [, v] of await storage.list({ prefix: "q:" })) next = next == null ? v.at : Math.min(next, v.at);
  return next;
}
