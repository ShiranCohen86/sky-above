// השמיים מעלינו - חלקים שלא צריך בפתיחה הראשונה: משוב, מה חדש, נתוני דוגמה, שיתוף, היסטוריית התראות ואלבום.
// מחרוזות שרק הקובץ הזה צריך (משוב, היסטוריה, שיתוף ואלבום), כדי שלא יכבידו על הפתיחה
if (typeof planeShape !== "function") window.planeShape = p => shapeFor(planeGroup(p)); // קובץ חדש עם app.js ישן מהמטמון, עד הרענון
Object.assign(TXT.he, { gpsAbroad: "ה-GPS מראה מקום מחוץ לישראל, וזה כנראה שיבוש. אפשר לבחור יישוב, או לאשר למטה אם באמת נמצאים שם.", gpsReal: "אני באמת שם", soundQuiet: "צליל, קול ושעות שקט", fbSent: "תודה! התגובה נשלחה.", fbFail: "לא הצלחתי לשלוח את התגובה. נסה שוב בעוד רגע.", fbMany: "שלחת הרבה תגובות. אפשר לשלוח עוד בעוד שעה.", fbShort: "כתוב קודם מה היית רוצה לשפר.", recentEmpty: "עוד לא היו התראות.", unmute: "ביטול ההשתקה של {f}", recentEmptyHow: "בהגדרות אפשר לבדוק אילו מטוסים בחרת ולמה לא הגיעה התראה.", yesterday: "אתמול", recentDemoEmpty: "בדוגמה עוד לא היו התראות. כשתופיע התראה, היא תישמר כאן רק לדוגמה.", shareCopied: "הקישור הועתק", shareNow: "בשמיים עכשיו", shareSaved: "הכרטיס נשמר כתמונה והקישור הועתק", shareDl: "הכרטיס נשמר כתמונה", shareFail: "לא הצלחתי לשתף כרגע", shareHead: "✈️ {name} בשמיים עכשיו", albumProg: "אספת {n} מתוך {total} סוגי מטוסים", albumEmpty: "האלבום עוד ריק. לחצו על מטוס במפה כדי לקבל את המדבקה הראשונה.", albumOnce: "ראית פעם אחת", albumTimes: "ראית {n} פעמים" , pushKeep: "כדי לשלוח התראות כשהאפליקציה סגורה, השרת שומר רק את המיקום האחרון המדויק (בלי היסטוריה) עד 45 יום. המנהל רואה רק עיר ואזור.", flightsHint: "תקבל התראה כשהטיסה עוברת עד 30 ק\"מ ממך, גם אם הסוג שלה לא נבחר. אפשר לכתוב מספר טיסה כמו LY315. אצל חלק מהחברות המספר ברדיו שונה מהכרטיס, אז הכי בטוח להוסיף מתוך פרטי המטוס במפה.", colorByTypeHint: "כבוי: כל המטוסים בצהוב אחד כמו ב-Flightradar, ורק מטוס נבחר בצבע אחר. דלוק: צבע שונה לכל סוג, ללימוד.", iosTip: "באייפון: כדי לקבל התראות, פתחו את האתר בספארי, לחצו על כפתור השיתוף ואז על \"הוספה למסך הבית\", ופתחו את האפליקציה משם.", voiceHint: "רק כשהאפליקציה פתוחה וקופצת התראה בתוכה. בממוזער או סגור מגיע רק push של המערכת, בלי קול ברקע. הדוגמה היא הכרזה מלאה לדוגמה. מגדל פיקוח: קול רדיו עם קשש לפני, בין כל משפט ובסיום; בלי שרת קול, קול המכשיר עם אותו קשש. הכרזת אפליקציה, לא שידור אמיתי.", helpText: "המטוסים מגיעים ממקורות ADS-B פתוחים (adsb.fi, adsb.lol ו-FlyItalyADSB) ומתעדכנים כל כמה שניות. התראה נשלחת כשהמטוס צפוי לעבור קרוב אליך במסלול הישר שלו; מטוסים בלי משדר, או שמשדרים בלי מיקום, לא יופיעו.", disclaimer: "הנתונים אינם מלאים ואינם לניווט או לבטיחות טיסה.", fbHint: "מה היית רוצה שישתנה או יתווסף? מה שכתבת מגיע רק למנהל האפליקציה ונשמר עד 180 יום. אל תכתוב פרטים אישיים.", catsWarn: "לא נבחר אף סוג מטוס — לא יגיעו התראות.", lgPlane: "מטוס", lgSel: "נבחר", lgSos: "🆘 משדר מצב חירום", noLoc: "המיקום שלך לא נקבע, אז מוצג אזור תל אביב לדוגמה.", flightsRemove: "להסיר את {f}", flightsBad: "כתוב מספר טיסה של 3 עד 8 אותיות וספרות, למשל LY315.", flightsHave: "טיסה {f} כבר ברשימה."});
Object.assign(TXT.en, { gpsAbroad: "GPS shows a place outside Israel, probably because it is disrupted. Pick a town, or confirm below if you are really there.", gpsReal: "I'm really there", soundQuiet: "Sound, voice & quiet hours", fbSent: "Thanks! Your feedback was sent.", fbFail: "I couldn't send your feedback. Try again in a moment.", fbMany: "You've sent a lot of feedback. You can send more in an hour.", fbShort: "Write what you'd like improved first.", recentEmpty: "No alerts yet.", unmute: "Unmute {f}", recentEmptyHow: "In settings you can check which planes you picked and why no alert came.", yesterday: "Yesterday", recentDemoEmpty: "No demo alerts yet. When one appears, it will be kept here for the demo only.", shareCopied: "Link copied", shareNow: "In the sky right now", shareSaved: "Card saved as an image and the link copied", shareDl: "Card saved as an image", shareFail: "Couldn't share right now", shareHead: "✈️ {name} in the sky right now", albumProg: "You collected {n} of {total} plane types", albumEmpty: "The album is empty. Tap a plane on the map to get your first sticker.", albumOnce: "Seen once", albumTimes: "Seen {n} times" , pushKeep: "To alert you while the app is closed, the server keeps only your exact last location (no history) for up to 45 days. The admin sees only a city and area.", flightsHint: "You get an alert when the flight passes within 30 km of you, even if its type isn't picked. You can type a flight number like LY315. Some airlines use a different number on the radio than on the ticket, so adding it from the plane's details on the map is safest.", colorByTypeHint: "Off: every plane is one Flightradar yellow, and only the selected plane gets a different color. On: a different color per type, for learning.", iosTip: "On iPhone: to get notifications, open the site in Safari, tap Share, then \"Add to Home Screen\", and open the app from there.", voiceHint: "Only while the app is open and an alert pops up in it. Minimized or closed, only a system push arrives — no voice in the background. The sample is a full example announcement. Tower: radio voice with squelch before, between every sentence and at the end; without a voice server, the device voice with the same squelch. App announcement, not a real transmission.", helpText: "Planes come from open ADS-B sources (adsb.fi, adsb.lol and FlyItalyADSB) and refresh every few seconds. An alert fires when a plane is predicted to pass close to you on its straight path; planes with no transponder, or broadcasting without position, will not appear.", disclaimer: "Data is incomplete and not for navigation or flight safety.", fbHint: "What would you like changed or added? Only the app's admin sees what you write, kept up to 180 days. Don't write personal details.", catsWarn: "No plane types selected — no alerts will arrive.", lgPlane: "Plane", lgSel: "Selected", lgSos: "🆘 Reporting an emergency", noLoc: "Your location is not set, so the Tel Aviv area is shown as an example.", flightsRemove: "Remove {f}", flightsBad: "Type a flight number of 3 to 8 letters and digits, like LY315.", flightsHave: "Flight {f} is already on the list."});
Object.assign(TXT.he, { pushSynced: "המיקום סונכרן להתראות סגורות · {t}", pushLocStale: "המיקום האחרון ישן ({t}). פתח כאן כדי לסנכרן.", syncNow: "עכשיו", syncMin: "לפני {n} דק׳", syncHour: "לפני {n} שע׳", syncDay: "לפני {n} ימים" });
Object.assign(TXT.en, { pushSynced: "Location synced for closed-app alerts · {t}", pushLocStale: "Your last location is old ({t}). Open the app here to sync it.", syncNow: "just now", syncMin: "{n} min ago", syncHour: "{n}h ago", syncDay: "{n}d ago" });
window.__syncLine = (el, p) => { // חיווי סנכרון מיקום להתראות סגורות (עצל, לא ב-shell)
  if (p !== "granted" || S.pushOff || !S.pushSent?.at) return;
  const ago = Date.now() - S.pushSent.at, mins = Math.round(ago / 60000);
  const when = mins < 1 ? t("syncNow") : mins < 60 ? t("syncMin", { n: mins }) : mins < 1440 ? t("syncHour", { n: Math.round(mins / 60) }) : t("syncDay", { n: Math.round(mins / 1440) });
  const off = S.me && movedKm([S.pushSent.lat, S.pushSent.lon], S.me) > .5;
  const stale = !S.meManual && (off || ago > 86400000 || (S.meAt && Date.now() - S.meAt > 86400000));
  el.textContent += " " + (stale ? t("pushLocStale", { t: when }) : t("pushSynced", { t: when }));
};
if (typeof pushStatus === "function") pushStatus();
window.__legend = function () { // מקרא: נבנה עצל, לא ב-shell
  const el = $("legend"); if (!el || typeof GROUPS === "undefined") return;
  const row = (color, name, shape = SHAPES.jet) => `<div class="lg-row"><svg class="lg-shape" viewBox="-10 -10 20 20" aria-hidden="true" style="--c:${color}">${shape}</svg>${esc(name)}</div>`;
  const shapeRow = (id, g) => row(g.color, S.lang === "en" ? g.en : g.he, shapeFor(id));
  el.innerHTML = `<h2 id="lg-h">${esc(t("legend"))}</h2>`
    + (S.colorByType ? Object.entries(GROUPS).map(([id, g]) => shapeRow(id, g)).join("") : row(PLANE_YELLOW, t("lgPlane")))
    + row(SOS_COLOR, t("lgSos")) + row(SELECTED_COLOR, t("lgSel"));
};
window.__legend();
if (typeof applyLang === "function") applyLang(); // מחרוזות עצלות (עזרה/משוב/אזהרת סוגים) מתמלאות מיד
// עיצוב האלבום וההיסטוריה: רק כשהקובץ הזה נטען, כדי שלא יכביד על הפתיחה
document.head.appendChild(Object.assign(document.createElement("style"), { textContent: ".apt{position:absolute;transform:translate(-50%,-50%);font:700 var(--fs-1) Rubik,sans-serif;color:var(--ink);background:var(--solid);border:1.5px solid var(--acc);border-radius:6px;padding:1px 5px;white-space:nowrap;box-shadow:var(--shadow)}\n:where(.chip){min-height:48px;border-radius:999px;padding:0 16px;font-weight:700;background:var(--bg);border:1.5px solid var(--line)}\n:where(.chip[aria-pressed=true]){background:var(--acc-soft);border-color:var(--acc);color:var(--acc)}\n.near-meta{font-weight:700;font-size:var(--fs-3);color:var(--muted);white-space:nowrap}\n.flight-chip{display:inline-flex;align-items:center;gap:4px;background:var(--acc-soft);border-radius:999px;padding:2px 4px 2px 12px;font-weight:700}\n.flight-chip button{min-width:48px;min-height:48px;border:0;background:none;color:inherit;font-size:var(--fs-3);cursor:pointer}\n.album-prog{font-weight:700;margin:4px 0 6px}\n.flight-chip button{min-width:48px;min-height:48px}\n.flight-chip{padding-inline:12px 2px}\n.lg-row{display:flex;align-items:center;gap:9px;font-size:var(--fs-3);font-weight:500}\n.lg-shape{width:20px;height:20px;flex:none;overflow:visible}\n.lg-shape path,.lg-shape .eng{fill:var(--c);stroke:var(--outline);stroke-width:1;stroke-linejoin:round;paint-order:stroke}\n.lg-shape .rotor{fill:none;stroke:var(--outline);stroke-width:1.3;stroke-linecap:round}\n.recent-row{width:100%;display:flex;align-items:center;gap:11px;text-align:start;background:none;border:0;border-bottom:var(--bds);border-inline-start:5px solid var(--acc);border-radius:0;padding:10px 8px;min-height:56px}\n.recent-row.sos{border-inline-start-color:var(--sos-line)}\n.album-bar{height:12px;border-radius:999px;background:var(--soft);border:var(--bd);overflow:hidden;margin-bottom:12px}\n.album-bar div{height:100%;background:var(--plane-deep)}html.dark .album-bar div{background:var(--plane)}\n.album-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(104px,1fr));gap:8px}\n.sticker{display:flex;flex-direction:column;align-items:center;gap:4px;text-align:center;background:var(--bg);border:var(--bd);border-radius:14px;padding:10px 6px}\n.sticker svg{width:42px;height:42px}\n.sticker svg path,.sticker svg .eng{fill:var(--c);stroke:var(--outline);stroke-width:.8;stroke-linejoin:round;paint-order:stroke}\n.sticker svg .rotor{fill:none;stroke:var(--outline);stroke-width:1.3;stroke-linecap:round}\n.sticker b{font-size:var(--fs-2);line-height:1.3}\n.sticker small{font-size:var(--fs-1);opacity:.75}" }));
// נטען מ-app.js דרך more() רק כשפותחים אחד מהם, כדי שהקובץ הראשי יישאר קטן. משתמש בפונקציות של app.js.
// מודל משוב אחד, נפתח מהכפתור העגול במסך הראשי וגם מההגדרות
// var ולא let/const, ומאזינים רק פעם אחת: אם loadJs ניסה שוב אחרי timeout
// והסקריפט הישן רץ באיחור, ביצוע שני לא מכפיל מאזינים ולא נופל על הכרזה כפולה.
var moreOnce = !window.__skyMore; window.__skyMore = true;
var fbReturnFocus = null, fbCloseTimer = null;
// רשימת טיסות במעקב + טופס הוספה: עצל כאן, לא ב-shell (תקציב פתיחה)
window.__drawFlights = function () {
  const box = $("flights-list"); if (!box) return;
  box.innerHTML = S.flights.map(f => `<span class="flight-chip"><bdi>${esc(f)}</bdi><button data-f="${esc(f)}" aria-label="${esc(t("flightsRemove", { f }))}">✕</button></span>`).join("")
    + S.watchHex.map(w => `<span class="flight-chip">✈ <bdi>${esc(w.n || w.h.toUpperCase())}</bdi><button data-h="${esc(w.h)}" aria-label="${esc(t("flightsRemove", { f: w.n || w.h }))}">✕</button></span>`).join("")
    // סריקה 6, 92: מטוסים שהושתקו מההתראה (24 שעות), עם ביטול השתקה
    + Object.entries(globalThis.skyMute || {}).filter(([, u]) => u > Date.now()).map(([h]) => { const n = planes.get(h) ? label(planes.get(h)) : h.toUpperCase(); return `<span class="flight-chip">🔕 <bdi>${esc(n)}</bdi><button data-um="${esc(h)}" aria-label="${esc(t("unmute", { f: n }))}">✕</button></span>`; }).join("");
  $("cats-warn").hidden = S.alerts.length > 0 || S.flights.length > 0 || S.watchHex.length > 0;
}
if (moreOnce) $("flights-list").addEventListener("click", e => {
  const um = e.target.closest("[data-um]");
  if (um) {
    const h = um.dataset.um; delete globalThis.skyMute[h];
    caches?.open("sky-recent").then(async c => { const r = await c.match("mute"), m = r ? await r.json() : {}; delete m[h]; await c.put("mute", new Response(JSON.stringify(m), { headers: { "Content-Type": "application/json" } })); }).catch(() => {});
    navigator.serviceWorker?.ready.then(r => r.pushManager.getSubscription()).then(sub => sub && pushApi() && fetch(pushApi() + "/push/mute", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ endpoint: sub.endpoint, token: pushToken(), hex: h, off: true }) })).catch(() => {});
    drawFlights(); $("flight-in").focus(); return;
  }
  const h = e.target.closest("[data-h]");
  if (h) { S.watchHex = S.watchHex.filter(w => w.h !== h.dataset.h); save(); pushSync(true); drawFlights(); drawInactive(); $("flight-in").focus(); return; }
  const b = e.target.closest("[data-f]"); if (!b) return;
  S.flights = S.flights.filter(x => x !== b.dataset.f); save(); pushSync(true); drawFlights(); drawInactive();
  $("flight-in").focus();
});
if (moreOnce) $("flight-form").addEventListener("submit", e => {
  e.preventDefault();
  const f = flightNorm($("flight-in").value), st = $("flights-status"), inp = $("flight-in");
  const bad = msg => { st.textContent = msg; inp.setAttribute("aria-invalid", "true"); inp.focus(); };
  if (!/^[A-Z0-9]{3,8}$/.test(f)) return bad(t("flightsBad"));
  if (S.flights.includes(f)) return bad(t("flightsHave", { f }));
  if (S.flights.length >= FLIGHTS_MAX) return bad(t("flightsFull", { n: FLIGHTS_MAX }));
  inp.removeAttribute("aria-invalid");
  S.flights = [...S.flights, f]; save(); pushSync(true); inp.value = "";
  st.textContent = t("watchAdded", { f }); drawFlights(); drawInactive(); tick();
});
window.__drawFlights();
// "למחוק את הנתונים שלי": גם כרטיס שימוש ישן שעוד לא נמחק מהשרת. כישלון נזרק, כדי שהמזהה לא יימחק לפני הכרטיס
async function dropCard() {
  const c = store.get("sky-card", {}) || {};
  for (const id of new Set([...(Array.isArray(c.del) ? c.del : []), ...(c.id ? [c.id] : [])])) {
    const r = await fetch((pushApi() || location.origin) + "/visit/forget", { method: "POST", body: JSON.stringify({ id }), headers: { "Content-Type": "text/plain" } });
    if (!r.ok) throw new Error(r.status);
  }
}
// בלי טקסט אין מה לשלוח, ובזמן שליחה לא שולחים שוב גם אם ממשיכים להקליד
var fbSending = false;
function fbReady() { $("fb-btn").disabled = fbSending || $("fb-text").value.trim().length < 3; }
function openFeedback(trigger) {
  clearTimeout(fbCloseTimer);
  fbReturnFocus = trigger || document.activeElement;
  fbReturnFocus?.setAttribute?.("aria-expanded", true);
  $("fb-status").textContent = "";
  fbReady(); $("feedback-modal").hidden = false;
  $("fb-text").focus();
}
function closeFeedback() {
  clearTimeout(fbCloseTimer);
  $("feedback-modal").hidden = true;
  fbReturnFocus?.setAttribute?.("aria-expanded", false);
  if (fbReturnFocus && fbReturnFocus.isConnected) fbReturnFocus.focus();
  fbReturnFocus = null;
}
// פתיחת המודל בבעלות app.js (הוא טוען את הקובץ הזה עצל); מאזין כפול כאן פתח אותו פעמיים
if (moreOnce) for (const id of ["feedback-fab", "fb-open-settings"]) $(id)?.setAttribute("aria-expanded", false);
if (moreOnce) $("fb-text").addEventListener("input", e => { fbReady(); const c = $("fb-count"); if (c) c.textContent = e.target.value.length + "/900"; });
if (moreOnce) $("fb-close").addEventListener("click", closeFeedback);
if (moreOnce) $("fb-cancel").addEventListener("click", closeFeedback);
if (moreOnce) $("feedback-modal").addEventListener("click", e => { if (e.target === e.currentTarget) closeFeedback(); });
if (moreOnce) $("feedback-modal").addEventListener("keydown", e => {
  if (e.key !== "Tab") return; // מלכודת פוקוס בתוך המודל
  const items = [...$("feedback-modal").querySelectorAll("button, textarea, input")].filter(el => !el.disabled);
  const first = items[0], last = items[items.length - 1];
  if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
});
if (moreOnce) $("fb-btn").addEventListener("click", async () => {
  const b = $("fb-btn"), el = $("fb-status"), box = $("fb-text"), raw = box.value.trim();
  if (raw.length < 3) { el.textContent = t("fbShort"); box.focus(); return; }
  const kind = document.querySelector('input[name="fb-kind"]:checked')?.value || "idea";
  const dev = (navigator.userAgentData?.platform || (/Android|iPhone|iPad|Windows|Mac|Linux/.exec(navigator.userAgent) || ["?"])[0]) + (matchMedia("(display-mode: standalone)").matches ? " app" : "");
  const text = `[${kind}] ${raw.slice(0, 900)}\n(${typeof APP_VERSION === "string" ? APP_VERSION : "?"} · ${dev})`; // גרסה ומכשיר, כדי שאפשר יהיה לשחזר
  if (fbSending) return;
  fbSending = true; b.disabled = true; el.textContent = "";
  try {
    // timeout: שליחה תקועה לא משאירה כפתור disabled לנצח (ממצא 15)
    const r = await fetch(pushApi() + "/feedback", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text, lang: S.lang }), signal: AbortSignal.timeout ? AbortSignal.timeout(10000) : undefined });
    el.textContent = r.ok ? t("fbSent") : t(r.status === 429 ? "fbMany" : "fbFail");
    if (r.ok) { box.value = ""; fbCloseTimer = setTimeout(closeFeedback, 1600); const j = await r.json().catch(() => null); if (j?.id) store.set("sky-myfb", [...store.get("sky-myfb", []).filter(x => x && x.id !== j.id), { id: j.id, at: Date.now() }].slice(-20)); } // לבדוק אחר כך אם תוקן (175)
  } catch { el.textContent = t("fbFail"); }
  finally { fbSending = false; b.disabled = false; fbReady(); }
});

var TEMPL = [["ELY", "B789"], ["ISR", "A320"], ["WZZ", "A21N"], ["UAE", "A388"], ["IAF", "F16"], ["IAF", "F35"], ["ICL", "B744"], ["DLH", "A346"], ["", "C172"], ["", "EC35"], ["RYR", "B738"], ["RCH", "C17"]];
var demo = null;
function demoData() {
  if (!demo) demo = TEMPL.map(([pre, ty], i) => { const a = i * 0.52, d = 15 + i * 6, c = ACINFO[ty].c; return { hex: ("d0000" + i.toString(16)).slice(-6), flight: pre ? pre + (100 + i * 37) : "", r: pre ? "" : "4X-C" + "ABDEFGHK"[i % 8] + "Z", t: ty, dbFlags: ["IAF", "RCH"].includes(pre) ? 1 : 0, lat: me[0] + Math.cos(a) * d / KY(), lon: me[1] + Math.sin(a) * d / KX(), track: (a * 180 / Math.PI + 180 + (i % 3 - 1) * 8) % 360, gs: c === "fighter" ? 600 : c === "small" ? 100 : c === "heli" ? 120 : 430, alt_baro: c === "small" || c === "heli" ? 1500 : 20000 + i * 1500, track_rate: (i % 3 - 1) * 0.4, seen_pos: i === 3 ? 34 : 2, rel: i === 5 ? 55 : 92, type: i === 5 ? "mlat" : "adsb_icao", ...(pre === "DLH" ? { squawk: "7700" } : {}) }; }); // מטוס אחד במצוקה, כדי לראות איך זה נראה
  for (const a of demo) { a.track = (a.track + (a.track_rate || 0) * 8 + 360) % 360; const d = a.gs * 1.852 / 3600 * 8, r = a.track * Math.PI / 180; a.lat += Math.cos(r) * d / KY(); a.lon += Math.sin(r) * d / KX(); if (Math.hypot((a.lat - me[0]) * KY(), (a.lon - me[1]) * KX()) > 95) a.track = (a.track + 180) % 360; }
  return demo;
}

// רשומות שיצאו מ-changelog.js (תקציב הטעינה הראשונה) נשמרות כאן, כדי ש"מה חדש" יציג את כל מה שהשתנה מאז הגרסה שראית.
// בכל שחרור שמוציא רשומה מ-changelog.js: להעביר אותה לכאן
window.OLD_NEWS = [{"version": "2.63.33", "date": "2027-01-02", "he": ["באנרים לא מכסים כפתורים"], "en": ["Banners clear of buttons"]},{"version": "2.63.32", "date": "2027-01-02", "he": ["בקשת מיקום לא חוזרת"], "en": ["No repeat ask"]},{"version": "2.63.31", "date": "2027-01-02", "he": ["סינון פעיל מסומן"], "en": ["Active filter marked"]},{"version": "2.63.30", "date": "2027-01-02", "he": ["התראה אומרת שזו הטיסה במעקב"], "en": ["Alerts name your flight"]},{"version": "2.63.29", "date": "2027-01-02", "he": ["פחות כלים באוסף"], "en": ["Fewer tools"]},{"version": "2.63.28", "date": "2027-01-02", "he": ["מיקום ישן מסומן"], "en": ["Old positions marked"]},{"version": "2.63.27", "date": "2027-01-02", "he": ["תקלה במקור נאמרת"], "en": ["Source outages shown"]},{"version": "2.63.26", "date": "2027-01-02", "he": ["מצב ההתראות ברור"], "en": ["Clearer alert status"]},{"version": "2.63.25", "date": "2027-01-02", "he": ["תזכורת אפשר לבטל"], "en": ["Cancel a reminder"]},{"version": "2.63.24", "date": "2027-01-02", "he": ["מונים וסיכום ברורים"], "en": ["Clearer counts"]},{"version": "2.63.23", "date": "2027-01-02", "he": ["התראה אחת לכל מעבר"], "en": ["One alert per pass"]},{"version": "2.63.22", "date": "2027-01-01", "he": ["הפעמון לא מוסתר"], "en": ["The bell is not covered"]},{"version": "2.63.21", "date": "2027-01-01", "he": ["אייקונים חדשים"], "en": ["New icons"]},{"version": "2.63.20", "date": "2027-01-01", "he": ["פחות דקות ריקות"], "en": ["Fewer empty minutes"]},{"version": "2.63.19", "date": "2027-01-01", "he": ["המטוסים חזרו למפה"], "en": ["Planes are back on the map"]},{"version": "2.63.18", "date": "2027-01-01", "he": ["בלי הקלטת מסך"], "en": ["No screen recording"]},{"version": "2.63.17", "date": "2027-01-01", "he": ["אזהרה על קודי חירום"], "en": ["Emergency code note"]},{"version": "2.63.16", "date": "2027-01-01", "he": ["מקור נתונים אחד"], "en": ["One data source"]},{"version": "2.63.15", "date": "2027-01-01", "he": ["ציורי מטוסים חדשים"], "en": ["New plane drawings"]},{"version": "2.63.14", "date": "2027-01-01", "he": ["שמות על הלוויין"], "en": ["Satellite names"]},{"version": "2.63.13", "date": "2027-01-01", "he": ["שיפור פנימי"], "en": ["Under the hood"]},{"version": "2.63.12", "date": "2027-01-01", "he": ["פחות בקשות מיקום"], "en": ["Fewer location requests"]},{"version": "2.63.11", "date": "2027-01-01", "he": ["שיפורי יציבות"], "en": ["Stability fixes"]},{"version": "2.63.10", "date": "2027-01-01", "he": ["חיפוש וסינון ברורים"], "en": ["Clearer search"]},{"version": "2.63.9", "date": "2027-01-01", "he": ["בוחרים יישוב במסך עכשיו"], "en": ["Pick a town in Now"]},{"version": "2.63.8", "date": "2026-12-31", "he": ["הודעות לא מסתירות"], "en": ["Tidier messages"]},{"version": "2.63.7", "date": "2026-12-31", "he": ["דולק, כבוי או חלקי"], "en": ["On, off or partly on"]},{"version": "2.63.6", "date": "2026-12-31", "he": ["רענון שומר את המקום במפה"], "en": ["Refresh keeps your place"]},{"version": "2.63.5", "date": "2026-12-31", "he": ["מפות רחובות ולילה חזרו"], "en": ["Street and night maps"]},{"version": "2.63.4", "date": "2026-12-31", "he": ["מפות קטנות לא נשארות ריקות"], "en": ["Small maps never stay blank"]},{"version": "2.63.3", "date": "2026-12-31", "he": ["תמונות עם קישור לצלם"], "en": ["Photos link to their page"]},{"version": "2.63.2", "date": "2026-12-31", "he": ["לוויין נשאר בלי תוויות"], "en": ["Satellite fix"]},{"version": "2.63.1", "date": "2026-12-31", "he": ["מפות Esri מורשות עם מפתח, וגיבוי OpenStreetMap"], "en": ["Licensed Esri maps with a key, OpenStreetMap fallback"]},{"version": "2.63.0", "date": "2026-12-31", "he": ["חיפוש יישוב לפי שם"], "en": ["Find your town by name"]},{"version": "2.62.2", "date": "2026-12-31", "he": ["עמוד המקורות נפתח גם בלי אינטרנט"], "en": ["The sources page opens offline too"]},{"version": "2.62.1", "date": "2026-12-31", "he": ["העיצוב החדש גם בעמודי המידע"], "en": ["The new design on the info pages too"]},{"version": "2.62.0", "date": "2026-12-31", "he": ["עיצוב חדש לכל האפליקציה"], "en": ["A new design for the whole app"]},{"version": "2.61.6", "date": "2026-12-31", "he": ["תוויות המטוסים לא מכסות מטוסים אחרים"], "en": ["Plane labels no longer cover other planes"]},{"version": "2.61.5", "date": "2026-12-31", "he": ["המפה ממשיכה גם כשהשעון משתנה"], "en": ["The map keeps going if the clock changes"]},{"version": "2.61.4", "date": "2026-12-31", "he": ["התראה אחת כשהחיבור חוזר"], "en": ["One alert when back online"]},{"version": "2.61.3", "date": "2026-12-31", "he": ["מחיקת נתונים בטוחה יותר"], "en": ["Safer data deletion"]},{"version": "2.61.2", "date": "2026-12-31", "he": ["התראה אחת בכניסה, במקום הרבה"], "en": ["One alert on opening, not many"]},{"version": "2.61.1", "date": "2026-12-31", "he": ["מחיקת הנתונים חלה גם על לשונית נוספת פתוחה"], "en": ["Deleting your data also clears other open tabs"]},{"version": "2.61.0", "date": "2026-12-31", "he": ["אפשר להמשיך בלי מיקום"], "en": ["Setup goes on without a location"]},{"version": "2.60.2", "date": "2026-12-31", "he": ["כפתור החיפוש מתחלף מיד עם השפה"], "en": ["The search button now follows the language at once"]},{"version": "2.60.1", "date": "2026-12-31", "he": ["נוספה כתובת מייל בדף הפרטיות"], "en": ["The privacy page now has an email address"]},{"version": "2.60.0", "date": "2026-12-30", "he": ["השובל מתחיל מפתיחת האפליקציה, המפה הטופוגרפית הוסרה, מפת הרחובות הוחלפה, ונוסף ״יעד לא ידוע״"], "en": ["Trails start when you open the app, the topographic map is gone, the street map is new, and “Destination unknown” was added"]},{"version": "2.59.0", "date": "2026-12-30", "he": ["דף פרטיות קצר וברור, דף מקורות, וכרטיס השימוש האישי הוסר ונמחק"], "en": ["A short, clear privacy page, a sources page, and the personal usage card is gone and deleted"]},{"version": "2.58.0", "date": "2026-12-30", "he": ["המנהל רואה רק עיר ואזור, ומטוסים לא נעלמים כשמקור נופל"], "en": ["Admin sees only city and area; planes stay when a source fails"]},{"version": "2.57.0", "date": "2026-12-30", "he": ["כרטיס התראה קריא, ואין התראה על מטוס שנוחת לפניך"], "en": ["Readable alert card; no alert for a plane that lands first"]},{"version": "2.56.4", "date": "2026-12-29", "he": ["שיפורים"], "en": ["Improvements"]},{"version": "2.56.2", "date": "2026-12-28", "he": ["המפה חזרה: אריחים נטענים שוב"], "en": ["The map is back: tiles load again"]},{"version": "2.56.1", "date": "2026-12-28", "he": ["הגדרות קומפקטיות"], "en": ["Compact settings"]},{"version": "2.56.0", "date": "2026-12-27", "he": ["עברית מהביקור הראשון, בלי התראה כפולה, ראיתי/לא ראיתי"], "en": ["Hebrew first visit, no duplicate alerts, saw/missed"]},{"version": "2.55.11", "date": "2026-12-27", "he": ["אין חיבור עם סיבה"], "en": ["No-connection reason"]},{"version": "2.55.10", "date": "2026-12-27", "he": ["📍 מיקום מסונכרן מיד"], "en": ["📍 Location syncs instantly"]},{"version": "2.55.9", "date": "2026-12-27", "he": ["🔔 בלי מכסת התראות יומית"], "en": ["🔔 No daily alert cap"]},{"version": "2.55.8", "date": "2026-12-25", "he": ["🔒 פרטיות בהקלטות שימוש"], "en": ["🔒 Recording privacy"]},{"version": "2.55.7", "date": "2026-12-25", "he": ["✈️ אייקון בהתראות"], "en": ["✈️ Alert icon"]},{"version": "2.55.6", "date": "2026-12-25", "he": ["✈️ אייקון חדש"], "en": ["✈️ New icon"]},{"version": "2.55.5", "date": "2026-12-25", "he": ["✈️ אייקון חדש"], "en": ["✈️ New icon"]},{"version": "2.55.4", "date": "2026-12-25", "he": ["✈️ לוגו חדש: צללית מטוס"], "en": ["✈️ New logo: plane silhouette"]},{"version": "2.55.3", "date": "2026-12-25", "he": ["📡 התראות לשעון"], "en": ["📡 Watch alerts"]},{"version": "2.55.2", "date": "2026-12-25", "he": ["🔔 התראות קופצות גם במזעור/סגירה"], "en": ["🔔 Alerts pop when minimized/closed"]},{"version": "2.55.1", "date": "2026-12-25", "he": ["✈️ צבע המטוסים בהיר שוב"], "en": ["✈️ Bright plane color is back"]},{"version": "2.55.0", "date": "2026-12-24", "he": ["🎨 הגדרות וגלו מסודרים"], "en": ["🎨 Tidier Settings & Discover"]},{"version": "2.54.2", "date": "2026-12-24", "he": ["🎨 טיפוגרפיה וצבעים אחידים"], "en": ["🎨 Unified type & colors"]},{"version": "2.54.1", "date": "2026-12-24", "he": ["🎨 נגישות"], "en": ["🎨 Clarity"]},{"version": "2.54.0", "date": "2026-12-24", "he": ["🎨 עיצוב: הכי קרוב, התראות, כרטיס מטוס"], "en": ["🎨 Closest, Alerts, plane card"]},{"version": "2.53.3", "date": "2026-12-24", "he": ["פרטיות"], "en": ["Privacy"]},{"version": "2.53.2", "date": "2026-12-24", "he": ["תיקון"], "en": ["Fix"]},{"version": "2.53.1", "date": "2026-12-24", "he": ["תיקון"], "en": ["Fix"]},{"version": "2.53.0", "date": "2026-12-24", "he": ["🎨 עיצוב"], "en": ["🎨 Design"]},{"version": "2.52.2", "date": "2026-12-24", "he": ["🖱️ Clarity כבוי"], "en": ["🖱️ Clarity off"]},{"version": "2.52.1", "date": "2026-12-24", "he": ["🌫️ איכות אוויר"], "en": ["🌫️ Air quality"]},{"version": "2.52.0", "date": "2026-12-24", "he": ["🧭 צא עכשיו או חכה (לוח שמיים)"], "en": ["🧭 Go out now or wait (sky board)"]},{"version": "2.51.5", "date": "2026-12-24", "he": ["שעת זהב"], "en": ["Golden hour"]},{"version": "2.51.4", "date": "2026-12-23", "he": ["תיקון מפתח מקור מטוסים"], "en": ["Plane source key fix"]},{"version": "2.51.3", "date": "2026-12-23", "he": ["תיקון מקור מטוסים"], "en": ["Plane source fix"]},{"version": "2.51.2", "date": "2026-12-23", "he": ["Sentry"], "en": ["Sentry"]},{"version": "2.51.1", "date": "2026-12-23", "he": ["תנועה חלקה"], "en": ["Smoother motion"]},{"version": "2.51.0", "date": "2026-12-23", "he": ["📡 מקור נוסף"], "en": ["📡 Extra source"]},{"version": "2.50.0", "date": "2026-12-23", "he": ["⏳ תזכורת"], "en": ["⏳ Reminder"]},{"version": "2.49.6", "date": "2026-12-23", "he": ["🔊 קול מדויק"], "en": ["🔊 Live voice"]},{"version": "2.49.5", "date": "2026-12-23", "he": ["🔔 התראה בזמן"], "en": ["🔔 Live alert"]},{"version": "2.49.4", "date": "2026-12-23", "he": ["🔗 קישור למטוס"], "en": ["🔗 Plane link"]},{"version": "2.49.3", "date": "2026-12-23", "he": ["🔙 חזור סוגר חלון"], "en": ["🔙 Better Back"]},{"version": "2.49.2", "date": "2026-12-23", "he": ["🔔 התראות לא נחבאות"], "en": ["🔔 Alerts shown"]},{"version": "2.49.1", "date": "2026-12-23", "he": ["🖱️ גרירה חלקה בעכבר"], "en": ["🖱️ Smoother drags"]},{"version": "2.49.0", "date": "2026-12-23", "he": ["🛠 שיפורים"], "en": ["🛠 Improvements"]},{"version": "2.48.9", "date": "2026-12-23", "he": ["🔔 התראה לא הולכת לאיבוד"], "en": ["🔔 Alerts never get lost"]},{"version": "2.48.7", "date": "2026-12-23", "he": ["🚁 כל מטוס צבאי בציור הנכון"], "en": ["🚁 Correct military plane icons"]},{"version": "2.48.6", "date": "2026-12-23", "he": ["🖱️ התפריטים וההתראות שוב מגיבים לעכבר"], "en": ["🖱️ Mouse clicks work again"]},{"version": "2.48.5", "date": "2026-12-22", "he": ["♿ נגישות וסידורים קטנים במסך"], "en": ["♿ Accessibility and small screen tidy-ups"]},{"version": "2.48.4", "date": "2026-12-22", "he": ["📡 קצב עדכון חכם לפי השמיים"], "en": ["📡 Smarter update pace"]},{"version": "2.48.3", "date": "2026-12-22", "he": ["🔒 מצב השירות בלי לחשוף מספרים החוצה"], "en": ["🔒 Service status without exposing internals"]},{"version": "2.48.2", "date": "2026-12-22", "he": ["⚡ פתיחה מהירה: מפה מקומית ומטוסים בלי לחכות"], "en": ["⚡ Faster open: local map library, planes without waiting"]},{"version": "2.48.1", "date": "2026-12-22", "he": ["🔔 התראות לא מסתירות חלונות, וגלו נסגר במעבר מסך"], "en": ["🔔 Alerts no longer cover windows; Discover closes on navigation"]},{"version": "2.48.0", "date": "2026-12-22", "he": ["👆 מגע מלא: גרירת מקומות, כיווץ גיליונות והחלקת התראות"], "en": ["👆 Full touch: drag places, collapse sheets, swipe alerts"]},{"version": "2.47.1", "date": "2026-12-22", "he": ["🛠 נתונים טריים ומסך מסודר"], "en": ["🛠 Fresh data and a tidier screen"]},{"version": "2.47.0", "date": "2026-12-22", "he": ["✨ מסך גלו ומפה נקייה"], "en": ["✨ Discover and a cleaner map"]},{"version": "2.46.1", "date": "2026-12-22", "he": ["🛠 פחות התראות שווא"], "en": ["🛠 Fewer false alerts"]},{"version": "2.46.0", "date": "2026-12-22", "he": ["🎉 20 רעיונות חדשים"], "en": ["🎉 20 new ideas"]},{"version": "2.45.0", "date": "2026-12-22", "he": ["🗺️ מפה מהירה יותר"], "en": ["🗺️ Faster map"]},{"version": "2.44.2", "date": "2026-12-22", "he": ["📡 נתונים חוזרים גם עם כמה מקומות"], "en": ["📡 Data stays with several places"]},{"version": "2.44.1", "date": "2026-12-22", "he": ["🌗 דף פרטיות כהה, מסך יציב"], "en": ["🌗 Dark privacy page, steady top"]},{"version": "2.44.0", "date": "2026-12-22", "he": ["🔔 התראות מדויקות ונגישות יותר"], "en": ["🔔 More accurate, accessible alerts"]},{"version": "2.43.0", "date": "2026-12-22", "he": ["🛠 תיקונים: התראות, לילה וקבוצות"], "en": ["🛠 Fixes: alerts, night and groups"]},{"version": "2.41.0", "date": "2026-12-21", "he": ["🎯 נחש לאן, אתגר חברים ורגעים מעליי"], "en": ["🎯 Guess where, friends challenge, moments above me"]},{"version": "2.40.0", "date": "2026-12-21", "he": ["🌗 מצב כהה, השתקה מההתראה והתראת המראה"], "en": ["🌗 Dark mode, mute from alert, takeoff alert"]},{"version": "2.39.7", "date": "2026-12-22", "he": ["♿ נגישות וחיפוש בעברית"], "en": ["♿ Accessibility and Hebrew search"]},{"version": "2.39.3", "date": "2026-12-21", "he": ["🛟 הצלת חיבור בתקציב"], "en": ["🛟 Budgeted connection rescue"]},{"version": "2.39.2", "date": "2026-12-21", "he": ["🎙 קול עברית/ערבית"], "en": ["🎙 Hebrew/Arabic voice"]},{"version": "2.39.1", "date": "2026-12-20", "he": ["🎙 קול עברי תמיד"], "en": ["🎙 Hebrew voice always"]},{"version": "2.39.0", "date": "2026-12-20", "he": ["🧭 כיול מצפן"], "en": ["🧭 Compass calibration"]},{"version": "2.38.0", "date": "2026-12-20", "he": ["📸 לוח שמיים ויומן"], "en": ["📸 Sky board & calendar"]},{"version": "2.37.1", "date": "2026-12-20", "he": ["🇮🇱 עברית עובדת תמיד"], "en": ["🇮🇱 Hebrew always works"]},{"version": "2.37.0", "date": "2026-12-20", "he": ["🪟 חלון, כיתה והתראות"], "en": ["🪟 Window, class & alerts"]},{"version": "2.36.0", "date": "2026-12-20", "he": ["🗣️ קול בצרפתית/רוסית/ערבית"], "en": ["🗣️ French/Russian/Arabic voice"]},{"version": "2.35.0", "date": "2026-12-20", "he": ["🎯 מעליי, שעות מקום, אבחון וסימולטור"], "en": ["🎯 Overhead, place hours, diagnosis, simulator"]},{"version": "2.34.1", "date": "2026-12-20", "he": ["📻 קול מגדל אמיתי"], "en": ["📻 Real tower radio"]},{"version": "2.34.0", "date": "2026-12-20", "he": ["🌙 שעות שקט לבחירה, ומצוקה עוברת גם בהן"], "en": ["🌙 Pick your quiet hours; emergencies still get through"]},{"version": "2.33.0", "date": "2026-12-20", "he": ["♿ קריא ונגיש יותר, ותיקונים"], "en": ["♿ Easier to read, plus fixes"]},{"version": "2.32.0", "date": "2026-12-20", "he": ["🔙 חזור סוגר חלונות, ותיקונים"], "en": ["🔙 Back closes windows, plus fixes"]},{"version": "2.31.3", "date": "2026-12-20", "he": ["🔔 התראות מסך סגור מתאוששות לבד"], "en": ["🔔 Closed-screen alerts recover alone"]},{"version": "2.31.2", "date": "2026-12-20", "he": ["🔔 התראות \"בקרוב\" כבר לא נדחות"], "en": ["🔔 \"Coming soon\" alerts no longer rejected"]},{"version": "2.31.1", "date": "2026-12-20", "he": ["🔒 מחיקת נתונים מוחקת הכול מהמכשיר"], "en": ["🔒 Delete-my-data wipes the device"]},{"version": "2.31.0", "date": "2026-12-20", "he": ["🧪 פתיחת האפליקציה נבדקת באמת לפני כל שחרור חדש"], "en": ["🧪 Real boot check before every single release"]},{"version": "2.30.9", "date": "2026-12-20", "he": ["🔄 עדכון בטוח: גרסה חדשה בלי לאבד פתיחה בלי רשת"], "en": ["🔄 Safer updates: new version, offline open kept"]},{"version": "2.30.8", "date": "2026-12-20", "he": ["🛡 שחזור גיבוי בטוח: מפתחות נבדקים לפני דריסה"], "en": ["🛡 Safer backup restore: keys checked before overwrite"]},{"version": "2.30.7", "date": "2026-12-20", "he": ["🔔 באנרי התראה מתחת למונה, לפני כפתורי המפה"], "en": ["🔔 Alert banners below the counter, clear of map buttons"]},{"version": "2.30.6", "date": "2026-12-20", "he": ["📻 קשש רדיו לפני ואחרי הכרזת מגדל פיקוח, ואזהרה כנה כשאין קול בשפה במכשיר"], "en": ["📻 Radio squelch before and after Tower announcements, and an honest warning when no voice for your language is installed"]},{"version": "2.30.5", "date": "2026-12-20", "he": ["🆘 מטוס במצוקה מתריע גם אחרי התראה רגילה"], "en": ["🆘 Emergency plane alerts even after a regular alert"]},{"version": "2.30.4", "date": "2026-12-20", "he": ["🎙 קול מחדש: מלל מלא עם טיסה ומסלול, מעבר סגנון לא משתיק"], "en": ["🎙 Voice rebuilt: full flight + route announcement, style switch never silences"]},{"version": "2.30.3", "date": "2026-12-20", "he": ["🛡 פחות התראות שווא: קפיצת מיקום לא מתריעה"], "en": ["🛡 Fewer false alerts: position jumps don't alert"]},{"version": "2.30.2", "date": "2026-12-20", "he": ["🎙 קול רגיל כבר לא שותק בדוגמה, מגדל פיקוח רך וברור יותר"], "en": ["🎙 Normal voice sample no longer silent, softer clearer Tower voice"]},{"version": "2.30.1", "date": "2026-12-20", "he": ["📡 סריקת התראות כל דקה בכל אזור, בלי לשרוף את מכסת נתוני הטיסות היומית"], "en": ["📡 Alerts scan every area every minute, without burning the daily flight-data quota"]},{"version": "2.30.0", "date": "2026-12-20", "he": ["🔔 התראות אמינות יותר: לא נדחות בשקט"], "en": ["🔔 More reliable alerts: no silent rejections"]},{"version": "2.29.0", "date": "2026-12-20", "he": ["📍 כמה מיקומים במקביל: חי ועד 3 מקומות מופעלים, שם המקום בכל התראה"], "en": ["📍 Several locations at once: live plus up to 3 enabled places, named in every alert"]},{"version": "2.28.0", "date": "2026-12-20", "he": ["🧭 מצפן מלא \"הסתכל כאן\" לפי כיוון הטלפון"], "en": ["🧭 Full \"Look here\" compass"]},{"version": "2.27.0", "date": "2026-12-20", "he": ["📤 כרטיס מטוס לשיתוף לוואטסאפ"], "en": ["📤 Shareable plane card for WhatsApp"]},{"version": "2.26.1", "date": "2026-12-19", "he": ["🎙 תוקן קול ההתראה: רגיל כבר לא שותק, מגדל פיקוח שונה במובהק (טון נמוך, קליק חזק)"], "en": ["🎙 Alert voice fixed: Normal no longer silent, Tower clearly distinct (low pitch, stronger click)"]},{"version": "2.26.0", "date": "2026-12-19", "he": ["🔎 חיפוש חי על המפה: מספר טיסה, חברת תעופה, רישום או דגם"], "en": ["🔎 Live search on the map: flight number, airline, registration or model"]},{"version": "2.25.0", "date": "2026-12-19", "he": ["🎙 קול מגדל פיקוח בהגדרות התראות: קול גברי אם זמין במכשיר, טון נמוך וקליק רדיו, עם דוגמה"], "en": ["🎙 Tower-control voice in alert settings: male device voice if available, low pitch, radio click, with a sample"]},{"version": "2.24.0", "date": "2026-12-19", "he": ["🧒 מרכז ילדים חדש על המפה: מצב ילדים, חידון, אלבום, דרכון ואתגר יומי במקום אחד"], "en": ["🧒 New Kids center on the map: kid mode, quiz, album, passport and daily challenge in one place"]},{"version": "2.23.0", "date": "2026-12-19", "he": ["✈ כרטיס מטוס חדש ונקי: מסלול, איפה בשמיים והנתונים החשובים קודם, בלי גלילה"], "en": ["✈ New clean plane card: route, where in the sky and key numbers first, no scrolling"]},{"version": "2.22.4", "date": "2026-12-19", "he": ["🔔 אישור ירוק עדין בלחיצת \"התראה\", צליל נפסק מיד", "✨ התראות עדינות, בלי להזיז כפתורים"], "en": ["🔔 Gentle green Alert confirmation, sound stops at once", "✨ Gentle alerts, no shifting"]},{"version": "2.22.3", "date": "2026-12-19", "he": ["🔔 כל ההתראות למעלה ובולטות בצבע לפי סוג, והצליל נפסק מיד כשמטפלים בהתראה"], "en": ["🔔 All alerts up top in bold severity colors, and the sound stops the moment you handle an alert"]},{"version": "2.22.2", "date": "2026-12-19", "he": ["🧭 Escape סוגר רק את החלון העליון, פוקוס חוזר נכון, חידון גם בדמו"], "en": ["🧭 Escape closes only the top window, focus returns right, quiz in demo too"]},{"version": "2.22.1", "date": "2026-12-19", "he": ["📍 לחיצה שנייה על \"במרכז\" מחזירה את המפה למיקום שלך"], "en": ["📍 Tapping Center again returns the map to your location"]},{"version": "2.22.0", "date": "2026-12-19", "he": ["👋 פתיחה בדקה: המטוס הראשון, מיקום והתראות עם הסבר — ולא שואלים שוב"], "en": ["👋 One-minute start: your first plane, location and alerts explained — never asked twice"]},{"version": "2.21.2", "date": "2026-12-19", "he": ["📡 פחות \"אין חיבור\": מתחבר מחדש בשקט והמטוסים נשארים"], "en": ["📡 Fewer \"no connection\" moments: quiet reconnect, planes stay"]},{"version": "2.21.1", "date": "2026-12-19", "he": ["🔔 התראות בעברית מימין לשמאל, עם צללית כלי הטיס"], "en": ["🔔 Hebrew alerts right-to-left, with an aircraft silhouette"]},{"version": "2.21.0", "date": "2026-12-19", "he": ["🔒 פרטיות: רק מיקום אחרון מדויק, בלי היסטוריה"], "en": ["🔒 Privacy: exact last location only, no history"]},{"version": "2.18.3", "date": "2026-12-19", "he": ["👆 לחיצה חוזרת על כפתור או טאב סוגרת וחוזרת למפה"], "en": ["👆 Tap a button or tab again to close it and return to the map"]},{"version": "2.17.2", "date": "2026-12-19", "he": ["התראה בזמן על מטוס שכבר קרוב, לפי הזמן שבחרת מראש, בלי רטט כפול, ומטוס אחד נספר פעם אחת במכסה"], "en": ["On-time alerts for a plane that's already close, at the lead time you picked, no double buzz, and one plane counts once toward the daily limit"]},{"version": "2.17.1", "date": "2026-12-19", "he": ["נתוני הטיסות עברו לשרת של האפליקציה עצמה - מהיר ואמין יותר, כולל קצב הסיבוב של המטוס"], "en": ["Flight data now comes from the app's own server - faster and more reliable, including each plane's turn rate"]},{"version": "2.17.0", "date": "2026-12-19", "he": ["שורת כפתורים ב\"הכי קרוב\", פס לטיסה שאוספים, שיתוף האפליקציה וכיול מצלמה"], "en": ["A button row in Closest, a pickup strip, share the app and camera calibration"]},{"version": "2.16.5", "date": "2026-12-19", "he": ["התראות שמתקנות את עצמן"], "en": ["Self-healing alerts"]},{"version": "2.16.4", "date": "2026-12-19", "he": ["חיזוי המסלול מתעקם עם פניית המטוס"], "en": ["Predicted path now bends with the plane's turn"]},{"version": "2.16.3", "date": "2026-12-19", "he": ["חידון מגוון"], "en": ["Varied quiz"]},{"version": "2.16.2", "date": "2026-12-19", "he": ["התראות ב-3 דקות, דקה, ומעליך"], "en": ["Alerts at 3 min, 1 min, overhead"]},{"version": "2.16.1", "date": "2026-12-19", "he": ["הגדרות מתקפלות"], "en": ["Settings in collapsible sections"]},{"version": "2.16.0", "date": "2026-12-19", "he": ["🔊 \"מה רועש עכשיו?\", 📷 מצב מצלמה ו-🛫 מי ימריא מעליי", "🛬 אוספים מהשדה: פוש לפני הנחיתה וכשנחתה", "🏆 שיאי השבוע, 🏅 אתגר יומי לילדים ו-🚒 טיסות מיוחדות"], "en": ["🔊 \"What's that noise?\", 📷 camera mode and 🛫 who takes off over me", "🛬 Airport pickup: a push before landing and when it lands", "🏆 Weekly records, 🏅 a daily kids' challenge and 🚒 special flights"]},{"version": "2.15.2", "date": "2026-12-19", "he": ["התראה אמיתית מגיעה גם כהתראת מכשיר כשהאפליקציה פתוחה, לא רק כבאנר"], "en": ["A real alert now also arrives as a device notification while the app is open, not only as a banner"]},{"version": "2.15.1", "date": "2026-12-19", "he": ["התאוששות עצמית מתקלות טעינה/עדכון, ומצב טעינה/חיבור כן עם \"נסה שוב\""], "en": ["Self-recovery from loading/update hiccups, honest loading/offline state with \"Try again\""]},{"version": "2.15.0", "date": "2026-12-19", "he": ["🧒 מצב ילדים, 🎯 חידון \"נחש את המטוס\" ו-🛂 דרכון דגלים", "🛬 התראות \"נוחת בקרוב\", \"ממריא\" ו-🦄 \"אורח נדיר\"", "👀 \"אראה אותו?\", מסלול פעיל בנתב\"ג, מקומות שמורים ו-🌙 סיכום ערב"], "en": ["🧒 Kid mode, 🎯 \"Guess the plane\" quiz and a 🛂 flag passport", "🛬 \"Landing soon\", \"Taking off\" and 🦄 \"Rare visitor\" alerts", "👀 \"Will I see it?\", Ben Gurion's active runway, saved places and a 🌙 evening summary"]},{"version": "2.14.3", "date": "2026-12-19", "he": ["תוקן: האפליקציה נתקעה על \"טוען\" אחרי העדכון הקודם"], "en": ["Fixed: the app got stuck on \"Loading\" after the previous update"]},{"version": "2.14.2", "date": "2026-12-19", "he": ["כפתור היציאה ממצב הדגמה גדול יותר, וההגדרות לא מאבדות פוקוס"], "en": ["The demo exit button is bigger, and settings no longer lose focus"]},{"version": "2.14.1", "date": "2026-12-19", "he": ["הוסר מקור נתונים שנסגר, אז הודעת \"חלק מהמקורות לא עונים\" לא תופיע קבוע"], "en": ["Removed a data source that shut down, so the \"some sources are not answering\" note no longer shows permanently"]},{"version": "2.14.0", "date": "2026-12-19", "he": ["🆘 מטוס במצב חירום מתריע פעם אחת, אחרי שני דיווחים", "📒 האלבום בעברית וגם מרשימת \"הכי קרוב\"", "האפליקציה מהירה וחסכונית יותר בסוללה, ועובדת גם בלי רשת"], "en": ["🆘 An emergency plane alerts once, after two reports", "📒 The album is also in the Closest list", "The app is faster, easier on the battery and works offline"]}];
if (typeof CHANGELOG !== "undefined") for (const e of window.OLD_NEWS) if (!CHANGELOG.some(x => x.version === e.version)) CHANGELOG.push(e);
var newDesign = () => { try { return localStorage.getItem("sky-design") !== "old"; } catch { return true; } };
function showWhatsNew() {
  if (DEMO || typeof APP_VERSION === "undefined") return;
  if (newDesign()) return; // בעיצוב החדש "מה חדש" יושב בהגדרות ולא קופץ (less.js)
  const seen = store.get("sky-seen-version", null);
  // משתמש חדש (גם אחרי טעינה מחדש של עדכון, כשכבר נשמרו לו הגדרות): לא מציקים עם כל ההיסטוריה (2.47, תיקון 4)
  if (seen == null || $("welcome") && !$("welcome").hidden) { if (seen == null) store.set("sky-seen-version", APP_VERSION); return; }
  const entries = whatsNewEntries(seen);
  if (!entries.length) return;
  // סיכום אחד מאז הביקור הקודם (174): כל החידושים ברשימה אחת, בלי כפילויות ובלי כותרת לכל גרסה
  const he = S.lang !== "en", items = [...new Set(entries.flatMap(e => e[S.lang] || e.he))], MAX = 8;
  const last = store.get("sky-last-visit", 0), days = last ? Math.round((Date.now() - last) / 864e5) : 0;
  const head = entries.length === 1 ? `${entries[0].version} · ${entries[0].date}`
    : (he ? `${entries.length} עדכונים` : `${entries.length} updates`) + (days >= 1 ? (he ? ` מאז הביקור הקודם, לפני ${days === 1 ? "יום" : days + " ימים"}` : ` since your last visit ${days === 1 ? "a day" : days + " days"} ago`) : (he ? " מאז הביקור הקודם" : " since your last visit"));
  $("whatsnew-body").innerHTML = `<p class="ver">${esc(head)}</p><ul>${items.slice(0, MAX).map(i => `<li>${esc(i)}</li>`).join("")}</ul>`
    + (items.length > MAX ? `<p class="hint">${esc(he ? `ועוד ${items.length - MAX} שינויים` : `and ${items.length - MAX} more changes`)}</p>` : "");
  $("whatsnew").hidden = false;
  $("whatsnew-ok").focus();
}
if (moreOnce) $("whatsnew-ok").addEventListener("click", () => {
  stopAlertSound(); // אישור = טיפול: צליל נפסק מיד
  $("whatsnew").hidden = true;
  store.set("sky-seen-version", APP_VERSION); // נשמר רק אחרי סגירה
  $("count").focus(); // פוקוס חוזר למפה, לא ל-body
});

function shareText(p) {
  const r = globalThis.ROUTE_OUT ? EXTRA.get(p.hex)?.route : null, pl = a => a?.city || a?.name || a?.iata || "", n = x => Math.round(x).toLocaleString("en-US"), name = label(p, 1);
  return [t("shareHead", { name }), typeName(p) + (p.call && p.call !== name ? " · " + p.call : ""),
    r && pl(r.from) && pl(r.to) ? t("pnRoute", { a: pl(r.from), b: pl(r.to) }) : "",
    Number.isFinite(p.km) ? t("pnDist", { km: p.km.toFixed(1) }) : "",
    p.altM > 0 && p.gsKnown ? t("pnAlt", { m: n(p.altM), kmh: n(p.kmh) }) : ""].filter(Boolean).map(dirLine).join("\n");
}
// כרטיס שיתוף כתמונה (2.27.0): canvas נקי ל-WhatsApp/Web Share. כל הקוד כאן עצל,
// תמיד צללית ולא צילום
// לא ב-shell. שמות חברה/דגם/טיסה תמיד באנגלית; כיוון הטקסט לפי שפת הממשק.
function shareCardData(p) {
  const r = globalThis.ROUTE_OUT ? EXTRA.get(p.hex)?.route : null; // ROUTE_OUT: ראו lib/licensed.mjs
  const place = a => a ? { code: a.iata || a.icao || "", city: [a.city || a.name, a.country].filter(Boolean).join(", ") } : null;
  const from = place(r?.from), to = place(r?.to);
  let pct = null;
  if (r?.from?.lat != null && r?.to?.lat != null && Number.isFinite(p.lat))
    pct = routeProgress([r.from.lat, r.from.lon], [r.to.lat, r.to.lon], [p.lat, p.lon], p.kmh).pct;
  const n = v => Math.round(v).toLocaleString("en-US");
  const shape = [...(p.info ? planeShape(p) : SHAPES.jet).matchAll(/ d="([^"]+)"/g)].map(m => m[1]); // כל חלק מצויר לבד, לפי הסדר: הגוף מכסה את קו המתאר של המנועים
  return {
    lang: S.lang, name: label(p, 1),
    sub: [typeName(p), p.call, p.reg].filter((v, i, a) => v && v !== label(p, 1) && a.indexOf(v) === i).join(" · "),
    sos: p.sos ? t("sos_" + p.sos) : "",
    route: from && to && (from.code || from.city) && (to.code || to.city) ? { from, to, pct } : null,
    stats: [
      { label: t("dist"), value: Number.isFinite(p.km) ? p.km.toFixed(1) + " " + t("km") : "—" },
      { label: t("alt"), value: p.altM > 0 ? n(p.altM) + " " + t("m") : "—" },
      { label: t("speed"), value: p.gsKnown ? n(p.kmh) + " " + t("kmh") : "—" }
    ],
    app: t("title"), now: t("shareNow"), shape
  };
}
function drawShareCard(d) {
  const W = 1080, H = d.route ? 1280 : 1140, rtl = d.lang === "he", pad = 64;
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  const g = c.getContext("2d");
  const ink = "#12304f", muted = "#4b6279", acc = "#0f62c4", line = "#dde2e6", plane = "#ffc629"; // הצבעים של design.css
  const startX = rtl ? W - pad : pad, endX = rtl ? pad : W - pad;
  const font = (size, weight = 400) => { g.font = `${weight} ${size}px Rubik, "Segoe UI", Arial, sans-serif`; };
  const fit = (text, maxW, size, weight) => { // מקטין גופן עד שהטקסט נכנס, לא חותך
    let s = size; font(s, weight);
    while (s > 20 && g.measureText(text).width > maxW) { s -= 4; font(s, weight); }
    return s;
  };
  const rr = (x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
  g.fillStyle = "#ffffff"; g.fillRect(0, 0, W, H);
  // באנר עליון: שמיים + צללית צהובה אחת
  const bh = 460;
  const gr = g.createLinearGradient(0, 0, 0, bh);
  gr.addColorStop(0, acc); gr.addColorStop(1, "#8cc4ff");
  g.fillStyle = gr; g.fillRect(0, 0, W, bh);
  g.strokeStyle = "rgba(255,255,255,.75)"; g.lineWidth = 5; g.setLineDash([16, 14]);
  g.beginPath(); g.moveTo(rtl ? W - 120 : 120, bh - 40);
  g.quadraticCurveTo(W / 2, bh - 190, rtl ? 240 : W - 240, 120); g.stroke(); g.setLineDash([]);
  if (d.shape) {
    g.save(); g.translate(rtl ? 240 : W - 240, 150); g.rotate(rtl ? -0.7 : 0.7); g.scale(13, 13);
    g.fillStyle = plane; g.strokeStyle = ink; g.lineWidth = 0.38;
    for (const x of d.shape) { const path = new Path2D(x); g.fill(path); g.stroke(path); } g.restore();
  }
  g.direction = rtl ? "rtl" : "ltr"; g.textAlign = rtl ? "right" : "left";
  let y = bh + 78;
  g.fillStyle = d.sos ? "#b91c1c" : acc; fit(d.sos || ("✈ " + d.now), W - 2 * pad, 36, 700);
  g.fillText(d.sos || ("✈ " + d.now), startX, y); y += 92;
  g.fillStyle = ink; fit(d.name, W - 2 * pad, 82, 800); g.fillText(d.name, startX, y); y += 62;
  g.fillStyle = muted; fit(d.sub, W - 2 * pad, 42, 500); g.fillText(d.sub, startX, y); y += 56;
  if (d.route) {
    y += 44;
    const from = d.route.from, to = d.route.to;
    g.fillStyle = ink; font(66, 800);
    g.textAlign = rtl ? "right" : "left"; g.fillText(from.code || from.city, startX, y);
    g.textAlign = rtl ? "left" : "right"; g.fillText(to.code || to.city, endX, y);
    // קו התקדמות בין השדות, חץ לכיוון היעד (← בעברית, → באנגלית)
    const x1 = rtl ? W - pad - 190 : pad + 190, x2 = rtl ? pad + 190 : W - pad - 190;
    g.strokeStyle = line; g.lineWidth = 8; g.lineCap = "round";
    g.beginPath(); g.moveTo(x1, y - 22); g.lineTo(x2, y - 22); g.stroke();
    if (d.route.pct != null) {
      const px = x1 + (x2 - x1) * d.route.pct / 100;
      g.strokeStyle = acc; g.beginPath(); g.moveTo(x1, y - 22); g.lineTo(px, y - 22); g.stroke();
      g.fillStyle = plane; g.beginPath(); g.arc(px, y - 22, 15, 0, 7); g.fill();
      g.strokeStyle = ink; g.lineWidth = 3; g.stroke();
    }
    g.fillStyle = acc; font(44, 800); g.textAlign = "center";
    g.fillText(rtl ? "←" : "→", W / 2, y - 52);
    y += 50; g.fillStyle = muted;
    g.textAlign = rtl ? "right" : "left"; fit(from.city, 400, 33, 500); g.fillText(from.city, startX, y);
    g.textAlign = rtl ? "left" : "right"; fit(to.city, 400, 33, 500); g.fillText(to.city, endX, y);
    y += 30;
  }
  // מרחק / גובה / מהירות: שלוש קופסאות, הראשונה בצד ההתחלה
  y += 44;
  const bw = (W - 2 * pad - 32) / 3, bh2 = 168;
  d.stats.forEach((st, i) => {
    const x = rtl ? W - pad - bw - i * (bw + 16) : pad + i * (bw + 16);
    g.fillStyle = "#eef8ff"; rr(x, y, bw, bh2, 24); g.fill();
    g.textAlign = "center"; g.direction = rtl ? "rtl" : "ltr";
    g.fillStyle = muted; fit(st.label, bw - 28, 32, 600); g.fillText(st.label, x + bw / 2, y + 58);
    g.fillStyle = ink; fit(st.value, bw - 28, 50, 800); g.fillText(st.value, x + bw / 2, y + 124);
  });
  y += bh2 + 58;
  g.strokeStyle = line; g.lineWidth = 2;
  g.beginPath(); g.moveTo(pad, y - 40); g.lineTo(W - pad, y - 40); g.stroke();
  g.direction = rtl ? "rtl" : "ltr"; g.textAlign = rtl ? "right" : "left";
  g.fillStyle = ink; fit("✈ " + d.app + (rtl ? " · Sky Above" : ""), W - 2 * pad, 38, 800);
  g.fillText("✈ " + d.app + (rtl ? " · Sky Above" : ""), startX, y + 14);
  g.direction = "ltr"; g.fillStyle = acc; // קישור בשורה משלו: לא מתנגש בשם האפליקציה
  fit("sky-above.shiranc86.workers.dev", W - 2 * pad, 34, 700);
  g.fillText("sky-above.shiranc86.workers.dev", rtl ? W - pad : pad, y + 64);
  return c;
}
function canvasBlob(c) {
  return new Promise(res => { try { c.toBlob(b => res(b || null), "image/png"); } catch { res(null); } }); // כשל: null, לא שגיאה למשתמש
}
async function sharePlane(hex) {
  const url = location.origin + location.pathname + "?focus=" + encodeURIComponent(hex);
  const p = planes.get(hex), title = p ? label(p, 1) : t("title"), text = p ? shareText(p) : "";
  const btn = document.querySelector("#sheet .share");
  if (btn) btn.disabled = true;
  try {
    let blob = null;
    if (p) {
      try {
        blob = await canvasBlob(drawShareCard(shareCardData(p)));
      } catch { blob = null; }
    }
    if (blob) {
      const file = new File([blob], "sky-above-" + ((p.call || hex) + "").replace(/[^\w-]/g, "") + ".png", { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) {
        try { await navigator.share({ files: [file], title, text: text + "\n" + url }); return; }
        catch (e) { if (e?.name === "AbortError") return; } // סגר את חלון השיתוף: לא מורידים במקומו
      }
      let saved = false, copied = false; // fallback: הורדת PNG + העתקת טקסט וקישור
      try {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob); a.download = file.name;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 4000); saved = true;
      } catch {}
      try { await navigator.clipboard.writeText(text + "\n" + url); copied = true; } catch {}
      note(t(saved && copied ? "shareSaved" : saved ? "shareDl" : copied ? "shareCopied" : "shareFail"), false, saved || copied ? "win" : "explain");
      return;
    }
    try { if (navigator.share) { await navigator.share({ title, text, url }); return; } throw 0; }
    catch (e) {
      if (e?.name === "AbortError") return;
      try { await navigator.clipboard.writeText(text ? text + "\n" + url : url); note(t("shareCopied"), false, "win"); }
      catch { note(url, false, "explain"); }
    }
  } finally { if (btn) btn.disabled = false; }
}

// שורה אחת לכל מטוס, מקום ומעבר, עם מה שהיה בשלב האחרון (SCAN-C). מעבר הוא עד 20 דקות מההתראה הראשונה שלו (f)
// ועד האחרונה, כדי שמטוס שחוזר שוב ושוב לא יתאחד לשורה אחת. "המיקום שלי" הוא אותו מקום בשתי השפות
function foldRecent(l) {
  const o = [], at = x => x.place === TXT.he.myLoc || x.place === TXT.en.myLoc ? "" : x.place;
  for (const x of l.sort((a, b) => b.at - a.at)) {
    const y = o.find(y => y.hex === x.hex && at(y) === at(x) && y.at - (x.f || x.at) < 12e5);
    if (!y) { o.push({ ...x }); continue; }
    y.f = Math.min(y.f || y.at, x.f || x.at); y.sos ||= x.sos; if (x.cat === "sos") y.cat = "sos";
  }
  return o.slice(0, 30);
}
async function drawRecent() {
  const box = $("recent"); if (!box) return;
  let list = DEMO ? [...(window.__demoRecent || [])] : store.get("sky-recent", []);
  try { if (DEMO) throw 0; // התראות פוש שהגיעו כשהאפליקציה סגורה נשמרו ב-cache על ידי ה-SW
    const r = await (await caches.open("sky-recent")).match("recent");
    if (r) {
      const swList = await r.json();
      list = [...swList, ...list];
    }
  } catch {}
  list = foldRecent(list); if (!DEMO) store.set("sky-recent", list);
  const two = (h, e) => S.lang === "he" ? h : e;
  const farOf = r => !Number.isFinite(r.km) ? "" : " · " + (r.km - r.cpaKm >= 1 ? two("יעבור במרחק {d} ק\"מ · ", "Will pass {d} km from you · ").replace("{d}", r.cpaKm) : "") + two("בזמן ההתראה {k} ק\"מ", "{k} km at alert time").replace("{k}", r.km);
  // סריקה 6, 90: תאריך כשזה לא היום, הסיבה (מה בחרת), ובמצב ריק לאן להמשיך
  const lc = S.lang === "he" ? "he-IL" : "en-GB", today = new Date().toDateString(), yest = new Date(Date.now() - 864e5).toDateString();
  const whenOf = at => { const x = new Date(at), hm = x.toLocaleTimeString(lc, { hour: "2-digit", minute: "2-digit" }), ds = x.toDateString(); return ds === today ? hm : (ds === yest ? t("yesterday") : x.toLocaleDateString(lc, { day: "numeric", month: "short" })) + " " + hm; };
  const whyOf = r => { const c = r.cat === "flight" ? FLIGHT_CAT : CATS.find(x => x.id === r.cat); return c && typeof catName === "function" ? " · " + t("pnChose", { c: catName(c) }) : ""; };
  box.innerHTML = list.length ? list.slice(0, 10).map(r => `<button class="recent-row${r.cat === "sos" || r.sos ? " sos" : ""}" data-hex="${esc(r.hex)}"><span class="near-main"><b><bdi>${esc(r.name)}</bdi></b><small><bdi>${esc(r.type)}</bdi>${r.place ? " · " + esc(r.place) : ""}${esc(whyOf(r))}${esc(farOf(r))}</small></span><span class="near-meta">${esc(whenOf(r.at))}</span></button>`).join("")
    : `<p class="hint">${esc(t(DEMO ? "recentDemoEmpty" : "recentEmpty"))}${DEMO ? "" : ` <a href="#settings">${esc(t("recentEmptyHow"))}</a>`}</p>`;
}

function drawAlbum() {
  const album = albumGet(), total = new Set(Object.values(ACINFO).map(i => i.en)).size; // סוגים שונים לפי שם, בלי כפילויות קוד
  const codes = Object.keys(album).filter(k => ACINFO[k] && Number.isFinite(album[k]?.n)).sort((a, b) => (album[b].last || 0) - (album[a].last || 0));
  const pct = Math.round(codes.length / total * 100);
  $("album-body").innerHTML = `<p class="album-prog">${esc(t("albumProg", { n: codes.length, total }))}</p><div class="album-bar"><div style="width:${pct}%"></div></div>`
    + (codes.length ? `<div class="album-grid">${codes.map(k => {
      const i = ACINFO[k], q = { info: i, pre: "" }, g = planeGroup(q);
      return `<div class="sticker"><svg viewBox="-10 -10 20 20" aria-hidden="true" style="--c:${GROUPS[g].color}">${planeShape(q)}</svg><b><bdi>${esc(i.en || k)}</bdi></b><small>${esc(t(album[k].n === 1 ? "albumOnce" : "albumTimes", { n: album[k].n }))}</small></div>`;
    }).join("")}</div>` : `<p class="hint">${esc(t("albumEmpty"))}</p>`);
}
// ---------- עקבות ומסלול על המפה ----------
// קו העקבות צבוע לפי הגובה: נמוך כתום, באמצע ירוק, גבוה כחול וסגול.
// קו מקווקו מחבר את שדה היציאה אל תחילת העקבות, ואת המטוס אל שדה הנחיתה.
var altColor = m => m == null ? "#64748b" : `hsl(${Math.round(20 + Math.min(Math.max(m, 0), 12500) / 12500 * 250)},95%,55%)`; // גובה חסר אינו גובה נמוך
function arc(a, b, n = 48) {
  const R = Math.PI / 180, [p1, l1, p2, l2] = [a[0] * R, a[1] * R, b[0] * R, b[1] * R];
  const d = 2 * Math.asin(Math.sqrt(Math.sin((p2 - p1) / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin((l2 - l1) / 2) ** 2));
  if (!d) return [a, b];
  const out = [];
  for (let i = 0; i <= n; i++) {
    const f = i / n, A = Math.sin((1 - f) * d) / Math.sin(d), B = Math.sin(f * d) / Math.sin(d);
    const x = A * Math.cos(p1) * Math.cos(l1) + B * Math.cos(p2) * Math.cos(l2), y = A * Math.cos(p1) * Math.sin(l1) + B * Math.cos(p2) * Math.sin(l2), z = A * Math.sin(p1) + B * Math.sin(p2);
    out.push([Math.atan2(z, Math.hypot(x, y)) / R, Math.atan2(y, x) / R]);
  }
  for (let i = 1; i < out.length; i++) while (out[i][1] - out[i - 1][1] > 180) out[i][1] -= 360; // בלי קפיצה מעבר לקו התאריך
  for (let i = 1; i < out.length; i++) while (out[i - 1][1] - out[i][1] > 180) out[i][1] += 360;
  return out;
}
function trailSegs(segs) {
  for (const [pts] of segs) L.polyline(pts, { color: "#ffffff", weight: 8, opacity: .9, interactive: false, lineJoin: "round", lineCap: "round" }).addTo(trackLayer);
  for (const [pts, color] of segs) L.polyline(pts, { color, weight: 4.5, opacity: .98, interactive: false, lineJoin: "round", lineCap: "round" }).addTo(trackLayer);
}
var predLine = null;
function clearTrack() { if (trackLayer) map.removeLayer(trackLayer); if (liveSeg) map.removeLayer(liveSeg); if (predLine) map.removeLayer(predLine); trackLayer = liveSeg = predLine = null; }
function drawTrack() {
  const p = planes.get(tracked);
  if (!p) { clearTrack(); tracked = null; return; }
  const here = shown(p); // כמו הסמן, כולל החלקת התיקון
  const tr = p.trail || [];
  if (trailDirty || !trackLayer) {
    trailDirty = false;
    if (trackLayer) map.removeLayer(trackLayer);
    trackLayer = L.layerGroup().addTo(map);
    const r = EXTRA.get(p.hex)?.route, ok = a => a && a.lat != null && a.lon != null;
    const arcLine = (pts, color, cls) => {
      L.polyline(pts, { color: "#ffffff", weight: 5, opacity: .75, interactive: false }).addTo(trackLayer);
      return L.polyline(pts, { color, weight: 2.5, opacity: .95, dashArray: "5 6", interactive: false, className: cls }).addTo(trackLayer);
    };
    if (ok(r?.from)) {
      arcLine(arc([r.from.lat, r.from.lon], tr[0] || here), "#7c3aed", "fromline");
      L.marker([r.from.lat, r.from.lon], { icon: L.divIcon({ className: "", html: `<div class="apt from">${esc(r.from.iata || r.from.icao)}</div>`, iconSize: [0, 0] }), interactive: false }).addTo(trackLayer);
    }
    if (ok(r?.to)) {
      arcLine(arc(here, [r.to.lat, r.to.lon]), "#16233f", "toline");
      L.marker([r.to.lat, r.to.lon], { icon: L.divIcon({ className: "", html: `<div class="apt to">${esc(r.to.iata || r.to.icao)}</div>`, iconSize: [0, 0] }), interactive: false }).addTo(trackLayer);
    }
    // מקטעים רצופים באותו צבע מתאחדים; קודם קו מתאר לבן לכל העקבות, אז הצבע לפי גובה
    const segs = [];
    let seg = [], segColor = null;
    const flushSeg = () => { if (seg.length > 1) segs.push([seg, segColor]); seg = []; };
    for (let i = 1; i < tr.length; i++) {
      const color = altColor(tr[i][2]);
      if (color !== segColor) { flushSeg(); segColor = color; seg = [tr[i - 1].slice(0, 2)]; }
      seg.push(tr[i].slice(0, 2));
    }
    flushSeg();
    trailSegs(segs);
    trackBuilt = { hex: p.hex, n: tr.length };
    if (tr.length) { // נקודת התחלת העקבות ונקודות כיוון לאורך הדרך
      L.circleMarker(tr[0].slice(0, 2), { radius: 5, color: "#fff", weight: 2, fillColor: altColor(tr[0][2]), fillOpacity: 1, interactive: false }).addTo(trackLayer);
      for (let i = 12; i < tr.length - 1; i += 12)
        L.circleMarker(tr[i].slice(0, 2), { radius: 3, color: "#fff", weight: 1.5, fillColor: altColor(tr[i][2]), fillOpacity: 1, interactive: false }).addTo(trackLayer);
    }
  }
  else if (trailGrew && trackBuilt?.hex === p.hex && tr.length > trackBuilt.n) {
    // נקודות חדשות בסוף העקבות: רק המקטעים החדשים, בלי לבנות מחדש מאות קווים
    const segs = [];
    for (let i = trackBuilt.n; i < tr.length; i++) segs.push([[tr[i - 1].slice(0, 2), tr[i].slice(0, 2)], altColor(tr[i][2])]);
    trailSegs(segs);
    trackBuilt.n = tr.length;
  }
  trailGrew = false;
  const lastPt = tr[tr.length - 1];
  if (lastPt) {
    const pts = [lastPt.slice(0, 2), here];
    if (liveSeg) liveSeg.setLatLngs(pts).setStyle({ color: altColor(p.altM) });
    else liveSeg = L.polyline(pts, { color: altColor(p.altM), weight: 4.5, opacity: .98, interactive: false }).addTo(map);
  }
  // קו חזוי מתעקם לחמש הדקות הבאות (נקודות כתומות), שונה מהקשת המקווקת ליעד
  if (p.motionKnown && p.kmh > 0) {
    const pp = pathOf(p.kmh, p.hdg ?? p.track, p.rateNow ?? p.rate ?? 0, 300, 10)
      .map(o => [here[0] + o[1] / kyAt(here[0]), here[1] + o[0] / kxAt(here[0])]);
    if (predLine) predLine.setLatLngs(pp);
    else predLine = L.polyline(pp, { color: "#d63a12", weight: 3, opacity: .9, dashArray: "2 7", interactive: false, className: "predline" }).addTo(map);
  } else if (predLine) { map.removeLayer(predLine); predLine = null; }
  const to = trackLayer && trackLayer.getLayers().find(l => l.options && l.options.className === "toline");
  const r = EXTRA.get(p.hex)?.route;
  if (to && r?.to?.lat != null) to.setLatLngs(arc(here, [r.to.lat, r.to.lon]));
}

// ---------- פתיחה ראשונה (onboarding): נטען עצל, רק למשתמש חדש ----------
Object.assign(TXT.he, { welcomeTitle: "השמיים מעלינו", welcomeSub: "התראה לפני שמטוס עובר מעליך", tagline: "התראה לפני שמטוס עובר מעליך", welcomeGo: "להפעיל התראות", welcomeSkip: "לדלג", welcomeStep: "שלב {n} מתוך 3", welcomeNext: "להמשיך", welcomeDone: "סיום", welcomeSkipAll: "לדלג על ההגדרה ולראות את המפה", welcomePlane: "המטוס הכי קרוב {where} עכשיו", welcomeNearYou: "אליך", welcomeNearTlv: "לאזור תל אביב (לדוגמה, עד שתקבע מיקום)", welcomePlaneWait: "מחפש את המטוס הראשון…", welcomePlaneNone: "אין כרגע מטוס באזור. כשהוא יגיע, הוא יופיע כאן ועל המפה.", welcomeLocTitle: "איפה אתה?", welcomePushTitle: "התראה לפני שהוא מגיע", welcomePushSub: "אפשר לבחור על אילו מטוסים להתריע. ההתראה מגיעה לטלפון גם כשהאפליקציה סגורה, לפי המיקום האחרון הידוע. אפשר לשנות הכול בהגדרות.", welcomeCats: "על אילו מטוסים להתריע?", welcomeLead: "כמה זמן מראש?", welcomeLocating: "מחפש את המיקום שלך…", welcomeLocNoAnswer: "עוד לא התקבלה תשובה על המיקום. אפשר לבחור עיר, ללחוץ שוב או לדלג.", welcomeTest: "לשלוח לי התראת בדיקה", welcomePushWait: "מחכה לתשובה בחלון של הדפדפן…", welcomePushNoAnswer: "הדפדפן לא שאל או שלא ענית. אפשר ללחוץ שוב, או להפעיל התראות אחר כך בהגדרות.", welcomePushOn: "ההתראות אושרו ואנחנו רושמים אותן בשרת. כשהמטוס שבחרת יתקרב, תקבל התראה מראש.", welcomePushInApp: "ההתראות אושרו, אבל הדפדפן הזה לא תומך בהתראות כשהאפליקציה סגורה — הן יגיעו רק כשהיא פתוחה.", welcomePushNoLoc: "ההתראות אושרו, אבל בלי מיקום הן לא יגיעו. אפשר לקבוע מיקום בהגדרות בכל זמן.", welcomePushDenied: "ההתראות לטלפון חסומות בדפדפן, אבל התראות בתוך האפליקציה יעבדו עם הבחירות כאן. אפשר להפעיל אותן בהגדרות הדפדפן לאתר הזה." });
Object.assign(TXT.en, { welcomeTitle: "Sky Above", welcomeSub: "An alert before a plane passes over you", tagline: "An alert before a plane passes over you", welcomeGo: "Turn on alerts", welcomeSkip: "Skip", welcomeStep: "Step {n} of 3", welcomeNext: "Continue", welcomeDone: "Done", welcomeSkipAll: "Skip setup and see the map", welcomePlane: "The closest plane {where} right now", welcomeNearYou: "to you", welcomeNearTlv: "to the Tel Aviv area (example, until you set your location)", welcomePlaneWait: "Looking for your first plane…", welcomePlaneNone: "No plane in the area right now. When one arrives, it will show here and on the map.", welcomeLocTitle: "Where are you?", welcomePushTitle: "An alert before it arrives", welcomePushSub: "Pick which planes alert you. Alerts reach your phone even when the app is closed, based on your last known location. Change anything in Settings.", welcomeCats: "Which planes should alert you?", welcomeLead: "How far ahead?", welcomeLocating: "Finding your location…", welcomeLocNoAnswer: "No answer about your location yet. You can choose a city, press again or skip.", welcomeTest: "Send me a test alert", welcomePushWait: "Waiting for your answer in the browser prompt…", welcomePushNoAnswer: "The browser didn\'t ask, or there was no answer. You can press again, or turn on alerts later in settings.", welcomePushOn: "Notifications are allowed and we are registering them with the server. When a plane you picked approaches, you will be alerted ahead of time.", welcomePushInApp: "Notifications are allowed, but this browser cannot alert you while the app is closed — alerts will only arrive while it is open.", welcomePushNoLoc: "Notifications are allowed, but without a location they cannot arrive. You can set your location in Settings any time.", welcomePushDenied: "Phone notifications are blocked in the browser, but in-app alerts will work with your choices here. You can allow them in the browser settings for this site." });
document.head.appendChild(Object.assign(document.createElement("style"), { textContent: ".welcome{max-height:calc(100dvh - 108px);overflow-y:auto}.welcome-logo{width:72px;height:72px;margin:2px 0 6px}@media(max-height:700px){.welcome:has(#welcome-priv:not([hidden])) .welcome-logo{display:none}}.welcome-go{position:sticky;bottom:54px;z-index:1}.welcome-skip{position:sticky;bottom:0;z-index:1;background:var(--solid)}body.welcome-open #inactive{display:none}body.welcome-open .alerts .alert:not(:has(.alert-sos)){display:none}@media(max-height:700px){.welcome h2{font-size:var(--fs-5)}.welcome-sub{font-size:var(--fs-3)}.welcome-plane{padding:9px 12px}}.welcome-cats{flex:none}.welcome .chip{min-height:48px;padding:0 12px;font-size:var(--fs-4)}.welcome-sub{margin-bottom:10px}.welcome-h{margin:2px 0 6px}.welcome-cats{margin-bottom:10px}#welcome-cats{display:grid;grid-template-columns:1fr 1fr}#welcome-cats[hidden]{display:none}.welcome-step{display:flex;align-items:center;gap:10px;color:var(--muted);font-size:var(--fs-2);font-weight:700;margin:0 0 6px}\n.welcome-dots{display:flex;gap:5px}.welcome-dots i{width:22px;height:6px;border-radius:3px;background:var(--soft);border:var(--bd)}\n.welcome-dots i.on{background:var(--acc)}\n.welcome-plane{display:grid;gap:2px;background:var(--acc-soft);border-radius:var(--r);padding:12px 14px;margin:0 0 14px}\n.welcome-plane[hidden]{display:none}\n.welcome-plane .wp-label{color:var(--muted);font-size:var(--fs-2);font-weight:700}\n.welcome-plane b{font-size:var(--fs-5)}\n.welcome-h{font-size:var(--fs-4);margin:4px 0 8px}\n.welcome-city{display:grid;gap:6px;color:var(--muted);font-weight:700;margin:0 0 14px}\n.welcome-city[hidden]{display:none}\n.welcome-cats[hidden]{display:none}" }));
// MKT-33b: חיפוש יישוב במקום רשימת ערים. נטען רק כשבוחרים מיקום, ואם לא נטען הרשימה הקצרה נשארת
function townSearch() { loadJs("towns.js").then(() => { skyTowns.mount($("city"), ll => setManual(ll)); skyTowns.mount($("welcome-city"), welcomeTown); }).catch(() => {}); }
if (moreOnce) { const f = () => { if (location.hash === "#settings") townSearch(); }; addEventListener("hashchange", f); f(); }
var welcomeMsg = "", welcomeDone = false, welcomeDenied = false, welcomeStepAt = 0, welcomeGoAt = 0, gpsAsked = false;
function openWelcome(step) {
  // כרטיס או רשימה כבר פתוחים (למשל מטוס מקישור של התראה): לא מכסים אותם. ההיכרות תמשיך מאותו צעד בפתיחה הבאה
  if (["sheet", "nearlist", "alerts-sheet", "album-sheet"].some(id => $(id) && !$(id).hidden)) { welcomeStep = -1; return; }
  welcomeStep = step; welcomeDone = false; welcomeDenied = false; welcomeStepAt = Date.now(); drawWelcome(); $("welcome-title").focus(); } // פוקוס לכותרת: ההסבר נקרא לפני כפתור הפעולה
function welcomeLocApplies(step, hidden) { return step === 1 && !hidden; } // קולבק מיקום מאוחר לא פותח מחדש גיליון שנסגר
function welcomeNext(step, action) {
  if (action === "close") return -1;
  if (action === "loc-fail" || action === "push-fail") return step; // נשארים בצעד עם הסבר כנה
  if (step < 2) return step + 1; // go / skip / loc-ok
  return -1;
}
function setWelcomeStep(step) {
  const a = permAnswers();
  if (step === 1 && a.loc) step = 2; // שאלה שנענתה לא חוזרת
  if (step === 2 && a.push && a.push !== "granted") { closeWelcome(); return; } // התראות כבר מאושרות: צעד 3 נשאר בשביל בחירת הסוגים (סריקה 6, ממצא 6)
  welcomeStep = step; gpsAsked = false; welcomeMsg = ""; welcomeStepAt = Date.now(); if ($("welcome-go")) $("welcome-go").disabled = false; // סריקה 6, 84: עיר שנבחרה בזמן חיפוש המיקום לא משאירה את הכפתור כבוי
  if (step >= 0) store.set("sky-welcome-step", step);
  drawWelcome();
  $("welcome-title").focus(); // קורא מסך שומע כותרת והסבר לפני הבקשה
}
// מסך הפתיחה פתוח: המפה והכפתורים שמאחוריו לא מגיבים, אחרת כרטיס מטוס נפתח מתחתיו
function welcomeBg(on) { for (const el of $("main").children) if (el !== $("welcome") && el.id !== "demo-bar") el.inert = on; }
// חלון שנפתח בכל זאת (לשונית למטה, התראה, קישור): מסך הפתיחה מפנה לו מקום, וממשיך מאותו צעד בפתיחה הבאה
if (typeof MutationObserver === "function") {
  const wins = ["sheet", "nearlist", "alerts-sheet", "album-sheet"].map($).filter(Boolean);
  const mo = new MutationObserver(() => { 
    const w = wins.find(el => !el.hidden); if (!w || $("welcome").hidden) return;
    dismissWelcome(true); if (!w.contains(document.activeElement)) w.querySelector(".x")?.focus(); // הפוקוס של הפתיחה נבלע כל עוד הרקע היה חסום
  });
  for (const el of wins) mo.observe(el, { attributes: true, attributeFilter: ["hidden"] });
  document.querySelector(".bottomnav")?.addEventListener("click", e => { if (e.target.closest("#nav-disc") && !$("welcome").hidden) dismissWelcome(true); }, true);
}
function dismissWelcome(keepFocus) {
  // סגר באמצע לפני שענה: לא מסמנים כהושלם, בפתיחה הבאה ממשיכים מהצעד שלא נענה
  welcomeStep = -1; $("welcome").hidden = true; document.body.classList.remove("welcome-open"); welcomeBg(false);
  if (keepFocus !== true) $("count").focus();
}
function closeWelcome() {
  store.set("sky-welcomed", true);
  try { localStorage.removeItem("sky-welcome-step"); } catch {}
  welcomeStep = -1; $("welcome").hidden = true; document.body.classList.remove("welcome-open"); welcomeBg(false);
  $("count").focus(); // הפוקוס חוזר למפה, לא הולך לאיבוד
  if (!S.me && !permAnswers().loc) { note(t("noLoc"), false, "explain"); $("note").insertAdjacentHTML("beforeend", `<br><button id="loc-btn">${esc(t("locBtn"))}</button>`); }
}
function drawWelcomePlane() {
  const el = $("welcome-plane"); if (!el || welcomeStep !== 0) return;
  let best = null;
  for (const p of planes.values()) if (!p.stale && p.km <= 90 && (!best || p.km < best.km)) best = p;
  const html = best
    ? `<span class="wp-label">${esc(t("welcomePlane", { where: t(S.me ? "welcomeNearYou" : "welcomeNearTlv") }))}</span>`
      + `<b><bdi>${esc(label(best))}</bdi></b><span><bdi>${esc(typeName(best))}</bdi> · ${best.km.toFixed(1)} ${t("km")} · ${esc(dir(best.bearing))}</span>`
    : `<span class="wp-label">${esc(t(dataState() === "error" ? "noData" : dataState() === "loading" ? "welcomePlaneWait" : "welcomePlaneNone"))}</span>`;
  if (el.dataset.k !== html) { el.dataset.k = html; el.innerHTML = html; }
}
function drawWelcomeMsg() {
  const denied = welcomeStep === 2 && "Notification" in window && Notification.permission === "denied";
  const msg = welcomeMsg || (denied ? t("welcomePushDenied") : welcomeStep === 2 && !S.alerts.length ? t("catsWarn") : ""); // חסימה מוסברת כבר בצעד 3, עם הבחירות על המסך
  $("welcome-warn").hidden = !msg; $("welcome-warn").textContent = msg;
  $("welcome-warn").classList.toggle("warn", !welcomeDone); // הצלחה לא באדום
}
function drawWelcome() {
  if (welcomeStep < 0) return;
  const step = welcomeStep;
  $("welcome-step").textContent = t("welcomeStep", { n: step + 1 });
  for (const [i, d] of [...$("welcome-dots").children].entries()) d.className = i <= step ? "on" : "";
  $("welcome-title").textContent = t(step === 0 ? "welcomeTitle" : step === 1 ? "welcomeLocTitle" : "welcomePushTitle");
  $("welcome-sub").textContent = t(step === 0 ? "welcomeSub" : step === 1 ? "locExplain" : "welcomePushSub");
  const other = S.lang === "he" ? "en" : "he"; // מעבר שפה כבר במסך הראשון, בלי לחפש בהגדרות
  $("welcome-lang").textContent = other === "he" ? "עברית" : "English"; $("welcome-lang").lang = other;
  $("welcome-plane").hidden = step !== 0;
  if (step === 0) { delete $("welcome-plane").dataset.k; drawWelcomePlane(); }
  $("welcome-city-wrap").hidden = step !== 1;
  const pid = "welcome-priv"; // ליד בחירת המיקום: מה נשמר ואיפה
  if (!$(pid)) $("welcome-sub").insertAdjacentHTML("afterend", `<p class="hint" id="${pid}"></p>`);
  const priv = $(pid) || {};
  priv.hidden = step !== 1; priv.innerHTML = S.lang === "en" ? `Your exact location is saved on your phone. The server gets only a rounded area, to show planes. With phone alerts on, it also keeps your last location. <a class="welcome-priv" href="privacy.html">Privacy</a>` : `המיקום המדויק נשמר בטלפון. לשרת נשלח רק אזור מעוגל, כדי להראות מטוסים. עם התראות לטלפון נשמר שם גם המיקום האחרון שלך. <a class="welcome-priv" href="privacy.html">פרטיות</a>`;
  if (step === 1) townSearch();
  if (step === 1) $("welcome-city").innerHTML = `<option value="">—</option>` + CITIES.map((c, i) => `<option value="${i}">${c[0]}</option>`).join("");
  const cats = $("welcome-cats"), lead = $("welcome-lead");
  cats.hidden = lead.hidden = $("welcome-cats-h").hidden = $("welcome-lead-h").hidden = step !== 2 || (welcomeDone && !welcomeDenied); // בסיום הבחירות קופאות, אבל בחסימה הן נשארות לעריכה (התראות באפליקציה)
  if (step === 2) {
    // 2.47, שיפור 13: אשף קצר. שלושה סוגים בולטים, והשאר (ומתי להתריע) מתחת ל"עוד סוגים"
    const picks = ["over", "fighter", "heli", ...(welcomeMore ? ["sos", "giant", "wide", "narrow", "cargo"] : [])]; // "מצוקה" פעילה כברירת מחדל ונמצאת ב"עוד"
    cats.innerHTML = picks.map(welcomeChip).join("") + (welcomeMore ? "" : `<button class="chip welcome-more" data-more="1" aria-expanded="false">${esc(S.lang === "en" ? "More types" : "עוד סוגים")}</button>`);
    lead.hidden = $("welcome-lead-h").hidden = lead.hidden || !welcomeMore;
    lead.innerHTML = [1, 2, 3, 5].map(n => `<button class="chip" data-lead="${n}" aria-pressed="${S.lead === n}">${n === 1 ? t("m1") : t("mN", { n })}</button>`).join("");
    $("welcome-cats-h").textContent = t("welcomeCats");
    $("welcome-lead-h").textContent = t("welcomeLead");
  }
  drawWelcomeMsg();
  $("welcome-go").textContent = t(welcomeDone ? "welcomeDone" : step === 0 ? "welcomeNext" : step === 1 ? gpsAsked ? "gpsReal" : "locBtn" : "welcomeGo");
  // סריקה 6, 87: בסוף, עם התראות מאושרות, הכפתור השני שולח התראת בדיקה, כדי לראות שזה עובד לפני ההתראה האמיתית הראשונה
  const canTest = welcomeDone && step === 2 && S.me && !S.pushOff && "Notification" in window && Notification.permission === "granted" && "PushManager" in window;
  $("welcome-skip").textContent = t(canTest ? "welcomeTest" : step === 0 ? "welcomeSkipAll" : "welcomeSkip");
  $("welcome-skip").hidden = welcomeDone && !canTest;
  $("welcome").hidden = false;
  document.body.classList.add("welcome-open"); welcomeBg(true);
}
if (moreOnce) $("welcome-lang").addEventListener("click", () => { $("lang").value = S.lang === "he" ? "en" : "he"; $("lang").dispatchEvent(new Event("change")); $("welcome-lang").focus(); });
var welcomeMore = false;
function welcomeChip(id) {
  const c = CATS.find(x => x.id === id);
  return `<button class="chip" data-cat="${id}" aria-pressed="${S.alerts.includes(id)}">${c.icon} ${esc(catName(c))}${id === "fighter" ? " (" + esc(t("rare")) + ")" : ""}</button>`;
}
if (moreOnce) $("welcome-cats").addEventListener("click", e => {
  const more = e.target.closest("[data-more]");
  if (more) { // "עוד סוגים": מוסיפים במקום, בלי בנייה מחדש, והפוקוס עובר לצ'יפ החדש הראשון
    welcomeMore = true; more.insertAdjacentHTML("beforebegin", ["sos", "giant", "wide", "narrow", "cargo"].map(welcomeChip).join("")); more.remove();
    $("welcome-lead").hidden = $("welcome-lead-h").hidden = !!(welcomeDone && !welcomeDenied);
    $("welcome-cats").querySelector('[data-cat="sos"]')?.focus(); return; }
  const b = e.target.closest("[data-cat]"); if (!b) return;
  const id = b.dataset.cat, on = b.getAttribute("aria-pressed") !== "true";
  b.setAttribute("aria-pressed", on);
  S.alerts = on ? [...new Set([...S.alerts, id])] : S.alerts.filter(x => x !== id);
  save(); drawInactive();
  welcomeMsg = ""; drawWelcomeMsg(); // בלי בנייה מחדש: הפוקוס נשאר על הצ'יפ
});
if (moreOnce) $("welcome-lead").addEventListener("click", e => {
  const b = e.target.closest("[data-lead]"); if (!b) return;
  S.lead = +b.dataset.lead; save(); $("lead").value = S.lead;
  for (const c of $("welcome-lead").children) c.setAttribute("aria-pressed", +c.dataset.lead === S.lead); // במקום, בלי לאבד פוקוס
});
function welcomeTown(ll) {
  if (!ll || !welcomeLocApplies(welcomeStep, $("welcome").hidden)) return false;
  setManual(ll);
  recordPerm("loc", "city");
  setWelcomeStep(welcomeNext(welcomeStep, "loc-ok"));
}
if (moreOnce) $("welcome-city").addEventListener("change", e => { const c = CITIES[+e.target.value]; if (c) welcomeTown([c[1], c[2]]); });
if (moreOnce) $("welcome-skip").addEventListener("click", () => {
  if (welcomeDone) { const b = $("welcome-skip"); b.disabled = true; $("test-btn")?.click(); setTimeout(() => { welcomeMsg = $("push-status")?.textContent || ""; drawWelcome(); b.disabled = false; }, 3000); return; }
  if (welcomeStep === 0) { recordPerm("loc", "skipped"); recordPerm("push", "skipped"); closeWelcome(); return; } // דילוג מפורש על ההגדרה = תשובה, לא שואלים שוב
  recordPerm(welcomeStep === 1 ? "loc" : "push", "skipped");
  const next = welcomeNext(welcomeStep, "skip");
  if (next < 0) closeWelcome(); else setWelcomeStep(next);
});
if (moreOnce) $("welcome-go").addEventListener("click", async () => {
  if (welcomeDone) { closeWelcome(); return; }
  // לחיצה כפולה על Continue לא הופכת לבקשת מיקום. ביקורת P3-2: נמדד מהלחיצה הקודמת ולא ממעבר הצעד, אחרת הקשה מיד אחרי מעבר
  // אוטומטי (מיקום שנמצא) נבלעה בשקט
  const goAt = welcomeGoAt; welcomeGoAt = Date.now();
  if (welcomeStep > 0 && welcomeGoAt - goAt < 350) return;
  if (welcomeStep === 0) { setWelcomeStep(welcomeNext(0, "go")); return; }
  if (welcomeStep === 1) {
    // ההסבר כבר על המסך מהצעד הזה; הבקשה רק אחרי הלחיצה הזו
    if (S.me && !S.meManual) { recordPerm("loc", "granted"); setWelcomeStep(welcomeNext(1, "loc-ok")); return; }
    const go = $("welcome-go"); go.disabled = true; welcomeMsg = t("welcomeLocating"); drawWelcome();
    const real = gpsAsked; if (real) store.set("sky-gps", Date.now() + 864e5); window.gpsHeld = 0; gpsAsked = false; // אחרי ההסבר על שיבוש GPS הכפתור הוא "אני באמת שם"
    // חלון ההרשאה פתוח ולא נענה: getCurrentPosition לא קורא לאף אחד, וגם ה-timeout שלו עוד לא התחיל. אחרי 12 שניות מופיעה דרך להמשיך
    let answered = false;
    setTimeout(() => { if (answered || !go.disabled || !welcomeLocApplies(welcomeStep, $("welcome").hidden)) return; go.disabled = false; welcomeMsg = t("welcomeLocNoAnswer"); drawWelcomeMsg(); }, 12000);
    locate(true, (ok, code) => {
      answered = true;
      if (real && !ok) store.set("sky-gps", 0); // לא התקבל מיקום: האישור לא נשאר
      go.disabled = false;
      if (ok) recordPerm("loc", "granted");
      else if (code === 1) recordPerm("loc", "denied"); // סירוב הוא תשובה; timeout לא
      if (!welcomeLocApplies(welcomeStep, $("welcome").hidden)) return;
      if (ok) setWelcomeStep(welcomeNext(1, "loc-ok"));
      else { gpsAsked = !!window.gpsHeld; welcomeMsg = t("gpsFail"); if (gpsAsked) welcomeMsg = t("gpsAbroad"); drawWelcome(); go.focus(); } // נשארים: אפשר עיר, ניסיון חוזר או דילוג
    });
    return;
  }
  // צעד 3: ההסבר והבחירות על המסך; בקשת ההתראות רק אחרי הלחיצה הזו
  if (!("Notification" in window)) { recordPerm("push", "unsupported"); welcomeMsg = isIOS && !standalone ? t("pushIos") + " " + t("iosTip") : t("pushNone"); /* סריקה 6, 88: איך מוסיפים למסך הבית, כבר כאן */ welcomeDone = true; drawWelcome(); $("welcome-go").focus(); return; }
  let perm = Notification.permission;
  // סריקה 6, 83: בקשה שלא נענית (Chrome שקט, iOS) לא תוקעת: הכפתור כבוי עם "מחכה לתשובה", ואחרי 10 שניות ממשיכים כאילו לא אושר
  if (perm === "default") {
    const go = $("welcome-go"); if (go.disabled) return; go.disabled = true; welcomeMsg = t("welcomePushWait"); drawWelcome();
    try { perm = await Promise.race([Notification.requestPermission(), new Promise(r => setTimeout(() => r("timeout"), 10000))]); } catch {}
    go.disabled = false;
    if (perm === "timeout") { perm = Notification.permission; if (perm === "default") { welcomeMsg = t("welcomePushNoAnswer"); drawWelcome(); go.focus(); return; } }
  }
  if (perm === "granted" || perm === "denied") recordPerm("push", perm);
  if (perm === "granted") {
    if (S.pushOff) { S.pushOff = false; save(); }
    pushStatus(); pushSync(true); restartWatch();
    // לא מכריזים "פעילות" לפני אישור שרת, ולא כשאין מה להתריע עליו
    welcomeMsg = t(!S.me ? "welcomePushNoLoc" : !S.alerts.length ? "catsWarn" : !("PushManager" in window) || !pushApi() ? "welcomePushInApp" : "welcomePushOn");
  } else { welcomeMsg = t("welcomePushDenied"); welcomeDenied = true; } // סירוב לא סוגר בשקט: מסבירים חסימה, הבחירות נשארות, התשובה נרשמה למעלה ולא נשאלים שוב
  welcomeDone = true; drawWelcome(); $("welcome-go").focus();
});


