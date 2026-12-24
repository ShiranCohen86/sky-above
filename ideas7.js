// השמיים מעלינו 2.46.0 — "גרסה אחת גדולה" (22.12.2026): סיכום שנה, חיסכון בנתונים, לצאת עכשיו או לחכות,
// נראה בעין, לילה שקט או רועש והיפוך מסלול, שובלים, השעה הטובה, דוח רעש חודשי, נחיתה אמיתית באיסוף,
// יום הטיסה שלי, קישור "איפה הטיסה", תחנת החלל, מטוס שמסתובב או נחיתה שבוטלה, קיר שמיים, נקודות צפייה,
// שידור חוזר של 30 דקות ומטס יום העצמאות. נטען אחרי ideas6.js. כל הנתונים נשמרים בטלפון בלבד.
(function () {
  if (window.skyIdeas7) return;
  const TX = {
    he: {
      year: "🎉 השמיים שלי השנה", yearT: "🎉 השמיים שלי {y}", yearN: "עברו לידך בערך {n} מטוסים ב-{d} ימים שבהם האפליקציה הייתה פתוחה.", yearBusy: "היום הכי עמוס: {d} ({n} מטוסים)", yearTypes: "הדגמים הכי נפוצים: {list}", yearNear: "הכי קרוב: {n}, {km} ק\"מ ממך", yearLow: "הכי נמוך: {n}, בגובה {m} מטר", yearMore: "{c} מדינות בדרכון · {a} דגמים באלבום · {m} רגעים מעליי", yearFew: "עוד אין מספיק נתונים לשנה. הסיכום נבנה כשהאפליקציה פתוחה.", yearShare: "📤 לשתף כרטיס", yearCard: "השמיים שלי {y}", yearCardN: "{n} מטוסים עברו לידי",
      capApp: "זו ההתראה ה-{n} היום בתוך האפליקציה, וזו המכסה היומית. מצוקה וטיסה במעקב ימשיכו להתריע.", save: "🔋 חיסכון בנתונים", saveHint: "בודקים מטוסים לאט יותר ולא טוענים תמונות מראש. נדלק לבד גם בסוללה חלשה (20% ומטה) או כשהטלפון במצב חיסכון בנתונים.", saveAuto: "🔋 עברתי לחיסכון בנתונים: הסוללה חלשה או שהטלפון במצב חיסכון.",
      vis: "👁️ להתריע רק על מטוסים שרואים בעין", visHint: "רק מטוס שיעבור עד כ-15 ק\"מ ממך באלכסון (המרחק עם הגובה). כשהאפליקציה פתוחה מסננים גם לפי עננים. מצוקה וטיסה במעקב תמיד מתריעים.",
      flip: "🛬 להודיע כשמסלול הנחיתה בנתב\"ג מתהפך", flipHint: "כשהאפליקציה פתוחה. זיהוי מהמטוסים הנמוכים ליד השדה.", flipNote: "🛬 מסלול הנחיתה בנתב\"ג התחלף: נוחתים עכשיו על {r} (קודם {o}).",
      go: "🚶 לצאת עכשיו?", goT: "🚶 לצאת עכשיו או לחכות?", goNow: "כדאי לצאת עכשיו: {n} יעבור {d} ק\"מ ממך בעוד {w}.", goSoon: "כדאי לצאת בעוד {m} דקות: {n} יעבור {d} ק\"מ ממך.", goWait: "אין משהו מיוחד ברבע השעה הקרובה.", goCloud: "עדיף לחכות: מעונן מאוד ({c}%).", goClear: "צפי להתבהרות בסביבות {t}.", goVis: "👁️ רואים עכשיו בעין", goVisNone: "אין כרגע מטוס שקרוב מספיק לראות בעין.", goBest: "השעה הטובה היום: {t}.", goNoLoc: "צריך מיקום כדי לדעת מה עובר מעליך.",
      sky: "🌤️ השמיים היום", skyT: "🌤️ השמיים היום", night: "🌙 הלילה אצלך", nightQuiet: "צפוי לילה שקט יחסית: הרוח הרגילה, ונחיתות מגיעות מכיוון אחר.", nightLoud: "צפוי לילה רועש יותר: רוח מזרחית ב-{h} מתוך {n} שעות הלילה, ונחיתות עשויות להגיע ממערב מעל גוש דן.", nightLoudN: "צפוי לילה רועש יותר אצלך: ברוח הרגילה ({h} מתוך {n} שעות הלילה) הנחיתות מגיעות ממזרח לשדה, מהכיוון שלך.", nightFar: "אתה רחוק מנתב\"ג, אז הרעש מנחיתות כמעט לא משנה אצלך.", nightFlip: "רוח מזרחית ב-{h} מתוך {n} שעות הלילה: נחיתות עשויות להגיע ממערב, מעל גוש דן.", nightNote: "הערכה לפי תחזית הרוח ליד השדה, לא מידע רשמי.",
      con: "✈️ שובלים היום", con0: "כמעט לא יהיו שובלים: חם מדי בגובה השיוט.", con1: "שובלים קצרים שנעלמים מהר.", con2: "שובלים בינוניים, חלקם נשארים כמה דקות.", con3: "שובלים ארוכים שנשארים בשמיים: יום טוב לראות אותם.", conAt: "הכי טוב בסביבות {t}.", conNote: "לפי טמפרטורה ולחות בגובה 10 ק\"מ (Open-Meteo).",
      hour: "⏰ השעה הטובה היום", hourAt: "{t}: בערך {n} מטוסים לשעה לידך, עננות {c}%.", hourFew: "עוד לומד מתי עמוס אצלך. כדאי לחזור אחרי כמה ימים עם האפליקציה פתוחה.", hourLate: "היום כבר מאוחר. מחר נדע יותר.",
      loop: "🔄 {n} מסתובב מעליך, {km} ק\"מ ממך.", ga: "🔄 נחיתה שבוטלה: {n} עלה שוב אחרי גישה לנתב\"ג.", loops: "🔄 מסתובבים ונחיתות שבוטלו", loopsNone: "אין כרגע מטוס שמסתובב לידך.",
      noise: "🔊 דוח רעש חודשי", noiseT: "🔊 דוח רעש: {m}", noiseN: "{n} מעברים רועשים (65 דציבל ומעלה), מתוכם {v} רועשים מאוד (75 ומעלה).", noiseNight: "{n} מהם בלילה (22:00 עד 06:00).", noiseTop: "הכי רועש: {n}, כ-{db} דציבל, {d}.", noiseNone: "עוד לא נרשמו מעברים רועשים החודש.", noiseCsv: "📄 לייצא לקובץ CSV", noiseNote: "הערכה לפי סוג המטוס, הגובה והמרחק, לא מדידה במיקרופון. נאסף רק כשהאפליקציה פתוחה.",
      eta: "🛬 לפי המיקום עכשיו: נחיתה בעוד כ-{m} דקות (בערך {t}).",
      day: "🧳 יום הטיסה שלי", dayT: "🧳 יום הטיסה שלי", dayHint: "מספר טיסה שממריאה מנתב\"ג היום, וכמה דקות לוקח לך להגיע לשדה.", dayPh: "למשל LY001", dayDrive: "דקות נסיעה לשדה", dayGo: "לבדוק", dayRow: "{f} ל{c}", dayTimes: "מתוכננת {s} · מעודכנת {e}", dayLeave: "כדאי לצאת מהבית עד {t} (3 שעות לפני ההמראה, ועוד {d} דקות נסיעה).", dayNow: "כדאי לצאת עכשיו. נשאר להמראה: {left}.", dayH: "{h}:{m} שעות", dayM: "{m} דק'", dayAir: "✈️ הטיסה באוויר עכשיו, {km} ק\"מ ממך.", dayNot: "הטיסה לא נמצאה בלוח ההמראות של השעות הקרובות.", dayFail: "לא הצלחנו לקרוא את לוח נתב\"ג. כדאי לנסות שוב עוד רגע.", dayBad: "צריך מספר טיסה, כמו LY001.", dayLoading: "בודק בלוח נתב\"ג…", dayRm: "לנקות",
      link: "📍 קישור לטיסה", linkT: "📍 קישור \"איפה הטיסה\"", linkHint: "מי שפותח את הקישור רואה את המטוס על המפה, בלי להתקין כלום.", linkShare: "📤 לשתף קישור", linkCopied: "הקישור הועתק.", linkMsg: "איפה הטיסה {f} עכשיו:", linkFound: "📍 הטיסה {f} על המפה.", linkGone: "הטיסה {f} לא באוויר כרגע, או שהיא מחוץ לאזור הכיסוי.",
      iss: "🛰️ תחנת החלל", issT: "🛰️ מתי רואים את תחנת החלל", issHint: "מעברים בשלושת הימים הקרובים, רק כשחשוך אצלך והתחנה מוארת בשמש. נראית כמו כוכב בהיר שזז מהר.", issRow: "{d}, {t}: מה{a} אל ה{b}, הכי גבוה {e}°, כ-{m} דקות", issNone: "אין מעבר נראה בשלושת הימים הקרובים.", issLoading: "מחשב מסלול…", issFail: "לא הצלחנו להביא את מסלול התחנה. כדאי לנסות שוב מאוחר יותר.", issNoLoc: "צריך מיקום כדי לחשב מעברים.",
      wall: "🖥️ קיר שמיים", wallClose: "סגירה", wallN: "{n} מטוסים עד 30 ק\"מ", wallNone: "אין כרגע מטוסים קרובים",
      spots: "📍 איפה רואים נחיתות", spotsT: "📍 איפה מטוסים עוברים נמוך ליד נתב\"ג", spotsHint: "מחושב מהמטוסים שעברו מתחת ל-700 מטר ליד השדה, כשהאפליקציה פתוחה. לא כל נקודה היא מקום ציבורי: כדאי לבדוק בשטח, ולא לעצור בכביש מהיר.", spotsRow: "כ-{km} ק\"מ מנתב\"ג ל{dir}, גובה טיפוסי {m} מטר ({n} מעברים)", spotsFew: "עוד אין מספיק מעברים נמוכים. הנתונים נאספים כשהמפה כוללת את אזור נתב\"ג.", spotsMap: "במפה",
      replay: "⏪ 30 הדקות האחרונות", replayAgo: "לפני {m} דקות", replayNow: "עכשיו", replayPlay: "▶️ לנגן", replayStop: "⏸️ לעצור", replayClose: "סגירה", replayFew: "עוד אין מספיק היסטוריה. השידור החוזר נאסף כשהאפליקציה פתוחה.", replayLbl: "זמן בשידור החוזר",
      fly: "🇮🇱 מטס יום העצמאות", flyT: "🇮🇱 מטס יום העצמאות", flyNone: "מסלול המטס של יום העצמאות {y} עוד לא פורסם. כשיפורסם, נוסיף כאן מתי הוא עובר הכי קרוב אליך.", flyNear: "המטס עובר הכי קרוב אליך ב{p}, כ-{km} ק\"מ ממך, בסביבות {t}.",
      days: ["ראשון", "שני", "שלישי", "רביעי", "חמישי", "שישי", "שבת"], dirs: ["צפון", "צפון-מזרח", "מזרח", "דרום-מזרח", "דרום", "דרום-מערב", "מערב", "צפון-מערב"], close: "סגירה"
    },
    en: {
      year: "🎉 My sky this year", yearT: "🎉 My sky {y}", yearN: "About {n} planes passed near you on {d} days the app was open.", yearBusy: "Busiest day: {d} ({n} planes)", yearTypes: "Most common types: {list}", yearNear: "Closest: {n}, {km} km from you", yearLow: "Lowest: {n}, at {m} meters", yearMore: "{c} countries in your passport · {a} types in your album · {m} moments above you", yearFew: "Not enough data for the year yet. It's built while the app is open.", yearShare: "📤 Share a card", yearCard: "My sky {y}", yearCardN: "{n} planes passed near me",
      capApp: "That's alert {n} today inside the app, the daily limit. Emergencies and followed flights still alert.", save: "🔋 Data saver", saveHint: "Checks for planes less often and doesn't preload photos. Also turns on by itself on low battery (20% or less) or when the phone is in data saver mode.", saveAuto: "🔋 Switched to data saver: the battery is low or the phone is saving data.",
      vis: "👁️ Alert only about planes I can see", visHint: "Only a plane passing within about 15 km of you, counting height. With the app open, clouds count too. Emergencies and followed flights always alert.",
      flip: "🛬 Tell me when Ben Gurion flips its landing runway", flipHint: "While the app is open. Read from the low planes near the airport.", flipNote: "🛬 Ben Gurion switched its landing runway: now landing on {r} (was {o}).",
      go: "🚶 Go out now?", goT: "🚶 Go out now or wait?", goNow: "Go out now: {n} passes {d} km from you in {w}.", goSoon: "Go out in {m} minutes: {n} will pass {d} km from you.", goWait: "Nothing special in the next 15 minutes.", goCloud: "Better wait: very cloudy ({c}%).", goClear: "Clearing expected around {t}.", goVis: "👁️ Visible to the eye now", goVisNone: "No plane close enough to see with your eyes right now.", goBest: "Best hour today: {t}.", goNoLoc: "I need your location to know what passes above you.",
      sky: "🌤️ The sky today", skyT: "🌤️ The sky today", night: "🌙 Tonight where you are", nightQuiet: "A fairly quiet night is expected: the usual wind, so landings come from another direction.", nightLoud: "A noisier night is expected: easterly wind for {h} of {n} night hours, so landings may come from the west over Gush Dan.", nightLoudN: "A noisier night is expected where you are: with the usual wind ({h} of {n} night hours) landings come in from east of the airport, your side.", nightFar: "You're far from Ben Gurion, so landing noise hardly changes where you are.", nightFlip: "Easterly wind for {h} of {n} night hours: landings may come from the west, over Gush Dan.", nightNote: "An estimate from the wind forecast near the airport, not official information.",
      con: "✈️ Contrails today", con0: "Hardly any contrails: too warm at cruising height.", con1: "Short contrails that fade fast.", con2: "Medium contrails, some stay a few minutes.", con3: "Long contrails that stay in the sky: a good day to watch them.", conAt: "Best around {t}.", conNote: "From temperature and humidity at 10 km (Open-Meteo).",
      hour: "⏰ Best hour today", hourAt: "{t}: about {n} planes an hour near you, {c}% clouds.", hourFew: "Still learning when it's busy where you are. Check back after a few days with the app open.", hourLate: "It's late today. We'll know more tomorrow.",
      loop: "🔄 {n} is circling above you, {km} km away.", ga: "🔄 Go-around: {n} climbed again after approaching Ben Gurion.", loops: "🔄 Circling and go-arounds", loopsNone: "No plane is circling near you right now.",
      noise: "🔊 Monthly noise report", noiseT: "🔊 Noise report: {m}", noiseN: "{n} loud passes (65 dB or more), {v} of them very loud (75 or more).", noiseNight: "{n} of them at night (22:00 to 06:00).", noiseTop: "Loudest: {n}, about {db} dB, {d}.", noiseNone: "No loud passes recorded this month yet.", noiseCsv: "📄 Export to CSV", noiseNote: "An estimate from the plane type, height and distance, not a microphone reading. Collected only while the app is open.",
      eta: "🛬 From where it is now: landing in about {m} minutes (around {t}).",
      day: "🧳 My flight day", dayT: "🧳 My flight day", dayHint: "A flight number leaving Ben Gurion today, and how many minutes it takes you to get to the airport.", dayPh: "e.g. LY001", dayDrive: "Minutes to the airport", dayGo: "Check", dayRow: "{f} to {c}", dayTimes: "Scheduled {s} · updated {e}", dayLeave: "Leave home by {t} (3 hours before takeoff, plus {d} minutes on the road).", dayNow: "Leave now. Time left until takeoff: {left}.", dayH: "{h}:{m} hours", dayM: "{m} min", dayAir: "✈️ The flight is in the air now, {km} km from you.", dayNot: "That flight isn't on the departures board for the next few hours.", dayFail: "Couldn't read the Ben Gurion board. Try again in a moment.", dayBad: "Enter a flight number, like LY001.", dayLoading: "Checking the Ben Gurion board…", dayRm: "Clear",
      link: "📍 Flight link", linkT: "📍 \"Where's the flight\" link", linkHint: "Whoever opens the link sees the plane on the map, with nothing to install.", linkShare: "📤 Share link", linkCopied: "Link copied.", linkMsg: "Where flight {f} is now:", linkFound: "📍 Flight {f} is on the map.", linkGone: "Flight {f} isn't in the air right now, or it's outside the covered area.",
      iss: "🛰️ Space station", issT: "🛰️ When to see the space station", issHint: "Passes in the next three days, only when it's dark where you are and the station is lit by the sun. It looks like a bright star moving fast.", issRow: "{d}, {t}: from the {a} to the {b}, highest {e}°, about {m} minutes", issNone: "No visible pass in the next three days.", issLoading: "Working out the orbit…", issFail: "Couldn't get the station's orbit. Try again later.", issNoLoc: "I need your location to work out passes.",
      wall: "🖥️ Sky wall", wallClose: "Close", wallN: "{n} planes within 30 km", wallNone: "No planes nearby right now",
      spots: "📍 Where to watch landings", spotsT: "📍 Where planes pass low near Ben Gurion", spotsHint: "Worked out from planes that passed below 700 meters near the airport while the app was open. Not every spot is public: check on site, and never stop on a highway.", spotsRow: "About {km} km {dir} of Ben Gurion, usually {m} meters up ({n} passes)", spotsFew: "Not enough low passes yet. They're collected while the map covers the Ben Gurion area.", spotsMap: "Map",
      replay: "⏪ Last 30 minutes", replayAgo: "{m} minutes ago", replayNow: "Now", replayPlay: "▶️ Play", replayStop: "⏸️ Pause", replayClose: "Close", replayFew: "Not enough history yet. The replay is collected while the app is open.", replayLbl: "Replay time",
      fly: "🇮🇱 Independence Day flyover", flyT: "🇮🇱 Independence Day flyover", flyNone: "The {y} Independence Day flyover route hasn't been published yet. Once it is, this will show when it passes closest to you.", flyNear: "The flyover passes closest to you at {p}, about {km} km away, around {t}.",
      days: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"], dirs: ["north", "northeast", "east", "southeast", "south", "southwest", "west", "northwest"], close: "Close"
    }
  };
  const tx = (k, v = {}) => String((TX[S.lang] || TX.he)[k] ?? TX.he[k] ?? k).replace(/\{(\w+)\}/g, (_, x) => v[x] ?? "");
  const L7 = () => TX[S.lang] || TX.he;
  const M = () => window.skyIdeas2?.modal;
  const lab = s => esc(s).replace(/^(\p{Extended_Pictographic}\uFE0F?)\s*/u, '<span aria-hidden="true">$1</span> ');
  const IS = () => { const o = store.get("sky-ideas", {}); return o && typeof o === "object" ? o : {}; };
  const setIS = (k, v) => { const o = { ...IS() }; if (v === undefined) delete o[k]; else o[k] = v; store.set("sky-ideas", o); };
  const live = () => [...planes.values()].filter(p => !p.stale && Number.isFinite(p.km));
  const nameOf = p => (typeof label === "function" ? label(p) : p.call) || typeName(p);
  const fresh = () => !DEMO && typeof lastDataAt !== "undefined" && Date.now() - lastDataAt < 120000;
  const API = () => (typeof API_URL === "string" ? API_URL : "").replace(/\/$/, "");
  const R = Math.PI / 180, TLV = [32.0114, 34.8867];
  const kmTo = (a, b) => { const dLa = (b[0] - a[0]) * R, dLo = (b[1] - a[1]) * R, x = Math.sin(dLa / 2) ** 2 + Math.cos(a[0] * R) * Math.cos(b[0] * R) * Math.sin(dLo / 2) ** 2; return 12742 * Math.asin(Math.min(1, Math.sqrt(x))); };
  const brg = (a, b) => { const y = Math.sin((b[1] - a[1]) * R) * Math.cos(b[0] * R), x = Math.cos(a[0] * R) * Math.sin(b[0] * R) - Math.sin(a[0] * R) * Math.cos(b[0] * R) * Math.cos((b[1] - a[1]) * R); return (Math.atan2(y, x) / R + 360) % 360; };
  const dir8 = d => L7().dirs[Math.round(d / 45) % 8];
  const angDiff = (a, b) => Math.abs(((a - b + 540) % 360) - 180);
  const hhmm = ms => { const d = new Date(ms); return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0"); };
  const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const sunAt = t => typeof window.sunAlt === "function" ? window.sunAlt(me[0], me[1], t) : 0;
  const flightOk = f => /^[A-Z0-9]{3,8}$/.test(f) && /\d/.test(f);
  const callMatch = (p, f) => { const ic = window.skyIdeas2?.icaoCall ? window.skyIdeas2.icaoCall(f) : f; return !!p.call && (typeof matchFlight === "function" ? matchFlight(p.call, [f]) || matchFlight(p.call, [ic]) : p.call === f || p.call === ic); };

  // ---------- מזג אוויר: קריאה אחת לשעה (עננות, רוח, גובה 250hPa) ----------
  const wx = {};
  function hourly(at, key) {
    const ll = at.map(x => x.toFixed(1)).join(","), c = wx[key];
    if (c && c.ll === ll && Date.now() - c.at < 3600000) return c.p;
    const q = key === "wind" ? "wind_direction_10m,wind_speed_10m" : "cloud_cover,temperature_250hPa,relative_humidity_250hPa";
    const p = DEMO ? Promise.resolve(null) : fetch(`https://api.open-meteo.com/v1/forecast?latitude=${at[0].toFixed(1)}&longitude=${at[1].toFixed(1)}&hourly=${q}&timezone=auto&forecast_days=2`, { signal: AbortSignal.timeout(8000) })
      .then(r => r.ok ? r.json() : null).then(j => j?.hourly && Array.isArray(j.hourly.time) ? j.hourly : null).catch(() => null);
    wx[key] = { ll, at: Date.now(), p };
    return p;
  }
  // מקומי: "YYYY-MM-DDTHH:MM" לפי האזור של המיקום -> שעה ותאריך, ושורה לכל שעה
  const rows = h => h ? h.time.map((t, i) => ({ t, ms: Date.parse(t), h: +t.slice(11, 13), d: t.slice(0, 10), i })) : [];
  let wxNow = null; // עננות של השעה הנוכחית, לסינון "רואים בעין"
  function refreshWx() {
    if (!S.me) return;
    hourly(me, "sky").then(h => { const r = rows(h), n = new Date(), k = dayKey(n) + "T" + String(n.getHours()).padStart(2, "0"); const x = r.find(o => o.t.startsWith(k)); wxNow = x ? h.cloud_cover[x.i] : null; });
    window.skyIdeas4?.weather?.().then(w => { cloudLayers = w; }).catch(() => {});
  }
  let cloudLayers = null;

  // ---------- 7. נראה בעין ----------
  // אלכסון (מרחק ישר עם הגובה) עד 15 ק"מ ביום, 30 בלילה (אורות). ענן מעל המטוס לפי ideas4, או עננות 90%+
  function visible(p, sun = sunAt(Date.now())) {
    if (!(p.km >= 0) || p.gnd) return false;
    const slant = Math.hypot(p.km, (p.altM || 0) / 1000);
    if (slant > (sun < -6 ? 30 : 15)) return false;
    if (cloudLayers && window.skyIdeas4?.cloudVerdict) { const v = window.skyIdeas4.cloudVerdict(p, cloudLayers); if (v === "seeHiddenLow" || v === "seeHiddenMid") return false; }
    else if (wxNow != null && wxNow >= 90 && (p.altM || 0) > 1500) return false;
    return true;
  }
  // מטוס במעקב ומצוקה תמיד עוברים
  // להתראה: לפי הנקודה הקרובה ביותר במעבר (כמו בשרת), ו-15 ק"מ גם בלילה, כמו שכתוב בהגדרה
  const visPass = p => visible(p.motionKnown && p.cpaT > 0 && p.cpaKm < p.km ? { ...p, km: p.cpaKm } : p, 0);
  // 2.46.1 (מ-PR 98): גם תקרה של 20 התראות ביום בתוך האפליקציה, כמו בפוש, ומטוס שהמקורות חלוקים על מיקומו (dis) לא מתריע
  const CAP7 = 20, CK = "sky-cap7";
  const capToday = () => { const o = objOf(CK, null); return o && o.d === dayKey() && Array.isArray(o.h) ? o : { d: dayKey(), h: [] }; };
  const capFull = p => { const c = capToday(); return c.h.length >= CAP7 && !c.h.includes(p.hex); }; // מטוס שכבר נספר היום ממשיך לשלבים הבאים
  globalThis.skyHide = p => !p.followed && !p.sos && (!!p.dis || p.rel < 40 || capFull(p) || (IS().vis === true && !visPass(p)));
  if (typeof saveRecent === "function" && !saveRecent.__i7) {
    const sr = saveRecent;
    saveRecent = function (p, cat, ctx) {
      const r = sr(p, cat, ctx);
      if (p && !p.sos && !p.followed && cat && cat.id !== "sos" && cat.id !== "flight") {
        const c = capToday();
        if (!c.h.includes(p.hex)) { c.h.push(p.hex); store.set(CK, c); if (c.h.length === CAP7) note(tx("capApp", { n: CAP7 }), false, "explain"); }
      }
      return r;
    };
    saveRecent.__i7 = true;
  }
  // app.js מדלג על התראה בתוך האפליקציה כש-skyMute[hex] בעתיד. מטוס שלא רואים בעין נראה לו "מושתק",
  // בלי להיכנס לרשימת ההשתקות עצמה (Object.entries ומחיקה עובדים על האובייקט האמיתי בלבד)
  if (!globalThis.skyMute?.__i7) globalThis.skyMute = new Proxy(globalThis.skyMute || {}, { get(o, k) {
    if (k === "__i7") return true;
    if (k in o || typeof k !== "string") return o[k];
    const p = planes.get(k); return p && globalThis.skyHide(p) ? Infinity : undefined;
  } });

  // ---------- 4. חיסכון בנתונים ----------
  let bat = null, saverWas = false;
  try { navigator.getBattery?.().then(b => { bat = b; }).catch(() => {}); } catch {}
  const autoSave = () => !!(navigator.connection?.saveData || (bat && !bat.charging && bat.level <= 0.2));
  const saver = () => IS().save === true || autoSave();
  if (typeof load === "function" && !load.__i7) {
    const ld = load;
    load = async function (force) {
      const r = await ld(force);
      if (saver() && !picked) { nextLoadAt = Math.max(nextLoadAt, Date.now() + 20000); self.staleS = 60; }
      return r;
    };
    load.__i7 = true;
  }
  if (typeof loadPhoto === "function" && !loadPhoto.__i7) {
    const lp = loadPhoto;
    loadPhoto = function (hex, redraw) { if (saver() && !redraw) return; return lp(hex, redraw); }; // מטוס שנפתח עדיין מקבל תמונה
    loadPhoto.__i7 = true;
  }
  function saverNote() {
    const a = autoSave() && IS().save !== true;
    if (a && !saverWas) note(tx("saveAuto"), false, "explain");
    saverWas = a;
  }

  // ---------- איסוף מקומי כל דקה: שנה, שעות עמוסות, רעש, מעברים נמוכים ליד נתב"ג ----------
  const YK = "sky-year7", HK = "sky-hours7", NK = "sky-noise7", LK = "sky-low7";
  const objOf = (k, d) => { const o = store.get(k, d); return o && typeof o === "object" && !Array.isArray(o) ? o : d; };
  function yearGet() {
    const y = new Date().getFullYear(), o = objOf(YK, null);
    return o && o.y === y ? o : { y, d: "", seen: [], days: {}, types: {}, near: null, low: null };
  }
  function collect() {
    if (!S.me || !fresh() || document.hidden) return;
    const now = Date.now(), today = dayKey(), l = live();
    // סיכום שנה: מטוס נספר פעם ביום, עד 15 ק"מ ממך
    const y = yearGet();
    if (y.d !== today) { y.d = today; y.seen = []; }
    for (const p of l) {
      if (p.km > 15) continue;
      if (!y.seen.includes(p.hex) && y.seen.length < 800) { y.seen.push(p.hex); if (p.t && /^[A-Z0-9]{2,4}$/.test(p.t) && (y.types[p.t] || Object.keys(y.types).length < 200)) y.types[p.t] = (y.types[p.t] || 0) + 1; }
      const nm = String(nameOf(p) || "").slice(0, 40);
      if (!y.near || p.km < y.near.km) y.near = { km: Math.round(p.km * 10) / 10, n: nm, at: now };
      if (p.km <= 5 && p.altM > 0 && !p.gnd && (!y.low || p.altM < y.low.m)) y.low = { m: Math.round(p.altM), n: nm, at: now };
    }
    y.days[today.slice(5)] = y.seen.length;
    store.set(YK, y);
    // שעות: ממוצע מטוסים עד 15 ק"מ לכל שעה ביום (דגימה פעם בדקה)
    const h = objOf(HK, { c: [], n: [] }), hr = new Date().getHours();
    if (!Array.isArray(h.c) || h.c.length !== 24) { h.c = Array(24).fill(0); h.n = Array(24).fill(0); }
    h.c[hr] += l.filter(p => p.km <= 15).length; h.n[hr]++;
    if (h.n[hr] > 600) { h.c[hr] = h.c[hr] / 2; h.n[hr] = h.n[hr] / 2; } // הרגל טרי: חצי משקל לישן
    store.set(HK, h);
  }
  // רעש: מעבר רועש (65 דציבל מוערך ומעלה) נרשם פעם ב-15 דקות לכל מטוס
  const noiseAt = new Map();
  function noiseRec() {
    if (!S.me || !fresh() || document.hidden || !window.skyIdeas4?.dbAt) return;
    const now = Date.now(); let list = null;
    for (const p of live()) {
      if (p.gnd || !(p.altM > 0) || p.km > 6) continue;
      const db = window.skyIdeas4.dbAt(p, Math.hypot(p.km * 1000, p.altM));
      if (db < 65 || now - (noiseAt.get(p.hex) || 0) < 900000) continue;
      noiseAt.set(p.hex, now);
      list = list || (Array.isArray(store.get(NK, [])) ? store.get(NK, []) : []);
      list.push({ t: now, n: String(nameOf(p) || "").slice(0, 40), ty: String(typeName(p) || "").slice(0, 40), db, km: Math.round(p.km * 10) / 10, m: Math.round(p.altM) });
    }
    if (list) store.set(NK, list.filter(x => now - x.t < 62 * 864e5).slice(-3000));
  }
  // מעברים נמוכים ליד נתב"ג: תא של כ-500 מטר
  const lowAt = new Map(); let lowBuf = null, lowSaved = 0, lowPend = false;
  function lowRec() {
    if (!fresh() || document.hidden) return;
    const now = Date.now(), o = lowBuf || (lowBuf = objOf(LK, { c: {} })); let dirty = false;
    if (!o.c || typeof o.c !== "object") o.c = {}; // רשומה פגומה לא עוצרת את שאר הבדיקות
    if (lowAt.size > 500) for (const [h, t0] of lowAt) if (now - t0 > 600000) lowAt.delete(h);
    for (const p of live()) {
      if (p.gnd || !(p.altM > 0) || p.altM > 700 || !Number.isFinite(p.lat)) continue;
      if (kmTo([p.lat, p.lon], TLV) > 10) continue;
      if (now - (lowAt.get(p.hex) || 0) < 600000) continue; // מעבר אחד למטוס, לא דגימה כל 5 שניות
      lowAt.set(p.hex, now);
      const k = (Math.round(p.lat * 200) / 200).toFixed(3) + "," + (Math.round(p.lon * 200) / 200).toFixed(3);
      const c = o.c[k] || (Object.keys(o.c).length < 400 ? (o.c[k] = { n: 0, m: 0 }) : null);
      if (!c) continue;
      c.m = Math.round((c.m * c.n + p.altM) / (c.n + 1)); c.n++; dirty = true;
    }
    if (dirty) lowPend = true;
    if (lowPend && now - lowSaved > 60000) { store.set(LK, o); lowSaved = now; lowPend = false; lowBuf = null; } // כתיבה לכל היותר פעם בדקה
  }

  // ---------- 16. מסתובב מעליך / נחיתה שבוטלה ----------
  const hist = new Map(), told = new Map(), events = [];
  function trackHist() {
    if (!fresh()) return;
    const now = Date.now();
    for (const p of live()) {
      if (!Number.isFinite(p.lat) || !p.trackKnown || p.gnd) continue; // מטוס שנוסע על הקרקע לא "מסתובב"
      const h = hist.get(p.hex) || [];
      if (!h.length || now - h[h.length - 1].t >= 5000) h.push({ t: now, trk: p.track, alt: p.altM || 0, lat: p.lat, lon: p.lon, km: p.km });
      while (h.length && now - h[0].t > 600000) h.shift();
      hist.set(p.hex, h);
    }
    for (const [k, h] of hist) if (!h.length || now - h[h.length - 1].t > 120000) hist.delete(k);
  }
  function turnSum(h) { let s = 0; for (let i = 1; i < h.length; i++) s += ((h[i].trk - h[i - 1].trk + 540) % 360) - 180; return s; }
  function detect() {
    const now = Date.now(), out = [];
    for (const p of live()) {
      const h = hist.get(p.hex); if (!h || h.length < 6) continue;
      const last8 = h.filter(x => now - x.t <= 480000);
      if (p.km <= 15 && last8.length >= 6 && Math.abs(turnSum(last8)) >= 330) out.push({ k: "loop", p });
      // גישה לנתב"ג: ירד מתחת ל-500 מטר עד 15 ק"מ מהשדה, ואז עלה 300 מטר ומעלה
      const near = h.filter(x => kmTo([x.lat, x.lon], TLV) <= 15);
      if (near.length >= 4) {
        let mi = 0; near.forEach((x, i) => { if (x.alt < near[mi].alt) mi = i; });
        const lo = near[mi];
        if (lo.alt > 0 && lo.alt < 500 && near[0].alt > lo.alt + 200 && (p.altM || 0) > lo.alt + 300 && mi < near.length - 1 && !p.gnd) out.push({ k: "ga", p });
      }
    }
    for (const e of out) {
      const key = e.k + e.p.hex;
      if (now - (told.get(key) || 0) < 1800000) continue;
      told.set(key, now);
      events.unshift({ ...e, at: now, n: nameOf(e.p) }); events.length = Math.min(events.length, 20);
      if (document.hidden) continue;
      if (e.k === "loop") note(tx("loop", { n: nameOf(e.p), km: Math.max(1, Math.round(e.p.km)) }), false, "explain");
      else if (S.me && kmTo(me, TLV) <= 40) note(tx("ga", { n: nameOf(e.p) }), false, "explain");
    }
  }

  // ---------- 8. היפוך מסלול הנחיתה (כשהאפליקציה פתוחה) ----------
  let flipSeen = null;
  function watchFlip() {
    if (IS().flip !== true || document.hidden || !fresh() || !window.skyIdeas4?.runwayCounts) return;
    const land = Object.entries(window.skyIdeas4.runwayCounts(live()).land).sort((a, b) => b[1] - a[1])[0];
    if (!land || land[1] < 2) return;
    // יציבות: אותו מסלול מוביל בבירור (יותר מהשני) בשלוש בדיקות רצופות, כדי ששני מסלולים פעילים לא יהבהבו
    const all = Object.entries(window.skyIdeas4.runwayCounts(live()).land).sort((a, b) => b[1] - a[1]);
    if (all[1] && all[1][1] >= land[1]) { flipSeen = null; return; }
    flipSeen = flipSeen && flipSeen.r === land[0] ? { r: land[0], n: flipSeen.n + 1 } : { r: land[0], n: 1 };
    if (flipSeen.n < 3) return;
    const was = IS().rwyLast;
    if (was && was !== land[0]) note(tx("flipNote", { r: land[0], o: was }), false, "explain");
    if (was !== land[0]) setIS("rwyLast", land[0]);
  }

  // ---------- 6. לצאת עכשיו או לחכות + 10. השעה הטובה ----------
  function bestHour(h) {
    const st = objOf(HK, null), r = rows(h), now = new Date();
    if (!st || !Array.isArray(st.n) || st.n.filter(x => x >= 3).length < 6) return { few: true };
    let best = null;
    for (const o of r) {
      if (o.d !== dayKey(now) || o.h <= now.getHours() || st.n[o.h] < 3) continue;
      const avg = st.c[o.h] / st.n[o.h], c = h.cloud_cover[o.i] ?? 0, sc = avg * (1 - 0.8 * c / 100);
      if (!best || sc > best.sc) best = { sc, h: o.h, n: Math.max(1, Math.round(avg * 60 / 10)), c };
    }
    return best || { late: true };
  }
  async function goNow() {
    const box = M()?.(tx("goT"), `<div class="i7-go" role="status">…</div>`); if (!box) return;
    const el = box.querySelector(".i7-go");
    if (!S.me) { el.textContent = tx("goNoLoc"); return; }
    const h = await hourly(me, "sky"), r = rows(h), n = new Date();
    const cur = r.find(o => o.d === dayKey(n) && o.h === n.getHours()), cl = cur ? h.cloud_cover[cur.i] : null;
    const sun = sunAt(Date.now()), parts = [];
    if (cl != null && cl >= 85) {
      parts.push(tx("goCloud", { c: cl }));
      const clr = r.find(o => o.ms > Date.now() && h.cloud_cover[o.i] < 50);
      if (clr) parts.push(tx("goClear", { t: o2t(clr) }));
    } else {
      // המטוס הבא שיעבור קרוב מספיק לראות בעין, ברבע השעה הקרובה
      const c = live().filter(p => p.motionKnown && p.cpaT > 0 && p.cpaT <= 900 && p.cpaKm <= Math.max(S.near || 3, 3) && Math.hypot(p.cpaKm, (p.altM || 0) / 1000) <= (sun < -6 ? 30 : 15))
        .sort((a, b) => a.cpaT - b.cpaT)[0];
      if (c && c.cpaT <= 150) parts.push(tx("goNow", { n: nameOf(c), d: Math.max(1, Math.round(c.cpaKm)), w: mins(c.cpaT) }));
      else if (c) parts.push(tx("goSoon", { n: nameOf(c), d: Math.max(1, Math.round(c.cpaKm)), m: Math.max(1, Math.round(c.cpaT / 60) - 1) }));
      else { parts.push(tx("goWait")); const b = bestHour(h); if (b && b.h != null) parts.push(tx("goBest", { t: String(b.h).padStart(2, "0") + ":00" })); }
    }
    const vis = live().filter(p => visible(p, sun)).sort((a, b) => a.km - b.km).slice(0, 5);
    el.innerHTML = parts.map(x => `<p>${esc(x)}</p>`).join("") + `<h3 class="cat-h">${lab(tx("goVis"))}</h3>`
      + (vis.length ? `<ul class="i7-ul">${vis.map(p => `<li><button class="link" data-i7hex="${esc(p.hex)}"><bdi>${esc(nameOf(p))}</bdi></button> · ${esc(typeName(p))} · ${Math.round(p.km * 10) / 10} ${esc(t("km"))} ${esc(dir8(p.bearing || 0))}</li>`).join("")}</ul>` : `<p class="hint">${esc(tx("goVisNone"))}</p>`);
  }
  const o2t = o => o.t.slice(11, 16);

  // ---------- 8 + 9 + 10 + 16: השמיים היום ----------
  async function skyToday() {
    const box = M()?.(tx("skyT"), `<div class="i7-sky" role="status">…</div>`); if (!box) return;
    const el = box.querySelector(".i7-sky"), out = [];
    if (!S.me) { el.textContent = tx("goNoLoc"); return; }
    const [w, h] = await Promise.all([hourly(TLV, "wind"), hourly(me, "sky")]);
    // לילה: 20:00 עד 06:00 הקרובים. רוח מזרחית = כיוון 30-150 ומהירות 8 קמ"ש ומעלה
    const wr = rows(w).filter(o => o.ms > Date.now() - 3600000).filter((o, i, a) => (o.h >= 20 || o.h < 6) && (o.ms - a[0].ms) < 20 * 3600000);
    if (wr.length) {
      const east = wr.filter(o => { const d = w.wind_direction_10m[o.i], s = w.wind_speed_10m[o.i]; return d >= 30 && d <= 150 && s >= 8; }).length;
      const dKm = kmTo(TLV, me), b = brg(TLV, me);
      // נחיתה על 12 (רוח מזרחית) מגיעה מכ-297°, על 30 (הרגיל) מכ-117°
      const onFlipPath = dKm <= 25 && angDiff(b, 297) <= 30, onNormPath = dKm <= 25 && angDiff(b, 117) <= 30;
      const flipMost = east * 2 >= wr.length;
      let line;
      if (dKm > 40) line = tx("nightFar") + (east ? " " + tx("nightFlip", { h: east, n: wr.length }) : "");
      else if (onFlipPath && flipMost) line = tx("nightLoud", { h: east, n: wr.length });
      else if (onNormPath && !flipMost) line = tx("nightLoudN", { h: wr.length - east, n: wr.length });
      else line = tx("nightQuiet") + (east ? " " + tx("nightFlip", { h: east, n: wr.length }) : "");
      out.push(`<h3 class="cat-h">${lab(tx("night"))}</h3><p>${esc(line)}</p><p class="hint">${esc(tx("nightNote"))}</p>`);
    }
    // שובלים: Appleman בקירוב. מתחת ל-40- מעלות נוצרים; לחות יחסית לקרח 95%+ = נשארים
    const hr = rows(h).filter(o => o.d === dayKey() && o.h >= 6 && o.h <= 20);
    if (hr.length && Array.isArray(h.temperature_250hPa)) {
      let best = { c: -1 };
      for (const o of hr) {
        const T = h.temperature_250hPa[o.i], RH = h.relative_humidity_250hPa?.[o.i];
        if (!Number.isFinite(T) || !Number.isFinite(RH)) continue;
        const c = contrailClass(T, RH);
        if (c > best.c) best = { c, o };
      }
      if (best.c >= 0) out.push(`<h3 class="cat-h">${lab(tx("con"))}</h3><p>${esc(tx("con" + best.c))}${best.c > 0 ? " " + esc(tx("conAt", { t: o2t(best.o) })) : ""}</p><p class="hint">${esc(tx("conNote"))}</p>`);
    }
    // השעה הטובה
    const b = h ? bestHour(h) : { few: true };
    out.push(`<h3 class="cat-h">${lab(tx("hour"))}</h3><p>${esc(b.few ? tx("hourFew") : b.late ? tx("hourLate") : tx("hourAt", { t: String(b.h).padStart(2, "0") + ":00", n: b.n, c: Math.round(b.c) }))}</p>`);
    // מסתובבים
    const ev = events.filter(e => Date.now() - e.at < 3600000);
    out.push(`<h3 class="cat-h">${lab(tx("loops"))}</h3>` + (ev.length ? `<ul class="i7-ul">${ev.map(e => `<li>${esc(hhmm(e.at))} · ${esc(e.k === "loop" ? tx("loop", { n: e.n, km: Math.max(1, Math.round(e.p.km)) }) : tx("ga", { n: e.n }))}</li>`).join("")}</ul>` : `<p class="hint">${esc(tx("loopsNone"))}</p>`));
    el.innerHTML = out.join("");
  }
  // לחות יחסית לקרח מתוך לחות יחסית למים (Magnus)
  function contrailClass(T, RH) {
    if (T > -40) return 0;
    const esw = 6.112 * Math.exp(17.62 * T / (243.12 + T)), esi = 6.112 * Math.exp(22.46 * T / (272.62 + T)), rhi = RH * esw / esi;
    return rhi >= 95 ? 3 : rhi >= 70 ? 2 : 1;
  }

  // ---------- 11. דוח רעש חודשי ----------
  function noiseReport() {
    const now = new Date(), mk = now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0");
    const all = Array.isArray(store.get(NK, [])) ? store.get(NK, []) : [];
    const list = all.filter(x => dayKey(new Date(x.t)).startsWith(mk));
    const night = list.filter(x => { const hh = new Date(x.t).getHours(); return hh >= 22 || hh < 6; }).length;
    const top = [...list].sort((a, b) => b.db - a.db)[0];
    const mName = now.toLocaleDateString(S.lang === "en" ? "en-GB" : "he-IL", { month: "long", year: "numeric" });
    const body = list.length
      ? `<p>${esc(tx("noiseN", { n: list.length, v: list.filter(x => x.db >= 75).length }))}</p><p>${esc(tx("noiseNight", { n: night }))}</p>`
        + (top ? `<p>${esc(tx("noiseTop", { n: top.n, db: top.db, d: new Date(top.t).toLocaleString(S.lang === "en" ? "en-GB" : "he-IL", { day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" }) }))}</p>` : "")
        + `<button class="wide i7-csv">${lab(tx("noiseCsv"))}</button>`
      : `<p>${esc(tx("noiseNone"))}</p>`;
    M()?.(tx("noiseT", { m: mName }), body + `<p class="hint">${esc(tx("noiseNote"))}</p>`, e => {
      if (!e.target.closest(".i7-csv")) return;
      const q = v => `"${String(v ?? "").replace(/^[=+\-@\t\r]/, "'$&").replace(/"/g, '""')}"`; // לא נוסחה בגיליון
      const csv = "\uFEFF" + ["time,plane,type,db_estimate,km,altitude_m", ...list.map(x => [new Date(x.t).toISOString(), q(x.n), q(x.ty), x.db, x.km, x.m].join(","))].join("\n");
      const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" })); a.download = `sky-noise-${mk}.csv`;
      document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    });
  }

  // ---------- 12. זמן נחיתה אמיתי באיסוף מהשדה (ideas2 קורא לזה) ----------
  function etaFor(f) {
    const p = live().find(x => callMatch(x, f));
    if (!p || p.gnd || !Number.isFinite(p.lat) || !(p.kmh > 150)) return null;
    const d = kmTo([p.lat, p.lon], TLV);
    if (d > 900 || d < 2) return null;
    if (p.trackKnown && d > 30 && angDiff(p.track, brg([p.lat, p.lon], TLV)) > 70) return null; // לא בדרך לשדה
    const m = Math.round(d / p.kmh * 60 + (d > 30 ? 4 : 1)); // גישה ונחיתה
    return { m, at: Date.now() + m * 60000, line: tx("eta", { m, t: hhmm(Date.now() + m * 60000) }) };
  }

  // ---------- 13. יום הטיסה שלי + 14. קישור לטיסה ----------
  function dayHtml() {
    const d = IS().myday || {};
    return `<p class="hint">${esc(tx("dayHint"))}</p><form class="flight-form i7-day"><input class="i7-day-f" maxlength="8" autocomplete="off" value="${esc(d.f || "")}" placeholder="${esc(tx("dayPh"))}" aria-label="${esc(tx("dayPh"))}">`
      + `<input class="i7-day-m" type="number" inputmode="numeric" min="5" max="300" value="${esc(d.m || 45)}" aria-label="${esc(tx("dayDrive"))}" title="${esc(tx("dayDrive"))}"><button type="submit">${esc(tx("dayGo"))}</button></form>`
      + `<div class="i7-day-st" role="status"></div>` + (d.f ? `<button class="wide i7-share" data-f="${esc(d.f)}">${lab(tx("linkShare"))}</button><button class="wide i7-day-rm">${esc(tx("dayRm"))}</button>` : "");
  }
  async function drawDay(box) {
    const st = box.querySelector(".i7-day-st"), d = IS().myday; if (!st || !d?.f) return;
    st.textContent = tx("dayLoading");
    const lines = [];
    const p = live().find(x => callMatch(x, d.f));
    if (p && !p.gnd) lines.push(tx("dayAir", { km: Math.max(1, Math.round(p.km)) }));
    try {
      const r = await fetch(`${API()}/tlv?dir=D`, { signal: AbortSignal.timeout(10000) });
      const fl = r.ok ? (await r.json())?.flights : null;
      if (!Array.isArray(fl)) throw new Error("board");
      const row = fl.find(x => x && [x.flight, ...(Array.isArray(x.also) ? x.also : [])].some(y => typeof matchFlight === "function" ? matchFlight(y, [d.f]) : y === d.f));
      if (!row) lines.push(tx("dayNot"));
      else {
        const city = S.lang === "en" ? row.city?.en : row.city?.he || row.city?.en;
        lines.unshift(tx("dayRow", { f: row.flight, c: city || "" }), tx("dayTimes", { s: String(row.sched).slice(11, 16), e: String(row.est).slice(11, 16) })
          + (row.status ? " · " + (S.lang === "en" ? row.status.en : row.status.he || row.status.en) : "") + (row.terminal ? " · T" + row.terminal : ""));
        const ms = window.skyIdeas2?.ilMs ? window.skyIdeas2.ilMs(row.est) : Date.parse(row.est);
        if (Number.isFinite(ms) && ms > Date.now() && !(p && !p.gnd) && !/DEPARTED|CANCEL/i.test(String(row.status?.en || ""))) { // בוטלה או כבר באוויר: אין לאן לצאת
          // שעת היציאה כבר עברה: לא מציגים שעה מהעבר, אלא כמה זמן נשאר (DUET-08)
          const leave = ms - 180 * 60000 - d.m * 60000, min = Math.max(1, Math.floor((ms - Date.now()) / 60000));
          const left = min < 60 ? tx("dayM", { m: min }) : tx("dayH", { h: Math.floor(min / 60), m: String(min % 60).padStart(2, "0") });
          lines.push(leave > Date.now() ? tx("dayLeave", { t: hhmm(leave), d: d.m }) : tx("dayNow", { left }));
        }
      }
    } catch { lines.push(tx("dayFail")); }
    st.innerHTML = lines.map(x => `<p>${esc(x)}</p>`).join("");
  }
  function myDay() {
    const box = M()?.(tx("dayT"), dayHtml(), (e, b, close) => {
      if (e.target.closest(".i7-day-rm")) { setIS("myday", undefined); close(); return; }
      const sh = e.target.closest(".i7-share"); if (sh) shareFlight(sh.dataset.f);
    });
    if (!box) return;
    box.addEventListener("submit", e => {
      e.preventDefault();
      const f = flightNorm(box.querySelector(".i7-day-f")?.value), m = Math.max(5, Math.min(300, Math.round(+box.querySelector(".i7-day-m")?.value || 45)));
      if (!flightOk(f)) { box.querySelector(".i7-day-st").textContent = tx("dayBad"); return; }
      setIS("myday", { f, m, at: Date.now() });
      box.querySelector(".i2-body").innerHTML = dayHtml();
      drawDay(box);
    });
    drawDay(box);
  }
  const linkOf = f => `${location.origin}${location.pathname}?f=${encodeURIComponent(f)}`;
  async function shareFlight(f) {
    if (!flightOk(f)) return;
    const url = linkOf(f), text = tx("linkMsg", { f });
    try { if (navigator.share) { await navigator.share({ title: document.title, text, url }); return; } } catch (e) { if (e?.name === "AbortError") return; }
    try { await navigator.clipboard.writeText(text + " " + url); note(tx("linkCopied"), false, "explain"); } catch { prompt(text, url); }
  }
  function linkView() {
    const box = M()?.(tx("linkT"), `<p class="hint">${esc(tx("linkHint"))}</p><form class="flight-form i7-lk"><input class="i7-lk-f" maxlength="8" autocomplete="off" placeholder="${esc(tx("dayPh"))}" aria-label="${esc(tx("dayPh"))}"><button type="submit">${lab(tx("linkShare"))}</button></form><div class="i7-lk-st" role="status"></div>`);
    box?.addEventListener("submit", e => {
      e.preventDefault();
      const f = flightNorm(box.querySelector(".i7-lk-f")?.value);
      if (!flightOk(f)) { box.querySelector(".i7-lk-st").textContent = tx("dayBad"); return; }
      shareFlight(f);
    });
  }
  // פתיחה מקישור ?f=LY001: מחכים עד 3 דקות שהטיסה תופיע בנתונים, ואז בוחרים אותה במפה
  let linkWant = null;
  function linkOpen() {
    const f = flightNorm(new URLSearchParams(location.search).get("f") || "");
    if (!flightOk(f)) return;
    linkWant = { f, until: Date.now() + 180000 };
    try { const u = new URL(location.href); u.searchParams.delete("f"); history.replaceState(history.state, "", u.pathname + u.search + u.hash); } catch {}
    linkTry();
  }
  function linkTry() {
    if (!linkWant) return;
    const p = [...planes.values()].find(x => !x.stale && callMatch(x, linkWant.f));
    if (p) { const f = linkWant.f; linkWant = null; pick(p.hex); note(tx("linkFound", { f }), false, "explain"); return; }
    if (Date.now() > linkWant.until) { note(tx("linkGone", { f: linkWant.f }), false, "explain"); linkWant = null; }
  }

  // ---------- 15. תחנת החלל ----------
  function sunEci(ms) { // כיוון השמש, דיוק של כמעלה
    const n = ms / 864e5 + 2440587.5 - 2451545, Lm = (280.46 + 0.9856474 * n) * R, g = (357.528 + 0.9856003 * n) * R;
    const lam = Lm + (1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * R, eps = (23.439 - 4e-7 * n) * R;
    return [Math.cos(lam), Math.cos(eps) * Math.sin(lam), Math.sin(eps) * Math.sin(lam)];
  }
  const sunlit = (r, s) => { const d = r.x * s[0] + r.y * s[1] + r.z * s[2]; return d > 0 || Math.hypot(r.x - d * s[0], r.y - d * s[1], r.z - d * s[2]) > 6371; };
  function issPasses(tle, ll, from = Date.now(), days = 3) {
    const sat = window.satellite, rec = sat.twoline2satrec(tle.l1, tle.l2), obs = { latitude: ll[0] * R, longitude: ll[1] * R, height: 0.05 };
    const out = []; let cur = null;
    for (let ms = from; ms < from + days * 864e5; ms += 20000) {
      const d = new Date(ms), pv = sat.propagate(rec, d);
      if (!pv || !pv.position) continue;
      const look = sat.ecfToLookAngles(obs, sat.eciToEcf(pv.position, sat.gstime(d))), el = look.elevation / R, az = (look.azimuth / R + 360) % 360;
      const ok = el >= 10 && sunAt(ms) < -6 && sunlit(pv.position, sunEci(ms));
      if (ok) { if (!cur) cur = { start: ms, az0: az, max: el }; cur.end = ms; cur.az1 = az; cur.max = Math.max(cur.max, el); }
      else if (cur) { out.push(cur); cur = null; if (out.length >= 6) break; }
    }
    if (cur) out.push(cur);
    return out;
  }
  async function iss() {
    const box = M()?.(tx("issT"), `<p class="hint">${esc(tx("issHint"))}</p><div class="i7-iss" role="status">${esc(tx("issLoading"))}</div>`); if (!box) return;
    const el = box.querySelector(".i7-iss");
    if (!S.me) { el.textContent = tx("issNoLoc"); return; }
    try {
      await loadJs("sat.js");
      const r = await fetch(`${API()}/iss`, { signal: AbortSignal.timeout(10000) });
      const tle = r.ok ? await r.json() : null;
      if (!tle?.l1 || !window.satellite) throw new Error("tle");
      const ps = issPasses(tle, me);
      el.innerHTML = ps.length ? `<ul class="i7-ul">${ps.map(p => { const d = new Date(p.start); return `<li>${esc(tx("issRow", { d: L7().days[d.getDay()], t: hhmm(p.start), a: dir8(p.az0), b: dir8(p.az1), e: Math.round(p.max), m: Math.max(1, Math.round((p.end - p.start) / 60000)) }))}</li>`; }).join("")}</ul>` : esc(tx("issNone"));
    } catch { el.textContent = tx("issFail"); }
  }

  // ---------- 17. קיר שמיים ----------
  let wallEl = null, wallTimer = 0, wakeLock = null;
  function wall() {
    if (wallEl) return;
    wallEl = document.createElement("div");
    wallEl.className = "i7-wall"; wallEl.setAttribute("role", "dialog"); wallEl.setAttribute("aria-modal", "true"); wallEl.setAttribute("aria-label", tx("wall"));
    wallEl.innerHTML = `<div class="i7-wall-top"><span class="i7-wall-clock"></span><span class="i7-wall-n" aria-live="polite"></span><button class="i7-wall-x">${esc(tx("wallClose"))}</button></div><ol class="i7-wall-list"></ol>`;
    document.body.appendChild(wallEl);
    wallEl.querySelector(".i7-wall-x").addEventListener("click", wallClose);
    try { navigator.wakeLock?.request("screen").then(l => { wakeLock = l; }).catch(() => {}); } catch {}
    try { wallEl.requestFullscreen?.().catch(() => {}); } catch {}
    const draw = () => {
      if (!wallEl) return;
      const l = live().filter(p => p.km <= 30).sort((a, b) => a.km - b.km);
      wallEl.querySelector(".i7-wall-clock").textContent = hhmm(Date.now());
      wallEl.querySelector(".i7-wall-n").textContent = l.length ? tx("wallN", { n: l.length }) : tx("wallNone");
      wallEl.querySelector(".i7-wall-list").innerHTML = l.slice(0, 6).map(p => `<li><b><bdi>${esc(nameOf(p))}</bdi></b><span>${esc(typeName(p))}</span><span>${p.km < 10 ? p.km.toFixed(1) : Math.round(p.km)} ${esc(t("km"))} · ${esc(dir8(p.bearing || 0))}${p.altM > 0 ? " · " + Math.round(p.altM).toLocaleString("en-US") + " m" : ""}</span></li>`).join("");
    };
    draw(); wallTimer = setInterval(draw, 2000);
    wallEl.querySelector(".i7-wall-x").focus();
  }
  function wallClose() {
    if (!wallEl) return;
    clearInterval(wallTimer); wallEl.remove(); wallEl = null;
    try { wakeLock?.release(); } catch {} wakeLock = null;
    try { if (document.fullscreenElement) document.exitFullscreen(); } catch {}
    if (location.hash === "#wall") history.replaceState(null, "", "#home");
  }
  addEventListener("keydown", e => { if (e.key === "Escape" && wallEl) { e.stopImmediatePropagation(); wallClose(); } }, true);

  // ---------- 18. איפה מטוסים עוברים נמוך ליד נתב"ג ----------
  function spots() {
    const c = objOf(LK, { c: {} }).c || {}, tot = Object.values(c).reduce((s, x) => s + (x.n || 0), 0);
    const top = Object.entries(c).filter(([, x]) => x.n >= 3).sort((a, b) => b[1].n - a[1].n).slice(0, 6);
    const body = tot < 30 || !top.length ? `<p>${esc(tx("spotsFew"))}</p>`
      : `<ul class="i7-ul">${top.map(([k, x]) => { const [la, lo] = k.split(",").map(Number); return `<li>${esc(tx("spotsRow", { km: Math.max(1, Math.round(kmTo(TLV, [la, lo]))), dir: dir8(brg(TLV, [la, lo])), m: x.m, n: x.n }))} · <a href="https://www.openstreetmap.org/?mlat=${la}&mlon=${lo}#map=16/${la}/${lo}" target="_blank" rel="noopener">${esc(tx("spotsMap"))}</a></li>`; }).join("")}</ul>`;
    M()?.(tx("spotsT"), body + `<p class="hint">${esc(tx("spotsHint"))}</p>`);
  }

  // ---------- 19. שידור חוזר של 30 הדקות האחרונות (בזיכרון בלבד) ----------
  const snaps = [];
  function snap() {
    if (!fresh() || typeof map === "undefined") return;
    const now = Date.now();
    if (snaps.length && now - snaps[snaps.length - 1].t < 15000) return;
    const b = map.getBounds().pad(0.3), a = [];
    for (const p of planes.values()) if (!p.stale && Number.isFinite(p.lat) && b.contains([p.lat, p.lon]) && a.length < 300) a.push([p.lat, p.lon, p.hex]);
    snaps.push({ t: now, a });
    while (snaps.length && now - snaps[0].t > 1800000) snaps.shift();
  }
  let rp = null;
  function replay() {
    if (rp) return;
    if (snaps.length < 4) { M()?.(tx("replay"), `<p>${esc(tx("replayFew"))}</p>`); return; }
    const layer = L.layerGroup().addTo(map), bar = document.createElement("div");
    bar.className = "i7-rp"; bar.setAttribute("role", "region"); bar.setAttribute("aria-label", tx("replay"));
    bar.innerHTML = `<b class="i7-rp-t" aria-live="polite"></b><input type="range" class="i7-rp-r" min="0" max="${snaps.length - 1}" value="0" aria-label="${esc(tx("replayLbl"))}"><button class="i7-rp-p">${esc(tx("replayPlay"))}</button><button class="i7-rp-x">${esc(tx("replayClose"))}</button>`;
    document.body.appendChild(bar);
    document.documentElement.classList.add("i7-replaying");
    const list = snaps.slice(), rng = bar.querySelector(".i7-rp-r");
    const draw = i => {
      const s = list[i]; layer.clearLayers();
      for (const [la, lo, hex] of s.a) L.circleMarker([la, lo], { radius: hex === picked ? 7 : 4, weight: 1, color: "#0b5cad", fillColor: "#2b8cff", fillOpacity: 0.85, interactive: false }).addTo(layer);
      const m = Math.round((Date.now() - s.t) / 60000);
      bar.querySelector(".i7-rp-t").textContent = m < 1 ? tx("replayNow") : tx("replayAgo", { m });
    };
    let timer = 0;
    const stop = () => { clearInterval(timer); timer = 0; bar.querySelector(".i7-rp-p").textContent = tx("replayPlay"); };
    rng.addEventListener("input", () => { stop(); draw(+rng.value); });
    bar.querySelector(".i7-rp-p").addEventListener("click", () => {
      if (timer) { stop(); return; }
      if (+rng.value >= list.length - 1) rng.value = 0;
      bar.querySelector(".i7-rp-p").textContent = tx("replayStop");
      timer = setInterval(() => { const i = +rng.value + 1; if (i >= list.length) { stop(); return; } rng.value = i; draw(i); }, 400);
    });
    const close = () => { stop(); layer.remove(); bar.remove(); document.documentElement.classList.remove("i7-replaying"); rp = null; };
    bar.querySelector(".i7-rp-x").addEventListener("click", close);
    rp = { close };
    draw(0); rng.focus();
  }
  addEventListener("keydown", e => { if (e.key === "Escape" && rp && !wallEl) { e.stopImmediatePropagation(); rp.close(); } }, true);

  // ---------- 20. מטס יום העצמאות: מנגנון מוכן, המסלול נוסף כשמתפרסם ----------
  // route: [{ p: "שם המקום", en: "place", lat, lon, t: "YYYY-MM-DDTHH:MM" בשעון ישראל }]
  const FLYOVER = { y: 2027, route: [] };
  function flyover() {
    const r = Array.isArray(FLYOVER.route) ? FLYOVER.route.filter(x => Number.isFinite(x.lat) && Number.isFinite(x.lon)) : [];
    let body;
    if (!r.length || !S.me) body = `<p>${esc(tx("flyNone", { y: FLYOVER.y }))}</p>`;
    else {
      const n = r.map(x => ({ ...x, km: kmTo(me, [x.lat, x.lon]) })).sort((a, b) => a.km - b.km)[0];
      body = `<p>${esc(tx("flyNear", { p: S.lang === "en" ? n.en || n.p : n.p, km: Math.max(1, Math.round(n.km)), t: String(n.t || "").slice(11, 16) }))}</p>`;
    }
    M()?.(tx("flyT"), body);
  }

  // ---------- 3. השמיים שלי השנה ----------
  function yearStats() {
    const y = yearGet(), days = Object.entries(y.days || {}).filter(([, n]) => n > 0);
    const n = days.reduce((s, [, v]) => s + v, 0), busy = days.sort((a, b) => b[1] - a[1])[0];
    const types = Object.entries(y.types || {}).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k]) => (typeof ACINFO === "object" && ACINFO[k]?.en) || k);
    return { y: y.y, n, d: days.length, busy, types, near: y.near, low: y.low,
      c: Object.keys(objOf("sky-passport", {})).length, a: Object.keys(objOf("sky-album", {})).length, m: (Array.isArray(store.get("sky-moments", [])) ? store.get("sky-moments", []) : []).length };
  }
  function yearView() {
    const s = yearStats();
    if (s.n < 5) { M()?.(tx("yearT", { y: s.y }), `<p>${esc(tx("yearFew"))}</p>`); return; }
    const bd = s.busy ? new Date(s.y + "-" + s.busy[0] + "T12:00") : null;
    const lines = [tx("yearN", { n: s.n.toLocaleString("en-US"), d: s.d })];
    if (bd) lines.push(tx("yearBusy", { d: bd.toLocaleDateString(S.lang === "en" ? "en-GB" : "he-IL", { day: "numeric", month: "long" }), n: s.busy[1] }));
    if (s.types.length) lines.push(tx("yearTypes", { list: s.types.join(", ") }));
    if (s.near) lines.push(tx("yearNear", { n: s.near.n, km: s.near.km }));
    if (s.low) lines.push(tx("yearLow", { n: s.low.n, m: s.low.m.toLocaleString("en-US") }));
    lines.push(tx("yearMore", { c: s.c, a: s.a, m: s.m }));
    M()?.(tx("yearT", { y: s.y }), lines.map(x => `<p>${esc(x)}</p>`).join("") + `<button class="wide i7-ycard">${lab(tx("yearShare"))}</button>`, e => { if (e.target.closest(".i7-ycard")) yearCard(s); });
  }
  async function yearCard(s) {
    const c = document.createElement("canvas"); c.width = c.height = 1080;
    const g = c.getContext("2d"), rtl = S.lang !== "en";
    const grd = g.createLinearGradient(0, 0, 0, 1080); grd.addColorStop(0, "#0b3d91"); grd.addColorStop(1, "#5aa9ff");
    g.fillStyle = grd; g.fillRect(0, 0, 1080, 1080);
    g.fillStyle = "#fff"; g.textAlign = "center"; g.direction = rtl ? "rtl" : "ltr";
    const font = (px, w = 700) => `${w} ${px}px Rubik, system-ui, sans-serif`;
    g.font = font(84); g.fillText(tx("yearCard", { y: s.y }), 540, 220);
    g.font = font(150, 800); g.fillText(s.n.toLocaleString("en-US"), 540, 470);
    g.font = font(54, 500); g.fillText(tx("yearCardN", { n: "" }).replace(/^\s*/, "").trim(), 540, 560);
    g.font = font(40, 500);
    const extra = [s.types[0] && tx("yearTypes", { list: s.types.slice(0, 2).join(", ") }), s.near && tx("yearNear", { n: s.near.n, km: s.near.km })].filter(Boolean);
    extra.forEach((x, i) => g.fillText(x.slice(0, 48), 540, 680 + i * 70));
    g.font = font(36, 500); g.fillText("✈ " + (document.title || "Sky Above"), 540, 1000);
    const blob = await new Promise(r => c.toBlob(r, "image/png"));
    if (!blob) return;
    const file = new File([blob], `my-sky-${s.y}.png`, { type: "image/png" });
    try { if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title: tx("yearCard", { y: s.y }) }); return; } } catch (e) { if (e?.name === "AbortError") return; }
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = file.name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }

  // ---------- הגדרות וכפתורים ----------
  function buildSettings() {
    const lines = [["save", "saveHint", "quiet"], ["vis", "visHint", "quiet"], ["flip", "flipHint", "quiet"]];
    for (const [k, h, after] of lines) {
      if ($("i7-" + k)) continue;
      const anchor = $(after)?.closest(".line"); if (!anchor) continue;
      anchor.insertAdjacentHTML("beforebegin", `<label class="line"><span data-i7="${k}">${lab(tx(k))}</span><input type="checkbox" class="sw" id="i7-${k}"${IS()[k] === true ? " checked" : ""}></label><p class="hint" data-i7="${h}">${esc(tx(h))}</p>`);
      $("i7-" + k).addEventListener("change", e => {
        setIS(k, e.target.checked ? true : undefined);
        if (k === "vis") { if (typeof pushSync === "function") pushSync(true); refreshWx(); }
        if (k === "flip") setIS("rwyLast", undefined);
      });
    }
  }
  const ACT = { go: goNow, sky: skyToday, year: yearView, noise: noiseReport, day: myDay, link: linkView, iss, spots, replay, wall: () => { location.hash = "#wall"; }, fly: flyover };
  function buildButtons() {
    const row = $("i2-row");
    if (!row || row.querySelector("[data-i7]")) return;
    row.insertAdjacentHTML("beforeend", Object.keys(ACT).map(k => `<button data-i7="${k}"${k === "replay" || k === "wall" ? "" : ' aria-haspopup="dialog"'}>${lab(tx(k))}</button>`).join(""));
    row.addEventListener("click", e => { const b = e.target.closest("[data-i7]"); if (b && ACT[b.dataset.i7]) ACT[b.dataset.i7](); });
  }
  // בחירת מטוס מתוך חלון "לצאת עכשיו" (החלון יושב מחוץ לשורה)
  document.addEventListener("click", e => { const b = e.target.closest?.("[data-i7hex]"); if (b && planes.has(b.dataset.i7hex)) { b.closest(".modal-backdrop")?.querySelector(".i2-x")?.click(); pick(b.dataset.i7hex); } });
  addEventListener("skylang", () => { for (const b of document.querySelectorAll("[data-i7]")) b.innerHTML = b.tagName === "BUTTON" || b.tagName === "SPAN" ? lab(tx(b.dataset.i7)) : esc(tx(b.dataset.i7)); });
  function shortcut() {
    if (location.hash === "#wall") { wall(); return; }
    if (wallEl && location.hash !== "#wall") wallClose();
    const run = { iss, replay, year: yearView, skytoday: skyToday }[location.hash.slice(1)];
    if (run) { history.replaceState(null, "", "#home"); run(); }
  }

  const css = document.createElement("style");
  css.textContent = `.i7-ul{margin:6px 0;padding-inline-start:20px}.i7-ul li{margin:4px 0}.i7-day input[type=number]{width:5.5em}
.i7-wall{position:fixed;inset:0;z-index:1750;background:#020814;color:#e8f1ff;display:flex;flex-direction:column;padding:24px;gap:16px}
.i7-wall-top{display:flex;align-items:center;gap:20px}.i7-wall-clock{font-size:min(14vw,96px);font-weight:800;font-variant-numeric:tabular-nums}.i7-wall-n{flex:1;font-size:24px;opacity:.85}
.i7-wall-x{min-height:44px;min-width:88px;font-size:18px}.i7-wall-list{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:14px}
.i7-wall-list li{background:#0d1f3a;border-radius:18px;padding:16px 20px;display:flex;flex-direction:column;gap:6px}.i7-wall-list b{font-size:30px}.i7-wall-list span{font-size:20px;opacity:.9}
.i7-rp{position:fixed;inset-inline:12px;bottom:calc(76px + env(safe-area-inset-bottom));z-index:1600;background:var(--solid);color:var(--ink);border:1px solid var(--line);border-radius:16px;padding:10px 12px;display:flex;flex-wrap:wrap;gap:10px;align-items:center;box-shadow:0 4px 18px #0003}
.i7-rp-r{flex:1 1 200px;min-height:44px}.i7-rp button{min-height:44px}.i7-replaying .ac{opacity:.2}`;
  document.head.appendChild(css);

  buildButtons(); buildSettings(); linkOpen(); shortcut(); refreshWx(); saverNote();
  addEventListener("hashchange", shortcut);
  setInterval(() => { collect(); refreshWx(); saverNote(); }, 60000);
  setInterval(() => { if (!document.hidden) { noiseRec(); lowRec(); trackHist(); detect(); watchFlip(); snap(); linkTry(); } }, 5000);
  setTimeout(collect, 5000);
  window.skyIdeas7 = { TX, capToday, capFull, visible, saver, autoSave, contrailClass, bestHour, issPasses, sunEci, sunlit, etaFor, linkOf, shareFlight, linkOpen, linkTry, yearStats, yearGet, collect, noiseRec, lowRec, trackHist, detect, turnSum, snap, snaps, replay, wall, wallClose, flyover, FLYOVER, goNow, skyToday, noiseReport, myDay, iss, spots, buildSettings, buildButtons, watchFlip };
})();
