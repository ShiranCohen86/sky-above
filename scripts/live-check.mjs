#!/usr/bin/env node
// בדיקה חיה של השירות בייצור (ביקורת P1-OBS-1): רצה מ-GitHub Actions, מתוזמנת לכל שעה ובפועל מאחרת לכמה שעות.
// נכשלת (exit 1) כשהאפליקציה לא עולה, כש-/api/planes לא מחזיר נתונים (כמו תקלת
// "אין נתונים" של 2.44.0), או כש-/health מדווח שהשרת לא תקין. ריצה אדומה = מייל
// מ-GitHub לבעל המאגר. כל בדיקה מנסה שוב פעם אחת אחרי 30 שניות, כדי שתקלה רגעית
// אחת ברשת לא תשלח התראת שווא.
// שימוש: node scripts/live-check.mjs [--base=https://...] [--no-retry]
const arg = name => (process.argv.find(a => a.startsWith(`--${name}=`)) || "").split("=").slice(1).join("=");
const BASE = (arg("base") || process.env.LIVE_BASE || "https://sky-above.shiranc86.workers.dev").replace(/\/+$/, "");
const RETRY = !process.argv.includes("--no-retry");
// תל אביב: תמיד יש שם מטוסים או לפחות תשובה תקינה מהמקור
const LAT = 32.08, LON = 34.78;
const UA = "sky-above-live-check (github actions)";

export async function fetchJson(url, fetcher = fetch, timeoutMs = 20000) {
  const ac = new AbortController(), t = setTimeout(() => ac.abort(), timeoutMs);
  try {
    const r = await fetcher(url, { headers: { "User-Agent": UA, Accept: "application/json" }, signal: ac.signal });
    let body = null;
    try { body = await r.json(); } catch { body = null; }
    return { status: r.status, body };
  } finally { clearTimeout(t); }
}

// כל בדיקה מחזירה null כשתקין, או מחרוזת שמסבירה מה שבור
export const checks = {
  async app(base, fetcher) {
    const ac = new AbortController(), t = setTimeout(() => ac.abort(), 20000);
    try {
      const r = await fetcher(base + "/", { headers: { "User-Agent": UA }, signal: ac.signal });
      const html = await r.text();
      if (r.status !== 200) return `app: status ${r.status}`;
      if (!/<script[^>]+app\.js/.test(html)) return "app: index.html without app.js";
      return null;
    } finally { clearTimeout(t); }
  },
  async planes(base, fetcher) {
    const { status, body } = await fetchJson(`${base}/api/planes?lat=${LAT}&lon=${LON}`, fetcher);
    if (status !== 200) return `planes: status ${status}${body && body.error ? " (" + body.error + ")" : ""}`;
    if (!body || !Array.isArray(body.ac)) return "planes: answer without an ac list";
    if (!Array.isArray(body.sources) || !body.sources.length) return "planes: answer without a source";
    if (body.stale) return "planes: only stale data (source refused or failed)";
    return null;
  },
  // אדום רק כשהשרת לא עובד באמת: אין תשובה, ה-cron לא רץ 5 דקות, הסריקה עצרה, או מפתח הפוש שלנו שבור.
  // מצבים מתמשכים שאינם תקלה (כל המנויים מושהים, דחיות פוש אצל מיעוט) הם אזהרה בסיכום הריצה, לא מייל כל שעה
  async health(base, fetcher) {
    const { status, body } = await fetchJson(base + "/health", fetcher);
    if (status === 429) return null; // הגבלת קצב של /health עצמו, לא תקלה בשירות
    if (!body || typeof body.ok !== "boolean") return `health: status ${status}, no ok field`;
    // SA-SEC-04: /health ציבורי מחזיר ok בלבד; הפירוט ב-/admin/health.
    // ok=false כבר מכסה cron מת, סריקה עצורה ומפתח פוש שבור (healthOf).
    if ("lastRunAgeSec" in body && (body.lastRunAgeSec == null || body.lastRunAgeSec > 300)) return `health: cron not running (last run ${body.lastRunAgeSec ?? "never"} s ago)`;
    if (body.scanState === "stopped") return "health: scan stopped (sources failing and budget spent)";
    if (body.pushState === "auth-fault") return "health: our push key is rejected (auth-fault)";
    if (body.via?.fiPath === "down") return "health: adsb.fi unreachable directly and through the Vercel fallback (only the small adsb.lol rescue works)";
    // הציבורי מסמן fault לתקלה אמיתית (cron, סריקה עצורה, מפתח פוש, adsb.fi למטה): אדום. ok:false+degraded בלי fault = מושהה/מואט: אזהרה.
    // שרת ישן בלי השדה fault: ok:false נשאר אדום, כדי שתקלה לא תוסתר (סקירה 23.12, ממצא 1)
    if (body.fault) return "health: real fault: cron, stopped scan, push key or adsb.fi down (details in /admin/health)";
    if (!body.ok && body.degraded && "fault" in body) return { warn: "degraded (details in /admin/health)" };
    if (!body.ok) return "health: service not ok (details in /admin/health)";
    if (body.degraded) return { warn: `${body.pushState || "degraded"} / scan ${body.scanState || "?"}` };
    if (body.via?.fiPath === "fallback-only") return { warn: "all data today came through the Vercel fallback" };
    return null;
  }
};

export async function runChecks(base = BASE, { fetcher = fetch, retry = RETRY, wait = ms => new Promise(r => setTimeout(r, ms)) } = {}) {
  const results = {};
  for (const [name, fn] of Object.entries(checks)) {
    let err;
    try { err = await fn(base, fetcher); } catch (e) { err = `${name}: ${e.name === "AbortError" ? "timeout" : e.message}`; }
    if (typeof err === "string" && retry) {
      await wait(30000);
      try { err = await fn(base, fetcher); } catch (e) { err = `${name}: ${e.name === "AbortError" ? "timeout" : e.message}`; }
    }
    results[name] = err;
  }
  return results;
}

// תוצאה: null = תקין, מחרוזת = תקלה (הריצה נכשלת), { warn } = אזהרה בסיכום בלבד
export const isFail = v => typeof v === "string";
export function summarize(results) {
  return Object.entries(results).map(([k, v]) => `- ${isFail(v) ? "❌" : v ? "⚠️" : "✅"} ${k}${isFail(v) ? ": " + v : v ? ": " + v.warn : ""}`).join("\n");
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const results = await runChecks();
  const bad = Object.values(results).filter(isFail);
  const summary = `## Live check ${new Date().toISOString()}\n\n${BASE}\n\n${summarize(results)}\n`;
  console.log(summary);
  for (const v of Object.values(results)) if (v && !isFail(v)) console.log(`::warning::${v.warn}`);
  if (process.env.GITHUB_STEP_SUMMARY) {
    const { appendFileSync } = await import("node:fs");
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary);
  }
  process.exit(bad.length ? 1 : 0);
}
