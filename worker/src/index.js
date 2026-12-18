// השמיים מעלינו ב-Cloudflare: קבצי האפליקציה, הרשמה להתראות פוש, ובדיקה של השמיים כל דקה.
// את נתוני הטיסות השרת מקבל מ-Vercel (PLANES_API), כי המקורות חוסמים את השרתים של Cloudflare.

import { DurableObject } from "cloudflare:workers";
import { planes } from "../../lib/flights.mjs";
import { vapid, upsert, remove, run, queueTest, flushTests, nextDue } from "../../lib/pushhub.mjs";
import { photoFor } from "../../lib/photo.mjs";
import { cleanText, allowed, adminAttempt, auditLog, listAudit, saveNote, listNotes, deleteNote, hashIp, sameKey } from "../../lib/feedback.mjs";
import { corsHeaders, writeAllowed } from "../../lib/cors.mjs";
import { allow as rateAllow } from "../../lib/ratelimit.mjs";

let CORS = {};
const json = (body, status = 200, extra = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...CORS, ...extra } });

// מקום אחד ששומר את כל המנויים ואת מפתחות ה-VAPID
export class Hub extends DurableObject {
  async key() { return (await vapid(this.ctx.storage)).publicKey; }
  async subscribe(body, who) { return upsert(this.ctx.storage, body, Date.now(), who); }
  async unsubscribe(endpoint, token) { return remove(this.ctx.storage, endpoint, token); }
  async test(endpoint, token) {
    const r = await queueTest(this.ctx.storage, endpoint, Date.now(), undefined, token);
    if (r.ok) { const cur = await this.ctx.storage.getAlarm(); if (cur == null || cur > r.at) await this.ctx.storage.setAlarm(r.at); }
    return r;
  }
  async feedback(who, text, lang) {
    if (!(await allowed(this.ctx.storage, who))) return { error: "too many" };
    return { ok: true, id: await saveNote(this.ctx.storage, text, lang) };
  }
  async notes() { return { notes: await listNotes(this.ctx.storage), audit: await listAudit(this.ctx.storage) }; }
  async dropNote(id, who) {
    const ok = await deleteNote(this.ctx.storage, id);
    if (ok) await auditLog(this.ctx.storage, who, true, "delete-note");
    return ok;
  }
  // בדיקת סיסמה ונעילת ניחושים בפעולה אחת שלא מופרעת, גם לניחושים במקביל
  async adminAuth(who, key, expected) {
    return this.ctx.blockConcurrencyWhile(async () =>
      adminAttempt(this.ctx.storage, who, await sameKey(key, expected)));
  }
  async alarm() {
    const next = await flushTests(this.ctx.storage);
    if (next != null) await this.ctx.storage.setAlarm(next);
  }
  async check(api) {
    const res = await this.scan(api);
    const n = await nextDue(this.ctx.storage), cur = await this.ctx.storage.getAlarm();
    if (n != null && (cur == null || cur > n)) await this.ctx.storage.setAlarm(n);
    return res;
  }
  async scan(api) {
    if (this.scanning) return { skipped: true }; // ריצה ארוכה מהדקה לא חופפת את הבאה
    this.scanning = true;
    try { return await this.scanInner(api); } finally { this.scanning = false; }
  }
  async scanInner(api) {
    return run(this.ctx.storage, async (la, lo) => {
      const r = await fetch(`${api}?lat=${la}&lon=${lo}`, { signal: AbortSignal.timeout(15000) });
      if (!r.ok) throw new Error("planes " + r.status);
      return (await r.json()).ac || [];
    }, undefined, Date.now(), async call => {
      const r = await fetch(`${api.replace(/\/planes$/, "/route")}?call=${encodeURIComponent(call)}`, { signal: AbortSignal.timeout(4000) });
      return r.ok ? (await r.json()).route : null;
    }, hex => photoFor(hex));
  }
}
const hub = env => env.HUB.get(env.HUB.idFromName("hub"));

async function readJson(req) {
  const text = await req.text();
  if (text.length > 4000) return null;
  try { return JSON.parse(text); } catch { return null; }
}

export default {
  async fetch(req, env, ctx) {
    CORS = corsHeaders(req);
    if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
    // כתיבות רק מהאפליקציה הרשמית: preview או אתר זר לא כותבים ל-production
    if (req.method === "POST" && !writeAllowed(req)) return json({ error: "origin not allowed" }, 403);
    const u = new URL(req.url);
    if (u.pathname === "/push/key" && req.method === "GET") return json({ key: await hub(env).key() });
    if (u.pathname === "/push/sub" && req.method === "POST") {
      const body = await readJson(req);
      if (!body) return json({ error: "bad request" }, 400);
      const r = await hub(env).subscribe(body, await hashIp(req.headers.get("CF-Connecting-IP")));
      return json(r, r.error === "too many" ? 429 : r.error === "bad token" ? 403 : r.error === "full" ? 503 : r.error ? 400 : 200);
    }
    if (u.pathname === "/push/unsub" && req.method === "POST") {
      const body = await readJson(req);
      const r = await hub(env).unsubscribe(body && body.endpoint, body && body.token);
      return json(r, r.error === "bad token" ? 403 : 200);
    }
    if (u.pathname === "/push/test" && req.method === "POST") {
      const body = await readJson(req);
      const r = await hub(env).test(body && body.endpoint, body && body.token);
      return json(r, r.ok ? 200 : r.error === "not subscribed" ? 404 : r.error === "bad token" ? 403 : r.error === "too soon" ? 429 : 502);
    }
    // תיבת תגובות: נשמר בשרת, ורק המנהל קורא
    if (u.pathname === "/feedback" && req.method === "POST") {
      const body = await readJson(req);
      const text = cleanText(body && body.text);
      if (!text) return json({ error: "empty" }, 400);
      const r = await hub(env).feedback(await hashIp(req.headers.get("CF-Connecting-IP")), text, body.lang);
      return json(r, r.ok ? 200 : 429);
    }
    // דף המנהל: הסיסמה ADMIN_KEY מוגדרת ב-Cloudflare בלבד, אף פעם לא בקוד
    if (u.pathname.startsWith("/admin/")) {
      if (!env.ADMIN_KEY) return json({ error: "not configured" }, 503);
      // אחרי 5 ניסיונות שגויים בשעה הכתובת נעולה, גם לסיסמה הנכונה, כדי שאי אפשר יהיה לנחש בלי סוף
      const key = (req.headers.get("Authorization") || "").replace(/^Bearer /, "");
      const who = await hashIp(req.headers.get("CF-Connecting-IP"));
      const auth = await hub(env).adminAuth(who, key, env.ADMIN_KEY);
      if (auth === "blocked") return json({ error: "too many" }, 429);
      if (auth !== "ok") return json({ error: "wrong key" }, 401);
      if (u.pathname === "/admin/notes" && req.method === "GET") return json(await hub(env).notes(), 200, { "Cache-Control": "no-store" });
      if (u.pathname === "/admin/delete" && req.method === "POST") {
        const body = await readJson(req);
        return json({ ok: await hub(env).dropNote(body && body.id, who) }, 200, { "Cache-Control": "no-store" });
      }
      return json({ error: "not found" }, 404);
    }
    if (u.pathname === "/planes") {
      if (!rateAllow("planes:" + (req.headers.get("CF-Connecting-IP") || "?"), 120)) return json({ error: "too many requests" }, 429, { "Retry-After": "60" });
      const la = Number(u.searchParams.get("lat")), lo = Number(u.searchParams.get("lon"));
      if (!u.searchParams.get("lat") || !u.searchParams.get("lon") || !Number.isFinite(la) || !Number.isFinite(lo) || Math.abs(la) > 90 || Math.abs(lo) > 180)
        return json({ error: "lat and lon are required" }, 400);
      const data = await planes(la.toFixed(2), lo.toFixed(2));
      if (!data.sources.length) return json({ error: "no source", failed: data.failed }, 502);
      return json(data, 200, { "Cache-Control": "public, max-age=5" });
    }
    if (u.pathname === "/health") return json({ ok: true, service: "sky-above" }, 200, { "Cache-Control": "no-store" });
    if (u.pathname === "/" || u.pathname === "/api") return json({ ok: true, name: "sky-above-api" });
    return json({ error: "not found" }, 404);
  },
  async scheduled(event, env, ctx) {
    ctx.waitUntil(hub(env).check(env.PLANES_API).then(r => console.log(JSON.stringify({ event: "check", ...r })), e => console.log(JSON.stringify({ event: "check-failed", error: String(e) }))));
  }
};
