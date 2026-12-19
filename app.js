const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };

// מעקב שימוש (57): שגיאות מהשניות הראשונות נשמרות עד ש-usage.js נטען (נשלחות רק בהסכמה)
window.__skyErr = window.__skyErr || [];
const skyErr = e => { const q = window.__skyErr; if (!Array.isArray(q) || q.length < 20) q.push(e); };
addEventListener("error", e => skyErr({ m: e.message, f: e.filename, l: e.lineno }));
addEventListener("unhandledrejection", e => skyErr({ m: String(e.reason?.message || e.reason || ""), f: "promise", l: 0 }));

// רישום SW ראשון: שגיאה בהמשך לא הורגת עדכון
// updateViaCache:"none" — סקריפט ה-SW תמיד נבדק מול הרשת, לא מ-HTTP cache.
let swReg = null;
const swReady = "serviceWorker" in navigator
  ? navigator.serviceWorker.register("sw.js", { updateViaCache: "none" })
      .then(r => { swReg = r; r.update().catch(() => {}); return r; }).catch(() => null)
  : Promise.resolve(null);

// ---------- עדכון גרסה: מוקדם, לפני כל חיווט UI (ממצא 2) ----------
// בדיקת גרסה מוקדמת, עצמאית; בכניסה/חזרה/5 דקות
const bootHe = () => document.documentElement.lang === "he";
const bootDemo = () => new URLSearchParams(location.search).has("demo");
function versionNewer(a, b) {
  const pa = String(a).split(".").map(Number), pb = String(b).split(".").map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) > (pb[i] || 0);
  }
  return false;
}
function whatsNewEntries(seen) {
  return (typeof CHANGELOG !== "undefined" ? CHANGELOG : [])
    .filter(e => versionNewer(e.version, seen || "0") && !versionNewer(e.version, APP_VERSION));
}
let pendingVersion = null;
function uiBusy() {
  return bootDemo() || ["sheet", "feedback-modal", "welcome", "whatsnew", "nearlist", "alerts-sheet", "settings"].some(id => $(id) && !$(id).hidden);
}
function showUpdateBar(v) {
  if (v) $("update-text").textContent = bootHe() ? `גרסה חדשה ${v} זמינה` : `New version ${v} is available`;
  $("update-bar").hidden = false;
}
let applyingUpdate = false;
async function applyUpdate() {
  if (applyingUpdate) return;
  applyingUpdate = true;
  // מחכים ל-SW החדש ורק אז טוענים מהמטמון החדש
  let activated = false;
  try {
    const reg = swReg || await swReady;
    if (reg) {
      await Promise.race([reg.update().catch(() => {}), new Promise(r => setTimeout(r, 4000))]); // update תקוע לא חוסם רענון
      const worker = reg.installing || reg.waiting;
      if (worker) activated = await new Promise(res => {
        const done = v => { clearTimeout(to); res(v); };
        const to = setTimeout(() => done(false), 4000);
        worker.addEventListener("statechange", () => {
          if (worker.state === "activated") done(true);
          else if (worker.state === "redundant") done(false);
        });
      });
    }
  } catch {}
  if (!activated) {
    try { const ks = await caches.keys(); await Promise.all(ks.filter(k => k !== "sky-recent" && k !== "sky-static").map(k => caches.delete(k))); } catch {}
  }
  location.reload();
}
function reloadOnceFor(v) {
// מגן לולאת רענון: לא שוב לאותה גרסה תוך שתי דקות
  try {
    const prev = JSON.parse(sessionStorage.getItem("sky-updated-to") || "null");
    if (prev && prev.v === v && Date.now() - prev.at < 2 * 60 * 1000) { showUpdateBar(v); return; }
    sessionStorage.setItem("sky-updated-to", JSON.stringify({ v, at: Date.now() }));
  } catch {}
  applyUpdate();
}
let lastUpdateCheck = 0;
async function checkForUpdate(force) {
  if (bootDemo() || typeof APP_VERSION === "undefined") return;
  if (!force && Date.now() - lastUpdateCheck < 60000) return; // כמה אירועי פתיחה = בדיקה אחת
  lastUpdateCheck = Date.now();
  (async () => { try { await (swReg || await swReady)?.update(); } catch {} })();
  try {
    // timeout לבדיקת גרסה תקועה (ממצא 15)
    const r = await fetch("changelog.js?nocache=" + Date.now(), { cache: "no-store", signal: AbortSignal.timeout ? AbortSignal.timeout(8000) : undefined });
    if (!r.ok) return;
    const m = (await r.text()).match(/APP_VERSION\s*=\s*"([\d.]+)"/);
    if (!m || !versionNewer(m[1], APP_VERSION)) return;
    pendingVersion = m[1];
    if (uiBusy() || document.hidden) showUpdateBar(pendingVersion);
    else reloadOnceFor(pendingVersion);
  } catch {}
}
$("update-refresh").addEventListener("click", applyUpdate);
$("update-dismiss").addEventListener("click", () => { $("update-bar").hidden = true; });
if ("serviceWorker" in navigator) {
  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    // SW חדש השתלט: הקוד בדף ישן מהמטמון החדש, טוענים מחדש פעם אחת.
    if (!hadController) return;
    if (!uiBusy() && !document.hidden) reloadOnceFor(pendingVersion || "sw");
    else showUpdateBar(pendingVersion);
  });
}
checkForUpdate(true); // מיד בכניסה
swReady.then(() => checkForUpdate());
setInterval(() => { if (!document.hidden) checkForUpdate(); }, 5 * 60 * 1000);
document.addEventListener("visibilitychange", () => { if (!document.hidden) checkForUpdate(); });
for (const ev of ["pageshow", "focus", "online"]) addEventListener(ev, () => checkForUpdate());
// מונה/סטטוס "טוען" מהרגע הראשון (ממצא 4)
$("count").textContent = bootHe() ? "טוען…" : "Loading…";
$("status").textContent = bootHe() ? "מחכה לנתוני טיסות…" : "Waiting for flight data…";

// ---------- הגדרות ----------
// ברירת מחדל שמייצרת חוויית התראה ראשונה, לא רק מטוסים נדירים
const HAD_SETTINGS_EARLY = (() => { try { return !!localStorage.getItem("sky-settings"); } catch { return false; } })();
const DEF = { alerts: ["sos", "fighter", "giant", "wide", "heli", "over"], overAdded: true, sosAdded: true, flights: [], watchHex: [], lead: 3, near: 5, sound: true, voice: false, layer: "terrain", labels: true, only: false, colorByType: false, quiet: true, me: null, meManual: false, lang: HAD_SETTINGS_EARLY && /^he|^iw/i.test(navigator.language || "") ? "he" : "en" }; // חדש: אנגלית; קיים בלי שפה שמורה: לפי המכשיר
// הגדרות ישנות או פגומות באחסון לא יפילו את האפליקציה
function cleanSettings(raw) {
  const s = { ...DEF };
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return s;
  if (Array.isArray(raw.alerts)) s.alerts = [...new Set(raw.alerts.filter(a => CATS.some(c => c.id === a)))];
  // מטוס ממש מעליך מתריע כברירת מחדל גם אם הסוג שלו לא נבחר
  if (raw.overAdded !== true && CATS.some(c => c.id === "over") && !s.alerts.includes("over")) s.alerts.push("over");
  s.overAdded = true;
  // מטוס במצוקה מתריע כברירת מחדל
  if (raw.sosAdded !== true && CATS.some(c => c.id === "sos") && !s.alerts.includes("sos")) s.alerts.unshift("sos");
  s.sosAdded = true;
  if (Array.isArray(raw.flights)) s.flights = [...new Set(raw.flights.map(flightNorm).filter(f => /^[A-Z0-9]{3,8}$/.test(f)))].slice(0, FLIGHTS_MAX);
  // מטוסים במעקב: { h: hex, n: שם }
  if (Array.isArray(raw.watchHex)) { const ok = new Set(cleanHexes(raw.watchHex.map(w => w && w.h))); s.watchHex = raw.watchHex.filter(w => w && ok.delete(String(w.h).toLowerCase())).map(w => ({ h: String(w.h).toLowerCase(), n: typeof w.n === "string" ? w.n.slice(0, 24) : "" })); }
  if ([1, 2, 3, 5].includes(+raw.lead)) s.lead = +raw.lead; else if (+raw.lead === 8) s.lead = 5; // 8 דקות הוסר (מטוסים מגיעים רק עד כ-70 ק"מ)
  if ([2, 5, 10, 20].includes(+raw.near)) s.near = +raw.near;
  for (const k of ["sound", "voice", "labels", "only", "colorByType", "quiet", "meManual", "pushOff"]) if (typeof raw[k] === "boolean") s[k] = raw[k];
  if (["terrain", "street", "sat", "topo", "dark"].includes(raw.layer)) s.layer = raw.layer;
  if (Array.isArray(raw.me) && raw.me.length === 2 && raw.me.every(Number.isFinite) && Math.abs(raw.me[0]) <= 90 && Math.abs(raw.me[1]) <= 180) s.me = [+raw.me[0], +raw.me[1]];
  if (raw.lang === "he" || raw.lang === "en") s.lang = raw.lang;
  if (Number.isFinite(raw.meAt)) s.meAt = raw.meAt;
  const ps = raw.pushSent;
  if (ps && typeof ps === "object" && [ps.at, ps.lat, ps.lon].every(Number.isFinite)) s.pushSent = { at: ps.at, lat: ps.lat, lon: ps.lon };
  return s;
}
const HAD_SETTINGS = HAD_SETTINGS_EARLY;
const S = cleanSettings(store.get("sky-settings", {}));
const save = () => store.set("sky-settings", S);
const TLV = [32.0853, 34.7818];
let me = S.me || TLV;
const DEMO = new URLSearchParams(location.search).has("demo");
const LISTS = ["nearlist", "alerts-sheet", "album-sheet"]; // חלונות הרשימה: רק אחד פתוח בכל פעם
const isWatched = p => !!matchFlight(p.call, S.flights) || S.flights.includes(flightNorm(p.call));
const hexWatched = hex => S.watchHex.some(w => w.h === hex);
const albumSeen = new Set(); // מטוסים שכבר נספרו באלבום בפתיחה הזו

// ---------- שפות ----------
const TXT = {
  he: {
    title: "השמיים מעלינו", mapLabel: "מפת המטוסים ברדיוס 90 ק״מ", settings: "הגדרות", mapType: "סוג מפה", myLocation: "חזרה למיקום שלי", back: "חזרה למפה", close: "סגירה",
    count: "{n} מטוסים ברדיוס 90 ק״מ", loading: "טוען…",
    alerts: "התראות", closest: "הכי קרוב", about: "אודות", navLabel: "ניווט ראשי", pushBtn: "להפעיל התראות לטלפון", pushRetry: "לא הצלחנו לרשום את ההתראות בשרת. ננסה שוב לבד, בינתיים התראות יגיעו רק כשהאפליקציה פתוחה.", pushKeep: "כדי לשלוח התראות כשהאפליקציה סגורה, השרת שומר מיקום מעוגל לכ-100 מטר עד 45 יום מהעדכון האחרון.", pushOff: "לכבות התראות לטלפון", lead: "כמה זמן לפני שהמטוס מגיע", near: "כמה קרוב אליי הוא צריך לעבור", sound: "צליל בהתראה", voice: "הקראה קולית של ההתראה", look: "הסתכל לכיוון {d}", up_low: "נמוך, קרוב לאופק", up_mid: "בערך באמצע השמיים", up_high: "גבוה, כמעט מעליך", demoBar: "מצב דוגמה — המטוסים לא אמיתיים", demoExit: "יציאה", whatsNew: "מה חדש", gotIt: "הבנתי", appUpdated: "האפליקציה עודכנה", refresh: "רענון",
    whichPlanes: "על אילו מטוסים להתריע", map: "מפה", labels: "להציג שמות טיסות על המפה", only: "להציג רק את הסוגים שבחרתי", colorByType: "צבע לפי סוג מטוס", colorByTypeHint: "כבוי: כל המטוסים בצהוב אחד כמו ב-Flightradar, ורק מטוס נבחר בצבע אחר. דלוק: צבע שונה לכל סוג, ללימוד.",
    location: "מיקום", useGps: "להשתמש במיקום שלי", install: "להתקין על הטלפון",
    iosTip: "באייפון: כדי לקבל התראות, פתחו את האתר בספארי, לחצו על כפתור השיתוף ואז על \"הוספה למסך הבית\", ופתחו את האפליקציה משם.",
    pushOn: "ההתראות לטלפון פועלות כשהאפליקציה פתוחה או ברקע.", pushClosed: "ההתראות לטלפון פועלות גם כשהאפליקציה סגורה, לפי המיקום האחרון הידוע שלך, שמתעדכן כשהאפליקציה פתוחה.", locExplain: "כדי להראות מטוסים מעליך ולהתריע לפני שהם מגיעים, האפליקציה צריכה את המיקום שלך. המיקום המדויק נשאר במכשיר; לשרת ההתראות נשלח מיקום מעוגל לכ-100 מטר, שנשמר עד 45 יום מהעדכון האחרון ונמחק בכיבוי ההתראות.", locBtn: "להשתמש במיקום שלי", pushNeedLoc: "כדי לקבל התראות גם כשהאפליקציה סגורה, צריך לאשר מיקום.", pushDenied: "ההתראות חסומות. אפשר להפעיל אותן בהגדרות הדפדפן לאתר הזה.",
    testBtn: "לשלוח התראת בדיקה", testSent: "התראת הבדיקה תגיע בעוד 10 שניות. אפשר לסגור את האפליקציה עכשיו ולחכות לה.", testFail: "לא הצלחתי לשלוח התראת בדיקה. נסה שוב בעוד רגע.",
    fbTitle: "תגובות ורעיונות לשיפור", fbHint: "מה היית רוצה שישתנה או יתווסף? מה שכתבת מגיע רק למנהל האפליקציה ונשמר עד 180 יום. אל תכתוב פרטים אישיים.", fbPh: "למשל: להציג גם מסוקים", fbBtn: "לשלוח",
    fbOpen: "שליחת תגובה או ביקורת", fbOpenBtn: "לכתוב תגובה", fbCancel: "ביטול", fbKind: "מה סוג התגובה?", fbBug: "באג", fbIdea: "רעיון", fbReview: "ביקורת",
    pushAsk: "ההתראה הקטנה במפה פועלת תמיד. כדי לקבל התראה גם כשאתה במסך אחר, הפעל התראות לטלפון.",
    pushIos: "באייפון צריך קודם להוסיף את האפליקציה למסך הבית.", pushNone: "הדפדפן הזה לא תומך בהתראות.",
    whereSet: "המיקום שלך: {c}", whereNone: "עוד לא נקבע מיקום, אז מוצג אזור תל אביב.",
    gpsFail: "לא הצלחתי לקבל את המיקום שלך. אפשר לאשר מיקום בהגדרות הדפדפן.", noData: "אין כרגע חיבור לנתוני הטיסות. אנסה שוב בעוד רגע.", mapFail: "המפה לא נטענה. בדוק את החיבור ונסה לרענן את הדף.", demoBtn: "להציג מטוסים לדוגמה",
    left: "המטוס יצא מהאזור", eta: "יעבור הכי קרוב אליך בעוד {t}, במרחק {d} ק\"מ", overNow: "עובר מעליך עכשיו!",
    from: "יוצא מ", to: "נוחת ב", photoBy: "צילום: {n}", alt: "גובה", speed: "מהירות", dist: "מרחק ממך", heading: "טס לכיוון", m: "מ'", kmh: "קמ\"ש", km: "ק\"מ",
    dirs: ["צפון", "צפון-מזרח", "מזרח", "דרום-מזרח", "דרום", "דרום-מערב", "מערב", "צפון-מערב"],
    lt1: "פחות מדקה", m1: "דקה", mN: "{n} דקות", in: "בעוד {t}", now: "עכשיו",
    alertLine: "{name} יעבור מעליך <b>{when}</b>", alertNear: "{name} יעבור במרחק כ-{d} ק\"מ ממך <b>{when}</b>", pnOverIn: "{call} יעבור מעליך {when}", pnNearIn: "{call} יעבור כ-{d} ק\"מ ממך {when}", pnOverNow: "{call} מעליך ממש עכשיו", pnNearNow: "{call} עובר עכשיו כ-{d} ק\"מ ממך", pnDist: "עכשיו במרחק {km} ק\"מ", pnAlt: "גובה {m} מ' · {kmh} קמ\"ש", pnChose: "בחרת: {c}", pnRoute: "{a} ← {b}", infoLabel: "מקורות הנתונים וקרדיט למפה", zoomIn: "הגדלת מפה", zoomOut: "הקטנת מפה", areaNote: "המפה מחוץ לאזור הנתונים שלך.", areaBack: "חזרה אליי", statusWait: "מחכה לנתוני טיסות…", statusDemo: "נתוני דוגמה", statusFresh: "עודכן לפני {s} שניות", statusStale: "הנתונים ישנים ({s} שניות) — בודק שוב", statusPartial: "חלק מהמקורות לא עונים", help: "איך זה עובד", helpText: "המטוסים מגיעים ממקורות ADS-B פתוחים (adsb.fi, adsb.lol ולפעמים OpenSky) ומתעדכנים כל כמה שניות. התראה נשלחת כשהמטוס צפוי לעבור קרוב אליך במסלול הישר שלו; מטוסים בלי משדר, או שמשדרים בלי מיקום, לא יופיעו.", disclaimer: "הנתונים אינם מלאים ואינם לניווט או לבטיחות טיסה.", recent: "התראות אחרונות", version: "גרסה {v}", share: "שיתוף המטוס", catsTypes: "סוגי מטוסים", catsCond: "תנאים", catsOverlap: "מטוס אחד יכול להתאים לכמה סוגים — מספיק שסוג אחד שבחרת מתאים כדי להתריע.", pushFull: "ההתראות לטלפון מלאות כרגע (הגעת למכסת המנויים). ההתראות במפה ממשיכות לעבוד; נסה שוב בעוד כמה ימים.",
    mil: "צבאי", priv: "פרטי", aircraft: "מטוס", nearOpt: "עד {n} ק\"מ", legend: "מקרא", lgPlane: "מטוס", lgSel: "נבחר", lgSos: "🆘 משדר מצב חירום", follow: "📍 להשאיר את המטוס במרכז", following: "המטוס במרכז המפה", vspeed: "קצב טיפוס", reg: "Registration", remaining: "נשארו {km} ק\"מ", etaDest: "נחיתה בעוד {t} בערך", trailHist: "עקבות מההמראה · OpenSky", trailSession: "עקבות מאז פתיחת האפליקציה", ft: "ft", mpm: "מ'/דקה", lowAlt: "נמוך", highAlt: "גבוה", welcomeTitle: "השמיים מעלינו", welcomeSub: "רואים את המטוסים מעליך על מפה חיה, ומקבלים התראה לפני שמטוס מעניין עובר מעליך. על אילו מטוסים להתריע?", welcomeGo: "להפעיל התראות", welcomeSkip: "רק להסתכל במפה", catsWarn: "לא נבחר אף סוג מטוס — לא יגיעו התראות.", noLoc: "המיקום שלך לא נקבע, אז מוצג אזור תל אביב לדוגמה.", nearest: "הכי קרוב אליי", countArea: "{n} מטוסים באזור תל אביב", areaPlanes: "מטוסים באזור תל אביב", rare: "נדיר", welcomeLoc: "קודם המיקום שלך", welcomePush: "עכשיו התראות לטלפון", inactiveLoc: "ההתראות לא פעילות — לא נקבע מיקום", inactiveCats: "ההתראות לא פעילות — לא נבחרו סוגי מטוסים", focusGone: "המטוס ששותף כבר לא באזור. ככה נראים המטוסים עכשיו:", deleteSure: "בטוח? ללחוץ שוב למחיקה", deleteFail: "המחיקה מהשרת לא אושרה — נסו שוב כשיש חיבור.", city: "או לבחור עיר", useCenter: "לקבוע מיקום במרכז המפה", quiet: "שעות שקט בלילה (23:00–07:00)", dismiss: "סגירת ההתראה", alertWhy: "למה קיבלת התראה", alertCat: "קטגוריה: {c}", alertNow: "עכשיו במרחק {km} ק\"מ ממך", alertPass: "יעבור במרחק כ-{d} ק\"מ ממך {when}", alertPassed: "כבר עבר את הנקודה הקרובה אליך", alertGone: "המטוס כבר לא באזור", alertAt: "התראה ב-{t}", alertLast: "בזמן ההתראה: במרחק {km} ק\"מ, מעבר צפוי כ-{d} ק\"מ", listEmpty: "אין מטוסים באזור כרגע.", privacy: "פרטיות", privacyLink: "מה נשמר עליך ואיפה", adminLink: "מנהל / ביקורות", deleteData: "למחוק את הנתונים שלי", retry: "נסה שוב", listLoading: "טוען מטוסים…", statusError: "אין חיבור לנתוני טיסות", dataBack: "החיבור לנתוני הטיסות חזר.", lazyFail: "לא הצלחנו לטעון. בדוק חיבור ונסה שוב.",
    sos_general: "🆘 משדר קוד חירום (7700)", sos_radio: "🆘 משדר שאין לו קשר רדיו (7600)", sos_hijack: "🆘 משדר קוד מצב חירום (7500)",
    sosWhat_general: "הטייס דיווח על מצב חירום, למשל תקלה או נוסע שצריך עזרה רפואית. ברוב המקרים המטוס נוחת בשלום.", sosWhat_radio: "למטוס אין קשר רדיו עם הפיקוח. לרוב זו תקלה טכנית בלבד, והוא ממשיך לפי תוכנית הטיסה.", sosWhat_hijack: "זה קוד חירום מיוחד, ולפעמים הוא משודר בטעות. אל תסיקו מסקנות מהמפה.",
    sosSay: "שימו לב, מטוס במצוקה", followedFlight: "עקבת אחרי טיסה {f}", followedPlane: "ביקשת התראה על המטוס הזה", ptrBtn: "🧭 איפה הוא בשמיים?", tlvOpen: "🛬 לוח נחיתות והמראות בנתב\"ג", ptrNoSensor: "המכשיר לא נותן גישה למצפן", pwatchBtn: "✈ התראה על המטוס הזה", pwatchAdded: "נקבל התראה כש-{f} יעבור שוב לידך, בכל טיסה.", followTag: "טיסה שעקבת אחריה", watchBtn: "🔔 התראה על הטיסה הזו", watchAdded: "נקבל התראה כשטיסה {f} תתקרב אליך.", followShort: "📍 במרכז", ptrShort: "🧭 בשמיים?", watchShort: "🔔 התראה", sheetMore: "עוד פעולות ופרטים",
    flightsTitle: "טיסות שאני עוקב אחריהן", flightsHint: "תקבל התראה כשהטיסה עוברת עד 30 ק\"מ ממך, גם אם הסוג שלה לא נבחר. אפשר לכתוב מספר טיסה כמו LY315. אצל חלק מהחברות המספר ברדיו שונה מהכרטיס, אז הכי בטוח להוסיף מתוך פרטי המטוס במפה.", flightsPh: "למשל LY315", flightsAdd: "מספר טיסה להוספה", flightsAddBtn: "להוסיף", flightsRemove: "להסיר את {f}", flightsBad: "כתוב מספר טיסה של 3 עד 8 אותיות וספרות, למשל LY315.", flightsHave: "טיסה {f} כבר ברשימה.", flightsFull: "אפשר לעקוב אחרי עד {n} טיסות. הסר אחת כדי להוסיף.",
    voiceHint: "ההכרזה נשמעת רק כשהאפליקציה פתוחה על המסך.", voiceSample: "ככה תישמע ההכרזה כשמטוס יתקרב אליך",
    
    album: "אלבום המטוסים שלי", albumHint: "כל סוג מטוס שתפתחו עליו פרטים במפה נכנס לאלבום כמדבקה. האלבום נשמר רק במכשיר.", albumOpen: "📒 לפתוח את האלבום", albumNew: "מדבקה חדשה באלבום: {name}",
    layers: { terrain: "שטח ומדינות", street: "רגילה", sat: "לוויין", topo: "טופוגרפית", dark: "לילה" }
  },
  en: {
    title: "Sky Above", mapLabel: "Map of the planes within 90 km", settings: "Settings", mapType: "Map type", myLocation: "Back to my location", back: "Back to the map", close: "Close",
    count: "{n} planes within 90 km", loading: "Loading…",
    alerts: "Alerts", closest: "Closest", about: "About", navLabel: "Main navigation", pushBtn: "Turn on phone notifications", pushRetry: "We couldn't register alerts with the server. We'll keep trying; until then alerts only come while the app is open.", pushKeep: "To alert you while the app is closed, the server keeps a location rounded to about 100 m for up to 45 days after the last update.", pushOff: "Turn off phone notifications", lead: "How long before the plane arrives", near: "How close it has to pass", sound: "Alert sound", voice: "Read alerts aloud", look: "Look {d}", up_low: "low, near the horizon", up_mid: "about halfway up the sky", up_high: "high, almost overhead", demoBar: "Demo mode — these planes are not real", demoExit: "Exit", whatsNew: "What's new", gotIt: "Got it", appUpdated: "The app was updated", refresh: "Refresh",
    whichPlanes: "Which planes to alert about", map: "Map", labels: "Show flight names on the map", only: "Show only the types I picked", colorByType: "Color by plane type", colorByTypeHint: "Off: every plane is one Flightradar yellow, and only the selected plane gets a different color. On: a different color per type, for learning.",
    location: "Location", useGps: "Use my location", install: "Install on my phone",
    iosTip: "On iPhone: to get notifications, open the site in Safari, tap Share, then \"Add to Home Screen\", and open the app from there.",
    pushOn: "Phone notifications work while the app is open or in the background.", pushClosed: "Phone notifications work even when the app is closed, based on your last known location, which updates while the app is open.", locExplain: "To show the planes above you and alert you before they arrive, the app needs your location. The exact location stays on your device; the alert server gets a location rounded to about 100 m, kept up to 45 days after the last update and deleted when you turn notifications off.", locBtn: "Use my location", pushNeedLoc: "To get notifications when the app is closed, allow your location.", pushDenied: "Notifications are blocked. You can allow them in the browser settings for this site.",
    testBtn: "Send a test notification", testSent: "The test notification arrives in 10 seconds. You can close the app now and wait for it.", testFail: "I couldn't send a test notification. Try again in a moment.",
    fbTitle: "Feedback and ideas", fbHint: "What would you like changed or added? Only the app's admin sees what you write, kept up to 180 days. Don't write personal details.", fbPh: "For example: show helicopters too", fbBtn: "Send",
    fbOpen: "Send feedback or a review", fbOpenBtn: "Write feedback", fbCancel: "Cancel", fbKind: "What kind of feedback?", fbBug: "Bug", fbIdea: "Idea", fbReview: "Review",
    pushAsk: "The small alert on the map always works. To get alerts on other screens too, turn on phone notifications.",
    pushIos: "On iPhone, add the app to your Home Screen first.", pushNone: "This browser doesn't support notifications.",
    whereSet: "Your location: {c}", whereNone: "No location set yet, so the Tel Aviv area is shown.",
    gpsFail: "I couldn't get your location. You can allow location in your browser settings.", noData: "No connection to flight data right now. Trying again shortly.", mapFail: "The map failed to load. Check your connection and refresh the page.", demoBtn: "Show sample planes",
    left: "The plane left the area", eta: "Closest to you in {t}, {d} km away", overNow: "Passing over you now!",
    from: "From", to: "To", photoBy: "Photo: {n}", alt: "Altitude", speed: "Speed", dist: "Distance", heading: "Heading", m: "m", kmh: "km/h", km: "km",
    dirs: ["north", "northeast", "east", "southeast", "south", "southwest", "west", "northwest"],
    lt1: "under a minute", m1: "1 minute", mN: "{n} minutes", in: "in {t}", now: "now",
    alertLine: "{name} passes over you <b>{when}</b>", alertNear: "{name} passes about {d} km from you <b>{when}</b>", pnOverIn: "{call} passes over you {when}", pnNearIn: "{call} passes about {d} km from you {when}", pnOverNow: "{call} is right above you now", pnNearNow: "{call} is passing about {d} km from you now", pnDist: "{km} km away now", pnAlt: "{m} m up · {kmh} km/h", pnChose: "You chose: {c}", pnRoute: "{a} → {b}", infoLabel: "Data sources and map credit", zoomIn: "Zoom in", zoomOut: "Zoom out", areaNote: "The map is outside your data area.", areaBack: "Back to me", statusWait: "Waiting for flight data…", statusDemo: "Demo data", statusFresh: "Updated {s}s ago", statusStale: "Data is stale ({s}s) — retrying", statusPartial: "Some sources are not answering", help: "How it works", helpText: "Planes come from open ADS-B sources (adsb.fi, adsb.lol and sometimes OpenSky) and refresh every few seconds. An alert fires when a plane is predicted to pass close to you on its straight path; planes with no transponder, or broadcasting without position, will not appear.", disclaimer: "Data is incomplete and not for navigation or flight safety.", recent: "Recent alerts", version: "Version {v}", share: "Share this plane", catsTypes: "Plane types", catsCond: "Conditions", catsOverlap: "One plane can match several types — one selected match is enough to alert.", pushFull: "Phone notifications are full right now (subscriber limit reached). In-app alerts keep working; try again in a few days.",
    mil: "Military", priv: "Private", aircraft: "Aircraft", nearOpt: "within {n} km", legend: "Legend", lgPlane: "Plane", lgSel: "Selected", lgSos: "🆘 Reporting an emergency", follow: "📍 Keep the plane centered", following: "Plane kept centered", vspeed: "Climb rate", reg: "Registration", remaining: "{km} km to go", etaDest: "Landing in about {t}", trailHist: "Trail since takeoff · OpenSky", trailSession: "Trail since you opened the app", ft: "ft", mpm: "m/min", lowAlt: "Low", highAlt: "High", welcomeTitle: "Sky Above", welcomeSub: "See the planes above you on a live map, and get an alert before an interesting plane passes over you. Which planes should alert you?", welcomeGo: "Turn on alerts", welcomeSkip: "Just look at the map", catsWarn: "No plane types selected — no alerts will arrive.", noLoc: "Your location is not set, so the Tel Aviv area is shown as an example.", nearest: "Closest to me", countArea: "{n} planes near Tel Aviv", areaPlanes: "Planes near Tel Aviv", rare: "rare", welcomeLoc: "First, your location", welcomePush: "Now phone notifications", inactiveLoc: "Alerts are off — no location set", inactiveCats: "Alerts are off — no plane types picked", focusGone: "The shared plane already left the area. Here is what is flying now:", deleteSure: "Sure? Tap again to delete", deleteFail: "Server deletion was not confirmed — try again when online.", city: "Or pick a city", useCenter: "Set location to map center", quiet: "Quiet hours at night (23:00–07:00)", dismiss: "Dismiss alert", alertWhy: "Why you got this alert", alertCat: "Category: {c}", alertNow: "Now {km} km from you", alertPass: "Will pass about {d} km from you {when}", alertPassed: "Already passed its closest point to you", alertGone: "This plane already left the area", alertAt: "Alert at {t}", alertLast: "At alert time: {km} km away, expected pass about {d} km", listEmpty: "No planes in the area right now.", privacy: "Privacy", privacyLink: "What is stored about you and where", adminLink: "Admin / reviews", deleteData: "Delete my data", retry: "Try again", listLoading: "Loading planes…", statusError: "No flight-data connection", dataBack: "Flight data connection is back.", lazyFail: "Couldn't load that. Check your connection and retry.",
    sos_general: "🆘 Squawking an emergency (7700)", sos_radio: "🆘 Squawking lost radio contact (7600)", sos_hijack: "🆘 Squawking an emergency code (7500)",
    sosWhat_general: "The pilot declared an emergency, such as a fault or a passenger who needs medical help. Most of the time the plane lands safely.", sosWhat_radio: "The plane has no radio contact with air traffic control. It's usually just a technical fault, and it keeps to its flight plan.", sosWhat_hijack: "This is a special emergency code, and it's sometimes set by mistake. Don't draw conclusions from the map.",
    sosSay: "Heads up, a plane in an emergency", followedFlight: "You follow flight {f}", followedPlane: "You asked for alerts on this plane", ptrBtn: "🧭 Where is it in the sky?", tlvOpen: "🛬 Ben Gurion arrivals and departures", ptrNoSensor: "This device doesn't share its compass", pwatchBtn: "✈ Alert me about this plane", pwatchAdded: "You'll get an alert when {f} passes near you again, on any flight.", followTag: "A flight you follow", watchBtn: "🔔 Alert me about this flight", watchAdded: "You'll get an alert when flight {f} comes near you.", followShort: "📍 Center", ptrShort: "🧭 In the sky?", watchShort: "🔔 Alert me", sheetMore: "More actions & details",
    flightsTitle: "Flights I follow", flightsHint: "You get an alert when the flight passes within 30 km of you, even if its type isn't picked. You can type a flight number like LY315. Some airlines use a different number on the radio than on the ticket, so adding it from the plane's details on the map is safest.", flightsPh: "For example LY315", flightsAdd: "Flight number to add", flightsAddBtn: "Add", flightsRemove: "Remove {f}", flightsBad: "Type a flight number of 3 to 8 letters and digits, like LY315.", flightsHave: "Flight {f} is already on the list.", flightsFull: "You can follow up to {n} flights. Remove one to add another.",
    voiceHint: "Spoken alerts play only while the app is open on screen.", voiceSample: "This is how an alert sounds when a plane comes near you",
    
    album: "My plane album", albumHint: "Every plane type you open on the map goes into the album as a sticker. The album stays on this device only.", albumOpen: "📒 Open the album", albumNew: "New sticker in your album: {name}",
    layers: { terrain: "Terrain", street: "Streets", sat: "Satellite", topo: "Topographic", dark: "Night" }
  }
};
const tx = k => TXT[S.lang][k] ?? TXT.he[k];
const t = (k, v = {}) => String(TXT[S.lang][k] ?? TXT.he[k] ?? k).replace(/\{(\w+)\}/g, (_, x) => v[x] ?? "");
const fmt = n => Math.round(n).toLocaleString(S.lang === "he" ? "he-IL" : "en-US");
const catName = c => S.lang === "en" ? c.en : c.name;
const typeName = p => p.info.en || p.desc || p.t || t("aircraft"); // דגם ויצרן תמיד באנגלית
const mins = s => s < 60 ? t("lt1") : s < 120 ? t("m1") : t("mN", { n: Math.round(s / 60) });
// מעגלים לדקות קודם, כדי שלא ייצא "1:60"
const dur = s => { if (s < 5400) return mins(s); const m = Math.round(s / 60); return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")} ${S.lang === "he" ? "שעות" : "h"}`; };
// אזור זמן לשעות שקט בשרת
const zoneName = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch { return ""; } };

function applyLang() {
  const he = S.lang === "he";
  document.documentElement.lang = S.lang; document.documentElement.dir = he ? "rtl" : "ltr";
  document.title = t("title");
  $("back-arrow").textContent = he ? "→" : "←";
  for (const el of document.querySelectorAll("[data-i18n]")) el.textContent = t(el.dataset.i18n);
  for (const el of document.querySelectorAll("[data-i18n-aria]")) el.setAttribute("aria-label", t(el.dataset.i18nAria));
  for (const el of document.querySelectorAll("[data-i18n-ph]")) { el.placeholder = t(el.dataset.i18nPh); if (!el.dataset.i18nAria) el.setAttribute("aria-label", t("fbTitle")); }
  $("lead").innerHTML = [1, 2, 3, 5].map(n => `<option value="${n}">${n === 1 ? t("m1") : t("mN", { n })}</option>`).join("");
  $("near").innerHTML = [2, 5, 10, 20].map(n => `<option value="${n}">${t("nearOpt", { n })}</option>`).join("");
  $("lead").value = S.lead; $("near").value = S.near;
  $("layers").innerHTML = Object.keys(LAYERS).map(id => `<button role="menuitemradio" data-id="${id}" aria-checked="${id === S.layer}">${tx("layers")[id]}</button>`).join("");
  $("layer").innerHTML = Object.keys(LAYERS).map(id => `<option value="${id}">${tx("layers")[id]}</option>`).join("");
  $("layer").value = S.layer;
  $("lang").value = S.lang;
  drawLegend();
  if (pendingVersion && !$("update-bar").hidden) showUpdateBar(pendingVersion);
}

// ---------- מפה ----------
const ESRI = "https://server.arcgisonline.com/ArcGIS/rest/services/";
const LAYERS = {
  terrain: { url: ESRI + "World_Topo_Map/MapServer/tile/{z}/{y}/{x}", attr: "Tiles © Esri — Esri, HERE, Garmin, FAO, NOAA, USGS", max: 19 },
  street: { url: "https://tile.openstreetmap.org/{z}/{x}/{y}.png", attr: "© OpenStreetMap contributors", max: 19 },
  sat: { url: ESRI + "World_Imagery/MapServer/tile/{z}/{y}/{x}", attr: "Tiles © Esri — Esri, Maxar, Earthstar Geographics", max: 19, labels: ESRI + "Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}" },
  topo: { url: "https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png", attr: "© OpenTopoMap (CC-BY-SA) © OpenStreetMap contributors", max: 17 },
  // CARTO התחילו לדרוש מפתח API והאריחים חזרו עם כיתוב
  dark: { url: ESRI + "Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}", attr: "Tiles © Esri — Esri, HERE, Garmin", max: 16, labels: ESRI + "Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}" }
};
// Leaflet לא נטען: ממשק מתורגם, סטטוס כן, "נסה שוב" (ממצאים 2/4)
if (typeof L === "undefined") {
  for (const el of document.querySelectorAll("[data-i18n],[data-i18n-aria]"))
    if (el.dataset.i18n) el.textContent = t(el.dataset.i18n); else el.setAttribute("aria-label", t(el.dataset.i18nAria));
  $("count").textContent = t("statusError");
  $("status").textContent = t("mapFail");
  const n = $("note");
  n.innerHTML = esc(t("mapFail")) + `<br><button id="map-retry">${esc(t("retry"))}</button>`;
  n.hidden = false;
  n.querySelector("button").addEventListener("click", () => location.reload());
  throw new Error("Leaflet failed to load");
}
const RM = matchMedia("(prefers-reduced-motion: reduce)").matches;
const map = L.map("map", { zoomControl: false, worldCopyJump: true, attributionControl: false, zoomAnimation: !RM, fadeAnimation: !RM, markerZoomAnimation: !RM }).setView(me, 9);
if (RM) { // תנועה מופחתת: המפה קופצת ליעד במקום לגלוש
  for (const f of ["panTo", "panBy", "setView", "fitBounds"]) { const o = map[f].bind(map); map[f] = (a, b, c) => f === "setView" ? o(a, b, { ...c, animate: false }) : o(a, { ...b, animate: false }); }
  map.flyTo = (a, z, o) => map.setView(a, z, o);
}
let base = null, over = null, srcList = [];
function setLayer(id) {
  if (!LAYERS[id]) id = "terrain";
  const l = LAYERS[id];
  if (base) map.removeLayer(base);
  if (over) { map.removeLayer(over); over = null; }
  base = L.tileLayer(l.url, { maxZoom: l.max }).addTo(map);
  if (l.labels) over = L.tileLayer(l.labels, { maxZoom: l.max }).addTo(map);
  S.layer = id; save();
  for (const b of $("layers").children) b.setAttribute("aria-checked", b.dataset.id === id);
  $("layer").value = id;
  drawInfo();
}
// קרדיט קטן שנפתח רק בלחיצה על i
function drawInfo() { $("credit").textContent = LAYERS[S.layer].attr + (srcList.length ? " · " + srcList.map(s => s.name).join(" · ") : ""); $("infobox").innerHTML = `${esc(LAYERS[S.layer].attr)}${(srcList.length ? srcList : SOURCES).map(s => ` · <a href="${s.home}" target="_blank" rel="noopener">${esc(s.name)}</a>`).join("")}`; }
$("info-btn").addEventListener("click", e => { e.stopPropagation(); $("legend").hidden = true; $("layers").hidden = true; const h = !$("infobox").hidden; $("infobox").hidden = h; e.currentTarget.setAttribute("aria-expanded", !h); });

const meMarker = L.marker(me, { icon: L.divIcon({ className: "", html: '<div class="me"></div>', iconSize: [16, 16], iconAnchor: [8, 8] }), interactive: false, keyboard: false, zIndexOffset: -100 }).addTo(map);
const ring = L.circle(me, { radius: S.near * 1000, color: "#ff5d73", weight: 1.5, fill: false, dashArray: "5 7", interactive: false }).addTo(map);
function drawInactive() {
  const el = $("inactive"); if (!el) return;
  const msg = DEMO ? "" : !S.me ? t("inactiveLoc") : !S.alerts.length && !S.flights.length && !S.watchHex.length ? t("inactiveCats") : "";
  el.hidden = !msg;
  if (msg && el.textContent !== msg) el.textContent = msg;
}
function drawWhere() {
  const age = S.meAt ? Math.round((Date.now() - S.meAt) / 60000) : 0;
  $("where").textContent = S.me ? t("whereSet", { c: `${me[0].toFixed(3)}, ${me[1].toFixed(3)}` }) + (age >= 10 ? ` (${age} ${S.lang === "he" ? "דק׳" : "min"})` : "") : t("whereNone");
}
function moveMe(ll, fly) {
  me = ll; meMarker.setLatLng(ll); ring.setLatLng(ll);
  if (S.me) { if (!map.hasLayer(meMarker)) meMarker.addTo(map); if (!map.hasLayer(ring)) ring.addTo(map); }
  else { if (map.hasLayer(meMarker)) map.removeLayer(meMarker); if (map.hasLayer(ring)) map.removeLayer(ring); }
  if (fly) map.setView(ll, Math.max(map.getZoom(), 9));
  drawWhere();
}
function locate(fly) {
  if (!navigator.geolocation) return;
  navigator.geolocation.getCurrentPosition(pos => {
    if (pos.coords.accuracy > 1000 && S.me) return; // תיקון גס לא מחליף מיקום טוב קיים
    S.me = [pos.coords.latitude, pos.coords.longitude]; S.meAt = Date.now(); S.meManual = false; save(); moveMe(S.me, fly); load(true); pushSync(); startWatch();
  }, () => { if (fly) note(t("gpsFail"), false, "explain"); }, { timeout: 10000, maximumAge: 60000 });
}
// מיקום חי כל עוד האפליקציה פתוחה: הסמן והטבעת זזים, המפה לא קופצת
// ק"מ למעלת רוחב/אורך לפי קו הרוחב, לא קבועים של ישראל
const kyAt = lat => 111.13292 - 0.55982 * Math.cos(2 * lat * Math.PI / 180) + 0.00117 * Math.cos(4 * lat * Math.PI / 180);
const kxAt = lat => Math.max(5, 111.32 * Math.cos(lat * Math.PI / 180));
const dlon = (a, b) => ((a - b + 540) % 360) - 180; // מעבר לקו התאריך זה כמה ק"מ, לא 38,000
function movedKm(a, b) { return Math.hypot((a[0] - b[0]) * kyAt(a[0]), dlon(a[1], b[1]) * kxAt(a[0])); }
// סנכרון פוש רק בתזוזה של מעל חצי ק"מ ולכל היותר פעם בדקה
function watchDecision(syncedMe, loadMe, ll, now, lastSyncAt) {
  return { sync: movedKm(syncedMe, ll) > .5 && now - lastSyncAt > 60000, reload: movedKm(loadMe, ll) > 5 };
}
let watchId = null, watchSyncedMe = null, watchLoadMe = null, watchSyncAt = 0, watchRetry = 0, watchAt = 0;
function startWatch() {
  if (watchId != null || !navigator.geolocation || !S.me || S.meManual) return; // מיקום ידני לא נדרס
  watchSyncedMe = watchLoadMe = S.me;
  watchId = navigator.geolocation.watchPosition(pos => {
    const ll = [pos.coords.latitude, pos.coords.longitude];
    if (pos.coords.accuracy > 1000) return; // תיקון לא מדויק לא מזיז את המשתמש
    if (movedKm(me, ll) < .05) return; // רעש GPS קטן לא מזיז כלום
    // קפיצת GPS לא סבירה בזמן קצר נדחית, אלא אם הדיוק גבוה
    if (movedKm(me, ll) > 10 && Date.now() - watchAt < 60000 && pos.coords.accuracy > 100) return;
    watchAt = Date.now();
    S.me = ll; S.meAt = Date.now(); save(); moveMe(ll, false);
    const d = watchDecision(watchSyncedMe, watchLoadMe, ll, Date.now(), watchSyncAt);
    if (d.reload) { watchLoadMe = ll; load(); }
    if (d.sync) { watchSyncedMe = ll; watchSyncAt = Date.now(); pushSync(); }
    else if (movedKm(watchSyncedMe, ll) > .5 && !watchRetry) // זז ועצר בתוך דקת ה-throttle: בודקים שוב אחריה
      watchRetry = setTimeout(() => { watchRetry = 0; pushSync(); }, 61000);
  }, err => { if (err.code === 1) { navigator.geolocation.clearWatch(watchId); watchId = null; } },
  { enableHighAccuracy: false, maximumAge: 30000, timeout: 20000 }); // דיוק רגיל (רשת/Wi-Fi) מספיק לרדיוס של קילומטרים, וחוסך סוללה
}
// שינוי הרשאה/התראות מפעיל מחדש את המעקב עם הדיוק הנכון, בלי reload
// כשהאפליקציה ברקע לא עוקבים אחרי ה-GPS: השרת כבר יודע את המיקום ושולח פוש
document.addEventListener("visibilitychange", () => { if (document.hidden) { if (watchId != null) { navigator.geolocation.clearWatch(watchId); watchId = null; } } else startWatch(); });
function restartWatch() { if (watchId != null && navigator.geolocation) { navigator.geolocation.clearWatch(watchId); watchId = null; } startWatch(); }
if (navigator.permissions?.query) navigator.permissions.query({ name: "geolocation" }).then(p => { p.onchange = restartWatch; }).catch(() => {});
// מסבירים לפני בקשת מיקום
function showLocExplain() {
  noteKind = "explain"; clearTimeout(noteTimer);
  $("note").innerHTML = esc(t("locExplain")) + `<br><button id="loc-btn">${esc(t("locBtn"))}</button>`;
  $("note").hidden = false;
}

// ---------- נתוני טיסות ----------
const NM = 50; // רדיוס משיכה במיילים ימיים (בערך 90 ק"מ)
const SOURCES = [
  { name: "adsb.fi", home: "https://adsb.fi", url: (la, lo) => `https://opendata.adsb.fi/api/v3/lat/${la}/lon/${lo}/dist/${NM}` },
  { name: "adsb.lol", home: "https://adsb.lol", url: (la, lo) => `https://api.adsb.lol/v2/point/${la}/${lo}/${NM}` }
];
let fails = 0, lastDataAt = 0, dataPartial = false;
// מצב נתונים אחד לממשק (ממצא 4)
const dataState = () => DEMO ? "demo" : lastDataAt ? "ready" : fails ? "error" : "loading";
const planes = new Map(); // hex -> מטוס

// אותה ולידציה כמו בשרת (lib/flights.mjs cleanRecord)
function cleanRecord(a) {
  if (!a || typeof a !== "object") return null;
  if (typeof a.hex !== "string" || !/^[0-9a-f]{6}$/i.test(a.hex)) return null;
  if (!Number.isFinite(a.lat) || !Number.isFinite(a.lon) || Math.abs(a.lat) > 90 || Math.abs(a.lon) > 180) return null;
  const out = { hex: a.hex.toLowerCase(), lat: a.lat, lon: a.lon };
  const num = (f, lo, hi) => { if (Number.isFinite(a[f]) && a[f] >= lo && a[f] <= hi) out[f] = a[f]; };
  num("gs", 0, 1300); num("alt_geom", -2000, 65000); num("baro_rate", -20000, 20000); num("geom_rate", -20000, 20000);
  num("seen_pos", 0, 3600); num("dbFlags", 0, 255); num("track_rate", -3, 3);
  if (Number.isFinite(a.track)) out.track = ((a.track % 360) + 360) % 360;
  if (Number.isFinite(a.true_heading)) out.true_heading = ((a.true_heading % 360) + 360) % 360;
  if (a.alt_baro === "ground" || (Number.isFinite(a.alt_baro) && a.alt_baro >= -2000 && a.alt_baro <= 65000)) out.alt_baro = a.alt_baro;
  for (const f of ["flight", "r", "t", "desc", "category", "ownOp"]) if (typeof a[f] === "string") out[f] = a[f].slice(0, 80);
  if (out.flight) out.flight = out.flight.trim().toUpperCase();
  if (out.t) out.t = out.t.trim().toUpperCase();
  if (typeof a.squawk === "string" && /^[0-7]{4}$/.test(a.squawk)) out.squawk = a.squawk;
  // רק מצבי חירום מוכרים, כדי שערך מוזר ממקור לא יפיל את ההתראות
  if (typeof a.emergency === "string" && /^(general|lifeguard|minfuel|nordo|unlawful|downed)$/.test(a.emergency.trim().toLowerCase())) out.emergency = a.emergency.trim().toLowerCase();
  return out;
}
// מקורות במקביל, תוצאות מתאחדות
const anySignal = (a, ms) => { const t = AbortSignal.timeout(ms); return a && AbortSignal.any ? AbortSignal.any([a, t]) : t; };
async function fetchSource(s, la, lo, signal) {
  const ctl = { signal: anySignal(signal, 7000) }, timer = 0;
  try {
    const r = await fetch(s.url(la, lo), { cache: "no-store", signal: ctl.signal });
    if (!r.ok) throw new Error(r.status);
    const j = await r.json();
    return j.ac || j.aircraft || [];
  } finally { clearTimeout(timer); }
}
// גיל תשובת שרת לפי Age/שעון שרת
function cacheAgeSec(ageHeader, serverNow, clientNow) {
  const h = Number(ageHeader);
  if (ageHeader != null && ageHeader !== "" && Number.isFinite(h) && h >= 0) return Math.min(h, 60);
  const d = (clientNow - serverNow) / 1000;
  // לפי שעון השרת: תשובה ישנה מ-35 שניות נספרת (עד 60) ולא כאילו היא טרייה. יותר מ-2 דקות זה שעון מכשיר לא מדויק
  return Number.isFinite(d) && d > 0 && d <= 120 ? Math.min(d, 60) : 0;
}
async function fetchServer(la, lo, signal) {
  const ctl = { signal: anySignal(signal, 8000) }, timer = 0; // השרת מחכה למקורות עד כ-4 שניות; מרווח לרשת סלולרית
  try {
    const r = await fetch(`${API_URL.replace(/\/$/, "")}/planes?lat=${la}&lon=${lo}`, { cache: "no-store", signal: ctl.signal });
    if (!r.ok) throw new Error(r.status);
    const j = await r.json();
    const ok = SOURCES.filter(s => (j.sources || []).includes(s.name));
    if (ok.map(s => s.name).join(",") !== srcList.map(s => s.name).join(",")) { srcList = ok; drawInfo(); }
    const age = cacheAgeSec(r.headers.get("Age"), j.now, Date.now());
    return { ac: (j.ac || []).map(cleanRecord).filter(Boolean), now: j.now || Date.now(), partial: (j.failed || []).length > 0, age };
  } finally { clearTimeout(timer); }
}
async function fetchLive(signal) {
  // מיקום מעוגל לכ-5 ק"מ (כמו בשרת) לפני שליחה
  const la = (Math.round(me[0] * 20) / 20).toFixed(2), lo = (Math.round(me[1] * 20) / 20).toFixed(2);
  if (typeof API_URL === "string" && API_URL) { try { return await fetchServer(la, lo, signal); } catch (e) { if (signal?.aborted) throw e; } }
  const res = await Promise.allSettled(SOURCES.map(s => fetchSource(s, la, lo, signal)));
  const ok = SOURCES.filter((s, i) => res[i].status === "fulfilled");
  if (!ok.length) throw new Error("no source");
  const names = ok.map(s => s.name).join(",");
  if (names !== srcList.map(s => s.name).join(",")) { srcList = ok; drawInfo(); }
  const byHex = new Map();
  res.forEach(r => { if (r.status === "fulfilled") for (const raw of r.value) {
    const a = cleanRecord(raw);
    if (!a) continue;
    if (!byHex.has(a.hex)) byHex.set(a.hex, []);
    byHex.get(a.hex).push(a);
  } });
  return { ac: [...byHex.values()].map(bestReport), now: Date.now(), partial: ok.length < SOURCES.length };
}

// מחלוקת מקורות: הדיווח המסכים מנצח
function bestReport(list) {
// מקדמים דיווחים לגיל אפס לפני השוואה
  const at = a => {
    const age = Math.min(a.seen_pos || 0, 60), d = (a.gs || 0) * 1.852 / 3600 * age, r = (a.track ?? a.true_heading ?? 0) * Math.PI / 180;
    return [a.lat + Math.cos(r) * d / kyAt(a.lat), a.lon + Math.sin(r) * d / kxAt(a.lat)];
  };
  const score = a => { const [la, lo] = at(a); return list.filter(b => { const [lb, lob] = at(b); return Math.hypot((la - lb) * kyAt(la), dlon(lo, lob) * kxAt(la)) <= 5; }).length; };
  const best = [...list].sort((x, y) => score(y) - score(x) || (x.seen_pos ?? 99) - (y.seen_pos ?? 99))[0];
  const out = { ...best };
  const [bla, blo] = at(best);
  for (const f of ["flight", "r", "t", "desc", "category", "gs", "track", "track_rate", "alt_baro", "dbFlags", "ownOp", "squawk", "emergency"])
    if (out[f] == null) {
      // תורם רק אם הוא מסכים על המיקום, טרי, ולא מדווח "על הקרקע" על מטוס באוויר
      const donor = list.find(a => a[f] != null && a[f] !== "ground" && (a.seen_pos ?? 0) <= (f === "track_rate" ? 15 : 60)
        && Math.hypot((at(a)[0] - bla) * kyAt(bla), dlon(at(a)[1], blo) * kxAt(bla)) <= 5);
      if (donor) out[f] = donor[f];
    }
  return out;
}
// "PILATUS PC-12/47E" -> "Pilatus PC-12/47E"
const title = s => s ? s.split(" ").map(w => /[\d\-/]/.test(w) ? w.toUpperCase() : w.toLowerCase().replace(/^\w/, c => c.toUpperCase())).join(" ") : "";
function infoFor(a) {
  const i = ACINFO[a.t];
  if (i) return i;
  // מטוס לא מוכר אינו "מטוס נוסעים רגיל" כברירת מחדל
  const c = { A1: "small", A2: "biz", A3: "narrow", A4: "narrow", A5: "wide", A6: "fighter", A7: "heli" }[a.category] || null;
  return { n: TYPES[a.t] || a.t, en: TYPES[a.t] || title(a.desc) || a.t, e: 0, c };
}

// extraAge: בן כמה שניות כל התשובה (מטמון), נוסף לגיל של כל דיווח
// קוד חירום רק אחרי אישור 20 שניות
const sosFirst = new Map(), alertedAt = new Map();
// לפי זמן הדיווח ולא זמן ההגעה: אותו דיווח ישן שהגיע פעמיים מהמטמון לא מאשר את עצמו
function sosSeen(a, t0) {
  const k = sosOf(a);
  if (!k) { sosFirst.delete(a.hex); return ""; }
  if (!sosFirst.has(a.hex)) sosFirst.set(a.hex, t0);
  return DEMO || t0 - sosFirst.get(a.hex) >= SOS_CONFIRM_MS ? k : "";
}
function ingest(list, extraAge = 0) {
  const now = Date.now();
  for (const raw of Array.isArray(list) ? list : []) {
   try {
    const a = cleanRecord(raw);
    if (!a || a.alt_baro === "ground") continue;
    const call = (a.flight || "").trim();
    let p = planes.get(a.hex);
    if (!p) { p = { hex: a.hex, alerted: alertedAt.get(a.hex) || 0 }; planes.set(a.hex, p); } // מטוס שנעלם וחזר זוכר מתי התריע
    const t0 = now - ((a.seen_pos || 0) + extraAge) * 1000;
// קפיצת מיקום לא סבירה נדחית
    if (p.lat0 != null) {
      const dt = Math.max(0, (t0 - p.t0) / 1000);
      const dist = Math.hypot((a.lat - p.lat0) * kyAt(a.lat), dlon(a.lon, p.lon0) * kxAt(a.lat));
      if (dist > Math.max(p.kmh || 0, (a.gs || 0) * 1.852, 600) / 3600 * dt + 3 && dt < 300) {
        // קפיצה בודדת לא מתקבלת גם אחרי 60 שניות
        p.seen = now;
        if (p.pending && Math.hypot((a.lat - p.pending[0]) * kyAt(a.lat), dlon(a.lon, p.pending[1]) * kxAt(a.lat)) <= 5) {
          p.pending = null; // אושר: ממשיכים לקבל את הדיווח הזה
        } else { p.pending = [a.lat, a.lon]; p.suspect = true; continue; }
      }
    }
    p.suspect = false; p.pending = null;
    let rate = typeof a.track_rate === "number" ? a.track_rate : 0;
    if (typeof a.track_rate === "number") p.est = null;
    else if (p.trackKnown && typeof a.track === "number" && p.t0 && (t0 - p.t0) / 1000 >= 3 && (t0 - p.t0) / 1000 <= 60) {
      const est = (((a.track - p.track + 540) % 360) - 180) / ((t0 - p.t0) / 1000);
      if (p.est != null && Math.sign(est) === Math.sign(p.est) && Math.abs(est) <= 3) rate = Math.max(-.5, Math.min(.5, (p.est + est) / 2));
      p.est = Math.abs(est) <= 3 ? est : null;
    } else p.est = null;
    p.stale = (a.seen_pos || 0) > 60; // מיקום ישן לא מוצג כחי ולא נספר
    let was = null; if (p.marker && p.lat0 != null) { [p.lat, p.lon] = pos(p); was = shown(p); } // איפה הסמן עכשיו, להחלקה
    Object.assign(p, {
      call, reg: a.r || "", t: a.t || "", desc: title(a.desc), pre: call.slice(0, 3), mil: !!(a.dbFlags & 1), info: infoFor(a),
      lat0: a.lat, lon0: a.lon, t0, track: a.track ?? a.true_heading ?? 0, trackKnown: typeof (a.track ?? a.true_heading) === "number",
      kmh: (a.gs || 0) * 1.852, gsKnown: typeof a.gs === "number", altM: typeof a.alt_baro === "number" ? a.alt_baro * .3048 : typeof a.alt_geom === "number" ? a.alt_geom * .3048 : null,
      vs: (a.baro_rate ?? a.geom_rate) == null ? null : (a.baro_rate ?? a.geom_rate) * .3048 / 60,
      vsKnown: (a.baro_rate ?? a.geom_rate) != null, owner: a.ownOp || "", seen: now,
      sos: sosSeen(a, t0), squawk: a.squawk || "", rate
    });
    if (was) { const [la, lo] = pos(p); p.eLat = was[0] - la; p.eLon = dlon(was[1], lo); const ek = Math.hypot(p.eLat * 111, p.eLon * 94); p.eAt = ek > 40 ? 0 : now; p.eTau = Math.min(2000, 600 + ek * 120); } // עדכון מתקן את המיקום: מחליקים ולא קופצים, גם אחרי הפסקת חיבור (תיקון גדול מחליק לאט יותר)
    // עקבות: הנקודות שהמטוס עבר מאז שהאפליקציה פתוחה
    const tr = p.trail || (p.trail = []);
    if (DEMO && !tr.length) { // עקבות לדוגמה מאחורי המטוס, עם עליית גובה
      const r0 = p.track * Math.PI / 180;
      for (let i = 14; i >= 1; i--) {
        const d = i * 2.2, bend = Math.sin(i / 3) * .8;
        tr.push([a.lat - Math.cos(r0) * d / kyAt(a.lat) + bend / kyAt(a.lat), a.lon - Math.sin(r0) * d / kxAt(a.lat), Math.max(300, (p.altM || 6000) * (1 - i / 18))]);
      }
    }
    const last = tr[tr.length - 1];
    if (!last || Math.hypot((a.lat - last[0]) * kyAt(a.lat), dlon(a.lon, last[1]) * kxAt(a.lat)) > .3) { tr.push([a.lat, a.lon, p.altM]); if (tr.length > 400) { tr.shift(); if (tracked === a.hex) trailDirty = true; } else if (tracked === a.hex) trailGrew = true; }
   } catch {} // רשומה אחת פגומה לא מפילה את כל הטעינה
  }
  for (const [hex, p] of planes) if (now - p.seen > 60000) { if (p.marker) map.removeLayer(p.marker); planes.delete(hex); if (hex !== picked) EXTRA.delete(hex); }
  for (const [h, at] of alertedAt) if (now - at > 3 * 3600000) alertedAt.delete(h);
  extraSweep(now);
}

// טעינה חדשה מבטלת קודמת; backoff בכשל
let loadSeq = 0, loadCtl = null, loadInFlight = false, nextLoadAt = 0;
async function load(force) {
  if (loadInFlight && !force) return;
  if (loadCtl) loadCtl.abort();
  const ctl = loadCtl = new AbortController(), seq = ++loadSeq;
  loadInFlight = true;
  try {
    const res = DEMO ? { ac: (await more(), demoData()), now: Date.now(), partial: false } : await fetchLive(ctl.signal);
    if (seq !== loadSeq) return;
    ingest(res.ac, res.age || 0);
    const hadFails = fails > 0;
    fails = 0; nextLoadAt = 0; lastDataAt = res.now || Date.now(); dataPartial = !!res.partial;
    if (noteKind === "data") $("note").hidden = true;
    if (hadFails && $("data-live")) $("data-live").textContent = t("dataBack"); // הכרזה לקורא מסך במעבר מצב בלבד
  } catch {
    if (seq !== loadSeq || ctl.signal.aborted) return;
    fails++;
    nextLoadAt = Date.now() + Math.min(8000 * 2 ** (fails - 1), 60000);
    note(t("noData"), true); // מהכשל הראשון, עם "נסה שוב"
  } finally { if (seq === loadSeq) loadInFlight = false; }
}

// ---------- חישובים ----------
const KX = () => kxAt(me[0]), KY = () => kyAt(me[0]);
function pos(p, cap = 90) {
  if (!p.trackKnown || !p.gsKnown) { p.hdg = p.track; p.rateNow = 0; return [p.lat0, p.lon0]; }
  const dt = Math.max(0, Math.min((Date.now() - p.t0) / 1000, cap)), rate = p.rate || 0; // על המפה עד 90 ש' בלי עדכון המטוס ממשיך לזוז ולא נעצר
  p.hdg = p.track + rate * (1 - .94 ** dt) / .061875; p.rateNow = rate * .94 ** dt;
  const o = pathOf(p.kmh, p.track, rate, dt, 5).at(-1);
  return [p.lat0 + o[1] / kyAt(p.lat0), p.lon0 + o[0] / kxAt(p.lat0)];
}
// מיקום הסמן: המחושב, ועוד שארית התיקון מהעדכון האחרון שדועכת תוך כשנייה וחצי
function shown(p) { const f = p.eAt && !REDUCED ? Math.exp((p.eAt - Date.now()) / (p.eTau || 600)) : 0; return f > .01 ? [p.lat + p.eLat * f, p.lon + p.eLon * f] : [p.lat, p.lon]; }
function enrich(p) {
  // חישובי ההתראה מנחשים קדימה רק עד PREDICT_MAX_S, כמו השרת, כדי ששניהם יתריעו באותו זמן
  let a = null;
  if ((Date.now() - p.t0) / 1000 > PREDICT_MAX_S) { const q = pos(p, PREDICT_MAX_S); a = [q[0], q[1], p.hdg, p.rateNow]; }
  [p.lat, p.lon] = pos(p);
  const la = a ? a[0] : p.lat, lo = a ? a[1] : p.lon;
  const x = dlon(lo, me[1]) * KX(), y = (la - me[0]) * KY();
  p.km = Math.hypot(x, y);
  // CPA מתעקם (cats.js, משותף עם השרת)
  p.motionKnown = !!(p.trackKnown && p.gsKnown);
  [p.cpaT, p.cpaKm] = p.motionKnown ? cpaOf(x, y, p.kmh, a ? a[2] : p.hdg ?? p.track, a ? a[3] : p.rateNow ?? p.rate ?? 0) : [-1, p.km];
  p.bearing = (Math.atan2(x, y) * 180 / Math.PI + 360) % 360; // לאיזה כיוון בשמיים להסתכל
  p.cats = CATS.filter(c => c.t(p)).map(c => c.id);
  p.planeWatch = (S.watchHex || []).some(w => w.h === p.hex); // מטוס מסוים שעוקבים אחריו
  p.followed = matchFlight(p.call, S.flights) || (p.planeWatch ? (p.call || p.reg || p.hex.toUpperCase()) : "");
  p.hot = (S.me || (typeof DEMO !== "undefined" && DEMO)) && (!!p.followed || p.cats.some(c => S.alerts.includes(c))); // בלי מיקום אמיתי אין "מתקרב אליך"
// אדום רק למתקרב באמת
  const nk = nearFor(p);
  p.approaching = p.hot && (p.km <= nk || (p.cpaT > 0 && p.cpaT <= S.lead * 60 + 120 && p.cpaKm <= nk));
  return p;
}
// מטוס במצוקה או טיסה שעוקבים אחריה מתריעים ממרחק גדול יותר, כמו בשרת
function nearFor(p) {
  return p.followed || (p.sos && S.alerts.includes("sos")) ? Math.max(S.near, SOS_KM) : S.near;
}
function catById(id) {
  return id === "flight" ? FLIGHT_CAT : CATS.find(c => c.id === id);
}
const dir = deg => tx("dirs")[Math.round(deg / 45) % 8];
const airline = p => AIRLINES_EN[p.pre] || (p.mil ? t("mil") : p.owner) || "";
const code = p => p.call || p.reg || p.hex.toUpperCase();
// על המפה ובכותרת: שם חברת התעופה. אם לא ידוע, מספר הטיסה.
const label = p => airline(p) || EXTRA.get(p.hex)?.route?.airline || code(p);

// ---------- ציור ----------
// צבע = מצב (צהוב אחד, נבחר אחר, בלי עיגול)
const GROUPS = {
  narrow:  { color: "#e99a12", he: "מטוס נוסעים", en: "Airliner" },
  wide:    { color: "#e86a17", he: "רחב גוף / ענק", en: "Wide-body / giant" },
  cargo:   { color: "#b45309", he: "מטען", en: "Cargo" },
  mil:     { color: "#c026d3", he: "קרב / צבאי", en: "Fighter / military" },
  heli:    { color: "#0f766e", he: "מסוק", en: "Helicopter" },
  small:   { color: "#3f9e4d", he: "קטן / מדחף", en: "Small / propeller" },
  biz:     { color: "#2f7fc4", he: "מטוס מנהלים", en: "Business jet" },
  unknown: { color: "#7a8794", he: "לא ידוע", en: "Unknown" }
};
const PLANE_YELLOW = "#eda100", SELECTED_COLOR = "#f04e23", SOS_COLOR = "#dc2626"; // צהוב אחד לכולם כמו FR; רק נבחר בצבע אחר
const groupColor = g => S.colorByType ? GROUPS[g].color : PLANE_YELLOW;
function planeGroup(p) {
  const c = p.info.c;
  if (c === "fighter" || p.mil || p.info.mil) return "mil";
  if (c === "heli") return "heli";
  if (p.info.cargo || CARGO.has(p.pre)) return "cargo";
  if (c === "wide" || c === "giant") return "wide";
  if (c === "biz") return "biz";
  if (c === "small" || c === "prop") return "small";
  if (c === "narrow") return "narrow";
  return "unknown";
}
const SHAPES = {
  // צלליות SVG בסגנון Flightradar, בלי עיגול
  jet: '<path d="M0-9.8c.55.9.8 2.1.8 3.6v4l7.1 4.6v1.6L.8 2.7v3.4l2.3 2.1v1.1L.7 8.5 0 9.6-.7 8.5l-2.4.8V8.2L-.8 6.1V2.7L-7.9 5V3.4L-.8-1.2v-4c0-1.5.25-2.7.8-3.6z"/><ellipse class="eng" cx="-3.3" cy="2.1" rx=".65" ry="1.25" transform="rotate(38 -3.3 2.1)"/><ellipse class="eng" cx="3.3" cy="2.1" rx=".65" ry="1.25" transform="rotate(-38 3.3 2.1)"/>',
  wide: '<path d="M0-9.9c.75.9 1.1 2.2 1.1 3.9v3.7l7.6 5v1.7L1.1 2.5v3.5l2.7 2.4v1.2L.8 8.7 0 9.8-.8 8.7l-3 .9V8.4L-1.1 6V2.5L-8.7 4.4V2.7l7.6-5V-6c0-1.7.35-3 1.1-3.9z"/><ellipse class="eng" cx="-3.4" cy="1.9" rx=".7" ry="1.35" transform="rotate(38 -3.4 1.9)"/><ellipse class="eng" cx="3.4" cy="1.9" rx=".7" ry="1.35" transform="rotate(-38 3.4 1.9)"/><ellipse class="eng" cx="-6.1" cy="3.3" rx=".6" ry="1.15" transform="rotate(38 -6.1 3.3)"/><ellipse class="eng" cx="6.1" cy="3.3" rx=".6" ry="1.15" transform="rotate(-38 6.1 3.3)"/>',
  fighter: '<path d="M0-9.8c.5 1.5.8 3.2.8 5l6.1 6.5v1.4L2.2 2.6l.7 5L0 6.4l-2.9 1.2.7-5-4.7.5V1.7l6.1-6.5c0-1.8.3-3.5.8-5z"/>',
  prop: '<path d="M0-8.4c.55.7.85 1.8.85 3.1v2.4l7 1.7v1.4L.85.4v4.7l2.6 1.7v1.1L.65 7.2 0 7.9-.65 7.2l-2.85.7V6.8L-.85 5.1V.4L-7.85.2V-1.2l7-1.7v-2.4c0-1.3.3-2.4.85-3.1z"/>',
  heli: '<path class="rotor" d="M-7.8-7 7.8.6M7.8-7-7.8.6"/><path d="M0-6.4c1.35 0 2.2 1.5 2.2 3.2 0 1.5-.8 2.6-1.75 3.2l.35 6.2 1.5 1.9v.9L.35 9.1 0 9.6-.35 9.1l-1.95.9v-.9l1.5-1.9.35-6.2c-.95-.6-1.75-1.7-1.75-3.2 0-1.7.85-3.2 2.2-3.2z"/>'
};
const shapeFor = g => g === "heli" ? SHAPES.heli : g === "mil" ? SHAPES.fighter : g === "wide" || g === "cargo" ? SHAPES.wide : g === "small" ? SHAPES.prop : SHAPES.jet;
// גודל בסיס 30px ב-CSS כמו Flightradar
const SIZE = { wide: 1.14, cargo: 1.1, mil: .98, narrow: 1, biz: .86, small: .82, heli: .94, unknown: .9 };
// שורת התווית השנייה: גובה (FL או מטרים נמוך), מגמת גובה ומהירות
function labelDetail(p) {
  const alt = p.altM == null ? "" : p.altM < 1000 ? Math.round(p.altM) + "m" : "FL" + Math.round(p.altM / 30.48);
  const trend = !p.vsKnown ? "" : p.vs > 2 ? "▲" : p.vs < -2 ? "▼" : "";
  const spd = p.gsKnown ? Math.round(p.kmh) + "" : "";
  // מטוס במצוקה: סימן שלא תלוי רק בצבע
  return [p.sos ? "🆘" : "", alt + trend, spd].filter(Boolean).join(" · ");
}
function drawLegend() {
  const el = $("legend"); if (!el) return;
  const row = (color, name, shape = SHAPES.jet) => `<div class="lg-row"><svg class="lg-shape" viewBox="-10 -10 20 20" aria-hidden="true" style="--c:${color}">${shape}</svg>${esc(name)}</div>`;
  // המקרא מראה את הצללית עצמה, לא רק נקודת צבע. בברירת מחדל רק מה שרואים
  const shapeRow = (id, g) => row(g.color, S.lang === "en" ? g.en : g.he, shapeFor(id));
  el.innerHTML = `<h2>${esc(t("legend"))}</h2>`
    + (S.colorByType ? Object.entries(GROUPS).map(([id, g]) => shapeRow(id, g)).join("")
      : row(PLANE_YELLOW, t("lgPlane")))
    + row(SOS_COLOR, t("lgSos"))
    + row(SELECTED_COLOR, t("lgSel"));
}
$("legend-btn").addEventListener("click", e => {
  e.stopPropagation();
  $("layers").hidden = true; $("layers-btn").setAttribute("aria-expanded", "false"); $("infobox").hidden = true;
  const h = !$("legend").hidden;
  $("legend").hidden = h;
  e.currentTarget.setAttribute("aria-expanded", !h);
});
let picked = null, tracked = null; // tracked: המטוס שהעקבות שלו מוצגות, נשאר גם אחרי סגירת הפרטים

let tickN = 0;
function tick() {
  tickN++;
  // ברקע או בהגדרות לא מציירים מפה: רק מחשבים ומתריעים.
  // ברקע בלי הרשאת התראות אין מה להתריע, ועם הרשאה מספיק לחשב כל 5 שניות
  if (document.hidden || !$("settings").hidden) {
    if (document.hidden && (!canNotify() || tickN % 5)) return;
    for (const p of planes.values()) enrich(p);
    checkAlerts();
    return;
  }
  const view = map.getBounds().pad(.25); // סמנים מחוץ למסך לא מתעדכנים ב-DOM
  let n = 0;
  // בהפסקת חיבור לא מוחקים את כולם בבת אחת: הם נשארים חיוורים עד שהנתונים חוזרים
  const outage = !DEMO && lastDataAt && Date.now() - lastDataAt > 30000;
  if (!outage) for (const [hex, p] of planes) if (Date.now() - p.seen > 90000) { if (p.marker) map.removeLayer(p.marker); planes.delete(hex); }
  for (const p of planes.values()) {
    enrich(p);
    if (p.km <= 90 && !p.stale) n++; // אותו רדיוס כמו רשימת הקרובים; מיקום ישן לא נספר כחי
    const g = planeGroup(p);
    if (!p.marker) {
      p.marker = L.marker([p.lat, p.lon], { icon: L.divIcon({ className: "", html: `<div class="ac"><svg viewBox="-10 -10 20 20" aria-hidden="true">${shapeFor(g)}</svg><span class="cs"><b></b><i></i></span></div>`, iconSize: [0, 0] }), keyboard: true, title: label(p) }).addTo(map); // מקלדת ושלט טלוויזיה מגיעים למטוס ב-Tab ופותחים ב-Enter
      p.marker.on("click", () => pick(p.hex));
      const mel = p.marker.getElement();
      if (mel) {
        mel.setAttribute("role", "button");
        mel.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); lastFocus = mel; pick(p.hex); } });
      }
      p.group = g;
    } else {
      p.marker.setLatLng(shown(p));
      if (p.group !== g) { // הסוג התגלה באיחור: מחליפים צורה
        p.group = g;
        const svg = p.marker.getElement()?.querySelector("svg");
        if (svg) svg.innerHTML = shapeFor(g);
      }
    }
    const el = p.marker.getElement();
    if (el && (picked === p.hex || view.contains([p.lat, p.lon]))) {
      const ac = el.firstChild, dim = S.only && !p.hot && picked !== p.hex, name = label(p);
      const cls = "ac g-" + g + (p.stale || outage ? " stale" : "") + (p.hot && !p.stale ? " hot" : "") + (p.approaching && !p.stale ? " near" : "") + (p.sos && !p.stale ? " sos" : "") + (picked === p.hex ? " sel" : "") + (dim ? " dim" : "") + (ac.classList.contains("nolab") ? " nolab" : "");
      if (ac.className !== cls) ac.className = cls;
      const col = picked === p.hex ? SELECTED_COLOR : p.sos && !p.stale ? SOS_COLOR : groupColor(g); // מצב בצבע הצללית בלבד, בלי עיגול
      if (ac.dataset.c !== col) { ac.dataset.c = col; ac.style.setProperty("--c", col); }
      // זווית רציפה: מעבר דרך הצפון (359 -> 1) מסתובב 2 מעלות ולא סיבוב שלם
      const want = p.hdg ?? p.track; p.rot = p.rot == null ? want : p.rot + ((((want - p.rot) % 360) + 540) % 360 - 180);
      const svg = ac.querySelector("svg"), tr = `rotate(${Math.round(p.rot * 10) / 10}deg) scale(${SIZE[g] || 1})`;
      if (svg.style.transform !== tr) svg.style.transform = tr;
      const cs = ac.querySelector(".cs"), detail = labelDetail(p);
      if (cs.firstChild.textContent !== name) cs.firstChild.textContent = name;
      if (cs.lastChild.textContent !== detail) cs.lastChild.textContent = detail;
      const lc = picked === p.hex ? SELECTED_COLOR : groupColor(g);
      if (cs.dataset.c !== lc) { cs.dataset.c = lc; cs.style.setProperty("--c", lc); }
      // סמן מוסתר לא נשאר בסדר הטאב, והשם הנגיש מתעדכן כשהחברה מתגלה
      if (el.title !== name) el.title = name;
      const aria = `${name}, ${typeName(p)}, ${p.km.toFixed(1)} ${t("km")}${p.sos ? ", " + t("sos_" + p.sos).replace(/^🆘\s*/, "") : ""}`;
      if (el.getAttribute("aria-label") !== aria) el.setAttribute("aria-label", aria);
      const tab = dim ? -1 : 0;
      if (el.tabIndex !== tab) { el.tabIndex = tab; if (dim && document.activeElement === el) el.blur(); }
      if (dim) el.setAttribute("aria-hidden", "true"); else el.removeAttribute("aria-hidden");
    }
  }
  const state = dataState();
  const countText = state === "loading" ? t("loading") : state === "error" ? t("statusError") : t(S.me || DEMO ? "count" : "countArea", { n });
  drawInactive();
  if ($("count").textContent !== countText) $("count").textContent = countText;
  const st = $("status"), age = lastDataAt ? Math.round((Date.now() - lastDataAt) / 1000) : null;
  const stText = state === "demo" ? t("statusDemo") : state === "loading" ? t("statusWait") : state === "error" ? t("statusError")
    : (fails ? t("statusError") + " · " : "") + t(age > 30 ? "statusStale" : "statusFresh", { s: age }) + (dataPartial ? " · " + t("statusPartial") : srcList.length ? " · " + srcList.map(s => s.name).join(", ") : "");
  if (st.textContent !== stText) st.textContent = stText;
  st.classList.toggle("stale", state === "loading" || state === "error" || age > 30);
  layoutLabels();
  checkAlerts();
  if (!$("nearlist").hidden && tickN % 3 === 0 && !document.activeElement?.closest?.("#nearlist-body")) drawNearList(); // מרחקים חיים כל 3 שניות, בלי לגנוב פוקוס
  if (picked) { drawSheet(); if (tickN % 10 === 0) loadExtra(picked); } // אות קריאה שהגיעה מאוחר או כשל קודם: עוד ניסיון
  retryFocus();
  if (following && REDUCED && picked && planes.has(picked)) { const fp = planes.get(picked); centerAbove([fp.lat, fp.lon], { animate: false }); } // עם תנועה: בכל פריים
  if (tracked) drawTrackSoon();
}
// תוויות לפי זום, בלי חפיפה
function layoutLabels() {
  const zoom = map.getZoom();
  document.body.classList.toggle("zlow", zoom < 10);
  const items = [];
  for (const p of planes.values()) {
    const el = p.marker?.getElement(), ac = el?.firstChild;
    if (!ac) continue;
    const must = picked === p.hex || p.hot;
    if (!S.labels || (zoom < 8 && !must) || ac.classList.contains("dim")) { ac.classList.add("nolab"); continue; }
    const pt = map.latLngToContainerPoint([p.lat, p.lon]), sz = map.getSize();
    if (!must && (pt.x < -40 || pt.y < -40 || pt.x > sz.x + 40 || pt.y > sz.y + 40)) continue; // מחוץ למסך: לא מחשבים תווית
    const name = label(p), detail = zoom >= 10 ? labelDetail(p) : "";
    const w = Math.max(name.length, detail.length) * 7 + 16, h = detail ? 34 : 20;
    items.push({ ac, must, force: picked === p.hex, km: p.km, boxR: [pt.x + 11, pt.y - h / 2, pt.x + 11 + w, pt.y + h / 2], boxL: [pt.x - 11 - w, pt.y - h / 2, pt.x - 11, pt.y + h / 2] });
  }
  items.sort((a, b) => (b.force - a.force) || (b.must - a.must) || (a.km - b.km));
  const placed = [];
  // תווית לא נוחתת על ה-HUD: כפתורים, מונה, סטטוס ובאנרי התראה הם מכשולים
  const mapRect = map.getContainer().getBoundingClientRect();
  for (const el of document.querySelectorAll(".hud,.alerts,.zoomctl,.areanote")) {
    if (el.hidden || !el.children.length && el.classList.contains("alerts")) continue;
    const r = el.getBoundingClientRect();
    if (r.width) placed.push([r.left - mapRect.left, r.top - mapRect.top, r.right - mapRect.left, r.bottom - mapRect.top]);
  }
  const W = map.getSize().x;
  for (const it of items) {
    const hitBox = box => placed.some(b => box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1]);
    const hitR = it.boxR[2] > W - 2 || hitBox(it.boxR), hitL = it.boxL[0] < 2 || hitBox(it.boxL);
    const left = hitR && !hitL; // צפוף מימין (נתב"ג): התווית עוברת לצד השני של המטוס במקום לחפוף
    it.box = left ? it.boxL : it.boxR;
    it.ac.classList.toggle("lab-left", left);
    const hit = left ? hitL : hitR;
    it.ac.classList.toggle("nolab", hit && !it.force);
    const lab = it.ac.querySelector(".cs");
    if (lab && !it.ac.classList.contains("nolab")) {
// הזזת תווית בלי מדידה
      const shift = it.box[0] < 4 ? 4 - it.box[0] : it.box[2] > W - 4 ? W - 4 - it.box[2] : 0;
      const tf = shift ? `translateX(${Math.round(shift)}px)` : "";
      if (lab.style.transform !== tf) lab.style.transform = tf;
    }
    if (!hit || it.force) placed.push(it.box);
  }
}
// תנועה חלקה בין עדכוני הנתונים
const REDUCED = matchMedia("(prefers-reduced-motion: reduce)").matches;
let moveAt = 0;
function moveMarkers(ts) {
  if (!REDUCED) requestAnimationFrame(moveMarkers);
  // לפי קצב המסך, עד כ-30 פעם בשנייה: תנועה רציפה גם בזום קרוב, בלי לשרוף סוללה
  if (ts - moveAt < 33 || document.hidden || !$("settings").hidden) return;
  moveAt = ts;
  if (following && picked && planes.has(picked)) { const fp = planes.get(picked); [fp.lat, fp.lon] = pos(fp); centerAbove(shown(fp), { animate: false }); }
  const v = map.getBounds().pad(.25);
  for (const p of planes.values()) {
    if (!p.marker) continue;
    [p.lat, p.lon] = pos(p);
    if (!v.contains([p.lat, p.lon])) continue; // מחוץ למסך: בלי כתיבה ל-DOM
    const s = shown(p);
    p.marker.setLatLng(s);
    // סוף השובל של המטוס הנבחר נשאר צמוד לסמן
    if (p.hex === tracked && typeof liveSeg !== "undefined" && liveSeg) { const ll = liveSeg.getLatLngs(); if (ll.length) liveSeg.setLatLngs([ll[0], s]); }
  }
}
map.on("zoomend moveend", layoutLabels);

let following = false, smOpen = false;
// מצב ההתראה נשמר לגיליון
let alertCtx = null, pendingFocus = null;
const alertCtxByHex = new Map();
function ctxOf(p, cat) {
  return { hex: p.hex, name: label(p), type: typeName(p), cat: cat?.id || "", ...(p.sos ? { sos: p.sos } : {}), ...(p.followed ? { flight: p.followed } : {}), at: Date.now(),
    km: Math.round(p.km * 10) / 10, cpaKm: Math.round((p.cpaT > 0 ? p.cpaKm : p.km) * 10) / 10,
    cpaT: Math.round(p.cpaT), bearing: Math.round(p.bearing) };
}
// גובה האזור הגלוי מעל גיליון הפרטים. offsetHeight מתעלם מהאנימציה
const WIDE = matchMedia("(min-width: 1000px)");
// במסך רחב הגיליון עומד בצד
const sheetSide = () => { const sh = $("sheet"); return WIDE.matches && sh && !sh.hidden ? sh.offsetWidth + 16 : 0; };
function sheetTopY() {
  const sh = $("sheet"), h = map.getSize().y;
  if (!sh || sh.hidden || WIDE.matches) return h;
  return Math.max(200, Math.min(h, Math.round(h - sh.offsetHeight)));
}
// מרכז מעל הגיליון
function centerAbove(ll, opts) {
  const pt = map.latLngToContainerPoint(ll), w = map.getSize().x, side = sheetSide();
  const cx = side ? (document.dir === "rtl" ? side + (w - side) / 2 : (w - side) / 2) : w / 2;
  map.panBy([pt.x - cx, pt.y - (80 + sheetTopY()) / 2], opts);
}
function framePlane(p) {
  // המטוס ואני, מעל הגיליון האמיתי
  const h = map.getSize().y, bottom = Math.min(h - sheetTopY() + 30, h - 180);
  if (S.me) map.fitBounds(L.latLngBounds([me, [p.lat, p.lon]]), { paddingTopLeft: [50, 90], paddingBottomRight: [50, Math.max(60, bottom)], maxZoom: 11 });
  else { map.setView([p.lat, p.lon], Math.max(map.getZoom(), 9), { animate: false }); centerAbove([p.lat, p.lon], { animate: false }); }
}
function alertStatusHtml(p) {
  const c = alertCtx; if (!c || c.hex !== picked) return "";
  const cat = catById(c.cat);
  const at = new Date(c.at).toLocaleTimeString(S.lang === "he" ? "he-IL" : "en-US", { hour: "2-digit", minute: "2-digit" });
  const lines = [`<b>${t("alertWhy")}</b> · ${t("alertAt", { t: at })}`];
  if (cat) lines.push(esc(t("alertCat", { c: catName(cat) })));
  if (p) {
    lines.push(esc(t("alertNow", { km: p.km.toFixed(1) })));
    // שני מרחקים רק כשהם באמת שונים
    if (p.cpaT > 60 && Math.abs(p.cpaKm - p.km) >= 1) lines.push(esc(t("alertPass", { d: p.cpaKm.toFixed(1), when: t("in", { t: mins(p.cpaT) }) })));
    else if (p.cpaT > 0) {}
    else if (p.km <= nearFor(p)) lines.push(esc(t("overNow")));
    else lines.push(esc(t("alertPassed")));
    if (p.km >= 2) lines.push(esc(lookLine(p)));
  } else {
    lines.push(esc(t("alertGone")));
    if (Number.isFinite(c.km)) lines.push(esc(t("alertLast", { km: c.km, d: c.cpaKm })));
    if (c.km >= 2 && Number.isFinite(c.bearing)) lines.push(esc(t("look", { d: dir(c.bearing) })));
  }
  return `<div class="alert-status">${lines.join("<br>")}</div>`; // בלי role=status: מתעדכן כל שנייה ולא צריך להיות מוקרא כל פעם
}
function pick(hex, ctx) {
  picked = tracked = hex; following = false; smOpen = false;
  alertCtx = ctx || alertCtxByHex.get(hex) || (alertCtx?.hex === hex ? alertCtx : null);
// חלון רשימה אחד בכל פעם
  if (LISTS.some(id => !$(id).hidden)) { for (const id of LISTS) $(id).hidden = true; setNav("nav-map"); }
  $("sheet").hidden = false; $("sheet").classList.remove("min"); document.body.classList.add("sheet-open"); if (!$("sheet").contains(document.activeElement)) lastFocus = document.activeElement;
  $("sheet").innerHTML = `<button class="x" aria-label="${t("close")}">✕</button><div class="top"></div><div class="sheet-btns"><button class="follow" aria-pressed="false"></button><button class="skyptr-btn"></button><button class="watch" aria-pressed="false"></button></div><button class="smore" aria-expanded="false" aria-controls="smbox"></button><div class="smbox" id="smbox" hidden><button class="share"></button><button class="pwatch" aria-pressed="false"></button><div class="sdet"></div></div><div class="live"></div><div class="extra"></div>`;
  drawSheet(); drawExtra(); loadExtra(hex); trailDirty = true; tick();
  const p = planes.get(hex); // המטוס נשאר גלוי מעל הגיליון, לא מאחוריו
// פוקוס לגיליון הנפתח
  $("sheet").setAttribute("role", "dialog"); $("sheet").setAttribute("aria-label", p ? typeName(p) : t("aircraft"));
  $("sheet").querySelector(".x")?.focus({ preventScroll: true });
  if (p && !DEMO && albumAdd(p)) note(t("albumNew", { name: typeName(p) }), false, "explain"); // מדבקה חדשה באלבום
  if (p && ctx) framePlane(p);
  else if (p) { if (WIDE.matches) centerAbove([p.lat, p.lon], { animate: !REDUCED }); else { const pt = map.latLngToContainerPoint([p.lat, p.lon]); map.panBy([0, pt.y - (80 + sheetTopY()) / 2], { animate: !REDUCED }); } }
}
// מרחק ק"מ בין שתי נקודות [lat, lon]
function distKm(a, b) { return Math.hypot((a[0] - b[0]) * kyAt(a[0]), dlon(a[1], b[1]) * kxAt(a[0])); }
// התקדמות במסלול: אחוז מהדרך, מרחק שנשאר וזמן משוער לנחיתה
function routeProgress(from, to, here, kmh) {
  const done = distKm(from, here), left = distKm(here, to), total = done + left;
  return { pct: total > 0 ? Math.min(100, Math.max(0, Math.round(done / total * 100))) : 0,
           leftKm: left, etaSec: kmh > 50 ? left / kmh * 3600 : null };
}
function drawSheet() {
  const p = planes.get(picked), sh = $("sheet"), top = sh.querySelector(".top"), live = sh.querySelector(".live");
  if (!top) return;
  sh.querySelector(".x").setAttribute("aria-label", t("close"));
  const btn = (sel, txt, label, pressed, hidden) => { const b = sh.querySelector(sel); if (!b) return; b.textContent = txt; if (label) b.setAttribute("aria-label", label); if (pressed != null) b.setAttribute("aria-pressed", pressed); b.hidden = hidden; };
  btn(".share", t("share"), null, null, !p);
  btn(".follow", t("followShort"), t("follow"), following, !p);
  btn(".watch", t("watchShort"), t("watchBtn"), !!(p && isWatched(p)), DEMO || !p || flightNorm(p.call).length < 3); // קצרה/דוגמה: לא נשמר
  btn(".skyptr-btn", t("ptrShort"), t("ptrBtn"), null, !p || !("DeviceOrientationEvent" in window) || !matchMedia("(pointer: coarse)").matches); // מצפן: מגע+חיישן
  btn(".pwatch", t("pwatchBtn"), null, !!(p && hexWatched(p.hex)), DEMO || !p);
  const mb = sh.querySelector(".smore"), mbox = sh.querySelector(".smbox");
  if (mb && mbox) { mb.textContent = t("sheetMore"); mb.setAttribute("aria-expanded", smOpen); mb.hidden = !p; mbox.hidden = !p || !smOpen; }
  if (!p) { // מטוס שעזב: שם ופרטי ההתראה האחרונים, לא מסך ריק
    const c = alertCtx?.hex === picked ? alertCtx : null;
    top.dataset.k = "";
    top.innerHTML = `<h2><bdi>${esc(c?.name || t("left"))}</bdi></h2>` + (c?.type ? `<p class="model"><bdi>${esc(c.type)}</bdi></p>` : "");
    live.innerHTML = alertStatusHtml(null) || `<p class="eta">${t("alertGone")}</p>`;
    return;
  }
  const g = planeGroup(p), tags = (p.followed ? `<span class="tag hot">${FLIGHT_CAT.icon} ${esc(t("followTag"))}</span>` : "") + CATS.filter(c => p.cats.includes(c.id) && c.id !== "over").map(c => `<span class="tag${S.alerts.includes(c.id) ? " hot" : ""}">${c.icon} ${esc(catName(c))}</span>`).join("");
  const eta = p.cpaT > 0 && p.cpaT < 1800 ? `<p class="eta">${t("eta", { t: mins(p.cpaT), d: p.cpaKm.toFixed(1) })}</p>` : p.km < 3 ? `<p class="eta">${t("overNow")}</p>` : "";
  const kf = (S.lang === "en" ? KIDFACT_TYPE_EN : KIDFACT_TYPE)[p.t] || (S.lang === "en" ? KIDFACT_EN : KIDFACT)[p.info.c], fact = kf ? `<p class="fact">💡 ${kf}</p>` : "";
  const name = label(p), cd = code(p);
  const head = `<h2><span class="gdot" style="--c:${groupColor(g)}"></span><bdi>${esc(name)}</bdi></h2><p class="model"><bdi>${esc(typeName(p))}</bdi>${cd !== name ? " · <bdi>" + esc(cd) + "</bdi>" : ""}${p.reg && p.reg !== cd ? " · <bdi>" + esc(p.reg) + "</bdi>" : ""}</p>`;
  if (top.dataset.k !== head) { top.dataset.k = head; top.innerHTML = head; }
  const r = EXTRA.get(p.hex)?.route;
  let routeHtml = "";
  if (r?.from?.lat != null && r?.to?.lat != null) {
    const pr = routeProgress([r.from.lat, r.from.lon], [r.to.lat, r.to.lon], [p.lat, p.lon], p.kmh);
    const place = a => `<b>${esc(a.iata || a.icao || "")}</b><span>${esc([a.city || a.name, a.country].filter(Boolean).join(", "))}</span>`;
    routeHtml = `<div class="route2"><div class="apt2">${place(r.from)}</div><div class="prog"><div class="bar"><div class="fill" style="width:${pr.pct}%"></div><span class="plane-at" style="inset-inline-start:${pr.pct}%">✈</span></div><div class="prog-txt">${pr.pct}% · ${esc(t("remaining", { km: fmt(pr.leftKm) }))}${pr.etaSec ? " · " + esc(t("etaDest", { t: dur(pr.etaSec) })) : ""}</div></div><div class="apt2 end">${place(r.to)}</div></div>`;
  }
  const trend = !p.vsKnown ? "" : p.vs < -2 ? " ▼" : p.vs > 2 ? " ▲" : "";
  const altTxt = p.altM == null ? "—" : `${fmt(p.altM)} ${t("m")}${trend}<small>${fmt(p.altM / .3048)} ${t("ft")}</small>`;
  const vsTxt = p.vsKnown ? `${p.vs > 0 ? "+" : ""}${fmt(p.vs * 60)} ${t("mpm")}` : "—";
  const hist = !!EXTRA.get(p.hex)?.track;
  const sosHtml = p.sos ? `<div class="sos-banner"><b>${esc(t("sos_" + p.sos))}</b><br>${esc(t("sosWhat_" + p.sos))}</div>` : "";
  const liveHtml = `${sosHtml}${alertStatusHtml(p)}${routeHtml}${eta}
  <div class="grid3">
    <div><span>${t("alt")}</span>${altTxt}</div>
    <div><span>${t("speed")}</span>${p.gsKnown ? fmt(p.kmh) + " " + t("kmh") : "—"}</div>
    <div><span>${t("vspeed")}</span>${vsTxt}</div>
    <div><span>${t("heading")}</span>${p.trackKnown ? Math.round(p.track) + "° " + dir(p.track) : "—"}</div>
    <div><span>${t("dist")}</span>${p.km.toFixed(1)} ${t("km")}</div>
    <div><span>${t("reg")}</span>${esc(p.reg || "—")}</div>
  </div>`;
  if (live.dataset.k !== liveHtml) { live.dataset.k = liveHtml; live.innerHTML = liveHtml; }
  const det = sh.querySelector(".sdet");
  if (det) { const detHtml = `${window.seeLine ? seeLine(p) : ""}<div class="tags">${tags}</div><div class="trailkey"><span>${t("lowAlt")}</span><div class="grad"></div><span>${t("highAlt")}</span><em>${esc(t(hist ? "trailHist" : "trailSession"))}</em></div>${fact}`;
    if (det.dataset.k !== detHtml) { det.dataset.k = detHtml; det.innerHTML = detHtml; } }
}

let trailDirty = false, trailGrew = false, trackLayer = null, liveSeg = null, trackBuilt = null; // trailGrew: נוספו נקודות בסוף, מציירים רק אותן
// ציור העקבות והמסלול (drawTrack) נמצא ב-more.js ונטען כשבוחרים מטוס
const drawTrackSoon = () => typeof drawTrack === "function" ? drawTrack() : more().then(() => tracked && drawTrack(), () => {});

// ---------- תמונה ומסלול ----------
// תמונת Planespotters עם קרדיט
// המסלול מגיע מהשרת שלנו (/api/route), לפי מספר הטיסה.
const EXTRA = new Map(); // hex -> {route, photo, track, ...at} מוגבל LRU+TTL, לא גדל לנצח
const EXTRA_MAX = 60, EXTRA_TTL = 30 * 60000;
function extraGet(hex) {
  let x = EXTRA.get(hex);
  if (x) { EXTRA.delete(hex); EXTRA.set(hex, x); x.at = Date.now(); return x; } // LRU touch
  x = { route: null, photo: null, track: null, photoAt: 0, routeAt: 0, trackAt: 0, at: Date.now() };
  EXTRA.set(hex, x);
  while (EXTRA.size > EXTRA_MAX) {
    const oldest = [...EXTRA.keys()].find(k => k !== picked);
    if (!oldest) break;
    EXTRA.delete(oldest);
  }
  return x;
}
function extraSweep(now = Date.now()) {
  for (const [hex, x] of EXTRA) if (hex !== picked && now - (x.at || 0) > EXTRA_TTL) EXTRA.delete(hex);
}
function loadExtra(hex) {
  const p = planes.get(hex);
  if (!p) return;
  const x = extraGet(hex);
  if (DEMO) { // במצב דוגמה מציגים מסלול לדוגמה, כדי לראות איך הגיליון נראה באמת
    if (!x.route) x.route = { airline: "", from: { iata: "TLV", city: S.lang === "en" ? "Tel Aviv" : "תל אביב", country: "", lat: 32.0055, lon: 34.8854 },
      to: { iata: "LHR", city: S.lang === "en" ? "London" : "לונדון", country: "", lat: 51.47, lon: -0.4543 } };
    return;
  }
  const redraw = () => { if (picked === hex) { drawExtra(); drawSheet(); trailDirty = true; drawTrackSoon(); } };
  const now = Date.now(), retryMs = 60000; // תוך כדי שהגיליון פתוח מנסים שוב כל דקה (tick קורא כאן כל 10 שניות)
  loadPhoto(hex, redraw);
  // כשל או תשובה ריקה אינם סופיים
  if (!x.track && now - x.trackAt > retryMs && typeof API_URL === "string" && API_URL && /^[0-9a-f]{6}$/.test(hex)) {
    x.trackAt = now;
    fetch(`${API_URL.replace(/\/$/, "")}/track?hex=${hex}`).then(r => r.ok ? r.json() : null)
      .then(j => { if (j?.track?.points?.length > 1) { x.track = j.track; redraw(); } }).catch(() => {});
  }
  const call = (p.call || "").toUpperCase();
  if (x.routeCall && x.routeCall !== call) { x.route = null; x.routeAt = 0; } // אותה כתובת, טיסה אחרת: מסלול ישן לא נשאר
  x.routeCall = call;
  if (!x.route && now - x.routeAt > retryMs && typeof API_URL === "string" && API_URL && /^[A-Z0-9]{3,8}$/.test(call)) {
    x.routeAt = now;
    fetch(`${API_URL.replace(/\/$/, "")}/route?call=${call}`).then(r => r.ok ? r.json() : null)
      .then(j => { if (j?.route?.from && j.route.to) { x.route = j.route; redraw(); } }).catch(() => {});
  }
}
function drawExtra() {
  const box = $("sheet").querySelector(".extra");
  if (!box) return;
  const ph = EXTRA.get(picked)?.photo;
  const html = ph ? `<figure class="photo"><a href="${esc(ph.link)}" target="_blank" rel="noopener"><img src="${esc(ph.src)}" alt="${esc(label(planes.get(picked) || { hex: picked }))}"></a><figcaption>${esc(t("photoBy", { n: ph.by }))}</figcaption></figure>` : "";
  if (box.dataset.k !== html) { box.dataset.k = html; box.innerHTML = html; }
}

function unpick() { picked = null; alertCtx = null; pendingFocus = null; following = false; $("sheet").hidden = true; document.body.classList.remove("sheet-open"); trailDirty = true; tick(); }
$("sheet").addEventListener("click", e => {
  if (e.target.closest(".x")) { unpick(); const f = lastFocus; lastFocus = null; (f && f.isConnected && f !== document.body ? f : $("count")).focus(); return; }
  if (e.target.closest(".smore")) { smOpen = !smOpen; drawSheet(); return; }
  if (e.target.closest(".follow")) { following = !following; const p = planes.get(picked); if (following && p) centerAbove([p.lat, p.lon]); drawSheet(); }
  if (e.target.closest(".share") && picked) { const h = picked; more().then(() => sharePlane(h)).catch(lazyFail); }
  if (e.target.closest(".watch") && picked) { const p = planes.get(picked); if (p) toggleWatch(p); }
  if (e.target.closest(".skyptr-btn") && picked) openPointer(picked);
  if (e.target.closest(".pwatch") && picked) { const p = planes.get(picked); if (p) togglePlaneWatch(p); }
});
// מעקב לפי אות קריאה
function toggleWatch(p) {
  const f = flightNorm(p.call); if (DEMO || f.length < 3) return;
  if (isWatched(p)) S.flights = S.flights.filter(x => x !== f && x !== p.followed);
  else if (S.flights.length >= FLIGHTS_MAX) { note(t("flightsFull", { n: FLIGHTS_MAX }), false, "explain"); return; }
  else { S.flights = [...S.flights, f]; note(t("watchAdded", { f }), false, "explain"); }
  save(); pushSync(true); tick(); drawFlights();
}
// "איפה הוא בשמיים?": pointer.js נטען רק בהקשה
// קבצי lazy בהקשה בלבד
const lazyJs = {};
const more = () => loadJs("more.js"); // אלבום, היסטוריה, שיתוף, משוב, מה חדש ונתוני דוגמה: נטען רק כשצריך
const lazyFail = () => note(t("lazyFail"), false, "explain");
function loadJs(f) {
  // timeout ללחיצה (ממצא 15); סקריפט תקוע מוסר לניסיון חוזר, more.js מוגן מכפילות.
  if (!lazyJs[f]) lazyJs[f] = new Promise((ok, bad) => {
    const sc = document.createElement("script"); sc.src = f; lazyJs[f + "#el"] = sc;
    sc.onload = () => { sc.dataset.loaded = "1"; ok(); };
    sc.onerror = () => { delete lazyJs[f]; bad(new Error(f)); };
    document.head.appendChild(sc);
  });
  return Promise.race([lazyJs[f], new Promise((_, bad) => setTimeout(() => {
    const sc = lazyJs[f + "#el"];
    if (sc && !sc.dataset.loaded) { sc.remove(); delete lazyJs[f]; delete lazyJs[f + "#el"]; }
    bad(new Error(f + " timeout"));
  }, 10000))]);
}
function openPointer(hex) {
  const lastFocusPtr = document.activeElement;
  loadJs("pointer.js").then(() => window.openSkyPointer({
    target: () => { const p = planes.get(hex); return p ? { bearing: p.bearing, elev: p.altM > 0 && p.km > 0 ? Math.atan2(p.altM, p.km * 1000) * 180 / Math.PI : 0, name: label(p) } : null; },
    lang: S.lang, close: t("close"), noSensor: t("ptrNoSensor"),
    onClose: () => lastFocusPtr && lastFocusPtr.focus && lastFocusPtr.focus()
  })).catch(lazyFail);
}
// מטוס מסוים (hex): התראה בכל טיסה שלו
function togglePlaneWatch(p) {
  if (DEMO) return; // בדוגמה לא נוגעים בהגדרות האמיתיות
  if (hexWatched(p.hex)) S.watchHex = S.watchHex.filter(w => w.h !== p.hex);
  else if (S.watchHex.length >= HEX_MAX) { note(t("flightsFull", { n: HEX_MAX }), false, "explain"); return; }
  else { const n = String(p.reg || label(p) || p.hex.toUpperCase()).slice(0, 24); S.watchHex = [...S.watchHex, { h: p.hex, n }]; note(t("pwatchAdded", { f: n }), false, "explain"); }
  save(); pushSync(true); tick(); drawSheet(); drawFlights();
}
map.on("dragstart", () => { if (following) { following = false; drawSheet(); } });
map.on("click", () => {
  if (picked) unpick();
  $("layers").hidden = true; $("layers-btn").setAttribute("aria-expanded", false); $("infobox").hidden = true;
  $("legend").hidden = true; $("legend-btn").setAttribute("aria-expanded", false);
});

// ---------- התראות ----------
let actx = null;
addEventListener("pointerdown", () => { try { actx = actx || new AudioContext(); } catch {} }, { once: true });
function beep() {
  if (!S.sound || !actx) return;
  try { const o = actx.createOscillator(), g = actx.createGain(); o.frequency.value = 880; g.gain.setValueAtTime(.12, actx.currentTime); g.gain.exponentialRampToValueAtTime(.001, actx.currentTime + .35); o.connect(g).connect(actx.destination); o.start(); o.stop(actx.currentTime + .35); } catch {}
}
// הקראה קולית, כבויה כברירת מחדל
function sayText(text) {
  if (!("speechSynthesis" in window)) return;
  try {
    const u = new SpeechSynthesisUtterance(text), want = S.lang === "he" ? /^(he|iw)/i : /^en/i;
    u.lang = S.lang === "he" ? "he-IL" : "en-US";
    const v = speechSynthesis.getVoices().find(x => want.test(x.lang));
    if (v) u.voice = v;
    speechSynthesis.speak(u); // בלי cancel: התראה שנייה מחכה בתור ולא קוטעת את הראשונה (למשל SOS)
  } catch {}
}
// soon: ההחלטה מ-alertDecision (כמו בשרת), לא רק "יש נקודת מעבר בעתיד"
function spokenAlert(p, when, soon) {
  const d = Math.max(1, Math.round(soon ? p.cpaKm : p.km)), over = d <= OVER_KM, call = label(p);
  const head = soon ? t(over ? "pnOverIn" : "pnNearIn", { call, d, when }) : t(over ? "pnOverNow" : "pnNearNow", { call, d });
  return [p.sos ? t("sosSay") : "", head, (S.lang === "he" && p.info?.n) || typeName(p), lookLine(p)].filter(Boolean).join(". "); // בעברית שם הדגם בעברית, כדי שהקול לא יערבב שפות
}
if ("speechSynthesis" in window) try { speechSynthesis.getVoices(); speechSynthesis.addEventListener("voiceschanged", () => speechSynthesis.getVoices()); } catch {} // הרשימה ריקה בקריאה הראשונה עד שהקולות נטענים
function speak(p, when, soon) { if (S.voice && !document.hidden) sayText(spokenAlert(p, when, soon)); }
const canNotify = () => "Notification" in window && Notification.permission === "granted";
// שקט ארוך למרחף, כמו בשרת
function alertCooldown(kmh, motionKnown) { return alertCooldownMin(kmh, motionKnown) * 60000; }
// החלטת התראה אחת, זהה לשרת (lib/alerts.mjs pick)
function alertDecision(p, leadSec, nearKm) {
  return alertDecide(p, leadSec, nearKm);
}
function alertStage(p,l,n,d){return alertStageDue(p,l,n,d)}
// לאן להסתכל וכמה גבוה
function lookLine(p) {
  if (!(p.km >= 2)) return "";
  const up = lookUpOf(p.altM, p.km);
  return t("look", { d: dir(p.bearing) }) + (up ? ", " + t("up_" + up) : "");
}
function checkAlerts() {
  if (!S.me && !DEMO) return;
  if (S.quiet && !DEMO) { const h = new Date().getHours(); if (h >= 23 || h < 7) return; } // שעות שקט
  if (document.hidden && !canNotify()) return; // ברקע בלי הרשאה: לא מסמנים alerted על באנר שלא ייראה // בלי מיקום לא מתריעים על תל אביב כאילו המשתמש שם
  const lead = S.lead * 60, now = Date.now();
  for (const p of planes.values()) {
    // איפוס רק אחרי שהמטוס באמת עבר והתרחק
    const nk = nearFor(p);
    // זמן ההתראה נשמר: מטוס שמסתובב בהמתנה או מסוק עם הפסקות קליטה לא מתריע שוב לפני שעבר זמן ההמתנה
    if (p.alerted && (p.alertStages || []).length && p.km > nk + 10 && p.cpaT <= 0) p.alertStages = [];
    if (!p.hot || p.suspect || now - p.t0 > 60000) continue;
    if (p.motionKnown && p.cpaT > 0 && p.cpaT <= lead + 120 && p.cpaKm <= nk) loadPhoto(p.hex); // תמונה מוכנה לפני ההתראה
    const stage = alertStage(p, lead, nk, p.alertStages || []), soon = !!stage && stage !== "over";
    if (!stage || p.sos && (p.alertStages || []).length) continue;
    if (!(p.alertStages || []).length && now - p.alerted < alertCooldown(p.kmh, p.motionKnown)) continue;
    const cat = (p.followed && FLIGHT_CAT) || CATS.find(c => p.cats.includes(c.id) && S.alerts.includes(c.id) && c.id !== "over") || CATS.find(c => c.id === "over");
    if (cat.id === "sos") { const once = store.get("sky-sos1", {}); if (now - (once[p.hex] || 0) < SOS_ONCE_MS) continue; once[p.hex] = now; for (const h in once) if (now - once[h] > SOS_ONCE_MS) delete once[h]; store.set("sky-sos1", once); } // פעם ביממה לכל מטוס
    p.alerted = now; alertedAt.set(p.hex, now);
    p.alertStages = [...new Set([...(p.alertStages || []), stage])];
    showAlert(p, cat, soon ? t("in", { t: mins(p.cpaT) }) : t("now"), soon, stage);
  }
}
// "מעליך" רק כשהמעבר באמת קרוב
function alertWording(p, when, soon) {
  const d = soon ? p.cpaKm : p.km;
  return d <= OVER_KM ? t("alertLine", { name: esc(typeName(p)), when }) : t("alertNear", { name: esc(typeName(p)), d: Math.max(1, Math.round(d)), when });
}
// התראה לטלפון בכל מצב, גם כשהאפליקציה פתוחה וגלויה (באנר לבד לא מספיק): כותרת אחת שאומרת מה קורה ושורות קצרות, כמו ההתראה מהשרת.
// הסמל הוא צורת כלי הטיס, וסמל שורת המצב צללית לבנה שלו (אייקון מלא נראה שם כריבוע לבן).
const RLM = "\u200F";
const dirLine = s => S.lang === "en" || !s ? s : RLM + s; // שורה עברית שמתחילה בשם באנגלית נשארת מימין לשמאל
// למה התראה: טיסה שעוקבים אחריה, קוד חירום, או הקטגוריה שנבחרה
// טיסה שעוקבים אחריה שגם משדרת חירום מקבלת גם את שורת החירום, כמו בשרת
const reasonLine = (p, cat) => cat?.id === "flight" ? [p.planeWatch && !matchFlight(p.call, S.flights) ? t("followedPlane") : t("followedFlight", { f: p.call || p.followed }), p.sos ? t("sos_" + p.sos) : ""].filter(Boolean).join("\n") : cat?.id === "sos" && p.sos ? t("sos_" + p.sos) : t("pnChose", { c: catName(cat) });
function pushNote(p, cat, when, photo, credit, soon) {
  const d = Math.max(1, Math.round(soon ? p.cpaKm : p.km)), over = d <= OVER_KM, call = label(p);
  const head = soon ? t(over ? "pnOverIn" : "pnNearIn", { call, d, when }) : t(over ? "pnOverNow" : "pnNearNow", { call, d });
  const n = x => Math.round(x).toLocaleString("en-US");
  const r = EXTRA.get(p.hex)?.route, pl = a => a?.city || a?.name || a?.iata || "";
  const look = lookLine(p);
  const body = [
    r && pl(r.from) && pl(r.to) ? t("pnRoute", { a: pl(r.from), b: pl(r.to) }) : "",
    soon && p.km >= 2 ? [t("pnDist", { km: Math.round(p.km) }), look].join(" · ") : look,
    typeName(p) + (p.altM > 0 && p.gsKnown ? " · " + t("pnAlt", { m: n(p.altM), kmh: n(p.kmh) }) : ""),
    ...reasonLine(p, cat).split("\n"),
    credit ? t("photoBy", { n: credit }) : ""
  ].filter(Boolean).map(dirLine).join("\n");
  const k = alertShape(p); // אותו סמל כמו בפוש מהשרת
  return [dirLine(head), { body, tag: p.hex, renotify: true, vibrate: [300, 150, 300], icon: `icons/n-${k}.png`, ...(photo ? { image: photo } : {}), badge: `icons/b-${k}.png`, data: { hex: p.hex, ctx: alertCtxByHex.get(p.hex) } }];
}
function showAlert(p, cat, when, soon, stage) {
  const b = document.createElement("div");
  b.className = "alert"; b.dataset.hex = p.hex;
  b.innerHTML = `<button class="alert-main"><span aria-hidden="true">${cat.icon}</span><span class="alert-txt">${p.sos ? `<b class="alert-sos">${esc(t("sos_" + p.sos))}</b> ` : ""}${alertWording(p, when, soon)}${p.km >= 2 ? " · " + esc(lookLine(p)) : ""}</span></button><button class="alert-x" aria-label="${esc(t("dismiss"))}">✕</button>`;
  const ctx = ctxOf(p, cat); alertCtxByHex.set(p.hex, ctx);
  if (!DEMO) saveRecent(p, cat, ctx);
  $("alerts").prepend(b);
  while ($("alerts").children.length > 2) $("alerts").lastChild.remove();
  setTimeout(() => { if (!b.contains(document.activeElement)) b.remove(); }, 15000); // לא מסירים באנר ממוקד מתחת למקלדת
  if (!DEMO) { beep(); speak(p, when, soon); }
  if (!DEMO && !S.pushOff && swReg && canNotify()) { // גם כשהאפליקציה גלויה, אבל כיבוי ידני של התראות לטלפון מכובד: התראת מכשיר, לא רק באנר. אותו tag כמו פוש השרת, אז לא נערמות שתיים במגירה
    const photo = EXTRA.get(p.hex)?.photo?.src, credit = EXTRA.get(p.hex)?.photo?.by; // תמונת המטוס עצמו, אם כבר נטענה לגיליון
    const [h, o] = pushNote(p, cat, when, photo, credit, soon); o.data.st = stage === "over" || stage === "t60" ? stage : "a";
    // אותו שלב כבר הגיע בפוש מהשרת: מחליפים בשקט, בלי רטט שני
    const go = () => swReg.showNotification(h, o);
    swReg.getNotifications({ tag: p.hex }).then(ns => { if (ns.some(n => n.data?.st === o.data.st && Date.now() - n.timestamp < 3e5)) { o.renotify = false; o.silent = true; delete o.vibrate; } return go(); }).catch(go);
  }
}
$("alerts").addEventListener("click", e => {
  const b = e.target.closest(".alert"); if (!b) return;
  if (e.target.closest(".alert-x")) { b.remove(); return; }
  if (location.hash === "#settings") location.hash = "#home"; // באנר מההגדרות פותח את המפה עם המטוס
  pick(b.dataset.hex, alertCtxByHex.get(b.dataset.hex)); b.remove();
});

let noteKind = "", noteTimer = 0;
// הודעה בתחתית, נסגרת בהקשה
function note(text, retry, kind = "data") {
  if (kind === "data" && noteKind === "explain" && !$("note").hidden) return; // כשל נתונים לא דורס הסבר גלוי
  noteKind = kind;
  const html = esc(text) + (retry && !DEMO ? `<br><button id="retry-btn">${esc(t("retry"))}</button> <button id="demo-btn">${esc(t("demoBtn"))}</button>` : "");
  if (!$("note").hidden && $("note").innerHTML === html) return; // לא מכריזים שוב ולא גונבים פוקוס
  $("note").innerHTML = html;
  $("note").hidden = false;
  clearTimeout(noteTimer);
  noteTimer = setTimeout(() => { if (!$("note").querySelector("button")) $("note").hidden = true; }, Math.min(12000, 4000 + String(text).length * 60)); // הודעה ארוכה נשארת מספיק זמן לקרוא
}
new ResizeObserver(() => { const h = $("note").hidden ? 0 : $("note").offsetHeight; document.body.style.setProperty("--noteh", h + "px"); document.body.classList.toggle("note-open", h > 0); }).observe($("note"));
$("note").addEventListener("click", e => { if (!e.target.closest("button")) { $("note").hidden = true; return; } if (e.target.id === "demo-btn") location.search = "?demo=1"; if (e.target.id === "retry-btn") { $("note").hidden = true; load(true); } if (e.target.id === "loc-btn") { $("note").hidden = true; locate(true); } });

// ---------- פוש והתקנה ----------
const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone;
function pushStatus() {
  const el = $("push-status"), btn = $("push-btn");
  $("ios-tip").hidden = !isIOS || standalone;
  if (!("Notification" in window) || !("serviceWorker" in navigator)) { el.textContent = isIOS && !standalone ? t("pushIos") : t("pushNone"); btn.hidden = true; return; }
  const p = Notification.permission;
  btn.hidden = !(p === "default" || (p === "granted" && S.pushOff)); // אחרי כיבוי ידני אפשר להפעיל שוב
  $("test-btn").hidden = p !== "granted" || S.pushOff || !pushApi() || !("PushManager" in window);
  $("push-off").hidden = !pushLive;
  if (!pushLive && "PushManager" in window) navigator.serviceWorker.ready.then(r => r.pushManager.getSubscription())
    .then(sub => { if (sub) $("push-off").hidden = false; }).catch(() => {});
  el.textContent = pushFull ? t("pushFull") : pushErr && p === "granted" && !S.pushOff ? t("pushRetry") : p === "granted" && S.pushOff ? t("pushAsk") : p === "granted" ? (pushLive ? t("pushClosed") : S.me ? t("pushOn") : t("pushNeedLoc")) : p === "denied" ? t("pushDenied") : t("pushAsk");
}

// פוש מהשרת: נרשמים פעם אחת, ומעדכנים את השרת במיקום ובהגדרות, כדי שיתריע גם כשהאפליקציה סגורה
let pushLive = false, pushTimer = 0, pushForce = false, pushRetryMs = 60000, pushFull = false, pushErr = false;
// טוקן רישום מקומי: בלי הטוקן אי אפשר לשנות/למחוק את המנוי גם אם ה-endpoint דלף
// עותק סנכרון לרישום פוש מחדש ב-SW
// מה שנשלח לשרת ההתראות (גם מהעתק הסנכרון ב-SW). סיכום ערב נשמר בהגדרות של ideas.js
const syncBody = () => ({ token: pushToken(), lat: +S.me[0].toFixed(3), lon: +S.me[1].toFixed(3), alerts: S.alerts, flights: S.flights, hexes: S.watchHex.map(w => w.h), lead: S.lead, near: S.near, lang: S.lang, quiet: S.quiet, tz: -new Date().getTimezoneOffset(), zone: zoneName(), ...(({ digest, pickup, dx }) => ({ digest: !!digest, pickup, dx }))(store.get("sky-ideas", {}) || {}) });
async function savePushSync(key) {
  try {
    const body = syncBody();
    await (await caches.open("sky-recent")).put("push-sync", new Response(JSON.stringify({ url: pushApi() + "/push/sub", key, body }), { headers: { "Content-Type": "application/json" } }));
  } catch {}
}
async function dropPushSync() { try { await (await caches.open("sky-recent")).delete("push-sync"); } catch {} }
function pushToken() {
  let tok = store.get("sky-push-token", "");
  if (!/^[A-Za-z0-9_-]{16,128}$/.test(tok || "")) {
    tok = [...crypto.getRandomValues(new Uint8Array(24))].map(b => "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_"[b % 64]).join("");
    store.set("sky-push-token", tok);
  }
  return tok;
}
const pushApi = () => typeof PUSH_URL === "string" && PUSH_URL ? PUSH_URL.replace(/\/$/, "") : "";
const keyBytes = k => Uint8Array.from(atob(k.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((k.length + 3) % 4)), c => c.charCodeAt(0));
function pushSync(force) {
  if (DEMO) return;
  pushForce = pushForce || !!force; // force לא הולך לאיבוד ב-debounce
  clearTimeout(pushTimer);
  pushTimer = setTimeout(async () => {
    try { await pushSend(pushForce); pushForce = false; pushRetryMs = 60000; if (pushErr) { pushErr = false; pushStatus(); } }
    catch { if (!pushErr && canNotify()) { pushErr = true; pushStatus(); } pushTimer = setTimeout(() => pushSync(), pushRetryMs); pushRetryMs = Math.min(pushRetryMs * 2, 900000); } // backoff, לא מציפים
  }, 1500);
}
async function pushSend(force) {
  if (DEMO || S.pushOff || !pushApi() || !S.me || !("PushManager" in window) || !canNotify()) return; // כיבוי ידני נשמר עד שמפעילים שוב
  const sent = S.pushSent || {}, moved = !sent.at || movedKm(S.me, [sent.lat, sent.lon]) > .5;
  if (!force && !moved && Date.now() - sent.at < 6 * 3600000 && pushLive) return;
  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  const r0 = await fetch(pushApi() + "/push/key", { cache: "no-store" });
  const { key } = await r0.json();
  // רוטציית VAPID בשרת: מנוי עם מפתח ישן מבוטל ונרשם מחדש לבד
  if (sub && sub.options?.applicationServerKey) {
    const cur = [...new Uint8Array(sub.options.applicationServerKey)], want = [...keyBytes(key)];
    if (cur.length !== want.length || cur.some((b, i) => b !== want[i])) { await sub.unsubscribe(); sub = null; }
  }
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(key) });
  const sendSub = s2 => fetch(pushApi() + "/push/sub", { method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sub: s2.toJSON(), ...syncBody() }) });
  let r = await sendSub(sub);
  if (r.status === 403 || r.status === 409) { // טוקן אבד / מנוי נדחה: מנוי חדש
    await sub.unsubscribe();
    sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(key) });
    r = await sendSub(sub);
  }
  if (r.status === 503) { pushFull = true; pushStatus(); return; } // מכסה מלאה: הודעה ברורה, לא ניסיונות חוזרים
  if (!r.ok) throw new Error(r.status);
  // עותק לשירות הרקע אחרי כל רישום מוצלח, גם אחרי 403
  await savePushSync(key);
  pushFull = false;
  S.pushSent = { at: Date.now(), lat: S.me[0], lon: S.me[1] }; save();
  pushLive = true; pushStatus();
}
$("push-btn").addEventListener("click", async () => { if (S.pushOff) { S.pushOff = false; save(); } try { await Notification.requestPermission(); } catch {} pushStatus(); restartWatch(); if (!S.me) locate(false); pushSync(true); });
$("test-btn").addEventListener("click", async () => {
  const b = $("test-btn"), el = $("push-status");
  if (DEMO) return;
  if (!S.me) { el.textContent = t("pushNeedLoc"); locate(false); return; }
  b.disabled = true;
  try {
    await pushSend(true);
    const sub = await (await navigator.serviceWorker.ready).pushManager.getSubscription();
    const r = await fetch(pushApi() + "/push/test", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ endpoint: sub && (sub.endpoint || sub.toJSON().endpoint), token: pushToken() }) });
    el.textContent = r.ok ? t("testSent") : t("testFail");
  } catch { el.textContent = t("testFail"); }
  setTimeout(() => { b.disabled = false; }, 20000);
});
$("push-off").addEventListener("click", async () => {
  try {
    const sub = await (await navigator.serviceWorker.ready).pushManager.getSubscription();
    if (sub) {
      const r = await fetch(pushApi() + "/push/unsub", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ endpoint: sub.endpoint, token: pushToken() }) });
      if (!r.ok) throw new Error(r.status); // לא מכבים מקומית אם השרת לא אישר
      await sub.unsubscribe();
    }
  } catch { $("push-status").textContent = t("deleteFail"); return; }
  pushLive = false; delete S.pushSent; S.pushOff = true; save(); pushStatus(); dropPushSync();
});
let deleteArmed = 0;
$("delete-data").addEventListener("click", async e => {
  if (Date.now() - deleteArmed > 5000) { // מחיקה לא בלחיצה אחת בטעות
    deleteArmed = Date.now();
    e.currentTarget.textContent = t("deleteSure");
    setTimeout(() => { e.currentTarget.textContent = t("deleteData"); }, 5000);
    return;
  }
  try {
    const sub = await (await navigator.serviceWorker.ready).pushManager.getSubscription();
    if (sub) {
      const r = await fetch(pushApi() + "/push/unsub", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ endpoint: sub.endpoint, token: pushToken() }) });
      if (!r.ok) throw new Error(r.status);
      await sub.unsubscribe();
    }
  } catch { note(t("deleteFail"), false, "explain"); deleteArmed = 0; return; } // לא מוחקים מקומית בלי אישור שרת
  try { await caches.delete("sky-recent"); } catch {} // היסטוריית התראות מהפוש והעתק הסנכרון
  try { localStorage.removeItem("sky-settings"); localStorage.removeItem("sky-welcomed"); localStorage.removeItem("sky-seen-version"); localStorage.removeItem("sky-push-token"); localStorage.removeItem("sky-recent"); localStorage.removeItem("sky-album"); } catch {}
  location.href = "./";
});
// מודל משוב: הקוד ב-more.js, נטען רק כשפותחים אותו
$("feedback-fab").addEventListener("click", e => more().then(() => openFeedback(e.currentTarget)).catch(lazyFail));
$("fb-open-settings").addEventListener("click", e => more().then(() => openFeedback(e.currentTarget)).catch(lazyFail));
navigator.serviceWorker?.addEventListener("message", e => { if (e.data?.hex) enterFromAlert(e.data.hex, e.data.ctx); });
let installEvt = null;
addEventListener("beforeinstallprompt", e => { e.preventDefault(); installEvt = e; $("install-box").hidden = false; });
$("install-btn").addEventListener("click", async () => { if (!installEvt) return; installEvt.prompt(); await installEvt.userChoice; installEvt = null; $("install-box").hidden = true; });

// ---------- דף הגדרות ----------
function drawCats() {
  $("cats-warn").hidden = S.alerts.length > 0 || S.flights.length > 0 || S.watchHex.length > 0;
  const row = c => `<label class="cat"><span aria-hidden="true">${c.icon}</span><span class="nm">${esc(catName(c))}</span><input type="checkbox" class="sw" data-cat="${c.id}"${S.alerts.includes(c.id) ? " checked" : ""}></label>`;
  const cond = ["sos", "low", "over", "land", "up", "rare"];
  $("cats").innerHTML = `<p class="hint">${esc(t("catsOverlap"))}</p><h3 class="cat-h">${esc(t("catsTypes"))}</h3>`
    + CATS.filter(c => !cond.includes(c.id)).map(row).join("")
    + `<h3 class="cat-h">${esc(t("catsCond"))}</h3>` + CATS.filter(c => cond.includes(c.id)).map(row).join("");
  more().then(() => drawRecent()).catch(() => {}); drawFlights();
  $("version").textContent = t("version", { v: typeof APP_VERSION !== "undefined" ? APP_VERSION : "" });
}
$("cats").addEventListener("change", e => {
  const c = e.target.dataset.cat; if (!c) return;
  S.alerts = e.target.checked ? [...new Set([...S.alerts, c])] : S.alerts.filter(x => x !== c);
  save(); pushSync(true); drawCats();
});
for (const id of ["lead", "near"]) $(id).addEventListener("change", e => { S[id] = +e.target.value; save(); pushSync(true); if (id === "near") ring.setRadius(S.near * 1000); });
for (const id of ["sound", "voice", "labels", "only", "colorByType", "quiet"]) { $(id).checked = S[id]; $(id).addEventListener("change", e => { S[id] = e.target.checked; save(); if (id === "quiet") pushSync(true); if (id === "voice" && S.voice) sayText(t("voiceSample")); if (id === "colorByType") { drawLegend(); tick(); } document.body.classList.toggle("nolabels", !S.labels); }); }
$("lang").addEventListener("change", e => { S.lang = e.target.value; save(); pushSync(true); applyLang(); dispatchEvent(new Event("skylang")); drawCats(); pushStatus(); drawWhere(); drawExtra(); drawInactive();
  $("alerts").innerHTML = ""; $("note").hidden = true; // באנרים והודעות חולפות לא נשארים בשפה הקודמת
  if (!$("welcome").hidden) showWelcome(); if (!$("nearlist").hidden) drawNearList(); drawSheet(); tick(); });
$("layer").addEventListener("change", e => setLayer(e.target.value));
$("use-gps").addEventListener("click", () => locate(true));
const CITIES = [["תל אביב · Tel Aviv",32.0853,34.7818],["ירושלים · Jerusalem",31.7683,35.2137],["חיפה · Haifa",32.794,34.9896],["באר שבע · Beersheba",31.2518,34.7913],["נתניה · Netanya",32.3215,34.8532],["אשדוד · Ashdod",31.8044,34.6553],["אילת · Eilat",29.5577,34.9519],["טבריה · Tiberias",32.7959,35.531],["עפולה · Afula",32.6078,35.2892],["מודיעין · Modi'in",31.8969,35.0104]];
function setManual(ll) { S.me = ll; S.meAt = Date.now(); S.meManual = true; save(); moveMe(ll, true); load(true); pushSync(true); drawWhere(); drawInactive(); }
$("city").innerHTML = `<option value="">—</option>` + CITIES.map((c, i) => `<option value="${i}">${c[0]}</option>`).join("");
$("city").addEventListener("change", e => { const c = CITIES[+e.target.value]; if (c) setManual([c[1], c[2]]); });
$("use-center").addEventListener("click", () => { const c = map.getCenter(); setManual([+c.lat.toFixed(4), +c.lng.toFixed(4)]); location.hash = "#home"; });
$("layers-btn").addEventListener("click", e => { e.stopPropagation(); $("legend").hidden = true; $("legend-btn").setAttribute("aria-expanded", "false"); $("infobox").hidden = true; const h = !$("layers").hidden; $("layers").hidden = h; e.currentTarget.setAttribute("aria-expanded", !h); });
$("layers").addEventListener("click", e => { const b = e.target.closest("button[data-id]"); if (b) { setLayer(b.dataset.id); $("layers").hidden = true; } });
$("inactive").addEventListener("click", () => { if (!S.me) showLocExplain(); else location.hash = "#settings"; });
$("locate").addEventListener("click", () => S.me ? map.setView(me, Math.max(map.getZoom(), 9)) : locate(true));

function setNav(id) {
  for (const n of ["nav-map", "nav-closest", "nav-alerts", "nav-settings"])
    if (n === id) $(n).setAttribute("aria-current", "page"); else $(n).removeAttribute("aria-current");
}
function route() {
  const set = location.hash === "#settings";
  $("settings").hidden = !set; $("main").hidden = set;
  setNav(set ? "nav-settings" : !$("nearlist").hidden ? "nav-closest" : !$("alerts-sheet").hidden ? "nav-alerts" : "nav-map");
  if (set) { drawCats(); pushStatus(); scrollTo(0, 0); } else setTimeout(() => map.invalidateSize(), 0);
}
$("nav-map").addEventListener("click", () => { for (const id of LISTS) $(id).hidden = true; });
// חלון רשימה אחד בכל פעם
function openList(id) {
  if (location.hash === "#settings") location.hash = "#home";
  if (!$("sheet").hidden) unpick();
  for (const other of LISTS) if (other !== id) $(other).hidden = true;
  if (id === "nearlist") drawNearList(); else more().then(() => id === "album-sheet" ? drawAlbum() : drawRecent()).catch(lazyFail);
  $(id).classList.remove("min"); $(id).hidden = false;
  setNav(id === "nearlist" ? "nav-closest" : id === "alerts-sheet" ? "nav-alerts" : "nav-map");
  $(id === "nearlist" ? "nearlist-x" : id === "album-sheet" ? "album-x" : "alerts-x").focus();
}
$("nav-closest").addEventListener("click", () => { lastFocus = $("nav-closest"); openList("nearlist"); });
$("nav-alerts").addEventListener("click", () => { lastFocus = $("nav-alerts"); openList("alerts-sheet"); });
// גרירה למטה מהכותרת ממזערת את החלון לפס הכותרת
const SWIPE_SHEETS = ["sheet", "nearlist", "alerts-sheet", "album-sheet"], GRAB_PX = 84;
const dismissPanel = el => el.id === "sheet" ? unpick() : (el.hidden = true, setNav("nav-map"));
let drag = null;
addEventListener("touchstart", e => {
  const el = e.target.closest?.(".sheet"); if (!el || !SWIPE_SHEETS.includes(el.id) || e.touches.length !== 1) return;
  if (e.target.closest(".x")) return; // כפתור הסגירה נשאר כפתור
  const y = e.touches[0].clientY, top = el.getBoundingClientRect().top;
  if (y - top > GRAB_PX && !el.classList.contains("min")) return; // רק מאזור הכותרת, כדי לא להפריע לגלילה בתוך החלון
  drag = { el, y0: y, dy: 0 };
}, { passive: true });
addEventListener("touchmove", e => {
  if (!drag) return;
  drag.dy = e.touches[0].clientY - drag.y0;
  if (drag.dy > 0) { e.preventDefault(); drag.el.style.transition = "none"; drag.el.style.transform = `translateY(${drag.dy}px)`; }
}, { passive: false });
addEventListener("touchend", () => {
  if (!drag) return;
  const { el, dy } = drag; drag = null;
  el.style.transition = ""; el.style.transform = "";
  if (dy > 60) { if (el.classList.contains("min")) dismissPanel(el); else el.classList.add("min"); }
  else if (el.classList.contains("min") && dy < 10) el.classList.remove("min"); // נגיעה או גרירה למעלה בפס מחזירה
}, { passive: true });
addEventListener("touchcancel", () => { if (drag) { drag.el.style.transform = ""; drag = null; } });
// בעכבר: לחיצה על פס ממוזער מחזירה אותו
for (const id of SWIPE_SHEETS) $(id).addEventListener("click", e => { if ($(id).classList.contains("min") && !e.target.closest(".x")) $(id).classList.remove("min"); });
$("alerts-x").addEventListener("click", () => { $("alerts-sheet").hidden = true; setNav("nav-map"); $("nav-alerts").focus(); });
addEventListener("hashchange", route);

// ---------- נתוני דוגמה (?demo=1) ----------

// עדכון/whatsNewEntries: בראש הקובץ (ממצא 2)

// ---------- כפתור "חזור" באנדרואיד ----------
// כל חלון שנפתח מוסיף צעד בהיסטוריה, ו"חזור" סוגר את החלון העליון (כמו Escape) במקום לצאת מהאפליקציה.
// ההגדרות כבר עובדות דרך #settings. צעד שנשאר אחרי סגירה בכפתור מדולג לבד.
const BACK_OVERLAYS = "#sheet,#nearlist,#alerts-sheet,#album-sheet,#feedback-modal,#welcome,#whatsnew,#legend,#layers,#infobox";
const openOverlays = () => [...document.querySelectorAll(BACK_OVERLAYS)].filter(el => !el.hidden).length + document.querySelectorAll(".modal-backdrop,.i2-cam").length;
let backOpen = 0, backDepth = history.state?.skyBack || 0;
new MutationObserver(() => {
  const n = openOverlays();
  if (n > backOpen) { backDepth++; history.pushState({ ...(history.state || {}), skyBack: backDepth }, ""); }
  backOpen = n;
}).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["hidden"] });
addEventListener("popstate", e => {
  const n = e.state?.skyBack || 0;
  if (n >= backDepth) return; // מעבר רגיל (למשל #settings), לא צעד של חלון
  backDepth = n;
  if (openOverlays()) document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  else history.back(); // צעד ישן של חלון שכבר נסגר: ממשיכים אחורה
});

// ---------- חוזה פוקוס ו-Escape ----------
let lastFocus = null;
document.addEventListener("keydown", e => {
  if (e.key !== "Escape") return;
  if (!$("feedback-modal").hidden) { closeFeedback(); }
  else if (!$("welcome").hidden) { closeWelcome(); }
  else if (!$("whatsnew").hidden) { $("whatsnew-ok").click(); }
  else if (!$("alerts-sheet").hidden) { $("alerts-sheet").hidden = true; setNav("nav-map"); $("nav-alerts").focus(); }
  else if (!$("nearlist").hidden) { $("nearlist").hidden = true; setNav("nav-map"); $("count").focus(); }
  else if (!$("legend").hidden) { $("legend").hidden = true; $("legend-btn").setAttribute("aria-expanded", "false"); $("legend-btn").focus(); }
  else if (!$("sheet").hidden) { unpick(); const f = lastFocus; lastFocus = null; (f && f.isConnected && f !== document.body ? f : $("count")).focus(); }
  else if (!$("album-sheet").hidden) { $("album-x").click(); }
  else if (!$("layers").hidden) { $("layers").hidden = true; $("layers-btn").setAttribute("aria-expanded", "false"); $("layers-btn").focus(); }
  else if (!$("infobox").hidden) { $("infobox").hidden = true; $("info-btn").setAttribute("aria-expanded", "false"); $("info-btn").focus(); }
});

// ---------- רשימת הכי קרוב אליי ----------
function nearestPlanes() {
  // מי שיעבור קרוב בקרוב קודם למי שסתם קרוב עכשיו ועוזב
  const soon = p => p.motionKnown && p.cpaT > 0 && p.cpaT < 1800 && p.cpaKm <= S.near;
  return [...planes.values()].filter(p => p.km <= 90)
    .sort((a, b) => (soon(b) - soon(a)) || (soon(a) ? a.cpaT - b.cpaT : a.km - b.km));
}
function drawNearList() {
  const list = nearestPlanes();
  $("nearlist-title").textContent = t(S.me || DEMO ? "nearest" : "areaPlanes");
  const html = list.length ? `<ul class="near-ul">${list.map(p => {
    const g = planeGroup(p);
    const when = p.motionKnown && p.cpaT > 0 && p.cpaT < 1800 ? " · " + esc(t("in", { t: mins(p.cpaT) })) : "";
    return `<li><button class="near-row" data-hex="${esc(p.hex)}"><span class="gdot" style="--c:${groupColor(g)}"></span><span class="near-main"><b><bdi>${esc(label(p))}</bdi></b><small><bdi>${esc(typeName(p))}</bdi> · ${p.km.toFixed(1)} ${t("km")} · ${esc(dir(p.bearing))}${when}</small></span></button></li>`;
  }).join("")}</ul>` : dataState() === "loading" ? `<p class="hint">${esc(t("listLoading"))}</p>`
    : dataState() === "error" ? `<p class="hint">${esc(t("noData"))}</p><button class="wide" data-retry="1">${esc(t("retry"))}</button>`
    : `<p class="hint">${esc(t("listEmpty"))}</p>`;
  const body = $("nearlist-body");
  if (body.dataset.k !== html) { body.dataset.k = html; body.innerHTML = html; } // רק כשמשהו השתנה
}
$("count").addEventListener("click", () => { lastFocus = document.activeElement; openList("nearlist"); });
$("nearlist-x").addEventListener("click", () => { $("nearlist").hidden = true; setNav("nav-map"); (lastFocus && lastFocus.isConnected ? lastFocus : $("count")).focus(); });
$("nearlist-body").addEventListener("click", e => {
  if (e.target.closest("[data-retry]")) { load(true).then(() => drawNearList()); return; }
  const b = e.target.closest("[data-hex]"); if (!b) return;
  $("nearlist").hidden = true; setNav("nav-map"); lastFocus = $("count");
  const p = planes.get(b.dataset.hex);
  if (p) { map.panTo([p.lat, p.lon]); pick(p.hex); }
});

// ---------- פתיחה ראשונה ----------
function showWelcome() {
  if (DEMO || store.get("sky-welcomed", false)) return false;
  const picks = ["fighter", "giant", "wide", "heli", "narrow", "cargo"];
  $("welcome-cats").innerHTML = picks.map(id => {
    const c = CATS.find(x => x.id === id);
    return `<button class="chip" data-cat="${id}" aria-pressed="${S.alerts.includes(id)}">${c.icon} ${esc(catName(c))}${id === "fighter" ? " (" + esc(t("rare")) + ")" : ""}</button>`;
  }).join("");
  $("welcome-warn").hidden = S.alerts.length > 0;
  $("welcome-go").textContent = t(S.me ? "welcomeGo" : "welcomeLoc");
  const other = S.lang === "he" ? "en" : "he"; // מעבר שפה כבר במסך הראשון, בלי לחפש בהגדרות
  $("welcome-lang").textContent = other === "he" ? "עברית" : "English"; $("welcome-lang").lang = other;
  $("welcome").hidden = false;
  return true;
}
$("welcome-lang").addEventListener("click", () => { $("lang").value = S.lang === "he" ? "en" : "he"; $("lang").dispatchEvent(new Event("change")); $("welcome-lang").focus(); });
$("welcome-cats").addEventListener("click", e => {
  const b = e.target.closest("[data-cat]"); if (!b) return;
  const id = b.dataset.cat, on = b.getAttribute("aria-pressed") !== "true";
  b.setAttribute("aria-pressed", on);
  S.alerts = on ? [...new Set([...S.alerts, id])] : S.alerts.filter(x => x !== id);
  save();
  $("welcome-warn").hidden = S.alerts.length > 0;
});
function closeWelcome() { store.set("sky-welcomed", true); $("welcome").hidden = true; }
$("welcome-skip").addEventListener("click", () => { closeWelcome(); if (!S.me) { note(t("noLoc"), false, "explain"); $("note").insertAdjacentHTML("beforeend", `<br><button id="loc-btn">${esc(t("locBtn"))}</button>`); } });
let welcomeStep = 0;
$("welcome-go").addEventListener("click", async () => {
// הרשאות בשלבים, עם הסבר
  if (welcomeStep === 0 && !S.me) {
    welcomeStep = 1;
    $("welcome-sub").textContent = t("locExplain");
    $("welcome-go").textContent = t("welcomePush");
    locate(true);
    return;
  }
  closeWelcome();
  try { if ("Notification" in window) await Notification.requestPermission(); } catch {}
  pushStatus(); pushSync(true); // המיקום כבר בוקש בשלב הראשון, עם הסבר
});


// כניסה מהתראה (push/באנר/קישור)
async function recentCtx(hex) {
  let list = store.get("sky-recent", []);
  try {
    const r = await (await caches.open("sky-recent")).match("recent");
    if (r) list = [...await r.json(), ...list];
  } catch {}
  const r = list.find(x => x.hex === hex);
  return r ? { ...r } : null;
}
async function enterFromAlert(hex, ctx) {
  if (!/^[0-9a-f]{6}$/i.test(hex || "")) return;
  hex = hex.toLowerCase();
  if (location.hash === "#settings") location.hash = "#home"; // הקשה על התראה מתוך ההגדרות: חוזרים למפה ולמטוס
  const c = ctx || alertCtxByHex.get(hex) || await recentCtx(hex);
  if (c) alertCtxByHex.set(hex, c);
  if (planes.has(hex)) { pendingFocus = null; pick(hex, c || undefined); return; }
  pendingFocus = { hex, ctx: c, until: Date.now() + 30000 };
  load(true).then(retryFocus);
}
function retryFocus() {
  if (!pendingFocus) return;
  const { hex, ctx, until } = pendingFocus;
  if (planes.has(hex)) { pendingFocus = null; pick(hex, ctx || undefined); return; }
  if (Date.now() > until) {
    pendingFocus = null;
    if (ctx) pick(hex, ctx); // מהתראה: גיליון עם "כבר לא באזור" ופרטי ההתראה
    else note(t("focusGone"), false, "explain"); // קישור ששותף ממקום אחר: לא ממציאים התראה שלא הייתה
  }
}

// ---------- שיתוף, היסטוריית התראות, זום ואזור נתונים ----------
function saveRecent(p, cat, ctx) {
  const list = store.get("sky-recent", []);
  list.unshift({ hex: p.hex, name: label(p), type: typeName(p), cat: cat.id, at: Date.now(), km: ctx?.km, cpaKm: ctx?.cpaKm, bearing: ctx?.bearing });
  store.set("sky-recent", list.slice(0, 10));
}
// ---------- אלבום מטוסים לילדים ----------
// כל סוג מטוס שפתחת עליו פרטים נכנס לאלבום כמדבקה. נשמר רק במכשיר.
function albumGet() { const a = store.get("sky-album", {}); return a && typeof a === "object" && !Array.isArray(a) ? a : {}; }
function albumAdd(p) {
  if (!p?.t || !ACINFO[p.t] || albumSeen.has(p.hex)) return false;
  albumSeen.add(p.hex);
  const album = albumGet(), now = Date.now(), nm = ACINFO[p.t].en;
  const key = Object.keys(album).find(k => ACINFO[k]?.en === nm) || p.t; // PA28 ו-P28A הם אותו "Piper Cherokee": מדבקה אחת
  const cur = album[key];
  album[key] = { n: (Number.isFinite(cur?.n) ? cur.n : 0) + 1, first: Number.isFinite(cur?.first) ? cur.first : now, last: now };
  store.set("sky-album", album);
  return !cur;
}
$("tlv-open").addEventListener("click", () => loadJs("board.js").then(() => window.openTlvBoard({ api: API_URL.replace(/\/$/, ""), lang: S.lang, runway: window.runwayNow?.() })).catch(lazyFail));
$("album-open").addEventListener("click", () => { lastFocus = $("nav-map"); openList("album-sheet"); });
$("album-open2").addEventListener("click", () => { lastFocus = $("count"); openList("album-sheet"); }); // האלבום גם מרשימת "הכי קרוב", לא רק מעומק ההגדרות
$("album-x").addEventListener("click", () => { $("album-sheet").hidden = true; setNav("nav-map"); $("nav-map").focus(); });

// ---------- טיסות שעוקבים אחריהן (בהגדרות) ----------
function drawFlights() {
  const box = $("flights-list"); if (!box) return;
  box.innerHTML = S.flights.map(f => `<span class="flight-chip"><bdi>${esc(f)}</bdi><button data-f="${esc(f)}" aria-label="${esc(t("flightsRemove", { f }))}">✕</button></span>`).join("")
    + S.watchHex.map(w => `<span class="flight-chip">✈ <bdi>${esc(w.n || w.h.toUpperCase())}</bdi><button data-h="${esc(w.h)}" aria-label="${esc(t("flightsRemove", { f: w.n || w.h }))}">✕</button></span>`).join("");
  $("cats-warn").hidden = S.alerts.length > 0 || S.flights.length > 0 || S.watchHex.length > 0;
}
$("flights-list").addEventListener("click", e => {
  const h = e.target.closest("[data-h]");
  if (h) { S.watchHex = S.watchHex.filter(w => w.h !== h.dataset.h); save(); pushSync(true); drawFlights(); drawInactive(); $("flight-in").focus(); return; }
  const b = e.target.closest("[data-f]"); if (!b) return;
  S.flights = S.flights.filter(x => x !== b.dataset.f); save(); pushSync(true); drawFlights(); drawInactive();
  $("flight-in").focus();
});
$("flight-form").addEventListener("submit", e => {
  e.preventDefault();
  const f = flightNorm($("flight-in").value), st = $("flights-status"), inp = $("flight-in");
  const bad = msg => { st.textContent = msg; inp.setAttribute("aria-invalid", "true"); inp.focus(); }; // השגיאה מקושרת לשדה (aria-describedby)
  if (!/^[A-Z0-9]{3,8}$/.test(f)) return bad(t("flightsBad"));
  if (S.flights.includes(f)) return bad(t("flightsHave", { f }));
  if (S.flights.length >= FLIGHTS_MAX) return bad(t("flightsFull", { n: FLIGHTS_MAX }));
  inp.removeAttribute("aria-invalid");
  S.flights = [...S.flights, f]; save(); pushSync(true); inp.value = "";
  st.textContent = t("watchAdded", { f }); drawFlights(); drawInactive(); tick();
});
$("recent").addEventListener("click", e => {
  const b = e.target.closest("[data-hex]"); if (!b) return;
  $("alerts-sheet").hidden = true; setNav("nav-map");
  location.hash = "#home";
  const r = store.get("sky-recent", []).find(x => x.hex === b.dataset.hex);
  pick(b.dataset.hex, r ? { ...r } : alertCtxByHex.get(b.dataset.hex));
});
$("zoom-in").addEventListener("click", () => map.zoomIn());
$("zoom-out").addEventListener("click", () => map.zoomOut());
// המפה נגררה מחוץ לאזור הנתונים (90 ק"מ)
function checkArea() {
  const c = map.getCenter();
  $("area-note").hidden = movedKm(me, [c.lat, c.lng]) <= 90;
}
map.on("moveend", checkArea);
$("area-back").addEventListener("click", () => map.setView(me, Math.max(map.getZoom(), 9)));
// תמונת מטוס מ-Planespotters, עם קרדיט וקישור
function loadPhoto(hex, redraw) {
  if (DEMO || !/^[0-9a-f]{6}$/.test(hex)) return;
  const x = extraGet(hex);
  const now = Date.now();
  if (x.photo || now - x.photoAt <= 5 * 60000) return;
  x.photoAt = now;
  fetch(`https://api.planespotters.net/pub/photos/hex/${hex}`, { referrerPolicy: "strict-origin-when-cross-origin" })
    .then(r => r.ok ? r.json() : null).then(j => {
      const ph = j?.photos?.[0], src = ph?.thumbnail_large?.src || ph?.thumbnail?.src;
      const hostOk = u => { try { const h = new URL(u).hostname; return h.endsWith(".plnspttrs.net") || h.endsWith(".planespotters.net"); } catch { return false; } };
      if (src && hostOk(src) && /^https:\/\/www\.planespotters\.net\//.test(ph.link || "")) { x.photo = { src, link: ph.link, by: ph.photographer || "" }; if (redraw) redraw(); }
    }).catch(() => {});
}

// ---------- הפעלה ----------
document.body.classList.toggle("nolabels", !S.labels);
applyLang();
setLayer(S.layer);
moveMe(me);
$("count").textContent = t("loading");
route();
if (!DEMO && typeof APP_VERSION !== "undefined" && whatsNewEntries(store.get("sky-seen-version", null)).length) more().then(() => showWhatsNew()).catch(() => {}); // מה חדש לעולם לא חוסם טעינת מטוסים
if (DEMO) { $("demo-bar").hidden = false; $("demo-exit").addEventListener("click", () => { location.search = ""; }); }
if (S.me && !S.meManual) locate(false); // מיקום ידני לא נדרס ב-GPS בפתיחה
else if (S.me) { /* מיקום ידני: נשאר כמו שנבחר */ }
else if (showWelcome()) { /* משתמש חדש: כרטיס פתיחה במקום בקשת מיקום קרה */ }
else if (navigator.permissions?.query) navigator.permissions.query({ name: "geolocation" }).then(p => p.state === "granted" ? locate(true) : showLocExplain()).catch(showLocExplain);
else showLocExplain();
pushSync();
const focus = new URLSearchParams(location.search).get("focus");
if (focus) enterFromAlert(focus);
load().then(() => { tick(); retryFocus(); setTimeout(() => loadJs("ideas.js").then(() => loadJs("ideas2.js")).then(() => loadJs("ideas3.js")).then(() => loadJs("usage.js")).catch(() => {}), 1500); }); // מצב ילדים, חידון, דרכון, מקומות ועוד: אחרי הפתיחה
setInterval(() => { if (!document.hidden && Date.now() >= nextLoadAt) load(); }, 8000); // ברקע סומכים על פוש השרת, לא שורפים סוללה
setInterval(tick, 1000);
if (!REDUCED) requestAnimationFrame(moveMarkers);
// חזרה לאפליקציה מרעננת מיד, בלי לחכות לסבב הבא
document.addEventListener("visibilitychange", () => { if (!document.hidden) { if (Date.now() >= nextLoadAt) load(true); tick(); } });
