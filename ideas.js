// השמיים מעלינו - הרעיונות שנבחרו ב-19.12.2026: מצב ילדים, חידון "נחש את המטוס", דרכון מדינות,
// מקומות שמורים, "אראה אותו?", המסלול הפעיל בנתב"ג, "אורח נדיר" כשהאפליקציה פתוחה, והגדרת סיכום ערב.
// נטען אחרי הפתיחה (app.js), כדי שלא יכביד על הטעינה הראשונה, ומשתמש בפונקציות ובמשתנים של app.js.
if (typeof planeShape !== "function") window.planeShape = p => shapeFor(planeGroup(p)); // קובץ חדש עם app.js ישן מהמטמון, עד הרענון
(() => {
  const TX = {
    he: {
      group: "✨ עוד בשמיים", kid: "🧒 מצב ילדים", kKidNow: "🧒 לפתוח מצב ילדים עכשיו", kKidAuto: "פתיחה אוטומטית בכל כניסה", kidHint: "מסך פשוט עם המטוסים הכי קרובים, עד שמכבים כאן.",
      kidsBtn: "מרכז הילדים", kidsTitle: "🧒 מרכז הילדים", kidsSet: "הגדרות ילדים",
      kAlbum0: "לחיצה על מטוס במפה נותנת מדבקה", kPass0: "פתיחת מטוס עם מסלול נותנת דגל של המדינה", placeNoMe: "קודם קובעים מיקום, ואז אפשר לשמור אותו כמקום.",
      kKidD: "המטוסים הכי קרובים, במסך פשוט וגדול", kQuizD: "מי המטוס הזה? שמות באנגלית", kAlbum: "📒 האלבום שלי", kAlbumD: "{n} מדבקות של מטוסים שראיתם", kPassD: "{n} דגלים מהמסלולים שפתחתם", kCh: "🏅 האתגר של היום", kChD: "משימה אחת חדשה בכל יום",
      digest: "🌙 סיכום ערב בפוש (20:00)", digestHint: "כמה מהמטוסים שבחרת עברו לידך היום. נשלח רק כשהתראות לטלפון פעילות.",
      places: "📍 מקומות שמורים", placeName: "שם המקום, למשל בית", placeSave: "לשמור את המיקום הנוכחי", placePick: "🗺️ לבחור מיקום על המפה",
      placeUse: "להשתמש ב{n}", placeDel: "למחוק את {n}", placeNone: "עוד אין מקומות שמורים.", placeFull: "אפשר לשמור עד 6 מקומות.", placeNeed: "קודם צריך מיקום, מה-GPS או מהמפה.",
      placeSet: "המיקום החי עכשיו {n}. מקומות מופעלים ממשיכים במקביל.", placeOn: "התראות על {n}", placeHint: "מקום מופעל מקבל התראות במקביל למיקום החי, גם כשהאפליקציה סגורה. שם, מיקום ושעות פעילות של מקום מופעל נשלחים לשרת ההתראות ונמחקים בכיבוי או במחיקה. עד 3 מקומות מופעלים.", placeMaxOn: "אפשר להפעיל עד 3 מקומות. כבו אחד כדי להפעיל אחר.", placeSavedOn: "{n} נשמר וההתראות עליו פועלות במקביל למיקום החי.", placeSavedOff: "{n} נשמר. אפשר להפעיל עליו התראות במתג.", pickNote: "הקש על המפה במקום שבו תרצה לקבל התראות.", picked: "המיקום נבחר. ההתראות עכשיו לפי הנקודה הזו.",
      kidTitle: "✈️ מטוסים מעליי", kidTitleTlv: "✈️ מטוסים באזור תל אביב", kidOverTlv: "ממש מעל תל אביב!", kidLookTlv: "מתל אביב: {d}", kidBack: "חזרה למפה", kidAlbum: "📒 האלבום שלי", kidQuiz: "🎯 חידון", kidNone: "כרגע אין מטוסים קרובים. נחכה יחד!",
      kidLook: "הסתכלו ל{d}", kidSayLbl: "להקריא על {t}", kidSayTxt: "{t}. {w}", kidSayRoute: "{t}. הוא טס מ-{a} ל-{b}. {w}", kidOver: "ממש מעליך!", kidFar: "במרחק {d} ק\"מ", kidHigh: "גבוה מאוד בשמיים", kidMid: "באמצע השמיים", kidLow: "נמוך, קרוב לאופק",
      quiz: "🎯 נחש את המטוס", quizQ_model: "איזה דגם מטוס זה?", quizQ_airline: "איזו חברת תעופה זו?",
      quizQ_country: "לאיזו מדינה הוא טס?", quizQ_dest: "לאיזו עיר הוא טס?", quizQ_alt: "באיזה גובה הוא טס עכשיו?", quizQ_speed: "באיזו מהירות הוא טס עכשיו?",
      quizRight: "✅ נכון! התשובה: {n}", quizWrong: "❌ כמעט. התשובה: {n}", quizNext: "שאלה הבאה", quizClose: "סגירה", quizWait: "רגע…",
      quizScore: "צדקת ב-{r} מתוך {n}", quizStreak: "🔥 רצף: {s} · שיא: {b}", quizLvl: "רמת קושי", quizLvl_easy: "קל", quizLvl_normal: "רגיל", quizLvl_hard: "קשה", quizNone: "צריך מטוס קרוב עם תמונה. ננסה שוב עוד רגע.", quizDemo: "מצב הדגמה: צללית במקום תמונה", quizAlt: "צילום של המטוס בשאלה. הרמז כתוב מתחת לתמונה. לחיצה פותחת את דף התמונה בלשונית חדשה", photoBy: "צילום: {n}",
      passport: "🛂 הדרכון שלי", passportHint: "כל מדינה שמטוס שפתחת טס ממנה או אליה נכנסת לדרכון.", passportEmpty: "עוד אין מדינות. פתחו מטוס עם מסלול כדי לקבל דגל.",
      passportNew: "דגל חדש בדרכון: {f}", passportN: "{n} מדינות",
      see_easy: "👀 קל לראות: {d}° מעל האופק", see_low: "👀 קשה לראות: נמוך מדי באופק", see_night: "👀 בלילה רואים רק את האורות המהבהבים",
      see_cloud: "👀 כנראה מאחורי העננים עכשיו", see_far: "👀 רחוק מדי כדי לראות בעין",
      rwyLand: "🛬 נוחתים עכשיו במסלול {r}", rwyUp: "🛫 ממריאים ממסלול {r}",
      placeDrag: "לגרור כדי לסדר את {n}. הקשה מעלה אותו, חצים במקלדת מזיזים", placeUp: "להעלות את {n}", placeDown: "להוריד את {n}", placeMoved: "{n} עבר למקום {i} מתוך {m}", placeHours: "שעות פעילות", placeAllDay: "כל היום", placeFrom: "מ-", placeTo: "עד",
      diagTitle: "למה לא קיבלתי התראה?", diagOk: "הכול תקין כרגע: מיקום, סוגים, נתונים והתראות לטלפון פעילים. אם מטוס מתאים יעבור קרוב, תגיע התראה.",
      diag_noLoc: "לא נקבע מיקום, אז אין למה להשוות מעבר של מטוס.",
      diag_noCats: "לא נבחר אף סוג מטוס או טיסה במעקב.",
      diag_quiet: "עכשיו שעות שקט: רק מצוקה שנבחרה וטיסה במעקב עוברות.",
      diag_pushOff: "התראות לטלפון כבויות ידנית: כשהאפליקציה סגורה לא יגיע פוש.",
      diag_pushDenied: "הדפדפן חוסם התראות. צריך לאשר אותן בהגדרות הדפדפן.",
      diag_pushNotLive: "התראות לטלפון עוד לא פעילות בשרת (אין מיקום/רישום תקין), אז מסך סגור לא יקבל פוש.",
      diag_dataStale: "נתוני הטיסות ישנים כרגע, אז התראות מושהות עד שיחזרו.",
      diag_dataPartial: "חלק ממקורות הטיסות לא עונים כרגע, מטוס עלול להחמיץ.",
      diag_placeInactive: "מקום שמור מופעל מחוץ לשעות הפעילות שלו כרגע.",
      simTitle: "סימולטור: כמה התראות היו יוצאות?", simNear: "רדיוס לבדיקה",
      simNone: "עוד לא נרשמו מעברים קרובים במכשיר. השאירו את האפליקציה פתוחה מדי פעם, והסימולטור ילמד מהמעברים האמיתיים.",
      simResult: "מהמעברים שנרשמו במכשיר ביומיים האחרונים, עם הסוגים שבחרת ורדיוס {near} ק\"מ: {n} התראות ({matched} מעברים מתאימים, {q} נחסמו בשעות שקט). נרשם רק כשהאפליקציה פתוחה, אז זה אומדן, לא הבטחה."
    },
    en: {
      group: "✨ More in the sky", kid: "🧒 Kid mode", kKidNow: "🧒 Open kid mode now", kKidAuto: "Open automatically on entry", kidHint: "A simple screen with the closest planes, until turned off here.",
      kidsBtn: "Kids center", kidsTitle: "🧒 Kids center", kidsSet: "Kids settings",
      kAlbum0: "Tap a plane on the map to get a sticker", kPass0: "Open a plane with a route to get its country flag", placeNoMe: "Set a location first, then you can save it as a place.",
      kKidD: "Closest planes, big and simple", kQuizD: "Which plane? Names in English", kAlbum: "📒 My album", kAlbumD: "{n} stickers of planes you saw", kPassD: "{n} flags from routes you opened", kCh: "🏅 Today's challenge", kChD: "One new mission every day",
      digest: "🌙 Evening summary push (8 PM)", digestHint: "How many of the planes you picked passed near you today. Sent only when phone notifications are on.",
      places: "📍 Saved places", placeName: "Place name, e.g. Home", placeSave: "Save the current location", placePick: "🗺️ Pick a location on the map",
      placeUse: "Use {n}", placeDel: "Delete {n}", placeNone: "No saved places yet.", placeFull: "You can save up to 6 places.", placeNeed: "First set a location, from GPS or the map.",
      placeSet: "Your live location is now {n}. Enabled places keep alerting in parallel.", placeOn: "Alerts for {n}", placeHint: "An enabled place gets alerts in parallel with your live location, even when the app is closed. An enabled place's name, location and active hours are sent to the alert server and deleted when you turn it off or delete it. Up to 3 enabled places.", placeMaxOn: "Up to 3 places can be on. Turn one off to enable another.", placeSavedOn: "{n} saved — alerts for it are on, in parallel with your live location.", placeSavedOff: "{n} saved. Turn on its switch for alerts.", pickNote: "Tap the map where you want to get alerts.", picked: "Location picked. Alerts are now for this spot.",
      kidTitle: "✈️ Planes above me", kidTitleTlv: "✈️ Planes near Tel Aviv", kidOverTlv: "Right above Tel Aviv!", kidLookTlv: "From Tel Aviv: {d}", kidBack: "Back to the map", kidAlbum: "📒 My album", kidQuiz: "🎯 Quiz", kidNone: "No planes nearby right now. Let's wait together!",
      kidLook: "Look {d}", kidSayLbl: "Read about {t} aloud", kidSayTxt: "{t}. {w}", kidSayRoute: "{t}. It flies from {a} to {b}. {w}", kidOver: "Right above you!", kidFar: "{d} km away", kidHigh: "Very high in the sky", kidMid: "Halfway up the sky", kidLow: "Low, near the horizon",
      quiz: "🎯 Guess the plane", quizQ_model: "Which aircraft model is this?", quizQ_airline: "Which airline is this?",
      quizQ_country: "Which country is it flying to?", quizQ_dest: "Which city is it flying to?", quizQ_alt: "How high is it flying right now?", quizQ_speed: "How fast is it flying right now?",
      quizRight: "✅ Right! Answer: {n}", quizWrong: "❌ Almost. Answer: {n}", quizNext: "Next question", quizClose: "Close", quizWait: "One moment…",
      quizScore: "{r} right out of {n}", quizStreak: "🔥 Streak: {s} · Best: {b}", quizLvl: "Difficulty", quizLvl_easy: "Easy", quizLvl_normal: "Normal", quizLvl_hard: "Hard", quizNone: "We need a nearby plane with a photo. Let's try again in a moment.", quizDemo: "Demo mode: a silhouette instead of a photo", quizAlt: "Photo of the plane in question. The clue is written below it. Opens the photo page in a new tab", photoBy: "Photo: {n}",
      passport: "🛂 My passport", passportHint: "Every country a plane you opened flies from or to goes into the passport.", passportEmpty: "No countries yet. Open a plane with a route to get a flag.",
      passportNew: "New flag in your passport: {f}", passportN: "{n} countries",
      see_easy: "👀 Easy to see: {d}° above the horizon", see_low: "👀 Hard to see: too low on the horizon", see_night: "👀 At night you only see the blinking lights",
      see_cloud: "👀 Probably behind the clouds now", see_far: "👀 Too far to see with your eyes",
      rwyLand: "🛬 Landing now on runway {r}", rwyUp: "🛫 Taking off from runway {r}",
      placeDrag: "Drag to reorder {n}. Tap moves it up, arrow keys move it", placeUp: "Move {n} up", placeDown: "Move {n} down", placeMoved: "{n} moved to {i} of {m}", placeHours: "Active hours", placeAllDay: "All day", placeFrom: "From", placeTo: "until",
      diagTitle: "Why didn't I get an alert?", diagOk: "Everything looks fine right now: location, types, data and phone notifications are on. A matching plane passing close will alert.",
      diag_noLoc: "No location is set, so there is nothing to compare a pass against.",
      diag_noCats: "No plane type or followed flight is picked.",
      diag_quiet: "It is quiet hours now: only a picked emergency and followed flights get through.",
      diag_pushOff: "Phone notifications are turned off manually: no push while the app is closed.",
      diag_pushDenied: "The browser blocks notifications. Allow them in the browser settings.",
      diag_pushNotLive: "Phone notifications are not live on the server yet (no valid location/registration), so a closed screen gets no push.",
      diag_dataStale: "Flight data is stale right now, so alerts pause until it returns.",
      diag_dataPartial: "Some flight sources are not answering right now; a plane could be missed.",
      diag_placeInactive: "An enabled saved place is outside its active hours right now.",
      simTitle: "Simulator: how many alerts would fire?", simNear: "Radius to test",
      simNone: "No close passes recorded on this device yet. Leave the app open now and then, and the simulator learns from real passes.",
      simResult: "From passes recorded on this device in the last two days, with your picked types and a {near} km radius: {n} alerts ({matched} matching passes, {q} blocked by quiet hours). Recorded only while the app is open, so this is an estimate, not a promise."
    }
  };
  const tx = (k, v = {}) => String((TX[S.lang] || TX.he)[k] ?? k).replace(/\{(\w+)\}/g, (_, x) => v[x] ?? "");
  const IS = () => { const o = store.get("sky-ideas", {}); return o && typeof o === "object" ? o : {}; };
  const setIS = (k, v) => store.set("sky-ideas", { ...IS(), [k]: v });
  const R = Math.PI / 180, shuffle = a => a.map(x => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]);

  // ---------- אורח נדיר: דגם או חברה שהמכשיר הזה לא ראה 30 יום (אחרי שבוע של היסטוריה) ----------
  const day = () => Math.floor(Date.now() / 86400000);
  const rh = (() => { const h = store.get("sky-seen2", null); return h && Number.isFinite(h.since) && h.seen && typeof h.seen === "object" ? h : { since: day(), seen: {} }; })();
  const rareHex = new Set(), seenHex = new Set();
  function scanRare() {
    const d = day(), warm = d - rh.since >= 7;
    let dirty = false;
    if (seenHex.size > 5000) seenHex.clear();
    for (const p of planes.values()) {
      if (seenHex.has(p.hex) || !p.t) continue;
      seenHex.add(p.hex);
      const keys = ["t:" + p.t];
      if (/^[A-Z]{3}$/.test(p.pre || "") && AIRLINES_EN[p.pre]) keys.push("a:" + p.pre);
      if (warm && keys.some(k => !(k in rh.seen) || d - rh.seen[k] > 30)) rareHex.add(p.hex); // ההחלטה לפני העדכון
      for (const k of keys) if (rh.seen[k] !== d) { rh.seen[k] = d; dirty = true; }
    }
    if (dirty) store.set("sky-seen2", rh);
  }
  window.rareOf = p => rareHex.has(p.hex);

  // ---------- המסלול הפעיל בנתב"ג, לפי מטוסים נמוכים ליד השדה ----------
  const TLV = [32.0114, 34.8867], RWY = [[117, "12"], [297, "30"], [78, "08"], [258, "26"], [26, "03"], [206, "21"]];
  window.runwayNow = () => {
    const c = { land: {}, up: {} };
    for (const p of planes.values()) {
      if (p.stale || !p.trackKnown || !(p.altM < 1500)) continue;
      if (distKm(TLV, [p.lat, p.lon]) > 15) continue;
      const ph = phaseOf(p); if (!ph) continue;
      let best = "", bd = 30;
      for (const [h, n] of RWY) { const diff = Math.abs(((p.track - h + 540) % 360) - 180); if (diff < bd) { bd = diff; best = n; } }
      if (best) c[ph][best] = (c[ph][best] || 0) + 1;
    }
    // אותו סף כמו בלוח השמיים (topR ב-ideas4.js): שני מטוסים לפחות ובלי שוויון, אחרת שני המסכים סותרים זה את זה
    const top = o => { const e = Object.entries(o).sort((a, b) => b[1] - a[1]); return e[0]?.[1] >= 2 && !(e[1]?.[1] >= e[0][1]) ? e[0][0] : ""; };
    const l = top(c.land), u = top(c.up);
    return [l ? tx("rwyLand", { r: l }) : "", u ? tx("rwyUp", { r: u }) : ""].filter(Boolean).join(" · ");
  };

  // ---------- "אראה אותו?": זווית בשמיים, יום או לילה, ועננים ----------
  function sunAlt(lat, lon, t) {
    const d = (t - 946728000000) / 86400000; // ימים מאז J2000
    const g = (357.529 + 0.98560028 * d) * R, q = 280.459 + 0.98564736 * d;
    const L = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * R, e = (23.439 - 0.00000036 * d) * R;
    const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)), dec = Math.asin(Math.sin(e) * Math.sin(L));
    const ha = ((18.697374558 + 24.06570982441908 * d) % 24) * 15 * R + lon * R - ra;
    return Math.asin(Math.sin(lat * R) * Math.sin(dec) + Math.cos(lat * R) * Math.cos(dec) * Math.cos(ha)) / R;
  }
  window.sunAlt = sunAlt;
  // כיסוי עננים נוכחי מ-Open-Meteo, למיקום מעוגל (כ-10 ק"מ), פעם בחצי שעה
  let cloud = { at: 0, v: null, key: "" };
  function clouds() {
    if (DEMO || !S.me) return null;
    const la = me[0].toFixed(1), lo = me[1].toFixed(1), key = la + "," + lo;
    if (key !== cloud.key || Date.now() - cloud.at > 1800000) {
      cloud = { at: Date.now(), v: cloud.key === key ? cloud.v : null, key };
      fetch(`${API_URL.replace(/\/$/, "")}/weather?lat=${la}&lon=${lo}`, { signal: AbortSignal.timeout(6000) })
        .then(r => r.ok ? r.json() : null).then(j => { const v = j?.cloudCover; if (Number.isFinite(v)) cloud.v = v; }).catch(() => {});
    }
    return cloud.v;
  }
  window.seeKind = (p, sun, cl) => {
    if (!(p.altM > 0) || !(p.km > 0)) return "";
    const el = Math.atan2(p.altM, p.km * 1000) / R;
    return p.km > 60 ? "far" : el < 8 ? "low" : sun < -6 ? "night" : cl != null && cl >= 80 && p.altM > 1200 ? "cloud" : "easy";
  };
  // כלל הראות של הכרטיס; גם מצב ילדים קורא אותו (MKT-07), כדי ששניהם יגידו אותו דבר
  const seeNote = p => {
    const k = seeKind(p, sunAlt(me[0], me[1], Date.now()), clouds());
    if (k === "cloud" && window.skyCloud4?.(p)) return ""; // ideas4 אומר את זה מדויק יותר לפי שכבות — לא כפילות
    return k && k !== "easy" ? tx("see_" + k, { d: Math.round(Math.atan2(p.altM, p.km * 1000) / R) }) : "";
  };
  window.seeLine = p => { const s = seeNote(p); return s ? `<p class="eta seeit">${esc(s)}</p>` : ""; };

  // ---------- דרכון מדינות: כל מדינה במסלול של מטוס שנפתח ----------
  const flag = cc => String.fromCodePoint(...[...cc].map(c => 127397 + c.charCodeAt(0)));
  const country = cc => { try { return new Intl.DisplayNames([S.lang], { type: "region" }).of(cc); } catch { return cc; } };
  const passport = () => { const o = store.get("sky-passport", {}); return o && typeof o === "object" && !Array.isArray(o) ? o : {}; };
  let lastRoute = "";
  function recordPassport() {
    const r = picked && EXTRA.get(picked)?.route; if (!r) return;
    const key = picked + (r.from?.cc || "") + (r.to?.cc || ""); if (key === lastRoute) return;
    lastRoute = key;
    const pp = passport(), fresh = [];
    for (const cc of [r.from?.cc, r.to?.cc]) {
      if (!/^[A-Z]{2}$/.test(cc || "")) continue;
      if (!pp[cc]) fresh.push(cc);
      pp[cc] = { n: (pp[cc]?.n || 0) + 1, first: pp[cc]?.first || Date.now() };
    }
    store.set("sky-passport", pp);
    if (fresh.length && !DEMO) note(tx("passportNew", { f: fresh.map(cc => flag(cc) + " " + country(cc)).join(", ") }), false, "win");
  }
  function passportHtml() {
    const pp = passport(), codes = Object.keys(pp).filter(c => /^[A-Z]{2}$/.test(c)).sort((a, b) => pp[b].first - pp[a].first);
    return `<div class="passport"><h3 class="cat-h">${esc(tx("passport"))} · ${esc(tx("passportN", { n: codes.length }))}</h3><p class="hint">${esc(tx("passportHint"))}</p>`
      + (codes.length ? `<div class="pp-grid">${codes.map(c => `<span class="pp-flag"><b aria-hidden="true">${flag(c)}</b><small>${esc(country(c))}</small></span>`).join("")}</div>` : `<p class="hint">${esc(tx("passportEmpty"))}</p>`)
      + `<button class="wide pp-quiz">${esc(tx("quiz"))}</button></div>`;
  }
  // האלבום נצייר ב-more.js; כשהוא מצטייר מוסיפים מתחתיו את הדרכון ואת כפתור החידון
  const albumBody = $("album-body");
  if (albumBody) new MutationObserver(() => { if (!albumBody.querySelector(".passport") && albumBody.childElementCount) albumBody.insertAdjacentHTML("beforeend", passportHtml()); }).observe(albumBody, { childList: true });
  albumBody?.addEventListener("click", e => { if (e.target.closest(".pp-quiz")) quiz(e.target); });

  // ---------- חידון "נחש את המטוס": שאלות מגוונות, שמות ומושגים תמיד באנגלית ----------
  const QUIZ_KINDS = ["model", "airline", "country", "dest", "alt", "speed"];
  const ascii = s => typeof s === "string" && /^[\x20-\x7E]+$/.test(s.trim()) ? s.trim() : ""; // שם לא באנגלית לא נכנס לחידון
  const quizModel = p => ascii((ACINFO[p.t]?.en || "").split(",")[0]); // בלי תיאור ארוך, למשל A380
  const quizAirline = (p, r) => ascii(AIRLINES_EN[p.pre] || r?.airline || "");
  const countryEn = cc => { try { return new Intl.DisplayNames(["en"], { type: "region" }).of(cc); } catch { return cc; } };
  const ALT_OPTS = ["< 1,000 m", "1,000-5,000 m", "5,000-9,000 m", "> 9,000 m"];
  const SPD_OPTS = ["< 200 km/h", "200-500 km/h", "500-800 km/h", "> 800 km/h"];
  const CITY_POOL = ["London", "Paris", "New York", "Rome", "Athens", "Larnaca", "Dubai", "Frankfurt", "Amsterdam", "Madrid", "Vienna", "Warsaw", "Budapest", "Istanbul", "Zurich", "Bangkok"];
  const CC_POOL = ["IL", "GB", "FR", "DE", "IT", "ES", "GR", "CY", "TR", "AE", "US", "NL", "CH", "AT", "PL", "HU", "EG", "JO", "QA", "TH"];
  // שאלה אחת ממטוס ומסלול: {kind, right, opts, clue} או null כשאין נתון אמין לסוג הזה
  function buildQuiz(p, r, kind) {
    const model = quizModel(p), airline = quizAirline(p, r);
    const fromCity = ascii(r?.from?.city), toCity = ascii(r?.to?.city);
    const phase = typeof phaseOf === "function" ? phaseOf(p) : "";
    const phaseEn = phase === "land" ? "landing" : phase === "up" ? "taking off" : p.altM > 3000 ? "cruising" : "";
    // רמז שמאפשר הסקה בלי לגלות: מוצא ליעד/מדינה, שלב טיסה לגובה/מהירות
    const clue = kind === "model" ? airline : kind === "airline" ? model
      : [airline, model, (kind === "dest" || kind === "country") && fromCity ? "from " + fromCity : "",
         (kind === "alt" || kind === "speed") ? phaseEn : ""].filter(Boolean).join(" · ");
    // pool כבר מסודר בעדיפות (קבוצות מעורבבות בתוכן); לא מערבבים אותו שוב
    const opts4 = (right, pool) => {
      const rest = [...new Set(pool)].filter(x => x && x !== right).slice(0, 3);
      return right && rest.length === 3 ? shuffle([right, ...rest]) : null;
    };
    const nearEdge = (v, edges, f = 0.1) => edges.some(e => Math.abs(v - e) <= e * f); // קרוב לגבול רצועה: לא הוגן לשאול
    let right = "", opts = null, fact = "";
    if (kind === "model") {
      right = model;
      const fam = n => n.replace(/[- ]?(MAX )?[0-9].*$/, ""); // 737-800 מול 737-900 אי אפשר להבדיל בתמונה
      const clean = i => ascii((i.en || "").split(",")[0]);
      const same = Object.values(ACINFO).filter(i => i.c === ACINFO[p.t]?.c).map(clean).filter(n => fam(n) !== fam(right));
      const all = Object.values(ACINFO).map(clean).filter(n => fam(n) !== fam(right));
      opts = opts4(right, [...shuffle(same), ...shuffle(all)]); fact = airline;
    } else if (kind === "airline") {
      right = airline; opts = opts4(right, shuffle(Object.values(AIRLINES_EN).map(ascii))); fact = model;
    } else if (kind === "country") {
      right = ascii(r?.to?.country) || (/^[A-Z]{2}$/.test(r?.to?.cc || "") ? countryEn(r.to.cc) : "");
      const from = ascii(r?.from?.country) || (/^[A-Z]{2}$/.test(r?.from?.cc || "") ? countryEn(r.from.cc) : "");
      opts = opts4(right, [from, ...shuffle(CC_POOL.map(countryEn))]);
      fact = fromCity && toCity ? fromCity + " \u2192 " + toCity : "";
    } else if (kind === "dest") {
      right = toCity; opts = opts4(right, [fromCity, ...shuffle(CITY_POOL)]);
      fact = fromCity && toCity ? fromCity + " \u2192 " + toCity : "";
    } else if (kind === "alt" && Number.isFinite(p.altM) && p.altM > 0 && !nearEdge(p.altM, [1000, 5000, 9000])) {
      right = ALT_OPTS[p.altM < 1000 ? 0 : p.altM < 5000 ? 1 : p.altM < 9000 ? 2 : 3]; opts = [...ALT_OPTS]; // מספרים בסדר עולה, קל לסרוק
      fact = Math.round(p.altM).toLocaleString("en-US") + " m";
    } else if (kind === "speed" && p.gsKnown && Number.isFinite(p.kmh) && p.kmh > 0 && !nearEdge(p.kmh, [200, 500, 800], 0.05)) {
      right = SPD_OPTS[p.kmh < 200 ? 0 : p.kmh < 500 ? 1 : p.kmh < 800 ? 2 : 3]; opts = [...SPD_OPTS];
      fact = Math.round(p.kmh).toLocaleString("en-US") + " km/h";
    }
    return opts && opts.length === 4 && new Set(opts).size === 4 ? { kind, right, opts, clue, fact } : null;
  }
  // חפיסת סוגי שאלות: כל סוג פעם אחת לפני חזרה, ולעולם לא אותו סוג פעמיים ברצף (כשיש חלופה)
  function quizPick(deck, last, feasible) {
    let d = [...new Set((Array.isArray(deck) ? deck : []).filter(k => QUIZ_KINDS.includes(k)))];
    if (!d.length) d = shuffle(QUIZ_KINDS);
    const kind = d.find(k => feasible.includes(k) && k !== last) || shuffle(feasible.filter(k => k !== last))[0] || feasible[0] || null;
    return { kind, deck: d.filter(k => k !== kind) };
  }
  let quizBox = null, quizBack = null, quizBusy = false;
  async function quiz(trigger) {
    if (quizBusy) return; // לחיצה כפולה בזמן המתנה לא מחליפה שאלה מתחת לאצבע
    quizBusy = true;
    const btn = trigger?.closest?.("button") || (trigger?.tagName === "BUTTON" ? trigger : null);
    const next = quizBox?.querySelector(".quiz-next");
    const waitBtn = next || btn, oldText = waitBtn?.innerHTML, oldOff = !!waitBtn?.disabled; // לכרטיס יש כותרת והסבר, לא רק טקסט
    if (waitBtn) { waitBtn.disabled = true; waitBtn.textContent = tx("quizWait"); waitBtn.setAttribute("aria-busy", "true"); }
    try { await quizInner(trigger); }
    finally {
      quizBusy = false;
      if (waitBtn?.isConnected) { // גם "שאלה הבאה" חוזר לקדמותו כשלא נמצאה שאלה, ולא נתקע על "רגע"
        waitBtn.disabled = oldOff; waitBtn.innerHTML = oldText; waitBtn.removeAttribute("aria-busy");
        if (document.activeElement === document.body) waitBtn.focus(); // אין שאלה (quizNone): פוקוס חוזר לכפתור, לא ל-body
      }
    }
  }
  function closeQuiz() { quizBox?.remove(); quizBox = null; if (quizBack?.isConnected && !quizBack.closest("[hidden]")) quizBack.focus(); else $("nav-map")?.focus(); }
  // התמונה עצמה מובילה לדף שלה אצל Planespotters, בקישור כמו שהתקבל. הטקסט לקורא מסך לא מגלה את הדגם
  const quizPhoto = ph => `<a class="quiz-ph" href="${esc(ph.link)}" target="_blank" rel="noopener"><img class="quiz-img" src="${esc(ph.src)}" alt="${esc(tx("quizAlt"))}"></a>`;
  // מהירות וגובה בעברית עם יחידות בעברית. הערך להשוואה נשאר ב-data-n
  const unitHe = n => S.lang === "he" && / (km\/h|m)$/.test(n) ? n.replace(/^< /, "פחות מ-").replace(/^> /, "יותר מ-").replace(/ km\/h$/, " קמ\"ש").replace(/ m$/, " מ'") : null;
  const quizUnit = n => { const h = unitHe(n); return h ? `<bdi>${esc(h)}</bdi>` : `<bdi lang="en" dir="ltr">${esc(n)}</bdi>`; };
  async function quizInner(trigger) {
    quizBack = trigger || document.activeElement;
    const cands = shuffle([...planes.values()].filter(p => p.t && ACINFO[p.t] && !p.stale)).slice(0, 6);
    cands.forEach(p => { if (typeof loadExtra === "function") loadExtra(p.hex); else loadPhoto(p.hex); }); // תמונה וגם מסלול, ליעד ולמדינה
    let ready = [];
    const noPhotos = DEMO || !!globalThis.srcOff?.("Planespotters");
    if (noPhotos) ready = cands; // בדמו אין תמונות אמיתיות (hex לדוגמה): החידון רץ על צללית, לא מת תמיד ב-quizNone
    for (let i = 0; !noPhotos && i < 10; i++) {
      ready = cands.filter(c => EXTRA.get(c.hex)?.photo);
      if (ready.some(c => EXTRA.get(c.hex)?.route) || (ready.length && i >= 3)) break;
      await new Promise(r => setTimeout(r, 400));
    }
    if (!ready.length) { note(tx("quizNone"), false, "explain"); return; }
    const routeOf = p => EXTRA.get(p.hex)?.route || null;
    const sc = store.get("sky-quiz", { r: 0, n: 0 }), level = ["easy", "normal", "hard"].includes(sc.level) ? sc.level : "normal";
    // רמות קושי (165): קל = שתי תשובות ורק דגם/חברה, קשה = בלי רמז
    const allowed = level === "easy" ? QUIZ_KINDS.filter(k => k === "model" || k === "airline") : QUIZ_KINDS;
    let feasible = allowed.filter(k => !(DEMO && (k === "country" || k === "dest")) && ready.some(p => buildQuiz(p, routeOf(p), k))); // מסלול הדמו מומצא: לא שואלים עליו
    if (!feasible.length && level === "easy") feasible = QUIZ_KINDS.filter(k => !(DEMO && (k === "country" || k === "dest")) && ready.some(p => buildQuiz(p, routeOf(p), k)));
    if (!feasible.length) { note(tx("quizNone"), false, "explain"); return; }
    const pickedKind = quizPick(sc.deck, sc.last, feasible);
    const forKind = shuffle(ready.filter(p => buildQuiz(p, routeOf(p), pickedKind.kind)));
    const p = forKind.find(x => x.hex !== sc.lastHex) || forKind[0]; // לא אותו מטוס פעמיים ברצף, כשיש אחר
    const q = buildQuiz(p, routeOf(p), pickedKind.kind), ph = noPhotos ? null : EXTRA.get(p.hex)?.photo || null;
    if (level === "easy") { const other = shuffle(q.opts.filter(o => o !== q.right))[0]; q.opts = q.opts.filter(o => o === q.right || o === other); }
    if (level === "hard") q.clue = "";
    const base = { ...sc, deck: pickedKind.deck, last: q.kind, lastHex: p.hex };
    store.set("sky-quiz", base); // גם סגירה בלי תשובה נחשבת, כדי שהשאלה הבאה תהיה שונה
    closeQuiz();
    quizBox = document.createElement("div");
    quizBox.className = "modal-backdrop quiz"; quizBox.setAttribute("role", "dialog"); quizBox.setAttribute("aria-modal", "true"); quizBox.setAttribute("aria-labelledby", "quiz-h");
    const sil = () => `<div class="quiz-img quiz-sil" aria-hidden="true"><svg viewBox="-10 -10 20 20"><g transform="rotate(${Math.round(p.track || 0)})">${planeShape(p)}</g></svg></div>`, art = ph ? quizPhoto(ph) : sil();
    quizBox.innerHTML = `<div class="modal-card"><h2 id="quiz-h" tabindex="-1">${esc(tx("quizQ_" + q.kind))}</h2>${art}`
      + (q.clue ? `<p class="hint quiz-clue"><bdi lang="en" dir="ltr">${esc(q.clue)}</bdi></p>` : "")
      + `<p class="hint quiz-by">${esc(ph ? tx("photoBy", { n: ph.by || "Planespotters" }) : DEMO ? tx("quizDemo") : "")}</p><div class="quiz-opts">`
      + q.opts.map(n => `<button class="quiz-opt" data-n="${esc(n)}">${quizUnit(n)}</button>`).join("")
      + `</div><p class="quiz-res" role="status"></p><p class="hint quiz-score">${esc(tx("quizScore", { r: base.r || 0, n: base.n || 0 }) + " · " + tx("quizStreak", { s: base.streak || 0, b: base.best || 0 }))}</p>`
      + `<div class="quiz-lvl" role="group" aria-label="${esc(tx("quizLvl"))}">${["easy", "normal", "hard"].map(l => `<button data-lvl="${l}" aria-pressed="${l === level}">${esc(tx("quizLvl_" + l))}</button>`).join("")}</div>`
      + `<div class="row"><button class="quiz-next" disabled>${esc(tx("quizNext"))}</button><button class="quiz-x">${esc(tx("quizClose"))}</button></div></div>`;
    document.body.appendChild(quizBox);
    // תמונה שלא נטענה: צללית במקומה, ובלי קרדיט לצילום שלא רואים
    quizBox.querySelector("img.quiz-img")?.addEventListener("error", e => { const a = e.target.closest(".quiz-ph"), by = a.parentNode.querySelector(".quiz-by"); a.outerHTML = sil(); if (by) by.textContent = ""; });
    quizBox.addEventListener("click", e => {
      if (e.target === quizBox || e.target.closest(".quiz-x")) return closeQuiz();
      if (e.target.closest(".quiz-next")) return quiz(quizBack);
      const lv = e.target.closest("[data-lvl]");
      if (lv) { if (lv.getAttribute("aria-pressed") !== "true") { store.set("sky-quiz", { ...store.get("sky-quiz", base), level: lv.dataset.lvl }); quiz(quizBack); } return; }
      const b = e.target.closest(".quiz-opt"); if (!b || quizBox.classList.contains("done")) return;
      quizBox.classList.add("done");
      const ok = b.dataset.n === q.right, streak = ok ? (base.streak || 0) + 1 : 0, s2 = { ...base, r: (base.r || 0) + (ok ? 1 : 0), n: (base.n || 0) + 1, streak, best: Math.max(base.best || 0, streak) };
      store.set("sky-quiz", s2);
      quizBox.querySelectorAll(".quiz-opt").forEach(o => { o.disabled = true; o.classList.toggle("ok", o.dataset.n === q.right); });
      if (!ok) b.classList.add("bad");
      const res = quizBox.querySelector(".quiz-res");
      res.textContent = tx(ok ? "quizRight" : "quizWrong", { n: "" });
      const ans = document.createElement("span"); ans.lang = "en"; ans.dir = "ltr";
      const heR = unitHe(q.right); if (heR) { ans.lang = "he"; ans.dir = "rtl"; }
      ans.textContent = (heR || q.right) + (q.fact && q.fact !== q.right ? " (" + (unitHe(q.fact) || q.fact) + ")" : "");
      res.appendChild(ans);
      quizBox.querySelector(".quiz-score").textContent = tx("quizScore", { r: s2.r, n: s2.n }) + " · " + tx("quizStreak", { s: s2.streak, b: s2.best });
      const nx = quizBox.querySelector(".quiz-next"); nx.disabled = false; nx.focus();
    });
    quizBox.addEventListener("keydown", e => { // מלכודת פוקוס בתוך הדיאלוג
      if (e.key !== "Tab") return;
      const els = [...quizBox.querySelectorAll('a[href], button:not(:disabled), [tabindex]:not([tabindex="-1"])')].filter(el => el.offsetParent !== null);
      if (!els.length) return;
      const first = els[0], last = els[els.length - 1];
      if (e.shiftKey && (document.activeElement === first || !els.includes(document.activeElement))) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
    quizBox.querySelector("#quiz-h").focus(); // הפוקוס על השאלה, לא על תשובה שנראית נבחרה
  }

  // ---------- מצב ילדים ----------
  let kidBox = null, kidBack = null;
  // "ממש מעליך" לא נאמר על מטוס שנמוך באופק, אחרת השורה סותרת את עצמה
  const kidKey = k => S.me || DEMO ? k : k + "Tlv"; // בלי מיקום הכול נמדד מתל אביב
  const kidWhere = p => p.km <= OVER_KM && lookUpOf(p.altM, p.km) !== "low" ? tx(kidKey("kidOver")) : tx("kidFar", { d: Math.max(1, Math.round(p.km)) });
  function kidCards() {
    const list = nearestPlanes().filter(p => !p.stale).slice(0, 3);
    if (!list.length) return `<p class="kid-none">${esc(tx("kidNone"))}</p>`;
    const p0 = list[0]; // חץ ענק למטוס הקרוב: אזימוט עולמי לפי צפון (N), בלי חיישן — כיול מצפן (camOff) לא חל כאן, הוא מתקן קריאת כיוון של הטלפון בלבד; הזזת החץ בו הייתה מצביעה למקום הלא נכון
    const arrow = `<div class="kid-arrow" role="img" aria-label="${esc(tx(kidKey("kidLook"), { d: dir(p0.bearing) }))}"><svg viewBox="-50 -50 100 100" aria-hidden="true"><g transform="rotate(${Math.round(p0.bearing)})"><path d="M0-44 14-14H5V40H-5V-14H-14Z"/></g><text x="38" y="-38" text-anchor="middle">${S.lang === "en" ? "N" : "צ"}</text></svg><b>${esc(tx(kidKey("kidLook"), { d: dir(p0.bearing) }))}</b><small>${esc(kidWhere(p0))}</small></div>`;
    // משפט הלילה זהה לכל המטוסים: פעם אחת מעל הרשימה
    const night = tx("see_night"), dark = list.length > 1 && list.every(p => seeNote(p) === night) && night;
    return arrow + (dark ? `<p class="kid-night">${esc(dark)}</p>` : "") + list.map(p => {
      const note = seeNote(p), g = planeGroup(p), up = lookUpOf(p.altM, p.km); // אותם ספים כמו בכרטיס; בלי גובה לא אומרים כלום
      const see = [kidWhere(p), up && note !== tx("see_low") && tx({ low: "kidLow", mid: "kidMid", high: "kidHigh" }[up]), note !== dark && note, window.skyCloudText4?.(p)].filter(Boolean).join(" · ");
      const kf = (S.lang === "en" ? KIDFACT_TYPE_EN : KIDFACT_TYPE)[p.t] || (S.lang === "en" ? KIDFACT_EN : KIDFACT)[p.info.c] || "";
      return `<div class="kid-row"><button class="kid-card" data-hex="${esc(p.hex)}"><svg viewBox="-10 -10 20 20" aria-hidden="true" style="--c:${groupColor(g)}"><g transform="rotate(${Math.round(p.track || 0)})">${planeShape(p)}</g></svg>`
        + `<span><b><bdi>${esc(typeName(p))}</bdi></b><small>${esc(see)}</small>${kf ? `<em>${kf}</em>` : ""}</span></button><button class="kid-say" data-say="${esc(p.hex)}" aria-label="${esc(tx("kidSayLbl", { t: typeName(p) }))}">🔊</button></div>`;
    }).join("");
  }
  const kidBeeped = new Set();
  function drawKid() { if (kidBox) { const near = nearestPlanes().find(p => !p.stale); if (near && near.km <= 6 && !kidBeeped.has(near.hex)) { kidBeeped.add(near.hex); try { beep(); } catch {} }
    const h = kidCards(), l = kidBox.querySelector(".kid-list"); if (l.dataset.k !== h) { l.dataset.k = h; l.innerHTML = h; } const c = kidBox.querySelector(".kid-ch"), ch = window.challengeHtml ? challengeHtml() : ""; if (c && c.dataset.k !== ch) { c.dataset.k = ch; c.innerHTML = ch; } } } // האתגר היומי מגיע מ-ideas2.js
  // הקראה בקול של סוג המטוס ומאיפה הוא בא (164), גם כשקול ההתראות כבוי
  function kidSay(hex) {
    const p = planes.get(hex); if (!p || typeof sayText !== "function") return;
    const r = EXTRA.get(hex)?.route, pl = a => a?.city || a?.name || "", a = pl(r?.from), b = pl(r?.to);
    const tn = typeName(p), w = kidWhere(p);
    sayText(a && b ? tx("kidSayRoute", { t: tn, a, b, w }) : tx("kidSayTxt", { t: tn, w }), true, false, S.lang === "en" ? "en" : "he");
  }
  function openKid(trigger) {
    if (kidBox) return;
    kidBack = trigger || document.activeElement;
    kidBox = document.createElement("section");
    kidBox.className = "kid"; kidBox.setAttribute("role", "dialog"); kidBox.setAttribute("aria-modal", "true"); kidBox.setAttribute("aria-labelledby", "kid-h");
    kidBox.innerHTML = `<div class="kid-head"><h2 id="kid-h">${esc(tx(kidKey("kidTitle")))}</h2><button class="kid-x">${esc(tx("kidBack"))}</button></div><div class="kid-ch"></div><div class="kid-list"></div>`
      + `<div class="kid-btns"><button class="kid-album">${esc(tx("kidAlbum"))}</button><button class="kid-quiz">${esc(tx("kidQuiz"))}</button></div>`;
    document.body.appendChild(kidBox);
    drawKid();
    kidBox.addEventListener("click", e => {
      if (e.target.closest(".kid-x")) return closeKid();
      if (e.target.closest(".kid-quiz")) return quiz(e.target.closest("button"));
      if (e.target.closest(".kid-album")) { closeKid(); openList("album-sheet"); return; }
      const sy = e.target.closest(".kid-say"); if (sy) { kidSay(sy.dataset.say); return; }
      const c = e.target.closest(".kid-card"); if (c) { closeKid(); pick(c.dataset.hex); }
    });
    kidBox.querySelector(".kid-x").focus();
  }
  function closeKid() { kidBox?.remove(); kidBox = null; if (kidBack?.isConnected && kidBack !== document.body && !kidBack.closest("[hidden]")) kidBack.focus(); else $("nav-map")?.focus(); kidBack = null; } // חזרה ממצב ילדים עם פוקוס, לא ל-body
  // ---------- מרכז ילדים: כפתור ילד מתחת לרמקול, כל הילדים במקום אחד ----------
  let kidsBox = null, kidsAlbumReturn = false;
  const kidsBtnLabel = () => { const b = $("kids-btn"); if (b && b.getAttribute("aria-label") !== tx("kidsBtn")) { b.setAttribute("aria-label", tx("kidsBtn")); b.title = tx("kidsBtn"); } };
  function buildKidsBtn() {
    if ($("kids-btn")) return;
    const anchor = $("noise-btn") || $("locate"); // ideas נטען לפני ideas2: הרמקול ייכנס אחרי locate, מעל כפתור הילד
    if (!anchor) return;
    anchor.insertAdjacentHTML("afterend", `<button class="fab kids-fab" id="kids-btn" aria-expanded="false" aria-controls="kids-panel" aria-label="${esc(tx("kidsBtn"))}" title="${esc(tx("kidsBtn"))}"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="5.9" r="4.1" fill="currentColor" stroke="none"/><path d="M12 10.7v4.5M12 12.1 7.3 9.6M12 12.1l4.7-2.5M12 15.2 8.5 20.5M12 15.2l3.5 5.3"/></svg></button>`);
    $("kids-btn").addEventListener("click", () => kidsBox ? closeKids() : openKids()); // לחיצה שנייה סוגרת
  }
  function closeKids(focus = true) {
    kidsBox?.remove(); kidsBox = null;
    $("kids-btn")?.setAttribute("aria-expanded", "false");
    if (focus) $("kids-btn")?.focus();
  }
  function openKids() {
    if (kidsBox) return;
    kidsBtnLabel();
    const albN = Object.keys(albumGet()).length, ppN = Object.keys(passport()).length;
    const card = (act, title, desc, cls = "") => `<button class="kids-card ${cls}" data-k="${act}"><b>${esc(title)}</b><small>${esc(desc)}</small></button>`;
    kidsBox = document.createElement("section");
    kidsBox.id = "kids-panel"; kidsBox.className = "kids"; kidsBox.setAttribute("role", "dialog"); kidsBox.setAttribute("aria-labelledby", "kids-h");
    kidsBox.innerHTML = `<div class="kids-head"><h2 id="kids-h">${esc(tx("kidsTitle"))}</h2><button class="kids-x" aria-label="${esc(tx("quizClose"))}">✕</button></div>`
      + `<div class="kids-grid">`
      + card("kid", tx("kKidNow"), tx("kKidD"), "main")
      + card("quiz", tx("quiz"), tx("kQuizD"))
      + card("album", tx("kAlbum"), tx(albN ? "kAlbumD" : "kAlbum0", { n: albN }))
      + card("passport", tx("passport"), tx(ppN ? "kPassD" : "kPass0", { n: ppN }))
      + `<button class="kids-card wide" data-k="challenge">${window.challengeHtml ? challengeHtml() : `<b>${esc(tx("kCh"))}</b><small>${esc(tx("kChD"))}</small>`}</button>`
      + `</div><div class="kids-set"><h3>${esc(tx("kidsSet"))}</h3>`
      + `<label class="line"><span>${esc(tx("kKidAuto"))}</span><input type="checkbox" class="sw" id="kid-sw"${IS().kid ? " checked" : ""}></label><p class="hint">${esc(tx("kidHint"))}</p></div>`;
    document.body.appendChild(kidsBox);
    const btn = $("kids-btn");
    let top = btn ? btn.getBoundingClientRect().bottom + 8 : 282;
    kidsBox.style.maxHeight = "calc(100dvh - 20px)";
    top = Math.max(10, Math.min(top, innerHeight - kidsBox.scrollHeight - 10)); // הכול נכנס בלי גלילה: הפאנל עולה אם צריך
    kidsBox.style.top = top + "px"; kidsBox.style.maxHeight = `calc(100dvh - ${Math.round(top) + 10}px)`;
    btn?.setAttribute("aria-expanded", "true");
    kidsBox.addEventListener("click", e => {
      if (e.target.closest(".kids-x")) return closeKids();
      const c = e.target.closest("[data-k]"); if (!c) return;
      const act = c.dataset.k;
      if (act === "kid") { closeKids(false); openKid($("kids-btn")); }
      else if (act === "quiz") quiz(c); // הפאנל נשאר מתחת לחידון, פוקוס חוזר לכרטיס
      else if (act === "challenge") { c.focus(); if (window.skyIdeas2?.challenge) skyIdeas2.challenge(); else note(tx("kChD"), false, "explain"); }
      else { // אלבום / דרכון: אותו גיליון קיים, סגירה חוזרת למרכז
        closeKids(false); openList("album-sheet"); kidsAlbumReturn = true;
        if (act === "passport") { let n = 0; const iv = setInterval(() => { const el = document.querySelector("#album-body .passport"); if (el || ++n > 20) { clearInterval(iv); el?.scrollIntoView({ block: "start" }); } }, 100); }
      }
    });
    $("kid-sw").addEventListener("change", e => { setIS("kid", e.target.checked); if (e.target.checked) { closeKids(false); openKid($("kids-btn")); } });
    kidsBox.querySelector(".kids-x").focus();
  }
  window.onAlbumClose = () => { if (!kidsAlbumReturn) return false; kidsAlbumReturn = false; closeLists(); openKids(); return true; };
  window.onAlbumDismiss = () => { kidsAlbumReturn = false; }; // נסגר מהפוטר/רשימה אחרת: לא חוזרים למרכז בפעם הבאה
  document.addEventListener("click", e => { // לחיצה מחוץ לפאנל סוגרת, בלי לגנוב את הפעולה
    if (kidsBox && !quizBox && !kidBox && !document.querySelector(".modal-backdrop.i2") && !e.target.closest("#kids-panel,#kids-btn")) closeKids(false);
  }, true);
  document.addEventListener("keydown", e => {
    if (e.key !== "Escape") return;
    if (quizBox) { e.stopImmediatePropagation(); closeQuiz(); }
    else if (kidBox) { e.stopImmediatePropagation(); closeKid(); }
    else if (kidsBox && !document.querySelector(".modal-backdrop.i2")) { e.stopImmediatePropagation(); closeKids(); }
  }, true);

  // ---------- הגדרות: מצב ילדים, סיכום ערב ומקומות שמורים ----------
  // שינוי מקומות מעדכן מיד את עותק הסנכרון של ה-SW (או מוחק כשהפוש כבוי), בלי לחכות לסנכרון הבא:
  // אחרת רישום מחדש ברקע היה מחזיר לשרת מקום שכובה/נמחק
  const refreshPushSyncPlaces = async () => {
    try {
      if (S.pushOff) { await dropPushSync(); return; }
      const c = await caches.open("sky-recent");
      const saved = await c.match("push-sync").then(r => r ? r.json() : null).catch(() => null);
      if (!saved?.body) return; // אין עותק: לא רשומים לפוש
      saved.body.places = syncPlaces();
      await c.put("push-sync", new Response(JSON.stringify(saved), { headers: { "Content-Type": "application/json" } }));
    } catch {}
  };
  const placesChanged = () => { placesCache = null; placesAt = 0; return refreshPushSyncPlaces(); }; // cache בטל, עותק SW מעודכן מיד
  const places = () => (Array.isArray(IS().places) ? IS().places : []).filter(x => x && typeof x.n === "string" && x.n && Array.isArray(x.ll) && x.ll.every(Number.isFinite) && Math.abs(x.ll[0]) <= 90 && Math.abs(x.ll[1]) <= 180);
  // בלי מיקום אין מה לשמור: הכפתור כבוי, וכתוב למה
  function placeLock() {
    const f = $("place-form"), st = $("place-status"); if (!f || !st) return;
    const off = !S.me, b = f.querySelector("button"), i = $("place-name");
    b.disabled = i.disabled = off;
    if (off) { st.textContent = tx("placeNoMe"); st.dataset.lock = "1"; } else if (st.dataset.lock) { st.textContent = ""; delete st.dataset.lock; }
  }
  function drawPlaces() {
    const box = $("places"); if (!box) return;
    const list = places();
    // שורה אחת למקום: שם (לחיצה = מיקום חי), מתג התראות במקביל, מחיקה. בלי מחסן כפתורים
    const hourOpts = v => `<option value="">${esc(tx("placeAllDay"))}</option>` +
      Array.from({ length: 24 }, (_, h) => `<option value="${h}"${v === h ? " selected" : ""}>${String(h).padStart(2, "0")}:00</option>`).join("");
    const many = list.length > 1;
    box.innerHTML = (list.length ? list.map((x, i) => `<div class="place-item" data-i="${i}"><div class="place-row">${many ? `<button class="place-grab" data-grab="${i}" aria-label="${esc(tx("placeDrag", { n: x.n }))}">⠿</button>` : ""}<button class="place-use" data-i="${i}" aria-label="${esc(tx("placeUse", { n: x.n }))}"><bdi>${esc(x.n)}</bdi></button><label class="place-on"><input type="checkbox" class="sw" data-on="${i}" aria-label="${esc(tx("placeOn", { n: x.n }))}"${x.on ? " checked" : ""}></label><button class="place-del" data-del="${i}" aria-label="${esc(tx("placeDel", { n: x.n }))}">✕</button></div>`
      + (x.on ? `<div class="place-hours"><span>${esc(tx("placeHours"))}</span><label>${esc(tx("placeFrom"))} <select data-h0="${i}" aria-label="${esc(tx("placeHours"))} ${esc(x.n)}">${hourOpts(x.h0)}</select></label><label>${esc(tx("placeTo"))} <select data-h1="${i}" aria-label="${esc(tx("placeHours"))} ${esc(x.n)}">${hourOpts(x.h1)}</select></label></div>` : "") + `</div>`).join("") : `<p class="hint">${esc(tx("placeNone"))}</p>`)
      + `<p class="hint">${esc(tx("placeHint"))}</p>`;
  }
// סימולטור הגדרות (רעיון 3): כמה התראות היו יוצאות מהמעברים שנרשמו במכשיר,
// עם ההגדרות האלה. מעבר = {at, day, hour, cats, km} (km = מרחק המעבר הקרוב).
// שקט חוסם חוץ ממצוקה שנבחרה; אין מכסה יומית (27.12.2026).
window.simulatePasses = (passes, cfg = {}) => {
  const alerts = Array.isArray(cfg.alerts) ? cfg.alerts : [], near = Number(cfg.near) || 5;
  const inQ = h => cfg.quiet && cfg.quietFrom !== cfg.quietTo &&
    (cfg.quietFrom > cfg.quietTo ? h >= cfg.quietFrom || h < cfg.quietTo : h >= cfg.quietFrom && h < cfg.quietTo);
  let n = 0, quietBlocked = 0, matched = 0;
  for (const x of Array.isArray(passes) ? passes : []) {
    if (!x || !Array.isArray(x.cats) || !Number.isFinite(x.km)) continue;
    const hit = x.cats.filter(c => alerts.includes(c));
    if (!hit.length) continue;
    const eff = hit.includes("sos") ? Math.max(near, 30) : hit.includes("over") ? Math.max(near, 3) : near;
    if (x.km > eff) continue;
    matched++;
    if (inQ(x.hour) && !hit.includes("sos")) { quietBlocked++; continue; }
    n++;
  }
  return { n, matched, quietBlocked };
};
// אבחון "למה לא קיבלתי התראה?" (רעיון 2): קודי סיבה לפי סדר חומרה, מהמצב
// הנוכחי בלבד — בלי לנחש על העבר. ריק = הכול תקין כרגע.
window.alertDiag = (st = {}) => {
  const out = [];
  if (!st.hasLoc) out.push("noLoc");
  if (!st.hasCats) out.push("noCats");
  if (st.quietNow) out.push("quiet");
  if (st.pushOff) out.push("pushOff");
  else if (st.pushDenied) out.push("pushDenied");
  else if (!st.pushLive) out.push("pushNotLive");
  if (st.dataStale) out.push("dataStale");
  else if (st.dataPartial) out.push("dataPartial");
  if (st.placesInactive > 0) out.push("placeInactive");
  return out;
};
  // ---------- אבחון + סימולטור (רעיונות 2/3) ----------
  const passes = () => { const v = store.get("sky-passes", []); return Array.isArray(v) ? v : []; };
  const passSeen = new Map();
  function recordPasses() {
    if (DEMO || !S.me) return;
    const now = Date.now(), list = passes().filter(x => x && now - x.at < 48 * 3600000);
    let dirty = list.length !== passes().length;
    for (const p of planes.values()) {
      if (p.stale || !p.cats) continue;
      const km = Math.min(p.km ?? 999, p.cpaT > 0 ? p.cpaKm ?? 999 : 999);
      if (!(km <= 20) || now - (passSeen.get(p.hex) || 0) < 600000) continue;
      passSeen.set(p.hex, now);
      const d = new Date(now);
      list.push({ at: now, day: d.toDateString(), hour: d.getHours(), cats: p.cats.slice(0, 8), km: Math.round(km * 10) / 10 });
      dirty = true;
    }
    if (dirty) store.set("sky-passes", list.slice(-500));
  }
  function drawDiag() {
    const box = $("diag-box"); if (!box) return;
    const hour = new Date().getHours();
    const quietNow = S.quiet && S.quietFrom !== S.quietTo &&
      (S.quietFrom > S.quietTo ? hour >= S.quietFrom || hour < S.quietTo : hour >= S.quietFrom && hour < S.quietTo);
    const today = new Date().toDateString();
    const reasons = alertDiag({
      hasLoc: !!S.me, hasCats: S.alerts.length > 0 || S.flights.length > 0 || S.watchHex.length > 0,
      quietNow, pushOff: !!S.pushOff,
      pushDenied: "Notification" in window && Notification.permission === "denied",
      pushLive: typeof pushLive !== "undefined" && pushLive,
      dataStale: typeof dataStale !== "undefined" && (dataStale || fails >= 3),
      dataPartial: typeof dataPartial !== "undefined" && dataPartial,
      placesInactive: places().filter(x => x.on && !placeActiveHour(x.h0, x.h1, hour)).length,
    });
    const nearSel = $("sim-near"), near = nearSel ? +nearSel.value : S.near;
    const sim = simulatePasses(passes(), { alerts: S.alerts, near, quiet: S.quiet, quietFrom: S.quietFrom, quietTo: S.quietTo });
    box.innerHTML = `<h3 class="cat-h">${esc(tx("diagTitle"))}</h3>`
      + (reasons.length ? reasons.map(r => `<p class="hint warn">${esc(tx("diag_" + r))}</p>`).join("")
        : `<p class="hint">${esc(tx("diagOk"))}</p>`)
      + `<h3 class="cat-h">${esc(tx("simTitle"))}</h3>`
      + `<label class="line"><span>${esc(tx("simNear"))}</span><select id="sim-near">${[2, 5, 10, 20].map(n => `<option value="${n}"${n === near ? " selected" : ""}>${n} km</option>`).join("")}</select></label>`
      + `<p class="hint">${esc(passes().length ? tx("simResult", { near, n: sim.n, matched: sim.matched, q: sim.quietBlocked }) : tx("simNone"))}</p>`;
    $("sim-near").addEventListener("change", drawDiag);
  }
  function buildSettings() {
    const where = $("where"), loc = where?.closest(".group");
    if (!loc || $("ideas-set")) return;
    loc.insertAdjacentHTML("beforeend", `<h3 class="cat-h">${esc(tx("places"))}</h3><div id="places" class="flights-list"></div>`
      + `<form id="place-form" class="flight-form"><input id="place-name" maxlength="20" autocomplete="off" placeholder="${esc(tx("placeName"))}" aria-label="${esc(tx("placeName"))}" aria-describedby="place-status"><button type="submit">${esc(tx("placeSave"))}</button></form>`
      + `<p class="hint" id="place-status" role="status"></p><button class="wide" id="place-pick">${esc(tx("placePick"))}</button>`);
    loc.insertAdjacentHTML("afterend", `<details class="group" id="ideas-set"><summary><h2>${esc(tx("group"))}</h2></summary>`
      + `<label class="line"><span>${esc(tx("digest"))}</span><input type="checkbox" class="sw" id="digest-sw"${IS().digest ? " checked" : ""}></label><p class="hint">${esc(tx("digestHint"))}</p></details>`);
    drawPlaces(); placeLock(); const baseWhere = drawWhere; drawWhere = function () { const r = baseWhere.apply(this, arguments); placeLock(); return r; };
    const alertsGroup = $("qt")?.closest("details");
    if (alertsGroup && !$("diag-box")) {
      alertsGroup.insertAdjacentHTML("beforeend", `<div id="diag-box"></div>`);
      drawDiag();
      document.addEventListener("change", e => {
        if (e.target.closest?.("#settings") && !$("settings").hidden) setTimeout(drawDiag, 0);
      });
    }
    $("digest-sw").addEventListener("change", e => { setIS("digest", e.target.checked); pushSync(true); });
    $("place-form").addEventListener("submit", e => {
      e.preventDefault();
      const st = $("place-status"), n = $("place-name").value.trim().slice(0, 20), list = places();
      if (!S.me) { st.textContent = tx("placeNeed"); return; }
      if (!n) { $("place-name").focus(); return; }
      if (list.length >= 6 && !list.some(x => x.n === n)) { st.textContent = tx("placeFull"); return; }
      const others = list.filter(x => x.n !== n), on = others.filter(x => x.on).length < 3;
      setIS("places", [...others, { n, ll: [+S.me[0].toFixed(4), +S.me[1].toFixed(4)], on }]); placesChanged();
      $("place-name").value = ""; st.textContent = tx(on ? "placeSavedOn" : "placeSavedOff", { n }); drawPlaces(); pushSync(true); load(true);
    });
    const movePlace = (from, to) => {
      const list = places(); if (!list[from] || to < 0 || to >= list.length || from === to) return;
      const [x] = list.splice(from, 1); list.splice(to, 0, x);
      setIS("places", list); placesChanged(); drawPlaces(); pushSync(true);
      $("place-status").textContent = tx("placeMoved", { n: x.n, i: to + 1, m: list.length });
      $("places").querySelector(`[data-grab="${to}"]`)?.focus();
    };
    // גרירת סדר במגע/עכבר/עט (Pointer Events, לא HTML5 drag): הידית בלבד גוררת,
    // כדי שגלילת ההגדרות לא תיתקע. חצים ↑↓ וכפתורי ↑↓ הם החלופה בלי גרירה.
    let pdrag = null;
    $("places").addEventListener("pointerdown", e => {
      const g = e.target.closest("[data-grab]"); if (!g || pdrag) return;
      const item = g.closest(".place-item"); if (!item) return;
      e.preventDefault();
      pdrag = { item, id: e.pointerId, y0: e.clientY, moved: false };
      try { g.setPointerCapture(e.pointerId); } catch {}
      item.classList.add("dragging");
    });
    $("places").addEventListener("pointermove", e => {
      if (!pdrag || e.pointerId !== pdrag.id) return;
      const dy = e.clientY - pdrag.y0; if (Math.abs(dy) > 6) pdrag.moved = true;
      pdrag.item.style.transform = `translateY(${dy}px)`;
      const box = $("places"), mid = pdrag.item.getBoundingClientRect().top + pdrag.item.offsetHeight / 2;
      const gap = 6, next = pdrag.item.nextElementSibling, prev = pdrag.item.previousElementSibling;
      if (dy > 0 && next?.classList.contains("place-item")) {
        const r = next.getBoundingClientRect();
        if (mid > r.top + r.height / 2) { box.insertBefore(next, pdrag.item); pdrag.y0 += r.height + gap; }
      } else if (dy < 0 && prev?.classList.contains("place-item")) {
        const r = prev.getBoundingClientRect();
        if (mid < r.top + r.height / 2) { box.insertBefore(pdrag.item, prev); pdrag.y0 -= r.height + gap; }
      }
    });
    const endDrag = e => {
      if (!pdrag || (e.pointerId != null && e.pointerId !== pdrag.id)) return;
      const { item, moved } = pdrag; pdrag = null;
      item.classList.remove("dragging"); item.style.transform = "";
      if (e.type === "pointercancel") { drawPlaces(); return; } // ביטול מערכת לא שומר סדר
      if (!moved) { const i = +item.dataset.i; movePlace(i, i === 0 ? 1 : i - 1); return; } // הקשה על הידית = חלופה בלי גרירה
      const order = [...$("places").querySelectorAll(".place-item")].map(el => +el.dataset.i);
      const list = places(), next = order.map(i => list[i]).filter(Boolean);
      if (next.length !== list.length) { drawPlaces(); return; }
      setIS("places", next); placesChanged(); drawPlaces(); pushSync(true);
      const to = order.indexOf(+item.dataset.i);
      $("place-status").textContent = tx("placeMoved", { n: next[to].n, i: to + 1, m: next.length });
      $("places").querySelector(`[data-grab="${to}"]`)?.focus();
    };
    $("places").addEventListener("pointerup", endDrag);
    $("places").addEventListener("pointercancel", endDrag);
    $("places").addEventListener("keydown", e => {
      const g = e.target.closest?.("[data-grab]"); if (!g) return;
      if (e.key === "ArrowUp") { e.preventDefault(); movePlace(+g.dataset.grab, +g.dataset.grab - 1); }
      if (e.key === "ArrowDown") { e.preventDefault(); movePlace(+g.dataset.grab, +g.dataset.grab + 1); }
    });
    $("places").addEventListener("click", e => {
      const list = places(), u = e.target.closest(".place-use"), d = e.target.closest("[data-del]");
      if (d) { setIS("places", list.filter((_, i) => i !== +d.dataset.del)); placesChanged(); drawPlaces(); pushSync(true); return; }
      if (u) { const x = list[+u.dataset.i]; if (x) { setManual(x.ll); $("place-status").textContent = tx("placeSet", { n: x.n }); } }
    });
    $("places").addEventListener("change", e => {
      const hi = e.target.dataset?.h0 ?? e.target.dataset?.h1;
      if (hi != null) { // שעות פעילות למקום (רעיון 6): ריק/שווה = כל היום. צד אחד נשמר ומחכה לשני, ועד אז כל היום
        const list = places(), x = list[+hi]; if (!x) return;
        const v = e.target.value === "" ? null : +e.target.value;
        if (e.target.dataset.h0 != null) x.h0 = v; else x.h1 = v;
        if (v == null || x.h0 === x.h1) { delete x.h0; delete x.h1; }
        setIS("places", list); placesChanged(); drawPlaces(); pushSync(true); load(true); return;
      }
      const i = e.target.dataset?.on; if (i == null) return;
      const list = places(), x = list[+i]; if (!x) return;
      if (e.target.checked && list.filter(y => y.on).length >= 3) { e.target.checked = false; $("place-status").textContent = tx("placeMaxOn"); return; }
      x.on = e.target.checked; setIS("places", list); placesChanged(); drawPlaces();
      $("place-status").textContent = "";
      pushSync(true); load(true); // מקום מופעל/כבוי מגיע לשרת מיד, ומטוסים סביבו נמשכים עכשיו
    });
    // בחירה על המפה דרוכה רק לחצי דקה, ומתבטלת במעבר מסך, כדי שהקשה מאוחרת לא תשנה מיקום בלי כוונה (ממצא 87)
    let pickH = null;
    const unpick = () => { if (pickH) { map.off("click", pickH); pickH = null; } };
    $("place-pick").addEventListener("click", () => {
      unpick(); location.hash = "#home"; note(tx("pickNote"), false, "explain");
      pickH = e => { pickH = null; setManual([e.latlng.lat, e.latlng.lng]); note(tx("picked"), false, "explain"); };
      map.once("click", pickH);
      setTimeout(unpick, 30000);
      setTimeout(() => addEventListener("hashchange", unpick, { once: true }), 0);
    });
  }

  const css = document.createElement("style");
  css.textContent = `.seeit{margin-top:4px}
.kid{position:fixed;inset:0;z-index:1500;background:var(--bg);display:flex;flex-direction:column;gap:14px;padding:calc(16px + var(--st)) 16px calc(16px + var(--sb));overflow-y:auto}
.kid-head{display:flex;align-items:center;justify-content:space-between;gap:10px}.kid-head h2{margin:0;font-size:var(--fs-lead);font-weight:800}
.kid-list{display:grid;gap:12px}.kid-row{display:flex;gap:8px;align-items:stretch}.kid-row .kid-card{flex:1;min-width:0}.kid-say{min-width:64px;font-size:var(--fs-lead);border-radius:24px}.kid-card{display:flex;align-items:center;gap:16px;text-align:start;background:var(--solid);border:2px solid var(--line);border-radius:24px;padding:16px;min-height:110px}
.kid-card svg{width:72px;height:72px;flex:none;fill:var(--c)}.kid-card span{display:flex;flex-direction:column;gap:4px;min-width:0}.kid-card b{font-size:var(--fs-6)}.kid-card small{font-size:var(--fs-4);color:var(--muted)}.kid-card em{font-style:normal;font-size:var(--fs-4)}
.kid-night{margin:0;font-size:var(--fs-4);text-align:center}.kid-none{font-size:var(--fs-5);text-align:center;margin:40px 0}.kid-arrow{display:flex;flex-direction:column;align-items:center;gap:2px;background:var(--acc-soft);border:2px solid var(--acc);border-radius:24px;padding:10px}.kid-arrow svg{width:120px;height:120px}.kid-arrow path{fill:var(--acc)}.kid-arrow text{font-size:var(--fs-2);font-weight:800;fill:var(--muted)}.kid-arrow b{font-size:var(--fs-lead)}.kid-arrow small{font-size:var(--fs-5);color:var(--muted);font-weight:700}.kid-card svg path,.kid-card svg ellipse{fill:var(--c);stroke:var(--outline);stroke-width:1}.quiz-sil svg path,.quiz-sil svg ellipse{fill:var(--plane);stroke:var(--outline);stroke-width:.9}.kid-btns{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:auto}.kid-btns button{min-height:64px;font-size:var(--fs-5);font-weight:800;border-radius:20px}
.quiz-lvl{display:flex;gap:6px;justify-content:center;margin-top:8px}.quiz-lvl button{min-height:48px;padding:4px 14px;border-radius:999px}.quiz-lvl [aria-pressed=true]{background:var(--acc);border-color:var(--acc);color:var(--on-acc)}.quiz-ph{display:block}.quiz-img{width:100%;max-height:42dvh;object-fit:cover;border-radius:16px;margin:8px 0 2px}.quiz-sil{display:grid;place-items:center;background:var(--acc-soft);min-height:180px}.quiz-sil svg{width:150px;height:150px;fill:var(--plane)}.quiz-clue{font-weight:700;text-align:center;font-size:var(--fs-4)}.quiz h2:focus{outline:none}.quiz-opts{display:grid;gap:8px;margin:10px 0}.quiz-opt{min-height:52px;font-weight:700;font-size:var(--fs-4);border-radius:14px}
.quiz-opt.ok{background:var(--ok);border-color:var(--ok);color:var(--on-strong)}.quiz-opt.bad{background:var(--err);border-color:var(--err);color:var(--on-strong)}.quiz-res{font-size:var(--fs-5);font-weight:800;margin:4px 0}.quiz .row{display:flex;gap:8px;margin-top:10px}.quiz-next:disabled{opacity:.55}.quiz .row button{flex:1}
.pp-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(88px,1fr));gap:8px;margin:8px 0}.pp-flag{display:flex;flex-direction:column;align-items:center;gap:2px;background:var(--bg);border:1px solid var(--line);border-radius:14px;padding:8px 4px;text-align:center}.pp-flag b{font-size:var(--fs-hero);line-height:1}.pp-flag small{font-size:var(--fs-1)}
.place-hours{display:flex;align-items:center;gap:8px;padding:0 6px 6px;font-size:var(--fs-3);color:var(--muted)}.place-hours select{min-height:48px}
.place-on{display:flex;align-items:center;gap:8px;min-height:48px;flex:none}.place-row{display:flex;align-items:center;gap:8px;padding:2px 0;flex:1 1 100%}.place-row .place-use{flex:1;text-align:start;background:none;border:0;min-height:48px;font-weight:700;padding:0 6px;color:var(--ink)}.place-row .place-del{background:none;border:0;min-width:48px;min-height:48px;color:var(--muted)}.place-item{flex:1 1 100%}.place-item.dragging{position:relative;z-index:2;background:var(--solid);border-radius:12px;box-shadow:var(--shadow)}.place-grab,.place-mv{background:none;border:0;min-width:48px;min-height:48px;color:var(--muted);font-size:var(--fs-5);padding:0}.place-grab{touch-action:none;cursor:grab}.place-mv:disabled{opacity:.25}
.kids-fab svg{width:28px;height:28px;stroke-width:2.4}.kids-fab[aria-expanded="true"]{background:var(--acc-soft);color:var(--acc);border-color:var(--acc)}
.kids{position:fixed;z-index:1550;top:282px;inset-inline-end:12px;width:min(366px,calc(100vw - 24px));overflow-y:auto;background:var(--solid);border:1px solid var(--line);border-radius:24px;box-shadow:var(--shadow-lg);padding:12px;animation:in .18s}
.kids-head{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:7px}.kids-head h2{margin:0;font-size:var(--fs-6);font-weight:800}
.kids-x{width:48px;min-height:48px;padding:0;border-radius:50%;background:var(--acc-soft);border:0;flex:none}
.kids-grid{display:grid;grid-template-columns:1fr 1fr;gap:7px}
.kids-card{display:flex;flex-direction:column;align-items:flex-start;gap:4px;text-align:start;min-height:74px;padding:10px;border:2px solid var(--line);border-radius:20px;background:var(--bg);color:var(--ink)}
.kids-card b{font-size:var(--fs-4);line-height:1.22}.kids-card small{color:var(--muted);font-size:var(--fs-3);line-height:1.3}
.kids-card.wide{grid-column:1/-1;min-height:0}.kids-card.main{background:var(--acc-soft);border-color:var(--acc)}
.kids .i2-ch{border:0;padding:0;background:none;color:var(--ink);gap:1px}.kids .i2-ch b{font-size:var(--fs-4)}.kids .i2-ch span{font-size:var(--fs-4)}.kids .i2-ch small{font-size:var(--fs-2)}
.kids-set{margin-top:8px;border-top:1px solid var(--line);padding-top:4px}.kids-set h3{margin:2px 0 0;font-size:var(--fs-4)}.kids-set .line{padding:7px 0}.kids-set .hint{margin:0;font-size:var(--fs-3)}
@media(max-width:360px){.kid-card{gap:10px;padding:12px}.kid-card svg{width:48px;height:48px}.kid-card b{font-size:var(--fs-4)}.kid-say{min-width:48px;padding:0}}
@media(prefers-reduced-motion:reduce){.kid,.kids,.quiz .modal-card{animation:none}}`;
  document.head.appendChild(css);

  // ביקורת P2-UX-1: הסייר מצא "📍 מקומות שמורים" בעברית אחרי מעבר לאנגלית. הקובץ בנה את הטקסטים פעם אחת ולא הקשיב להחלפת שפה
  function relabelSettings() {
    const set = (el, v) => { if (el && el.textContent !== v) el.textContent = v; };
    set($("places")?.previousElementSibling, tx("places"));
    const n = $("place-name"); if (n) { n.placeholder = tx("placeName"); n.setAttribute("aria-label", tx("placeName")); }
    set($("place-form")?.querySelector("button"), tx("placeSave"));
    set($("place-pick"), tx("placePick"));
    const g = $("ideas-set");
    if (g) set(g.querySelector("summary h2"), tx("group"));
    const dl = $("digest-sw")?.closest(".line"); // לפי המזהה: מ-2.47 השורה עוברת למקטע ההתראות
    if (dl) { set(dl.querySelector("span"), tx("digest")); if (dl.nextElementSibling?.matches?.("p.hint")) set(dl.nextElementSibling, tx("digestHint")); }
    if ($("places")) drawPlaces();
    if ($("diag-box")) drawDiag();
    kidsBtnLabel();
  }
  if (typeof addEventListener === "function") addEventListener("skylang", relabelSettings);
  buildSettings();
  buildKidsBtn();
  scanRare();
  setInterval(() => { if (document.hidden) return; scanRare(); recordPasses(); recordPassport(); drawKid(); kidsBtnLabel(); if (!$("settings").hidden && !$("diag-box")?.contains(document.activeElement)) drawDiag(); }, 2500);
  if (IS().kid && !DEMO && location.hash !== "#settings") openKid();
  window.skyIdeas = { kidSay, kidCards, quiz, openKid, closeKid, openKids, closeKids, passportHtml, recordPassport, buildQuiz, quizPick, QUIZ_KINDS };
})();

