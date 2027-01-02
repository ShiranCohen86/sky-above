const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
globalThis.SRC_OFF = [].concat(store.get("sky-off", SRC_OFF));
var voiceQ = [], voicePend = new Set();
let swReg = null;
const swReady = "serviceWorker" in navigator
  ? navigator.serviceWorker.register("sw.js", { updateViaCache: "none" })
  .then(r => { swReg = r; r.update().catch(() => {}); return r; }).catch(() => null)
  : Promise.resolve(null);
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
let pendingVersion = null, updSnooze = "";
function uiBusy() {
 return bootDemo() || window.skyBusy?.() || $("alerts")?.children.length > 0 || ["sheet", "album-sheet", "feedback-modal", "welcome", "whatsnew", "nearlist", "alerts-sheet", "settings"].some(id => $(id) && !$(id).hidden);
}
function showUpdateBar(v) {
 if (v) $("update-text").textContent = bootHe() ? `גרסה חדשה ${v} זמינה` : `New version ${v} is available`;
 $("update-bar").hidden = false;
}
let applyingUpdate = false;
async function applyUpdate() {
 if (applyingUpdate) return;
 applyingUpdate = true;
 let activated = false;
 try {
 const reg = swReg || await swReady;
 if (reg) {
 await Promise.race([reg.update().catch(() => {}), new Promise(r => setTimeout(r, 4000))]);
 const worker = reg.installing || reg.waiting;
 if (worker) worker.postMessage("SKIP_WAITING");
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
 location.reload();
}
function reloadOnceFor(v) {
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
 if (!force && Date.now() - lastUpdateCheck < 60000) return;
 lastUpdateCheck = Date.now();
 (async () => { try { await (swReg || await swReady)?.update(); } catch {} })();
 try {
 const r = await fetch("changelog.js?nocache=" + Date.now(), { cache: "no-store", signal: AbortSignal.timeout ? AbortSignal.timeout(4000) : undefined });
 if (!r.ok) return;
 const m = (await r.text()).match(/APP_VERSION\s*=\s*"([\d.]+)"/);
 if (!m || !versionNewer(m[1], APP_VERSION)) return;
 pendingVersion = m[1];
 if (!document.hidden) { if (updSnooze !== pendingVersion) showUpdateBar(pendingVersion); }
 else if (uiBusy()) showUpdateBar(pendingVersion); else reloadOnceFor(pendingVersion);
 } catch {}
}
$("update-refresh").addEventListener("click", applyUpdate);
$("update-dismiss").addEventListener("click", () => { updSnooze = pendingVersion; stopAlertSound(true); dropTop($("update-bar"),()=>$("update-bar").hidden=true); });
if ("serviceWorker" in navigator) {
 const hadController = !!navigator.serviceWorker.controller;
 navigator.serviceWorker.addEventListener("controllerchange", () => {
 if (!hadController) return;
 if (!uiBusy() && document.hidden) reloadOnceFor(pendingVersion || "sw");
 else if (updSnooze !== pendingVersion) showUpdateBar(pendingVersion);
 });
}
const updFirst = checkForUpdate(true);
swReady.then(() => checkForUpdate());
setInterval(() => { if (!document.hidden) checkForUpdate(); }, 5 * 60 * 1000);
document.addEventListener("visibilitychange", () => { if (!document.hidden) checkForUpdate(); else stopAlertSound(); });
for (const ev of ["pageshow", "focus", "online"]) addEventListener(ev, () => checkForUpdate());
$("count").textContent = bootHe() ? "טוען…" : "Loading…";
$("status").textContent = bootHe() ? "מחכה לנתוני טיסות…" : "Waiting for flight data…";
const HAD_SETTINGS_EARLY = (() => { try { return !!localStorage.getItem("sky-settings"); } catch { return false; } })();
const DEF = { alerts: ["sos", "fighter", "giant", "wide", "heli", "over"], overAdded: true, sosAdded: true, flights: [], watchHex: [], lead: 3, near: 5, quietFrom: 23, quietTo: 7, sound: true, voice: false, voiceStyle: "tower", voiceLang: "auto", layer: "terrain", labels: true, only: false, colorByType: false, quiet: true, me: null, meManual: false, lang: /^he|^iw/i.test(navigator.language || "") ? "he" : "en" };
function cleanSettings(raw) {
 const s = { ...DEF };
 if (!raw || typeof raw !== "object" || Array.isArray(raw)) return s;
 if (Array.isArray(raw.alerts)) s.alerts = [...new Set(raw.alerts.filter(a => CATS.some(c => c.id === a)))];
 if (raw.overAdded !== true && CATS.some(c => c.id === "over") && !s.alerts.includes("over")) s.alerts.push("over");
 s.overAdded = true;
 if (raw.sosAdded !== true && CATS.some(c => c.id === "sos") && !s.alerts.includes("sos")) s.alerts.unshift("sos");
 s.sosAdded = true;
 if (Array.isArray(raw.flights)) s.flights = [...new Set(raw.flights.map(flightNorm).filter(f => /^[A-Z0-9]{3,8}$/.test(f)))].slice(0, FLIGHTS_MAX);
 if (Array.isArray(raw.watchHex)) { const ok = new Set(cleanHexes(raw.watchHex.map(w => w && w.h))); s.watchHex = raw.watchHex.filter(w => w && ok.delete(String(w.h).toLowerCase())).map(w => ({ h: String(w.h).toLowerCase(), n: typeof w.n === "string" ? w.n.slice(0, 24) : "", ...(w.till > 0 && { till: w.till }) })); }
 if ([1, 2, 3, 5].includes(+raw.lead)) s.lead = +raw.lead; else if (+raw.lead === 8) s.lead = 5;
 if ([2, 5, 10, 20].includes(+raw.near)) s.near = +raw.near;
 for (const k of ["quietFrom", "quietTo"]) if (Number.isInteger(raw[k]) && raw[k] >= 0 && raw[k] < 24) s[k] = raw[k];
 for (const k of ["sound", "voice", "labels", "only", "colorByType", "quiet", "meManual", "pushOff"]) if (typeof raw[k] === "boolean") s[k] = raw[k];
 if (["terrain", "street", "sat", "dark"].includes(raw.layer)) s.layer = raw.layer;
 if (["normal", "tower"].includes(raw.voiceStyle)) s.voiceStyle = raw.voiceStyle;
 if (["auto", "he", "en", "fr", "ru", "ar"].includes(raw.voiceLang)) s.voiceLang = raw.voiceLang;
 if (Array.isArray(raw.me) && raw.me.length === 2 && raw.me.every(Number.isFinite) && Math.abs(raw.me[0]) <= 90 && Math.abs(raw.me[1]) <= 180) s.me = [+raw.me[0], +raw.me[1]];
 if (raw.lang === "he" || raw.lang === "en") s.lang = raw.lang;
 if (Number.isFinite(raw.meAt)) s.meAt = raw.meAt;
 if (raw.meAcc >= 0) s.meAcc = raw.meAcc;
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
const LISTS = ["nearlist", "alerts-sheet", "album-sheet"];
const isWatched = p => !!matchFlight(p.call, S.flights) || S.flights.includes(flightNorm(p.call));
const hexWatched = hex => S.watchHex.some(w => w.h === hex);
const albumSeen = new Set();
const TXT = {
he: {
title: "השמיים מעלינו", mapLabel: "מפת המטוסים ברדיוס 90 ק״מ", settings: "הגדרות", mapType: "סוג מפה", myLocation: "חזרה למיקום שלי", back: "חזרה למפה", close: "סגירה",
count: "{n} מטוסים ברדיוס 90 ק״מ", loading: "טוען…",
alerts: "התראות", closest: "הכי קרוב", about: "אודות", navLabel: "ניווט ראשי", pushBtn: "להפעיל התראות לטלפון", pushRetry: "רישום ההתראות נכשל. ננסה שוב.", pushOff: "לכבות התראות לטלפון", lead: "כמה זמן לפני שהמטוס מגיע", near: "כמה קרוב אליי הוא צריך לעבור", sound: "צליל בהתראה", voice: "הקראה קולית של ההתראה", look: "הסתכל לכיוון {d}", up_low: "נמוך, קרוב לאופק", up_mid: "בערך באמצע השמיים", up_high: "גבוה, כמעט מעליך", demoBar: "מצב דוגמה — המטוסים לא אמיתיים", demoExit: "יציאה", whatsNew: "מה חדש", gotIt: "הבנתי", appUpdated: "האפליקציה עודכנה", refresh: "רענון",
whichPlanes: "על אילו מטוסים להתריע", map: "מפה", labels: "להציג שמות טיסות על המפה", only: "להציג רק את הסוגים שבחרתי", colorByType: "צבע לפי סוג מטוס",
location: "מיקום", useGps: "להשתמש במיקום שלי", install: "להתקין על הטלפון",
pushOn: "התראות פועלות כשהאפליקציה פתוחה.", pushClosed: "ההתראות פועלות גם כשהאפליקציה סגורה.", gpsCoarse: "מיקום לא מדויק, נשאר באחרון.", pushQuietNow: "שעות שקט: רק חירום וטיסה במעקב יקפצו.", locExplain: "המיקום משמש רק כדי לדעת מה עובר מעליך.", locBtn: "להשתמש במיקום שלי", pushNeedLoc: "להתראות סגורות צריך לאשר מיקום.", pushDenied: "ההתראות חסומות בהגדרות הדפדפן לאתר.",
testBtn: "לשלוח התראת בדיקה", testSent: "התראת הבדיקה תגיע בעוד 10 שניות. אפשר לסגור את האפליקציה עכשיו ולחכות לה.", testFail: "התראת הבדיקה נכשלה. נסה שוב.",
fbTitle: "תגובות ורעיונות לשיפור", fbPh: "למשל: להציג גם מסוקים", fbBtn: "לשלוח",
fbOpenBtn: "לכתוב תגובה", fbCancel: "ביטול", fbKind: "מה סוג התגובה?", fbBug: "באג", fbIdea: "רעיון", fbReview: "ביקורת",
pushAsk: "כדי לקבל התראה גם במסך אחר, הפעל התראות לטלפון.",
pushIos: "באייפון צריך קודם להוסיף את האפליקציה למסך הבית.", pushNone: "הדפדפן הזה לא תומך בהתראות.",
myLoc: "המיקום שלי", whereSet: "המיקום שלך: {c}", whereNone: "עוד לא נקבע מיקום, אז מוצג אזור תל אביב.",
gpsFail: "לא הצלחתי לקבל את המיקום שלך. אפשר לאשר מיקום בהגדרות הדפדפן.", noData: "אין כרגע חיבור לנתוני הטיסות. אנסה שוב בעוד רגע.", mapFail: "המפה לא נטענה. בדוק את החיבור ונסה לרענן את הדף.", demoBtn: "להציג מטוסים לדוגמה",
left: "המטוס יצא מהאזור", eta: "הכי קרוב בעוד {t} ({d} ק\"מ)", overNow: "עובר מעליך עכשיו!",
from: "יוצא מ", to: "נוחת ב", alt: "גובה", speed: "מהירות", dist: "מרחק ממך", relLbl: "אמינות", m: "מ'", kmh: "קמ\"ש", km: "ק\"מ",
dirs: ["צפון", "צפון-מזרח", "מזרח", "דרום-מזרח", "דרום", "דרום-מערב", "מערב", "צפון-מערב"],
lt1: "פחות מדקה", m1: "דקה", mN: "{n} דקות", in: "בעוד {t}", now: "עכשיו",
alertLine: "{name} יעבור מעליך <b>{when}</b>", alertNear: "{name} יעבור במרחק כ-{d} ק\"מ ממך <b>{when}</b>", pnOverIn: "{call} יעבור מעליך {when}", pnMayIn: "{call} עשוי לעבור לידך {when}", pnNearIn: "{call} יעבור כ-{d} ק\"מ ממך {when}", pnOverNow: "{call} מעליך ממש עכשיו", pnNearNow: "{call} עובר עכשיו כ-{d} ק\"מ ממך", pnDist: "עכשיו במרחק {km} ק\"מ", pnAlt: "גובה {m} מ' · {kmh} קמ\"ש", pnChose: "בחרת: {c}", pnRoute: "\u2068{a}\u2069 ← \u2068{b}\u2069", infoLabel: "מקורות הנתונים וקרדיט למפה", zoomIn: "הגדלת מפה", zoomOut: "הקטנת מפה", areaNote: "המפה מחוץ לאזור הנתונים שלך.", areaBack: "חזרה אליי", statusWait: "מחכה לנתוני טיסות…", statusDemo: "נתוני דוגמה", statusFresh: "עודכן לפני {s}", secs: "{n} שניות", statusOffline: "אין רשת · עודכן לפני {s}", statusStale: "הנתונים מלפני {s} — בודק שוב", statusReconnect: "מתחבר מחדש · עודכן לפני {s}", statusPartial: "חלק מהמקורות לא עונים", help: "איך זה עובד", recent: "התראות אחרונות", version: "גרסה {v}", share: "שיתוף המטוס", shareShort: "📤 שיתוף", catsTypes: "סוגי מטוסים", catsCond: "תנאים", catsOverlap: "מטוס אחד יכול להתאים לכמה סוגים — מספיק שסוג אחד שבחרת מתאים כדי להתריע.", pushFull: "ההתראות לטלפון מלאות כרגע (הגעת למכסת המנויים). ההתראות במפה ממשיכות לעבוד; נסה שוב בעוד כמה ימים.",
mil: "צבאי", aircraft: "מטוס", nearOpt: "עד {n} ק\"מ", legend: "מקרא", follow: "📍 להשאיר את המטוס במרכז", following: "המטוס במרכז המפה", vspeed: "קצב טיפוס", reg: "רישום", remaining: "נשארו כ-{km} ק\"מ בקו אווירי", etaDest: "נחיתה בעוד {t} בערך (הערכה)", noRoute: "יעד לא ידוע", trailSession: "עקבות מאז פתיחת האפליקציה", ft: "ft", mpm: "רגל/דקה", lowAlt: "נמוך", highAlt: "גבוה", nearest: "הכי קרוב אליי", countArea: "{n} מטוסים באזור תל אביב", areaPlanes: "מטוסים באזור תל אביב", rare: "נדיר", inactiveLoc: "ההתראות לא פעילות — לא נקבע מיקום", inactiveCats: "ההתראות לא פעילות — לא נבחרו סוגי מטוסים", focusGone: "המטוס ששותף כבר לא באזור. ככה נראים המטוסים עכשיו:", scanNote: "סגורה: סריקה כל דקה בערך; בעומס עלול להתעכב כמה דקות.", deleteHint: "מוחק הכול מהמכשיר ומהשרת; גיבוי מנהל שורד (פרטיות).", staleTag: "ישן", sortNear: "קרבה", sortSoon: "בקרוב", sortAlt: "גובה", sortSpd: "מהירות", relWhy: "גיל נתון, MLAT, מחלוקת מקורות", coolNote: "אותו מטוס: המתנה כ-20 דק׳ (מהיר) עד שעתיים (איטי), עד 3 שלבים.", sosNote: "חירום מאושר אחרי כ-20 שניות, פעם ב-24 שעות למטוס.", deleteSure: "בטוח? ללחוץ שוב למחיקה", deleteFail: "המחיקה מהשרת לא אושרה — נסו שוב כשיש חיבור.", city: "או לבחור יישוב", useCenter: "לקבוע מיקום במרכז המפה", quiet: "שעות שקט בלילה (רק חירום וטיסה במעקב)", qFrom: "שקט מ-", qTo: "עד", dismiss: "סגירת ההתראה", alertWhy: "למה קיבלת התראה", alertCat: "קטגוריה: {c}", alertNow: "עכשיו במרחק {km} ק\"מ ממך", alertPass: "יעבור במרחק כ-{d} ק\"מ ממך {when}", alertPassed: "כבר עבר את הנקודה הקרובה אליך", alertGone: "המטוס כבר לא באזור", alertAt: "התראה ב-{t}", alertLast: "בזמן ההתראה: במרחק {km} ק\"מ, מעבר צפוי כ-{d} ק\"מ", listEmpty: "אין מטוסים באזור כרגע.", listOnly: "יש מטוסים, אבל מוצגים רק הסוגים שבחרת. אפשר לשנות בהגדרות.", privacy: "פרטיות", privacyLink: "מה נשמר עליך ואיפה", termsLink: "תנאי שימוש", sources: "מקורות", sourcesLink: "מקורות ורישיונות", adminLink: "מנהל / ביקורות", deleteData: "למחוק את הנתונים שלי", retry: "לנסות שוב", listLoading: "טוען מטוסים…", statusError: "אין חיבור לנתוני טיסות", f429: "עומס 429", fNet: "רשת", fSlow: "איטי", fSrv: "שרת {n}", fErr: "שגיאה", dataBack: "החיבור לנתוני הטיסות חזר.", lazyFail: "לא הצלחנו לטעון. כדאי לבדוק את החיבור ולנסות שוב.",
sos_general: "🆘 משדר קוד חירום (7700)", sos_radio: "🆘 משדר שאין לו קשר רדיו (7600)", sos_hijack: "🆘 משדר קוד מצב חירום (7500)",
sosWhat_general: "הטייס דיווח על מצב חירום, למשל תקלה או נוסע שצריך עזרה רפואית. ברוב המקרים המטוס נוחת בשלום.", sosWhat_radio: "למטוס אין קשר רדיו עם הפיקוח. לרוב זו תקלה טכנית בלבד, והוא ממשיך לפי תוכנית הטיסה.", sosWhat_hijack: "זה קוד חירום מיוחד, ולפעמים הוא משודר בטעות. אל תסיקו מסקנות מהמפה.",
sosSay: "שימו לב, מטוס בחירום", followedFlight: "עקבת אחרי טיסה {f}", followedPlane: "ביקשת התראה על המטוס הזה", ptrBtn: "🧭 איפה הוא בשמיים?", tlvOpen: "🛬 לוח נחיתות והמראות בנתב\"ג", ptrNoSensor: "המכשיר לא נותן גישה למצפן", pwatchBtn: "✈ התראה על המטוס הזה", pwatchAdded: "נקבל התראה כש-{f} יעבור שוב לידך, בכל טיסה.", followTag: "טיסה שעקבת אחריה", watchBtn: "🔔 התראה על הטיסה הזו", watchAdded: "נקבל התראה כשטיסה {f} תתקרב אליך.", followShort: "📍 במרכז", followingShort: "📍 במרכז ✓", ptrShort: "🧭 איפה?", watchShort: "🔔 התראה", sheetMore: "עוד פעולות ופרטים", pwatchHint: "בכל טיסה של המטוס הזה, גם במספר אחר",
flightsTitle: "טיסות שאני עוקב אחריהן", flightsPh: "למשל LY315", flightsAdd: "מספר טיסה להוספה", flightsAddBtn: "להוסיף", flightsFull: "אפשר לעקוב אחרי עד {n} טיסות. הסר אחת כדי להוסיף.",
voiceStyle: "סגנון קול", voiceNormal: "רגיל", voiceTower: "מגדל פיקוח", voiceLang: "שפת הקול", voiceAuto: "כמו שפת האפליקציה", voiceSampleBtn: "האזנה לדוגמה", sayFlight: "טיסה {f}", sayRoute: "מ-{a} ל-{b}", towerHead: "הכרזת מגדל פיקוח", voiceFail: "לא הצלחתי להשמיע קול במכשיר. בדוק שקול בעברית מותקן ושהעוצמה פתוחה.", voiceNoLang: "לא נמצא קול ב{lang} במכשיר; ההכרזה תישמע בשפת האפליקציה. אפשר להתקין קול בהגדרות המכשיר",
album: "אלבום המטוסים שלי", albumOpen: "📒 לפתוח את האלבום", albumNew: "מדבקה חדשה באלבום: {name}",
layers: { terrain: "שטח ומדינות", street: "רחובות", sat: "לוויין", dark: "לילה" }
},
en: {
title: "Sky Above", mapLabel: "Map of the planes within 90 km", settings: "Settings", mapType: "Map type", myLocation: "Back to my location", back: "Back to the map", close: "Close",
count: "{n} planes within 90 km", loading: "Loading…",
alerts: "Alerts", closest: "Closest", about: "About", navLabel: "Main navigation", pushBtn: "Turn on phone notifications", pushRetry: "Alert registration failed. Retrying.", pushOff: "Turn off phone notifications", lead: "How long before the plane arrives", near: "How close it has to pass", sound: "Alert sound", voice: "Read alerts aloud", look: "Look {d}", up_low: "low, near the horizon", up_mid: "about halfway up the sky", up_high: "high, almost overhead", demoBar: "Demo mode — these planes are not real", demoExit: "Exit", whatsNew: "What's new", gotIt: "Got it", appUpdated: "The app was updated", refresh: "Refresh",
whichPlanes: "Which planes to alert about", map: "Map", labels: "Show flight names on the map", only: "Show only the types I picked", colorByType: "Color by plane type",
location: "Location", useGps: "Use my location", install: "Install on my phone",
pushOn: "Alerts work while open.", pushClosed: "Alerts work even when closed.", gpsCoarse: "Inaccurate location; keeping last.", pushQuietNow: "Quiet hours: only emergencies and followed flights pop.", locExplain: "Your location is used only to know what flies above you.", locBtn: "Use my location", pushNeedLoc: "Allow location for closed-app alerts.", pushDenied: "Notifications are blocked in browser settings.",
testBtn: "Send a test notification", testSent: "The test notification arrives in 10 seconds. You can close the app now and wait for it.", testFail: "Test notification failed. Try again.",
fbTitle: "Feedback and ideas", fbPh: "For example: show helicopters too", fbBtn: "Send",
fbOpenBtn: "Write feedback", fbCancel: "Cancel", fbKind: "What kind of feedback?", fbBug: "Bug", fbIdea: "Idea", fbReview: "Review",
pushAsk: "To get alerts on other screens too, turn on phone notifications.",
pushIos: "On iPhone, add the app to your Home Screen first.", pushNone: "This browser doesn't support notifications.",
myLoc: "My location", whereSet: "Your location: {c}", whereNone: "No location set yet, so the Tel Aviv area is shown.",
gpsFail: "I couldn't get your location. You can allow location in your browser settings.", noData: "No connection to flight data right now. Trying again shortly.", mapFail: "The map failed to load. Check your connection and refresh the page.", demoBtn: "Show sample planes",
left: "The plane left the area", eta: "Closest in {t} ({d} km)", overNow: "Passing over you now!",
from: "From", to: "To", alt: "Altitude", speed: "Speed", dist: "Distance", relLbl: "Reliability", m: "m", kmh: "km/h", km: "km",
dirs: ["north", "northeast", "east", "southeast", "south", "southwest", "west", "northwest"],
lt1: "under a minute", m1: "1 minute", mN: "{n} minutes", in: "in {t}", now: "now",
alertLine: "{name} passes over you <b>{when}</b>", alertNear: "{name} passes about {d} km from you <b>{when}</b>", pnOverIn: "{call} passes over you {when}", pnMayIn: "{call} may pass near you {when}", pnNearIn: "{call} passes about {d} km from you {when}", pnOverNow: "{call} is right above you now", pnNearNow: "{call} is passing about {d} km from you now", pnDist: "{km} km away now", pnAlt: "{m} m up · {kmh} km/h", pnChose: "You chose: {c}", pnRoute: "{a} → {b}", infoLabel: "Data sources and map credit", zoomIn: "Zoom in", zoomOut: "Zoom out", areaNote: "The map is outside your data area.", areaBack: "Back to me", statusWait: "Waiting for flight data…", statusDemo: "Demo data", statusFresh: "Updated {s} ago", secs: "{n}s", statusOffline: "Offline · updated {s} ago", statusStale: "Data is from {s} ago — retrying", statusReconnect: "Reconnecting · updated {s} ago", statusPartial: "Some sources are not answering", help: "How it works", recent: "Recent alerts", version: "Version {v}", share: "Share this plane", shareShort: "📤 Share", catsTypes: "Plane types", catsCond: "Conditions", catsOverlap: "One plane can match several types — one selected match is enough to alert.", pushFull: "Phone notifications are full right now (subscriber limit reached). In-app alerts keep working; try again in a few days.",
mil: "Military", aircraft: "Aircraft", nearOpt: "within {n} km", legend: "Legend", follow: "📍 Keep the plane centered", following: "Plane kept centered", vspeed: "Climb rate", reg: "Registration", remaining: "about {km} km to go (straight line)", etaDest: "Landing in about {t} (estimate)", noRoute: "Destination unknown", trailSession: "Trail since you opened the app", ft: "ft", mpm: "ft/min", lowAlt: "Low", highAlt: "High", nearest: "Closest to me", countArea: "{n} planes near Tel Aviv", areaPlanes: "Planes near Tel Aviv", rare: "Rare", inactiveLoc: "Alerts are off — no location set", inactiveCats: "Alerts are off — no plane types picked", focusGone: "The shared plane already left the area. Here is what is flying now:", scanNote: "Closed: scans about every minute; under load it can slip a few minutes.", deleteHint: "Deletes everything here and on the server; an admin backup survives (Privacy).", staleTag: "old", sortNear: "Closest", sortSoon: "Soon", sortAlt: "Altitude", sortSpd: "Speed", relWhy: "Data age, MLAT, source disagreement", coolNote: "Same plane: ~20 min wait (fast) to 2 h (slow), up to 3 stages.", sosNote: "Emergency confirmed after ~20 s, once per plane per 24 h.", deleteSure: "Sure? Tap again to delete", deleteFail: "Server deletion was not confirmed — try again when online.", city: "Or pick a town", useCenter: "Set location to map center", quiet: "Quiet hours at night (only emergencies and followed flights)", qFrom: "Quiet from", qTo: "until", dismiss: "Dismiss alert", alertWhy: "Why you got this alert", alertCat: "Category: {c}", alertNow: "Now {km} km from you", alertPass: "Will pass about {d} km from you {when}", alertPassed: "Already passed its closest point to you", alertGone: "This plane already left the area", alertAt: "Alert at {t}", alertLast: "At alert time: {km} km away, expected pass about {d} km", listEmpty: "No planes in the area right now.", listOnly: "There are planes, but only your picked types are shown. You can change this in Settings.", privacy: "Privacy", privacyLink: "What is stored about you and where", termsLink: "Terms of use", sources: "Sources", sourcesLink: "Sources and licenses", adminLink: "Admin / reviews", deleteData: "Delete my data", retry: "Try again", listLoading: "Loading planes…", statusError: "No flight-data connection", f429: "busy 429", fNet: "network", fSlow: "slow", fSrv: "server {n}", fErr: "error", dataBack: "Flight data connection is back.", lazyFail: "Couldn't load that. Check your connection and retry.",
sos_general: "🆘 Squawking an emergency (7700)", sos_radio: "🆘 Squawking lost radio contact (7600)", sos_hijack: "🆘 Squawking an emergency code (7500)",
sosWhat_general: "The pilot declared an emergency, such as a fault or a passenger who needs medical help. Most of the time the plane lands safely.", sosWhat_radio: "The plane has no radio contact with air traffic control. It's usually just a technical fault, and it keeps to its flight plan.", sosWhat_hijack: "This is a special emergency code, and it's sometimes set by mistake. Don't draw conclusions from the map.",
sosSay: "Heads up, a plane in an emergency", followedFlight: "You follow flight {f}", followedPlane: "You asked for alerts on this plane", ptrBtn: "🧭 Where is it in the sky?", tlvOpen: "🛬 Ben Gurion arrivals and departures", ptrNoSensor: "This device doesn't share its compass", pwatchBtn: "✈ Alert me about this plane", pwatchAdded: "You'll get an alert when {f} passes near you again, on any flight.", followTag: "A flight you follow", watchBtn: "🔔 Alert me about this flight", watchAdded: "You'll get an alert when flight {f} comes near you.", followShort: "📍 Center", followingShort: "📍 Centered ✓", ptrShort: "🧭 Where?", watchShort: "🔔 Alert me", sheetMore: "More actions & details", pwatchHint: "Every flight of this plane, any flight number",
flightsTitle: "Flights I follow", flightsPh: "For example LY315", flightsAdd: "Flight number to add", flightsAddBtn: "Add", flightsFull: "You can follow up to {n} flights. Remove one to add another.",
voiceStyle: "Voice style", voiceNormal: "Normal", voiceTower: "Tower", voiceLang: "Voice language", voiceAuto: "Same as app language", voiceSampleBtn: "Listen to a sample", sayFlight: "flight {f}", sayRoute: "From {a} to {b}", towerHead: "Tower announcement", voiceFail: "Couldn't play voice on this device. Check that a voice for this language is installed and volume is up.", voiceNoLang: "No {lang} voice on this device; announcements will use the app language. Install one in device settings.",
album: "My plane album", albumOpen: "📒 Open the album", albumNew: "New sticker in your album: {name}",
layers: { terrain: "Terrain", street: "Streets", sat: "Satellite", dark: "Night" }
}
};
const tx = k => TXT[S.lang][k] ?? TXT.he[k];
const t = (k, v = {}) => String(TXT[S.lang][k] ?? TXT.he[k] ?? k).replace(/\{(\w+)\}/g, (_, x) => v[x] ?? "");
const fmt = n => Math.round(n).toLocaleString(S.lang === "he" ? "he-IL" : "en-US");
const catName = c => S.lang === "en" ? c.en : c.name;
const typeName = p => p.info.en || p.desc || p.t || t("aircraft");
const mins = s => s < 60 ? t("lt1") : s < 90 ? t("m1") : t("mN", { n: Math.round(s / 60) });
const dur = s => { if (s < 5400) return mins(s); const m = Math.round(s / 60); return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")} ${S.lang === "he" ? "שעות" : "h"}`; };
const zoneName = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch { return ""; } };
var VOICE_LANG_NAMES={he:"עברית",en:"English",fr:"Français",ru:"Русский",ar:"العربية"};
function drawLegend(){globalThis.__legend?.()}function drawVoiceHint(){window.__skyVoiceLib?.drawVoiceHint()}
function applyLang() {
 const he = S.lang === "he";
 document.documentElement.lang = S.lang; document.documentElement.dir = he ? "rtl" : "ltr";
 document.title = t("title");
 const ba=$("back-arrow");if(ba)ba.textContent = he ? "→" : "←";
 for (const el of document.querySelectorAll("[data-i18n]")) { const v = TXT[S.lang][el.dataset.i18n] ?? TXT.he[el.dataset.i18n]; if (v != null) el.textContent = v; }
 for (const el of document.querySelectorAll("[data-i18n-aria]")) el.setAttribute("aria-label", t(el.dataset.i18nAria));
 for (const el of document.querySelectorAll("[data-i18n-ph]")) { el.placeholder = t(el.dataset.i18nPh); if (!el.dataset.i18nAria) el.setAttribute("aria-label", t("fbTitle")); }
 $("lead").innerHTML = [1, 2, 3, 5].map(n => `<option value="${n}">${n === 1 ? t("m1") : t("mN", { n })}</option>`).join("");
 $("near").innerHTML = [2, 5, 10, 20].map(n => `<option value="${n}">${t("nearOpt", { n })}</option>`).join("");
 $("lead").value = S.lead; $("near").value = S.near;
 $("layers").innerHTML = Object.keys(LAYERS).map(id => `<button role="menuitemradio" data-id="${id}" aria-checked="${id === S.layer}">${tx("layers")[id]}</button>`).join("");
 $("layer").innerHTML = Object.keys(LAYERS).map(id => `<option value="${id}">${tx("layers")[id]}</option>`).join("");
 $("layer").value = S.layer;
 const vs=$("voice-style");if(vs){vs.innerHTML= ["normal", "tower"].map(id => `<option value="${id}">${t(id === "tower" ? "voiceTower" : "voiceNormal")}</option>`).join(""); vs.value = S.voiceStyle; }
 const vl=$("voice-lang");if(vl){vl.innerHTML=[["auto",t("voiceAuto")],...Object.entries(VOICE_LANG_NAMES)].map(([id,n])=>`<option value="${id}">${n}</option>`).join("");vl.value=S.voiceLang||"auto";}
 $("lang").value = S.lang;
 drawLegend(); drawVoiceHint();
 if (pendingVersion && !$("update-bar").hidden) showUpdateBar(pendingVersion);
}
const HERE = "HERE, Garmin", OSMC = "© OpenStreetMap contributors";
const LAYERS = {
 terrain: { attr: HERE + ", " + OSMC, k: "topographic" },
 street: { attr: HERE + ", " + OSMC, k: "streets" },
 sat: { attr: "Maxar, Earthstar Geographics", labels: { k: "imagery/labels" } },
 dark: { attr: HERE, nat: 16, k: "dark-gray" }
};
const CARTO = { topographic: "light_all", streets: "rastertiles/voyager", "dark-gray": "dark_all", "imagery/labels": "rastertiles/voyager_only_labels" };
let osmMode = !globalThis.ESRI_KEY, carto = 0, tilesLow;
const anyKey = () => globalThis.ESRI_KEY || globalThis.CARTO_KEY;
const mapSrc = k => osmMode ? "osm" : CARTO[k] && globalThis.CARTO_KEY && (carto || !globalThis.ESRI_KEY) ? carto > 1 ? "osm" : "carto" : globalThis.ESRI_KEY && !globalThis.srcOff?.("Esri") ? "esri" : "osm";
const mapStep = k => { const s = mapSrc(k); return s !== "osm" && CARTO[k] && globalThis.CARTO_KEY && (carto = s === "esri" ? 1 : 2); };
const link = (u, t) => `<a href="https://${u}" target="_blank" rel="noopener">${t}</a>`;
const mapAttr = (l, s) => s === "esri" ? link("www.esri.com", "Powered by Esri") + (l.attr ? " | " + l.attr : "") : link("www.openstreetmap.org/copyright", OSMC) + (s === "carto" ? ", " + link("carto.com/attributions", "© CARTO") : "");
function tiles(l, max = 19, osm) {
 const s = osm === true ? "osm" : osm || mapSrc(l.k), o = { attribution: mapAttr(l, s), maxZoom: max }, q = "?token=" + encodeURIComponent(globalThis.ESRI_KEY), half = { tileSize: 512, zoomOffset: -1 };
 if (s === "osm") return L.tileLayer(globalThis.srcOff?.("OpenStreetMap") ? L.Util.emptyImageUrl : "https://tile.openstreetmap.org/{z}/{x}/{y}.png", { ...o, maxZoom: 19 });
 if (s === "carto") return L.tileLayer("https://{s}.basemaps.cartocdn.com/" + CARTO[l.k] + "/{z}/{x}/{y}@2x.png?key=" + encodeURIComponent(globalThis.CARTO_KEY), { ...o, subdomains: "abcd", ...(tilesLow && half) });
 if (l.k) return L.tileLayer("https://static-map-tiles-api.arcgis.com/arcgis/rest/services/static-basemap-tiles-service/v1/arcgis/" + l.k + "/static/tile/{z}/{y}/{x}" + q, { ...o, ...half, maxNativeZoom: l.nat });
 return L.tileLayer("https://ibasemaps-api.arcgis.com/arcgis/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}" + q, o);
}
let booted;const failRoute=()=>{if(booted)return;const s=location.hash==="#settings";$("settings").hidden=!s;$("main").hidden=s;setNav(s?"nav-settings":"nav-map");if(s)scrollTo(0,0)};
addEventListener("hashchange",failRoute);
let acted,hash0=location.hash;onpointerdown=onkeydown=onclick=e=>{acted||=e.isTrusted};
$("nav-settings").onclick=e=>{if(!booted&&location.hash==="#settings"){e.preventDefault();location.hash="#home"}};
$("lang").addEventListener("change",e=>{S.lang=e.target.value;save();
if(!booted){const n=$("note");$("count").textContent=t(n.hidden?"statusError":"loading");$("status").textContent=t(n.hidden?"mapFail":"statusWait");if(!n.hidden){n.firstChild.textContent=t("mapFail");n.querySelector("button").textContent=t("retry");}try{applyLang();}catch{}return;}
applyLang();$("data-live").textContent="";
pushSync(true);dispatchEvent(new Event("skylang"));drawCats();pushStatus();drawWhere();drawExtra();drawInactive();

if(!$("welcome").hidden){window.welcomeMsg="";window.drawWelcome?.();}if(!$("nearlist").hidden)drawNearList();drawSheet();tick();});
if (typeof L === "undefined") {
 $("count").textContent = t("loading");
 $("status").textContent = t("statusWait");
 const n = $("note"); n.dataset.kind = "data";
 n.innerHTML = esc(t("mapFail")) + `<br><button id="map-retry">${esc(t("retry"))}</button>`;
 n.hidden = false;
 n.querySelector("button").addEventListener("click", () => location.reload());
 failRoute();
 try{applyLang();}catch{}
 addEventListener("error", e => { if (/Leaflet failed to load/.test(e.error?.message || e.message || "")) e.preventDefault(); }, { once: true });
 throw new Error("Leaflet failed to load");
}
const RM = matchMedia("(prefers-reduced-motion: reduce)").matches;
const map = L.map("map", { zoomControl: false, worldCopyJump: true, attributionControl: false, minZoom: 5, maxBounds: [[-85, -180], [85, 180]], maxBoundsViscosity: .8, zoomAnimation: !RM, fadeAnimation: !RM, markerZoomAnimation: !RM }).setView(me, 9), at0 = me;
if (RM) {
 for (const f of ["panTo", "panBy", "setView", "fitBounds"]) { const o = map[f].bind(map); map[f] = (a, b, c) => f === "setView" ? o(a, b, { ...c, animate: false }) : o(a, { ...b, animate: false }); }
 map.flyTo = (a, z, o) => map.setView(a, z, o);
}
const TILES = {};
L.TileLayer?.addInitHook(function(){const u=this._url;this.on("tileloadstart",()=>{TILES[u]=-~TILES[u]})});
let base = null, over = null, srcList = [], curLayer = null;
let mapRetry;
const satNames = s => { const o = over = tiles(LAYERS.sat.labels, 19, s).addTo(map); let lf = 0; o.on("tileload",()=>{lf=Math.max(0,lf-1)}); o.on("tileerror",()=>{if(++lf>3&&o===over){map.removeLayer(o);over=null;if(s==="carto")satNames("esri");drawInfo()}}); };
const mapOk = () => { clearTimeout(mapRetry); mapRetry = 0; }, remap = () => { if (!mapRetry) return; mapRetry = 0; if (carto > 1) carto = 0; if (anyKey()) osmMode = false; setLayer(S.layer, false); };
addEventListener("online", () => { if (carto > 1) mapRetry ||= 1; remap(); });
function setLayer(id, persist = true) {
 if (!LAYERS[id]) id = "terrain";
 if (persist && (anyKey())) { osmMode = false; if (carto > 1) carto = 1; }
 const l = LAYERS[id];
 if (base) map.removeLayer(base);
 if (over) { map.removeLayer(over); over = null; }
 curLayer = id;
 let fails = 0, loaded = false, told;
 base = tiles(l).addTo(map);
 const b = base, down = () => queueMicrotask(() => {
 if (b !== base) return;
 if (mapStep(l.k)) return setLayer(id, false);
 if (mapSrc(l.k) === "esri") {if(l.k){osmMode=true;mapRetry||=setTimeout(remap,18e5)}return setLayer(l.k?S.layer:"terrain",false)}
 if(!told){told=1;clearTimeout(mapRetry);mapRetry=setTimeout(remap,6e4);extra().then(()=>mapNote()).catch(()=>{}); }
 });
 base.on("tileload", () => {loaded=true;fails=Math.max(0,fails-1)});
 base.on("tileerror", () => { if (++fails<<(tilesLow&&/carto/.test(base._url)) >= (loaded ? 8 : 4))down(); });
 base.on("load",()=>{if(fails&&!loaded)down()});
 if (l.labels && mapSrc() === "esri") satNames(globalThis.CARTO_KEY ? "carto" : "esri");
 $("layers-btn").hidden = $("layer").disabled = false;
 if (persist) { S.layer = id; save(); mapOk(); }
 for (const b of $("layers").children) b.setAttribute("aria-checked", b.dataset.id === id);
 $("layer").value = id;
 drawInfo();
}
function drawInfo() {
 const lk = (a, k) => a.map(s => ` · <a href="${s.home}" target="_blank" rel="noopener">${esc(s[k] || s.name)}</a>`).join("");
 const l = LAYERS[curLayer || S.layer], n = over?.options.attribution || "", b = base?.options?.attribution || mapAttr(l, mapSrc(l.k)), at = b.includes(n) ? b : b + " | " + n;
 const all = k => ` · <a href="sources.html" dir="auto">${esc(t(k))}</a>`;
 const put = (id, h) => { $(id).innerHTML = h.replace(/^ · /, ""); };
 put("credit", at + lk(srcList, "name") + all("sources")); put("infobox", at + lk(srcList.length ? srcList : srcsOn(), "credit") + all("sourcesLink"));
}
const PANELS = [["layers", "layers-btn"], ["legend", "legend-btn"], ["infobox", "info-btn"]];
let esriAsked = false;
async function loadEsriKey() {
 if (globalThis.ESRI_KEY || esriAsked) return; esriAsked = true;
 try { const r = await fetch("/api/map-config", { cache: "no-store", signal: AbortSignal.timeout?.(6000) });
 const j = r.ok && await r.json() || {}, key = j.esriKey?.trim();
 if (/^[A-Za-z0-9._~-]{20,}$/.test(key || "")) globalThis.ESRI_KEY = key; else esriAsked = false;
 if (j.cartoKey) globalThis.CARTO_KEY = j.cartoKey;
 if (j.off) store.set("sky-off", SRC_OFF = j.off);
 tilesLow = j.low;
 if (anyKey() || j.off) { osmMode = !anyKey(); setLayer(curLayer || S.layer, false); }
 } catch { esriAsked = false; }
}
globalThis.addEventListener?.("online", () => { esriAsked = false; loadEsriKey(); });
const shutPanels = keep => { for (const [p, b] of PANELS) if (p !== keep) { $(p).hidden = true; $(b).setAttribute("aria-expanded", false); } };
const togglePanel = p => e => { e.stopPropagation(); shutPanels(p); const h = !$(p).hidden; $(p).hidden = h; e.currentTarget.setAttribute("aria-expanded", !h); if (!h) $(p).focus({ preventScroll: true }); };
$("info-btn").addEventListener("click", togglePanel("infobox"));
const meMarker = L.marker(me, { icon: L.divIcon({ className: "", html: '<div class="me"></div>', iconSize: [16, 16], iconAnchor: [8, 8] }), interactive: false, keyboard: false, zIndexOffset: -100 }).addTo(map);
const ring = L.circle(me, { radius: S.near * 1000, color: "#2563eb", weight: 1.5, fill: false, dashArray: "5 7", interactive: false }).addTo(map);
function drawInactive() {
 const el = $("inactive"); if (!el) return;
 const msg = DEMO ? "" : !alertLocs().length ? t("inactiveLoc") : !S.alerts.length && !S.flights.length && !S.watchHex.length ? t("inactiveCats") : "";
el.hidden = !msg;
 if (msg && el.textContent !== msg) el.textContent = msg;
}
function drawWhere() {
 const lh = $("loc-hint"); if (lh) { lh.hidden = !!S.me || permAnswers().loc !== "denied"; lh.textContent = lh.hidden ? "" : t("gpsFail"); }
$("where").textContent = S.me ? t("whereSet", { c: `${me[0].toFixed(3)}, ${me[1].toFixed(3)}` }) + (globalThis.skyPlace?.(1) || "") : t("whereNone");
}
function moveMe(ll, fly) {
me = ll; meMarker.setLatLng(ll); ring.setLatLng(ll);
 if (S.me) { if (!map.hasLayer(meMarker)) meMarker.addTo(map); if (!map.hasLayer(ring)) ring.addTo(map); }
else { if (map.hasLayer(meMarker)) map.removeLayer(meMarker); if (map.hasLayer(ring)) map.removeLayer(ring); }
 if (fly) map.setView(ll, Math.max(map.getZoom(), 9));
drawWhere();
}
const gpsFake = ({latitude:a,longitude:o}) => !(store.get("sky-gps",0)>Date.now()) && /Jerusalem|Tel_Aviv/.test(zoneName()) && [[33.6,34.1,35.3,35.8],[29.7,30.4,30.9,31.8],[31.6,32.2,35.75,36.2]].some((b,i) => a>b[0]&&a<b[1]&&o>b[2]&&o<b[3]&&(window.gpsHeld=i+1,window.gpsNote?.(),1));
const savedFake = () => !S.meManual && gpsFake({ latitude: S.me[0], longitude: S.me[1] });
function locate(fly, done) {
if (!navigator.geolocation) { done?.(false); return; }
navigator.geolocation.getCurrentPosition(pos => {
geoHold = 0;
if (gpsFake(pos.coords)) { done?.(false); return; }
if (pos.coords.accuracy > 1000 && S.me) { note(t("gpsCoarse"),0,"explain"); done?.(true); return; }
const prev=S.me;
S.me = [pos.coords.latitude, pos.coords.longitude]; S.meAt = Date.now(); S.meAcc = pos.coords.accuracy>0?Math.round(pos.coords.accuracy):null; S.meManual = false; save(); recordPerm("loc", "granted"); moveMe(S.me, fly); load(true); startWatch(); drawInactive();
const mv=!prev||movedKm(prev,S.me)>.5||(S.pushSent&&movedKm([S.pushSent.lat,S.pushSent.lon],S.me)>.5);pushSync(mv,mv);
done?.(true);
}, err => { err?.code==1&&recordPerm("loc","denied"); if (fly && !done) note(t("gpsFail"), false, "explain"); done?.(false, err?.code); }, { timeout: 10000, maximumAge: 60000 });
}
const kyAt = lat => 111.13292 - 0.55982 * Math.cos(2 * lat * Math.PI / 180) + 0.00117 * Math.cos(4 * lat * Math.PI / 180);
const kxAt = lat => Math.max(5, 111.32 * Math.cos(lat * Math.PI / 180));
const dlon = (a, b) => ((a - b + 540) % 360) - 180;
function movedKm(a, b) { return Math.hypot((a[0] - b[0]) * kyAt(a[0]), dlon(a[1], b[1]) * kxAt(a[0])); }
function watchDecision(syncedMe, loadMe, ll, now, lastSyncAt) {
 return { sync: movedKm(syncedMe, ll) > .5 && now - lastSyncAt > 60000, reload: movedKm(loadMe, ll) > 5 };
}
var geoHold = 0, geoP;
let watchId = null, watchSyncedMe = null, watchLoadMe = null, watchSyncAt = 0, watchRetry = 0, watchAt = 0;
function startWatch() {
 if (geoHold || document.hidden || watchId != null || !navigator.geolocation || !S.me || S.meManual) return;
watchSyncedMe = watchLoadMe = S.me;
 watchId = navigator.geolocation.watchPosition(pos => {
 if (S.meManual || gpsFake(pos.coords)) return;
 const ll = [pos.coords.latitude, pos.coords.longitude];
 if (pos.coords.accuracy > 1000) return;
 if (movedKm(me, ll) < .05) return;
 if (movedKm(me, ll) > 10 && Date.now() - watchAt < 60000 && pos.coords.accuracy > 100) return;
watchAt = Date.now();
S.me = ll; S.meAt = Date.now(); S.meAcc = pos.coords.accuracy>0?Math.round(pos.coords.accuracy):null; save(); moveMe(ll, false);
 const d = watchDecision(watchSyncedMe, watchLoadMe, ll, Date.now(), watchSyncAt);
 if (d.reload) { watchLoadMe = ll; load(); }
 if (d.sync) { watchSyncedMe = ll; watchSyncAt = Date.now(); pushSync(); }
else if (movedKm(watchSyncedMe, ll) > .5 && !watchRetry)
watchRetry = setTimeout(() => { watchRetry = 0; pushSync(); }, 61000);
 }, err => { if (err.code === 1) { navigator.geolocation.clearWatch(watchId); watchId = null; } },
{ enableHighAccuracy: false, maximumAge: 30000, timeout: 20000 });
}
document.addEventListener("visibilitychange", () => { if (document.hidden) { if (watchId != null) { navigator.geolocation.clearWatch(watchId); watchId = null; } } else geoSync(); });
function restartWatch() { if (watchId != null && navigator.geolocation) { navigator.geolocation.clearWatch(watchId); watchId = null; } startWatch(); }
const geoQ = f => { try { navigator.permissions.query({ name: "geolocation" }).then(p => { (geoP ||= p).onchange = geoSync; f(p.state); }, () => f()); } catch { f(); } };
function geoSync() { geoQ(s => { geoHold = s === "prompt"; restartWatch(); }); }
function showLocExplain() {
 if (DEMO) return;
noteKind = "explain"; clearTimeout(noteTimer); $("note").dataset.kind = "explain";
 const x = t("locExplain");
$("note").innerHTML = esc(x) + `<br><button id="loc-btn">${esc(t("locBtn"))}</button><button class="note-x" aria-label="${esc(t("dismiss"))}">✕</button>`;
$("note").hidden = false;
noteTimer = armTop($("note"), 864e5, 864e5, () => hideNote());
}
const SOURCES=[{name:"adsb.fi",home:"https://adsb.fi"},{name:"adsb.lol",home:"https://adsb.lol"},{name:"FlyItalyADSB",home:"https://flyitalyadsb.com",credit:"Flight data: FlyItalyADSB (flyitalyadsb.com), CC BY-SA 4.0"}],srcsOn=()=>SOURCES.filter(x=>!globalThis.srcOff?.(x.name));
const srcOk={};let fails=0,failWhy="",okAt=0,lastDataAt=0,dataPartial=false,dataStale=false;
const dataState = () => DEMO ? "demo" : lastDataAt ? "ready" : fails ? "error" : "loading";
const planes = new Map();
function cleanRecord(a) {
 if (!a || typeof a !== "object") return null;
 if (typeof a.hex !== "string" || !/^~?[0-9a-f]{6}$/i.test(a.hex)) return null;
 if (!Number.isFinite(a.lat) || !Number.isFinite(a.lon) || Math.abs(a.lat) > 90 || Math.abs(a.lon) > 180) return null;
 const out = { hex: a.hex.toLowerCase(), lat: a.lat, lon: a.lon };
 const num = (f, lo, hi) => { if (Number.isFinite(a[f]) && a[f] >= lo && a[f] <= hi) out[f] = a[f]; };
num("gs", 0, 1300); num("alt_geom", -2000, 65000); num("baro_rate", -20000, 20000); num("geom_rate", -20000, 20000);
num("seen_pos", 0, 3600); num("dbFlags", 0, 255); num("track_rate", -3, 3); num("disputed", 1, 1); num("rel", 0, 100);
 if (Number.isFinite(a.track)) out.track = ((a.track % 360) + 360) % 360;
 if (Number.isFinite(a.true_heading)) out.true_heading = ((a.true_heading % 360) + 360) % 360;
 if (a.alt_baro === "ground" || (Number.isFinite(a.alt_baro) && a.alt_baro >= -2000 && a.alt_baro <= 65000)) out.alt_baro = a.alt_baro;
 for (const f of ["flight", "r", "t", "desc", "category", "ownOp", "type"]) if (typeof a[f] === "string") out[f] = a[f].slice(0, 80);
 if (out.flight) out.flight = out.flight.trim().toUpperCase();
 if (out.t) out.t = out.t.trim().toUpperCase();
 if (typeof a.squawk === "string" && /^[0-7]{4}$/.test(a.squawk)) out.squawk = a.squawk;
 if (typeof a.emergency === "string" && /^(general|lifeguard|minfuel|nordo|unlawful|downed)$/.test(a.emergency.trim().toLowerCase())) out.emergency = a.emergency.trim().toLowerCase();
 return out;
}
AbortSignal.timeout||=m=>{const c=new AbortController;setTimeout(()=>c.abort(),m);return c.signal};
const anySignal = (a, ms) => { const t = AbortSignal.timeout(ms); return a && AbortSignal.any ? AbortSignal.any([a, t]) : t; };
function cacheAgeSec(ageHeader, serverNow, clientNow) {
 const h = Number(ageHeader);
 return ageHeader != null && ageHeader !== "" && Number.isFinite(h) && h >= 0 ? Math.min(h, 180) : 0;
}
async function fetchServer(la, lo, signal) {
 const q=`/planes?lat=${la}&lon=${lo}`,bases=[API_URL.replace(/\/$/,"")];
 if(bases[0][0]==="/"&&typeof PUSH_URL==="string"&&!PUSH_URL.startsWith(location.origin))bases.push(PUSH_URL+"/api");
 let err;
 for(const b of bases){
 const t0 = Date.now();
 try {
 const r=await fetch(b+q,{cache:"no-store",signal:anySignal(signal,b===bases[0]?13000:6000)});
 if(!r.ok)throw Object.assign(new Error(r.status),{code:r.status});
 const j=await r.json(),ok=SOURCES.filter(x=>(j.sources||[]).includes(x.name));
 if(!j.stale)for(const x of ok)srcOk[x.name]=Date.now();
 if(!j.stale&&ok.map(x=>x.name).join()!==srcList.map(x=>x.name).join()){srcList=ok;drawInfo()}
 const age=Math.max(cacheAgeSec(r.headers.get("Age"),j.now,Date.now()),Math.min(180,Number(j.age)||0));
 return{ac:(j.ac||[]).map(cleanRecord).filter(Boolean).map(a=>({...a,_age:age,_stale:!!j.stale})),now:j.now||Date.now(),lost:(j.failed||[]).some(n=>Date.now()-srcOk[n]<12e4),partial:!!j.failed?.length||ok.length<srcsOn().length-1,stale:!!j.stale,age};
 } catch (e) {
 if(signal?.aborted)throw e;
e.code||=Date.now()-t0>12000||e.name==="TimeoutError"?"slow":e.name==="TypeError"?"net":"err";
err=e.code===429||e.code>=500?e:typeof err?.code==="number"?err:e;
 if(typeof e.code==="number"&&e.code!==404)break;
 }
 }
throw err;
}
async function fetchLive(signal) {
 if (typeof API_URL !== "string" || !API_URL) throw new Error("no api");
 const locs = alertLocs(), cells = [...new Set([...(S.me ? [] : [{ ll: me }]), ...locs].map(l => (Math.round(l.ll[0] * 20) / 20).toFixed(2) + "," + (Math.round(l.ll[1] * 20) / 20).toFixed(2)))];
 const rs = await Promise.allSettled(cells.map(c => fetchServer(...c.split(","), signal))), ok = rs.flatMap(r => r.status === "fulfilled" ? [r.value] : []);
 if (!ok.length) throw (rs.find(r => r.reason?.code === 429) || rs[0]).reason;
 const byHex = new Map();
 for (const r of ok) for (const a of r.ac) { const cur = byHex.get(a.hex);
 if (!cur || (a.seen_pos || 0) + (a._age || 0) < (cur.seen_pos || 0) + (cur._age || 0)) byHex.set(a.hex, a); }
 return { ac: [...byHex.values()], now: Math.max(...ok.map(r => r.now || 0)), lost: ok.length < rs.length || ok.some(r => r.lost), partial: ok.length < rs.length || ok.some(r => r.partial), stale: ok.some(r => r.stale), age: Math.max(...ok.map(r => r.age || 0)) };
}
const title = s => s ? s.split(" ").map(w => /[\d\-/]/.test(w) ? w.toUpperCase() : w.toLowerCase().replace(/^\w/, c => c.toUpperCase())).join(" ") : "";
function infoFor(a) {
 const i = ACINFO[a.t];
 if (i) return i;
 const c = { A1: "small", A2: "biz", A3: "narrow", A4: "narrow", A5: "wide", A7: "heli" }[a.category] || null;
 return { n: TYPES[a.t] || a.t, en: TYPES[a.t] || title(a.desc) || a.t, e: 0, c };
}
const sosFirst = new Map(), ghost = new Map(DEMO ? [] : Object.entries(store.get("sky-alerted", {})).filter(([, g]) => Date.now() - g?.[0] < 72e5 && Object.values(g[3] || {}).every(x => Array.isArray(x?.stages))));
let alertedKey = "";
function keepAlerted() {
 if (DEMO || globalThis.skyGone) return;
 const o = {}, put = (h, a, s, ls) => { const at = Math.max(0, ...Object.values(ls || {}).map(x => x.alerted && x.end || 0)); if (at) o[h] = [at, a, s, ls]; else delete o[h]; };
 for (const [h, g] of ghost) put(h, g[1], g[2], g[3]);
 for (const [h, p] of planes) put(h, p.alerted, p.alertStages, p.ls);
 const k = JSON.stringify(o); if (k !== alertedKey) { alertedKey = k; store.set("sky-alerted", o); }
}
function sosSeen(a, now, fresh = true) {
 const k = sosOf(a);
 if (!k) { sosFirst.delete(a.hex); return ""; }
 if (!fresh) return "";
 if (!sosFirst.has(a.hex)) sosFirst.set(a.hex, now);
 return DEMO || now - sosFirst.get(a.hex) >= SOS_CONFIRM_MS ? k : "";
}
function dropOld(now, ms) {
 for (const [hex, p] of planes) if (now - p.seen > (p.down ? 2e4 : ms)) { if (p.marker) map.removeLayer(p.marker); const tl = p.trail?.length > 1 && !p.down; if (p.alerted || p.ls || tl) ghost.set(hex, [now, p.alerted, p.alertStages, p.ls, ...(tl ? [[p.trail, p.seen, p.call]] : [])]); planes.delete(hex); sosFirst.delete(hex); if (hex !== picked) EXTRA.delete(hex); }
}
function ingest(list, extraAge = 0, fresh = true, lost) {
 const now = Date.now();
 for (const raw of Array.isArray(list) ? list : []) {
 try {
 const a = cleanRecord(raw);
 if (!a) continue;
 if (a.alt_baro === "ground") { const g = planes.get(a.hex); if (g) g.down = 1; continue; }
 const recAge = raw._age ?? extraAge, recFresh = fresh && !raw._stale;
 const call = (a.flight || "").trim();
 let p = planes.get(a.hex);
 if (!p) { const g = ghost.get(a.hex) || [], tl = g[4]; if (tl) g.length = 4; p = { hex: a.hex, alerted: g[1] || 0, alertStages: g[2], ls: g[3], ...(tl && now - tl[1] < 12e4 && tl[2] === call ? { trail: tl[0] } : {}) }; planes.set(a.hex, p); }
 let t0 = now - ((a.seen_pos || 0) + recAge) * 1000;
 if(p.lat0===a.lat&&p.lon0===a.lon&&a.gs>30&&p.t0<t0)t0=p.t0;
 if (p.lat0 != null) {
 const dt = Math.max(0, (t0 - p.t0) / 1000);
 const dist = Math.hypot((a.lat - p.lat0) * kyAt(a.lat), dlon(a.lon, p.lon0) * kxAt(a.lat));
 if (dist > (a.gs >= 0 ? Math.max(p.kmh || 0, a.gs * 1.852) * 1.15 : Math.max(p.kmh || 0, 600)) / 3600 * dt + 3 && dt < 300) {
p.seen = now;
 if (p.pending && t0 - p.pending[2] >= 5000 && Math.hypot((a.lat - p.pending[0]) * kyAt(a.lat), dlon(a.lon, p.pending[1]) * kxAt(a.lat)) <= 5) {
p.pending = null;
 } else { if (!p.pending || t0 - p.pending[2] >= 5000) p.pending = [a.lat, a.lon, t0]; p.suspect = true; continue; }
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
p.down = 0; p.stale = (a.seen_pos || 0) + recAge > 60;
 let was = null; if (p.marker && p.lat0 != null) { [p.lat, p.lon] = pos(p); was = shown(p); }
 Object.assign(p, {
call, reg: a.r || "", t: a.t || "", desc: title(a.desc), pre: call.slice(0, 3), mil: !!(a.dbFlags & 1), info: infoFor(a),
lat0: a.lat, lon0: a.lon, t0, track: a.track ?? a.true_heading ?? 0, trackKnown: typeof (a.track ?? a.true_heading) === "number",
kmh: (a.gs || 0) * 1.852, gsKnown: typeof a.gs === "number", altM: typeof a.alt_baro === "number" ? a.alt_baro * .3048 : typeof a.alt_geom === "number" ? a.alt_geom * .3048 : null,
vs: (a.baro_rate ?? a.geom_rate) == null ? null : (a.baro_rate ?? a.geom_rate) * .3048 / 60,
vsKnown: (a.baro_rate ?? a.geom_rate) != null, owner: a.ownOp || "", seen: now,
gnd: onGround(a), dis: a.disputed === 1, rel: a.rel, sos: sosSeen(a, now, recFresh), squawk: a.squawk || "", rate, landS: landSec(a), srcType: a.type || "", ageS: Math.round((a.seen_pos || 0) + recAge)
 });
 if (was) { const [la, lo] = pos(p); p.eLat = was[0] - la; p.eLon = dlon(was[1], lo); const eKm = distKm(was, [la, lo]); p.eAt = eKm > 6 ? 0 : now; p.eTau=Math.min(2e4,Math.max(900,eKm*3.6e6/Math.max(p.kmh,60))); }
 const tr = p.trail || (p.trail = []);
 if (DEMO && !tr.length) {
 const r0 = p.track * Math.PI / 180;
 for (let i = 14; i >= 1; i--) {
 const d = i * 2.2, bend = Math.sin(i / 3) * .8;
tr.push([a.lat - Math.cos(r0) * d / kyAt(a.lat) + bend / kyAt(a.lat), a.lon - Math.sin(r0) * d / kxAt(a.lat), Math.max(300, (p.altM || 6000) * (1 - i / 18))]);
 }
 }
 const last = tr[tr.length - 1];
 if (!last || Math.hypot((a.lat - last[0]) * kyAt(a.lat), dlon(a.lon, last[1]) * kxAt(a.lat)) > .3) { tr.push([a.lat, a.lon, p.altM]); if (tr.length > 400) { tr.shift(); if (tracked === a.hex) trailDirty = true; } else if (tracked === a.hex) trailGrew = true; }
 } catch (e) { ingest.e ||= (window.__skyErr ||= []).push({ m: "ingest " + e }) ?? 1; }
 }
 if (lost) for (const p of planes.values()) if (now - p.seen > 2e4) p.stale = true;
dropOld(now, lost ? 9e4 : 2e4);
 for (const [hex, g] of ghost) if (now - g[0] > 72e5) ghost.delete(hex); else if (g[4] && now - g[4][1] > 12e4) g.length = 4;
extraSweep(now);
}
let loadSeq = 0, loadCtl = null, loadInFlight = false, nextLoadAt = 0, loadTimer = 0;
async function load(force) {
 if (loadInFlight && !force) return;
 globalThis.clearTimeout?.(loadTimer);
 if (loadCtl) loadCtl.abort();
 const ctl = loadCtl = new AbortController(), seq = ++loadSeq;
 loadInFlight = true;
 try {
 const res = DEMO ? { ac: (await more(), demoData()), now: Date.now(), partial: false } : await fetchLive(ctl.signal);
 if (seq !== loadSeq) return;
ingest(res.ac, res.age || 0, !res.stale, res.lost);
 if (!DEMO && res.ac.length) store.set("sky-last-planes", { at: Date.now() - (res.age || 0) * 1e3, ac: res.ac.slice(0, 120) });
 const hadFails = fails > 0;
fails=0;okAt=Date.now();nextLoadAt=Date.now()+(picked||res.stale||[...planes.values()].some(p=>p.approaching&&!p.stale)?12e3:15e3);lastDataAt=okAt-(res.age||0)*1e3;dataPartial=!!res.partial;dataStale=!!res.stale;
 if (noteKind === "data") $("note").hidden = true;
 if (hadFails && $("data-live")) $("data-live").textContent = t("dataBack");
 } catch (e) {
 if (seq !== loadSeq || ctl.signal.aborted) return;
fails++;
 const delay=Math.min(2000*2**(fails-1),30000);
nextLoadAt=Date.now()+delay;
loadTimer=globalThis.setTimeout?.(()=>{if(typeof document==="undefined"||!document.hidden)load()},delay);
 const c=e?.code,m=c==502&&self.noSrc?.();failWhy=m||t("f"+(c===429?429:c>=400?"Srv":c==="slow"?"Slow":c==="net"?"Net":"Err"),{n:c});if(!lastDataAt||fails>=3)note(m||t("noData"),true);
 } finally { if (seq === loadSeq) loadInFlight = false; }
}
const KX = () => kxAt(me[0]), KY = () => kyAt(me[0]);
function pos(p, cap = 60) {
 if (typeof REDUCED !== "undefined" && REDUCED) { p.hdg = p.track; p.rateNow = 0; return [p.lat0, p.lon0]; }
 if (!p.trackKnown || !p.gsKnown) { p.hdg = p.track; p.rateNow = 0; return [p.lat0, p.lon0]; }
 const dt = Math.max(0, Math.min((Date.now() - p.t0) / 1000, cap)), rate = p.rate || 0;
p.hdg = p.track + rate * (1 - .94 ** dt) / .061875; p.rateNow = rate * .94 ** dt;
 const o = pathOf(p.kmh, p.track, rate, dt, 5).slice(-1)[0];
 return [p.lat0 + o[1] / kyAt(p.lat0), p.lon0 + o[0] / kxAt(p.lat0)];
}
function shown(p) { const f = p.eAt && !REDUCED ?Math.min(1,Math.exp((p.eAt - Date.now()) / (p.eTau || 900))):0; return f > .01 ? [p.lat + p.eLat * f, p.lon + p.eLon * f] : [p.lat, p.lon]; }
let placesCache = null, placesAt = 0;
const placeId = (n, ll) => { let h = 14695981039346656037n; for (const c of String(n).replace(/[\0-\x1f\x7f\u202a-\u202e\u2066-\u2069<>]/g, "").trim().slice(0, 20) + "|" + (+ll[0].toFixed(4)) + "|" + (+ll[1].toFixed(4))) { h ^= BigInt(c.codePointAt(0)); h = (h * 1099511628211n) & 18446744073709551615n; } return "p" + h.toString(16).padStart(16, "0"); };
function alertLocs(fresh) {
 if (fresh || !placesCache || Date.now() - placesAt >= 2000) {
placesAt = Date.now();
 const pl = store.get("sky-ideas", {})?.places;
 placesCache = (Array.isArray(pl) ? pl : []).filter(x => x?.on && x.n && Array.isArray(x.ll) && x.ll.every(Number.isFinite) && Math.abs(x.ll[0]) <= 90 && Math.abs(x.ll[1]) <= 180
&& placeActiveHour(x.h0, x.h1, new Date().getHours()))
.slice(0, 3).map(x => ({ id: placeId(x.n, x.ll), name: String(x.n).slice(0, 20), ll: x.ll }));
 }
 return [...(S.me || DEMO ? [{ id: "me", name: t("myLoc"), ll: S.me || me }] : []), ...placesCache];
}
function geom(p, ll) {
 const x = dlon(p.lon, ll[1]) * kxAt(ll[0]), y = (p.lat - ll[0]) * kyAt(ll[0]), km = Math.hypot(x, y);
 const [cpaT, cpaKm, lands] = p.motionKnown ? cpaOf(x, y, p.kmh, p.hdg ?? p.track, p.rateNow ?? p.rate ?? 0, p.landS - (REDUCED ? 0 : Math.min((Date.now() - p.t0) / 1000, PREDICT_MAX_S))) : [-1, km];
 return { km, cpaT, cpaKm, lands, bearing: (Math.atan2(x, y) * 180 / Math.PI + 360) % 360 };
}
function enrich(p) {
 const q = (Date.now() - p.t0) / 1000 > PREDICT_MAX_S && pos(p, PREDICT_MAX_S);
[p.lat, p.lon] = pos(p);
p.motionKnown = !!(p.trackKnown && p.gsKnown);
 Object.assign(p, geom(q ? { ...p, lat: q[0], lon: q[1] } : p, me));
p.cats = CATS.filter(c => c.t(p)).map(c => c.id);
p.planeWatch = (S.watchHex || []).some(w => w.h === p.hex);
p.followed = matchFlight(p.call, S.flights) || matchFlight(EXTRA.get(p.hex)?.route?.iataCall, S.flights) || (p.planeWatch ? (p.call || p.reg || p.hex.toUpperCase()) : "");
p.hot = alertLocs().length > 0 && (!!p.followed || p.cats.some(c => S.alerts.includes(c)));
 const nk = nearFor(p);
p.approaching = p.hot && alertLocs().some(l => { const g = l.id === "me" ? p : geom(p, l.ll); return g.km <= nk || (g.cpaT > 0 && g.cpaT <= S.lead * 60 + 120 && g.cpaKm <= nk); });
 return p;
}
function nearFor(p) {
 const h = c => S.alerts.includes(c);
 return Math.max(S.near, p.followed || p.sos && h("sos") ? SOS_KM : h("over") && p.cats.includes("over") ? OVER_KM : 0);
}
function catById(id) {
 return id === "flight" ? FLIGHT_CAT : CATS.find(c => c.id === id);
}
const dir = deg => tx("dirs")[Math.round(deg / 45) % 8];
const airline = p => AIRLINES_EN[p.pre] || (p.mil ? t("mil") : p.owner) || "";
const code = p => p.call || p.reg || p.hex.toUpperCase();
const label = (p, out) => airline(p) || (!out || out < 2 && globalThis.ROUTE_OUT) && EXTRA.get(p.hex)?.route?.airline || code(p);
const GROUPS = {
narrow:  { color: "#eda100", he: "מטוס נוסעים", en: "Airliner" },
wide:    { color: "#d35400", he: "רחב גוף / ענק", en: "Wide-body / giant" },
cargo:   { color: "#b45309", he: "מטען", en: "Cargo" },
mil:     { color: "#c026d3", he: "קרב / צבאי", en: "Fighter / military" },
heli:    { color: "#0f766e", he: "מסוק", en: "Helicopter" },
small:   { color: "#2f8f3e", he: "קטן / מדחף", en: "Small / propeller" },
biz:     { color: "#2f7fc4", he: "מטוס מנהלים", en: "Business jet" },
unknown: { color: "#7a8794", he: "לא ידוע", en: "Unknown" }
};
const PLANE_YELLOW = "#eda100", SELECTED_COLOR = "#d63a12", SOS_COLOR = "#dc2626";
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
jet: '<path class="eng" d="M2.4-3.1h1.5v3.4h-1.5zM-3.9-3.1h1.5v3.4h-1.5z"/><path d="M0-9.6.6-9 .9-7.9 1-6.6 1-2.4 8.4 2.6 8.4 3.8 3.1 1.9 1 2.2.7 6 3.3 7.6 3.3 8.7.4 8.2 0 9.2-.4 8.2-3.3 8.7-3.3 7.6-.7 6-1 2.2-3.1 1.9-8.4 3.8-8.4 2.6-1-2.4-1-6.6-.9-7.9-.6-9z"/>',
wide: '<path class="eng" d="M2.7-4h1.6v3.6h-1.6zM-4.3-4h1.6v3.6h-1.6zM5.7-1.7h1.4v3.2h-1.4zM-7.1-1.7h1.4v3.2h-1.4z"/><path d="M0-9.8.8-9.2 1.3-8.1 1.4-6.8 1.4-3.4 9.4 2.6 9.4 4 3.8 2 1.4 2.6 1 5.8 4 7.7 4 8.8.6 8.3 0 9.3-.6 8.3-4 8.8-4 7.7-1 5.8-1.4 2.6-3.8 2-9.4 4-9.4 2.6-1.4-3.4-1.4-6.8-1.3-8.1-.8-9.2z"/>',
fighter: '<path d="M0-9.8.8-6.6 1.2-3.4 1.9-2.4 6.6 3 6.6 4.4 2.2 4.8 2.2 5.4 4.2 7.4 4.2 8.6 1.4 8.2.9 7.4 0 7.4-.9 7.4-1.4 8.2-4.2 8.6-4.2 7.4-2.2 5.4-2.2 4.8-6.6 4.4-6.6 3-1.9-2.4-1.2-3.4-.8-6.6z"/>',
prop: '<path class="rotor" d="M-2.8-7.4H2.8"/><path d="M0-8.6.7-7.4 1.1-5 1.1-3.4 8.2-2.9 8.2-1 1.1-.4.6 5.2 3.2 5.7 3.2 7.1.5 7.4 0 8.2-.5 7.4-3.2 7.1-3.2 5.7-.6 5.2-1.1-.4-8.2-1-8.2-2.9-1.1-3.4-1.1-5-.7-7.4z"/>',
heli: '<path class="rotor" d="M-6.9-8.9 6.9 4.9M6.9-8.9-6.9 4.9"/><path d="M-.9-6.6.9-6.6 2.1-4.9 2.3-2 1.5.6.6 1.8.5 7.2 2 7.5 2 8.5.5 8.7.3 9.6-.5 9.6-.5 1.8-1.5.6-2.3-2-2.1-4.9z"/>'
};
const shapeFor = g => g === "heli" ? SHAPES.heli : g === "mil" ? SHAPES.fighter : g === "wide" || g === "cargo" ? SHAPES.wide : g === "small" ? SHAPES.prop : SHAPES.jet;
const planeShape = p => SHAPES[alertShape(p)];
const SIZE = { wide: 1.14, cargo: 1.1, mil: .98, narrow: 1, biz: .86, small: .82, heli: .94, unknown: .9 };
function labelDetail(p) {
 const alt = p.altM == null ? "" : p.altM < 1000 ? Math.round(p.altM) + "m" : "FL" + Math.round(p.altM / 30.48);
 const trend = !p.vsKnown ? "" : p.vs > 2 ? "▲" : p.vs < -2 ? "▼" : "";
 const spd = p.gsKnown ? Math.round(p.kmh) + (globalThis.S?.lang === "he" ? " קמ\"ש" : " km/h") : "";
 return [p.sos ? "🆘" : "", alt + trend, spd].filter(Boolean).join(" · ");
}
const openLegend = e => { togglePanel("legend")(e); more().then(() => drawLegend()).catch(() => {}); };
$("legend-btn").addEventListener("click", openLegend);
let picked = null, tracked = null;
let tickN = 0;
function tick() {
tickN++;
 if(Date.now()-okAt>9e4?(popped.clear(),1):dataStale||!alertLocs().length)calm=Date.now()+6e4;
 if (welcomeStep === 0 && !$("welcome").hidden) window.drawWelcomePlane?.();
 if (document.hidden || !$("settings").hidden) {
 if (document.hidden && (!canNotify() || tickN % 5 || Date.now() - lastDataAt > 6e4)) return;
 for (const p of planes.values()) enrich(p);
 checkAlerts();
 return;
 }
 const view = map.getBounds().pad(.25);
 const tabHex = picked || [...planes.values()].reduce((m, p) => !p.stale && p.km <= (m?.km ?? 90) && view.contains([p.lat, p.lon]) ? p : m, null)?.hex;
 let n = 0, m = 0;
dropOld(Date.now(), 9e4);
 for (const p of planes.values()) {
 enrich(p);
 if (p.km <= 90 && (!S.only || p.hot)) p.stale ? m++ : n++;
 const g = planeGroup(p), sh = planeShape(p);
 if (!p.marker) {
p.marker = L.marker([p.lat, p.lon], { icon: L.divIcon({ className: "", html: `<div class="ac"><svg viewBox="-10 -10 20 20" aria-hidden="true">${sh}</svg><span class="cs"><b></b><i></i></span></div>`, iconSize: [0, 0] }), keyboard: true, title: label(p) }).addTo(map);
p.marker.on("click", () => pick(p.hex));
 const mel = p.marker.getElement();
 if (mel) {
mel.setAttribute("role", "button");
mel.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); lastFocus = mel; pick(p.hex); } });
 }
p.shape = sh;
 } else {
p.marker.setLatLng(shown(p));
 if (p.shape !== sh) {
p.shape = sh;
 const svg = p.marker.getElement()?.querySelector("svg");
 if (svg) svg.innerHTML = sh;
 }
 }
 const el = p.marker.getElement();
 if (el && !(el.style.display = picked === p.hex || (p.km <= 90 || p.hot) && view.contains([p.lat, p.lon]) ? "" : "none")) {
 const ac = el.firstChild, dim = S.only && !p.hot && picked !== p.hex, name = label(p);
 const cls = "ac g-" + g + (p.stale ? " stale" : "") + (p.hot && !p.stale ? " hot" : "") + (p.approaching && !p.stale ? " near" : "") + (p.sos && !p.stale ? " sos" : "") + (picked === p.hex ? " sel" : "") + (dim ? " dim" : "") + (ac.classList.contains("nolab") ? " nolab" : "");
 if (ac.className !== cls) ac.className = cls;
 const fo = dim ? 1 : Math.max(.25, 1 - Math.max(0, Date.now() - p.seen - 8e3) / 16e3); if (ac._fo !== fo) ac.style.opacity = (ac._fo = fo) < 1 ? fo : "";
 const col = picked === p.hex ? SELECTED_COLOR : p.sos && !p.stale ? SOS_COLOR : groupColor(g);
 if (ac.dataset.c !== col) { ac.dataset.c = col; ac.style.setProperty("--c", col); }
 const svg = ac.querySelector("svg"), tr = `rotate(${p.hdg ?? p.track}deg) scale(${p._scale = g === "mil" && sh === SHAPES.wide ? 1.14 : SIZE[g] || 1})`;
 if (svg.style.transform !== tr) svg.style.transform = tr;
 const cs = ac.querySelector(".cs"), detail = labelDetail(p);
 if (cs.firstChild.textContent !== name) cs.firstChild.textContent = name;
 if (cs.lastChild.textContent !== detail) cs.lastChild.textContent = detail;
 const lc = picked === p.hex ? SELECTED_COLOR : groupColor(g);
 if (cs.dataset.c !== lc) { cs.dataset.c = lc; cs.style.setProperty("--c", lc); }
 if (el.title !== name) el.title = name;
 const aria = `${name}, ${typeName(p)}, ${p.km < 10 ? p.km.toFixed(1) : Math.round(p.km)} ${t("km")}${p.sos ? ", " + t("sos_" + p.sos).replace(/^🆘\s*/, "") : ""}`;
 if (el.getAttribute("aria-label") !== aria) el.setAttribute("aria-label", aria);
 const tab = !dim && p.hex === tabHex ? 0 : -1;
 if (el.tabIndex !== tab) { el.tabIndex = tab; if (dim && document.activeElement === el) el.blur(); }
 if (dim) el.setAttribute("aria-hidden", "true"); else el.removeAttribute("aria-hidden");
 }
 }
n ||= Date.now() - lastDataAt > 3e4 ? m : 0;
 const state = dataState();
 if (state !== tick._ds) { if (state === "error" && tick._ds) $("data-live").textContent = t("statusError"); tick._ds = state; }
 const noteOn=noteKind==="data"&&!$("note").hidden, countText = state === "loading" ? t("loading") : state==="error"&&!lastDataAt ? t("statusError") : t(S.me || DEMO ? "count" : "countArea", { n: globalThis.cntOf?.(n) ?? n }).replace(/^1 planes/, "1 plane").replace(/^1 מטוסים/, "מטוס אחד") + (n && Date.now() - lastDataAt > 3e4 ? " · " + t("staleTag") : "");
 drawInactive();
 if ($("count").textContent !== countText) $("count").textContent = countText;
 const st = $("status"), age = lastDataAt ? Math.round((Date.now() - lastDataAt) / 1000) : null, old = age > (self.staleS || 30);
 const ago = age < 90 ? t("secs", { n: age }) : mins(age);
 const stText = state === "demo" ? t("statusDemo") : state==="loading"||state==="error"&&noteOn?t("statusWait"):state==="error"?t("statusError")+(failWhy?" ("+failWhy+")":"")
: !navigator.onLine ? t("statusOffline", { s: ago })
: fails || dataStale ? fails>2&&failWhy==self.noSrc?.()?failWhy:t("statusReconnect", { s: ago })
: t(old ? "statusStale" : "statusFresh", { s: ago }) + (dataPartial ? " · " + t("statusPartial") : srcList.length ? " · " + srcList.map(s => s.name).join(", ") : "");
 if (st.textContent !== stText) st.textContent = stText;
st.classList.toggle("stale", state==="loading"||state==="error" || old);
 if (planes.size <= 60 || tickN % 2 === 0) layoutLabels();
 checkAlerts();
 if (!$("nearlist").hidden && tickN % 3 === 0 && !document.activeElement?.closest?.("#nearlist-body")) drawNearList();
 if (picked) { drawSheet(); if (tickN % 10 === 0) loadExtra(picked); }
retryFocus();
 if (following && picked && planes.has(picked)) { const fp = planes.get(picked); centerAbove([fp.lat, fp.lon], { animate: false }); }
 if (tracked && (picked || tickN % 5 == 0)) drawTrackSoon();
}
function layoutLabels() {
 const zoom = map.getZoom();
 document.body.classList.toggle("zlow", zoom < 10);
 const items=[],placed=[];
 for (const p of planes.values()) {
 const el = p.marker?.getElement(), ac = el?.firstChild;
 if(!ac||!el.offsetParent)continue;
 const must = picked === p.hex || p.hot;
 if (!S.labels || (zoom < 8 && !must) || ac.classList.contains("dim")) { ac.classList.add("nolab"); continue; }
 const pt = map.latLngToContainerPoint([p.lat, p.lon]), sz = map.getSize();
 if (!must && (pt.x < -40 || pt.y < -40 || pt.x > sz.x + 40 || pt.y > sz.y + 40)) continue;
 const name = label(p), detail = zoom >= 10 ? labelDetail(p) : "";
 const w = Math.max(name.length * 7, detail.length * (S.lang=="he"?6.2:7)) + 16, h = detail ? 34 : 20;
 const{x,y}=pt;placed.push([x-10,y-16,x+10,y+16,!must]);
items.push({ac,must,force:picked===p.hex,km:p.km,boxR:[x+11,y-11,x+11+w,y+h-11],boxL:[x-11-w,y-11,x-11,y+h-11]});
 }
items.sort((a, b) => (b.force - a.force) || (b.must - a.must) || (a.km - b.km));
 const mapRect = map.getContainer().getBoundingClientRect();
 for (const el of document.querySelectorAll(".hud,.alerts,.zoomctl,.areanote,.me,.u8-apt")) {
 if (el.hidden || !el.children.length && el.classList.contains("alerts")) continue;
 const r = el.getBoundingClientRect();
 if (r.width) placed.push([r.left - mapRect.left, r.top - mapRect.top, r.right - mapRect.left, r.bottom - mapRect.top]);
 }
 const W = map.getSize().x;
 for (const it of items) {
 const hits=soft=>[it.boxR,it.boxL].map(a=>a[2]>W-2||a[0]<2||placed.some(b=>!(soft&&b[4])&&a[0]<b[2]&&a[2]>b[0]&&a[1]<b[3]&&a[3]>b[1]));
 let[hitR,hitL]=hits();if(hitR&&hitL&&it.must)[hitR,hitL]=hits(1);
 const left = hitR && !hitL;
it.box = left ? it.boxL : it.boxR;
it.ac.classList.toggle("lab-left", left);
 const hit = (left ? hitL : hitR) || it.box[1] < 2 || it.box[3] > map.getSize().y - 2;
it.ac.classList.toggle("nolab", hit && !it.force);
 const lab = it.ac.querySelector(".cs");
 if (lab && !it.ac.classList.contains("nolab")) {
 const shift = it.box[0] < 4 ? 4 - it.box[0] : it.box[2] > W - 4 ? W - 4 - it.box[2] : 0;
 const tf = shift ? `translateX(${Math.round(shift)}px)` : "";
 if (lab.style.transform !== tf) lab.style.transform = tf;
 }
 if (!hit || it.force) placed.push(it.box);
 }
}
const REDUCED = matchMedia("(prefers-reduced-motion: reduce)").matches;
function moveMarkers() {
 if (document.hidden || !$("settings").hidden) return;
 const v = map.getBounds().pad(.25);
 for (const p of planes.values()) {
 if (!p.marker) continue;
[p.lat, p.lon] = pos(p);
 if (!v.contains([p.lat, p.lon])) continue;
p.marker.setLatLng(shown(p));
 const svg=p._svg||(p._svg=p.marker.getElement()?.querySelector("svg"));if(svg&&p._scale)svg.style.transform=`rotate(${p.hdg??p.track}deg) scale(${p._scale})`;
 }
}
map.on("zoomend moveend", layoutLabels);
let following = false, smOpen = false, ptrOpen = false;
let alertCtx = null, pendingFocus = null;
const alertCtxByHex = new Map();
function ctxOf(p, cat, g = p, loc = null) {
 return { hex: p.hex, name: label(p), type: typeName(p), cat: cat?.id || "", place: loc?.name || t("myLoc"), ...(p.sos ? { sos: p.sos } : {}), ...(p.followed ? { flight: p.followed } : {}), at: Date.now(),
km: Math.round(g.km * 10) / 10, cpaKm: Math.round((g.cpaT > 0 ? g.cpaKm : g.km) * 10) / 10,
cpaT: Math.round(g.cpaT), bearing: Math.round(g.bearing) };
}
const WIDE = matchMedia("(min-width: 1000px)");
const sheetSide = () => { const sh = $("sheet"); return WIDE.matches && sh && !sh.hidden ? sh.offsetWidth + 16 : 0; };
function sheetTopY() {
 const sh = $("sheet"), h = map.getSize().y;
 if (!sh || sh.hidden || WIDE.matches) return h;
 return Math.max(200, Math.min(h, Math.round(h - sh.offsetHeight)));
}
function centerAbove(ll, opts) {
 const pt = map.latLngToContainerPoint(ll), w = map.getSize().x, side = sheetSide();
 const cx = side ? (document.dir === "rtl" ? side + (w - side) / 2 : (w - side) / 2) : w / 2;
map.panBy([pt.x - cx, pt.y - (80 + sheetTopY()) / 2], opts);
}
function framePlane(p) {
 const h = map.getSize().y, bottom = Math.min(h - sheetTopY() + 30, h - 180);
 if (S.me) map.fitBounds(L.latLngBounds([me, [p.lat, p.lon]]), { paddingTopLeft: [50, 90], paddingBottomRight: [50, Math.max(60, bottom)], maxZoom: 11 });
else { map.setView([p.lat, p.lon], Math.max(map.getZoom(), 9), { animate: false }); centerAbove([p.lat, p.lon], { animate: false }); }
}
function alertStatusHtml(p) {
 const c = alertCtx; if (!c || c.hex !== picked) return "";
 const cat = catById(c.cat);
 const at = new Date(c.at).toLocaleTimeString(S.lang === "he" ? "he-IL" : "en-GB", { hour: "2-digit", minute: "2-digit" });
 const lines = [`<b>${t("alertWhy")}</b> · ${t("alertAt", { t: at })}`];
 if (c.place) lines.push("📍 " + esc(c.place));
 if (cat) lines.push(esc(t("alertCat", { c: catName(cat) })));
 if (p) {
 if (p.cpaT > 60 && Math.abs(p.cpaKm - p.km) >= 1) lines.push(esc(t("alertPass", { d: p.cpaKm.toFixed(1), when: t("in", { t: mins(p.cpaT) }) })));
else if (p.cpaT > 0) {}
else if (p.km <= nearFor(p)) lines.push(esc(t("overNow")));
else lines.push(esc(t("alertPassed")));
lines.push(esc(t("alertNow", { km: p.km.toFixed(1) })));
 if (p.km >= 2) lines.push(esc(lookLine(p)));
 } else {
lines.push(esc(t("alertGone")));
 if (Number.isFinite(c.km)) lines.push(esc(t("alertLast", { km: c.km, d: c.cpaKm })));
 if (c.km >= 2 && Number.isFinite(c.bearing)) lines.push(esc(t("look", { d: dir(c.bearing) })));
 }
 return `<div class="alert-status">${lines.join(" · ")}</div>`;
}
function pick(hex, ctx) {
 stopAlertSound(true, hex);
picked = tracked = hex; following = false; smOpen = false; ptrOpen = false; window.closeSkyPointer?.();
alertCtx = ctx || alertCtxByHex.get(hex) || (alertCtx?.hex === hex ? alertCtx : null);
 if (LISTS.some(id => !$(id).hidden)) closeLists();
shutPanels();$("sheet").hidden=false; $("sheet").classList.remove("min"); document.body.classList.add("sheet-open");
 const ae = document.activeElement;
 if(ae&&ae!==document.body&&!$("sheet").contains(ae)&&!ae.closest("[hidden]"))lastFocus=ae;
$("sheet").innerHTML = `<button class="x" aria-label="${t("close")}">✕</button><div class="top"><div class="extra"></div><div class="thead" id="sheet-t"></div></div><div class="live"></div><div class="sheet-btns"><button class="follow" aria-pressed="false"></button><button class="skyptr-btn" aria-pressed="false"></button><button class="watch" aria-pressed="false"></button><button class="share"></button></div><button class="smore" aria-expanded="false" aria-controls="smbox"></button><div class="smbox" id="smbox" hidden><button class="pwatch" aria-pressed="false"></button><button class="ics"></button><p class="smhint"></p><div class="sdet"></div></div>`;
drawSheet(); drawExtra(); loadExtra(hex); trailDirty = true; tick();
 const p = planes.get(hex);
$("sheet").setAttribute("role", "dialog"); $("sheet").setAttribute("aria-label", p ? typeName(p) : t("aircraft"));
$("sheet").querySelector(".x")?.focus({ preventScroll: true });
 if (p && !DEMO && !ctx && albumAdd(p)) note(t("albumNew", { name: typeName(p) }), false, "win");
 if (p && ctx) framePlane(p);
else if (p) { if (WIDE.matches) centerAbove([p.lat, p.lon], { animate: !REDUCED }); else { const pt = map.latLngToContainerPoint([p.lat, p.lon]); map.panBy([0, pt.y - ((self.skyHudBot?.() || 80) + sheetTopY()) / 2], { animate: !REDUCED }); } }
}
function distKm(a, b) { return Math.hypot((a[0] - b[0]) * kyAt(a[0]), dlon(a[1], b[1]) * kxAt(a[0])); }
function routeProgress(from, to, here, kmh) {
 const done = distKm(from, here), left = distKm(here, to), total = done + Math.round(left);
 return { pct: total > 0 ? Math.floor(done / total * 100) : 0,
leftKm: left, etaSec: kmh > 50 ? left / kmh * 3600 : null };
}
function drawSheet() {
 const p = planes.get(picked), sh = $("sheet"), top = sh.querySelector(".thead"), live = sh.querySelector(".live");
 if (!top) return;
 const put = (n, v) => { if (n.textContent !== v) n.textContent = v; };
sh.querySelector(".x").setAttribute("aria-label", t("close"));
 const btn = (sel, txt, label, pressed, hidden) => { const b = sh.querySelector(sel); if (!b) return; b.textContent = txt; b.setAttribute("aria-label", (label || txt).replace(/^\P{L}+/u, "")); if (pressed != null) b.setAttribute("aria-pressed", pressed); b.hidden = hidden; };
btn(".share", t("shareShort"), t("share"), null, !p);
btn(".follow", following ? t("followingShort") : t("followShort"), following ? t("following") : t("follow"), following, !p);
btn(".watch", t("watchShort"), t("watchBtn"), !!(p && isWatched(p)), DEMO || !p || flightNorm(p.call).length < 3);
btn(".skyptr-btn", t("ptrShort"), t("ptrBtn"), ptrOpen, !p);
btn(".pwatch", t("pwatchBtn"), null, !!(p && hexWatched(p.hex)), DEMO || !p);
btn(".ics", TXT[S.lang].icsShort || "📅", 0, 0, !p);
sh.querySelector(".sheet-btns").hidden = !p; put(sh.querySelector(".smhint"), t("pwatchHint"));
 const mb = sh.querySelector(".smore"), mbox = sh.querySelector(".smbox");
 if (mb && mbox) { put(mb, t("sheetMore")); mb.setAttribute("aria-expanded", smOpen); mb.hidden = !p; mbox.hidden = !p || !smOpen; }
 if (!p) {
 const c = alertCtx?.hex === picked ? alertCtx : null;
top.dataset.k = "";
top.innerHTML = `<h2><bdi>${esc(c?.name || t("left"))}</bdi></h2>` + (c?.type ? `<p class="model"><bdi>${esc(c.type)}</bdi></p>` : "");
live.innerHTML = alertStatusHtml(null) || `<p class="eta">${t("alertGone")}</p>`;
 return;
 }
 const tags = (p.followed ? `<span class="tag hot">${FLIGHT_CAT.icon} ${esc(t("followTag"))}</span>` : "") + CATS.filter(c => p.cats?.includes(c.id) && c.id !== "over").map(c => `<span class="tag${S.alerts.includes(c.id) ? " hot" : ""}">${c.icon} ${esc(catName(c))}</span>`).join("");
 const eta = p.cpaT > 0 && p.cpaT < 1800 ? t("eta", { t: mins(p.cpaT), d: p.cpaKm.toFixed(1) }) : p.km < 3 ? t("overNow") : "";
 const kf = (S.lang === "en" ? KIDFACT_TYPE_EN : KIDFACT_TYPE)[p.t] || (S.lang === "en" ? KIDFACT_EN : KIDFACT)[p.info.c], fact = kf ? `<p class="fact">💡 ${kf}</p>` : "";
 const name = label(p), cd = code(p);
 const head = `<h2><bdi>${esc(name)}</bdi></h2><p class="model"><bdi>${esc(typeName(p))}</bdi>${cd !== name ? " · <bdi>" + esc(cd) + "</bdi>" : ""}${p.reg && p.reg !== cd ? " · <bdi>" + esc(p.reg) + "</bdi>" : ""}</p>`;
 if (top.dataset.k !== head) { top.dataset.k = head; top.innerHTML = head; }
 const r = EXTRA.get(p.hex)?.route;
 let routeHtml = "";
 if (r?.from?.lat != null && r?.to?.lat != null) {
 const pr = routeProgress([r.from.lat, r.from.lon], [r.to.lat, r.to.lon], [p.lat, p.lon], p.kmh);
 const place = a => `<b>${esc(a.iata || a.icao || "")}</b><span>${esc([a.city || a.name, a.country].filter(Boolean).join(", "))}</span>`;
routeHtml = `<div class="route2"><div class="apt2">${place(r.from)}</div><div class="prog"><div class="bar"><div class="fill" style="width:${pr.pct}%"></div><span class="plane-at" style="inset-inline-start:${pr.pct}%">✈</span></div><div class="prog-txt">${pr.pct}% · ${esc(t("remaining", { km: fmt(pr.leftKm) }))}${pr.etaSec ? " · " + esc(t("etaDest", { t: dur(pr.etaSec) })) : ""}</div></div><div class="apt2 end">${place(r.to)}</div></div>`;
 }
else if (!r && EXTRA.get(p.hex)?.noRoute) routeHtml = `<p class="hint">${esc(t("noRoute"))}</p>`;
 const trend = !p.vsKnown ? "" : p.vs < -2 ? " ▼" : p.vs > 2 ? " ▲" : "";
 const altTxt = p.altM == null ? "—" : `${fmt(p.altM)} ${t("m")}${trend}`;
 const vsTxt = p.vsKnown ? `${p.vs > 0 ? "+" : ""}${fmt(p.vs * 60 / .3048)} ${t("mpm")}` : "—";
 const sosHtml = p.sos ? `<div class="sos-banner"><b>${esc(t("sos_" + p.sos))}</b><br>${esc(t("sosWhat_" + p.sos))}</div>` : "";
 const sky = [lookLine(p), eta].filter(Boolean).join(" · ");
 const liveHtml = `${sosHtml}${alertStatusHtml(p)}${routeHtml}${sky ? `<p class="skyline">👀 ${esc(sky)}</p>` : ""}${window.seeLine ? seeLine(p) : ""}${window.skyLine4?.(p)||""}
 <div class="stats">
 <div><span>${t("dist")}</span>${p.km.toFixed(1)} ${t("km")}</div>
 <div><span>${t("alt")}</span>${altTxt}</div>
 <div><span>${t("speed")}</span>${p.gsKnown ? fmt(p.kmh) + " " + t("kmh") : "—"}</div>
 <div title="${esc(t("relWhy"))}"><span>${t("relLbl")}</span>${p.rel ?? "—"}${p.rel == null ? "" : p.dis || p.rel < 40 ? " ⚠" : p.rel >= 70 ? " ✓" : ""}</div>
 </div>`;
 if (live.dataset.k !== liveHtml) { live.dataset.k = liveHtml; live.innerHTML = liveHtml; }
 const det = sh.querySelector(".sdet");
 if (det) { const detHtml = `<p class="ssec">${p.trackKnown ? Math.round(p.track) + "° · " : ""}${t("vspeed")} ${vsTxt}${p.altM != null ? " · " + fmt(p.altM / .3048) + " " + t("ft") : ""}${p.trackKnown ? " · " + esc(dir(p.track)) : ""}</p><div class="tags">${tags}</div><div class="trailkey"><span>${t("lowAlt")}</span><div class="grad"></div><span>${t("highAlt")}</span><em>${esc(t("trailSession"))}</em></div>${fact}`;
 if (det.dataset.k !== detHtml) { det.dataset.k = detHtml; det.innerHTML = detHtml; } }
}
let trailDirty = false, trailGrew = false, trackLayer = null, liveSeg = null, trackBuilt = null;
const drawTrackSoon = () => typeof drawTrack === "function" ? drawTrack() : more().then(() => tracked && drawTrack(), () => {});
const EXTRA = new Map();
const EXTRA_MAX = 60, EXTRA_TTL = 30 * 60000;
function extraGet(hex) {
 let x = EXTRA.get(hex);
 if (x) { EXTRA.delete(hex); EXTRA.set(hex, x); x.at = Date.now(); return x; }
 x = { route: null, routeAt: 0, at: Date.now() };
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
 if (DEMO) {
 if (!x.route) x.route = { airline: "", from: { iata: "TLV", city: S.lang === "en" ? "Tel Aviv" : "תל אביב", country: "", lat: 32.0055, lon: 34.8854 },
 to: { iata: "LHR", city: S.lang === "en" ? "London" : "לונדון", country: "", lat: 51.47, lon: -0.4543 } };
 return;
 }
 const redraw = () => { if (picked === hex) { drawExtra(); drawSheet(); trailDirty = true; drawTrackSoon(); } };
 const now = Date.now(), retryMs = 60000;
 const call = (p.call || "").toUpperCase();
 if (x.routeCall && x.routeCall !== call) { x.route = null; x.noRoute = false; x.routeAt = 0; }
x.routeCall = call;
 if (!x.route && now - x.routeAt > retryMs && typeof API_URL === "string" && API_URL && /^[A-Z0-9]{3,8}$/.test(call)) {
x.routeAt = now;
fetch(`${API_URL.replace(/\/$/, "")}/route?call=${call}`, { signal: globalThis.AbortSignal?.timeout?.(6000) }).then(r => r.ok ? r.json() : null)
.then(j => { if (!j || x.routeCall !== call) return; const ok = !!(j.route?.from && j.route.to), was = x.noRoute; x.noRoute = !ok; if (ok) x.route = j.route; if (ok || !was) redraw(); }).catch(() => {});
 }
}
function drawExtra() {
 const box = $("sheet").querySelector(".extra");
 if (!box) return;
 const p = planes.get(picked), html = p ? `<figure class="photo"><svg class="npl" viewBox="-10 -10 20 20" aria-hidden="true" style="--c:${SELECTED_COLOR}">${planeShape(p)}</svg></figure>` : "";
 if (box.dataset.k !== html) { box.dataset.k = html; box.innerHTML = html; }
}
function unpick() { picked = tracked = null; globalThis.clearTrack?.(); alertCtx = null; pendingFocus = null; following = false; $("sheet").hidden = true; document.body.classList.remove("sheet-open"); trailDirty = true; tick(); checkArea(); }
$("sheet").addEventListener("click", e => {
if (e.target.closest(".x")) { unpick(); focusBack(); return; }
if (e.target.closest(".smore")) { smOpen = !smOpen; drawSheet(); return; }
if (e.target.closest(".follow")) { following = !following; const p = planes.get(picked); if (following && p) centerAbove([p.lat, p.lon]); else if (!following) centerAbove(me); drawSheet(); checkArea(); }
if (e.target.closest(".share") && picked) { const h = picked; more().then(() => sharePlane(h)).catch(lazyFail); }
if (e.target.closest(".watch") && picked) { const p = planes.get(picked); if (p) toggleWatch(p); }
if (e.target.closest(".skyptr-btn") && picked) openPointer(picked);
if (e.target.closest(".pwatch") && picked) { const p = planes.get(picked); if (p) togglePlaneWatch(p); }
if (e.target.closest(".ics")&&picked) loadJs("ideas4.js").then(()=>skyIdeas4.icsPicked()).catch(lazyFail);
});
function toggleWatch(p) {
 stopAlertSound();
const f = flightNorm(p.call); if (DEMO || f.length < 3) return;
if (isWatched(p)) S.flights = S.flights.filter(x => x !== f && x !== p.followed);
else if (S.flights.length >= FLIGHTS_MAX) { note(t("flightsFull", { n: FLIGHTS_MAX }), false, "explain"); return; }
else { S.flights = [...S.flights, f]; note(t("watchAdded", { f }), false, "win"); }
save(); pushSync(true); tick(); drawFlights();
}
const lazyJs = {};
const more = () => loadJs("more.js"), extra = () => loadJs("extra.js");
const lazyFail = () => { ptrOpen = false; drawSheet(); note(t("lazyFail"), false, "explain"); };
function loadJs(f) {
if (!lazyJs[f]) lazyJs[f] = new Promise((ok, bad) => {
const sc = document.createElement("script"); sc.src = f; lazyJs[f + "#el"] = sc;
sc.onload = () => { const w = { more: "__skyMore", extra: "wipeData", ideas: "skyIdeas", ideas2: "skyIdeas2", ideas3: "skyIdeas3", ideas4: "skyIdeas4", ideas5: "skyIdeas5", ideas6: "skyIdeas6", pointer: "openSkyPointer", board: "openTlvBoard", voice: "__skyTowerSay" }[f.slice(0, -3)];
if (w && !window[w]) { delete lazyJs[f]; sc.remove(); bad(new Error(f)); return; }
sc.dataset.loaded = "1"; ok(); };
sc.onerror = () => { delete lazyJs[f]; bad(new Error(f)); };
 document.head.appendChild(sc);
 });
 return Promise.race([lazyJs[f], new Promise((_, bad) => setTimeout(() => {
const sc = lazyJs[f + "#el"];
if (sc && !sc.dataset.loaded) { sc.remove(); delete lazyJs[f]; delete lazyJs[f + "#el"]; }
 bad(new Error(f + " timeout"));
 }, 10000))]);
}
let ideasQ=null;function loadIdeas(){return ideasQ??=["ideas.js","ideas2.js","ideas3.js","ideas4.js","usage.js","ideas6.js","ideas5.js"].reduce((q,f)=>q.then(()=>loadJs(f).catch(()=>{})),Promise.resolve())}
globalThis.loadIdeas=loadIdeas;
function openPointer(hex) {
if (ptrOpen) { ptrOpen = false; window.closeSkyPointer?.(true); drawSheet(); return; }
ptrOpen = true; drawSheet();
const lastFocusPtr = document.activeElement;
const doe = window.DeviceOrientationEvent, permission = doe?.requestPermission?.().catch(() => "denied");
loadJs("pointer.js").then(() => ptrOpen && window.openSkyPointer({
 target: () => { const p = planes.get(hex); return p && Number.isFinite(p.bearing + p.km) ? { bearing: p.bearing, elev: p.altM != null && p.km > 0 ? Math.atan2(p.altM, p.km * 1000) * 180 / Math.PI : null, km: p.km, name: [AIRLINES_EN[p.pre], code(p), typeName(p)].filter(Boolean).join(" · "),calBlock:DEMO?"demo":S.meManual?"manual":!S.me||Date.now()-(S.meAt||0)>9e5?"loc":Date.now()-p.t0>3e4?"plane":null } : null; },
lang: S.lang, close: t("close"), noSensor: t("ptrNoSensor"), permission,
 onClose: () => { ptrOpen = false; drawSheet(); const f = lastFocusPtr; (f && f.isConnected && !f.closest("[hidden]") ? f : $("count")).focus(); }
 })).catch(lazyFail);
}
function togglePlaneWatch(p) {
 stopAlertSound();
if (DEMO) return;
if (hexWatched(p.hex)) S.watchHex = S.watchHex.filter(w => w.h !== p.hex);
else if (S.watchHex.length >= HEX_MAX) { note(t("flightsFull", { n: HEX_MAX }), false, "explain"); return; }
else { const n = String(p.reg || label(p) || p.hex.toUpperCase()).slice(0, 24); S.watchHex = [...S.watchHex, { h: p.hex, n }]; note(t("pwatchAdded", { f: n }), false, "win"); }
save(); pushSync(true); tick(); drawSheet(); drawFlights();
}
map.on("dragstart", () => { if (following) { following = false; drawSheet(); } });
map.on("click", () => { if (picked) { const hadFocus = $("sheet").contains(document.activeElement); unpick(); if (hadFocus) focusBack(); } shutPanels(); });
let actx = null;
const beepNodes = new Set();
const classOn = () => !!document.body?.classList.contains("gb-class-on");
addEventListener("pointerdown", () => { try { actx = actx || new AudioContext(); } catch {} }, { once: true });
function beep(k) {
 if (!S.sound || !actx || document.hidden || classOn()) return;
try { const o = actx.createOscillator(), g = actx.createGain(), n = { o, g }; o.frequency.value = globalThis.skyHz?.[k] || 880; g.gain.setValueAtTime(.12, actx.currentTime); g.gain.exponentialRampToValueAtTime(.001, actx.currentTime + .35); o.connect(g).connect(actx.destination); beepNodes.add(n); o.onended = () => beepNodes.delete(n); o.start(); o.stop(actx.currentTime + .35); } catch {}
}
var voiceQ = [], voiceCur = null, voiceActive = false, voiceCancelledAt = 0, voiceU = null, noiseBuf = null;
const voiceTimers = new Set(), later = (fn, ms) => { const tm = setTimeout(() => { voiceTimers.delete(tm); fn(); }, ms); voiceTimers.add(tm); return tm; };
var voicePend = new Set();
const voiceFail = j => { if (j.pv && typeof note === "function") note(t("voiceFail"), false, "explain"); };
function killVoice(sent) {
try { if (sent || speechSynthesis.speaking || speechSynthesis.pending || speechSynthesis.paused) { voiceCancelledAt = Date.now(); speechSynthesis.cancel(); } } catch {}
}
function dropVoice(j) {
if (!j || j.done) return; j.done = true;
 for (const tm of j.tm) { clearTimeout(tm); voiceTimers.delete(tm); } j.tm.clear(); j.hiss();
try { j.ctl?.abort(); } catch {} try { j.src?.stop(); } catch {} j.wake?.();
if (voiceCur === j) { voiceCur = null; voiceActive = false; voiceU = null; }
}
function endVoice(j, click) { const was = voiceCur === j; dropVoice(j); if (was && click && j.tower) radioClick(j.pv); pumpVoice(); }
function preemptVoice() { const j = voiceCur; if (j) { dropVoice(j); killVoice(j.sent); } }
function stopAlertSound(keep, hex) {
try { const t = actx.currentTime; for (const n of beepNodes) { n.g.gain.cancelScheduledValues(t); n.g.gain.setValueAtTime(n.g.gain.value, t); n.g.gain.linearRampToValueAtTime(0, t + .01); n.o.stop(t + .02); } beepNodes.clear(); } catch {}
if (!keep) voiceQ = [], voicePend.clear();
else if (hex) { voiceQ = voiceQ.filter(q => q.hex !== hex);
 for (const p of voicePend) if (p.hex === hex) voicePend.delete(p);
if (voiceCur?.hex !== hex) return pumpVoice(); }
preemptVoice(); if (keep) pumpVoice();
}
addEventListener("visibilitychange", () => { if (document.hidden) { stopAlertSound(); try { speechSynthesis.cancel(); } catch {} } });
addEventListener("pagehide", () => stopAlertSound());
const VOICE_LOCALE={he:"he-IL",en:"en-US",fr:"fr-FR",ru:"ru-RU",ar:"ar-EG"},
voiceLangOf=()=>VOICE_LOCALE[S.voiceLang]?S.voiceLang:S.lang,
sayTpl=l=>(window.__skySayTemplates||{})[l]||(typeof TXT!=="undefined"?TXT[l]:null),stSay=(l,k,v={})=>String((sayTpl(l)||{})[k]??k).replace(/\{(\w+)\}/g,(_,x)=>v[x]??""),
sayMins=(l,s,n=Math.round(s/60))=>l===S.lang?mins(s):s<60?stSay(l,"lt1"):s<90?stSay(l,"m1"):stSay(l,window.__skyMinKey?.(l,n)||"mN",{n}),
sayWhen=(l,s)=>l===S.lang?t("in",{t:mins(s)}):stSay(l,"in",{t:sayMins(l,s)});
const pickVoice=(vs,l,s,x)=>window.__skyVoiceLib?.pickVoice(vs,l,s,x)||(()=>{const inL=(vs||[]).filter(v=>v&&new RegExp(l==="he"?"^(he|iw)":"^"+l,"i").test(v.lang||""));return inL.filter(v=>v.name!==x).sort((a,b)=>!!b.localService-!!a.localService)[0]||inL[0]})(),
voiceMissing=l=>{try{const vs=speechSynthesis.getVoices()||[];return vs.length>0&&!pickVoice(vs,l,"normal")}catch{return false}},
radioNoise=h=>window.__skyVoiceLib?.radioNoise(h)||(()=>{}),radioClick=()=>radioNoise(false);
function launchVoice(j, retry) {
if (j.done || voiceCur !== j) return;
 if (document.hidden) return endVoice(j, false);
if (!retry && !j.voiceWait && j.lang!=="en" && !(speechSynthesis.getVoices()||[]).length) {
j.voiceWait=true; let d=false; const go=()=>{if(!d&&!j.done&&voiceCur===j){d=true;launchVoice(j,false)}};
try{speechSynthesis.addEventListener("voiceschanged",go,{once:true})}catch{} j.tm.add(later(go,1200)); return; }
const lang = j.lang, tower = j.tower, mine = ++j.n;
j.sent = true; j.began = false; j.at = Date.now();
 const u = new SpeechSynthesisUtterance(j.parts[j.i]);
u.lang = VOICE_LOCALE[lang] || "en-US"; u.volume = 1;
u.pitch = tower ? .85 : 1; u.rate = tower ? 1.02 : j.sos ? .98 : 1;
const v = pickVoice(speechSynthesis.getVoices(), lang, tower ? "tower" : "normal", retry ? j.badVoice : null);
if (v) { u.voice = v; j.badVoice = v.name; }
u.onstart = () => { j.began = true; };
u.onend = () => { if (mine === j.n) nextPart(j); };
u.onerror = e => { if (j.done || mine !== j.n) return; const err = e && e.error;
if (err === "interrupted" || err === "canceled") return endVoice(j, false);
if (!j.began && !j.retried && u.voice) { j.retried = true; j.tm.add(later(() => launchVoice(j, true), 250)); return; }
endVoice(j, false); voiceFail(j); };
voiceU = u; voiceActive = true;
if (tower) { j.hiss(); j.hiss = radioNoise(true); }
try { if (speechSynthesis.paused) speechSynthesis.resume(); } catch {}
const arm = ms => { const tm = later(() => { j.tm.delete(tm);
if (j.done || voiceCur !== j || mine !== j.n) return;
if (!j.began && !speechSynthesis.speaking && !speechSynthesis.pending) {
if (!j.retried && u.voice) { j.retried = true; launchVoice(j, true); } else { endVoice(j, false); voiceFail(j); } return; }
if (Date.now() - j.at > 8000 + j.parts[j.i].length * 120) { killVoice(true); endVoice(j, false); if (!j.began) voiceFail(j); return; }
arm(3000); }, ms); j.tm.add(tm); };
arm(1800);
try { speechSynthesis.speak(u); if(speechSynthesis.paused)speechSynthesis.resume(); } catch { endVoice(j, false); voiceFail(j); }
}
function nextPart(j){
 if(j.done||voiceCur!==j)return;
 if(document.hidden)return endVoice(j,false);
j.hiss(); j.hiss=()=>{};
 for(const tm of j.tm){clearTimeout(tm);voiceTimers.delete(tm)} j.tm.clear();
 if(++j.i>=j.parts.length)return endVoice(j,true);
j.retried=false; j.voiceWait=false; radioClick(j.pv); j.tm.add(later(()=>launchVoice(j,false),140));
}
function pumpVoice() {
 if (document.hidden) { voiceQ = []; return; }
if (voiceCur || !voiceQ.length) return;
const j = voiceQ.shift(); voiceCur = j; voiceActive = true;
 if (j.tower) radioClick(j.pv);
 const wait = Math.max(j.tower ? 140 : 0, 350 - (Date.now() - voiceCancelledAt));
 const go = () => { if (document.hidden) return endVoice(j, false); if (j.tower && window.__skyTowerSay) return window.__skyTowerSay(j);
 if (j.tower) {
 let done = false; const dev = () => { if (done || j.done || voiceCur !== j) return; done = true;
 if (window.__skyTowerSay) window.__skyTowerSay(j);
else if ("speechSynthesis" in window) launchVoice(j, false);
else { endVoice(j, false); voiceFail(j); } };
Promise.race([loadJs("voice.js"), new Promise(r => setTimeout(r, 1200))]).then(dev).catch(dev); return; }
launchVoice(j, false); };
 if (wait > 0) j.tm.add(later(go, wait)); else go();
}
// הקראה קולית
function sayText(text, preview, sos, lang = voiceLangOf(), alt = null, hex = null) {
 if (document.hidden || classOn()) return;
 const tower = !sos && S.voiceStyle === "tower";
 if (!tower && alt && lang !== alt.lang && voiceMissing(lang)) { text = alt.text; lang = alt.lang; alt = null; }
 const j = { text, pv: !!preview, sos: !!sos, tower, lang, alt, hex, i: 0,
parts: tower ? text.match(/[^.!?]+[.!?]?/g).map(x => x.trim()).filter(Boolean) : [text],
done: false, began: false, retried: false, sent: false, n: 0, at: 0, tm: new Set(), hiss: () => {} };
 if (!("speechSynthesis" in window) && !tower) { voiceFail(j); return; }
 if (preview) { drawVoiceHint(); if (voiceMissing(lang)) note(t("voiceNoLang", { lang: VOICE_LANG_NAMES[lang] || lang }), false, "explain"); }
 let vic = null;
 if (sos) { voiceQ = []; voicePend.clear(); preemptVoice(); }
else if (preview) { voiceQ = voiceQ.filter(q => !q.pv); if (voiceCur && !voiceCur.sos) { if (!voiceCur.pv) vic = voiceCur; preemptVoice(); } }
else { voiceQ = voiceQ.filter(q => !q.pv); if (voiceCur?.pv) preemptVoice(); if (voiceQ.length >= 2) voiceQ.shift(); }
preview?voiceQ.unshift(j):voiceQ.push(j);
 if (vic) voiceQ.splice(1, 0, { ...vic, i: 0, done: false, retried: false, tm: new Set(), hiss: () => {}, voiceWait: false });
pumpVoice();
}
// soon
function spokenAlert(p, when, soon, g = p, loc = null, lang = voiceLangOf()) {
 const tt = (k, v) => lang === S.lang ? t(k, v) : stSay(lang, k, v);
 const d = g && Math.max(1, Math.round(soon ? g.cpaKm : g.km)), over = (soon && g.lands ? g.cpaKm : d) <= OVER_KM;
 const r = p.route || (typeof EXTRA !== "undefined" ? EXTRA.get(p.hex)?.route : null);
 const air = (typeof airline === "function" ? airline(p) : "") || r?.airline || "";
 const call = String(p.call || "").toUpperCase(), m = call.match(/^([A-Z]{2,3})(\d{1,4}[A-Z]?)$/);
 const fl = m ? (air ? "" : m[1] + " ") + m[2].split("").join(" ") : call ? call.split("").join(" ") : String(p.reg || "").toUpperCase().replace(/-/g, " ");
 const who = [air, fl && tt("sayFlight", { f: fl })].filter(Boolean).join(", ");
 const pl = a => a?.city || a?.name || a?.iata || "", from = r && pl(r.from), to = r && pl(r.to);
 const route = from && to ? tt("sayRoute", { a: from, b: to }) : from ? tt("from") + " " + from : to ? tt("to") + " " + to : "";
 const type = typeName(p), head = !g ? "" : (soon ? tt(Math.abs(p.rateNow ?? p.rate ?? 0) > .3 ? "pnMayIn" : over ? "pnOverIn" : "pnNearIn", { call: "", d, when }) : tt(over ? "pnOverNow" : "pnNearNow", { call: "", d })).trim();
 const body = [loc?.name || "", p.sos ? tt("sosSay") : "", who, type && type !== tt("aircraft") && type !== t("aircraft") ? type : "", route, head, lookLine(p, g, lang)].filter(Boolean).join(". ");
 return S.voiceStyle === "tower" && !p.sos ? tt("towerHead") + ". " + body : body;
}
const sampleSay = (lang = voiceLangOf()) => spokenAlert({ hex: "sample", pre: "ELY", call: "ELY517", sos: "", km: 12, cpaKm: 1, bearing: 45, altM: 3000,
 info: { en: "Boeing 787 Dreamliner" }, route: { from: { city: "Tel Aviv" }, to: { city: "London" } } }, sayWhen(lang, 120), true, undefined, null, lang);
if ("speechSynthesis" in window) try { speechSynthesis.getVoices(); speechSynthesis.addEventListener("voiceschanged", () => { speechSynthesis.getVoices(); drawVoiceHint(); }); } catch {}
if (S.voice) loadJs("voice.js").then(() => drawVoiceHint()).catch(() => {});
let sampleN = 0;
const towerSample = () => { const n = ++sampleN, go = () => { if (n !== sampleN) return;
 let vl = voiceLangOf(); if (vl !== S.lang && !sayTpl(vl)) vl = S.lang;
sayText(sampleSay(vl), true, false, vl, vl !== S.lang ? { text: sampleSay(S.lang), lang: S.lang } : null); };
window.__skyTowerSay ? go() : Promise.race([loadJs("voice.js"), new Promise(r => setTimeout(r, 800))]).catch(() => {}).then(go); };
function speak(p, when, soon, g, loc, waited) {
 if (!S.voice || document.hidden || classOn()) return;
 let vl = voiceLangOf();
 if (vl !== S.lang && !sayTpl(vl)) { if (!waited) { const pend = { hex: p.hex }; voicePend.add(pend);
Promise.race([loadJs("voice.js"),new Promise(r=>setTimeout(r,1200))]).catch(()=>{}).then(()=>voicePend.delete(pend)&&speak(p,when,soon,g,loc,true)); return; } vl=S.lang; }
 const whenVl = soon ? sayWhen(vl, g?.cpaT > 0 ? g.cpaT : 120) : vl === S.lang ? when : stSay(vl, "now");
sayText(spokenAlert(p, whenVl, soon, g, loc, vl), false, !!p.sos, vl,
vl !== S.lang ? { text: spokenAlert(p, when, soon, g, loc, S.lang), lang: S.lang } : null, p.hex);
}
const canNotify = () => "Notification" in window && Notification.permission === "granted";
function alertCooldown(kmh, motionKnown) { return alertCooldownMin(kmh, motionKnown) * 60000; }
function lookLine(p, g = p, lang) {
 if (!(g?.km >= 2)) return "";
 const up = lookUpOf(p.altM, g.km);
 if (lang && typeof sayTpl === "function" && sayTpl(lang)) return stSay(lang, "look", { d: sayTpl(lang).dirs[Math.round(g.bearing / 45) % 8] }) + (up ? ", " + stSay(lang, "up_" + up) : "");
 return t("look", { d: dir(g.bearing) }) + (up ? ", " + t("up_" + up) : "");
}
function checkAlerts() {
 const locs = alertLocs();
 if (!locs.length) return;
 const qh=new Date().getHours(),qf=S.quietFrom,qt=S.quietTo,quietNow=S.quiet&&!DEMO&&qf!==qt&&(qf>qt?qh>=qf||qh<qt:qh>=qf&&qh<qt);
 if (document.hidden && !canNotify()) return;
 const lead = S.lead * 60, now = Date.now(), pend=[];
 for (const p of planes.values()) {
 if (!p.hot || p.suspect || p.stale || p.gnd || now - p.t0 > (p.sos ? 60 : Math.min(60, Math.max(10, p.landS))) * 1000 || !alertableOf(p) && !p.sos && !p.followed) continue;
 const nk = nearFor(p), due = [];
p.ls = p.ls || {};
 for (const loc of locs) {
 const g = loc.id === "me" ? p : geom(p, loc.ll), st = p.ls[loc.id] ||= { alerted: loc.id === "me" ? p.alerted || 0 : 0, stages: loc.id === "me" ? p.alertStages || [] : [] };
 if (st.alerted && g.km > nk + 10 && g.cpaT <= 0) { st.alerted = 0; st.stages = []; st.sosAlerted = false; }
 if (nk > S.near && g.km > S.near && p.motionKnown && g.cpaT <= 0) continue;
 const sosDue = p.sos && !st.sosAlerted && (S.alerts.includes("sos") || p.followed) && g.km <= nk;
 if(st.q&&g.km<=OVER_KM&&!(p.motionKnown&&g.cpaT<=0)){st.q=st.alerted=0;st.stages=[]}
 const stage = alertStageDue({ ...p, ...g }, lead, nk, st.stages) || (sosDue ? "sos" : null);
 if (!stage) continue;
 if (!sosDue && !st.stages.length && now - st.alerted < alertCooldown(p.kmh, p.motionKnown)) continue;
st.end = Math.ceil(now / 6e4 + (p.motionKnown && p.kmh >= 200 ? Math.max(0, g.cpaT || 0) / 60 + 4 : 120)) * 6e4 - 72e5;
due.push({ loc, g, st, stage, sosDue });
 }
 if (!due.length) continue;
due.sort((a,b)=>a.g.cpaKm-b.g.cpaKm||(a.loc.id==="me"?-1:1));
 const cat = (p.followed && FLIGHT_CAT) || (p.sos || due[0].g.cpaKm <= S.near ? CATS.find(c => p.cats.includes(c.id) && S.alerts.includes(c.id) && c.id !== "over") : null) || CATS.find(c => c.id === "over");
 const hush = quietNow && !p.followed && !(p.sos && S.alerts.includes("sos"));
 if (hush && document.hidden) { for (const d of due) { d.st.alerted = now; d.st.stages = [...new Set([...d.st.stages, d.stage])]; } continue; }
 if (globalThis.skyMute?.[p.hex] > now && !(p.sos && (S.alerts.includes("sos") || p.followed))) continue;
 const fired = [], sosBlocked = [], nearAny = (list, d) => list.some(f => movedKm(f.loc.ll, d.loc.ll) <= 12);
 const markSos1 = loc => { const once = store.get("sky-sos1", {}); once[p.hex + "|" + loc.id] = now; for (const h in once) if (now - once[h] > SOS_ONCE_MS) delete once[h]; store.set("sky-sos1", once); };
 const sos1Due = d => d.sosDue || cat.id === "sos";
 for (const d of due) {
 if (globalThis.__winOk && !p.sos && !p.followed && !globalThis.__winOk(d.g, d.loc)) continue;
 if (nearAny(fired, d) || nearAny(sosBlocked, d)) { d.st.alerted = now; if (p.sos) d.st.sosAlerted = true; d.st.stages = [...new Set([...d.st.stages, d.stage])]; if (sos1Due(d)) markSos1(d.loc); continue; }
 if (sos1Due(d)) { const once = store.get("sky-sos1", {}), k = p.hex + "|" + d.loc.id; if (now - (once[k] || once[p.hex] || 0) < SOS_ONCE_MS) { d.st.sosAlerted = true; sosBlocked.push(d); continue; } markSos1(d.loc); }
d.st.alerted = now; if (p.sos) d.st.sosAlerted = true; d.st.stages = [...new Set([...d.st.stages, d.stage])];
 if (d.loc.id === "me") { p.alerted = now; p.alertStages = d.st.stages; }
fired.push(d);
 const soon = d.stage !== "over" && d.stage !== "sos";
pend.push([d.g.km+(p.motionKnown&&d.g.cpaT<=0?1e4:0),()=>d.st.q=showAlert(p,cat,soon?t("in",{t:mins(d.g.cpaT)}):t("now"),soon,d.stage,d.g,d.loc,hush)]);
 }
 }
pend.sort((a,b)=>a[0]-b[0]).forEach(x=>{try{x[1]()}catch(e){setTimeout(()=>{throw e})}});
keepAlerted();
}
function alertWording(p, when, soon, g = p) {
 const d = soon ? g.cpaKm : g.km;
 return d <= OVER_KM ? t("alertLine", { name: esc(typeName(p)), when }) : t("alertNear", { name: esc(typeName(p)), d: Math.max(1, Math.round(d)), when });
}
const RLM = "\u200F";
const dirLine = s => S.lang === "en" || !s ? s : RLM + s;
const reasonLine = (p, cat) => cat?.id === "flight" ? [p.planeWatch && !matchFlight(p.call, S.flights) ? t("followedPlane") : t("followedFlight", { f: p.call || p.followed }), p.sos ? t("sos_" + p.sos) : ""].filter(Boolean).join("\n") : cat?.id === "sos" && p.sos ? t("sos_" + p.sos) : t("pnChose", { c: catName(cat) });
function pushNote(p, cat, when, soon, g = p, loc = null) {
 const d = Math.max(1, Math.round(soon ? g.cpaKm : g.km)), over = (soon && g.lands ? g.cpaKm : d) <= OVER_KM, call = (l => l === p.hex.toUpperCase() ? typeName(p) : l)(label(p));
 const head = soon ? t(Math.abs(p.rateNow ?? p.rate ?? 0) > .3 ? "pnMayIn" : over ? "pnOverIn" : "pnNearIn", { call, d, when }) : t(over ? "pnOverNow" : "pnNearNow", { call, d });
 const n = x => Math.round(x).toLocaleString("en-US");
 const r = EXTRA.get(p.hex)?.route, pl = a => a?.city || a?.name || a?.iata || "";
 const look = lookLine(p, g);
 const body = [
(loc?.name || t("myLoc")),
soon && g.km >= 2 ? [t("pnDist", { km: Math.round(g.km) }), look].join(" · ") : look,
typeName(p) + (p.altM > 0 && p.gsKnown ? " · " + t("pnAlt", { m: n(p.altM), kmh: n(p.kmh) }) : ""),
r && pl(r.from) && pl(r.to) ? t("pnRoute", { a: pl(r.from), b: pl(r.to) }) : "",
...reasonLine(p, cat).split("\n")
 ].filter(Boolean).map(dirLine).join("\n");
 const k = alertShape(p);
 return [dirLine(head), { body, tag: p.hex + (loc && loc.id !== "me" ? "|" + loc.id : ""), renotify: true, vibrate: globalThis.skyVib?.[p.sos ? "sos" : cat.id] || [300, 150, 300], dir: S.lang === "en" ? "ltr" : "rtl", lang: S.lang === "en" ? "en" : "he", icon: `icons/n-${k}.png?v=2.63.15`, badge: `icons/b-${k}.png?v=2.63.15`, data: { hex: p.hex, ctx: alertCtxByHex.get(p.hex) } }];
}
function armTop(el,ms,cap,close){
 const st=el.__top={born:Date.now(),last:Date.now(),remain:ms,cap:Date.now()+cap,held:0,was:1},on=(ev,fn)=>el.addEventListener(ev,fn);
 if(!el.__topOn){el.__topOn=1;
on("pointerdown",e=>{const q=el.__top;if(q){q.held|=1;q.down={x:e.clientX,y:e.clientY,at:Date.now()};}});
on("pointermove",e=>{const q=el.__top;if(q?.down&&Math.hypot(e.clientX-q.down.x,e.clientY-q.down.y)>12)q.down.bad=1;});
 for(const ev of["pointerup","pointercancel","pointerleave"])on(ev,e=>{const q=el.__top;if(!q)return;
 if(ev==="pointerleave"){if(e.pointerType==="mouse"){q.held&=~3;}}else q.held&=~1;
 if(q.down&&(ev==="pointercancel"||q.down.bad||Date.now()-q.down.at>600))q.sup=Date.now()+800;});
on("pointerenter",e=>{if(e.pointerType==="mouse")el.__top&&(el.__top.held|=2);});
on("focusin",()=>el.__top&&(el.__top.held|=4));
on("focusout",e=>{if(!el.contains(e.relatedTarget))el.__top&&(el.__top.held&=~4);});}
 const tick=()=>{if(el.__top!==st||el.hidden||el.isConnected===false)return;const now=Date.now();
 if(!st.act&&el.querySelector?.("#loc-btn,#loc-new,#retry-btn")){st.act=1;st.remain=Math.max(st.remain,10000);}
 const off=getComputedStyle(el).display==="none"||document.querySelector(".modal-backdrop:not([hidden])");
 if(st.held||document.hidden||off){st.was=1;if(off)st.cap=Math.min(st.cap+now-st.last,st.born+6e5)}
else{if(st.was){st.was=0;st.remain=Math.max(st.remain,Math.min(3000,ms));}st.remain-=now-st.last;}
st.last=now;if((now>=st.cap&&!(st.held&4))||st.remain<=0){el.__top=null;close();return;}setTimeout(tick,250);};
 return setTimeout(tick,250);
}
function topTap(el,e){const q=el.__top;if(!q||!e.detail)return true;
 if(Date.now()-q.born<500||!q.down||q.down.at<q.born||q.down.bad)return false;
 return Date.now()>=(q.sup||0)||!!e.target.closest(".alert-x,button:not(.alert-main)");}
let alertOver = 0, alertSos = 0, calm=Date.now()+6e4,calmTo={};
const popped=new Set,calmed=(p,g,l)=>{const n=Date.now(),k=l?.id;if(DEMO||document.hidden||p.sos||p.followed||n>calm||popped.has(p.hex+k)||g.km<=OVER_KM&&!(p.motionKnown&&g.cpaT<=0))return;if(n<calmTo[k])return 1;calmTo[k]=n+1e4;popped.add(p.hex+k)};
function showAlert(p, cat, when, soon, stage, g = p, loc = null, hush) {
 const b = document.createElement("div");
b.className = "alert" + (p.sos ? " sos" : stage === "over" ? " over" : ""); b.dataset.hex = p.hex; b.__a = [p, g, loc];
 if (p.sos) b.setAttribute("role", "alert");
b.innerHTML = `<button class="alert-main"><span aria-hidden="true"><svg viewBox="-10 -10 20 20" width="22" height="22">${planeShape(p)}</svg></span><span class="alert-txt">${p.sos ? `<b class="alert-sos">${esc(t("sos_" + p.sos))}</b> ` : ""}<bdi>${esc(loc?.name || t("myLoc"))}</bdi><br>${alertWording(p, when, soon, g)}${g.km >= 2 ? "<br>" + esc(t("look", { d: dir(g.bearing) })) : ""}</span></button><button class="alert-x" aria-label="${esc(t("dismiss"))}">✕</button>`;
 const ctx = ctxOf(p, cat, g, loc); alertCtxByHex.delete(p.hex); alertCtxByHex.set(p.hex, ctx); if (alertCtxByHex.size > 50) alertCtxByHex.delete(alertCtxByHex.keys().next().value);
 if (DEMO) (globalThis.__demoRecent ??= []).unshift({ ...ctx, cat: cat.id, at: Date.now() }); else saveRecent(p, cat, ctx);
 if (calmed(p,g,loc)) return 1;
const sl = !p.sos && [...$("alerts").children].filter(x => / sos/.test(x.className)).pop(); sl ? sl.after(b) : $("alerts").prepend(b);
while ($("alerts").children.length > 2) {
 const k = [...$("alerts").children], v = [...k].reverse().find(x => !x.classList?.contains("sos")) || k[k.length - 1];
alertOver++; if (v.classList?.contains("sos")) alertSos++;
 dismissAlert(v);
 }
globalThis.syncAlertMore?.();
armTop(b, 15000, 60000, () => dismissAlert(b));
 if (!DEMO && typeof store !== "undefined" && !store.get("sky-alerted-once", false)) { store.set("sky-alerted-once", true); if (typeof installEvt !== "undefined" && installEvt) $("install-box").hidden = false; }
 if (hush) return;
 const t0 = Date.now(), sound = () => { if (DEMO || document.hidden || b.isConnected === false) return;
 const n = Date.now() - t0 < 2e3 ? { p, when, soon, g } : b.__say ? b.__say() : Date.now() - t0 < 6e4 && { p, g: null };
 if (n) { beep(p.sos ? "sos" : cat.id); speak(n.p, n.when, n.soon, n.g, loc); } };
 if (p.sos || typeof getComputedStyle !== "function" || getComputedStyle(b).display !== "none") sound();
else { const wait = setInterval(() => {
 if (b.isConnected === false || Date.now() - t0 > 6e5) { clearInterval(wait); return; }
 if (getComputedStyle(b).display !== "none") { clearInterval(wait); sound(); }
 }, 400); }
 if (!DEMO && !S.pushOff && swReg && canNotify() && !classOn()) {
 const [h, o] = pushNote(p, cat, when, soon, g, loc); o.data.st = stage === "over" || stage === "t60" ? stage : "a";
 const go = () => swReg.showNotification(h, o);
swReg.getNotifications({ tag: o.tag }).then(ns => { if (ns.some(n => n.data?.st === o.data.st && Date.now() - n.timestamp < 3e5 && (!document.hidden || !n.silent))) { o.renotify = false; o.silent = true; delete o.vibrate; } return go(); }).catch(go);
 }
}
// פוקוס חוזר בסגירה
function dropTop(el,hide){const f=el.contains(document.activeElement);hide();if(f)($("alerts").firstChild?.querySelector(".alert-main")||($("main").hidden?$("nav-settings"):$("count"))).focus()}
const dismissAlert=b=>dropTop(b,()=>{b.remove();globalThis.syncAlertMore?.();}), hideNote=()=>($("note").querySelector("#loc-btn")&&recordPerm("loc","skipped"),dropTop($("note"),()=>$("note").hidden=true));
try { localStorage.removeItem("sky-alert-fb"); } catch {}
$("alerts").addEventListener("click", e => {
 const b = e.target.closest(".alert"); if (!b || !topTap(b, e)) return;
 if (e.target.closest(".alert-x")) { stopAlertSound(true, b.dataset.hex); dismissAlert(b); return; }
 if (location.hash === "#settings") location.hash = "#home";
pick(b.dataset.hex, alertCtxByHex.get(b.dataset.hex)); b.remove(); globalThis.syncAlertMore?.();
});
let noteKind = "", noteTimer = 0;
function note(text, retry, kind = "data") {
 if (kind === "data" && (noteKind === "explain" || noteKind === "win") && !$("note").hidden) return;
 if (kind==="promo"&&noteKind&&noteKind!=="promo"&&!$("note").hidden) return;
noteKind = kind;
 const html = esc(text) + (retry && !DEMO ? ` <button id="retry-btn">${esc(t("retry"))}</button>` : "") + `<button class="note-x" aria-label="${esc(t("dismiss"))}">✕</button>`;
 const ms=Math.min(15000,Math.max(5000,text.length*70));
 clearTimeout(noteTimer);noteTimer=armTop($("note"),ms,45000,()=>hideNote());
 if(!$("note").hidden&&$("note").innerHTML===html)return;
$("note").dataset.kind=kind;$("note").innerHTML=html;$("note").hidden=false;
}
const topRo = new ResizeObserver(() => { for (const [id, v] of [["note", "--noteh"], ["alerts", "--alerth"], ["update-bar", "--updh"]]) { const h = $(id).offsetHeight; document.body.style.setProperty(v, (h ? h + 8 : 0) + "px"); } });
topRo.observe($("note")); topRo.observe($("alerts")); topRo.observe($("update-bar"));
$("note").addEventListener("click", e => { if (!topTap($("note"), e)) return; stopAlertSound(true); if (!e.target.closest("button") || e.target.closest(".note-x")) { hideNote(); return; } if (e.target.id === "demo-btn") location.search = "?demo=1"; if (e.target.id === "retry-btn") { hideNote(); load(true); } if (e.target.id === "loc-btn") { e.target.id=""; hideNote(); locate(true); } });
const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone;
let pushSrv = null;
function pushStatus() {
 const el = $("push-status"), btn = $("push-btn");
$("ios-tip").hidden = !isIOS || standalone;
 if (!("Notification" in window) || !("serviceWorker" in navigator)) { el.textContent = isIOS && !standalone ? t("pushIos") : t("pushNone"); btn.hidden = true; return; }
 const p = Notification.permission;
btn.hidden = !(p === "default" || (p === "granted" && S.pushOff));
$("test-btn").hidden = p !== "granted" || S.pushOff || !pushApi() || !("PushManager" in window);
$("push-off").hidden = !pushLive;
 if (!pushLive && "PushManager" in window) swR().then(r => r.pushManager.getSubscription())
.then(sub => { if (sub) $("push-off").hidden = false; }).catch(() => {});
 el.textContent = pushSrv?.quietNow && pushLive ? t("pushQuietNow") : pushFull ? t("pushFull") : pushErr && p === "granted" && !S.pushOff ? t("pushRetry") : p === "granted" && S.pushOff ? t("pushAsk") : p === "granted" ? (pushLive ? t("pushClosed") : S.me ? t("pushOn") : t("pushNeedLoc")) : p === "denied" ? t("pushDenied") : t("pushAsk");
window.__syncLine?.(el,p);
}
let pushLive=false,pushTimer=0,pushForce=false,pushRetryMs=60000,pushFull=false,pushErr=false,pushBusy=0;
const syncPlaces = () => [store.get("sky-ideas", {})?.places].flat().filter(x => x?.on && x.n && x.ll?.every(Number.isFinite)).slice(0, 3)
.map(x => ({ n: String(x.n).slice(0, 20), lat: +x.ll[0].toFixed(4), lon: +x.ll[1].toFixed(4), ...(x.h0 != null && x.h1 != null && x.h0 !== x.h1 ? { h0: x.h0, h1: x.h1 } : {}) }));
let syncBody = () => ({ places: syncPlaces(), token: pushToken(), ...(savedFake() ? { hold: true } : { lat: +S.me[0].toFixed(4), lon: +S.me[1].toFixed(4) }), acc: S.meAcc ?? null, manual: S.meManual, locAt: S.meAt || Date.now(), alerts: S.alerts, flights: S.flights, hexes: S.watchHex.map(w => w.h), lead: S.lead, near: S.near, lang: S.lang, quiet: S.quiet, quietFrom: S.quietFrom, quietTo: S.quietTo, sound: S.sound, voice: S.voice, ver: APP_VERSION, tz: -new Date().getTimezoneOffset(), zone: zoneName(), at: Date.now(), once: S.watchHex.find(w => w.till), ...(({ digest, pickup, takeoff, dx, watch, vis }) => ({ digest: !!digest, pickup, takeoff, dx, watch, vis }))(store.get("sky-ideas", {}) || {}) });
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
function pushSync(force, now) {
 if (DEMO) return;
pushForce = pushForce || !!force;
 clearTimeout(pushTimer);
 const run = async () => {
 if (pushBusy && !now) { pushTimer=setTimeout(run,300); return; } pushBusy++;
 const f = pushForce; pushForce = false;
try { await pushSend(f); pushRetryMs = 60000; if (pushErr) { pushErr = false; pushStatus(); } }
 catch { if (canNotify()) { pushErr = true; pushStatus(2); } pushTimer = setTimeout(() => pushSync(), pushRetryMs); pushRetryMs = Math.min(pushRetryMs * 2, 900000); }
finally { pushBusy--; }
 if (pushForce) pushSync();
 };
 if (now) run(); else pushTimer = setTimeout(run, 1500);
}
document.addEventListener("visibilitychange", () => { if (document.hidden) pushSync(false, true); });
addEventListener("pagehide", () => pushSync(false, true));
const swR = async () => Promise.race([navigator.serviceWorker.ready, new Promise((_, n) => setTimeout(n, 8e3))]);
async function pushSend(force) {
 if (DEMO || S.pushOff || !pushApi() || !S.me || !("PushManager" in window) || !canNotify()) return;
 const sent = S.pushSent || {}, held = savedFake(), moved = !sent.at || !held && movedKm(S.me, [sent.lat, sent.lon]) > .5;
 if (held && !sent.at) return;
 if (!force && !moved && Date.now() - sent.at < 6 * 3600000 && pushLive) return;
 const reg = await swR();
 let sub = await reg.pushManager.getSubscription();
 const r0 = await fetch(pushApi() + "/push/key", { cache: "no-store", keepalive: true, signal: globalThis.AbortSignal?.timeout?.(1e4) });
 const { key } = await r0.json();
 if (sub && sub.options?.applicationServerKey) {
 const cur = [...new Uint8Array(sub.options.applicationServerKey)], want = [...keyBytes(key)];
 if (cur.length !== want.length || cur.some((b, i) => b !== want[i])) { await sub.unsubscribe(); sub = null; }
 }
 if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(key) });
 let sentBody;
 const sendSub = s2 => { sentBody = syncBody(); return fetch(pushApi() + "/push/sub", { method: "POST", keepalive:true,headers: { "Content-Type": "application/json" },
 body: JSON.stringify({ sub: s2.toJSON(), ...sentBody }) }); };
 let r = await sendSub(sub);
 if (r.status === 403 || r.status === 409) {
await sub.unsubscribe();
sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(key) });
 r = await sendSub(sub);
 }
 if (r.status === 503) { pushFull = true; pushStatus(); return; }
 if (!r.ok) throw new Error(r.status);
pushSrv = await r.json?.().catch(() => null);
await savePushSync(key);
pushFull = false;
S.pushSent = { at: Date.now(), lat: sentBody.lat ?? sent.lat, lon: sentBody.lon ?? sent.lon }; save();
pushLive = true; pushStatus();
}
$("push-btn").addEventListener("click", async () => { if (S.pushOff) { S.pushOff = false; save(); } try { await Notification.requestPermission(); } catch {} pushStatus(1); restartWatch(); if (!S.me) locate(false); pushSync(true); });
$("test-btn").addEventListener("click", async () => {
const b = $("test-btn"), el = $("push-status");
if (DEMO) return;
if (!S.me) { el.textContent = t("pushNeedLoc"); locate(false); return; }
b.disabled = true;
try {
await pushSend(true);
const sub = await (await swR()).pushManager.getSubscription();
const r = await fetch(pushApi() + "/push/test", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ endpoint: sub && (sub.endpoint || sub.toJSON().endpoint), token: pushToken() }) });
el.textContent = r.ok ? t("testSent") : t("testFail");
} catch { el.textContent = t("testFail"); }
setTimeout(() => { b.disabled = false; }, 20000);
});
async function unsub() {
const sub = await swR().then(r => r.pushManager.getSubscription()).catch(() => null);
if (!sub && !store.get("sky-push-token", "")) return;
const r = await fetch(pushApi() + "/push/unsub", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ endpoint: sub?.endpoint, token: pushToken(), at: Date.now() }) });
if (!r.ok) throw new Error(r.status);
await sub?.unsubscribe();
}
$("push-off").addEventListener("click", async () => {
try {
await unsub();
} catch { $("push-status").textContent = t(TXT.en.pushOffFail ? "pushOffFail" : "deleteFail"); return; }
pushLive = false; delete S.pushSent; S.pushOff = true; save(); pushStatus(); dropPushSync();
});
let deleteArmed = 0;
$("delete-data").addEventListener("click", async e => {
 if (Date.now() - deleteArmed > 5000) {
deleteArmed = Date.now();
 const b = e.currentTarget; b.textContent = t("deleteSure");
 setTimeout(() => { b.textContent = t("deleteData"); }, 5000);
 return;
 }
try { await extra(); await wipeData(); } catch { note(t("deleteFail"), false, "explain"); deleteArmed = 0; }
});
$("fb-open-settings").addEventListener("click", e => more().then(() => openFeedback(e.currentTarget)).catch(lazyFail));
navigator.serviceWorker?.addEventListener("message", e => { if (e.data?.hex) enterFromAlert(e.data.hex, e.data.ctx); });
let installEvt = null;
addEventListener("beforeinstallprompt", e => { e.preventDefault(); installEvt = e; if (!standalone && store.get("sky-alerted-once", false)) $("install-box").hidden = false; });
addEventListener("appinstalled", () => $("install-box").hidden = true);
$("install-btn").addEventListener("click", async () => { if (!installEvt) return; installEvt.prompt(); await installEvt.userChoice; installEvt = null; $("install-box").hidden = true; });
function drawCats() {
$("cats-warn").hidden = S.alerts.length > 0 || S.flights.length > 0 || S.watchHex.length > 0;
 const row = c => `<label class="cat"><span aria-hidden="true">${c.icon}</span><span class="nm">${esc(catName(c))}</span><input type="checkbox" class="sw" data-cat="${c.id}"${S.alerts.includes(c.id) ? " checked" : ""}></label>`;
 const cond = ["sos", "low", "over", "land", "up", "rare"];
$("cats").innerHTML = `<p class="hint">${esc(t("catsOverlap"))}</p><p class="hint">${esc(t("coolNote"))}</p><p class="hint">${esc(t("sosNote"))}</p><h3 class="cat-h">${esc(t("catsTypes"))}</h3>`
+ CATS.filter(c => !cond.includes(c.id)).map(row).join("")
+ `<h3 class="cat-h">${esc(t("catsCond"))}</h3>` + CATS.filter(c => cond.includes(c.id)).map(row).join("");
more().then(() => drawRecent()).catch(() => {}); drawFlights();
$("version").textContent = t("version", { v: typeof APP_VERSION !== "undefined" ? APP_VERSION : "" });
}
$("cats").addEventListener("change", e => {
 const c = e.target.dataset.cat; if (!c) return;
S.alerts = e.target.checked ? [...new Set([...S.alerts, c])] : S.alerts.filter(x => x !== c);
save(); pushSync(true); drawCats(); $("cats").querySelector(`[data-cat="${c}"]`)?.focus();
});
for (const id of ["lead", "near"]) $(id).addEventListener("change", e => { S[id] = +e.target.value; save(); pushSync(true); if (id === "near") ring.setRadius(S.near * 1000); });
for (const id of ["sound", "voice", "labels", "only", "colorByType", "quiet"]) { $(id).checked = S[id]; $(id).addEventListener("change", e => { S[id] = e.target.checked; save(); if (id === "quiet" || id === "sound" || id === "voice") pushSync(true); if (id === "voice" && S.voice) towerSample(); if ((id === "sound" && !S.sound) || (id === "voice" && !S.voice)) stopAlertSound(); if (id === "voice") drawVoiceHint(); if (id === "colorByType") drawLegend(); if (id === "colorByType" || id === "only") tick(); document.body.classList.toggle("nolabels", !S.labels); }); }
$("voice-style").addEventListener("change", e => { S.voiceStyle = e.target.value; save(); towerSample(); });
$("voice-lang").addEventListener("change", e => { S.voiceLang = e.target.value; save(); drawVoiceHint(); towerSample(); });
$("voice-sample").addEventListener("click", () => towerSample());
$("layer").addEventListener("change", e => setLayer(e.target.value));
$("use-gps").addEventListener("click", () => locate(true));
const CITIES = [["תל אביב · Tel Aviv",32.0853,34.7818],["ירושלים · Jerusalem",31.7683,35.2137],["חיפה · Haifa",32.794,34.9896],["באר שבע · Beersheba",31.2518,34.7913],["נתניה · Netanya",32.3215,34.8532],["אשדוד · Ashdod",31.8044,34.6553],["אילת · Eilat",29.5577,34.9519],["טבריה · Tiberias",32.7959,35.531],["עפולה · Afula",32.6078,35.2892],["מודיעין · Modi'in",31.8969,35.0104]];
function setManual(ll) { if (watchId != null && navigator.geolocation) { navigator.geolocation.clearWatch(watchId); watchId = null; } S.me = ll; S.meAt = Date.now(); S.meAcc = null; S.meManual = true; save(); moveMe(ll, true); load(true); pushSync(true); drawWhere(); drawInactive(); }
$("city").innerHTML = `<option value="">—</option>` + CITIES.map((c, i) => `<option value="${i}">${c[0]}</option>`).join("");
$("city").addEventListener("change", e => { const c = CITIES[+e.target.value]; e.target.value = ""; if (c) setManual([c[1], c[2]]); });
$("use-center").addEventListener("click", () => { const c = map.getCenter(); setManual([+c.lat.toFixed(4), +c.lng.toFixed(4)]); location.hash = "#home"; });
$("layers-btn").addEventListener("click", togglePanel("layers"));
$("layers").addEventListener("click", e => { const b = e.target.closest("button[data-id]"); if (b) { setLayer(b.dataset.id); shutPanels(); $("layers-btn").focus(); } });
$("inactive").addEventListener("click", () => { location.hash = "#settings"; });
$("locate").addEventListener("click", () => (S.me || DEMO) && (!S.meManual && !geoHold && !DEMO || map.getZoom() < 9 || !map.getBounds().pad(-.3).contains(me)) ? map.setView(me, Math.max(map.getZoom(), 9)) : locate(true));
function setNav(id) {
 for (const n of ["nav-map", "nav-closest", "nav-alerts", "nav-settings"]) {
 if (n === id) $(n).setAttribute("aria-current", "page"); else $(n).removeAttribute("aria-current");
 if (n !== "nav-map") $(n).setAttribute("aria-expanded", n === id);
 }
$("count").setAttribute("aria-expanded", id === "nav-closest");
}
const closeLists = () => { for (const id of LISTS) $(id).hidden = true; setNav("nav-map"); globalThis.onAlbumDismiss?.(); };
const listOpen = id => !$(id).hidden && $("settings").hidden;
const shutToMap = btn => { closeLists(); $(btn).focus(); };
function route() {
 if (["#noise", "#near", "#tlv", "#kid"].includes(location.hash)) loadIdeas().catch(() => {});
globalThis.skyUi8?.closeDisc?.(false);
 const set=location.hash==="#settings",wasSet=!$("settings").hidden;
$("settings").hidden = !set; $("main").hidden = set;
setNav(set ? "nav-settings" : !$("nearlist").hidden ? "nav-closest" : !$("alerts-sheet").hidden ? "nav-alerts" : "nav-map");
 if (set) { shutPanels(); drawCats(); pushStatus(); globalThis.loadIdeas?.(); more().then(() => applyLang()).catch(() => {}); if (!wasSet) scrollTo(0, 0); } else setTimeout(() => { map.invalidateSize(); if (wasSet) tick(); }, 0);
}
$("nav-map").addEventListener("click", () => { closeLists(); shutPanels(); });
document.querySelector(".back")?.addEventListener("click",()=>$("nav-map").focus());
$("nav-settings").addEventListener("click", e => { if (location.hash === "#settings") { e.preventDefault(); closeLists(); location.hash = "#home"; $("nav-settings").focus(); } });
function openList(id) {
 globalThis.onAlbumDismiss?.();
shutPanels();
 if (location.hash === "#settings") { location.hash = "#home"; route(); }
 if (!$("sheet").hidden) unpick();
 for (const other of LISTS) if (other !== id) $(other).hidden = true;
 if (id === "nearlist") drawNearList(); else more().then(() => id === "album-sheet" ? drawAlbum() : drawRecent()).catch(lazyFail);
$(id).classList.remove("min"); $(id).hidden = false;
setNav(id === "nearlist" ? "nav-closest" : id === "alerts-sheet" ? "nav-alerts" : "nav-map");
$(id === "nearlist" ? "nearlist-x" : id === "album-sheet" ? "album-x" : "alerts-x").focus();
}
$("nav-closest").addEventListener("click", () => { if (listOpen("nearlist")) shutToMap("nav-closest"); else { lastFocus = $("nav-closest"); openList("nearlist"); } });
$("nav-alerts").addEventListener("click", () => { if (listOpen("alerts-sheet")) shutToMap("nav-alerts"); else { lastFocus = $("nav-alerts"); openList("alerts-sheet"); } });
const SWIPE_SHEETS = ["sheet", "nearlist", "alerts-sheet", "album-sheet"], GRAB_PX = 84;
const dismissPanel = el => { const hadFocus = el.contains(document.activeElement);
 if (el.id === "sheet") { unpick(); if (hadFocus) focusBack(); }
else if (el.id === "album-sheet") closeAlbum();
else { closeLists(); if (hadFocus) focusBack(el.id === "alerts-sheet" ? "nav-alerts" : "count"); } };
let drag = null;
addEventListener("touchstart", e => {
 const el = e.target.closest?.(".sheet"); if (!el || !SWIPE_SHEETS.includes(el.id) || e.touches.length !== 1) return;
 if (e.target.closest(".x")) return;
 const y = e.touches[0].clientY, top = el.getBoundingClientRect().top;
 if (y - top > GRAB_PX && !el.classList.contains("min")) return;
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
else if (el.classList.contains("min") && dy < 10) el.classList.remove("min");
}, { passive: true });
addEventListener("touchcancel", () => { if (drag) { drag.el.style.transform = ""; drag = null; } });
for (const id of SWIPE_SHEETS) $(id).addEventListener("click", e => { if ($(id).classList.contains("min") && !e.target.closest(".x")) { e.preventDefault(); $(id).classList.remove("min"); } });
$("alerts-x").addEventListener("click", () => shutToMap("nav-alerts"));
addEventListener("hashchange", route);
let lastFocus = null;
function focusBack(fb="count"){const f=lastFocus;lastFocus=null;(f&&f.isConnected&&f!==document.body&&!f.closest("[hidden]")?f:$(fb)).focus()}
document.addEventListener("keydown", e => {
 if (e.key !== "Escape") return;
 if (document.querySelector?.(".skyptr,.tlvboard")) return;
 if (!$("feedback-modal").hidden) { closeFeedback(); }
else if (!$("welcome").hidden) { window.dismissWelcome?.(); }
else if (!$("whatsnew").hidden) { $("whatsnew-ok").click(); }
else if (!$("alerts-sheet").hidden) shutToMap("nav-alerts");
else if (!$("nearlist").hidden) shutToMap(lastFocus?.id==="nav-closest"?"nav-closest":"count");
else if (!$("legend").hidden) { shutPanels(); $("legend-btn").focus(); }
else if (!$("sheet").hidden) { unpick(); focusBack(); }
else if (!$("album-sheet").hidden) { $("album-x").click(); }
else if (!$("layers").hidden) { shutPanels(); $("layers-btn").focus(); }
else if (!$("infobox").hidden) { shutPanels(); $("info-btn").focus(); }
else if ($("alerts").firstChild) { stopAlertSound(true, $("alerts").firstChild.dataset.hex); dismissAlert($("alerts").firstChild); }
else if (!$("note").hidden) { stopAlertSound(true); hideNote(); }
});
let nearSort = "near";
function nearestPlanes() {
 const soon = p => p.motionKnown && p.cpaT > 0 && p.cpaT < 1800 && p.cpaKm <= S.near;
 const list = [...planes.values()].filter(p => p.km <= 90 && (!S.only || p.hot || picked === p.hex));
 if (nearSort === "alt") return list.sort((a, b) => (a.altM ?? 1e9) - (b.altM ?? 1e9));
 if (nearSort === "spd") return list.sort((a, b) => (b.kmh || 0) - (a.kmh || 0));
 if (nearSort === "near") return list.sort((a, b) => a.km - b.km);
 return list.sort((a, b) => (soon(b) - soon(a)) || (soon(a) ? a.cpaT - b.cpaT : a.km - b.km));
}
function drawNearList() {
 const list = nearestPlanes();
$("nearlist-title").textContent = t(S.me || DEMO ? "nearest" : "areaPlanes");
 const chips = `<div class="near-sort" role="group">${[["near", "sortNear"], ["soon", "sortSoon"], ["alt", "sortAlt"], ["spd", "sortSpd"]].map(([k, l]) => `<button data-sort="${k}" aria-pressed="${nearSort === k}">${esc(t(l))}</button>`).join("")}</div>`;
 const html = chips + (list.length ? `<ul class="near-ul">${list.map(p => {
 const g = planeGroup(p);
 const when = p.motionKnown && p.cpaT > 0 && p.cpaT < 1800 ? " · " + esc(t("in", { t: mins(p.cpaT) })) : "";
 const sel = picked === p.hex;
 return `<li><button class="near-row${sel ? " sel" : ""}" data-hex="${esc(p.hex)}"${sel ? ' aria-current="true"' : ""}><svg class="npl" viewBox="-10 -10 20 20" aria-hidden="true" style="--c:${sel ? SELECTED_COLOR : groupColor(g)}">${planeShape(p)}</svg><span class="near-main"><b><bdi>${esc(label(p))}</bdi></b><small><bdi>${esc(typeName(p))}</bdi> · ${esc(dir(p.bearing))}${p.altM == null ? "" : " · " + fmt(p.altM) + " " + t("m")}${when}</small></span><span class="near-km"><bdi>${p.km.toFixed(1)} ${t("km")}</bdi></span></button></li>`;
 }).join("")}</ul>` : dataState() === "loading" ? `<p class="hint">${esc(t("listLoading"))}</p>`
: dataState() === "error" ? `<p class="hint">${esc(t("noData"))}</p><button class="wide" data-retry="1">${esc(t("retry"))}</button>`
: `<p class="hint">${esc(t(S.only && planes.size ? "listOnly" : "listEmpty"))}</p><button class="wide" data-demo="1">${esc(t("demoBtn"))}</button>`);
 const body = $("nearlist-body");
 if (body.dataset.k !== html) { const fk = body.contains(document.activeElement) ? document.activeElement.dataset?.hex : null;
body.dataset.k = html; body.innerHTML = html;
 if (fk) body.querySelector(`[data-hex="${fk}"]`)?.focus({ preventScroll: true }); }
}
$("count").addEventListener("click", () => { if (listOpen("nearlist")) shutToMap("count"); else { lastFocus = $("count"); openList("nearlist"); } });
$("nearlist-x").addEventListener("click", () => { closeLists(); focusBack(); });
$("nearlist-body").addEventListener("click", e => {
 if (e.target.closest("[data-retry]")) { load(true).then(() => drawNearList()); return; }
 if (e.target.closest("[data-demo]")) { location.search = "?demo=1"; return; }
 const so = e.target.closest("[data-sort]"); if (so) { nearSort = so.dataset.sort; drawNearList(); return; }
 const b = e.target.closest("[data-hex]"); if (!b) return;
 closeLists(); lastFocus = $("count");
 const p = planes.get(b.dataset.hex);
 if (p) { map.panTo([p.lat, p.lon]); pick(p.hex); }
});
let welcomeStep = -1;
const permAnswers=()=>{const a=store.get("sky-perm-answers",{});return a&&typeof a==="object"?a:{};};
function recordPerm(kind, value) {
 const a = permAnswers();
 if (!a[kind] || /^[gcd]/.test(value)) { a[kind] = value; store.set("sky-perm-answers", a); }
 return a;
}
function welcomeGate(demo, welcomed, hadSettings, savedStep, answers) {
 if (demo || welcomed) return -1;
 const a = answers || {};
 if (a.loc && a.push) return -1;
 if (hadSettings && savedStep == null && !a.loc && !a.push) return -1;
 if (a.loc) return 2;
 return savedStep === 1 || savedStep === 2 ? 1 : 0;
}
function showWelcome() {
 if (S.me) recordPerm("loc", S.meManual ? "city" : "granted");
 if ("Notification" in window && Notification.permission === "granted") recordPerm("push", "granted");
 const step = welcomeGate(DEMO, store.get("sky-welcomed", false), HAD_SETTINGS, store.get("sky-welcome-step", null), permAnswers());
 if (step < 0) return false;
 welcomeStep = step;
store.set("sky-welcome-step", step);
more().then(() => openWelcome(step)).catch(() => { welcomeStep = -1; if (!S.me && !permAnswers().loc) showLocExplain(); });
 return true;
}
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
 if (!/^~?[0-9a-f]{6}$/i.test(hex || "")) return;
hex = hex.toLowerCase();
 if (location.hash === "#settings") location.hash = "#home";
 const c = ctx || alertCtxByHex.get(hex) || await recentCtx(hex);
 if (c) alertCtxByHex.set(hex, c);
if (planes.has(hex)) { pendingFocus = null; enrich(planes.get(hex)); pick(hex, c || undefined); return; }
 pendingFocus = { hex, ctx: c, until: Date.now() + 30000 };
load(true).then(retryFocus);
}
function retryFocus() {
 if (!pendingFocus) return;
 const { hex, ctx, until } = pendingFocus;
 if (planes.has(hex)) { pendingFocus = null; enrich(planes.get(hex)); pick(hex, ctx); return; }
 if (Date.now() > until) {
 pendingFocus = null;
 if (ctx) pick(hex, ctx);
else note(t("focusGone"), false, "explain");
 }
}
function saveRecent(p, cat, ctx) {
 const list = store.get("sky-recent", []);
list.unshift({ hex: p.hex, name: label(p), type: typeName(p), cat: cat.id, place: ctx?.place || "", at: Date.now(), km: ctx?.km, cpaKm: ctx?.cpaKm, bearing: ctx?.bearing, sos: p.sos || undefined });
store.set("sky-recent", list.slice(0, 60));
}
function albumGet() { const a = store.get("sky-album", {}); return a && typeof a === "object" && !Array.isArray(a) ? a : {}; }
function albumAdd(p) {
 if (!p?.t || !ACINFO[p.t] || albumSeen.has(p.hex)) return false;
albumSeen.add(p.hex);
 const album = albumGet(), now = Date.now(), nm = ACINFO[p.t].en;
 const key = p.t;
 const cur = album[key];
album[key] = { n: (Number.isFinite(cur?.n) ? cur.n : 0) + 1, first: Number.isFinite(cur?.first) ? cur.first : now, last: now };
store.set("sky-album", album);
 return !cur;
}
const openTlv = () => loadJs("board.js").then(() => window.openTlvBoard({ api: API_URL.replace(/\/$/, ""), lang: S.lang, runway: window.runwayNow?.() })).catch(lazyFail);
$("tlv-open").addEventListener("click", openTlv);
let albumReturn = null;
$("album-open2").addEventListener("click",()=>{albumReturn="nearlist";openList("album-sheet")});
function closeAlbum(){
 const b=albumReturn;albumReturn=null;
 if(window.onAlbumClose?.()) return;
 if(b==="nearlist"){openList(b);$("album-open2").focus()}
else shutToMap("nav-map");
}
$("album-x").addEventListener("click", closeAlbum);
function drawFlights() { window.__drawFlights?.(); }
$("recent").addEventListener("click", e => {
 const b = e.target.closest("[data-hex]"); if (!b) return;
 closeLists(); lastFocus = $("nav-alerts");
 location.hash = "#home";
 const r = [...(globalThis.__demoRecent || []), ...store.get("sky-recent", [])].find(x => x.hex === b.dataset.hex);
pick(b.dataset.hex, r ? { ...r } : alertCtxByHex.get(b.dataset.hex));
});
$("zoom-in").addEventListener("click", () => map.zoomIn());
$("zoom-out").addEventListener("click", () => map.zoomOut());
function checkArea() {
 const c = map.getCenter();
$("area-note").hidden = following || !$("sheet").hidden || movedKm(me, [c.lat, c.lng]) <= 90;
}
map.on("moveend", checkArea);
$("area-back").addEventListener("click", () => map.setView(me, Math.max(map.getZoom(), 9)));
document.body.classList.toggle("nolabels", !S.labels);
applyLang();
const map0 = () => base || setLayer(S.layer);
loadEsriKey().then(map0); setTimeout(map0, 2500);
moveMe(me);
$("count").textContent = t("loading");
route();
booted=true;
if (DEMO) { $("demo-bar").hidden = false; $("demo-exit").addEventListener("click", () => { location.search = ""; }); }
const welcomeShown = showWelcome();
if (welcomeShown) store.set("sky-seen-version", APP_VERSION);
if (!welcomeShown && !DEMO && typeof APP_VERSION !== "undefined" && whatsNewEntries(store.get("sky-seen-version", null)).length) more().then(() => showWhatsNew()).catch(() => {});
if (S.me && !S.meManual) geoQ(s => s === "prompt" ? geoHold = 1 : locate(false));
else if (!welcomeShown && !S.me && !permAnswers().loc) geoQ(s => s === "granted" ? locate(true) : showLocExplain());
pushSync();loadJs("back.js").catch(()=>{});
const focus = new URLSearchParams(location.search).get("focus");
if (focus) enterFromAlert(focus);
try { const snap = store.get("sky-last-planes", null); const age=Date.now()-snap?.at;if(!DEMO&&snap?.ac?.length&&age>=0&&age<18e5){ingest(snap.ac,age/1e3,false);lastDataAt=snap.at;dataStale=true} } catch {}
load().then(()=>{tick();retryFocus()});
loadJs("ui8.js").catch(()=>{});
setTimeout(()=>loadJs("tiles.js").catch(()=>{}),4e3);
if (!navigator.connection?.saveData) (globalThis.requestIdleCallback??(f=>setTimeout(f,3000)))(()=>loadIdeas(),{timeout:4000});
setInterval(() => { if (!document.hidden && Date.now() >= nextLoadAt) load(); }, 2000);
setInterval(tick, 1000);
if(!REDUCED){let lf=0;const fr=t=>{if(t-lf>32){lf=t;moveMarkers()}requestAnimationFrame(fr)};requestAnimationFrame(fr)}
document.addEventListener("visibilitychange", () => { if (!document.hidden) { calm=Date.now()+6e4;popped.clear(); if (fails || Date.now() >= nextLoadAt) load(true); tick(); } });
