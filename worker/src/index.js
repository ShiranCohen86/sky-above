// השמיים מעלינו ב-Cloudflare: קבצי האפליקציה, ה-API של נתוני הטיסות (/api/*, lib/api.mjs),
// הרשמה להתראות פוש, ובדיקה של השמיים כל דקה. הכול באותו Worker ובאותו origin.

import { DurableObject } from "cloudflare:workers";
import { vapid, upsert, remove, run, tidy, dropQueued, HELD, busyOf, queueTest, flushTests, nextDue, metrics, healthOf, FAIL_ALERT_RUNS, backup, restore, restorePre, RESTORE_MAX, stats, welcome, muteHex, noteShown, adminTest, setMaxSubs, maxSubsNow, callBudgetFor, sourceDailyFor, sourceDownNotice, goOn } from "../../lib/pushhub.mjs";
import { handleApi, limitOf } from "../../lib/api.mjs";
import { spendGlobal, budgetNotice } from "../../lib/budget.mjs";
import { planesCached } from "../../lib/flights.mjs";
import { onePull, oneCopy, covers, near, outGate, scanNote } from "../../lib/onepull.mjs";
import { watchFly } from "../../lib/flyfail.mjs";
import { begin, store, report, tick } from "../../lib/srccompare.mjs";
import { fieldTally, withFields } from "../../lib/fieldcount.mjs";
import { route } from "../../lib/route.mjs";
import { tlvBoard } from "../../lib/tlv.mjs";
import { groupNew, groupScore, groupView, groupLeave } from "../../lib/groups.mjs";
import { NOTES_PER_HOUR, cleanText, allowed, adminAttempt, auditLog, listAudit, auditUsersLog, listUsersAudit, saveNote, dayRoom, listNotes, deleteNote, markFixed, unmarkFixed, groupNotes, fixedOf, hashIp, sameKey, VIEWS } from "../../lib/feedback.mjs";
import { requestMeta, adminUsers } from "../../lib/adminusers.mjs";
import { forgetCard, pruneCards, people } from "../../lib/insights.mjs";
import { errorBatch } from "../../lib/errbatch.mjs";
import { refreshTle, tleDue, tleTurn, tleDone, tleResume } from "../../lib/tle.mjs";
import { opsSettings, forgetOps, saveOps, tellAdmin, eveningDigest, incident, flushIncidents, pruneOps, overview, liveMetrics } from "../../lib/adminops.mjs";
import { challenge, addPasskey, dropPasskeys, loginPasskey, isSession, sessionOk, endSession } from "../../lib/passkey.mjs";
import { corsHeaders, writeAllowed } from "../../lib/cors.mjs";
import { allow, clientIp, ipKey } from "../../lib/ratelimit.mjs";
import { addUsage, flushUsage, dailyUsageReport, usageView, hideHint } from "../../lib/usage.mjs";
import { meterCtx, edgeMeter, addLimits, limitNotice, unsent } from "../../lib/cflimits.mjs";
import { enqueue, worthTriage, processQueue, addAdminSub, removeAdminSub, hasAdminSub, notifyAdmins } from "../../lib/triage.mjs";
import { sendPush } from "../../lib/webpush.mjs";
import Anthropic from "@anthropic-ai/sdk";
import { captureSentry, captureBrowser, workerCapOk, sentryOn, sentryDiag } from "../../lib/sentry.mjs";
import { clarityConfig } from "../../lib/clarity.mjs";
import { offList, oneOn, srcOff, useOff } from "../../lib/licensed.mjs";
import { mapConfig } from "../../lib/mapconfig.mjs";
import { addTiles, tileState, tileLimits, tileMode, tileNotice, tileFix, readReport, MAX_IP_DAY } from "../../lib/tilequota.mjs";
import { logoIcon } from "../../lib/logo-icons.mjs";

const json = (req, body, status = 200, extra = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...corsHeaders(req), ...extra } });

// מקום אחד ששומר את כל המנויים ואת מפתחות ה-VAPID
export class Hub extends DurableObject {
  constructor(ctx, env) { super(ctx, env); useOff(env); setMaxSubs(env?.MAX_SUBS); const m = meterCtx(ctx); this.ctx = m.ctx; this.meter = m.meter; }
  async key() { return (await vapid(this.ctx.storage)).publicKey; }
  // מכשיר חדש מקבל מיד התראת "ההתראות פעילות". מינוי מזויף נדחה כבר בשליחה הזו
  async subscribe(body, who, meta) { return upsert(this.ctx.storage, body, Date.now(), who, welcome(this.ctx.storage, sendPush), meta, !(await opsSettings(this.ctx.storage)).newSubs); }
  async unsubscribe(endpoint, token, who, at) { return remove(this.ctx.storage, endpoint, token, Date.now(), who, at); }
  async shown(endpoint, token, n) { return noteShown(this.ctx.storage, endpoint, token, n); }
  async mute(endpoint, token, hex, off) { return muteHex(this.ctx.storage, endpoint, token, hex, Date.now(), off === true); }
  async busy(endpoint, token) { return busyOf(this.ctx.storage, endpoint, token); }
  async test(endpoint, token) {
    const r = await queueTest(this.ctx.storage, endpoint, Date.now(), undefined, token);
    if (r.ok) { const cur = await this.ctx.storage.getAlarm(); if (cur == null || cur > r.at) await this.ctx.storage.setAlarm(r.at); }
    return r;
  }
  async feedback(who, text, lang) {
    if (!(await opsSettings(this.ctx.storage)).feedbackOpen) return { error: "closed" };
    if (!(await allowed(this.ctx.storage, who))) return { error: "too many" };
    if (!(await allowed(this.ctx.storage, "all-notes", Date.now(), NOTES_PER_HOUR))) return { error: "too many" };
    if (!(await dayRoom(this.ctx.storage))) return { error: "too many" };
    const id = await saveNote(this.ctx.storage, text, lang);
    // הבדיקה האוטומטית וההתראה למנהל רצות מיד אחרי השמירה, ב-alarm, בלי לעכב את המשתמש
    if (worthTriage(text)) await this.wake(await enqueue(this.ctx.storage, id)); // ספאם/קצר לא שורף AI (סריקת עומק 52)
    return { ok: true, id };
  }
  async fixedOf(ids) { return fixedOf(this.ctx.storage, ids); }
  // קבוצה שלמה = שורה אחת ביומן, כדי שסימון של הרבה תגובות לא ידחוק ראיות אחרות
  async markFixed(ids, ver, who) { let n = 0; for (const id of ids) if (await markFixed(this.ctx.storage, id, ver)) n++; if (n) await auditUsersLog(this.ctx.storage, who, Date.now(), "fixed"); return n > 0 && n === ids.length; }
  async unmarkFixed(id, who) { const ok = await unmarkFixed(this.ctx.storage, id); if (ok) await auditUsersLog(this.ctx.storage, who, Date.now(), "unfixed"); return ok; }
  async forget(id) { return forgetCard(this.ctx.storage, id); }
  async groupNew(who) { return groupNew(this.ctx.storage, Date.now(), who); }
  async groupScore(b) { return groupScore(this.ctx.storage, b.id, b.mid, b.name, b.scores); }
  async groupView(b) { return groupView(this.ctx.storage, b.id, b.mid); }
  async groupLeave(b) { return groupLeave(this.ctx.storage, b.id, b.mid); }
  async wake(at) {
    const cur = await this.ctx.storage.getAlarm();
    if (cur == null || cur > at) await this.ctx.storage.setAlarm(at);
  }
  // Claude בודק תגובות רק כשהמפתח ANTHROPIC_API_KEY מוגדר ב-Cloudflare. בלי מפתח המנהל מקבל רק את התגובה עצמה
  ask() {
    const apiKey = this.env && this.env.ANTHROPIC_API_KEY;
    if (!apiKey) return null;
    const client = new Anthropic({ apiKey, maxRetries: 1 });
    return params => client.beta.messages.create(params);
  }
  async adminPushOn(sub) {
    const r = await addAdminSub(this.ctx.storage, sub);
    if (r.ok) await notifyAdmins(this.ctx.storage, { hex: "", url: "admin.html", tag: "fb-on", title: "🔔 התראות על תגובות פעילות", body: "מעכשיו כל תגובה חדשה תגיע לכאן, עם ההחלטה אם צריך תיקון." }, sendPush, await vapid(this.ctx.storage));
    return r;
  }
  async adminPushOff(endpoint) { return removeAdminSub(this.ctx.storage, endpoint); }
  async adminPushState(endpoint) { return { on: await hasAdminSub(this.ctx.storage, endpoint) }; }
  // מעקב שימוש לשיפור (57): מנות מהאפליקציה, דוח יומי ותצוגה למנהל
  // נתוני שימוש נצברים בזיכרון ונכתבים לכל היותר פעם ב-5 דקות (מכסת הכתיבות של החשבון החינמי)
  async usage(batch) { this.ugMem ||= {}; return addUsage(this.ctx.storage, batch, Date.now(), this.ugMem); }
  async usageView(who) { await this.auditRead(who, "usage"); if (this.ugMem) await flushUsage(this.ctx.storage, this.ugMem, Date.now(), true); return usageView(this.ctx.storage); }
  // קריאת נתוני מנהל נרשמת ביומן (ממצא 14: notes נקרא בלי רישום), פעם בשעה
  // לאותה כתובת+פעולה (המסך מתרענן לבד), כדי לא לדחוק ראיות מהיומן
  async auditRead(who, action) {
    if (!who) return;
    const last = (await listUsersAudit(this.ctx.storage)).find(e => e.action === action && e.who === who);
    if (!(last && Date.now() - last.at < 3600000))
      await auditUsersLog(this.ctx.storage, who, Date.now(), action);
  }
  // ---- מסך הניהול החדש (2.49) ----
  tell(kind, payload) { return vapid(this.ctx.storage).then(v => tellAdmin(this.ctx.storage, kind, payload, sendPush, v)); }
  async incident(type, detail) { return incident(this.ctx.storage, type, detail); } // בזמן פריסה Worker ישן עדיין קורא לזה
  // שורה שלא נכתבה נשארת בזיכרון כאן, ולכן לא מחזירים שגיאה: ה-Worker היה שולח וסופר אותה שוב
  async incidents(type, batch) { for (const [detail, n] of (Array.isArray(batch) ? batch : []).slice(0, 50)) await incident(this.ctx.storage, type, detail, Date.now(), n).catch(() => {}); }
  async overview(who) {
    await this.auditRead(who, "overview");
    const env = this.env || {};
    return overview(this.ctx.storage, { daily: sourceDailyFor(env.ADSB_LOL_API_KEY, env.SOURCE_DAILY), ai: !!env.ANTHROPIC_API_KEY, paid: env.CF_PLAN === "paid", limits: tileLimits(env), weatherDay: limitOf(env, "WEATHER_DAY", 8000) }).then(v => ({ ...v, sources: offList(env) }));
  }
  async actions(ok, who, action) { if (ok) await auditUsersLog(this.ctx.storage, who, Date.now(), action); return ok; }
  async saveOps(patch, who) { const r = await saveOps(this.ctx.storage, patch); if (r.changed?.includes("switch:pushOn:off")) await dropQueued(this.ctx.storage); for (const c of r.changed || []) await auditUsersLog(this.ctx.storage, who, Date.now(), c); return r; }
  async adminTest(id, who) { const r = await adminTest(this.ctx.storage, id); if (r.ok) await auditUsersLog(this.ctx.storage, who, Date.now(), "test-push:" + id); return r; }
  async hideHint(b, who) { return this.actions(await hideHint(this.ctx.storage, b && b.key, b && b.how, b && b.ver), who, "hint:" + (b && b.how)); }
  async challenge(kind) { return challenge(this.ctx.storage, kind); }
  async passkeyAdd(b, origin, who) { const r = await addPasskey(this.ctx.storage, b || {}, origin, this.env.ADMIN_KEY); if (r.ok) await auditUsersLog(this.ctx.storage, who, Date.now(), "passkey-add"); return r; }
  async passkeyDrop(who) { await auditUsersLog(this.ctx.storage, who, Date.now(), "passkey-drop"); return dropPasskeys(this.ctx.storage); }
  // כניסה בטביעת אצבע עוברת באותה נעילת ניחושים כמו הסיסמה
  async passkeyLogin(who, b, origin) {
    return this.ctx.blockConcurrencyWhile(async () => {
      const token = await loginPasskey(this.ctx.storage, b || {}, origin, this.env.ADMIN_KEY);
      if (token === "expired") return { error: token }; // רק הזמן עבר: זה לא ניחוש
      const r = await adminAttempt(this.ctx.storage, who, !!token);
      if (r !== "ok" && token) await endSession(this.ctx.storage, token);
      return r === "ok" ? { ok: true, token } : { error: r };
    });
  }
  async logout(token) { return endSession(this.ctx.storage, token); }
  async notes(who) {
    await this.auditRead(who, "notes");
    // כניסות מוצלחות נשמרות ביומן נפרד; מוצגות כאן יחד עם הכשלונות, לפי זמן
    const logins = await listUsersAudit(this.ctx.storage);
    const audit = [...await listAudit(this.ctx.storage), ...logins].sort((a, b) => b.at - a.at).filter((e, i, all) => !VIEWS.has(e.action) || all.slice(0, i).filter(x => VIEWS.has(x.action)).length < 20).slice(0, 80).map(({ who: w, ...e }) => ({ ...e, me: w === who }));
    return { notes: groupNotes(await listNotes(this.ctx.storage)), audit, stats: await stats(this.ctx.storage) };
  }
  // מסך משתמשים: גישה נרשמת ביומן הביקורת (פעם בשעה לאותה כתובת, כדי לא לדחוק ראיות כשל)
  async users(who) {
    await this.auditRead(who, "users");
    const u = await adminUsers(this.ctx.storage);
    return { ...u, ...people(u.users) };
  }
  async backup(who) { await auditLog(this.ctx.storage, who, true, "backup"); return backup(this.ctx.storage); }
  async backupDone(who) { await this.ctx.storage.put("ops:backupAt", Date.now()); return { ok: true }; }
  async restore(data, who) { const r = await restore(this.ctx.storage, data); forgetOps(this.ctx.storage); await auditLog(this.ctx.storage, who, !!r.ok, "restore"); return r; }
  async restorePre(who) { const r = await restorePre(this.ctx.storage); forgetOps(this.ctx.storage); await auditLog(this.ctx.storage, who, !!r.ok, "restore-pre"); return r; }
  async dropNote(id, who) {
    const ok = await deleteNote(this.ctx.storage, id);
    if (ok) await auditLog(this.ctx.storage, who, true, "delete-note");
    return ok;
  }
  // בדיקת סיסמה ונעילת ניחושים בפעולה אחת שלא מופרעת, גם לניחושים במקביל
  async adminAuth(who, key, expected) {
    // אסימון זמני מכניסה בטביעת אצבע: אקראי ב-256 ביט, אז אסימון שפג לא נספר כניחוש ולא נועל את המנהל
    if (isSession(key)) return await sessionOk(this.ctx.storage, key, expected) ? "ok" : "wrong";
    return this.ctx.blockConcurrencyWhile(async () =>
      adminAttempt(this.ctx.storage, who, await sameKey(key, expected)));
  }
  async alarm() {
    this.meter.hub++;
    // המנהל עצר את ההתראות: סריקת המשך והתראות שבתור נמחקות ולא נשלחות
    if (!(await opsSettings(this.ctx.storage)).pushOn) await dropQueued(this.ctx.storage);
    // המשך של סריקה שנעצרה בתקציב הקריאות: קריאה חדשה מקבלת תקציב חדש. עד 4 המשכים באותה דקה
    // הקריאה הזו מוקדשת לסריקה, ושאר העבודה (התראות מתוזמנות, בדיקת תגובות) רצה בקריאה הבאה עם תקציב משלה
    const more = await this.ctx.storage.get("scanMore");
    // שלב שהגיע זמנו ("בעוד דקה", "מעליך") לא מחכה לסוף השרשרת: פעם אחת הוא קודם להמשך
    const due = more && !more.gave ? await nextDue(this.ctx.storage) : null, stage = due != null && due <= Date.now();
    if (stage) await this.ctx.storage.put("scanMore", { ...more, gave: true });
    if (!stage && more && typeof more === "object" && !(more.due > Date.now())) {
      await this.ctx.storage.delete("scanMore");
      if (Date.now() - (more.at || 0) < 50000) {
        const r = await this.scan({ cont: true }).catch(() => null);
        // cron שדולג כי ההמשך רץ: השרשרת מקבלת את הדקה החדשה, אחרת מי שמחכה נשאר עד ה-cron הבא
        const late = (this.skipped || 0) > more.at, at = late ? this.skipped : more.at, n = late ? 0 : more.n || 0;
        if (goOn(r, n)) await this.ctx.storage.put("scanMore", { at, n: n + 1, due: Date.now() + 1000 });
      }
      await this.ctx.storage.setAlarm(Date.now() + 1000);
      return;
    }
    let next = await flushTests(this.ctx.storage);
    const t = await processQueue(this.ctx.storage, { ask: (await opsSettings(this.ctx.storage)).aiCheck ? this.ask() : null, send: sendPush, keys: await vapid(this.ctx.storage), tell: (_s, p) => this.tell("feedback", p) });
    if (t != null) next = next == null ? t : Math.min(next, t);
    const m2 = await this.ctx.storage.get("scanMore");
    if (m2 && Number.isFinite(m2.due)) next = next == null ? m2.due : Math.min(next, m2.due);
    if (next != null) await this.ctx.storage.setAlarm(next);
  }
  async health() { const m = await liveMetrics(this.ctx.storage); return (await opsSettings(this.ctx.storage)).pushOn ? m : { ...m, paused: true }; }
  // תקציב גלובלי לקריאות upstream יקרות (ממצאים 7/13/17)
  async spend(entries) { return spendGlobal(this.ctx.storage, entries, Date.now(), x => { this.ctx.waitUntil(this.tell("quota", budgetNotice(x)).catch(() => 0)); }); } // ההודעה לא מעכבת את התשובה
  // השוואת מקורות (MKT-10): סכומים בלבד, שבוע אחד
  async cmpBegin(id) { return begin(this.ctx.storage, id, e => this.spend(e), Date.now(), limitOf(this.env, "FLYITALY_DAY", 8000)); }
  async cmpStore(id, s) { return store(this.ctx.storage, id, s); }
  async cmpReport() { return report(this.ctx.storage); }
  // האם קוד החירום מגיע (SRC-fly-fields): אותן משיכות, סכומים בלבד
  async fieldsAdd(s) { return (this.fields ||= fieldTally(this.ctx.storage)).add(s); }
  async fieldsReport() { return (this.fields ||= fieldTally(this.ctx.storage)).report(); }
  // המסלול האחרון של תחנת החלל שהצליח (MKT-08)
  async tleGet() { return (await this.ctx.storage.get("tle")) || null; }
  async tlePut(v) { await this.ctx.storage.put("tle", v); }
  async tleTurn() { return tleTurn(this.ctx.storage); }
  async tleDone(code, stop) { await tleDone(this.ctx.storage, code, stop); }
  // מכסת האריחים: סכומים בלבד. ההודעה למנהל יוצאת פעם אחת לכל סף
  async tilesAdd(counts) {
    const { state, crossed } = await addTiles(this.ctx.storage, counts, tileLimits(this.env));
    for (const c of crossed) await this.tell("quota", tileNotice(c)).catch(() => 0);
    return tileMode(state);
  }
  async tilesFix(b, who) { const ok = await tileFix(this.ctx.storage, b?.k, b?.n, tileLimits(this.env)); return ok ? this.actions({ ok }, who, "tiles-fix") : { error: "bad request" }; }
  async tilesMode() { return tileMode(await tileState(this.ctx.storage, tileLimits(this.env))); }
  // שימוש מול המגבלות של Cloudflare. שגיאת מגבלה נשלחת ישירות, כי ייתכן שאי אפשר לשמור כלום לסיכום הערב
  async limitsAdd(c) {
    if (this.env?.CF_PLAN === "paid") return;
    for (const x of await addLimits(this.ctx.storage, this.meter, c || {})) {
      console.log(JSON.stringify({ event: "cf-limit", ...x }));
      if (!x.err) await this.tell("quota", limitNotice(x)).catch(() => 0);
      else try {
        if ((await opsSettings(this.ctx.storage)).notify.quota === "off") continue;
        const sent = await notifyAdmins(this.ctx.storage, limitNotice(x), sendPush, await vapid(this.ctx.storage));
        if (!sent && (await this.ctx.storage.list({ prefix: "adminsub:" })).size) await unsent(this.ctx.storage, this.meter, x.err); // יש מכשיר אבל השליחה נכשלה: מנסים שוב בדיווח הבא
      } catch { await unsent(this.ctx.storage, this.meter, x.err); }
    }
  }
  async tleOn(who) { return this.actions(await tleResume(this.ctx.storage), who, "tle-on"); }
  async check() {
    if ((await opsSettings(this.ctx.storage)).pushOn) await flushTests(this.ctx.storage).catch(() => {}); // שלבים שהגיע זמנם, בלי לעקוף מתג כיבוי
    await flushIncidents(this.ctx.storage).catch(() => {}); // לפני הסריקה, כי היא יכולה לזרוק
    // המנהל עצר את ההתראות: לא סורקים ולא שולחים. שאר עבודת הדקה (דוחות, סיכום ערב) ממשיכה
    const res = (await opsSettings(this.ctx.storage)).pushOn ? await this.scan().catch(async e => { await incident(this.ctx.storage, "scan_failed", e?.name || "Error").catch(() => {}); throw e; }) : { paused: true };
    if (res.paused) { await dropQueued(this.ctx.storage); await tidy(this.ctx.storage).catch(() => null); } // הניקוי שהבטחנו בדף הפרטיות ממשיך גם בזמן עצירה
    if (oneOn(this.env)) console.log(JSON.stringify({ event: "one-pull", ...this.onePull().stats() }));
    if (res.authFault) await incident(this.ctx.storage, "push_auth");
    if (res.pushErr?.bad) await incident(this.ctx.storage, "push_rejected");
    if (res.failStreak >= 3) await incident(this.ctx.storage, "source_down");
    if (res.live > 0 && res.scanState === "stopped") await incident(this.ctx.storage, "scan_stopped");
    if (res && res.authFault && Date.now() - ((await this.ctx.storage.get("authAlertAt")) || 0) > 3600000) {
      await this.ctx.storage.put("authAlertAt", Date.now());
      await this.tell("fault", { hex: "", url: "admin.html", tag: "push-auth", title: "⚠️ שליחת ההתראות נכשלת", body: "שירות הפוש דחה את כל השליחות (מפתח/הרשאה). המנויים מושהים ל-10 דקות ואז ננסה שוב." }).catch(() => 0);
    }
    if (res && res.failStreak === FAIL_ALERT_RUNS) {
      await this.tell("fault", { hex: "", url: "admin.html", tag: "src-down", title: "⚠️ השרת לא מצליח להביא מטוסים", body: `כבר 10 דקות כל המשיכות ממקורות הטיסות נכשלות, ולכן לא נשלחות התראות. כדאי לבדוק את מקורות הטיסות${oneOn(this.env) ? "" : " (המקור הראשי ו-adsb.lol)"}.` }).catch(() => 0);
    }
    // SCAN-39: אחרי אותן 10 דקות גם המנויים שומעים. עד 20 שליחות בדקה, ולא מעבר למה שנשאר להפעלה (50 קריאות חוץ)
    let told = 0;
    if (res && res.failStreak >= FAIL_ALERT_RUNS && res.fetchFail > 0) await sourceDownNotice(this.ctx.storage, sendPush, await vapid(this.ctx.storage), Date.now(), () => told++ < Math.min(20, 45 - (res.calls || 0))).catch(e => console.log(JSON.stringify({ event: "src-down-notice-failed", error: String(e?.name || "Error") })));
    // סריקה מואטת/עצרה בגלל מכסת המקורות: הודעה כנה אחת ביום לכל מצב למנהל,
    // כדי שזה לא יקרה בשקט וכדי שעצירה לא תוסתר מאחורי "הואטה"
    const day = new Date().toISOString().slice(0, 10);
    if (res && res.live > 0 && res.scanState === "stopped" && (await this.ctx.storage.get("capStopAlertDay")) !== day) {
      await this.ctx.storage.put("capStopAlertDay", day);
      await this.tell("quota", { hex: "", url: "admin.html", tag: "source-cap", ...(oneOn(this.env) ? scanNote(res) : { title: "⛔ הסריקה עצרה: אין נתוני טיסות", body: `המקור הראשי נכשל לכל האזורים וגם תקציב adsb.lol היומי נגמר (${res.sourceUsed ?? "?"}/${res.sourceDaily ?? "?"} קריאות lol), ולכן לא נשלחות התראות חדשות עד שהמקור הראשי יחזור או שהתקציב יתחדש בחצות UTC. מפתח adsb.lol מכפיל את התקציב.` }) }).catch(() => 0);
    } else if (res && res.live > 0 && res.scanState === "slowed" && (await this.ctx.storage.get("capAlertDay")) !== day) {
      await this.ctx.storage.put("capAlertDay", day);
      await this.tell("quota", { hex: "", url: "admin.html", tag: "source-cap", ...(oneOn(this.env) ? scanNote(res) : { title: "⚠️ חלק מהאזורים פספסו סריקה", body: `המקור הראשי נכשל לחלק מהאזורים והחילוץ מ-adsb.lol מתוקצב (סלוט כל כ-${res.slotIntervalMin ?? "?"} דקות), אז התראות עלולות להתאחר. המקור הראשי ממשיך כל דקה לכל אזור. תקציב lol היום: ${res.sourceUsed ?? "?"}/${res.sourceDaily ?? "?"} קריאות.` }) }).catch(() => 0);
    }
    // סריקה 6, 63: מתקרבים לתקרת המנויים (80%) או בתקרה: הודעה אחת ביום למנהל, אחרת משתמשים חדשים נחסמים בשקט
    if (res && res.quotaWarn && (await this.ctx.storage.get("quotaAlertDay")) !== day) {
      await this.ctx.storage.put("quotaAlertDay", day);
      const full = res.subs >= maxSubsNow();
      await this.tell("quota", { hex: "", url: "admin.html", tag: "push-quota", title: full ? "⛔ תקרת המנויים מלאה" : "👥 מתקרבים לתקרת המנויים", body: `${res.subs} מתוך ${maxSubsNow()} מנויים${full ? ". משתמשים חדשים לא יכולים להפעיל התראות" : ""}. אפשר להעלות את MAX_SUBS ב-Worker (עד 5000).` });
    }
    // דחיות 400 חוזרות: הודעה למנהל פעם ב-6 שעות, לא בשקט (ממצא 1)
    if (res && res.pushErr && res.pushErr.bad > 0 && Date.now() - ((await this.ctx.storage.get("badAlertAt")) || 0) > 6 * 3600000) {
      await this.ctx.storage.put("badAlertAt", Date.now());
      await this.tell("fault", { hex: "", url: "admin.html", tag: "push-bad", title: "⚠️ שירות הפוש דוחה התראות (400)", body: "חלק מההתראות נדחות על ידי שירות הפוש. המנויים מושהים עד 30 דקות לכל היותר (תקרה לדחיית 400) ויירשמו מחדש בפתיחה הבאה אם צריך; /health מראה push-rejected כשרוב השליחות נדחות." }).catch(() => 0);
    }
    // פעם ביום: דוח השימוש של אתמול, עם התראה למנהל כשיש הצעות
    if (this.ugMem) await flushUsage(this.ctx.storage, this.ugMem, Date.now()).catch(() => null);
    await dailyUsageReport(this.ctx.storage, Date.now(), async p => this.tell("usage", p)).catch(() => null);
    await eveningDigest(this.ctx.storage, sendPush, () => vapid(this.ctx.storage)).catch(() => 0);
    const today = new Date().toISOString().slice(0, 10);
    if ((await this.ctx.storage.get("ops:pruned")) !== today) { await this.ctx.storage.put("ops:pruned", today); await pruneOps(this.ctx.storage).catch(() => null); await pruneCards(this.ctx.storage).catch(() => 0); }
    let n = await nextDue(this.ctx.storage);
    if (res && res.more) { const due = Date.now() + 1000; await this.ctx.storage.put("scanMore", { at: Date.now(), n: 0, due }); n = n == null ? due : Math.min(n, due); }
    const cur = await this.ctx.storage.getAlarm();
    if (n != null && (cur == null || cur > n)) await this.ctx.storage.setAlarm(n);
    return res;
  }
  // משיכה אחת לכל הארץ (MKT-11). נקרא רק כש-PLANES_ONE דלוק
  onePull() { return this.pull1 ||= onePull({ key: this.env.FLYITALYADSB_API_KEY, spend: e => this.spend(e), day: limitOf(this.env, "FLYITALY_DAY", 8000) }); }
  async planesAll() { return this.onePull().get(); }
  async scan(opts = {}) {
    if (this.scanning) { if (!opts.cont) this.skipped = Date.now(); return { skipped: true }; } // ריצה ארוכה מהדקה לא חופפת את הבאה
    this.scanning = true;
    try { return await this.scanInner(opts); } finally { this.scanning = false; }
  }
  async scanInner(opts = {}) {
    const env = this.env || {};
    const budget = callBudgetFor(env.CALL_BUDGET); // env מאומת: שלם 1-500, אחרת ברירת מחדל (47)
    const daily = sourceDailyFor(env.ADSB_LOL_API_KEY, env.SOURCE_DAILY);
    return run(this.ctx.storage, async (la, lo, want = {}) => {
      // בחירת מקורות מקצה לקצה: fi כל דקה לכל קבוצה, lol רק בסלוט מתוקצב
      // (העשרה/חילוץ), ורק כשהם פתוחים ב-licensed.mjs; מטמון תא של 25
      // שניות משותף ל-API של הלקוח, ופגיעת מטמון לא נספרת שוב.
      const one = oneOn(env);
      const data = one && covers(la, lo) ? near(await this.onePull().get(), la, lo) : await planesCached(la, lo, { sources: want.sources || ["adsb.fi"], fiGapMs: 1100, ...(one ? { fetcher: watchFly(fetch, "other") } : {}),
        key: env.ADSB_LOL_API_KEY || "", flyKey: env.FLYITALYADSB_API_KEY || "",
        flyGate: one ? outGate(e => this.spend(e), limitOf(env, "FLYITALY_DAY", 8000)) : () => this.spend([["fly-min", 1, 20, 60000], ["fly-day", 1, 8000, 86400000]]) });
      if (!data.sources.length || data.stale) { // התראות לעולם לא מנתון stale
        const err = new Error("no source: " + data.failed.join(","));
        err.calls = data.calls || 0; err.fiCalls = data.fiCalls || 0; err.lolCalls = data.lolCalls || 0; err.flyCalls = data.flyCalls || 0;
        throw err;
      }
      // תשובה ממטמון התא (עד 25 שניות): הגיל נוסף למיקום, כדי שהחיזוי יתחיל מהזמן הנכון
      const age = Math.max(0, Math.min(180, Number(data.age) || 0)), ac = data.ac || [];
      const out = age ? ac.map(a => a && typeof a === "object" ? { ...a, seen_pos: (Number(a.seen_pos) || 0) + age } : a) : ac;
      out.calls = data.calls || 0; out.fiCalls = data.fiCalls || 0; out.lolCalls = data.lolCalls || 0; out.flyCalls = data.flyCalls || 0;
      out.sources = data.sources; out.cached = !!data.cached;
      out.via = data.via || "direct"; // ל-health: חלק ה-fallback, בלי הכתובת/המפתח (ממצא 5)
      return out;
    }, async (...a) => (await opsSettings(this.ctx.storage)).pushOn ? sendPush(...a) : HELD, Date.now(), // מתג העצירה נבדק לפני כל שליחה, גם באמצע סריקה
     async call => {
      try { return await route(call); } catch { return null; } // מסלול הוא תוספת, כשל לא עוצר התראה
    }, budget, { ...opts, daily, fly: !!env.FLYITALYADSB_API_KEY && !srcOff("FlyItalyADSB"), fetchBoard: async (dir = "A") => {
      // "אוספים מהשדה" (נחיתות) והתראת המראה (המראות): לוח נתב"ג ישירות מ-data.gov.il
      return (await tlvBoard(dir === "D" ? "D" : "A")).flights;
    } });
  }
}
const reportError = errorBatch();
// מצב המכסה נקרא מה-DO לכל היותר פעם בדקה לכל מופע. אם אי אפשר לקרוא, נשאר המצב האחרון שידוע
let tileMem = { at: 0, v: { off: [], low: false } };
async function tilesNow(env) {
  if (Date.now() - tileMem.at >= 60000) tileMem = { at: Date.now(), v: await Promise.race([hub(env).tilesMode(), new Promise(r => setTimeout(r, 1000, tileMem.v))]).catch(() => tileMem.v) }; // לכל היותר שנייה: המפה לא מחכה לשומר
  return tileMem.v;
}
const tleStore = env => ({ get: () => hub(env).tleGet(), put: v => hub(env).tlePut(v), turn: () => hub(env).tleTurn(), done: (code, stop) => hub(env).tleDone(code, stop) });
const planesCopy = oneCopy();
const edge = edgeMeter(), rawHub = env => env.HUB.get(env.HUB.idFromName("hub"));
const hub = env => edge.stub(rawHub(env));
const sendUse = async env => { if (env.HUB && env.CF_PLAN !== "paid") await edge.send(rawHub(env)); };

async function readJson(req, max = 4000) {
  // תקרת גודל לפני/תוך כדי קריאה, לא אחרי שהגוף כולו בזיכרון (ממצא 38):
  // content-length גדול נדחה מיד, וגוף בלי כותרת נעצר באמצע הקריאה.
  if (Number(req.headers.get("content-length")) > max) return null;
  if (!req.body) return null;
  const reader = req.body.getReader(), chunks = []; let size = 0;
  for (;;) { const { done, value } = await reader.read(); if (done) break;
    size += value.length; if (size > max) { await reader.cancel().catch(() => {}); return null; }
    chunks.push(value); }
  const buf = new Uint8Array(size); let o = 0;
  for (const c of chunks) { buf.set(c, o); o += c.length; }
  try { return JSON.parse(new TextDecoder().decode(buf)); } catch { return null; }
}

export default {
  // ערך מוזר בבקשה (סוג לא צפוי) מחזיר "בקשה שגויה" ולא שגיאת שרת כללית
  async fetch(req, env, ctx) {
    useOff(env); edge.hit();
    if (edge.due(Date.now())) try { ctx?.waitUntil?.(sendUse(env).catch(() => {})); } catch {}
    try { return await this.route(req, env, ctx); }
    catch (e) {
      edge.fail(e);
      console.log(JSON.stringify({ event: "fetch-error", error: String(e?.name || "Error") }));
      try { if (sentryOn(env) && workerCapOk("w:" + (e?.name || "Error"))) ctx?.waitUntil?.(captureSentry(env, e, { path: new URL(req.url).pathname })); } catch {}
      if (!(e instanceof TypeError)) try { reportError(e?.name, batch => hub(env).incidents("server_error", batch), p => ctx?.waitUntil?.(p)); } catch {} // יומן התקלות במסך הניהול
      return json(req, { error: e instanceof TypeError ? "bad request" : "server error" }, e instanceof TypeError ? 400 : 500); }
  },
  async route(req, env, ctx) {
    if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders(req) });
    // כתיבות רק מהאפליקציה הרשמית: preview או אתר זר לא כותבים ל-production
    if (req.method === "POST" && !writeAllowed(req)) return json(req, { error: "origin not allowed" }, 403);
    const u = new URL(req.url);
    // אייקוני הלוגו מוטמעים כ-base64 ומוגשים כאן לפני ה-static assets
    // (run_worker_first ב-wrangler.jsonc) — מגבלת העלאת בינארי, ראו lib/logo-icons.mjs
    const icon = logoIcon(u.pathname, req.method, req.headers.get("if-none-match"));
    if (icon) return icon;
    // מגבלת קצב לפני השרת המשותף (Durable Object): הצפה מכתובת אחת נעצרת כאן ולא עולה בקריאות ובכתיבות שלו
    if (/^\/(push|admin|feedback|usage|visit)\b/.test(u.pathname) && !allow("hub:" + ipKey(clientIp(req)), 40)) return json(req, { error: "too many" }, 429);
    if (u.pathname === "/push/key" && req.method === "GET") return json(req, { key: await hub(env).key() });
    // כתיבות push מוגבלות ל-IP (30/דקה): הצפת כתיבות DO לא שורפת מכסה (ממצא 33).
    // לקוח לגיטימי מסונכרן ב-debounce של 1.5ש׳ ו-retry עם backoff, אז התקרה לא חונקת אותו;
    // IP משותף (NAT) חולק תקרה — המחיר הידוע, החלון מתאפס כל דקה.
    if (req.method === "POST" && u.pathname.startsWith("/push/") && !allow("push-write:" + clientIp(req), 30))
      return json(req, { error: "too many" }, 429, { "Retry-After": "60" });
    if (u.pathname === "/push/sub" && req.method === "POST") {
      const body = await readJson(req);
      if (!body) return json(req, { error: "bad request" }, 400);
      const r = await hub(env).subscribe(body, await hashIp(req.headers.get("CF-Connecting-IP"), env.IP_HASH_SECRET), requestMeta(req));
      return json(req, r, r.error === "too many" ? 429 : r.error === "bad token" ? 403 : r.error === "full" ? 503 : r.error === "push rejected" ? 409 : r.error ? 400 : 200);
    }
    if (u.pathname === "/push/unsub" && req.method === "POST") {
      const body = await readJson(req);
      const r = await hub(env).unsubscribe(body && body.endpoint, body && body.token, await hashIp(req.headers.get("CF-Connecting-IP"), env.IP_HASH_SECRET), body && body.at);
      return json(req, r, r.error === "bad token" ? 403 : r.error ? 429 : 200);
    }
    if (u.pathname === "/push/mute" && req.method === "POST") {
      const body = await readJson(req);
      const r = await hub(env).mute(body && body.endpoint, body && body.token, body && body.hex, body && body.off);
      return json(req, r, r.ok ? 200 : r.error === "not subscribed" ? 404 : r.error === "bad token" ? 403 : 400);
    }
    if (u.pathname === "/push/shown" && req.method === "POST") {
      const body = await readJson(req);
      const r = await hub(env).shown(body && body.endpoint, body && body.token, body && body.n);
      return json(req, r, r.ok ? 200 : r.error === "too soon" ? 429 : r.error === "not subscribed" ? 404 : r.error === "bad token" ? 403 : 400);
    }
    // "מתי הכי עמוס מעליך": נתוני השעות של המנוי, רק עם הטוקן שלו
    if (u.pathname === "/push/busy" && req.method === "POST") {
      const body = await readJson(req);
      const r = await hub(env).busy(body && body.endpoint, body && body.token);
      return json(req, r, r.ok ? 200 : r.error === "not subscribed" ? 404 : 403, { "Cache-Control": "no-store" });
    }
    if (u.pathname === "/push/test" && req.method === "POST") {
      const body = await readJson(req);
      const r = await hub(env).test(body && body.endpoint, body && body.token);
      return json(req, r, r.ok ? 200 : r.error === "not subscribed" ? 404 : r.error === "bad token" ? 403 : r.error === "too soon" ? 429 : 502);
    }
    // תיבת תגובות: נשמר בשרת, ורק המנהל קורא
    if (u.pathname === "/usage" && req.method === "POST") {
      // האפליקציה שולחת מנה כל 5 דקות; כתובת ששולחת הרבה יותר לא ממלאת את הדוח בזבל
      if (!allow("usage:" + ipKey(clientIp(req)), 4, 300000)) return json(req, { error: "too many" }, 429, { "Retry-After": "300" });
      const body = await readJson(req, 16000);
      if (!body) return json(req, { error: "bad request" }, 400);
      const r = await hub(env).usage(body);
      return json(req, r, r.ok ? 200 : 400);
    }
    // כרטיס השימוש האישי הוסר (MKT-13). גרסה ישנה שעוד שולחת מקבלת תשובה רגילה, ושום דבר לא נקרא ולא נשמר
    if (u.pathname === "/visit" && req.method === "POST") return json(req, { ok: true, off: true });
    if (u.pathname === "/visit/forget" && req.method === "POST") {
      const body = await readJson(req), r = await hub(env).forget(body && body.id);
      return json(req, r, r.ok ? 200 : 400);
    }
    if (u.pathname === "/feedback" && req.method === "POST") {
      const body = await readJson(req);
      const text = cleanText(body && body.text);
      if (!text) return json(req, { error: "empty" }, 400);
      const r = await hub(env).feedback(await hashIp(req.headers.get("CF-Connecting-IP"), env.IP_HASH_SECRET), text, body.lang);
      return json(req, r, r.ok ? 200 : r.error === "closed" ? 503 : 429);
    }
    // אתגר בין חברים (184): קבוצה, ניקוד וטבלה. מגבלת קצב לכל כתובת
    if (u.pathname.startsWith("/group/") && req.method === "POST") {
      const kind = u.pathname.slice(7);
      if (!["new", "score", "view", "leave"].includes(kind)) return json(req, { error: "not found" }, 404);
      if (!allow("grp:" + kind + ":" + ipKey(clientIp(req)), kind === "new" ? 3 : 20, kind === "new" ? 3600000 : 300000)) return json(req, { error: "too many" }, 429, { "Retry-After": "300" });
      const body = (await readJson(req)) || {};
      const r = kind === "new" ? await hub(env).groupNew(await hashIp(req.headers.get("CF-Connecting-IP"), env.IP_HASH_SECRET)) : kind === "score" ? await hub(env).groupScore(body) : kind === "leave" ? await hub(env).groupLeave(body) : await hub(env).groupView(body);
      return json(req, r, r.ok ? 200 : r.error === "not found" ? 404 : r.error === "full" ? 409 : r.error === "too many" ? 429 : 400, { "Cache-Control": "no-store" });
    }
    // "תוקן בגרסה X" למי שכתב: רק לפי מזהי התגובות שנשמרו אצלו בטלפון (175)
    if (u.pathname === "/feedback/status" && req.method === "POST") {
      if (!allow("fbst:" + ipKey(clientIp(req)), 10, 300000)) return json(req, { error: "too many" }, 429, { "Retry-After": "300" });
      const body = await readJson(req);
      return json(req, { fixed: await hub(env).fixedOf(body && body.ids) }, 200, { "Cache-Control": "no-store" });
    }
    // דף המנהל: הסיסמה ADMIN_KEY מוגדרת ב-Cloudflare בלבד, אף פעם לא בקוד
    if (u.pathname.startsWith("/admin/")) {
      if (!env.ADMIN_KEY) return json(req, { error: "not configured" }, 503);
      // אחרי 5 ניסיונות שגויים בשעה הכתובת נעולה, גם לסיסמה הנכונה, כדי שאי אפשר יהיה לנחש בלי סוף
      const key = (req.headers.get("Authorization") || "").replace(/^Bearer /, "");
      const who = await hashIp(req.headers.get("CF-Connecting-IP"), env.IP_HASH_SECRET);
      const nc = { "Cache-Control": "no-store" }, origin = req.headers.get("Origin") || "";
      // כניסה בטביעת אצבע: שתי הכתובות היחידות שלא דורשות סיסמה או אסימון
      if (u.pathname === "/admin/passkey/start" && req.method === "POST" && !allow("pk:" + ipKey(clientIp(req)), 20, 300000)) return json(req, { error: "too many" }, 429, { ...nc, "Retry-After": "300" });
      if (u.pathname === "/admin/passkey/start" && req.method === "POST") return json(req, { challenge: await hub(env).challenge("login") }, 200, nc);
      if (u.pathname === "/admin/passkey/login" && req.method === "POST") {
        const r = await hub(env).passkeyLogin(who, await readJson(req, 8000), origin);
        return json(req, r.ok ? { token: r.token } : { error: r.error === "blocked" ? "too many" : r.error === "expired" ? "expired" : "wrong key" }, r.ok ? 200 : r.error === "blocked" ? 429 : r.error === "expired" ? 400 : 401, nc);
      }
      const auth = await hub(env).adminAuth(who, key, env.ADMIN_KEY);
      if (auth === "blocked") return json(req, { error: "too many" }, 429);
      if (auth !== "ok") return json(req, { error: "wrong key" }, 401);
      // גיבוי, שחזור והוספת מכשיר לטביעת אצבע דורשים את הסיסמה עצמה, לא רק אסימון זמני
      if (isSession(key) && /^\/admin\/(backup|restore|passkey)\b/.test(u.pathname)) return json(req, { error: "password" }, 403, nc);
      if (u.pathname === "/admin/overview" && req.method === "GET") return json(req, await hub(env).overview(who), 200, nc);
      if (req.method === "POST" && /^\/admin\/(settings|test-push|tle-on|tiles-fix|hint|unfixed|logout|backup\/done|passkey\/(add-start|add|drop))$/.test(u.pathname)) {
        const b = await readJson(req, 8000), h = hub(env), what = u.pathname.slice(7);
        const r = what === "settings" ? await h.saveOps(b, who) : what === "test-push" ? await h.adminTest(b && b.id, who)
          : what === "tle-on" ? { ok: await h.tleOn(who) } : what === "tiles-fix" ? await h.tilesFix(b, who) : what === "hint" ? { ok: await h.hideHint(b, who) } : what === "unfixed" ? { ok: await h.unmarkFixed(b && b.id, who) } : what === "logout" ? (await h.logout(key), { ok: true })
          : what === "backup/done" ? await h.backupDone(who) : what === "passkey/add-start" ? { ok: true, challenge: await h.challenge("add") } : what === "passkey/add" ? await h.passkeyAdd(b, origin, who) : await h.passkeyDrop(who);
        return json(req, r || { error: "not found" }, !r || r.error === "not found" ? 404 : r.error === "too soon" ? 429 : r.error || r.ok === false ? 400 : 200, nc);
      }
      if (u.pathname === "/admin/health" && req.method === "GET") {
        const m = await hub(env).health().catch(() => null);
        const h = healthOf(m, Date.now(), sourceDailyFor(env.ADSB_LOL_API_KEY, env.SOURCE_DAILY));
        return json(req, { ...h, service: "sky-above", subs: m?.subs ?? null, quotaWarn: !!m?.quotaWarn, ...(m?.paused ? { ok: true, degraded: true, pushState: "paused" } : {}) }, h.ok || m?.paused ? 200 : 503, { "Cache-Control": "no-store" });
      }
      if (u.pathname === "/admin/usage" && req.method === "GET") return json(req, await hub(env).usageView(who), 200, { "Cache-Control": "no-store" });
      if (u.pathname === "/admin/notes" && req.method === "GET") return json(req, { ...(await hub(env).notes(who)), ai: !!env.ANTHROPIC_API_KEY }, 200, { "Cache-Control": "no-store" });
      // משתמשים: אזור גדול, הגדרות, מכשיר ופעילות. רק אחרי אימות מנהל, בלי מטמון
      if (u.pathname === "/admin/users" && req.method === "GET") return json(req, await hub(env).users(who), 200, { "Cache-Control": "no-store" });
      // המכשיר של המנהל נרשם לקבל התראה על כל תגובה חדשה
      if (u.pathname.startsWith("/admin/push/") && req.method === "POST") {
        const body = await readJson(req);
        if (u.pathname === "/admin/push/on") { const r = await hub(env).adminPushOn(body && body.sub); return json(req, r, r.ok ? 200 : r.error === "full" ? 503 : 400, nc); }
        if (u.pathname === "/admin/push/off") return json(req, await hub(env).adminPushOff(body && body.endpoint), 200, nc);
        if (u.pathname === "/admin/push/state") return json(req, await hub(env).adminPushState(body && body.endpoint), 200, nc);
      }
      // גיבוי ושחזור של מפתחות הפוש והמנויים (קובץ שהמנהל שומר אצלו)
      if (u.pathname === "/admin/backup" && req.method === "GET") return json(req, await hub(env).backup(who), 200, { "Cache-Control": "no-store", "Content-Disposition": "attachment; filename=sky-above-backup.json" });
      if (u.pathname === "/admin/restore-pre" && req.method === "POST") {
        const r = await hub(env).restorePre(who);
        return json(req, r, r.ok ? 200 : 400, { "Cache-Control": "no-store" });
      }
      if (u.pathname === "/admin/restore" && req.method === "POST") {
        const r = await hub(env).restore(await readJson(req, RESTORE_MAX), who);
        return json(req, r, r.ok ? 200 : 400, { "Cache-Control": "no-store" });
      }
      if (u.pathname === "/admin/fixed" && req.method === "POST") {
        // אפשר לסמן קבוצה של תגובות דומות בבת אחת (עד 100)
        const body = await readJson(req, 8000), ids = Array.isArray(body && body.ids) ? body.ids.slice(0, 100) : [body && body.id];
        return json(req, { ok: await hub(env).markFixed(ids, body && body.ver, who) }, 200, { "Cache-Control": "no-store" });
      }
      if (u.pathname === "/admin/delete" && req.method === "POST") {
        const body = await readJson(req);
        return json(req, { ok: await hub(env).dropNote(body && body.id, who) }, 200, { "Cache-Control": "no-store" });
      }
      return json(req, { error: "not found" }, 404);
    }
    // נתוני טיסות: /api/planes, /api/route, /api/track, /api/tlv (lib/api.mjs)
    if (u.pathname === "/api/map-config" && req.method === "GET") { const v = await tilesNow(env); return json(req, { ...mapConfig(env, v.off), low: v.low }, 200, { "Cache-Control": "no-store" }); }
    // כמה אריחי מפה ביקשה האפליקציה מכל ספק. הבדיקות ב-readReport
    if (u.pathname === "/api/tiles" && req.method === "POST") {
      if (!writeAllowed(req)) return json(req, { error: "forbidden" }, 403);
      const n = readReport(await readJson(req, 200)), ip = ipKey(clientIp(req)); if (!n) return json(req, { error: "bad request" }, 400);
      if (!allow("tiles:" + ip, 600, 3600000) || !allow("tiles-day:" + ip, MAX_IP_DAY / 100, 864e5, Date.now(), Math.ceil(n.reduce((a, b) => a + b, 0) / 100))) return json(req, { error: "too many" }, 429, { "Cache-Control": "no-store" });
      const v = await hub(env).tilesAdd(n); tileMem = { at: Date.now(), v };
      return json(req, v, 200, { "Cache-Control": "no-store" });
    }
    if (u.pathname === "/api/clarity-config" && req.method === "GET") return json(req, clarityConfig(env), 200, { "Cache-Control": "no-store" });
    if (u.pathname === "/api/sentry-config" && req.method === "GET") { const on = sentryOn(env); return json(req, { enabled: on, until: on ? Date.parse(env.SENTRY_UNTIL) : 0, ...(on ? sentryDiag(env) : {}) }, 200, { "Cache-Control": "no-store" }); }
    if (u.pathname === "/api/sentry-event" && req.method === "POST") {
      if (!sentryOn(env)) return json(req, { ok: false, off: true }, 200);
      if (!allow("sentry:" + ipKey(clientIp(req)), 10, 300000)) return json(req, { error: "too many" }, 429);
      const b = await readJson(req, 4000); if (!b) return json(req, { error: "bad request" }, 400);
      // Await delivery: a 202 that only queued hid a dead Sentry path.
      const r = await captureBrowser(env, b);
      const quiet = r.deduped || r.capped || r.off;
      if (!r.sent && !quiet) console.log(JSON.stringify({ event: "sentry-send-failed", code: r.code }));
      return json(req, { ok: r.sent || !!quiet, sent: r.sent, code: r.code, eventId: r.eventId || null, project: r.project || null }, r.sent || quiet ? 202 : 502);
    }
    if (u.pathname.startsWith("/api/")) return handleApi(req, env, { spend: entries => hub(env).spend(entries), tle: tleStore(env), one: oneOn(env) ? () => planesCopy(() => hub(env).planesAll()) : null });
    if (u.pathname === "/health") {
      // SA-SEC-04: ציבורי = ok בלבד. מנויים/מכסות/זמנים לא נחשפים לתזמון שריפת מכסה;
      // הפירוט המלא ב-/admin/health מאחורי סיסמת המנהל.
      if (!allow("health:" + ipKey(clientIp(req)), 20)) return json(req, { error: "too many" }, 429, { "Retry-After": "60" });
      const m = await hub(env).health().catch(() => null);
      const h = healthOf(m, Date.now(), sourceDailyFor(env.ADSB_LOL_API_KEY, env.SOURCE_DAILY));
      if (m?.paused) return json(req, { ok: true, degraded: true, fault: false, service: "sky-above" }, 200, { "Cache-Control": "no-store" }); // המנהל עצר את ההתראות בכוונה: לא תקלה
      // degraded = ביט אחד בלבד, כדי שה-live-check יבחין בין תקלה למצב מושהה/מואט בלי פירוט
      // fault = תקלה אמיתית (cron לא רץ 5 דקות, סריקה עצורה, מפתח הפוש שלנו נדחה, adsb.fi לא זמין בשום דרך), ביט אחד בלי פירוט.
      // בלעדיו ה-live-check ראה רק ok:false+degraded והסתפק באזהרה גם כשהשירות מת (סקירה 23.12, ממצא 1)
      const fault = !h.ok && (h.lastRunAgeSec == null || h.lastRunAgeSec > 300 || h.failStreak >= 5 || h.scanState === "stopped" || h.pushState === "auth-fault" || h.via?.fiPath === "down");
      return json(req, { ok: h.ok, degraded: !!(h.degraded || h.pushState === "dead"), fault, service: "sky-above" }, h.ok ? 200 : 503, { "Cache-Control": "no-store" });
    }
    if (u.pathname === "/" || u.pathname === "/api") return json(req, { ok: true, name: "sky-above-api" });
    return json(req, { error: "not found" }, 404);
  },
  async scheduled(event, env, ctx) {
    useOff(env); edge.hit();
    const jobs = [], job = p => { jobs.push(p); ctx.waitUntil(p); };
    if (tleDue(event?.scheduledTime ?? Date.now())) job(refreshTle(tleStore(env)).catch(e => console.log(JSON.stringify({ event: "tle-failed", error: String(e?.name || "Error") }))));
    // רץ כאן ולא ב-Hub, כדי לא לקחת קריאות מהתקציב של סריקת ההתראות. גיבוי רק למקור שאין לו מכסה
    const pull = (la, lo, name) => planesCached(la, lo, { sources: [name], flyKey: env.FLYITALYADSB_API_KEY, });
    if (env.FLYITALYADSB_API_KEY) job(withFields(p => tick(hub(env), p, event?.scheduledTime ?? Date.now()), pull, hub(env))
      .catch(e => console.log(JSON.stringify({ event: "source-compare-failed", error: String(e?.name || "Error") }))));
    job(hub(env).check().then(r => console.log(JSON.stringify({ event: "check", ...r })), e => { edge.fail(e); console.log(JSON.stringify({ event: "check-failed", error: String(e?.name || "Error") })); return sentryOn(env) && workerCapOk("sched:" + (e?.name || "Error")) ? captureSentry(env, e, { path: "/scheduled" }) : null; }));
    // אחרי כל העבודה של הדקה, כדי שגם מה שהיא קראה וכתבה ייספר
    ctx.waitUntil(Promise.allSettled(jobs).then(() => sendUse(env)).catch(() => {}));
  }
};
