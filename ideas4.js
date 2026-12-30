// השמיים מעלינו - רעיונות קבוצה C (20.12.2026): לוח צלם שמש/ירח, עננות שמסתירה,
// רעש חזוי לפני מעבר, מסלול נדיר בנתב"ג, וייצוא טיסה ליומן (ICS).
// נטען אחרי ideas3.js, ולא בפתיחה הראשונה. בלי מפתח ובלי עלות: חישוב מקומי +
// Open-Meteo חינמי דרך /api/weather של השרת (מיקום מעוגל לכ-1 ק"מ, מטמון 15 דק׳).
// כל מספר כאן הערכה, והניסוח אומר זאת.
(function () {
  const TX = {
    he: {
      sky: "📸 לוח שמיים", skyTitle: "📸 לוח שמיים — צילום, עננות, רעש ומסלול",
      skyHint: "הערכות מהמיקום שלך ומהמטוסים החיים. מסלול המטוס יכול להשתנות, אז כדאי לצאת מוקדם.",
      needLoc: "צריך את המיקום שלך בשביל זה. אפשר להפעיל אותו בהגדרות.",
      photo: "☀️ מול השמש או הירח", photoNone: "ב-15 הדקות הקרובות אף מטוס לא צפוי לעבור קרוב לשמש או לירח מהמיקום שלך.",
      photoBest: "הכי קרוב שצפוי: {n} יעבור כ-{s}° מה{body} בעוד {m} דק׳.",
      photoRow: "{n} — כ-{s}° מה{body} בעוד {m} דק׳, להביט {dir} ובגובה {el}° מעל האופק",
      calHint: " · מצפן הטלפון עם הכיול שלך: כ-{c}°",
      sun: "שמש", moon: "ירח", sunNow: "השמש עכשיו {dir}, {el}° מעל האופק", moonNow: "הירח עכשיו {dir}, {el}° מעל האופק, מואר כ-{i}%",
      bodyDown: "השמש והירח לא זמינים לצילום כרגע (מתחת לאופק או ירח כמעט חשוך).",
      goldenNow: "🌅 שעת זהב עכשיו, עד {t} — האור הכי יפה למטוסים.", goldenNext: "🌅 שעת הזהב הבאה {a}–{b}.",
      blueNow: "🌆 שעה כחולה עכשיו, עד {t}.", sunTimes: "זריחה {r} · שקיעה {s}",
      cloud: "☁️ עננות", cloudNone: "אין כרגע נתוני עננות (אין חיבור למזג האוויר). ההתראות ממשיכות כרגיל.",
      cloudSum: "כיסוי עננים {t}% (נמוך {l}% · בינוני {m}% · גבוה {h}%). בסיס ענן נמוך מוערך כ-{b} מ׳.",
      cloudSumNoBase: "כיסוי עננים {t}% (נמוך {l}% · בינוני {m}% · גבוה {h}%).",
      cloudHiddenN: "כ-{n} מהמטוסים הקרובים כנראה מוסתרים מעל העננים — שווה לחכות או להסתכל על הנמוכים.",
      cloudClear: "השמיים פתוחים יחסית — מטוסים קרובים אמורים להיראות.",
      aq: "🌫️ איכות אוויר: AQI {a} ({label}) · PM2.5 {p} µg/m³", aqNoPm: "🌫️ איכות אוויר: AQI {a} ({label})",
      aqPmOnly: "🌫️ איכות אוויר: PM2.5 {p} µg/m³",
      aqGood: "טוב", aqMod: "בינוני", aqSens: "לא בריא לרגישים", aqBad: "לא בריא", aqVery: "לא בריא מאוד", aqHaz: "מסוכן",
      goNow: "🧭 צא עכשיו", goWait: "🧭 חכה", seeEye: "כנראה נראה בעין", seeMaybeEye: "אולי ייראה בעין", seeMap: "כנראה רק במפה",
      rLow: "עננות נמוכה {l}%", rTotal: "עננות {t}%", rRain: "גשם עכשיו", rVis: "ראות {v} ק\"מ", rNight: "לילה — מחפשים אורות של מטוס",
      seeHiddenLow: "☁️ כנראה מעל העננים הנמוכים (בסיס מוערך כ-{b} מ׳) — אולי לא ייראה מהקרקע",
      seeMaybe: "☁️ עננות נמוכה חלקית — ייתכן שיוסתר לרגעים",
      seeHiddenMid: "☁️ כנראה מעל שכבת עננים בינונית — אולי לא ייראה מהקרקע",
      seeDim: "☁️ עננות גבוהה צפופה — ייראה עמום",
      noise: "🔊 רעש חזוי במעברים הקרובים", noiseNone: "אין מעבר קרוב צפוי בחצי השעה הקרובה.",
      noiseRow: "{n} בעוד {m} דק׳, כ-{d} ק\"מ ממך — בערך {db} dB ({band})",
      noiseHint: "הערכה גסה לפי דגם, גובה ומרחק במעבר (±10 dB). רוח, מבנים וכיוון המנועים משנים את מה ששומעים.",
      bandQuiet: "חלש", bandAudible: "נשמע", bandLoud: "רועש", bandVery: "רועש מאוד",
      noiseLine: "🔊 במעבר בעוד {m} דק׳: בערך {db} dB ({band}) — הערכה גסה",
      rwy: "🛫 המסלול בנתב\"ג", rwyNone: "אין כרגע מספיק מטוסים נמוכים ליד נתב\"ג כדי לזהות מסלול.",
      rwyNow: "נוחתים על {l} · ממריאים מ-{u}", rwyLandOnly: "נוחתים על {l}", rwyUpOnly: "ממריאים מ-{u}",
      rwyRare: "🛫 מסלול נדיר בנתב\"ג: {what} {r} (כ-{s}% מהזמן לפי ההערכה)",
      rwyLand: "נחיתות על מסלול", rwyUp: "המראות ממסלול",
      rwyHint: "זיהוי מהמטוסים הנמוכים ליד השדה, והשוואה להרגל שנלמד במכשיר הזה. שני מטוסים לפחות צריכים לאשר לפני התראה.",
      rwyToggle: "להתריע על מסלול נדיר כשהאפליקציה פתוחה",
      icsDone: "📅 קובץ היומן מוכן — פתחו אותו כדי להוסיף ליומן עם תזכורת.",
      icsCopied: "📅 לא הצלחתי להוריד קובץ, אז פרטי האירוע הועתקו.",
      icsOver: "✈️ {f} מעליך (כ-{d} ק\"מ)", icsNear: "✈️ {f} עובר כ-{d} ק\"מ ממך", icsLand: "🛬 {f} נוחתת", icsFollow: "✈️ לעקוב אחרי {f}",
      icsDesc: "מהאפליקציה השמיים מעלינו. הזמן הערכה לפי המיקום והמהירות כרגע, ויכול להשתנות.",
      dirs: ["צפון", "צפון-מזרח", "מזרח", "דרום-מזרח", "דרום", "דרום-מערב", "מערב", "צפון-מערב"]
    },
    en: {
      sky: "📸 Sky board", skyTitle: "📸 Sky board — photo, clouds, noise, runway",
      skyHint: "Estimates from your location and the live planes. A plane's path can change, so head out early.",
      needLoc: "This needs your location. You can turn it on in Settings.",
      photo: "☀️ In front of the sun or moon", photoNone: "In the next 15 minutes no plane is expected to pass close to the sun or moon from where you are.",
      photoBest: "Closest expected: {n} passes about {s}° from the {body} in {m} min.",
      photoRow: "{n} — about {s}° from the {body} in {m} min, look {dir} and {el}° above the horizon",
      calHint: " · phone compass with your calibration: about {c}°",
      sun: "sun", moon: "moon", sunNow: "The sun is now {dir}, {el}° above the horizon", moonNow: "The moon is now {dir}, {el}° above the horizon, about {i}% lit",
      bodyDown: "The sun and moon are not available for a photo right now (below the horizon, or a nearly dark moon).",
      goldenNow: "🌅 Golden hour now, until {t} — the best light for planes.", goldenNext: "🌅 Next golden hour {a}–{b}.",
      blueNow: "🌆 Blue hour now, until {t}.", sunTimes: "Sunrise {r} · sunset {s}",
      cloud: "☁️ Clouds", cloudNone: "No cloud data right now (weather unreachable). Alerts keep working as usual.",
      cloudSum: "Cloud cover {t}% (low {l}% · mid {m}% · high {h}%). Estimated low cloud base about {b} m.",
      cloudSumNoBase: "Cloud cover {t}% (low {l}% · mid {m}% · high {h}%).",
      cloudHiddenN: "About {n} of the nearby planes are probably hidden above the clouds — wait, or watch the low ones.",
      cloudClear: "The sky is fairly open — nearby planes should be visible.",
      aq: "🌫️ Air quality: AQI {a} ({label}) · PM2.5 {p} µg/m³", aqNoPm: "🌫️ Air quality: AQI {a} ({label})",
      aqPmOnly: "🌫️ Air quality: PM2.5 {p} µg/m³",
      aqGood: "good", aqMod: "moderate", aqSens: "unhealthy for sensitive groups", aqBad: "unhealthy", aqVery: "very unhealthy", aqHaz: "hazardous",
      goNow: "🧭 Go out now", goWait: "🧭 Wait", seeEye: "probably visible to the eye", seeMaybeEye: "may be visible to the eye", seeMap: "probably map-only",
      rLow: "low cloud {l}%", rTotal: "cloud cover {t}%", rRain: "raining now", rVis: "visibility {v} km", rNight: "night — look for plane lights",
      seeHiddenLow: "☁️ Probably above the low clouds (base estimated at {b} m) — may not be visible from the ground",
      seeMaybe: "☁️ Patchy low cloud — may be hidden at times",
      seeHiddenMid: "☁️ Probably above a mid cloud layer — may not be visible from the ground",
      seeDim: "☁️ Dense high cloud — will look dim",
      noise: "🔊 Predicted noise at upcoming passes", noiseNone: "No close pass expected in the next half hour.",
      noiseRow: "{n} in {m} min, about {d} km from you — roughly {db} dB ({band})",
      noiseHint: "A rough estimate from model, altitude and pass distance (±10 dB). Wind, buildings and engine direction change what you hear.",
      bandQuiet: "faint", bandAudible: "audible", bandLoud: "loud", bandVery: "very loud",
      noiseLine: "🔊 At the pass in {m} min: roughly {db} dB ({band}) — rough estimate",
      rwy: "🛫 Runway at Ben Gurion", rwyNone: "Not enough low planes near Ben Gurion right now to tell the runway.",
      rwyNow: "Landing on {l} · taking off from {u}", rwyLandOnly: "Landing on {l}", rwyUpOnly: "Taking off from {u}",
      rwyRare: "🛫 Rare runway at Ben Gurion: {what} {r} (about {s}% of the time, estimated)",
      rwyLand: "landings on runway", rwyUp: "takeoffs from runway",
      rwyHint: "Read from the low planes near the airport, compared with the habit learned on this device. At least two planes must agree before an alert.",
      rwyToggle: "Alert me about a rare runway while the app is open",
      icsDone: "📅 Calendar file ready — open it to add the event with a reminder.",
      icsCopied: "📅 Couldn't download a file, so the event details were copied.",
      icsOver: "✈️ {f} over you (about {d} km)", icsNear: "✈️ {f} passes about {d} km from you", icsLand: "🛬 {f} landing", icsFollow: "✈️ Follow {f}",
      icsDesc: "From the Sky Above app. The time is an estimate from the current position and speed, and can change.",
      dirs: ["north", "northeast", "east", "southeast", "south", "southwest", "west", "northwest"]
    }
  };
  const LX = () => TX[S.lang] || TX.he;
  const tx = (k, v = {}) => String(LX()[k] ?? k).replace(/\{(\w+)\}/g, (_, x) => v[x] ?? "");
  const IS = () => { const o = store.get("sky-ideas", {}); return o && typeof o === "object" ? o : {}; };
  const setIS = (k, v) => { const o = { ...IS() }; if (v === undefined) delete o[k]; else o[k] = v; store.set("sky-ideas", o); };
  const R = Math.PI / 180, modal = (...a) => window.skyIdeas2.modal(...a);
  const nameOf = p => (typeof label === "function" ? label(p) : p.call || p.hex) || "";
  const fmt = n => Math.round(n).toLocaleString(S.lang === "en" ? "en-US" : "he-IL");
  const live = () => [...planes.values()].filter(p => !p.stale);
  const dirName = az => LX().dirs[Math.round(((az % 360) + 360) % 360 / 45) % 8];
  // כיול מצפן/מצלמה: אותו sky-ideas.camOff.h (מתוקן = גולמי + h), נכתב בכיול ב-pointer.js.
  // כיוון העולם לא משתנה; רק קריאת המצפן שהטלפון יציג כשמכוונים אליו.
  // |h|>60 לא מופעל, כמו התקרה בכיול המצפן.
  const calH = () => { const h = IS().camOff?.h; if (!Number.isFinite(h)) return 0;
    const n = ((h % 360) + 540) % 360 - 180; return Math.abs(n) > 60 ? 0 : n; };
  const compassAz = az => ((az - calH()) % 360 + 360) % 360;
  const kx = lat => typeof kxAt === "function" ? kxAt(lat) : 111.32 * Math.cos(lat * R);
  const ky = lat => typeof kyAt === "function" ? kyAt(lat) : 111.13;
  const dLon = (a, b) => ((a - b + 540) % 360) - 180;

  // ---------- 9. שמש וירח: מיקום בשמיים וחציית מטוס ----------
  // שמש: אותה נוסחה כמו sunAlt ב-ideas.js, עם אזימוט. דיוק ~0.1°.
  function sunPos(lat, lon, t) {
    const d = (t - 946728000000) / 86400000;
    const g = (357.529 + 0.98560028 * d) * R, q = 280.459 + 0.98564736 * d;
    const L = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * R, e = (23.439 - 0.00000036 * d) * R;
    const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)), dec = Math.asin(Math.sin(e) * Math.sin(L));
    const ha = ((18.697374558 + 24.06570982441908 * d) % 24) * 15 * R + lon * R - ra;
    return azAlt(lat, dec, ha);
  }
  // ירח: קירוב Meeus מקוצר, דיוק ~0.3° — מספיק ל"קרוב לירח", לא לחצייה מדויקת על הדיסקה.
  function moonPos(lat, lon, t) {
    const d = (t - 946728000000) / 86400000;
    const L = (218.316 + 13.176396 * d) * R, M = (134.963 + 13.064993 * d) * R, F = (93.272 + 13.22935 * d) * R;
    const lam = L + 6.289 * R * Math.sin(M), bet = 5.128 * R * Math.sin(F), e = 23.439 * R;
    const ra = Math.atan2(Math.sin(lam) * Math.cos(e) - Math.tan(bet) * Math.sin(e), Math.cos(lam));
    const dec = Math.asin(Math.sin(bet) * Math.cos(e) + Math.cos(bet) * Math.sin(e) * Math.sin(lam));
    const ha = ((18.697374558 + 24.06570982441908 * d) % 24) * 15 * R + lon * R - ra;
    const pos = azAlt(lat, dec, ha);
    const sun = sunPos(lat, lon, t);
    pos.illum = (1 - Math.cos(sepDeg(pos, sun) * R)) / 2; // הארה מהמרחק הזוויתי מהשמש
    return pos;
  }
  function azAlt(lat, dec, ha) {
    const alt = Math.asin(Math.sin(lat * R) * Math.sin(dec) + Math.cos(lat * R) * Math.cos(dec) * Math.cos(ha));
    const az = Math.atan2(Math.sin(ha), Math.cos(ha) * Math.sin(lat * R) - Math.tan(dec) * Math.cos(lat * R)) + Math.PI;
    return { az: ((az / R) % 360 + 360) % 360, alt: alt / R };
  }
  const sepDeg = (a, b) => Math.acos(Math.max(-1, Math.min(1,
    Math.sin(a.alt * R) * Math.sin(b.alt * R) + Math.cos(a.alt * R) * Math.cos(b.alt * R) * Math.cos((a.az - b.az) * R)))) / R;
  // שעת זהב (שמש -4°..6°), שעה כחולה (-6°..-4°), זריחה/שקיעה (-0.833°):
  // סריקה מקומית, בלי API. חלון נוכחי או הבא; null כשאין חצייה (קוטב).
  function sunTimes(lat, lon, now = Date.now()) {
    const alt = t => sunPos(lat, lon, t).alt, step = 300000;
    const crossAfter = (level, rising, after) => {
      let prev = alt(after);
      for (let t = after + step; t <= after + 172800000; t += step) {
        const a = alt(t);
        if (rising ? prev < level && a >= level : prev >= level && a < level) {
          let lo = t - step, hi = t;
          for (let i = 0; i < 24; i++) { const mid = (lo + hi) / 2;
            if ((alt(mid) >= level) === rising) hi = mid; else lo = mid; }
          return hi;
        }
        prev = a;
      }
      return null;
    };
    // זריחה/שקיעה של אותו יום מקומי: חצייה בתוך היום, אחרת הבאה אחריו
    const dayStart = new Date(now); dayStart.setHours(0, 0, 0, 0);
    const today = (level, rising) => {
      const t = crossAfter(level, rising, dayStart.getTime());
      return t != null && t < dayStart.getTime() + 90000000 ? t : crossAfter(level, rising, now);
    };
    // סוף חלון = היציאה המוקדמת מבין שני הגבולות (שיא/שפל בתוך הרצועה לא שובר)
    const winEnd = (lo, hi, from) => [crossAfter(hi, true, from), crossAfter(lo, false, from)]
      .filter(t => t != null).sort((x, y) => x - y)[0] ?? null;
    const win = (lo, hi) => {
      const a = alt(now);
      if (a >= lo && a <= hi) return { start: now, end: winEnd(lo, hi, now), now: true };
      const starts = [crossAfter(lo, true, now), crossAfter(hi, false, now)]
        .filter(t => t != null).sort((x, y) => x - y);
      if (!starts.length) return null;
      return { start: starts[0], end: winEnd(lo, hi, starts[0]), now: false };
    };
    return { sunrise: today(-0.833, true), sunset: today(-0.833, false),
      golden: win(-4, 6), blue: win(-6, -4) };
  }
  // מיקום מטוס חזוי בעוד t שניות (קו ישר במהירות הנוכחית) ככיוון וגובה בשמיים מהצופה
  function planeSky(p, ll, t) {
    const dist = (p.kmh || 0) / 3600 * t, tr = (p.track || 0) * R;
    const lat = p.lat + Math.cos(tr) * dist / ky(p.lat), lon = p.lon + Math.sin(tr) * dist / kx(p.lat);
    const x = dLon(lon, ll[1]) * kx(ll[0]), y = (lat - ll[0]) * ky(ll[0]), horiz = Math.hypot(x, y);
    const altM = Math.max(0, (p.altM || 0) + (p.vsKnown ? p.vs || 0 : 0) * t);
    return { az: ((Math.atan2(x, y) / R) + 360) % 360, alt: Math.atan2(altM, Math.max(horiz, 0.05) * 1000) / R, horiz };
  }
  function photoScan(list, ll, now = Date.now()) {
    // הגוף נמדד בזמן החיזוי עצמו, לא ב-now: ב-15 דקות השמש זזה ~0.25° ויכולה לשקוע/לזרוח.
    // ספים: גוף מעל האופק (ירח גם מואר >12%), מטוס מעל 1° בשמיים (לא על הקרקע/באופק),
    // פגיעה עד 8°, ו"הכי קרוב" מוצג רק עד 15° — אחרת זה לא רלוונטי לצילום.
    const cache = new Map();
    const bodyAt = (k, t) => {
      const key = k + t;
      if (!cache.has(key)) cache.set(key, k === "sun" ? sunPos(ll[0], ll[1], now + t * 1000) : moonPos(ll[0], ll[1], now + t * 1000));
      return cache.get(key);
    };
    const bodies = ["sun", "moon"].map(k => ({ k, pos: bodyAt(k, 0) }))
      .filter(b => b.pos.alt > 0 && (b.k === "sun" || b.pos.illum > 0.12));
    const sepAt = (p, k, t) => {
      const b = bodyAt(k, t);
      if (!(b.alt > 0) || (k === "moon" && !(b.illum > 0.12))) return Infinity;
      if (p.vsKnown && p.altM + (p.vs || 0) * t <= 0) return Infinity; // כבר נחת בחיזוי
      const sky = planeSky(p, ll, t);
      return sky.alt >= 1 ? sepDeg(sky, b) : Infinity;
    };
    const out = [];
    for (const p of list) {
      if (!p.trackKnown || !p.gsKnown || !(p.altM > 0) || !(p.km <= 90)) continue;
      for (const k of ["sun", "moon"]) {
        let best = null;
        for (let t = 0; t <= 900; t += 20) {
          const sep = sepAt(p, k, t);
          if (Number.isFinite(sep) && (!best || sep < best.sep)) best = { sep, t };
        }
        if (!best) continue;
        for (let t = Math.max(0, best.t - 20); t <= best.t + 20; t += 4) {
          const sep = sepAt(p, k, t);
          if (sep < best.sep) best = { sep, t };
        }
        const sky = planeSky(p, ll, best.t);
        out.push({ p, body: k, sep: best.sep, t: best.t, az: sky.az, el: sky.alt });
      }
    }
    out.sort((a, b) => a.sep - b.sep);
    return { bodies, hits: out.filter(h => h.sep <= 8).slice(0, 5),
      best: out[0] && out[0].sep <= 15 ? out[0] : null };
  }
  // ---------- 10. עננות: כיסוי לפי שכבה + בסיס מוערך מטמפרטורה ונקודת טל ----------
  let wx = { at: 0, v: null, key: "", ttl: 0 };
  function weather() {
    if (DEMO || !S.me) return Promise.resolve(null);
    // מעוגל ל-2 ספרות (~1 ק"מ) כבר במכשיר: המיקום המדויק לא יוצא בשביל מזג אוויר
    const la = me[0].toFixed(2), lo = me[1].toFixed(2), key = la + "," + lo;
    if (key === wx.key && Date.now() - wx.at < wx.ttl) return wx.p || Promise.resolve(wx.v);
    wx = { at: Date.now(), v: wx.key === key ? wx.v : null, key, ttl: 900000 };
    return wx.p = fetch(`/api/weather?lat=${la}&lon=${lo}`,
      { signal: AbortSignal.timeout ? AbortSignal.timeout(6000) : undefined })
      .then(r => r.ok ? r.json() : null)
      .then(j => { if (j?.ok) wx.v = parseWx(j); else wx.ttl = 60000; return wx.v; })
      .catch(() => { wx.ttl = 60000; return wx.v; }); // כשל = בלי נתונים, לא ממציאים שמיים; ניסיון חוזר עוד דקה
  }
  // מקבל את צורת /api/weather, וגם את צורת Open-Meteo הישירה (טסטים/גיבוי)
  const parseWx = c => ({
    total: c.cloudCover ?? c.cloud_cover, low: c.cloudLow ?? c.cloud_cover_low ?? null,
    mid: c.cloudMid ?? c.cloud_cover_mid ?? null, high: c.cloudHigh ?? c.cloud_cover_high ?? null,
    vis: c.visibilityM ?? null, code: c.weatherCode ?? null,
    day: c.isDay ?? null, precip: c.precipitationMm ?? null,
    aqi: c.aqiUs ?? c.us_aqi ?? null, pm25: c.pm25 ?? c.pm2_5 ?? null,
    base: c.cloudBaseM ?? ((c.cloud_cover_low ?? 0) >= 10 && Number.isFinite(c.temperature_2m) && Number.isFinite(c.dew_point_2m)
      ? Math.round(Math.max(100, Math.min(4000, 125 * (c.temperature_2m - c.dew_point_2m)))) : null)
  });
  // ציון יציאה: go now/wait, see eye/maybe/map, why = הסיבה הקצרה שמוצגת.
  // ספים גסים בכוונה: עננות היא תחזית אזורית, לא מדידה מעל הראש.
  const RAIN_CODES = new Set([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 71, 73, 75, 77, 80, 81, 82, 85, 86, 95, 96, 99]);
  function goVerdict(w) {
    if (!w || !Number.isFinite(w.total)) return null;
    // precip הוא סכום השעה האחרונה: בלי קוד גשם לא אומרים "גשם עכשיו"
    if (RAIN_CODES.has(w.code) || (w.code == null && w.precip != null && w.precip >= 0.5)) return { go: "wait", see: "map", why: "rain" };
    if (w.code === 45 || w.code === 48 || (w.vis != null && w.vis < 3000)) return { go: "wait", see: "map", why: "vis" };
    if (w.low != null && w.low >= 70) return { go: "wait", see: "map", why: "low" };
    if ((w.low != null && w.low >= 40) || (w.vis != null && w.vis < 6000) || w.total >= 85)
      return { go: "now", see: "maybe", why: w.low != null && w.low >= 40 ? "low" : w.vis != null && w.vis < 6000 ? "vis" : "total" };
    return { go: "now", see: "eye", why: w.day === false ? "night" : w.low != null ? "low" : "total" };
  }
  const visTxt = v => v >= 20000 ? "20+" : (S.lang === "en" ? "about " : "כ-") + Math.max(1, Math.round(v / 1000));
  function goLine(w) {
    const g = goVerdict(w);
    if (!g) return "";
    const parts = [];
    if (g.why === "rain") parts.push(tx("rRain"));
    else if (g.why === "night") parts.push(tx("rNight"));
    else if (g.why === "vis" && w.vis != null) parts.push(tx("rVis", { v: visTxt(w.vis) }));
    else parts.push(w.low != null ? tx("rLow", { l: w.low }) : tx("rTotal", { t: w.total }));
    if (g.why !== "vis" && g.why !== "rain" && w.vis != null) parts.push(tx("rVis", { v: visTxt(w.vis) }));
    return tx(g.go === "now" ? "goNow" : "goWait") + " · " +
      tx(g.see === "eye" ? "seeEye" : g.see === "maybe" ? "seeMaybeEye" : "seeMap") + " — " + parts.join(" · ");
  }
  // שורת איכות אוויר אחת (US AQI bands); אין נתון = אין שורה, לא ממציאים.
  const aqLabel = a => a <= 50 ? "aqGood" : a <= 100 ? "aqMod" : a <= 150 ? "aqSens"
    : a <= 200 ? "aqBad" : a <= 300 ? "aqVery" : "aqHaz";
  function aqLine(w) {
    if (!w) return "";
    const a = Number.isFinite(w.aqi) && w.aqi >= 0 ? Math.round(w.aqi) : null;
    const p = Number.isFinite(w.pm25) && w.pm25 >= 0 ? Math.round(w.pm25) : null;
    if (a == null && p == null) return "";
    if (a == null) return tx("aqPmOnly", { p });
    return p == null ? tx("aqNoPm", { a, label: tx(aqLabel(a)) })
      : tx("aq", { a, label: tx(aqLabel(a)), p });
  }
  // verdict: "" נראה, או מפתח הסתרה. בסיס LCL הוא קירוב לענן נמוך, לא מדידת תקרה.
  function cloudVerdict(p, w) {
    if (!w || !(p.altM > 0)) return "";
    if (w.low != null && w.low >= 70 && w.base != null && p.altM > w.base + 200) return "seeHiddenLow";
    if (w.mid != null && w.mid >= 80 && p.altM > 2500) return "seeHiddenMid";
    if (w.low != null && w.low >= 40 && w.base != null && p.altM > w.base + 500) return "seeMaybe";
    if (w.high != null && w.high >= 90 && p.altM > 6000) return "seeDim";
    return "";
  }

  // ---------- 11. רעש חזוי: רמת ייחוס לפי סוג ב-300 מ', דעיכה כדורית, עיגול ל-5 ----------
  const REF_DB = { giant: 88, wide: 86, fighter: 92, heli: 84, narrow: 82, biz: 78, prop: 74, small: 70 };
  const bandOf = db => db < 45 ? "bandQuiet" : db < 60 ? "bandAudible" : db < 75 ? "bandLoud" : "bandVery";
  function dbAt(p, slantM) {
    const ref = (REF_DB[p.info?.c] || 80) + (p.info?.e >= 4 ? 2 : 0);
    const db = ref - 20 * Math.log10(Math.max(slantM, 150) / 300);
    return Math.round(Math.max(25, Math.min(95, db)) / 5) * 5;
  }
  function noiseForecast(list) {
    return list.filter(p => p.cpaT > 30 && p.cpaT <= 1800 && p.cpaKm <= 20 && p.altM != null)
      .map(p => {
        const alt = Math.max(100, p.altM + (p.vsKnown ? p.vs || 0 : 0) * p.cpaT);
        const db = dbAt(p, Math.hypot(p.cpaKm * 1000, alt));
        return { p, t: p.cpaT, d: p.cpaKm, db, band: bandOf(db) };
      }).sort((a, b) => a.t - b.t).slice(0, 5);
  }

  // ---------- 13. מסלול נדיר בנתב"ג: זיהוי + הרגל נלמד במכשיר ----------
  const TLV = [32.0114, 34.8867], RWY = [[117, "12"], [297, "30"], [78, "08"], [258, "26"], [26, "03"], [206, "21"]];
  // קדימות שמרנית (נחיתה 30 / המראה 26 הן הרגילות) שמתעדכנת מהרגל מקומי; לא עובדה רשמית.
  const PRIOR = { land: { "30": 65, "21": 25, "12": 5, "08": 5 }, up: { "26": 65, "03": 25, "08": 5, "30": 5 } };
  function runwayCounts(list) {
    const c = { land: {}, up: {} };
    for (const p of list) {
      if (p.stale || !p.trackKnown || !(p.altM < 1500) || !(p.altM > 0)) continue;
      if (Math.hypot((p.lat - TLV[0]) * 111, (p.lon - TLV[1]) * 94) > 15) continue;
      const ph = typeof phaseOf === "function" ? phaseOf(p) : (p.vs != null ? p.vs < -2.5 ? "land" : p.vs > 2.5 ? "up" : "" : "");
      if (!ph) continue;
      let best = "", bd = 30;
      for (const [h, n] of RWY) { const diff = Math.abs(((p.track - h + 540) % 360) - 180); if (diff < bd) { bd = diff; best = n; } }
      if (best) c[ph][best] = (c[ph][best] || 0) + 1;
    }
    return c;
  }
  const rwyHist = () => { const h = store.get("sky-rwy", null); return h && h.land && h.up ? h : { land: {}, up: {}, at: 0 }; };
  function rwyShare(phase, r, hist = rwyHist()) {
    const keys = new Set([...Object.keys(PRIOR[phase]), ...Object.keys(hist[phase] || {})]);
    let tot = 0; for (const k of keys) tot += (PRIOR[phase][k] || 0) + (hist[phase]?.[k] || 0);
    return tot ? ((PRIOR[phase][r] || 0) + (hist[phase]?.[r] || 0)) / tot : 1;
  }
  function rareRunways(list, hist = rwyHist()) {
    const c = runwayCounts(list), out = [];
    for (const phase of ["land", "up"]) {
      const top = Object.entries(c[phase]).sort((a, b) => b[1] - a[1])[0];
      if (!top || top[1] < 2) continue; // מטוס אחד לא מספיק — זיהוי שגוי נפוץ
      const share = rwyShare(phase, top[0], hist);
      if (share < 0.12) out.push({ phase, r: top[0], n: top[1], share });
    }
    return { counts: c, rare: out };
  }
  let rwyAlertMem = {}; // גיבוי אם localStorage נכשל; המקור המתמיד הוא sky-ideas.rwyAlertAt
  function watchRunway() {
    if (DEMO || document.hidden) return;
    const { counts, rare } = rareRunways(live());
    const hist = rwyHist();
    if (Date.now() - (hist.at || 0) > 300000) { // דגימת הרגל כל 5 דקות, תקרה כדי שלא יתנפח
      for (const phase of ["land", "up"]) for (const [r, n] of Object.entries(counts[phase]))
        hist[phase][r] = Math.min(400, (hist[phase][r] || 0) + n);
      hist.at = Date.now(); store.set("sky-rwy", hist);
    }
    if (IS().rwyAlert !== true) return; // opt-in בלבד: בלי בחירה מפורשת לא מתריעים
    const saved = IS().rwyAlertAt && typeof IS().rwyAlertAt === "object" ? IS().rwyAlertAt : {};
    const at = { ...saved, ...rwyAlertMem };
    for (const x of rare) {
      const k = x.phase + x.r;
      if (Date.now() - (at[k] || 0) < 21600000) continue; // גם אחרי רענון/כניסה מחדש, לא כל פתיחה
      at[k] = rwyAlertMem[k] = Date.now();
      const keep = Object.fromEntries(Object.entries(at).filter(([, v]) => Date.now() - v < 21600000));
      setIS("rwyAlertAt", keep);
      note(tx("rwyRare", { what: tx(x.phase === "land" ? "rwyLand" : "rwyUp"), r: x.r, s: Math.max(1, Math.round(x.share * 100)) }), false, "explain");
    }
  }

  // ---------- 14. ייצוא ליומן: קובץ ICS בלבד, בלי הרשאות ----------
  const icsEsc = s => String(s).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
  const icsTime = ms => new Date(ms).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  function buildIcs({ title, startMs, endMs, desc = "", loc = "", uid, now = Date.now() }) {
    const fold = line => { // קיפול לפי RFC 5545, בלי לשבור תו רב-בייט באמצע
      const out = []; let cur = "";
      for (const ch of line) { if (new TextEncoder().encode(cur + ch).length > 73) { out.push(cur); cur = " " + ch; } else cur += ch; }
      out.push(cur); return out.join("\r\n");
    };
    return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Sky Above//HE", "BEGIN:VEVENT",
      "UID:" + (uid || "sky-" + startMs + "@sky-above"), "DTSTAMP:" + icsTime(now),
      "DTSTART:" + icsTime(startMs), "DTEND:" + icsTime(endMs),
      fold("SUMMARY:" + icsEsc(title)), fold("DESCRIPTION:" + icsEsc(desc)),
      loc ? fold("LOCATION:" + icsEsc(loc)) : "",
      // תזכורת יחסית לזמן שנותר: חצי מהדרך לאירוע, עד 15 דק׳. TRIGGER קבוע של 15 דק׳
      // לאירוע בעוד 3 דקות נמצא בעבר, ויומנים מדלגים עליו או מצלצלים מיד בלי הקשר.
      "BEGIN:VALARM", "TRIGGER:-PT" + Math.max(0, Math.min(15, Math.floor((startMs - now) / 120000))) + "M",
      "ACTION:DISPLAY", fold("DESCRIPTION:" + icsEsc(title)), "END:VALARM",
      "END:VEVENT", "END:VCALENDAR"].filter(Boolean).join("\r\n") + "\r\n";
  }
  function icsEventFor(p, route, now = Date.now()) {
    const f = (typeof code === "function" ? code(p) : p.call || p.reg || p.hex.toUpperCase());
    const routeTxt = route?.from && route?.to ? `${route.from.iata || route.from.icao || ""} → ${route.to.iata || route.to.icao || ""}` : "";
    if (p.cpaT > 120 && p.cpaT <= 1800 && p.cpaKm <= 15)
      // "מעליך" רק עד 3 ק"מ (OVER_KM); מעבר לזה הכותרת אומרת את מרחק ה-CPA האמיתי
      return { title: tx(p.cpaKm <= 3 ? "icsOver" : "icsNear", { f, d: p.cpaKm.toFixed(1) }),
        startMs: now + p.cpaT * 1000, endMs: now + p.cpaT * 1000 + 600000, loc: routeTxt };
    if (route?.to?.lat != null && p.kmh > 100) {
      const km = Math.hypot((route.to.lat - p.lat) * ky(p.lat), dLon(route.to.lon, p.lon) * kx(p.lat));
      const eta = now + km / p.kmh * 3600000;
      if (eta > now + 600000) return { title: tx("icsLand", { f }), startMs: eta, endMs: eta + 1800000, loc: routeTxt };
    }
    return { title: tx("icsFollow", { f }), startMs: now + 900000, endMs: now + 2700000, loc: routeTxt };
  }
  async function icsPicked() {
    const p = typeof picked !== "undefined" && planes.get(picked);
    if (!p) return;
    const ev = icsEventFor(p, typeof EXTRA !== "undefined" ? EXTRA.get(p.hex)?.route : null);
    const ics = buildIcs({ ...ev, desc: tx("icsDesc"), uid: `sky-${p.hex}-${Math.round(ev.startMs / 60000)}@sky-above` });
    const file = typeof File !== "undefined" ? new File([ics], "sky-above-flight.ics", { type: "text/calendar" }) : null;
    try { // שיתוף קובץ פותח יומן בטלפון; בלי זה הורדה רגילה
      if (file && navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title: ev.title }); return; }
    } catch (e) { if (e?.name === "AbortError") return; }
    try {
      const url = URL.createObjectURL(new Blob([ics], { type: "text/calendar" }));
      const a = document.createElement("a"); a.href = url; a.download = "sky-above-flight.ics";
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      note(tx("icsDone"), false, "win");
    } catch {
      try { await navigator.clipboard.writeText(ev.title + "\n" + new Date(ev.startMs).toLocaleString(S.lang === "he" ? "he-IL" : "en-GB")); note(tx("icsCopied"), false, "explain"); }
      catch { note(ev.title, false, "explain"); }
    }
  }

  // ---------- שורות בגיליון המטוס: רק כשיש מה לומר, בלי מחסן ----------
  const skyCloudText4 = window.skyCloudText4 = p => { const v = cloudVerdict(p, wx.v); return v ? tx(v, { b: fmt(wx.v.base || 0) }) : ""; }; // גם למצב ילדים
  window.skyLine4 = p => {
    if (!p || p.stale) return "";
    const out = [];
    const v = skyCloudText4(p);
    if (v) out.push(`<p class="eta seeit">${esc(v)}</p>`);
    if (p.cpaT > 30 && p.cpaT <= 1800 && p.cpaKm <= 10 && p.altM != null) {
      const alt = Math.max(100, p.altM + (p.vsKnown ? p.vs || 0 : 0) * p.cpaT);
      const db = dbAt(p, Math.hypot(p.cpaKm * 1000, alt));
      out.push(`<p class="eta seeit">${esc(tx("noiseLine", { m: Math.max(1, Math.round(p.cpaT / 60)), db, band: tx(bandOf(db)) }))}</p>`);
    }
    weather(); // מרענן ברקע לפעם הבאה; לא חוסם ציור
    return out.join("");
  };

  // ---------- לוח השמיים ----------
  const row = (hex, text) => `<button class="i4-row" data-hex="${esc(hex)}"><bdi>${esc(text)}</bdi></button>`;
  function boardHtml(w) {
    const list = live(), ll = me;
    const photo = photoScan(list, ll);
    const bodies = photo.bodies.map(b => tx(b.k === "sun" ? "sunNow" : "moonNow",
      { dir: dirName(b.pos.az), el: Math.round(b.pos.alt), i: Math.round((b.pos.illum || 0) * 100) })).join(" · ");
    const st = sunTimes(ll[0], ll[1]);
    const hm = t => t == null ? "—" : new Date(t).toLocaleTimeString(S.lang === "en" ? "en-GB" : "he-IL", { hour: "2-digit", minute: "2-digit" });
    const light = st.golden?.now ? tx("goldenNow", { t: hm(st.golden.end) })
      : st.blue?.now ? tx("blueNow", { t: hm(st.blue.end) })
      : st.golden ? tx("goldenNext", { a: hm(st.golden.start), b: hm(st.golden.end) }) : "";
    const photoHtml = `<h3 class="cat-h">${esc(tx("photo"))}</h3>`
      + (bodies ? `<p class="hint">${esc(bodies)}</p>` : `<p class="hint">${esc(tx("bodyDown"))}</p>`)
      + (light ? `<p class="hint"><bdi>${esc(light)}</bdi> <bdi>${esc(tx("sunTimes", { r: hm(st.sunrise), s: hm(st.sunset) }))}</bdi></p>` : "")
      + (photo.hits.length ? photo.hits.map(h => row(h.p.hex, tx("photoRow", { n: nameOf(h.p), s: h.sep.toFixed(1), body: tx(h.body), m: Math.max(0, Math.round(h.t / 60)), dir: dirName(h.az), el: Math.round(h.el) }) + (calH() ? tx("calHint", { c: Math.round(compassAz(h.az)) % 360 }) : ""))).join("")
        : `<p class="hint">${esc(photo.best && photo.bodies.length
            ? tx("photoBest", { n: nameOf(photo.best.p), s: Math.round(photo.best.sep), body: tx(photo.best.body), m: Math.round(photo.best.t / 60) })
            : tx("photoNone"))}</p>`);
    const hidden = w ? list.filter(p => p.km <= 30 && cloudVerdict(p, w).startsWith("seeHidden")).length : 0;
    const cloudHtml = `<h3 class="cat-h">${esc(tx("cloud"))}</h3>` + (w
      ? `<p class="hint i4-go">${esc(goLine(w))}</p>`
        + `<p class="hint">${esc(w.base != null && w.low != null && w.low >= 10
          ? tx("cloudSum", { t: w.total, l: w.low ?? "?", m: w.mid ?? "?", h: w.high ?? "?", b: fmt(w.base) })
          : tx("cloudSumNoBase", { t: w.total, l: w.low ?? "?", m: w.mid ?? "?", h: w.high ?? "?" }))}</p>`
        + (hidden ? `<p class="hint">${esc(tx("cloudHiddenN", { n: hidden }))}</p>` : "")
        + (aqLine(w) ? `<p class="hint"><bdi>${esc(aqLine(w))}</bdi></p>` : "")
      : `<p class="hint">${esc(tx("cloudNone"))}</p>`);
    const noise = noiseForecast(list);
    const noiseHtml = `<h3 class="cat-h">${esc(tx("noise"))}</h3>`
      + (noise.length ? noise.map(x => row(x.p.hex, tx("noiseRow", { n: nameOf(x.p), m: Math.max(1, Math.round(x.t / 60)), d: x.d.toFixed(1), db: x.db, band: tx(x.band) }))).join("")
        : `<p class="hint">${esc(tx("noiseNone"))}</p>`)
      + `<p class="hint">${esc(tx("noiseHint"))}</p>`;
    const { counts, rare } = rareRunways(list);
    // סף תצוגה כמו סף התראה: מטוס אחד (או שוויון) לא קובע מסלול על הלוח
    const topR = ph => { const e = Object.entries(counts[ph]).sort((a, b) => b[1] - a[1]);
      return e[0] && e[0][1] >= 2 && (!e[1] || e[0][1] > e[1][1]) ? e[0][0] : undefined; };
    const l = topR("land"), u = topR("up");
    const rwyHtml = `<h3 class="cat-h">${esc(tx("rwy"))}</h3>`
      + `<p class="hint">${esc(l && u ? tx("rwyNow", { l, u }) : l ? tx("rwyLandOnly", { l }) : u ? tx("rwyUpOnly", { u }) : tx("rwyNone"))}</p>`
      + rare.map(x => `<p class="hint i4-rare">${esc(tx("rwyRare", { what: tx(x.phase === "land" ? "rwyLand" : "rwyUp"), r: x.r, s: Math.max(1, Math.round(x.share * 100)) }))}</p>`).join("")
      + `<label class="line"><span>${esc(tx("rwyToggle"))}</span><input type="checkbox" class="sw" id="i4-rwy-sw"${IS().rwyAlert === true ? " checked" : ""}></label>`
      + `<p class="hint">${esc(tx("rwyHint"))}</p>`;
    return `<p class="hint">${esc(tx("skyHint"))}</p>` + photoHtml + cloudHtml + noiseHtml + rwyHtml;
  }
  function openSky() {
    if (!S.me && !DEMO) { note(tx("needLoc"), false, "explain"); return; }
    const box = modal(tx("skyTitle"), boardHtml(wx.v), (e, b, close) => {
      const r = e.target.closest("[data-hex]");
      if (r) { close(); if (typeof pick === "function") pick(r.dataset.hex); }
    });
    box.querySelector("#i4-rwy-sw")?.addEventListener("change", e => setIS("rwyAlert", e.target.checked));
    weather().then(w => { // עננות מגיעה אחרי הפתיחה: מציירים שוב בלי לגנוב פוקוס מהכותרת
      const body = box.querySelector(".i2-body");
      if (!body || !box.isConnected) return;
      const sw = box.querySelector("#i4-rwy-sw")?.checked;
      body.innerHTML = boardHtml(w);
      const el = box.querySelector("#i4-rwy-sw");
      if (el) { el.checked = !!sw; el.addEventListener("change", e => setIS("rwyAlert", e.target.checked)); }
    });
    return box;
  }

  if (typeof TXT !== "undefined") { TXT.he.icsShort = "📅 ליומן"; TXT.en.icsShort = "📅 Calendar"; }
  const lab = s => esc(s).replace(/^(\p{Extended_Pictographic}\uFE0F?)\s*/u, '<span aria-hidden="true">$1</span> ');
  function buildButtons() {
    const rowEl = $("i2-row");
    if (!rowEl || rowEl.querySelector("[data-i4]")) return;
    rowEl.insertAdjacentHTML("beforeend", `<button data-i4="sky" aria-haspopup="dialog">${lab(tx("sky"))}</button>`);
    rowEl.addEventListener("click", e => { if (e.target.closest("[data-i4]")) openSky(); });
  }
  addEventListener("skylang", () => { for (const b of document.querySelectorAll("[data-i4]")) b.innerHTML = lab(tx("sky")); });
  const css = document.createElement("style");
  css.textContent = `.i4-row{display:block;width:100%;text-align:start;background:var(--bg);border:1px solid var(--line);border-radius:14px;padding:10px 12px;margin:6px 0;min-height:48px;font-weight:600;color:var(--ink)}
.i4-rare{color:var(--warn-tx);font-weight:800}.i4-go{font-weight:800;color:var(--ink)}`;
  document.head.appendChild(css);

  buildButtons();
  weather();
  setInterval(watchRunway, 60000);
  window.skyCloud4 = p => cloudVerdict(p, wx.v); // ideas.js מדלג על שורת הענן שלו כשזו קיימת
  window.skyIdeas4 = { openSky, boardHtml, sunPos, moonPos, sunTimes, sepDeg, planeSky, photoScan, parseWx, cloudVerdict, weather,
    goVerdict, goLine, aqLine, dbAt, bandOf, calH, compassAz, noiseForecast, runwayCounts, rwyShare, rareRunways, watchRunway, buildIcs, icsEventFor, icsPicked };
})();
