// השמיים מעלינו 2.47: סידור מחדש של הממשק (סריקת UI/UX, 30 תיקונים ו-22 שיפורים).
// נטען מ-ideas5.js מיד אחרי הטעינה הראשונה, ולא נספר בתקציב ה-shell. לא מוחק שום כלי:
// הכפתורים המקוריים נשארים (מוסתרים), והמסכים החדשים לוחצים עליהם, כך שכל לוגיקה קיימת ממשיכה לעבוד.
// הכל עטוף ב-try, כדי שתקלה כאן לא תפיל את המפה.
(function () {
  const loose = el => el?.closest("[data-keep]") ? null : el; // MKT-33: מה שעבר ל"מתקדם" נשאר שם
  if (typeof window === "undefined" || window.skyUi8) return;
  // MKT-30: העיצוב החדש, דלוק אצל כולם מ-2.62.0. ?design=old מחזיר במכשיר הזה את הקודם, ו-?design=new מבטל את זה.
  // lang.js שם את sky3 לפני הציור הראשון. אם design.css לא הגיע (--btn מוגדר רק בו), נשארים בעיצוב הקודם ולא בחצי עיצוב
  try {
    const q = new URLSearchParams(location.search).get("design"), root = document.documentElement;
    let old = q === "old"; try { if (old || q === "new") localStorage.setItem("sky-design", q); old = localStorage.getItem("sky-design") === "old"; } catch {}
    root.classList.add("sky3");
    if (old || !getComputedStyle(root).getPropertyValue("--btn")) root.classList.remove("sky3");
    else if (typeof loadJs === "function") loadJs("now.js").catch(() => {});
  } catch {}
  const TX = {
    he: {
      disc: "גלו", discH: "גלו", close: "סגירה",
      sNow: "עכשיו", sTlv: "נתב\"ג", sMine: "השמיים שלי", sPlay: "משחק", sSpecial: "מיוחד", sLabs: "מעבדה",
      labsHint: "כלים חדשים שעוד לומדים איך הם עובדים. אפשר לנסות, ואם משהו מוזר, לספר לנו.",
      showAll: "להציג גם כלים שלא רלוונטיים עכשיו", hideCtx: "להסתיר כלים שלא רלוונטיים עכשיו", ctxOff: "לא רלוונטי עכשיו", lowShort: "מטוסים נמוכים ומסוקים לא תמיד מופיעים כאן.", lowNote: "מטוסים נמוכים, מסוקים ומטוסים על הקרקע לא תמיד מופיעים. כשמטוס לא מופיע, גם לא תגיע עליו התראה. גם מצב חירום לא תמיד מדווח.",
      noiseHub: "רעש מטוסים", noiseNow: "מה רועש עכשיו?", noisePred: "רעש צפוי במעברים הקרובים", noiseMonth: "דוח רעש חודשי",
      noiseHint: "שלוש דרכים לראות רעש מטוסים: מה שעובר עכשיו, מה צפוי בחצי השעה הקרובה, וסיכום של החודש.",
      kids: "מרכז הילדים", fb: "לשלוח לנו משוב",
      fMil: "צבאי", fHeli: "מסוק", fWide: "רחב גוף", fSos: "חירום", fFol: "במעקב",
      ofN: "{n} מתוך {m}", fAll: "הכול", fOn: "מסנן פעיל: {n} מוצגים · ניקוי", fAllHidden: "המסנן מסתיר עכשיו את כל המטוסים הקרובים.", fClear: "לנקות את המסנן", fOnly: "רק הסוגים שלי · ניקוי", filterLbl: "סינון מטוסים במפה",
      legend: "מקרא", mapInfo: "על המפה והמקורות",
      grab: "גובה הרשימה", sheetMin: "למזער", sheetMax: "להרחיב", grabPeek: "הרשימה מוקטנת", grabHalf: "חצי מסך", grabFull: "מסך מלא",
      gpsHeld: "ה-GPS מראה שאתה ב{p}. יש באזור שיבושי GPS, אז לא שינינו את המיקום שלך.", gpsSaved: "המיקום השמור שלך הוא {p}, וזה כנראה שיבוש GPS. אפשר לבחור עיר בהגדרות, או לחכות שה-GPS יחזור.", gpsReal: "אני באמת שם", locOld: "המיקום שלך מלפני {t}. המטוסים וההתראות הם לפי המקום הזה.", locNew: "לעדכן מיקום", pushWait: "מחכים לאישור שלך בדפדפן. אם לא נפתח חלון, לוחצים על הסמל שליד כתובת האתר ומאשרים התראות.", pushNo: "לא אישרת התראות. אפשר ללחוץ שוב, או לאשר דרך הסמל שליד כתובת האתר.", pushWaitA: "מחכים לאישור שלך. אם לא נפתח חלון, מאשרים התראות לאפליקציה בהגדרות הטלפון.", pushNoA: "לא אישרת התראות. אפשר ללחוץ שוב, או לאשר אותן לאפליקציה בהגדרות הטלפון.", pushTry: "מנסים שוב לרשום את ההתראות…", alOn: "להפעיל התראות לטלפון", alFol: "במעקב: {x}", alNone: "עוד לא סימנת טיסה או מטוס למעקב.", noSrc: "מקור המטוסים לא עונה, אין התראות כרגע", posAge: "מיקום המטוס מלפני {s} שניות", posOld: "מיקום ישן: מלפני {s} שניות", locAge: ["המיקום מלפני שעה", "המיקום מלפני שעתיים", "המיקום מלפני {n} שעות", "המיקום מ-{d}"], locPick: "מקום שבחרת", locAgo: ["{n} דקות", "{n} דקות", "שעתיים", "{n} שעות", "יומיים", "{n} ימים"], gpsAt: ["ביירות", "קהיר", "עמאן"],
      seen: "נראה לפני {s}", passed: "עבר לפני {t}", notComing: "כבר לא בדרך לכאן", noData: "אין עליו מידע עדכני",
      fromYou: "ממך", willPass: "יעבור במרחק {d} ק\"מ, עכשיו", mute: "להשתיק את המטוס הזה ל-24 שעות", waitingAlerts: "{n} התראות מחכות", waitingShort: "מחכות", moreHint: "עוד", lessHint: "פחות", moreAlerts: "עוד {n} התראות הופיעו", moreAlertsSos: "עוד {n} התראות הופיעו, כולל חירום", moreAlert1: "עוד התראה אחת הופיעה", moreAlertSos1: "עוד התראת חירום אחת הופיעה", muted: "השתקתי את {n} ל-24 שעות. התראת חירום עדיין תגיע.",
      solo: "רק המטוס הזה במפה", soloOff: "להציג את כל המטוסים",
      delWhat: "המחיקה מסירה מהטלפון ומהשרת כל מה שקשור אליך. תגובות ונתוני שימוש אנונימיים נמחקים רק בתאריך שלהם. אם המנהל כבר הוריד עותק גיבוי מוצפן, הוא נשאר אצלו, והמיקום בו מעוגל לכ-1 ק\"מ.", delMore: "מה נשמר ולכמה זמן",
      locClear: "🧹 ניקוי המיקום", locSure: "בטוח? ללחוץ שוב לניקוי", locClearHint: "מוחק את המיקום מהטלפון ומהשרת ואת מפת החום, ומכבה התראות לטלפון. מקומות ששמרת נשארים.", locBusy: "מנקה…", locFail: "לא התקבל אישור מהשרת, אז המיקום לא נמחק. נסה שוב כשיש חיבור.",
      gAlerts: "התראות מעליי", gVoice: "קול ושקט", gMap: "מפה ומקומות", gLoc: "מיקום ומקומות שמורים", gKids: "ילדים וכיתה", gApp: "אפליקציה ופרטיות",
      subAlerts: "{x} · עד {km} ק\"מ · {lead} דק׳ לפני", subAlertsNone: "לא נבחרו סוגים · עד {km} ק\"מ",
      subSound: "צליל דולק", subSoundOff: "צליל כבוי", subVoice: "הקראה דולקת ({style})", subVoiceOff: "הקראה כבויה", subPushOff: "התראות לטלפון כבויות", dist: "מרחק מתל אביב", overTlv: "עובר מעל תל אביב עכשיו", fromTlv: "מתל אביב: {x}", voiceTower: "מגדל", voiceReg: "רגיל",
      subQuiet: "שקט מ-{from} עד {to}", subQuietOff: "בלי שעות שקט",
      subPlaces: "{n} מקומות שמורים", subPlacesNone: "אין מקומות שמורים",
      subApp: "גרסה {v} · עברית",
      insNow: "מה קורה עכשיו מעליך", insGo: "חלון טוב לצאת", insNight: "לילה שקט",
      insNowSub: "{n} מטוסים עד 30 ק\"מ · הכי קרוב {name}, {km} ק\"מ", insNow1: "מטוס אחד עד 30 ק\"מ · {name}, {km} ק\"מ",
      insNowNone: "אין מטוסים קרובים כרגע", insNoLoc: "בחרו מיקום כדי לראות מה מעליכם",
      insStale: "אין נתון עדכני", insDemo: "מצב דוגמה — אין נתון אמיתי",
      insGoSub: "{name} יעבור בעוד {t}, {km} ק\"מ ממך", insGoNone: "אין מעבר קרוב ב־15 הדקות הבאות",
      insNightSub: "שקט מ-{from} עד {to} · חירום עדיין מגיע", insNightOff: "שעות השקט כבויות · אפשר להדליק בהגדרות",
      kidMode: "מצב ילד", kidModeHint: "מוסיף למפה כפתור למרכז הילדים. כבוי: כלי הילדים נמצאים רק ב\"גלו\" ובמקטע הזה.",
      labsSw: "להציג את המעבדה", labsSwHint: "כלים ניסיוניים במסך \"גלו\". נפתח לבד אחרי כמה ימים של שימוש.",
      quietMap: "מפה שקטה", quietMapHint: "מפת רקע בצבעים רכים, כדי שהמטוסים יבלטו.",
      skipList: "לדלג לרשימת המטוסים", camList: "לרשימה", camKeys: "חיצים: מטוס הבא · Enter: לפרטים",
      camAt: "{n}, {d} ק\"מ", tlvPin: "נמל התעופה בן גוריון: לוח המראות ונחיתות",
      look: "הסתכלו", over: "מעליך",
      tips: [
        "במסך \"גלו\" יש לוח נתב\"ג, תחנת החלל, משחקים ועוד.",
        "לחיצה ארוכה על התראה עוצרת את הסגירה האוטומטית שלה.",
        "אפשר לסנן את המפה בלחיצה: צבאי, מסוק, רחב גוף, חירום או במעקב.",
        "ברשימת \"הכי קרוב\" אפשר לגרור את הידית למעלה, לרשימה מלאה.",
        "בכרטיס מטוס, \"עוד\" פותח התראה על המטוס הזה והוספה ליומן.",
        "אפשר לשמור עד 3 מקומות להתראות, למשל בית ועבודה, בהגדרות המיקום."
      ]
    },
    en: {
      disc: "Discover", discH: "Discover", close: "Close",
      sNow: "Now", sTlv: "Ben Gurion airport", sMine: "My sky", sPlay: "Play", sSpecial: "Special", sLabs: "Labs",
      labsHint: "New tools we're still learning about. Try them, and tell us if something looks odd.",
      showAll: "Also show tools that don't apply right now", hideCtx: "Hide tools that don't apply right now", ctxOff: "Not relevant right now", lowShort: "Low-flying planes and helicopters do not always appear here.", lowNote: "Low-flying planes, helicopters and planes on the ground do not always appear. When a plane does not appear, no alert comes for it either. Emergencies are not always reported.",
      noiseHub: "Plane noise", noiseNow: "What's that noise?", noisePred: "Expected noise at upcoming passes", noiseMonth: "Monthly noise report",
      noiseHint: "Three ways to look at plane noise: what's passing now, what's expected in the next half hour, and a monthly summary.",
      kids: "Kids center", fb: "Send us feedback",
      fMil: "Military", fHeli: "Helicopter", fWide: "Wide-body", fSos: "Emergency", fFol: "Followed",
      ofN: "{n} of {m}", fAll: "All", fOn: "Filter on: {n} shown · clear", fAllHidden: "The filter is hiding every nearby plane right now.", fClear: "Clear the filter", fOnly: "Only my types · clear", filterLbl: "Filter planes on the map",
      legend: "Legend", mapInfo: "About the map and sources",
      grab: "List height", sheetMin: "Minimize", sheetMax: "Expand", grabPeek: "List minimized", grabHalf: "Half screen", grabFull: "Full screen",
      gpsHeld: "GPS shows you in {p}. GPS is disrupted in this region, so we kept your location as it was.", gpsSaved: "Your saved location is {p}, probably because GPS was disrupted. You can pick a city in settings, or wait for GPS to recover.", gpsReal: "I'm really there", locOld: "Your location is from {t} ago. Planes and alerts use that place.", locNew: "Update location", pushWait: "Waiting for you to allow it in the browser. If no window opened, tap the icon next to the site address and allow notifications.", pushNo: "You did not allow notifications. You can tap again, or allow them from the icon next to the site address.", pushWaitA: "Waiting for you to allow it. If no window opened, allow notifications for the app in the phone settings.", pushNoA: "You did not allow notifications. You can tap again, or allow them for the app in the phone settings.", pushTry: "Trying to register alerts again…", alOn: "Turn on phone alerts", alFol: "Following: {x}", alNone: "You are not following a flight or a plane yet.", noSrc: "The plane source is not responding, no alerts right now", posAge: "Plane position: {s} s old", posOld: "Old position, from {s} s ago", locAge: ["Location from 1 hour ago", "Location from 2 hours ago", "Location from {n} hours ago", "Location from {d}"], locPick: "The place you chose", locAgo: ["{n} minutes", "{n} minutes", "2 hours", "{n} hours", "2 days", "{n} days"], gpsAt: ["Beirut", "Cairo", "Amman"],
      seen: "seen {s} ago", passed: "passed {t} ago", notComing: "no longer heading here", noData: "no current data",
      fromYou: "away", willPass: "Will pass {d} km from you, now", mute: "Mute this plane for 24 hours", waitingAlerts: "{n} alerts waiting", waitingShort: "waiting", moreHint: "More", lessHint: "Less", moreAlerts: "{n} more alerts appeared", moreAlertsSos: "{n} more alerts appeared, including an emergency", moreAlert1: "1 more alert appeared", moreAlertSos1: "1 more emergency alert appeared", muted: "Muted {n} for 24 hours. Emergencies still come through.",
      solo: "Only this plane on the map", soloOff: "Show all planes",
      delWhat: "Deletes everything linked to you, on the phone and the server. Anonymous feedback and usage data go only on their own date. If the admin already downloaded an encrypted backup, that copy stays with them, with your location rounded to about 1 km.", delMore: "What is kept and for how long",
      locClear: "🧹 Clear my location", locSure: "Sure? Tap again to clear", locClearHint: "Deletes it from phone and server, clears the heat map and turns phone notifications off. Saved places stay.", locBusy: "Clearing…", locFail: "There was no confirmation from the server, so your location was not deleted. Try again when you're online.",
      gAlerts: "Overhead alerts", gVoice: "Voice & quiet", gMap: "Map & places", gLoc: "Location & saved places", gKids: "Kids and classroom", gApp: "App and privacy",
      subAlerts: "{x} · within {km} km · {lead} min before", subAlertsNone: "No types picked · within {km} km",
      subVoice: "{style} voice", subVoiceOff: "Voice off", voiceTower: "Tower", voiceReg: "Normal",
      subSound: "Sound on", subSoundOff: "Sound off", subPushOff: "Phone alerts off", dist: "Distance from Tel Aviv", overTlv: "Passing over Tel Aviv now", fromTlv: "From Tel Aviv: {x}",
      subQuiet: "Quiet {from} to {to}", subQuietOff: "No quiet hours",
      subPlaces: "{n} saved places", subPlacesNone: "No saved places",
      subApp: "Version {v} · English",
      insNow: "Above you now", insGo: "A good window to step out", insNight: "A quiet night",
      insNowSub: "{n} planes within 30 km · closest {name}, {km} km", insNow1: "1 plane within 30 km · {name}, {km} km",
      insNowNone: "No planes nearby right now", insNoLoc: "Pick a location to see what's above you",
      insStale: "No up-to-date data", insDemo: "Demo mode — no real data",
      insGoSub: "{name} passes in {t}, {km} km from you", insGoNone: "No close pass in the next 15 minutes",
      insNightSub: "Quiet {from} to {to} · emergencies still come through", insNightOff: "Quiet hours are off · turn them on in settings",
      kidMode: "Kid mode", kidModeHint: "Adds a kids center button to the map. Off: the kids tools are only in Discover and in this section.",
      labsSw: "Show Labs", labsSwHint: "Experimental tools in Discover. Turns on by itself after a few days of use.",
      quietMap: "Quiet map", quietMapHint: "A softer base map, so the planes stand out.",
      skipList: "Skip to the plane list", camList: "List", camKeys: "Arrows: next plane · Enter: details",
      camAt: "{n}, {d} km", tlvPin: "Ben Gurion airport: departures and arrivals board",
      look: "look", over: "above you",
      tips: [
        "Discover has the Ben Gurion board, the space station, games and more.",
        "Press and hold an alert to stop it from closing by itself.",
        "Filter the map with one tap: military, helicopter, wide-body, emergency or followed.",
        "In Closest, drag the handle up for the full list.",
        "In a plane card, \"More\" has alerts for this plane and add to calendar.",
        "You can save up to 3 places for alerts, like home and work, in the location settings."
      ]
    }
  };
  const L8 = () => TX[S.lang === "en" ? "en" : "he"];
  const tx = (k, v = {}) => String(L8()[k] ?? TX.he[k] ?? k).replace(/\{(\w+)\}/g, (_, x) => v[x] ?? "");
  const U = () => { const o = store.get("sky-ui8", {}); return o && typeof o === "object" && !Array.isArray(o) ? o : {}; };
  const setU = (k, v) => { const o = { ...U() }; if (v === undefined) delete o[k]; else o[k] = v; store.set("sky-ui8", o); };
  const safe = fn => function () { try { return fn.apply(this, arguments); } catch (e) { if (window.skyUi8Debug) console.error(e); } };
  const EMOJI = /^(?:\p{Regional_Indicator}{2}|\p{Extended_Pictographic})(?:\uFE0F|\u200D|\p{Extended_Pictographic}|\p{Emoji_Modifier})*\s*/u;
  const deEmoji = s => String(s || "").replace(EMOJI, "");
  const ageOf = p => p.stale ? Math.round((Date.now() - (p.seen || Date.now())) / 1000 + (Number.isFinite(p.ageS) ? p.ageS : 0)) : 0;
  const ago = s => s < 90 ? t("secs", { n: s }) : mins(s);
  const day = (d = new Date()) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;

  // ---------- שמירת הגדרות לפני השינוי (שיפור 20) ----------
  // צילום אחד של כל ההגדרות המקומיות לפני הגרסה הזו. הסידור החדש לא משנה אף ערך, רק את המקום שלו במסך.
  safe(() => {
    if (store.get("sky-bak-247", null)) return;
    const o = {};
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (/^sky-(settings|ideas|theme|welcomed|perm-answers|album)$/.test(k)) o[k] = localStorage.getItem(k); }
    store.set("sky-bak-247", { at: Date.now(), v: typeof APP_VERSION === "string" ? APP_VERSION : "", o });
  })();
  // משתמש ותיק (היו לו הגדרות לפני הביקור הזה): המעבדה פתוחה מיד, כמו שהכלים היו זמינים לו קודם
  if (U().first == null) setU("first", typeof HAD_SETTINGS !== "undefined" && HAD_SETTINGS ? 0 : Date.now());
  const ageDays = () => { const f = U().first || 0; return f ? (Date.now() - f) / 864e5 : 99; };

  // ---------- אייקוני קו (שיפור 10, תיקון 15) ----------
  const P = {
    disc: '<circle cx="12" cy="12" r="9"/><path d="M16.2 7.8 13.6 13.6 7.8 16.2 10.4 10.4z"/>',
    walk: '<circle cx="12.5" cy="4.2" r="1.8"/><path d="M12.3 8 11.5 14 8 21M11.5 14l3.6 2.8.9 4.2M7.6 12.4l4.7-4 4 3.6"/>',
    speak: '<path d="M3.5 9.5H7l5-4v13l-5-4H3.5zM15.4 9.1a4.5 4.5 0 0 1 0 5.8"/>',
    timer: '<circle cx="12" cy="13.5" r="7.5"/><path d="M12 9v4.5h3.2M12 6V3M9.8 3h4.4"/>',
    sun: '<circle cx="12" cy="12" r="4.2"/><path d="M12 5 12 2.5M16.9 7.1 18.7 5.3M19 12 21.5 12M16.9 16.9 18.7 18.7M12 19 12 21.5M7.1 16.9 5.3 18.7M5 12 2.5 12M7.1 7.1 5.3 5.3"/>',
    board: '<rect x="2.5" y="5" width="19" height="14" rx="1.5"/><path d="M6 9.5h6M6 14.5h4.5M15.5 9.5H18M15.5 14.5H18"/>',
    up: '<path d="M3 21h18M20.8 7.5 17.7 6.7 6.2 11.8 3.2 9.9 1.7 10.5 4.9 15.7 11.5 12.8 10.4 17.2 12.4 16.3 15.7 10.9 19.9 9z"/>',
    down: '<path d="M3 21h18M20.5 14.2 19 11.4 7.5 6.3 6.9 2.7 5.5 2.1 3.8 7.9 10.3 10.8 6.3 12.9 8.3 13.8 14.5 12.7 18.7 14.5z"/>',
    chart: '<path d="M3.5 20.5h17M7 20.5v-6M12 20.5v-15M17 20.5v-10"/>',
    pin: '<path d="M12 21.5 6.5 13A6.5 6.5 0 1 1 17.5 13z"/><circle cx="12" cy="9.5" r="2.2"/>',
    plane: '<path d="M12 1.9 12.6 2.5 12.9 3.7 13.1 5.1 13.1 9.5 20.8 14.7 20.8 16 15.3 14 13.1 14.3 12.7 18.3 15.5 20 15.5 21.1 12.4 20.6 12 21.7 11.6 20.6 8.5 21.1 8.5 20 11.3 18.3 11 14.3 8.7 14 3.2 16 3.2 14.7 11 9.5 11 5.1 11.1 3.7 11.4 2.5z"/>',
    bag: '<rect x="3.5" y="8" width="17" height="12" rx="2"/><path d="M9 8V4h6v4M8 8v12M16 8v12"/>',
    book: '<path d="M12 6.5v13M12 6.5 3.5 4.5v13l8.5 2 8.5-2v-13z"/>',
    trophy: '<path d="M7.5 3.5h9v5a4.5 4.5 0 0 1-9 0zM7.5 5H4a3.6 3.6 0 0 0 3.6 4.5M16.5 5H20a3.6 3.6 0 0 1-3.6 4.5M12 13v7.5M8.5 20.5h7"/>',
    cal: '<rect x="4" y="5.5" width="16" height="15" rx="1.5"/><path d="M4 10.5h16M8.5 3v4.5M15.5 3v4.5M13.5 14H16v2.5h-2.5z"/>',
    star: '<path d="M12 2.6 14.5 8.6 20.9 9.1 16 13.3 17.5 19.6 12 16.2 6.5 19.6 8 13.3 3.1 9.1 9.5 8.6z"/>',
    spark: '<path d="M12 8.4 12 2.6M14.5 9.5 16.9 7.1M15.6 12 21.4 12M14.5 14.5 16.9 16.9M12 15.6 12 21.4M9.5 14.5 7.1 16.9M8.4 12 2.6 12M9.5 9.5 7.1 7.1"/>',
    wave: '<path d="M4 10.8v2.4M8 7v10M12 3.8v16.4M16 8.4v7.2M20 10.2v3.6"/>',
    flag: '<path d="M5.5 21.5v-18h13L15.5 8l3 4.5h-13"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2"/>',
    kid: '<circle cx="12" cy="5.5" r="2.8"/><path d="M12 8.3V15M6.5 11h11M8 21l4-6 4 6"/>',
    sat: '<path d="M12.6 8.9 15.1 11.4 11.4 15.1 8.9 12.6zM13.3 13.3 15.3 15.3M17.8 12.7 21.3 16.2 16.2 21.3 12.7 17.8zM10.7 10.7 8.7 8.7M11.3 6.2 7.8 2.7 2.7 7.8 6.2 11.3z"/>',
    jets: '<path d="M6.6 2.4 7.1 4.4 7.3 6.4 7.8 7 10.7 10.4 10.7 11.2 8 11.5 8 11.8 9.2 13.1 9.2 13.8 7.5 13.6 7.2 13.1 6.6 13.1 6 13.1 5.7 13.6 4 13.8 4 13.1 5.2 11.8 5.2 11.5 2.5 11.2 2.5 10.4 5.4 7 5.9 6.4 6.1 4.4zM17.4 9.4 17.9 11.4 18.1 13.4 18.6 14 21.5 17.4 21.5 18.2 18.8 18.5 18.8 18.8 20 20.1 20 20.8 18.3 20.6 18 20.1 17.4 20.1 16.8 20.1 16.5 20.6 14.8 20.8 14.8 20.1 16 18.8 16 18.5 13.3 18.2 13.3 17.4 16.2 14 16.7 13.4 16.9 11.4z"/>',
    fire: '<path d="M12 21.5A6.5 6.5 0 0 1 5.5 15c0-4.5 5-6.5 5.5-12.5 4 2.5 7.5 7 7.5 12.5a6.5 6.5 0 0 1-6.5 6.5zM12 21.5a3 3 0 0 1-3-3c0-2 2-3 3-5 1 2 3 3 3 5a3 3 0 0 1-3 3z"/>',
    cam: '<path d="M3 7.5h4.5l1.5-3h6l1.5 3H21v12H3z"/><circle cx="12" cy="13.2" r="3.8"/>',
    rew: '<path d="M11.5 6v12l-8-6zM20.5 6v12l-8-6z"/>',
    tv: '<rect x="2.5" y="4.5" width="19" height="13" rx="1.5"/><path d="M10 17.5 9 21M14 17.5l1 3.5M7 21h10"/>',
    link: '<g transform="rotate(-45 12 12)"><rect x="1.5" y="8.5" width="12" height="7" rx="3.5"/><rect x="10.5" y="8.5" width="12" height="7" rx="3.5"/></g>',
    grid: '<rect x="3.5" y="3.5" width="7.5" height="7.5" rx="1"/><rect x="13" y="3.5" width="7.5" height="7.5" rx="1"/><rect x="3.5" y="13" width="7.5" height="7.5" rx="1"/><rect x="13" y="13" width="7.5" height="7.5" rx="1"/>',
    users: '<circle cx="9" cy="8" r="3.3"/><path d="M3 20a6 6 0 0 1 12 0M15.5 5.2a3 3 0 0 1 0 5.8M17.5 14.3a6 6 0 0 1 4 5.7"/>',
    chat: '<path d="M3.5 4.5h17v12H12l-4.5 4v-4h-4Z"/>',
    legend: '<circle cx="5" cy="6" r="1.2"/><circle cx="5" cy="12" r="1.2"/><circle cx="5" cy="18" r="1.2"/><path d="M10 6h10M10 12h10M10 18h10"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11.5v5M12 7.6v.2"/>',
    mute: '<path d="M4.5 17H17M7 17v-5M8.5 7.5A5 5 0 0 1 17 11v3M12 6V3.5M10 20.5h4M3.5 4l17 16"/>',
    eye: '<path d="M2.5 12a11 11 0 0 1 19 0 11 11 0 0 1-19 0Z"/><circle cx="12" cy="12" r="2.4"/>',
    filter: '<path d="M3.5 4.5h17L14 12.5v7L10 17v-4.5z"/>'
  };
  const svg = k => `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">${P[k] || ""}</svg>`;

  // ---------- מסך "גלו" (שיפור 1, תיקון 1, מעבדה 18, הקשר 8) ----------
  // כל פריט מפעיל ישירות כלי מ-window.skyTools (כל קובץ ideas רושם את שלו), או אחד משני הכלים של app.js
  const kidMode = () => U().kid === true;
  const issOff = () => window.srcOff?.("CelesTrak") === true; // מקור כבוי: אין כרטיס ואין פנייה, גם אם נשמר מעבר מיום קודם
  const issSoon = () => { const n = U().issNext; return Number.isFinite(n) && n > Date.now() - 3600e3 && n - Date.now() < 48 * 3600e3; };
  const flySeason = () => { const f = window.skyIdeas7?.FLYOVER; if (Array.isArray(f?.route) && f.route.length) return true; const d = new Date(), m = d.getMonth(); return m === 3 || (m === 4 && d.getDate() <= 10); };
  const rescueUp = () => { const rk = window.skyIdeas6?.resKind; if (typeof rk !== "function") return true; for (const p of planes.values()) { try { if (!p.stale && p.km <= 90 && rk(p)) return true; } catch {} } return false; };
  const ITEMS = [
    ["go", "now", "i7:go", "walk"], ["say", "now", "i6:say", "speak"], ["cd", "now", "i6:cd", "timer"],
    ["sky7", "now", "i7:sky", "sun"], ["sky4", "now", "i4:sky", "board"],
    ["tlv", "tlv", "tlv", "board"], ["departs", "tlv", "i2:departs", "up"], ["busy", "tlv", "i3:busy", "chart"],
    ["pickup", "tlv", "i2:pickup", "down", () => S.flights.length > 0], ["spots", "tlv", "i7:spots", "pin"],
    ["my", "mine", "i3:my", "plane"], ["day", "mine", "i7:day", "bag"], ["album", "mine", "album", "book"],
    ["records", "mine", "i2:records", "trophy"], ["week", "mine", "i6:week", "cal"], ["year", "mine", "i7:year", "star"],
    ["mom", "mine", "i6:mom", "spark"], ["noise", "mine", null, "wave"],
    ["challenge", "play", "i2:challenge", "flag"], ["guess", "play", "i6:guess", "target"], ["kids", "play", null, "kid"],
    ["iss", "special", "i7:iss", "sat", issSoon], ["fly", "special", "i7:fly", "jets", flySeason],
    ["res", "special", "i6:res", "fire", rescueUp], ["camera", "special", "i2:camera", "cam"],
    ["replay", "labs", "i7:replay", "rew"], ["wall", "labs", "i7:wall", "tv"], ["link", "labs", "i7:link", "link"],
    ["heat", "labs", "i6:heat", "grid"], ["grp", "labs", "i6:grp", "users"]
  ];
  const SECS = [["now", "sNow"], ["tlv", "sTlv"], ["mine", "sMine"], ["play", "sPlay"], ["special", "sSpecial"]];
  const OWN = { tlv: { label: () => t("tlvOpen"), run: () => openTlv() }, album: { label: () => t("albumOpen"), run: () => openList("album-sheet") } };
  const tool = id => id ? OWN[id] || window.skyTools?.[id] || null : null;
  const useTool = id => { const o = tool(id); if (!o) return; dispatchEvent(new CustomEvent("skytool", { detail: id })); o.run(); };
  const labelOf = ([k, , sel]) => k === "noise" ? tx("noiseHub") : k === "kids" ? tx("kids") : deEmoji(tool(sel)?.label() || "").trim();
  const labsOn = () => U().labs === true || (U().labs !== false && ageDays() >= 3);
  let disc = null, showAllCtx = false, discInert = [], backWatch = 0;
  // כלי שנפתח מ"גלו" ונסגר מחזיר פוקוס לכפתור שכבר מוסתר (מרכז הילדים, משוב בהגדרות). אז הפוקוס חוזר ל"גלו"
  const lost = el => !el || el === document.body || !el.isConnected || !el.getClientRects().length;
  function watchFocusBack() {
    clearInterval(backWatch); const t0 = Date.now(); let opened = false;
    backWatch = setInterval(() => {
      const busy = window.skyBusy?.() || !!document.querySelector(".modal-backdrop:not([hidden]),.kid,#kids-panel,.i2-cam,.tlvboard,.i7-wall");
      if (busy) { opened = true; return; }
      if (!opened && Date.now() - t0 < 3000) return;
      clearInterval(backWatch);
      if (lost(document.activeElement) && (!disc || disc.hidden)) $("nav-disc")?.focus();
    }, 300);
    setTimeout(() => clearInterval(backWatch), 600000);
  }

  // 2.55: שלושה כרטיסי תובנה קודם (מה מעליך / חלון טוב / לילה שקט), שאר הכלים רשימה שקטה מתחת.
  // הכרטיסים הם קיצורים לאותם כלים קיימים (say/go/sky7); שורת הכלי ברשימה מוסתרת רק כשהכרטיס שלו נראה.
  const INSIGHTS = [["say", "insNow", "plane"], ["go", "insGo", "walk"], ["sky7", "insNight", "timer"]];
  const quietOn = () => S.quiet && S.quietFrom !== S.quietTo; // אותה שעה בשני הצדדים: אין שעות שקט, כמו בהתראות עצמן
  const hh = h => String(h).padStart(2, "0") + ":00";
  // תובנה היא טענה על השמיים של המשתמש, אז אותו שומר לשלושת הכרטיסים (say/go/sky7):
  // בדמו הנתון מומצא, בלי מיקום אין "ממך", ונתון ישן/מנותק (כמו fresh() ב-ideas6) לא מנבא מעבר.
  // בכל אלה מצב ריק כן במקום מספר. drawDisc רץ כל 2 שניות כשהמסך פתוח, אז המעבר לישן נראה מיד.
  const insFresh = () => !DEMO && typeof lastDataAt !== "undefined" && Date.now() - lastDataAt < 120000;
  function insightSub(k) {
    if (DEMO) return tx("insDemo");
    if (!S.me) return tx("insNoLoc");
    if (!insFresh()) return tx("insStale");
    if (k === "say") {
      const near = [...planes.values()].filter(p => !p.stale && p.km <= 30).sort((a, b) => a.km - b.km);
      if (!near.length) return tx("insNowNone");
      const p = near[0], v = { n: near.length, name: label(p), km: p.km.toFixed(1) };
      return tx(near.length === 1 ? "insNow1" : "insNowSub", v);
    }
    if (k === "go") {
      const c = [...planes.values()].filter(p => !p.stale && p.motionKnown && p.cpaT > 0 && p.cpaT <= 900 && p.cpaKm <= Math.max(S.near || 3, 3))
        .sort((a, b) => a.cpaT - b.cpaT)[0];
      return c ? tx("insGoSub", { name: label(c), t: mins(c.cpaT), km: Math.max(1, Math.round(c.cpaKm)) }) : tx("insGoNone");
    }
    return quietOn() ? tx("insNightSub", { from: hh(S.quietFrom), to: hh(S.quietTo) }) : tx("insNightOff");
  }
  function buildDisc() {
    if (disc) return disc;
    disc = document.createElement("section");
    disc.id = "discover"; disc.className = "u8-disc"; disc.hidden = true;
    disc.setAttribute("role", "dialog"); disc.setAttribute("aria-modal", "false"); disc.setAttribute("aria-labelledby", "u8-dh");
    disc.innerHTML = `<header class="u8-dhead"><h1 id="u8-dh" tabindex="-1"></h1><button class="x u8-dx"><span aria-hidden="true">✕</span></button></header>`
      + `<div class="u8-insights">` + INSIGHTS.map(([k, , ic]) =>
        `<button class="u8-insight" data-ins="${k}" hidden>${svg(ic)}<span class="u8-ins-tx"><span class="u8-ins-t"></span><span class="u8-ins-s"></span></span><span class="u8-chev" aria-hidden="true">›</span></button>`).join("") + `</div>`
      + SECS.map(([s]) => `<section class="u8-sec" data-sec="${s}" aria-labelledby="u8-s-${s}"><h2 id="u8-s-${s}"></h2><div class="u8-grid"></div></section>`).join("")
      + `<details class="u8-sec u8-labs" data-sec="labs"><summary><h2 id="u8-s-labs"></h2></summary><p class="hint u8-labs-h"></p><div class="u8-grid"></div></details>`
      + `<div class="u8-foot"><button class="u8-all" aria-pressed="false"></button><button class="wide u8-fb">${svg("chat")}<span></span></button></div>`;
    document.body.appendChild(disc);
    for (const it of ITEMS) {
      const grid = disc.querySelector(`[data-sec="${it[1]}"] .u8-grid`);
      grid.insertAdjacentHTML("beforeend", `<button class="u8-it" data-u8="${it[0]}" hidden>${svg(it[3])}<span></span></button>`);
    }
    disc.addEventListener("click", safe(e => {
      if (e.target.closest(".u8-dx")) { closeDisc(true); return; }
      if (e.target.closest(".u8-all")) { showAllCtx = !showAllCtx; drawDisc(); return; }
      if (e.target.closest(".u8-fb")) { closeDisc(false); watchFocusBack(); more().then(() => openFeedback($("fb-open-settings"))).catch(lazyFail); return; }
      const ins = e.target.closest("[data-ins]"); if (ins) { runItem(ins.dataset.ins); return; }
      const b = e.target.closest("[data-u8]"); if (!b) return;
      runItem(b.dataset.u8);
    }));
    return disc;
  }
  function runItem(k) {
    const it = ITEMS.find(x => x[0] === k); if (!it) return;
    closeDisc(false); watchFocusBack();
    openTool(it[2] || k);
  }
  // כל כלי נפתח מכאן לפי השם שלו, גם כשחוזרים אליו אחרי רענון (ideas5.js). false: הקובץ שלו עוד לא נטען
  function openTool(id) {
    if (id !== "noise" && id !== "kids") { if (!tool(id)) return false; useTool(id); return true; }
    if (id === "kids" && !window.skyIdeas?.openKids) return false;
    dispatchEvent(new CustomEvent("skytool", { detail: id }));
    if (id === "noise") noiseHub(); else window.skyIdeas.openKids();
    return true;
  }
  const drawDisc = safe(() => {
    if (!disc) return;
    disc.querySelector("#u8-dh").textContent = tx("discH");
    disc.querySelector(".u8-dx").setAttribute("aria-label", tx("close"));
    for (const [s, k] of [...SECS, ["labs", "sLabs"]]) disc.querySelector(`#u8-s-${s}`).textContent = tx(k);
    disc.querySelector(".u8-labs-h").textContent = tx("labsHint");
    let ctxHidden = 0;
    for (const it of ITEMS) {
      const b = disc.querySelector(`[data-u8="${it[0]}"]`), lab = labelOf(it);
      const have = it[0] === "iss" && issOff() ? false : it[0] === "noise" ? !!(tool("i7:noise") || tool("i2:noise")) : it[0] === "kids" ? !!window.skyIdeas?.openKids : !!tool(it[2]);
      let rel = true; if (it[4]) { try { rel = !!it[4](); } catch { rel = true; } }
      if (have && !rel) ctxHidden++;
      b.hidden = !have || !lab || (!rel && !showAllCtx);
      b.classList.toggle("u8-ctx", !rel);
      const sp = b.querySelector("span"); if (sp.textContent !== lab) sp.textContent = lab;
      if (!rel) b.setAttribute("aria-description", tx("ctxOff")); else b.removeAttribute("aria-description");
    }
    // כרטיס תובנה נראה רק כשהכלי שלו קיים; אז שורתו ברשימה מוסתרת (לא כפילות, ולא איבוד יכולת)
    for (const [k, tk] of INSIGHTS) {
      const card = disc.querySelector(`[data-ins="${k}"]`), row = disc.querySelector(`[data-u8="${k}"]`);
      const have = row && !row.hidden;
      card.hidden = !have;
      if (have) {
        card.querySelector(".u8-ins-t").textContent = tx(tk);
        const sub = insightSub(k), el = card.querySelector(".u8-ins-s");
        if (el.textContent !== sub) el.textContent = sub;
        row.hidden = true;
      }
    }
    for (const sec of disc.querySelectorAll(".u8-sec")) sec.hidden = ![...sec.querySelectorAll(".u8-it")].some(b => !b.hidden);
    const labs = disc.querySelector(".u8-labs");
    if (!labsOn()) labs.hidden = true;
    const all = disc.querySelector(".u8-all");
    all.hidden = !ctxHidden && !showAllCtx; all.textContent = tx(showAllCtx ? "hideCtx" : "showAll"); all.setAttribute("aria-pressed", String(showAllCtx));
    disc.querySelector(".u8-fb span").textContent = tx("fb");
  });
  function navBtn() {
    let b = $("nav-disc");
    if (b) return b;
    const after = $("nav-closest"); if (!after) return null;
    after.insertAdjacentHTML("afterend", `<button id="nav-disc" aria-expanded="false" aria-controls="discover">${svg("disc")}<span></span></button>`);
    b = $("nav-disc"); b.parentElement.classList.add("u8-5");
    b.addEventListener("click", safe(() => { if (disc && !disc.hidden) closeDisc(true); else openDisc(); }));
    // כל כפתור אחר בסרגל סוגר את "גלו" קודם (המפה, הכי קרוב, התראות, הגדרות)
    b.parentElement.addEventListener("click", e => { const n = e.target.closest("a,button"); if (n && n !== b && disc && !disc.hidden) closeDisc(false); }, true);
    return b;
  }
  const navLabel = () => { const b = $("nav-disc"); if (b) b.querySelector("span").textContent = tx("disc"); };
  function openDisc() {
    globalThis.loadIdeas?.();
    buildDisc();
    if (!disc.hidden) return;
    if (location.hash === "#settings") { location.hash = "#home"; try { route(); } catch {} staying = true; addEventListener("hashchange", () => { staying = false; }, { once: true }); } // האירוע מגיע אחרי שהמסך נפתח, ו-route היה סוגר אותו
    try { if (!$("sheet").hidden) unpick(); closeLists(); shutPanels(); } catch {}
    drawDisc();
    disc.hidden = false;
    document.body.classList.add("u8-disc-open");
    // אינרטי על הילדים של #main ולא על #main עצמו: חלונות ideas2 סופרים inert על ילדי body, ולא נוגעים באותו אלמנט.
    // פס הדמו לא אינרטי ולא מוסתר: סימון "המטוסים לא אמיתיים" וכפתור היציאה נשארים נראים ולחיצים גם ב"גלו"
    discInert = [...($("main")?.children || [])].filter(el => !el.inert && el.id !== "demo-bar"); for (const el of discInert) el.inert = true;
    for (const n of document.querySelectorAll(".bottomnav [aria-current]")) n.removeAttribute("aria-current");
    for (const id of ["nav-closest", "nav-alerts", "nav-settings"]) $(id)?.setAttribute("aria-expanded", "false");
    const b = $("nav-disc"); b?.setAttribute("aria-current", "page"); b?.setAttribute("aria-expanded", "true");
    disc.scrollTop = 0;
    disc.querySelector("#u8-dh").focus({ preventScroll: true });
    if (!issChecked) issCheck();
  }
  let staying = false;
  function closeDisc(focusNav) {
    if (!disc || disc.hidden || staying && !focusNav) return;
    disc.hidden = true;
    document.body.classList.remove("u8-disc-open");
    for (const el of discInert) el.inert = false; discInert = [];
    const b = $("nav-disc"); b?.removeAttribute("aria-current"); b?.setAttribute("aria-expanded", "false");
    try { setNav("nav-map"); } catch {}
    if (focusNav) b?.focus();
  }
  addEventListener("keydown", e => {
    if (e.key !== "Escape" || document.querySelector(".modal-backdrop:not([hidden])")) return;
    if (disc && !disc.hidden) { e.stopImmediatePropagation(); closeDisc(true); return; }
    // המקרא והמידע נפתחים עכשיו מתפריט השכבות: הפוקוס חוזר לכפתור השכבות (הכפתורים הישנים מוסתרים)
    const lg = $("legend"), ib = $("infobox");
    if ((lg && !lg.hidden) || (ib && !ib.hidden)) { e.stopImmediatePropagation(); try { shutPanels(); } catch {} $("layers-btn")?.focus(); }
  }, true);
  // תחנת החלל: בודקים פעם ביום אם יש מעבר נראה ב-48 השעות הקרובות (רק כשפותחים את "גלו")
  let issChecked = false;
  async function issCheck() {
    issChecked = true;
    if (issOff() || window.skyLess?.LATER.has("iss")) { issChecked = false; return; }
    if (U().issDay === day() || !S.me) return;
    try {
      await loadJs("sat.js");
      const r = await fetch(`${(typeof API_URL === "string" ? API_URL : "/api").replace(/\/$/, "")}/iss`, { signal: AbortSignal.timeout(10000) });
      const tle = r.ok ? await r.json() : null;
      const ps = tle?.l1 && window.skyIdeas7?.issPasses ? window.skyIdeas7.issPasses(tle, S.me, Date.now(), 2) : [];
      setU("issDay", day()); setU("issNext", ps[0]?.start ?? null);
      drawDisc();
    } catch {}
  }

  // ---------- מרכז רעש אחד (שיפור 12, תיקונים 14, 26) ----------
  // שלושת כלי הרעש במקום אחד. "מה רועש עכשיו" מגיב מיד: פותח את המטוס הרועש בכרטיס ומסביר בהודעה
  function noiseHub() {
    const M = window.skyIdeas2?.modal; if (!M) return;
    const rows = [["now", "noiseNow", "i2:noise"], ["pred", "noisePred", "i4:sky"], ["month", "noiseMonth", "i7:noise"]];
    return M(tx("noiseHub"), `<p class="hint">${esc(tx("noiseHint"))}</p>` + rows.filter(r => tool(r[2])).map(([k, l]) => `<button class="wide u8-nz" data-nz="${k}">${esc(tx(l))}</button>`).join(""), (e, b, close) => {
      const x = e.target.closest("[data-nz]"); if (!x) return;
      const o = rows.find(r => r[0] === x.dataset.nz)?.[2]; if (!o) return;
      close(); useTool(o);
    });
  }

  // ---------- שבבי סינון על המפה (שיפור 4, תיקון 27) ----------
  const FILTERS = [["mil", "fMil", p => planeGroup(p) === "mil"], ["heli", "fHeli", p => planeGroup(p) === "heli"], ["wide", "fWide", p => { const g = planeGroup(p); return g === "wide" || g === "cargo"; }],
    ["sos", "fSos", p => !!p.sos], ["fol", "fFol", p => !!p.followed || isWatched(p) || hexWatched(p.hex)]];
  let flt = new Set((() => { try { return JSON.parse(sessionStorage.getItem("sky-u8f") || "[]"); } catch { return []; } })().filter(k => FILTERS.some(f => f[0] === k)));
  const fltOn = () => flt.size > 0, seenF = {};
  // SCAN-H: בסינון פעיל המונה במפה אומר כמה מתוך כמה, לפי אותו כלל של הרשימה
  globalThis.cntOf = n => { if (!fltOn() && !S.only) return n; const live = [...planes.values()].filter(p => p.km <= 90 && !p.stale); return live.length ? tx("ofN", { n: live.filter(p => (!S.only || p.hot) && passes(p)).length, m: live.length }) : n; };
  const passes = p => !fltOn() || FILTERS.some(([k, , f]) => flt.has(k) && f(p));
  const saveFlt = () => { try { sessionStorage.setItem("sky-u8f", JSON.stringify([...flt])); } catch {} };
  function chipsBox() {
    let box = $("u8-chips");
    if (box) return box;
    const hud = document.querySelector(".hud.top-start"); if (!hud) return null;
    hud.insertAdjacentHTML("beforeend", `<div class="u8-chips" id="u8-chips" role="group"></div>`);
    box = $("u8-chips");
    box.addEventListener("click", safe(e => {
      const b = e.target.closest("button"); if (!b) return;
      if (b.dataset.all) flt.clear();
      if (b.dataset.clr === "only" || b.dataset.all && S.only) { S.only = false; save(); const c = $("only"); if (c) c.checked = false; }
      else if (b.dataset.clr) { flt.clear(); }
      else if (b.dataset.f) { flt.has(b.dataset.f) ? flt.delete(b.dataset.f) : flt.add(b.dataset.f); }
      saveFlt(); drawChips(); try { tick(); if (!$("nearlist").hidden) drawNearList(); } catch {}
    }));
    return box;
  }
  const drawChips = safe(() => {
    const box = chipsBox(); if (!box) return;
    box.setAttribute("aria-label", tx("filterLbl"));
    const live = [...planes.values()].filter(p => p.km <= 90 && !p.stale), shown = live.filter(passes).length;
    // כל שבב נשאר אותו כפתור (מתעדכן במקום), ושבב עם 0 מטוסים נשאר עד שעוברות 30 שניות בלי מטוסים מהסוג:
    // כך לחיצה לא נופלת על שבב שזז או נעלם מתחת לאצבע
    const want = [];
    if (fltOn()) want.push({ key: "clr", clr: "1", txt: tx("fOn", { n: shown }) });
    if (S.only) want.push({ key: "only", clr: "only", txt: tx("fOnly") });
    const now = Date.now();
    for (const [k, l, f] of FILTERS) { const n = live.filter(f).length; if (n) seenF[k] = now; if (n || flt.has(k) || now - (seenF[k] || 0) < 30000) want.push({ key: k, f: k, txt: tx(l), n, on: flt.has(k) }); }
    if (want.length) want.unshift({ key: "all", all: 1, txt: tx("fAll"), on: !fltOn() && !S.only });
    const have = new Map([...box.children].map(b => [b.dataset.key, b]));
    // קודם מוציאים שבבים שכבר לא צריך, ואז מסדרים: הזזה של שבב שבפוקוס מאבדת את הפוקוס
    for (const [k, b] of have) if (!want.some(w => w.key === k)) { if (b.contains(document.activeElement)) box.querySelector(`button:not([data-key="${k}"])`)?.focus(); b.remove(); have.delete(k); }
    want.forEach((w, i) => {
      let b = have.get(w.key);
      if (!b) { b = document.createElement("button"); b.dataset.key = w.key; if (w.all) { b.dataset.all = "1"; b.innerHTML = "<span></span>"; } else if (w.clr) { b.className = "u8-clr"; b.dataset.clr = w.clr; b.innerHTML = svg("filter") + "<span></span>"; } else { b.dataset.f = w.f; b.innerHTML = "<span></span> <b></b>"; } }
      const sp = b.querySelector("span"); if (sp.textContent !== w.txt) sp.textContent = w.txt;
      if (w.all) b.setAttribute("aria-pressed", String(w.on));
      if (w.f) { const nb = b.querySelector("b"), s = String(w.n); if (nb.textContent !== s) nb.textContent = s; b.setAttribute("aria-pressed", String(!!w.on)); }
      if (box.children[i] !== b) box.insertBefore(b, box.children[i] || null);
    });
    box.hidden = !want.length;
  });

  // ---------- מפה: פחות עומס, דהייה, תוויות, "רק המטוס הזה", מעבר במקלדת ----------
  // שיפור 16: בזום רחוק מטוסים שנופלים אחד על השני מתאחדים לנקודה אחת עם "+N"
  // שיפור 17: מטוס שהפסיק לדווח דוהה ומראה "נראה לפני X" במקום להיעלם ולחזור
  // תיקון 9: התווית נמדדת ברוחב האמיתי שלה, כדי שלא תיחתך בקצה המסך
  let solo = null;
  const prio = p => (picked === p.hex ? 1e6 : 0) + (p.sos ? 1e5 : 0) + (p.followed ? 1e4 : 0) + (p.hot ? 1e3 : 0) - (p.km || 0);
  const baseLayout = layoutLabels;
  layoutLabels = function () {
    baseLayout();
    try { decorate(); } catch (e) { if (window.skyUi8Debug) console.error(e); }
  };
  function decorate() {
    const zoom = map.getZoom(), W = map.getSize().x, pts = [];
    for (const p of planes.values()) {
      const el = p.marker?.getElement(); if (!el) continue;
      const off = (solo && p.hex !== solo) || (!passes(p) && picked !== p.hex);
      el.classList.toggle("u8-off", !!off);
      if (off) { if (document.activeElement === el) el.blur(); el.tabIndex = -1; continue; }
      if (el.style.display === "none") continue;
      const ac = el.firstChild, lab = ac?.querySelector?.(".cs");
      // תווית: אם הרוחב האמיתי חורג מהמסך, מזיזים אותה פנימה
      const pt = map.latLngToContainerPoint([p.lat, p.lon]);
      if (lab && (pt.x < 240 || pt.x > W - 240) && !ac.classList.contains("nolab") && lab.offsetWidth) {
        const r = lab.getBoundingClientRect(), m = map.getContainer().getBoundingClientRect();
        const over = r.right - (m.left + W - 4), under = (m.left + 4) - r.left;
        if (over > 0 || under > 0) { const cur = +((lab.style.transform || "").match(/translateX\((-?[\d.]+)px\)/)?.[1] || 0); lab.style.transform = `translateX(${Math.round(cur - Math.max(over, 0) + Math.max(under, 0))}px)`; }
      }
      pts.push({ p, el, pt });
    }
    // איחוד בזום רחוק
    const clus = zoom < 9;
    pts.sort((a, b) => prio(b.p) - prio(a.p));
    const kept = [];
    for (const it of pts) {
      let leader = null;
      if (clus && picked !== it.p.hex && !it.p.sos) for (const k of kept) if (Math.abs(k.pt.x - it.pt.x) < 18 && Math.abs(k.pt.y - it.pt.y) < 18) { leader = k; break; }
      if (leader) { leader.n = (leader.n || 0) + 1; it.el.classList.add("u8-clh"); if (document.activeElement === it.el) it.el.blur(); }
      else { it.el.classList.remove("u8-clh"); kept.push(it); }
    }
    for (const k of kept) { const v = k.n ? "+" + k.n : ""; if ((k.el.dataset.u8n || "") !== v) { if (v) k.el.dataset.u8n = v; else delete k.el.dataset.u8n; } }
    for (const it of pts) if (it.el.classList.contains("u8-clh")) it.el.tabIndex = -1;
    if (kept.length && !kept.some(k => k.el.tabIndex === 0)) [...kept].sort((a, b) => (a.p.km || 0) - (b.p.km || 0))[0].el.tabIndex = 0;
    // "נראה לפני": מטוס ישן מקבל את הגיל שלו בתווית
    for (const { p, el } of pts) {
      const i = el.firstChild?.querySelector?.(".cs i"); if (!i) continue;
      const age = ageOf(p);
      const txt = p.stale && age > 0 ? tx("seen", { s: ago(age) }) : "";
      if ((i.dataset.u8seen || "") !== txt) { if (txt) i.dataset.u8seen = txt; else delete i.dataset.u8seen; }
    }
    document.body.classList.toggle("u8-solo", !!solo);
  }
  try { map.on("zoomend moveend", () => { try { decorate(); } catch {} }); } catch {}
  // תיקון 17: חיצים במקלדת עוברים בין מטוסים (לפי מרחק), במקום Tab דרך כל המפה
  document.addEventListener("keydown", safe(e => {
    const el = e.target.closest?.(".leaflet-marker-icon"); if (!el || !/^Arrow(Left|Right|Up|Down)$/.test(e.key)) return;
    const list = [...planes.values()].filter(p => { const m = p.marker?.getElement(); return m && m.style.display !== "none" && !m.classList.contains("u8-off") && !m.classList.contains("u8-clh"); }).sort((a, b) => a.km - b.km);
    const i = list.findIndex(p => p.marker.getElement() === el); if (i < 0) return;
    const nx = list[(i + (e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : list.length - 1)) % list.length]?.marker.getElement();
    if (!nx) return;
    e.preventDefault(); el.tabIndex = -1; nx.tabIndex = 0; nx.focus();
  }));
  // קישור "לדלג לרשימה" בראש המפה, לקוראי מסך ולמקלדת
  function skipLink() {
    if ($("u8-skip") || !$("main")) return;
    $("main").insertAdjacentHTML("afterbegin", `<a href="#closest" class="u8-skip" id="u8-skip"></a>`);
    $("u8-skip").addEventListener("click", e => { e.preventDefault(); try { lastFocus = $("count"); openList("nearlist"); } catch {} });
  }

  // נמל התעופה במפה: לחיצה פותחת את לוח נתב"ג (שיפור 9)
  let tlvPin = null;
  function airportPin() {
    if (tlvPin || typeof L === "undefined") return;
    tlvPin = L.marker([32.0094, 34.8867], { icon: L.divIcon({ className: "", html: `<div class="u8-apt">${svg("board")}<b>TLV</b></div>`, iconSize: [0, 0] }), keyboard: true, title: tx("tlvPin"), zIndexOffset: -500 }).addTo(map);
    const el = tlvPin.getElement();
    if (el) { el.setAttribute("role", "button"); el.setAttribute("aria-label", tx("tlvPin")); el.tabIndex = -1; el.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openTlv(); } }); }
    tlvPin.on("click", () => openTlv());
  }

  // ---------- רשימת "הכי קרוב" (תיקונים 1, 5, 6, 7, 8, 29; שיפור 3) ----------
  // ממוינת לפי מרחק, מסוננת כמו המפה, ומתעדכנת בלי לבנות את השורות מחדש (לחיצה לא הולכת לאיבוד)
  const baseNearest = nearestPlanes;
  nearestPlanes = function () { const l = baseNearest(); return inList ? l.filter(passes).sort((a, b) => a.km - b.km) : l; };
  let inList = false, touchedAt = 0;
  const baseDrawNear = drawNearList;
  drawNearList = function () {
    inList = true;
    try {
      const list = nearestPlanes(), body = $("nearlist-body");
      if (!list.length && body && fltOn() && baseNearest().length) {
        const h = `<p class="hint">${esc(tx("fAllHidden"))}</p><button class="wide" data-u8clr="1">${esc(tx("fClear"))}</button>`;
        if (body.dataset.k !== h) { body.dataset.k = h; body.innerHTML = h; }
        return;
      }
      if (!list.length || !body) { body?.querySelector(".u8-ul") && (body.dataset.k = ""); baseDrawNear(); return; }
      try { $("nearlist-title").textContent = t(S.me || DEMO ? "nearest" : "areaPlanes");
        let sub = $("near-sub");
        if (!sub) { sub = document.createElement("p"); sub.className = "lsub"; sub.id = "near-sub"; $("nearlist-title").after(sub); }
        if (sub.textContent !== $("status").textContent) sub.textContent = $("status").textContent; } catch {}
      renderRows(body, list);
    } catch (e) { if (window.skyUi8Debug) console.error(e); baseDrawNear(); }
    finally { inList = false; }
  };
  const num = s => `<bdi class="u8-num">${esc(s)}</bdi>`;
  function rowText(p) {
    const when = p.motionKnown && p.cpaT > 0 && p.cpaT < 1800 ? " · " + num(t("in", { t: mins(p.cpaT) })) : "";
    const age = ageOf(p);
    const seen = p.stale && age > 0 ? " · " + esc(tx("seen", { s: ago(age) })) : "";
    const alt = p.altM == null ? "" : " · " + num(fmt(p.altM) + " " + t("m"));
    return `${p.sos && !p.stale ? `<b class="sos-w">${esc(t("sos_" + p.sos))}</b> · ` : ""}<bdi>${esc(typeName(p))}</bdi> · ${esc(dir(p.bearing))}${alt}${when}${seen}`;
  }
  const sosFirst1 = l => { const s = p => !!p.sos && !p.stale; return [...l.filter(s), ...l.filter(p => !s(p))]; }; // חירום תמיד ראשון, בכל מיון (SCAN-73)
  function renderRows(body, list) {
    list = sosFirst1(list);
    let ul = body.querySelector("ul.u8-ul");
    if (!ul) { body.innerHTML = `<ul class="near-ul u8-ul"></ul>`; body.dataset.k = "u8"; ul = body.firstChild; }
    const busy = Date.now() - touchedAt < 2500 || body.contains(document.activeElement) && document.activeElement.matches?.(".near-row");
    const want = list.map(p => p.hex), have = [...ul.children].map(li => li.dataset.hex);
    const sameSet = want.length === have.length && want.every(h => have.includes(h));
    // באמצע נגיעה או פוקוס לא משנים את הסדר ולא מוחקים שורות: רק מעדכנים טקסט
    if (busy && !sameSet && have.length) { for (const li of ul.children) { const p = planes.get(li.dataset.hex); if (p) patchRow(li, p); } return; }
    const byHex = new Map([...ul.children].map(li => [li.dataset.hex, li]));
    list.forEach((p, i) => {
      let li = byHex.get(p.hex);
      if (!li) {
        li = document.createElement("li"); li.dataset.hex = p.hex;
        li.innerHTML = `<button class="near-row" data-hex="${esc(p.hex)}"><svg class="npl" viewBox="-10 -10 20 20" aria-hidden="true"></svg><span class="near-main"><b><bdi></bdi></b><small><span class="u8-t"></span></small></span><span class="near-km"><bdi></bdi><small></small></span></button>`;
      }
      patchRow(li, p);
      if (!busy && ul.children[i] !== li) ul.insertBefore(li, ul.children[i] || null);
      else if (!li.parentNode) ul.appendChild(li);
      byHex.delete(p.hex);
    });
    for (const li of byHex.values()) if (!busy || !planes.has(li.dataset.hex)) li.remove();
  }
  $("nearlist-body")?.addEventListener("click", e => { if (e.target.closest("[data-u8clr]")) { flt.clear(); saveFlt(); drawChips(); try { tick(); drawNearList(); } catch {} ($("nearlist-body").querySelector(".near-row") || $("nearlist-x"))?.focus(); } });
  function patchRow(li, p) {
    const g = planeGroup(p), row = li.querySelector(".near-row"), pl = li.querySelector(".npl"), name = li.querySelector("b bdi"), sm = li.querySelector(".u8-t");
    const sel = typeof picked !== "undefined" && picked === p.hex;
    const sos = !!p.sos && !p.stale, col = sel ? SELECTED_COLOR : sos ? SOS_COLOR : groupColor(g); if (pl.dataset.c !== col) { pl.dataset.c = col; pl.style.setProperty("--c", col); }
    const sh = planeShape(p); if (pl.dataset.s !== sh) { pl.dataset.s = sh; pl.innerHTML = sh; }
    row.classList.toggle("sel", sel);
    if (sel) row.setAttribute("aria-current", "true"); else row.removeAttribute("aria-current");
    const mk = li.querySelector(".sos-mk"); if (sos && !mk) name.parentNode.insertAdjacentHTML("afterbegin", `<span class="sos-mk" aria-hidden="true">!</span>`); else if (!sos && mk) mk.remove();
    const n = label(p); if (name.textContent !== n) name.textContent = n;
    const h = rowText(p); if (sm.dataset.k !== h) { sm.dataset.k = h; sm.innerHTML = h; }
    const km = li.querySelector(".near-km bdi"), unit = li.querySelector(".near-km small");
    const kv = p.km.toFixed(1); if (km.textContent !== kv) km.textContent = kv;
    if (unit && unit.textContent !== t("km")) unit.textContent = t("km");
    li.classList.toggle("u8-old", !!p.stale);
  }
  // גובה הרשימה: שלושה מצבים, ידית וגרירה (שיפור 3)
  // לחיצת עכבר/עט ששוחררה מחוץ לאלמנט: אין pointerup, אז הגרירה הישנה מתבטלת בתנועה הבאה
  const released = e => e.pointerType !== "touch" && e.buttons === 0;
  // אצבע שנייה בזמן גרירה: מתעלמים. לחיצה ראשית חדשה: הקודמת כבר נגמרה, גם אם ה-pointerup אבד בציור מחדש
  const busy = (d, e) => d && d.id !== e.pointerId && !e.isPrimary;
  // לוכדים רק כשהגרירה התחילה, ואת המכל: לכידה בלחיצה גונבת מהכפתור את ה-click של העכבר,
  // ולכידה של מה שנלחץ הולכת לאיבוד כשהתוכן מצויר מחדש באמצע גרירה
  const hold = (d, el, e) => { if (!d.cap) { d.cap = true; try { el.setPointerCapture(e.pointerId); } catch {} } };
  // עכבר ועט: בלי לכידה, משיכה מהירה יוצאת מהידית לפני הסף והולכת לאיבוד. לוכדים את מה שנלחץ, כדי שה-click יישאר שלו
  let pressed = null;
  const grip = e => { if (e.pointerType !== "touch") try { e.target.setPointerCapture(e.pointerId); pressed = e.target.closest("button") || e.target; } catch {} };
  addEventListener("pointerdown", () => { pressed = null; }, true);
  // בגלל הלכידה ה-click מגיע גם כשמשחררים רחוק: שחרור מחוץ למה שנלחץ מבטל את הלחיצה, כמו בכפתור רגיל
  addEventListener("pointerup", e => {
    const r = pressed?.getBoundingClientRect(); pressed = null;
    if (!r || e.clientX >= r.left - 8 && e.clientX <= r.right + 8 && e.clientY >= r.top - 8 && e.clientY <= r.bottom + 8) return;
    const stop = c => { c.preventDefault(); c.stopImmediatePropagation(); };
    addEventListener("click", stop, { capture: true, once: true }); setTimeout(() => removeEventListener("click", stop, true), 50);
  }, true);
  // עד 24px בעכבר זו עדיין לחיצה עם יד לא יציבה, לא גרירה
  const slop = e => e.pointerType === "touch" ? 8 : 24;
  const SNAPS = ["peek", "half", "full"];
  function grab() {
    const nl = $("nearlist"); if (!nl || $("u8-grab")) return;
    nl.dataset.snap = SNAPS.includes(U().snap) ? U().snap : "half";
    nl.insertAdjacentHTML("afterbegin", `<button class="u8-grab" id="u8-grab" aria-controls="nearlist-body"></button>`);
    const g = $("u8-grab");
    const set = s => { nl.dataset.snap = s; setU("snap", s); g.setAttribute("aria-label", tx("grab") + ": " + tx(s === "peek" ? "grabPeek" : s === "half" ? "grabHalf" : "grabFull")); };
    set(nl.dataset.snap);
    g.addEventListener("click", () => { if (Date.now() < (g.dataset.sup || 0)) return; set(SNAPS[(SNAPS.indexOf(nl.dataset.snap) + 1) % 3]); });
    for (const ev of ["pointerdown", "wheel", "touchstart", "scroll"]) nl.addEventListener(ev, () => { touchedAt = Date.now(); }, { passive: true, capture: true });
    let d = null;
    nl.addEventListener("pointerdown", e => {
      if (busy(d, e) || e.target.closest(".x")) return;
      const y = e.clientY; if (y - nl.getBoundingClientRect().top > 84 || nl.classList.contains("min")) return;
      d = { y0: y, dy: 0, id: e.pointerId, at: Date.now() }; e.stopPropagation(); grip(e);
    });
    nl.addEventListener("touchstart", e => e.stopPropagation(), { passive: true });
    nl.addEventListener("pointermove", e => { if (!d || e.pointerId !== d.id) return; if (released(e)) { d = null; nl.style.transition = ""; nl.style.transform = ""; return; } d.dy = e.clientY - d.y0; if (Math.abs(d.dy) > slop(e)) hold(d, nl, e); if (Math.abs(d.dy) > 8) { e.preventDefault(); nl.style.transition = "none"; nl.style.transform = `translateY(${Math.max(0, d.dy)}px)`; } });
    const endNl = e => {
      if (!d || e.pointerId !== d.id) return; const dy = d.dy, flick = dy / Math.max(1, Date.now() - d.at); d = null;
      nl.style.transition = ""; nl.style.transform = "";
      if (Math.abs(dy) > 24) g.dataset.sup = Date.now() + 400; // ה-click שאחרי גרירה לא מקדם snap שוב
      const i = SNAPS.indexOf(nl.dataset.snap);
      if (dy < -40 || (dy < -24 && flick < -0.5)) set(SNAPS[Math.min(2, i + (dy < -220 || flick < -1 ? 2 : 1))]);
      else if (dy > 60 || (dy > 24 && flick > 0.5)) { if (i === 0) { set("half"); try { dismissPanel(nl); } catch { closeLists(); } } else set(SNAPS[Math.max(0, i - (dy > 260 || flick > 1 ? 2 : 1))]); }
    };
    nl.addEventListener("pointerup", endNl);
    nl.addEventListener("pointercancel", e => { if (d && e.pointerId === d.id) { d = null; nl.style.transition = ""; nl.style.transform = ""; } });
  }

  // ---------- כרטיס מטוס (שיפור 5, תיקונים 14, 18, 29) ----------
  // "מעליך בעוד X ולאן להסתכל" בראש הכרטיס, לפני התמונה; התראה כפולה על אותו מטוס מוסתרת
  // בלי מיקום המרחקים נמדדים מתל אביב, ולכן לא כותבים "ממך" ו"מעליך"
  const here = () => !!(S.me || DEMO);
  for (const l of ["he", "en"]) { const own = TXT[l].dist; Object.defineProperty(TXT[l], "dist", { configurable: true, enumerable: true, get: () => here() ? own : TX[l].dist }); }
  document.addEventListener("change", e => { if (e.target.closest?.("#settings")) setTimeout(groupSubs); });
  const baseSheet = drawSheet;
  drawSheet = function () {
    baseSheet();
    try {
      const sh = $("sheet"), p = planes.get(picked); if (!sh) return;
      if (!p) { sh.querySelector(":scope > .u8-sky")?.remove(); return; } // המטוס יצא מהטווח: השורה הישנה לא נשארת מעל "המטוס כבר לא כאן"
      // השורה עוברת לראש הכרטיס כאלמנט משלה, לפני התמונה והשם (בלי flex/order, שלא התנהג אחיד בכל הדפדפנים)
      const sky = sh.querySelector(".live .skyline"), top = sh.querySelector(":scope > .top");
      let u = sh.querySelector(":scope > .u8-sky");
      if (sky && top) {
        const eta = p.cpaT > 0 && p.cpaT < 1800 ? t("eta", { t: mins(p.cpaT), d: p.cpaKm.toFixed(1) }) : p.km < 3 ? here() ? t("overNow") : tx("overTlv") : "";
        const parts = [eta, lookLine(p)].filter(Boolean).join(" · "), txt = here() || !parts || eta === tx("overTlv") ? parts : tx("fromTlv", { x: parts });
        if (!u) { u = document.createElement("p"); u.className = "skyline u8-sky"; }
        if (u.nextElementSibling !== top) sh.insertBefore(u, top);
        if (u.dataset.u8 !== txt) { u.dataset.u8 = txt; u.innerHTML = svg("eye") + `<span>${esc(txt)}</span>`; }
      } else u?.remove();
      let dl = sh.querySelector(".live .dline");
      if (!dl) { dl = document.createElement("p"); dl.className = "dline"; sh.querySelector(".live")?.appendChild(dl); }
      if (dl && dl.textContent !== $("status").textContent) dl.textContent = $("status").textContent;
      // גיל המיקום של המטוס הזה (p.t0), לא של המשיכה האחרונה (SCAN-77). מעל 30 שניות כתוב שהמיקום ישן
      let pa = sh.querySelector(".live .u8-posage");
      if (!pa) { pa = document.createElement("p"); pa.className = "dline u8-posage"; dl?.before(pa); }
      const age = Math.max(0, Math.round((Date.now() - p.t0) / 1000));
      pa.classList.toggle("old", age > 30); pa.textContent = tx(age > 30 ? "posOld" : "posAge", { s: age });
      for (const b of sh.querySelectorAll(".sheet-btns button, .smbox button")) { const s = deEmoji(b.textContent); if (s !== b.textContent) b.textContent = s; }
      // שתי התראות כמעט זהות: "התראה על הטיסה" בכפתור הראשי, ו"על המטוס הזה" רק כשאין מספר טיסה או כשכבר דלוקה
      const w = sh.querySelector(".watch"), pw = sh.querySelector(".pwatch"), hint = sh.querySelector(".smhint");
      if (pw) { const dup = w && !w.hidden && pw.getAttribute("aria-pressed") !== "true"; pw.hidden = pw.hidden || dup; if (hint) hint.hidden = pw.hidden; }
      let so = sh.querySelector(".u8-solo-b");
      const box = sh.querySelector(".smbox");
      if (box && !so) { box.insertAdjacentHTML("afterbegin", `<button class="u8-solo-b" aria-pressed="false"></button>`); so = box.querySelector(".u8-solo-b"); so.addEventListener("click", () => { solo = solo ? null : picked; drawSheet(); try { tick(); } catch {} }); }
      if (so) { const on = solo === picked; so.textContent = tx(on ? "soloOff" : "solo"); so.setAttribute("aria-pressed", String(on)); }
    } catch (e) { if (window.skyUi8Debug) console.error(e); }
  };
  const basePick = pick;
  pick = function (hex) { if (solo && solo !== hex) solo = null; closeDisc(false); return basePick.apply(this, arguments); };
  const baseUnpick = unpick;
  unpick = function () { solo = null; return baseUnpick.apply(this, arguments); };

  // ---------- התראות (שיפור 6, 7; תיקונים 10, 21, 28, 29) ----------
  const single = () => { try { return alertLocs().length <= 1; } catch { return true; } };
  const baseShow = showAlert;
  showAlert = function (p, cat, when, soon, stage, g = p, loc = null) {
    const r = baseShow.apply(this, arguments);
    const b = $("alerts").firstElementChild;
    try { glance(b, p, when, g, loc); } catch (e) { if (window.skyUi8Debug) console.error(e); }
    if (b?.dataset.hex === p.hex) alive(b, p, g, loc);
    reveal();
    return r;
  };
  function alive(b, p, g, loc) {
    b.__live = { p, loc, sos: p.sos, at: Date.now(), near: nearFor(p), km: g.km, min: g.km, minAt: Date.now(), coming: true, // near: הרדיוס שהיה כשההתראה נוצרה
      pass: p.motionKnown && p.kmh >= 50 ? Date.now() + Math.max(0, g.cpaT || 0) * 1000 : NaN }; // pass: מתי הוא אמור לעבור הכי קרוב; בלי תנועה ידועה אין צפי
    b.__say = () => say(b.__live);
  }
  // התראה שחיכתה מאחורי חלון, או כשהאפליקציה הייתה ברקע, מתעדכנת ברגע שהיא נראית: עד אז הטקסט שלה כבר ישן
  // +N יחיד על ההתראה העליונה, מתעדכן בכל שינוי רשימה (סגירה/בחירה/פקיעה/הופעה).
  // הנדחקות נמחקות, לא מחכות: "הופיעו". ירידה להתראה אחת מאפסת את המונה, לא רק ריקון מלא.
  // אידמפוטנטי: reveal רץ גם בטיימר, ו-badge נכון לא נכתב מחדש (קורא מסך לא שומע שוב).
  window.syncAlertMore = () => { try {
    const box = $("alerts"); if (!box) return;
    if (box.children.length <= 1) alertOver = alertSos = 0;
    const top = box.firstElementChild, cur = [...box.querySelectorAll(".alert-more")];
    if (!alertOver || !top) { cur.forEach(m => m.remove()); return; }
    const want = "+" + alertOver, lbl = tx(alertOver === 1 ? (alertSos ? "moreAlertSos1" : "moreAlert1") : (alertSos ? "moreAlertsSos" : "moreAlerts"), { n: alertOver });
    if (cur.length === 1 && cur[0].parentElement === top && cur[0].textContent === want
      && cur[0].getAttribute("aria-label") === lbl && cur[0].classList.contains("sos") === !!alertSos) return;
    cur.forEach(m => m.remove());
    top.insertAdjacentHTML("beforeend", `<span class="alert-more${alertSos ? " sos" : ""}" role="status" aria-label="${esc(lbl)}">${want}</span>`);
  } catch (e) { if (window.skyUi8Debug) console.error(e); } };
  const reveal = safe(() => {
    window.syncAlertMore();
    // התראה שמוסתרת מאחורי חלון/גיליון לא נעלמת בשקט: מספר על כפתור ההתראות בניווט
    const hiddenN = [...($("alerts")?.children || [])].filter(b => getComputedStyle(b).display === "none").length;
    const nav = $("nav-alerts");
    if (nav?.querySelector && nav.appendChild) {
      let badge = nav.querySelector(".nav-alert-badge");
      if (hiddenN && !badge) { badge = document.createElement("span"); badge.className = "nav-alert-badge"; badge.setAttribute("aria-hidden", "true"); nav.appendChild(badge); }
      if (badge) { if (badge.hidden !== !hiddenN) badge.hidden = !hiddenN; if (hiddenN && badge.textContent !== hiddenN + " " + tx("waitingShort")) badge.textContent = hiddenN + " " + tx("waitingShort"); } // רק בשינוי: כתיבת hidden זהה מפעילה את ה-MutationObserver של reveal בלולאה
      const lbl = hiddenN ? tx("waitingAlerts", { n: hiddenN }) : null;
      if (lbl) nav.setAttribute("aria-label", lbl); else nav.removeAttribute("aria-label");
    }
    for (const b of [...($("alerts")?.children || [])]) {
      const l = b.__live; if (!l) continue;
      if (document.hidden || getComputedStyle(b).display === "none") { l.waited = true; watch(l); }
      else if (l.waited) l.waited = !refresh(b, l); // אין עדיין מידע עדכני (חזרה מהרקע): מנסים שוב עד שמגיע דיווח
    }
  });
  // המצב עכשיו. בלי דיווח מהדקה האחרונה, או כשהמיקום לא אושר, אין מיקום להראות (כמו ב-checkAlerts)
  function watch(l) {
    const q = planes.get(l.p.hex); if (!q || q.suspect || q.gnd || Date.now() - q.t0 > 60000) return null;
    enrich(q);
    const g = l.loc && l.loc.id !== "me" ? geom(q, l.loc.ll) : q, near = Math.max(l.near, nearFor(q));
    // gaps: זמנים שלא מדדנו בהם (מסך כבוי), ובמהירות שלו הוא היה מספיק להיכנס לרדיוס ולצאת
    const from = l.t || l.at, now = Date.now();
    if (now - from > 15000 && l.km + g.km - 2 * near <= q.kmh * (now - from) / 3.6e6 * 1.2) (l.gaps ||= []).push([from, now]);
    l.t = now; l.km = g.km;
    if (g.km < l.min) { l.min = g.km; l.minAt = Date.now(); }
    const here = g.km <= OVER_KM || g.km <= near && (!q.motionKnown || q.kmh < 50); // איטי או מרחף ברדיוס: עדיין כאן
    const coming = !here && q.motionKnown && g.cpaT > 0 && g.cpaKm <= near;
    l.coming = here || coming;
    return { q, g, near, here, coming };
  }
  // לפני כמה שניות עבר הכי קרוב, או null אם לא התקרב. לפי המרחק שנמדד בזמן ההמתנה, ואם המעבר נפל בזמן שלא נמדד: אחורה מהכיוון והמהירות
  function passedSec(l, { q, g, near }) {
    const a = (g.bearing - (q.hdg ?? q.track)) * Math.PI / 180, back = q.motionKnown && Math.cos(a) > 0 ? g.km * Math.cos(a) / q.kmh * 3600 : NaN;
    const at = Date.now() - back * 1000;
    if (g.km * Math.abs(Math.sin(a)) <= near && l.gaps?.some(([f, to]) => at >= f - 5000 && at <= to + 5000)) return back;
    return l.min <= near ? (Date.now() - l.minAt) / 1000 : null;
  }
  // מה להקריא על התראה שחיכתה, או null לשתיקה: כבר עבר, לא בדרך, או שאין מה להגיד עליו. בלי מידע עדכני אין מרחק וכיוון (g: null)
  function say(l) {
    const n = watch(l), p = planes.get(l.p.hex) || l.p;
    if (!n) return p.gnd || Date.now() - (l.pass || l.at) > 60000 || !l.coming && l.min > l.near || !(p.call || p.reg || p.owner || typeName(p) !== t("aircraft")) ? null : { p, g: null };
    if (n.coming) return { p, when: t("in", { t: mins(n.g.cpaT) }), soon: true, g: n.g };
    return n.here ? { p, when: t("now"), soon: false, g: n.g } : null;
  }
  function refresh(b, l) {
    const n = watch(l), cur = planes.get(l.p.hex) || l.p, sos = cur.sos || l.sos, p = { ...cur, sos }; // תשובה ישנה מהשרת לא מבטלת מצוקה
    const late = (Date.now() - l.pass) / 1000, ago = n ? passedSec(l, n) : late > 0 && (l.coming || l.min <= l.near) && !cur.gnd ? late : null;
    const when = sos ? (n ? t("now") : tx("noData")) : n?.here ? t("now") : n?.coming ? t("in", { t: mins(n.g.cpaT) }) : ago != null ? tx("passed", { t: mins(ago) }) : tx(n || cur.gnd ? "notComing" : "noData");
    b.classList.toggle("over", !!n?.here && !sos);
    glance(b, p, when, n?.g || null, l.loc);
    return !!n || !planes.has(l.p.hex);
  }
  // שינוי חלון נתפס לפני הציור, כדי שהטקסט הישן לא יהבהב; הטיימר מכסה סיבוב מסך וחלונות שמוסיפים ומסירים אלמנטים
  if (typeof MutationObserver === "function" && $("alerts")) {
    new MutationObserver(reveal).observe(document.body, { subtree: true, attributes: true, attributeFilter: ["hidden", "class"] });
    new MutationObserver(reveal).observe($("alerts"), { childList: true });
  }
  // התראה שקפצה לפני שהקובץ הזה נטען מקבלת את אותו נוסח ואותו עדכון
  for (const b of [...($("alerts")?.children || [])]) if (b.__a && !b.__live) { alive(b, ...b.__a); b.__live.waited = true; }
  reveal();
  document.addEventListener("visibilitychange", reveal); addEventListener("resize", reveal); setInterval(reveal, 500);
  function glance(b, p, when, g, loc) {
    if (!b || b.dataset.hex !== p.hex) return;
    const txt = b.querySelector(".alert-txt"); if (!txt) return;
    // "לאן להסתכל": המרחק והכיוון של המטוס עכשיו. בלי g הוא כבר לא ברשימה, ואין מה להראות
    const d = g?.km, pass = g && p.motionKnown && g.cpaT > 0 && d >= 2 && d - g.cpaKm >= 1 ? esc(tx("willPass", { d: g.cpaKm.toFixed(1).replace(/\.0$/, "") })) + " " : "";
    const where = !g ? "" : d >= 2 ? `${num((d < 10 ? d.toFixed(1) : Math.round(d)) + " " + t("km"))}${pass ? " " + esc(tx("fromYou")) + " ·" : ""} ${esc(dir(g.bearing))}` : esc(tx("over"));
    const sos = p.sos ? `<b class="alert-sos">${esc(t("sos_" + p.sos))}</b>` : "";
    const place = !single() && loc ? `<span class="u8-place"><bdi>${esc(loc.name || t("myLoc"))}</bdi></span>` : "";
    const html = `${sos}<b class="u8-g1"><bdi>${esc(typeName(p))}</bdi> · ${num(when)}</b><span class="u8-low">${place}<span class="u8-g2">${pass}${where}</span></span>`;
    if (b.__html !== html) txt.innerHTML = b.__html = html; // אותו טקסט לא נכתב שוב: קורא מסך היה מקריא אותו מחדש
    if (!b.querySelector(".u8-mute")) {
      b.querySelector(".alert-x")?.insertAdjacentHTML("beforebegin", `<button class="u8-mute" aria-label="${esc(tx("mute"))}" title="${esc(tx("mute"))}">${svg("mute")}</button>`);
    }
  }
  $("alerts")?.addEventListener("click", safe(e => {
    const m = e.target.closest(".u8-mute"); if (!m) return;
    e.stopPropagation(); e.preventDefault();
    const b = m.closest(".alert"), hex = b?.dataset.hex; if (!hex) return;
    if (typeof topTap === "function" && !topTap(b, e)) return;
    globalThis.skyMute = globalThis.skyMute || {};
    globalThis.skyMute[hex] = Date.now() + 864e5;
    try { navigator.serviceWorker?.ready.then(r => r.active?.postMessage({ muteHex: hex })).catch(() => {}); } catch {}
    try { stopAlertSound(true, hex); } catch {}
    const p = planes.get(hex); try { dismissAlert(b); } catch { b.remove(); try { syncAlertMore(); } catch {} }
    note(tx("muted", { n: p ? label(p) : hex.toUpperCase() }), false, "win");
  }), true);
  // תיקון 21: בהתראה לטלפון, השורה "המיקום שלי" רק כשיש יותר ממקום אחד
  const basePush = pushNote;
  pushNote = function (p, cat, when, soon, g = p, loc = null) {
    const r = basePush.apply(this, arguments);
    try { if (single() && r?.[1]?.body) r[1].body = r[1].body.split("\n").slice(1).join("\n"); } catch {}
    return r;
  };
  // שיפור 19, 21: לכל היותר הודעת קידום אחת ביום, ואף אחת ביום הראשון
  const baseNote = note;
  note = function (text, retry, kind) {
    if (kind === "promo") { if (U().hintDay === day() || ageDays() < 1) return; setU("hintDay", day()); }
    return baseNote.apply(this, arguments);
  };
  function dailyHint() {
    if (DEMO || ageDays() < 1 || U().hintDay === day() || document.hidden || !$("welcome")?.hidden || !$("note")?.hidden) return;
    const tips = L8().tips, i = (U().tipN || 0) % tips.length;
    setU("tipN", i + 1);
    note(tips[i], false, "promo");
  }

  // ---------- הגדרות ב-4 שורות מקובצות (2.55, שלב C; לפני כן 5 מקטעים, שיפור 14) ----------
  // מידע לפני כפתורים: כל שורה היא כותרת + שורת מצב חיה, וכל פקד קיים נשאר נגיש בתוך הקבוצה שלו.
  // הצמתים עצמם עוברים מקום (לא נבנים מחדש), כך שכל מזהה, מאזין ולוגיקה ממשיכים לעבוד.
  const lineOf = id => $(id)?.closest(".line");
  function moveLine(id, target, before) {
    const ln = loose(lineOf(id)); if (!ln || !target || ln.parentNode === target) return;
    const hint = ln.nextElementSibling?.matches?.("p.hint") && !ln.nextElementSibling.querySelector("button,select,input") ? ln.nextElementSibling : null;
    if (before && before.parentNode === target) { target.insertBefore(ln, before); if (hint) target.insertBefore(hint, before); }
    else { target.appendChild(ln); if (hint) target.appendChild(hint); }
  }
  const G4 = [["alerts", "gAlerts"], ["voice", "gVoice"], ["map", "gMap"], ["app", "gApp"]];
  let setOpenApplied = false;
  // חיפוש בהגדרות פותח קבוצות בעצמו (ideas5): toggle בזמן חיפוש לא נשמר ל-setOpen,
  // אחרת החיפוש מזהם את מצב הפתיחה של המשתמש. ניקוי/יציאה משחזרים את המצב שלפני החיפוש (ideas5),
  // וה-toggle של השחזור עצמו כבר אחרי הניקוי, אז הוא שומר בדיוק את המצב המשוחזר.
  const searchingSettings = () => !!$("set-search")?.value.trim();
  function group4(body, key) {
    let g = body.querySelector(`:scope > details.group[data-u8g2="${key}"]`);
    if (!g) {
      g = document.createElement("details");
      g.className = "group u8-g4"; g.dataset.u8g2 = key;
      g.innerHTML = `<summary><span class="u8-gt"><h2></h2><span class="u8-gsub"></span></span></summary>`;
      body.appendChild(g);
      // מצב פתוח/סגור נשמר במעבר מסך ובמזעור; הקשה שנייה על השורה סוגרת (details מובנה)
      g.addEventListener("toggle", () => {
        if (!setOpenApplied || searchingSettings()) return;
        const open = G4.map(([k]) => k).filter(k => body.querySelector(`[data-u8g2="${k}"]`)?.open);
        setU("setOpen", open);
      });
    }
    return g;
  }
  const moveKids = (src, dst) => { if (src && src !== dst) for (const el of [...src.children]) if (el.tagName !== "SUMMARY") dst.appendChild(el); };
  const subHead = (dst, key, before) => {
    let h = dst.querySelector(`:scope > h3[data-u8h="${key}"]`);
    if (!h) { h = document.createElement("h3"); h.className = "cat-h"; h.dataset.u8h = key; dst.insertBefore(h, before || null); }
    h.textContent = tx(key);
    return h;
  };
  function groupSubs() {
    const body = document.querySelector("#settings .setbody"); if (!body) return;
    const set = (key, text) => { const el = body.querySelector(`[data-u8g2="${key}"] .u8-gsub`); if (el && el.textContent !== text) el.textContent = text; };
    const x = window.skyLess?.summary ? window.skyLess.summary() : CATS.filter(c => S.alerts?.includes(c.id)).map(catName).join(", ");
    set("alerts", (pushLive || DEMO ? "" : tx("subPushOff") + " · ") + (x ? tx("subAlerts", { x, km: S.near, lead: S.lead }) : tx("subAlertsNone", { km: S.near })));
    set("voice", tx(S.sound ? "subSound" : "subSoundOff") + " · " + (S.voice ? tx("subVoice", { style: tx(S.voiceStyle === "tower" ? "voiceTower" : "voiceReg") }) : tx("subVoiceOff"))
      + " · " + (quietOn() ? tx("subQuiet", { from: hh(S.quietFrom), to: hh(S.quietTo) }) : tx("subQuietOff")));
    const layer = $("layer")?.selectedOptions?.[0]?.textContent?.trim();
    const places = document.querySelectorAll("#places .place-item").length;
    set("map", [layer, places ? tx("subPlaces", { n: places }) : tx("subPlacesNone")].filter(Boolean).join(" · "));
    set("app", tx("subApp", { v: typeof APP_VERSION === "string" ? APP_VERSION : "" }));
  }
  // הסבר ארוך מקופל לשתי שורות עם "עוד" (מהפך צפיפות 28.12): סטטוס ואזהרה נשארים גלויים
  function foldHints() {
    // רצף הסברים: הראשון מקופל, ההמשך מוסתר עד "עוד" (QA 28.12)
    for (const el of document.querySelectorAll("#settings .hint:not(#u8-low-set)")) {
      const prev = el.previousElementSibling;
      if (prev?.classList.contains("hint") && !el.querySelector("a") && !el.classList.contains("warn") && !prev.classList.contains("warn")) el.classList.add("hint-cont");
    }
    for (const el of document.querySelectorAll("#settings .hint")) {
      if (el.classList.contains("warn") || el.id === "push-status" || el.id === "u8-low-set" || el.id === "where" || el.id === "version" || el.querySelector("button,select,input,a")) continue;
      const long = el.textContent.trim().length > (el.closest("#cats") ? 40 : 90);
      if (long && !el.dataset.fold) {
        el.dataset.fold = "1"; el.classList.add("hint-fold");
        el.tabIndex = 0; el.setAttribute("role", "button"); el.setAttribute("aria-expanded", "false");
        const toggle = () => { const open = el.classList.toggle("open"); el.parentElement?.classList.toggle("hints-open", open); el.setAttribute("aria-expanded", String(open)); el.dataset.more = tx(open ? "lessHint" : "moreHint"); };
        el.addEventListener("click", toggle);
        el.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(); } });
      }
      if (el.dataset.fold) {
        el.classList.toggle("hint-fold", long);
        if (!long) el.classList.remove("open");
        el.dataset.more = tx(el.classList.contains("open") ? "lessHint" : "moreHint");
      }
    }
  }
  const regroup = safe(() => {
    const body = document.querySelector("#settings .setbody"); if (!body) return;
    const srcOf = id => { const g = $(id)?.closest("details.group"); return g && !g.dataset.u8g2 ? g : null; };
    const [alertsG, voiceG, mapG, appG] = G4.map(([k]) => group4(body, k));
    for (const [k, tk] of G4) body.querySelector(`[data-u8g2="${k}"] summary h2`).textContent = tx(tk);
    // סדר קבוע אחרי החיפוש, בלי לגעת ב-DOM כשהסדר כבר נכון (פוקוס וגלילה לא אובדים)
    const order = [body.querySelector(":scope > .set-search"), alertsG, voiceG, mapG, appG].filter(Boolean);
    if (order.some((el, i) => i && order[i - 1].nextElementSibling !== el))
      for (const el of order) body.appendChild(el);
    // מעבר חד-פעמי מהקבוצות הישנות; קבוצה זרה מאוחרת מתרוקנת לאפליקציה, שום פקד לא אובד
    const srcAlerts = srcOf("push-btn"), srcMap = srcOf("layer"), srcLoc = srcOf("where"), srcApp = srcOf("delete-data");
    if (srcAlerts) {
      const snd = $("quiet")?.closest("details.sub");
      if (snd && srcAlerts.contains(snd)) { moveKids(snd, voiceG); snd.remove(); }
      moveKids(srcAlerts, alertsG);
    }
    if (srcMap) moveKids(srcMap, mapG);
    if (srcLoc) { subHead(mapG, "gLoc"); moveKids(srcLoc, mapG); }
    const langLine = lineOf("lang");
    if (langLine && langLine.parentNode !== appG) appG.prepend(langLine);
    const kidsHead = subHead(appG, "gKids", appG.querySelector(":scope > .hint, :scope > .wide"));
    if (!$("u8-kid")) {
      kidsHead.insertAdjacentHTML("afterend", `<label class="line"><span id="u8-kid-l"></span><input type="checkbox" class="sw" id="u8-kid"></label><p class="hint" id="u8-kid-h"></p>`);
      $("u8-kid").addEventListener("change", e => { setU("kid", e.target.checked); applyModes(); });
    }
    $("u8-kid").checked = kidMode(); $("u8-kid-l").textContent = tx("kidMode"); $("u8-kid-h").textContent = tx("kidModeHint");
    if (srcApp) moveKids(srcApp, appG);
    const gb = $("gb-set");
    if (gb) {
      // חלון שייך להתראות, הקראת כיוון לקול, כיתה וילד לאפליקציה
      moveLine("gb-win", alertsG, $("diag-box"));
      moveLine("gb-voice", voiceG);
      for (const id of ["gb-voice-now", "gb-live"]) { const el = $(id); if (el && el.parentNode !== voiceG) voiceG.appendChild(el); }
      for (const id of ["gb-class-btn", "gb-kid-btn"]) { const el = $(id); if (el && el.parentNode !== appG) appG.appendChild(el); }
    }
    // "עוד בשמיים": סיכום הערב הוא התראה
    if ($("ideas-set")) moveLine("digest-sw", alertsG, $("diag-box"));
    // אבחון שנבנה מאוחר לתוך קבוצת הקול (qt) חוזר להתראות
    const diag = loose($("diag-box"));
    if (diag && diag.parentNode !== alertsG) alertsG.appendChild(diag);
    moveLine("i7-vis", alertsG, diag);
    moveLine("i6-watch", alertsG, diag);
    moveLine("i7-flip", mapG);
    moveLine("i7-save", appG, appG.querySelector(".about-help") || $("version"));
    moveLine("usage-sw", appG, appG.querySelector(".about-help") || $("version"));
    // כל קבוצה ישנה/זרה שנשארה: התוכן עובר לאפליקציה והיא מוסתרת ריקה
    for (const g of body.querySelectorAll(":scope > .group:not([data-u8g2])")) {
      if (!g.classList.contains("lang-group")) moveKids(g, appG);
      g.hidden = true;
    }
    // מפה שקטה ומעבדה
    if (!$("u8-quiet")) {
      mapG.insertAdjacentHTML("beforeend", `<label class="line"><span id="u8-quiet-l"></span><input type="checkbox" class="sw" id="u8-quiet"></label><p class="hint" id="u8-quiet-h"></p>`);
      $("u8-quiet").addEventListener("change", e => { setU("quiet", e.target.checked); applyModes(); });
      (appG.querySelector(".about-help") || $("version"))?.insertAdjacentHTML("beforebegin", `<label class="line"><span id="u8-labs-l"></span><input type="checkbox" class="sw" id="u8-labs"></label><p class="hint" id="u8-labs-h"></p>`);
      $("u8-labs").addEventListener("change", e => { setU("labs", e.target.checked); drawDisc(); });
    }
    $("u8-quiet").checked = U().quiet !== false; $("u8-quiet-l").textContent = tx("quietMap"); $("u8-quiet-h").textContent = tx("quietMapHint");
    if ($("u8-labs")) { $("u8-labs").checked = labsOn(); $("u8-labs-l").textContent = tx("labsSw"); $("u8-labs-h").textContent = tx("labsSwHint"); }
    // שחזור מצב פתוח פעם אחת בטעינה; ברירת מחדל: ארבע שורות סגורות, מידע קודם
    if (!setOpenApplied) {
      const open = Array.isArray(U().setOpen) ? U().setOpen : [];
      for (const [k] of G4) body.querySelector(`[data-u8g2="${k}"]`).open = open.includes(k);
      setOpenApplied = true;
    }
    groupSubs();
    // אחרי הסידור: אימוג'י מתחילת תוויות (חוץ מסוגי המטוסים ומכלי הילדים)
    foldHints();
    for (const el of document.querySelectorAll("#settings summary h2, #settings .line > span, #settings button.wide, #settings details.sub > summary")) {
      if (el.closest("#cats,.kid,#kids-panel")) continue;
      for (const n of el.childNodes) if (n.nodeType === 3 && n.textContent.trim()) { const s = deEmoji(n.textContent); if (s !== n.textContent) n.textContent = s; break; }
      const first = el.firstElementChild; if (first?.matches?.("span[aria-hidden=true]") && EMOJI.test(first.textContent)) first.remove();
    }
  });
  let regroupT = 0;
  const regroupSoon = () => { clearTimeout(regroupT); regroupT = setTimeout(regroup, 60); };
  document.querySelector("#settings .setbody")?.addEventListener("change", () => setTimeout(groupSubs, 0));
  function applyModes() {
    const h = document.documentElement.classList;
    h.add("u8");
    h.toggle("u8-kid", kidMode());
    h.toggle("u8-quiet", U().quiet !== false);
  }

  // ---------- תפריט השכבות: מקרא ומידע עברו לכאן (שיפור 2, תיקונים 2, 19, 20) ----------
  function layersExtra() {
    const m = $("layers"); if (!m || m.querySelector(".u8-lx")) return;
    m.insertAdjacentHTML("beforeend", `<hr class="u8-lx" aria-hidden="true"><button class="u8-lx" role="menuitem" data-lx="legend">${svg("legend")}<span>${esc(tx("legend"))}</span></button><button class="u8-lx" role="menuitem" data-lx="info">${svg("info")}<span>${esc(tx("mapInfo"))}</span></button>`);
  }
  $("layers")?.addEventListener("click", safe(e => {
    const b = e.target.closest("[data-lx]"); if (!b) return;
    e.stopPropagation();
    try { shutPanels(); } catch {}
    const leg = b.dataset.lx === "legend", ev = { stopPropagation() {}, currentTarget: $(leg ? "legend-btn" : "info-btn") }; // הכפתור רק מחזיק את aria-expanded
    leg ? openLegend(ev) : togglePanel("infobox")(ev);
    setTimeout(() => $(leg ? "legend" : "infobox")?.focus?.(), 50);
  }));
  $("layers-btn")?.addEventListener("click", () => setTimeout(layersExtra, 0));

  // ---------- מצב מצלמה במסך מלא, עם מקלדת (שיפור 22) ----------
  function camExtra(box) {
    if (box.dataset.u8) return; box.dataset.u8 = "1";
    try { box.requestFullscreen?.().catch(() => {}); } catch {}
    const live = document.createElement("p"); live.className = "sr-only"; live.setAttribute("aria-live", "polite"); box.appendChild(live);
    const bar = box.querySelector(".i2-cam-b");
    bar?.insertAdjacentHTML("beforeend", `<button class="u8-camlist">${esc(tx("camList"))}</button>`);
    box.querySelector(".u8-camlist")?.addEventListener("click", () => { box.querySelector(".i2-cam-x")?.click(); try { openList("nearlist"); } catch {} });
    const keys = document.createElement("p"); keys.className = "u8-camkeys"; keys.textContent = tx("camKeys"); box.appendChild(keys);
    let i = -1;
    box.addEventListener("keydown", e => {
      const tags = [...box.querySelectorAll(".i2-tag[data-hex]")];
      if (/^Arrow/.test(e.key) && tags.length) {
        e.preventDefault(); i = (i + (e.key === "ArrowLeft" || e.key === "ArrowUp" ? tags.length - 1 : 1)) % tags.length;
        tags.forEach((x, j) => x.classList.toggle("u8-cur", j === i));
        const p = planes.get(tags[i].dataset.hex); if (p) live.textContent = tx("camAt", { n: label(p), d: p.km.toFixed(1) });
      } else if (e.key === "Enter" && i >= 0 && tags[i] && !e.target.closest("button")) { const h = tags[i].dataset.hex; box.querySelector(".i2-cam-x")?.click(); try { pick(h); } catch {} }
    });
  }
  new MutationObserver(ms => { for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1 && n.classList?.contains("i2-cam")) camExtra(n); }).observe(document.body, { childList: true });

  // ---------- סגנון גלובלי: נתונים ישנים, תחילת שימוש ----------
  // SCAN-E: מיקום GPS ישן משעה אומר בן כמה הוא, תמיד. מיקום שנבחר ידנית אומר "מקום שבחרת", בלי גיל
  function placeAge(now = Date.now()) {
    if (DEMO || !S.me) return ""; if (S.meManual) return tx("locPick");
    const h = Math.round((now - S.meAt) / 36e5); if (!(now - S.meAt >= 36e5)) return "";
    return L8().locAge[h < 3 ? h - 1 : h < 48 ? 2 : 3].replace("{n}", h).replace("{d}", new Date(S.meAt).toLocaleDateString(S.lang === "he" ? "he-IL" : "en-GB", { day: "numeric", month: "long" }));
  }
  globalThis.skyPlace = s => { const a = placeAge(); return a && s ? " · " + a : a; };
  // meAt הוא הזמן של התזוזה האחרונה. מי שיושב בבית עם GPS פעיל לא "מיקום ישן": שואלים בשקט לפני שעוברת שעה, לכל היותר פעם ב-10 דקות, ורק כשהמעקב כבר פועל
  let asked = 0;
  function confirmPlace(now = Date.now()) {
    if (DEMO || !S.me || S.meManual || watchId == null || document.hidden || !(now - S.meAt > 3e6) || now - asked < 6e5) return;
    asked = now;
    navigator.geolocation.getCurrentPosition(pos => {
      const c = pos.coords; if (S.meManual || !S.me || gpsFake(c) || c.accuracy > 1000) return;
      if (movedKm(S.me, [c.latitude, c.longitude]) < .05) { S.meAt = Date.now(); save(); drawPlace(); } else locate(false);
    }, () => {}, { timeout: 10000, maximumAge: 60000 });
  }
  function drawPlace() {
    confirmPlace();
    const st = $("status"); if (!st) return; let e = $("u8-loc");
    if (!e) { e = document.createElement("p"); e.id = "u8-loc"; e.className = "status"; st.after(e); drawWhere(); }
    const a = placeAge(); e.hidden = !a; if (e.textContent !== a) { e.textContent = a; drawWhere(); }
  }
  function stateClasses() {
    drawPlace();
    const b = document.body.classList;
    b.toggle("u8-stale", !!$("status")?.classList.contains("stale"));
    b.toggle("u8-new", ageDays() < 1);
  }

  // 2.47.1: ההתראות יורדות מתחת לפסים העליונים לפי הגובה האמיתי שלהם (גופן גדול בטלפון הגביה אותם, וההתראות כיסו את הכפתורים)
  function topOffset() {
    const h = document.querySelector(".hud.top-start");
    if (!h || typeof ResizeObserver === "undefined") return;
    const set = () => { const b = Math.round(h.getBoundingClientRect().bottom); if (b > 0) document.documentElement.style.setProperty("--u8top", b + "px"); else document.documentElement.style.removeProperty("--u8top"); };
    new ResizeObserver(set).observe(h); addEventListener("resize", set); set();
  }

  // ---------- מגע: ידית כיווץ וגרירה לכל גיליון, החלקה לסגירת תפריטים ----------
  // Pointer Events = מגע, עכבר ועט באותו קוד. הקשה על הידית ממזערת/מרחיבה
  // (חלופה בלי גרירה), swipe למטה ממזער, שוב סוגר, swipe למעלה מרחיב.
  // המצב (מטוס נבחר, רשימה, גלילה) לא נאבד: רק class min משתנה.
  function sheetHandle(el) {
    if (!el || el.querySelector(":scope > .u8-grab2")) return;
    const b = document.createElement("button");
    b.className = "u8-grab2"; b.type = "button"; b.setAttribute("aria-controls", el.id);
    const sync = () => {
      const min = el.classList.contains("min");
      b.setAttribute("aria-expanded", String(!min));
      b.setAttribute("aria-label", tx(min ? "sheetMax" : "sheetMin"));
      for (const c of el.children) if (c !== b) c.inert = min && !c.matches(".x"); // מכווץ: אין טאב לתוכן מוסתר
    };
    b._sync = sync;
    b.addEventListener("click", e => { e.stopPropagation(); if (Date.now() < (b.dataset.sup || 0)) return; el.classList.toggle("min"); sync(); });
    el.prepend(b); sync();
    el._u8obs?.disconnect();
    el._u8obs = new MutationObserver(sync);
    el._u8obs.observe(el, { attributes: true, attributeFilter: ["class"] });
  }
  function touchSheets() {
    for (const id of ["sheet", "alerts-sheet", "album-sheet"]) {
      const el = $(id); if (!el || el.dataset.u8touch) continue;
      el.dataset.u8touch = "1"; sheetHandle(el);
      let d = null, dragSup = 0;
      el.addEventListener("pointerdown", e => {
        dragSup = 0; // לחיצה חדשה היא לא ה-click של הגרירה הקודמת
        if (busy(d, e) || e.target.closest(".x,button:not(.u8-grab2),input,select,a")) return;
        const y = e.clientY;
        if (y - el.getBoundingClientRect().top > 84 && !el.classList.contains("min")) return;
        d = { y0: y, dy: 0, id: e.pointerId, at: Date.now() }; grip(e);
      });
      // click אחרי גרירה עולה לגיליון, ו-app.js היה מרחיב אותו מיד בחזרה
      el.addEventListener("click", e => { if (Date.now() < dragSup) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
      el.addEventListener("touchstart", e => e.stopPropagation(), { passive: true }); // app.js לא גורר שוב
      el.addEventListener("pointermove", e => {
        if (!d || e.pointerId !== d.id) return;
        if (released(e)) { d = null; el.style.transition = ""; el.style.transform = ""; return; }
        d.dy = e.clientY - d.y0;
        if (Math.abs(d.dy) > slop(e)) hold(d, el, e);
        if (d.dy > 8) { e.preventDefault(); el.style.transition = "none"; el.style.transform = `translateY(${d.dy}px)`; }
      });
      const end = e => {
        if (!d || e.pointerId !== d.id) return;
        const dy = d.dy, flick = dy / Math.max(1, Date.now() - d.at); d = null;
        el.style.transition = ""; el.style.transform = "";
        const h = el.querySelector(":scope > .u8-grab2");
        if (Math.abs(dy) > 24) dragSup = Date.now() + 400;
        if (Math.abs(dy) > 24 && h) h.dataset.sup = Date.now() + 400; // click אחרי גרירה לא מבטל כיווץ
        if (dy > 60 || (dy > 24 && flick > 0.5)) { if (el.classList.contains("min")) { try { dismissPanel(el); } catch { el.hidden = true; } } else el.classList.add("min"); }
        else if ((dy < -40 || (dy < -24 && flick < -0.5)) && el.classList.contains("min")) el.classList.remove("min");
      };
      el.addEventListener("pointerup", end);
      el.addEventListener("pointercancel", e => { if (d && e.pointerId === d.id) { d = null; el.style.transition = ""; el.style.transform = ""; } });
    }
    // כרטיס המטוס נבנה מחדש בכל עדכון: הידית חוזרת אחרי כל ציור
    const sh = $("sheet");
    if (sh && !sh.dataset.u8obs) { sh.dataset.u8obs = "1"; new MutationObserver(() => sheetHandle(sh)).observe(sh, { childList: true }); }
    // תפריטים עליונים: החלקה הצידה סוגרת (אנכי = גלילה), הקשה שנייה על הכפתור עדיין עובדת
    for (const id of ["layers", "legend", "infobox"]) {
      const el = $(id); if (!el || el.dataset.u8touch) continue;
      el.dataset.u8touch = "1";
      let d = null;
      el.addEventListener("pointerdown", e => { if (busy(d, e)) return; d = { x0: e.clientX, id: e.pointerId }; grip(e); });
      el.addEventListener("pointermove", e => {
        if (!d || e.pointerId !== d.id) return;
        if (released(e)) { d = null; return; }
        if (Math.abs(e.clientX - d.x0) > slop(e)) hold(d, el, e);
        if (Math.abs(e.clientX - d.x0) > 60) { // הצידה: אנכי הוא הגלילה של התפריט
          d = null; el.dataset.sup = Date.now() + 400;
          try { shutPanels(); } catch { el.hidden = true; }
        }
      });
      el.addEventListener("click", e => { if (Date.now() < (el.dataset.sup || 0)) { e.preventDefault(); e.stopPropagation(); } }, true);
      const end = e => { if (d && e.pointerId === d.id) d = null; };
      el.addEventListener("pointerup", end); el.addEventListener("pointercancel", end);
    }
  }

  // התראה למעלה: החלקה הצידה סוגרת רק אותה ועוצרת רק את הקול שלה
  function alertSwipe() {
    const box = $("alerts"); if (!box || box.dataset.u8touch) return;
    box.dataset.u8touch = "1";
    let d = null;
    box.addEventListener("pointerdown", e => {
      const b = e.target.closest(".alert"); if (!b || busy(d, e)) return;
      d = { b, x0: e.clientX, y0: e.clientY, dx: 0, id: e.pointerId };
    });
    box.addEventListener("pointermove", e => {
      if (!d || e.pointerId !== d.id) return;
      if (released(e)) { const { b } = d; d = null; b.style.transition = ""; b.style.transform = ""; b.style.opacity = ""; return; }
      d.dx = e.clientX - d.x0;
      if (Math.abs(d.dx) > 12) hold(d, d.b, e);
      if (Math.abs(d.dx) > 12 && Math.abs(d.dx) > Math.abs(e.clientY - d.y0)) {
        d.b.style.transition = "none"; d.b.style.transform = `translateX(${d.dx}px)`;
        d.b.style.opacity = String(Math.max(.35, 1 - Math.abs(d.dx) / 260));
      }
    });
    const end = e => {
      if (!d || e.pointerId !== d.id) return;
      const { b, dx } = d; d = null;
      b.style.transition = ""; b.style.transform = ""; b.style.opacity = "";
      if (Math.abs(dx) > 70) { try { stopAlertSound(true, b.dataset.hex); dismissAlert(b); } catch { b.remove(); try { syncAlertMore(); } catch {} } }
    };
    box.addEventListener("pointerup", end); box.addEventListener("pointercancel", end);
  }

  // ממצא 4 (סקירה 23.12): מטוס שנבחר ממורכז מתחת לגובה האמיתי של הפסים העליונים (גופן גדול, שבבי סינון), לא מתחת ל-80 פיקסלים קבועים
  function hudBot() {
    const top = map.getContainer().getBoundingClientRect().top;
    return Math.max(80, ...[...document.querySelectorAll(".hud.top-start,.hud.top-end")].map(e => e.getBoundingClientRect().bottom - top));
  }
  self.skyHudBot = hudBot; // גם הנגיעה במטוס בטלפון (pick ב-app.js) משתמשת בגובה האמיתי
  if (typeof centerAbove === "function" && typeof sheetTopY === "function") {
    centerAbove = function (ll, opts) {
      const pt = map.latLngToContainerPoint(ll), w = map.getSize().x, side = sheetSide();
      const cx = side ? (document.dir === "rtl" ? side + (w - side) / 2 : (w - side) / 2) : w / 2;
      map.panBy([pt.x - cx, pt.y - (hudBot() + sheetTopY()) / 2], opts);
    };
  }
  if (typeof framePlane === "function") {
    framePlane = function (p) {
      const h = map.getSize().y, bottom = Math.min(h - sheetTopY() + 30, h - 180);
      if (S.me) map.fitBounds(L.latLngBounds([me, [p.lat, p.lon]]), { paddingTopLeft: [50, hudBot() + 10], paddingBottomRight: [50, Math.max(60, bottom)], maxZoom: 11 });
      else { map.setView([p.lat, p.lon], Math.max(map.getZoom(), 9), { animate: false }); centerAbove([p.lat, p.lon], { animate: false }); }
    };
  }

  // MKT-31b: תזכורת (מעקב עם תוקף) נגמרת גם כשהעיצוב החדש כובה באמצע ו-now.js לא נטען
  const endReminder = safe(() => { const l = S.watchHex.filter(w => !(w.till <= Date.now())); if (l.length < S.watchHex.length) { S.watchHex = l; save(); pushSync(true); } });
  // הנתונים נמחקו בלשונית אחרת: גם כאן שוכחים את המיקום ומתחילים מחדש, אחרת השמירה הבאה הייתה מחזירה אותו לטלפון ולשרת
  addEventListener("storage", safe(e => {
    if (DEMO || e.key !== "sky-settings" || e.newValue !== null) return;
    window.skyGone = true; S.me = null; S.pushOff = true; for (const k of Object.keys(sessionStorage)) if (k.startsWith("sky-")) sessionStorage.removeItem(k);
    location.reload();
  }));
  // מחיקת נתונים רצה, כאן או בלשונית אחרת: לא נרשמים להתראות ולא שולחים מיקום, גם אם השליחה כבר התחילה. extra.js מחדש את הסימן כל עוד היא רצה
  let wipeAt = +(DEMO ? 0 : store.get("sky-wipe", 0)) || 0, held = false, wipeEnd = 0;
  const wiping = () => Math.abs(Date.now() - wipeAt) < 60000 && (held = true), baseSend = pushSend, baseBody = syncBody;
  pushSend = async function () { if (wiping()) throw new Error("wipe"); return baseSend.apply(this, arguments); };
  syncBody = function () { if (wiping()) throw new Error("wipe"); return baseBody.apply(this, arguments); };
  const wipeTimer = () => { clearTimeout(wipeEnd); wipeEnd = setTimeout(() => window.skyWipe(false), 61000); }; // הלשונית המוחקת נסגרה באמצע
  window.skyWipe = on => { wipeAt = on ? Date.now() : 0; clearTimeout(wipeEnd); if (on) wipeTimer(); else if (held) { held = false; pushSync(true); } }; // המחיקה נכשלה: מה שחיכה נשלח
  if (wipeAt) wipeTimer();
  addEventListener("storage", safe(e => { if (e.key === "sky-wipe" && (e.newValue || store.get("sky-settings", null))) window.skyWipe(!!e.newValue); }));
  // לשונית אחרת שינתה את המעקב: מתעדכנים, כדי שהעותק הישן כאן לא ימחק מעקב קבוע שנבחר שם
  addEventListener("storage", safe(e => { const l = e.key === "sky-settings" && JSON.parse(e.newValue || "null")?.watchHex; if (Array.isArray(l)) { S.watchHex = l; drawFlights(); } }));
  setTimeout(endReminder, 5000); setInterval(endReminder, 60000);
  // הקרדיט של המפה הוא חובה: הודעות יושבות מעליו. במסך בלי מפה אין לו גובה
  if (typeof ResizeObserver === "function" && $("credit")) { const ro = new ResizeObserver(() => { const h = $("credit").offsetHeight; document.body.style.setProperty("--credh", (h ? h + 4 : 0) + "px"); }); ro.observe($("credit")); }
  // מה מחיקה מוחקת ומה נשאר, במילים פשוטות ועם קישור
  const drawDelete = safe(() => { const el = $("delete-hint") || document.querySelector('[data-i18n="deleteHint"]'); if (el) el.id = "delete-hint", $("delete-data")?.setAttribute("aria-describedby", "delete-hint"), el.removeAttribute("data-i18n"), el.innerHTML = esc(tx("delWhat")) + ` <a class="del-priv" href="privacy.html">${esc(tx("delMore"))}</a>`; });
  drawDelete(); addEventListener("skylang", drawDelete);
  // ניקוי המיקום: קודם השרת, אחר כך הטלפון. נכשל בשרת = שום דבר לא נמחק ואומרים את זה
  let locArmed = 0, locBusy = false, offAt = 0; $("push-off")?.addEventListener("click", () => { offAt = Date.now(); }, true); // כיבוי התראות שרץ עכשיו: מחכים לו, ונרשמים רק אם נכשל
  const forget = () => { S.me = null; S.meManual = false; delete S.meAt; delete S.meAcc; delete S.pushSent; S.pushOff = true;
    Object.defineProperty(S, "me", { get: () => null, set() {}, enumerable: true }); moveMe = () => {}; // תשובת GPS שמגיעה רגע לפני הטעינה מחדש לא נשמרת
    for (const k of ["sky-heat", "sky-last-planes", "sky-tab"]) try { localStorage.removeItem(k); } catch {} // מטוסים סביב הבית מגלים אותו. sky-tab: לשונית בעמוד אחר לא מחזירה את המפה לשם
    const bak = store.get("sky-bak-247", null), old = JSON.parse(bak?.o?.["sky-settings"] || "null"); // גם העותק מלפני העיצוב
    if (old) { for (const k of ["me", "meAt", "meAcc", "pushSent"]) delete old[k]; bak.o["sky-settings"] = JSON.stringify(old); store.set("sky-bak-247", bak); }
  };
  const drawClear = safe(() => {
    const after = $("use-center"); if (!after) return;
    if (!$("loc-clear")) { after.insertAdjacentHTML("afterend", `<button class="wide" id="loc-clear"></button><p class="hint" id="loc-clear-h"></p>`); $("loc-clear").setAttribute("aria-describedby", "loc-clear-h"); $("loc-clear").addEventListener("click", clearPlace); }
    const b = $("loc-clear"); b.hidden = $("loc-clear-h").hidden = DEMO || !S.me; b.textContent = tx(locBusy ? "locBusy" : Date.now() - locArmed < 5000 ? "locSure" : "locClear"); $("loc-clear-h").textContent = tx("locClearHint");
  });
  async function clearPlace() {
    if (locBusy || !S.me) return;
    if (Date.now() - locArmed >= 5000) { locArmed = Date.now(); drawClear(); setTimeout(drawClear, 5050); return; }
    locBusy = true; locArmed = 0; drawClear();
    const tell = on => { window.skyWipe(on); try { on ? localStorage.setItem("sky-wipe", Date.now()) : localStorage.removeItem("sky-wipe"); } catch {} }; // גם לשוניות אחרות לא שולחות בינתיים
    tell(true);
    try {
      for (let i = 0; i < 20 && pushBusy; i++) await new Promise(r => setTimeout(r, 250));
      if (navigator.serviceWorker?.controller) {
        let slow = false; const asked = Date.now(), gone = unsub();
        const again = () => { if (S.me && !S.pushOff) { pushLive = false; delete S.pushSent; save(); pushSync(true); } };
        gone.then(() => { if (slow) offAt < asked ? again() : setTimeout(again, 15000); }, () => {}); // אישור שהגיע אחרי שאמרנו "לא נמחק": נרשמים שוב, אחרת ההתראות כבויות בלי שיודעים
        await Promise.race([gone, new Promise((_, no) => setTimeout(() => { slow = true; no(new Error("slow")); }, 10000))]);
      } else if (store.get("sky-push-token", "") && S.pushSent) throw new Error("sw");
      await dropPushSync();
    } catch { locBusy = false; tell(false); drawClear(); note(tx("locFail"), false, "explain"); return; }
    recordPerm("loc", "city"); // תשובה קיימת: לא מאתרים שוב לבד בפתיחה הבאה
    forget(); save(); store.set("sky-noplace", Date.now()); tell(false);
    map.setView(TLV, 9, { animate: false }); location.reload();
  }
  addEventListener("storage", safe(e => { if (!DEMO && e.key === "sky-noplace" && e.newValue) { forget(); map.setView(TLV, 9, { animate: false }); location.reload(); } }));
  const baseWhere = drawWhere; drawWhere = function () { baseWhere.apply(this, arguments); drawClear(); }; drawClear();
  // SCAN-49: בין הלחיצה לתשובה של הדפדפן המסך אומר למה מחכים ואיפה מאשרים. SCAN-50: אותו מצב ואותו כפתור גם בראש הלשונית "התראות"
  window.noSrc = () => tx("noSrc"); // SCAN-39: ‏502 מהשרת שלנו פירושו שהמקור לא עונה (app.js, load)
  let pushAskAt = 0, retryAt = 0;
  const askedPush = () => "Notification" in window && Notification.permission === "default";
  function alertsHead() {
    const at = $("alerts-sheet-title"), st = $("push-status"), src = $("push-btn"); if (!at || !st) return;
    let e = $("u8-alh"); if (!e) { e = document.createElement("div"); e.id = "u8-alh"; e.innerHTML = '<p class="u8-als" role="status"></p><button class="wide" hidden></button><p class="hint u8-alf"></p>'; at.after(e); e.querySelector("button").addEventListener("click", () => src.click()); }
    if (pushAskAt && askedPush()) st.textContent = tx((pushAskAt > 1 ? "pushWait" : "pushNo") + (standalone ? "A" : "")); else pushAskAt = 0;
    if (retryAt) st.textContent = tx("pushTry");
    const [s, b, f] = e.children, put = (n, v) => { if (n.textContent !== v) n.textContent = v; }, fol = [...S.flights, ...S.watchHex.filter(w => !w.till).map(w => w.n || w.h.toUpperCase())];
    put(s, DEMO ? "" : st.textContent); s.hidden = DEMO; b.hidden = DEMO || src.hidden; dim(b, !!retryAt); put(b, src.textContent === t("retry") ? t("retry") : tx("alOn"));
    put(f, fol.length ? tx("alFol", { x: fol.map(x => "\u2068" + x + "\u2069").join(", ") }) : tx("alNone")); f.hidden = DEMO;
  }
  const dim = (b, on) => { if ((b.getAttribute("aria-disabled") === "true") !== on) b.setAttribute("aria-disabled", on); }; // לא disabled: כפתור כבוי מאבד את הפוקוס, ואולי גם את הלחיצה שבאמצע
  let retryT = 0;
  $("push-btn").addEventListener("click", e => {
    if (retryAt) { e.stopImmediatePropagation(); return; }
    if (askedPush()) { pushAskAt = Date.now(); alertsHead(); return; } // את הבקשה עצמה שולח app.js, פעם אחת
    if (pushErr && canNotify()) { retryAt = Date.now(); clearTimeout(retryT); retryT = setTimeout(() => { retryAt = 0; pushStatus(); }, 30000); pushStatus(); }
  }, true);
  const basePushS = pushStatus; pushStatus = function () { const r = basePushS.apply(this, arguments), b = $("push-btn"), bad = pushErr && !S.pushOff && canNotify(), why = arguments[0]; if (why === 1 && pushAskAt) pushAskAt = 1; if (why === 2 || !bad) retryAt = 0; dim(b, !!retryAt); if (bad) b.hidden = false; b.textContent = t(bad ? "retry" : "pushBtn"); /* SCAN-1: הרישום נכשל, אפשר לנסות שוב עכשיו */ safe(alertsHead)(); return r; }; safe(alertsHead)(); setInterval(safe(() => { if (!$("alerts-sheet").hidden) alertsHead(); }), 1000);
  // השעון של הטלפון הוזז אחורה: זמנים שנשמרו הם פתאום בעתיד, ובלי איפוס הנתונים וההתראות היו מחכים עד שהשעון ישיג אותם
  let clockWas = Date.now();
  const clockBack = safe(() => {
    const n = Date.now(), d = clockWas - n, back = v => v > n ? v - d : v; clockWas = n; if (d < 30000) return;
    nextLoadAt = 0; calm = n + 6e4; calmTo = {}; okAt = back(okAt); lastDataAt = back(lastDataAt); voiceCancelledAt = back(voiceCancelledAt); placesAt = 0;
    for (const [k, v] of sosFirst) sosFirst.set(k, back(v)); // אישור מצוקה דורש שהזמן יעבור
    for (const p of planes.values()) { p.seen = back(p.seen); p.t0 = back(p.t0); p.pending = null; }
    for (const { __top: q } of [...$("alerts").children, $("note")]) if (q) { q.born = back(q.born); q.last = back(q.last); if (q.cap - d > n + 120000) continue; q.cap = Math.min(q.cap, n + 60000); q.remain = Math.min(q.remain, 15000); } // כרטיס והודעה נסגרים בזמן, חוץ מהודעה שאמורה להישאר
  });
  setInterval(clockBack, 2000);

  // ---------- שיבוש GPS וסנכרון ----------
  // gpsFake ב-app.js: טלפון עם שעון ישראל שמראה ביירות, קהיר או עמאן, הוא כנראה בשיבוש GPS, והמיקום לא מתקבל; כאן מסבירים פעם אחת בכל פתיחה, ונותנים למי שבאמת שם לאשר ליממה
  let gpsTold = false;
  window.gpsNote = safe(() => {
    if (gpsTold || !window.gpsHeld || !$("welcome").hidden) return; // במסך הפתיחה ההסבר מופיע בתוכו (more.js)
    gpsTold = true;
    const at = window.gpsHeld, saved = S.me && savedFake(); window.gpsHeld = at;
    note(tx(saved ? "gpsSaved" : "gpsHeld", { p: L8().gpsAt[window.gpsHeld - 1] }), false, "explain");
    const b = document.createElement("button"); b.id = "gps-ok"; b.textContent = tx("gpsReal");
    b.addEventListener("click", () => { store.set("sky-gps", Date.now() + 864e5); hideNote(); locate(true); });
    $("note").append(document.createElement("br"), b);
  });
  // מיקום שמור שלא התעדכן בפתיחה (הרשאה של "רק הפעם", סירוב, או GPS שלא ענה): אומרים בני כמה הוא, ומעדכנים רק בהקשה. פעם אחת בכל פתיחה
  let oldTold = false;
  const locOld = safe(() => {
    const m = Math.round((Date.now() - S.meAt) / 60000);
    if (oldTold || DEMO || !S.me || S.meManual || !(m >= 30) || document.hidden || !$("welcome").hidden || !$("note").hidden) return;
    oldTold = true;
    const [u, n] = m < 90 ? [0, m] : m < 2880 ? [1, Math.round(m / 60)] : [2, Math.round(m / 1440)];
    note(tx("locOld", { t: L8().locAgo[u * 2 + (n === 2 ? 0 : 1)].replace("{n}", n) }), false, "explain");
    const b = document.createElement("button"); b.id = "loc-new"; b.textContent = tx("locNew");
    b.addEventListener("click", () => { hideNote(); locate(true); });
    $("note").append(document.createElement("br"), b);
  });
  // גם מיקום שנשמר לפני שההגנה נוספה נבדק בפתיחה, והסנכרון (pushSend) לא שולח אותו
  if (S.me) savedFake();
  window.gpsNote();
  // לחיצה על כפתור המיקום מסבירה שוב, ולא נשארת בלי תגובה
  const locate0 = locate; locate = function (fly, done) { if (fly) gpsTold = false; return locate0(fly, done); };
  // המנוי בשרת מתעדכן גם כשהאפליקציה נשארה פתוחה ברקע או על טאבלט ולא זזה, אחרת הוא נמחק אחרי 45 יום. pushSend מגביל לפעם ב-6 שעות
  const renew = safe(() => { if (!document.hidden && !DEMO) pushSync(); });
  document.addEventListener("visibilitychange", renew); setInterval(renew, 3600000);

  // ---------- הפעלה ----------
  // מקור שכובה בשרת (SOURCES_OFF) מפסיק גם באפליקציה פתוחה: בחזרה אליה, ולפחות כל חצי שעה. אם השרת לא ענה, נשאר מה שידוע
  let srcAt = Date.now();
  const noMap = safe(() => { if (mapSrc("topographic") === "osm" && window.srcOff?.("OpenStreetMap")) extra().then(() => mapNote()).catch(() => {}); }); // כל ספקי המפות כבויים: אומרים שאין רקע
  setTimeout(noMap, 12000);
  const askOff = safe(async () => {
    if (DEMO || document.hidden || Date.now() - srcAt < 300000) return;
    srcAt = Date.now();
    const r = await fetch("/api/map-config", { cache: "no-store", signal: AbortSignal.timeout?.(6000) }).catch(() => null), j = r?.ok && await r.json().catch(() => null);
    const sig = (off, a, b) => [off.join(), !!a, !!b].join("|");
    if (!Array.isArray(j?.off) || sig(j.off, j.esriKey, j.cartoKey) === sig(window.SRC_OFF || [], window.ESRI_KEY, window.CARTO_KEY)) return;
    store.set("sky-off", window.SRC_OFF = j.off); window.ESRI_KEY = j.esriKey || ""; window.CARTO_KEY = j.cartoKey || ""; tilesLow = j.low; // גם ספק שנעצר במכסה: מפתח ישן לא נשאר
    osmMode = !anyKey(); carto = 0; setLayer(S.layer, false); drawExtra(); noMap();
  });
  document.addEventListener("visibilitychange", askOff); setInterval(askOff, 1800000);
  const moveOld = moveMe; window.moveMe = (...a) => { moveOld(...a); oldTold = false; if ($("loc-new")) hideNote(); };
  // תקלה קצרה הורידה את שמות היישובים מהלוויין: מחזירים אותם כשהרשת חוזרת, ועד שלוש פעמים גם בלי אירוע כזה
  let nameTry = 3;
  const lostNames = () => !document.hidden && curLayer === "sat" && !over && window.CARTO_KEY && mapSrc() === "esri";
  const putNames = safe(() => { satNames("carto"); drawInfo(); }); // רק השמות, בלי לצייר שוב את הצילום
  addEventListener("online", () => setTimeout(() => { if (lostNames()) putNames(); }, 3000));
  setInterval(() => { if (over) nameTry = 3; else if (nameTry > 0 && lostNames()) { nameTry--; putNames(); } }, 180000);
  const heldOld = () => setTimeout(() => { if (window.geoHold) locOld(); }, 2500); heldOld(); document.addEventListener("visibilitychange", () => { if (!document.hidden) heldOld(); }); setTimeout(locOld, 12000); setTimeout(locOld, 30000);
  // מקור מטוסים אחד בלבד (PLANES_ONE): אומרים מה הוא פחות רואה, ליד ההתראות, ברשימת הקרובים ובהגדרות
  window.oneSrc = () => !DEMO && srcOff("adsb.fi") && srcOff("adsb.lol");
  // SCAN-35: גם מסך ריק אומר שהכיסוי חלקי. מפה: כשאין אף מטוס. "לצאת עכשיו?" ומצב ילדים לוקחים את המשפט מכאן
  // רק על נתון טרי (אותו סף כמו בשורת הסטטוס: staleS, ו-60 שניות במקור יחיד): בתקלה הסיבה היא החיבור, לא הכיסוי
  window.lowShort = () => window.oneSrc() && typeof lastDataAt !== "undefined" && Date.now() - lastDataAt < (self.staleS || 30) * 1000 ? tx("lowShort") : "";
  const lowNote = safe(() => {
    const on = window.oneSrc(), say = tx("lowNote");
    let m = $("u8-low-map"); const none = on && !!window.lowShort?.() && ![...planes.values()].some(p => !p.stale && p.km <= 90);
    if (!m && none && $("status")) { m = document.createElement("p"); m.id = "u8-low-map"; m.className = "status"; $("status").insertAdjacentElement("afterend", m); }
    if (m) { m.hidden = !none; if (none && m.textContent !== tx("lowShort")) m.textContent = tx("lowShort"); }
    for (const [id, at] of [["u8-low-set", "push-status"], ["u8-low-near", "nearlist-title"], ["u8-low-al", "alerts-sheet-title"]]) {
      let n = $(id); if (!on) { n?.remove(); continue; }
      if (!n && $(at)) { n = document.createElement("p"); n.id = id; n.className = "hint"; $(at).insertAdjacentElement("afterend", n); }
      if (n && n.textContent !== say) n.textContent = say;
    }
  });
  const boot = safe(() => {
    lowNote();
    applyModes(); navBtn(); navLabel(); chipsBox(); drawChips(); skipLink(); grab(); touchSheets(); alertSwipe(); airportPin(); layersExtra(); stateClasses(); topOffset();
    $("u8-skip") && ($("u8-skip").textContent = tx("skipList"));
    if (!$("settings").hidden) regroup();
  });
  boot();
  addEventListener("skylang", safe(() => { lowNote(); document.querySelectorAll(".u8-grab2").forEach(b => b._sync?.()); navLabel(); drawDisc(); drawChips(); regroupSoon(); layersExtra(); $("u8-skip") && ($("u8-skip").textContent = tx("skipList")); }));
  addEventListener("hashchange", () => { if (location.hash === "#settings") { closeDisc(false); try { setNav("nav-settings"); } catch {} regroupSoon(); } else if (location.hash === "#closest") { history.replaceState(null, "", "#home"); try { openList("nearlist"); } catch {} } });
  const setBody = document.querySelector("#settings .setbody");
  if (setBody) new MutationObserver(ms => { if (ms.some(m => [...m.addedNodes].some(n => n.nodeType === 1 && !n.closest?.("[data-u8g]") && !(n.id || "").startsWith("u8-")))) regroupSoon(); }).observe(setBody, { childList: true, subtree: true });
  regroupSoon();
  setInterval(safe(() => { if (document.hidden) return; lowNote(); drawChips(); stateClasses(); if (disc && !disc.hidden) drawDisc(); if (!$("settings").hidden) groupSubs(); airportPin(); }), 2000);
  setTimeout(safe(dailyHint), 45000);
  // הקבצים הבאים (ideas2-7) עוד נטענים: מחכים לכפתורים שלהם ומעדכנים את "גלו"
  setTimeout(boot, 4000); setTimeout(boot, 12000);

  window.skyUi8 = { TX, ITEMS, SECS, INSIGHTS, G4, openDisc, closeDisc, openTool, drawDisc, noiseHub, regroup, groupSubs, insightSub, deEmoji, passes, flt, drawChips, renderRows, single, glance, U, setU, labsOn, ageDays, kidMode, applyModes };
})();
