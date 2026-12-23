// קבוצה D (סריקה 2026-12-20 ערב): ממצאים 12,14,15,16,19,20 + רעיון 30
// (קול מגדל בצרפתית/רוסית/ערבית עם fallback לשפת הממשק).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import { ssml, clearTtsCache } from "../lib/tts.mjs";
import { handleApi } from "../lib/api.mjs";
import { corsHeaders, SECURITY_HEADERS } from "../lib/cors.mjs";
import { auditUsersLog, listUsersAudit, AUDIT_MS } from "../lib/feedback.mjs";

const read = f => readFile(new URL("../" + f, import.meta.url), "utf8");
const [app, html, headers, sw, admin, privacy, pkg, ops, worker, voiceJs, more] = await Promise.all(
  ["app.js", "index.html", "_headers", "sw.js", "admin.js", "privacy.js", "package.json", ".claude/OPS.md", "worker/src/index.js", "voice.js", "more.js"].map(read));

test("20: every API/JSON response carries CSP/HSTS/nosniff; voice.js no-cache; SW lazy revalidates", async () => {
  const h = corsHeaders(new Request("https://sky-above.shiranc86.workers.dev/api/planes"));
  for (const k of ["X-Content-Type-Options", "Strict-Transport-Security", "Content-Security-Policy", "X-Frame-Options", "Referrer-Policy"])
    assert.equal(h[k], SECURITY_HEADERS[k], k);
  assert.match(h["Content-Security-Policy"], /default-src 'none'/);
  // תשובת API אמיתית (שגיאת ולידציה) נושאת את הכותרות, לא רק הפונקציה
  const r = await handleApi(new Request("https://sky-above.shiranc86.workers.dev/api/planes"), {}, { cache: null });
  assert.equal(r.status, 400);
  assert.equal(r.headers.get("x-content-type-options"), "nosniff");
  assert.match(r.headers.get("strict-transport-security"), /max-age=/);
  assert.match(r.headers.get("content-security-policy"), /frame-ancestors 'none'/);
  assert.match(headers, /\/voice\.js\n {2}Cache-Control: no-cache/);
  assert.match(sw, /PRELOAD_LAZY\.map\(async p => \{ const r = await fetchT\(p, \{ cache: "no-cache" \}\)/); // precache מצומצם (46), עדיין no-cache
  assert.doesNotMatch(sw, /LAZY\]\.map\(async p => \{ const r = await fetchT\(p, \{ cache: "reload" \}\)/);
});

test("14+19: admin reads are audit-logged, audit-users has 30d TTL, admin idle-locks", async () => {
  assert.match(worker, /async notes\(who\) \{\s*\n\s*await this\.auditRead\(who, "notes"\)/);
  assert.match(worker, /hub\(env\)\.notes\(who\)/);
  assert.match(worker, /hub\(env\)\.usageView\(who\)/);
  assert.match(admin, /IDLE_MS = 30 \* 60000/);
  assert.match(admin, /signOut\("נותקת אחרי 30 דקות/);
  assert.match(admin, /\["pointerdown", "keydown", "wheel"\]/, "wheel scrolling counts as activity");
  const out = admin.slice(admin.indexOf("function signOut("), admin.indexOf("// ---------- טביעת אצבע"));
  for (const x of ["people = []", "notes = []", "audit = []", "usage = ", "replaceChildren()", 'sessionStorage.removeItem("sky-admin")']) assert.ok(out.includes(x), "signOut clears " + x);
  assert.match(admin, /e\.status === 401\) return signOut\(/, "a 401 signs out and clears the screen");
  const m = new Map();
  const storage = { get: async k => m.get(k), put: async (k, v) => m.set(k, v) };
  const now = 1_800_000_000_000;
  await auditUsersLog(storage, "old", now - AUDIT_MS - 1, "notes");
  await auditUsersLog(storage, "new", now, "notes");
  const log = await listUsersAudit(storage, now);
  assert.deepEqual(log.map(e => e.who), ["new"], "entries older than 30 days are gone");
  assert.equal((await listUsersAudit(storage, now + AUDIT_MS + 1)).length, 0);
});

test("15+16: external monitor runbook exists; npm test runs check (CI needs no workflow edit)", () => {
  assert.match(ops, /ניטור חיצוני ל-\/health/);
  assert.match(ops, /sky-above\.shiranc86\.workers\.dev\/health/);
  assert.match(ops, /אינו push של האפליקציה/);
  assert.match(ops, /מוניטור זמני נפרד לכתובת שנכשלת בכוונה/, "runbook tests the alert channel with a failing URL");
  assert.match(ops, /health-test-404/);
  assert.doesNotMatch(ops, /כבה זמנית את המוניטור ובדוק/, "pausing a monitor does not simulate an outage");
  assert.match(JSON.parse(pkg).scripts.test, /^node scripts\/check\.mjs && node --test/);
});

test("19: privacy no longer claims Google Fonts; audit retention stated he+en", () => {
  assert.doesNotMatch(privacy, /Google Fonts/);
  assert.match(privacy, /הפונט מקומי/);
  assert.match(privacy, /font is bundled/);
  assert.match(privacy, /נמחק אחרי 30 יום/);
  assert.match(privacy, /deleted after 30 days/);
});

test("30: Azure voices fr/ru/ar are male neural, unknown lang still 400", async () => {
  assert.match(ssml("Bonjour", "fr"), /fr-FR-HenriNeural/);
  assert.match(ssml("Привет", "ru"), /ru-RU-DmitryNeural/);
  assert.match(ssml("مرحبا", "ar"), /ar-EG-ShakirNeural/);
  clearTtsCache();
  const calls = [];
  const fetcher = async (url, opt) => { calls.push(opt.body); return { ok: true, status: 200, arrayBuffer: async () => new Uint8Array([0x49, 0x44, 0x33, 1]).buffer }; };
  const req = lang => new Request("https://sky-above.shiranc86.workers.dev/api/tts", { method: "POST",
    headers: { origin: "https://sky-above.shiranc86.workers.dev", "cf-connecting-ip": "10.30.0.1", "Content-Type": "application/json" },
    body: JSON.stringify({ text: "Annonce de la tour.", lang }) });
  const env = { AZURE_SPEECH_KEY: "dummy", AZURE_SPEECH_REGION: "westeurope" };
  assert.equal((await handleApi(req("fr"), env, { cache: null, fetcher })).status, 200);
  assert.match(calls[0], /fr-FR-HenriNeural/);
  assert.equal((await handleApi(req("de"), env, { cache: null, fetcher })).status, 400);
});

// חילוץ מערכת הקול מ-app.js כמו בטסטי voice-tower/tts
function voiceSandbox({ voiceLang = "fr", style = "normal", voices = [], loadVoice = true, loadJsImpl = null } = {}) {
  const spoken = [];
  const speechSynthesis = { speaking: false, pending: false, paused: false, getVoices: () => voices,
    addEventListener() {}, speak: u => { spoken.push(u); u.onstart?.(); }, cancel() {}, resume() {} };
  const HE = { sayFlight: "טיסה {f}", sayRoute: "מ-{a} ל-{b}", from: "יוצא מ", to: "נוחת ב", towerHead: "הכרזת מגדל פיקוח",
    sosSay: "שימו לב, מטוס במצוקה", aircraft: "מטוס", in: "בעוד {t}", now: "עכשיו", voiceNoLang: "אין קול ב{lang}",
    pnOverIn: "יעבור מעליך {when}", pnMayIn: "עשוי לעבור לידך {when}", pnNearIn: "יעבור כ-{d} ק\"מ ממך {when}",
    pnOverNow: "מעליך ממש עכשיו", pnNearNow: "עובר עכשיו כ-{d} ק\"מ ממך", look: "הסתכל לכיוון {d}",
    dirs: ["צפון", "צפון-מזרח", "מזרח", "דרום-מזרח", "דרום", "דרום-מערב", "מערב", "צפון-מערב"],
    up_low: "נמוך", up_mid: "אמצע", up_high: "גבוה", lt1: "פחות מדקה", m1: "דקה", mN: "{n} דקות" };
  const sb = {
    S: { lang: "he", voiceStyle: style, voiceLang, voice: true, sound: false },
    actx: { currentTime: 0, destination: {}, resume() {}, createOscillator: () => ({ frequency: {}, connect: x => x, start() {}, stop() {} }),
      createGain: () => ({ gain: { value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {}, linearRampToValueAtTime() {}, cancelScheduledValues() {} }, connect: x => x }) },
    speechSynthesis, window: { speechSynthesis },
    document: { hidden: false, getElementById: () => null },
    SpeechSynthesisUtterance: class { constructor(text) { this.text = text; } },
    addEventListener() {}, note() {}, setTimeout, clearTimeout, Date,
    t: (k, v = {}) => String(HE[k] ?? k).replace(/\{(\w+)\}/g, (_, x) => v[x] ?? ""),
    airline: p => p.pre === "ELY" ? "El Al" : "", typeName: p => p.info?.en || "מטוס",
    lookLine: () => "", OVER_KM: 3, EXTRA: new Map(), mins: () => "2 דקות",
    loadJs: loadJsImpl || (() => Promise.resolve())
  };
  const seg = (from, to) => app.slice(app.indexOf(from), app.indexOf(to, app.indexOf(from)));
  const code = seg("var VOICE_LANG_NAMES", "function applyLang") + seg("const beepNodes", "// הקראה קולית") + seg("function sayText(", "// soon") +
    seg("function spokenAlert(", 'if ("speechSynthesis" in window) try') +
    seg('if ("speechSynthesis" in window) try', "function speak(") + seg("function speak(", "const canNotify") +
    "\n({ sayText, speak, spokenAlert, sampleSay, towerSample, sayWhen, pickVoice, voiceMissing, voiceLangOf });";
  const ctx = vm.createContext(sb);
  const api = vm.runInContext(code, ctx);
  let voiceLoaded = false;
  const loadVoiceNow = () => { if (!voiceLoaded) { voiceLoaded = true; vm.runInContext(voiceJs, ctx); } }; // תבניות fr/ru/ar + ספריית קול עצלה
  if (loadVoice) loadVoiceNow();
  return { spoken, S: sb.S, doc: sb.document, loadVoiceNow, ...api, SAY: sb.window.__skySayTemplates };
}

test("30: announcement templates fr/ru/ar, sample in voice lang, settings UI present", () => {
  const s = voiceSandbox({ voiceLang: "fr", style: "tower" });
  assert.equal(s.voiceLangOf(), "fr");
  const fr = s.sampleSay("fr");
  assert.match(fr, /Annonce de la tour de contrôle/);
  assert.match(fr, /El Al, vol 5 1 7/);
  assert.match(fr, /de Tel Aviv à London/);
  assert.match(fr, /passera juste au-dessus de vous dans 2 minutes/);
  assert.match(s.sampleSay("ru"), /Объявление диспетчерской вышки/);
  assert.match(s.sampleSay("ru"), /рейс 5 1 7/);
  assert.match(s.sampleSay("ar"), /إعلان برج المراقبة/);
  assert.match(s.sampleSay("ar"), /رحلة 5 1 7/);
  assert.match(s.sampleSay("he"), /הכרזת מגדל פיקוח/);
  for (const lang of ["fr", "ru", "ar"])
    for (const k of ["towerHead", "sayFlight", "sayRoute", "pnOverIn", "pnNearNow", "sosSay", "look", "in", "now"])
      assert.ok(s.SAY[lang][k], `${lang}.${k}`);
  assert.match(html, /id="voice-lang"/);
  assert.match(app, /\["auto", "he", "en", "fr", "ru", "ar"\]\.includes\(raw\.voiceLang\)/);
  assert.match(app, /voiceLang: "שפת הקול"/); assert.match(app, /voiceLang: "Voice language"/);
  // ריבוי דקות ru/ar
  assert.equal(s.sayWhen("ru", 3 * 60), "через 3 минуты");
  assert.equal(s.sayWhen("ru", 5 * 60), "через 5 минут");
  assert.equal(s.sayWhen("ru", 21 * 60), "через 21 минута");
  assert.equal(s.sayWhen("ar", 2 * 60), "بعد دقيقتان");
  assert.equal(s.sayWhen("ar", 5 * 60), "بعد 5 دقائق");
  assert.equal(s.sayWhen("ar", 15 * 60), "بعد 15 دقيقة");
});

test("30: no device voice in chosen lang -> normal style speaks app language; pickVoice fr/ru/ar", async () => {
  // רק קול עברי במכשיר, נבחרה צרפתית, סגנון רגיל: ההכרזה בעברית, לא שבורה
  const s = voiceSandbox({ voiceLang: "fr", style: "normal", voices: [{ name: "Carmit", lang: "he-IL" }] });
  assert.equal(s.voiceMissing("fr"), true);
  s.sayText(s.sampleSay("fr"), true, false, "fr", { text: s.sampleSay("he"), lang: "he" });
  await new Promise(r => setTimeout(r, 500)); // pumpVoice wait 350ms אחרי cancel
  assert.equal(s.spoken.length, 1);
  assert.equal(s.spoken[0].lang, "he-IL");
  assert.match(s.spoken[0].text, /El Al, טיסה 5 1 7/);
  // עם קול צרפתי גברי: נבחר הוא, locale fr-FR
  const s2 = voiceSandbox({ voiceLang: "fr", style: "tower",
    voices: [{ name: "Denise", lang: "fr-FR" }, { name: "Henri", lang: "fr-FR" }, { name: "Carmit", lang: "he-IL" }] });
  assert.equal(s2.pickVoice([{ name: "Denise", lang: "fr-FR" }, { name: "Henri", lang: "fr-FR" }], "fr", "tower").name, "Henri");
  assert.equal(s2.pickVoice([{ name: "Svetlana", lang: "ru-RU" }, { name: "Dmitry", lang: "ru-RU" }], "ru", "tower").name, "Dmitry");
  assert.equal(s2.pickVoice([{ name: "Salma", lang: "ar-EG" }, { name: "Shakir", lang: "ar-EG" }], "ar", "tower").name, "Shakir");
});

test("D blocker: towerSample falls back to UI lang when voice templates load slowly; late arrival does not re-speak", async () => {
  let sbRef = null;
  const s = voiceSandbox({ voiceLang: "fr", style: "normal", loadVoice: false, voices: [{ name: "Carmit", lang: "he-IL" }],
    loadJsImpl: () => new Promise(r => setTimeout(() => { sbRef?.loadVoiceNow(); r(); }, 1000)) });
  sbRef = s;
  s.towerSample(); // voice.js מגיע רק אחרי 1000ms, ה-race מוותר ב-800ms
  await new Promise(r => setTimeout(r, 1150));
  assert.equal(s.spoken.length, 1, "exactly one sample spoken");
  assert.equal(s.spoken[0].lang, "he-IL", "UI language, not fr without templates");
  assert.match(s.spoken[0].text, /El Al, טיסה 5 1 7/);
  assert.doesNotMatch(s.spoken[0].text, /towerHead|sayFlight|pnOverIn/, "no raw template keys spoken");
});

test("D blocker race: rapid voice-lang change while voice.js loads — only the latest sample speaks", async () => {
  let resolveLoad;
  const pending = new Promise(r => { resolveLoad = r; });
  const s = voiceSandbox({ voiceLang: "fr", style: "normal", loadVoice: false, loadJsImpl: () => pending,
    voices: [{ name: "Henri", lang: "fr-FR" }, { name: "Dmitry", lang: "ru-RU" }, { name: "Carmit", lang: "he-IL" }] });
  s.towerSample();
  s.S.voiceLang = "ru";
  s.towerSample();
  s.loadVoiceNow(); // התבניות מגיעות, שתי הדוגמאות משתחררות מה-race
  resolveLoad();
  await new Promise(r => setTimeout(r, 50));
  assert.equal(s.spoken.length, 1, "stale fr sample suppressed");
  assert.equal(s.spoken[0].lang, "ru-RU");
  assert.match(s.spoken[0].text, /El Al, рейс 5 1 7/);
});

test("voice only while app open with in-app alert; minimized/closed = system push only (Shiran clarification)", () => {
  // התנהגות: speak בממוזער שותק, בפתוח מדבר
  const s = voiceSandbox({ voiceLang: "he", style: "normal", voices: [{ name: "Carmit", lang: "he-IL" }] });
  const p = { hex: "x", pre: "ELY", call: "ELY517", km: 1, cpaKm: 1, bearing: 0, altM: 3000, info: { en: "Boeing 787" } };
  s.doc.hidden = true; s.speak(p, "בעוד 2 דקות", true, p, null);
  assert.equal(s.spoken.length, 0, "minimized: no voice");
  s.doc.hidden = false; s.speak(p, "בעוד 2 דקות", true, p, null);
  assert.equal(s.spoken.length, 1, "open in-app alert: voice speaks");
  // קוד: beep+speak רק כשגלוי, מזעור עוצר קול מיד (גם Azure/תור באמצע)
  // סקירה 23.12, ממצא 2: קול מאחר אומר את הזמן שנשאר; עדיין רק כשהאפליקציה גלויה
  assert.match(app, /const t0 = Date\.now\(\), sound = \(\) => \{ if \(!DEMO && !document\.hidden && b\.isConnected !== false\) \{/);
  assert.match(app, /beep\(p\.sos \? "sos" : cat\.id\); z \? speak\(/);
  assert.match(app, /if \(!S\.voice \|\| document\.hidden \|\| classOn\(\)\) return;/); // + כיתה (חוסם B)
  assert.match(app, /visibilitychange", \(\) => \{ if \(!document\.hidden\) checkForUpdate\(\); else stopAlertSound\(\); \}/);
  // סגור: ה-SW מציג רק התראת מערכת, בלי שום מנגנון קול
  assert.match(sw, /addEventListener\("push"/);
  assert.match(sw, /showNotification/);
  assert.doesNotMatch(sw, /speechSynthesis|SpeechSynthesisUtterance|AudioContext|__skyTowerSay/);
  // טקסט למשתמש בהגדרות קול (he/en)
  assert.match(more, /רק כשהאפליקציה פתוחה וקופצת התראה בתוכה\. בממוזער או סגור מגיע רק push של המערכת, בלי קול ברקע/);
  assert.match(more, /Only while the app is open and an alert pops up in it\. Minimized or closed, only a system push arrives — no voice in the background/);
});
