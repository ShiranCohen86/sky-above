// השמיים מעלינו - הרעיונות שנבחרו ב-19.12.2026: מצב ילדים, חידון "נחש את המטוס", דרכון מדינות,
// מקומות שמורים, "אראה אותו?", המסלול הפעיל בנתב"ג, "אורח נדיר" כשהאפליקציה פתוחה, והגדרת סיכום ערב.
// נטען אחרי הפתיחה (app.js), כדי שלא יכביד על הטעינה הראשונה, ומשתמש בפונקציות ובמשתנים של app.js.
(() => {
  const TX = {
    he: {
      group: "✨ עוד בשמיים", kid: "🧒 מצב ילדים", kidHint: "מסך פשוט עם המטוסים הכי קרובים, אלבום וחידון. נפתח בכל כניסה עד שמכבים כאן.",
      digest: "🌙 סיכום ערב בפוש (20:00)", digestHint: "כמה מהמטוסים שבחרת עברו לידך היום. נשלח רק כשהתראות לטלפון פעילות.",
      places: "📍 מקומות שמורים", placeName: "שם המקום, למשל בית", placeSave: "לשמור את המיקום הנוכחי", placePick: "🗺️ לבחור מיקום על המפה",
      placeUse: "להשתמש ב{n}", placeDel: "למחוק את {n}", placeNone: "עוד אין מקומות שמורים.", placeFull: "אפשר לשמור עד 6 מקומות.", placeNeed: "קודם צריך מיקום, מה-GPS או מהמפה.",
      placeSet: "ההתראות עכשיו לפי {n}.", pickNote: "הקש על המפה במקום שבו תרצה לקבל התראות.", picked: "המיקום נבחר. ההתראות עכשיו לפי הנקודה הזו.",
      kidTitle: "✈️ מטוסים מעליי", kidBack: "חזרה למפה", kidAlbum: "📒 האלבום שלי", kidQuiz: "🎯 חידון", kidNone: "כרגע אין מטוסים קרובים. נחכה יחד!",
      kidOver: "ממש מעליך!", kidFar: "במרחק {d} ק\"מ", kidHigh: "גבוה מאוד בשמיים", kidMid: "באמצע השמיים", kidLow: "נמוך, קל לראות",
      quiz: "🎯 נחש את המטוס", quizQ_model: "איזה דגם מטוס זה?", quizQ_airline: "איזו חברת תעופה זו?",
      quizQ_country: "לאיזו מדינה הוא טס?", quizQ_dest: "לאיזו עיר הוא טס?", quizQ_alt: "באיזה גובה הוא טס עכשיו?", quizQ_speed: "באיזו מהירות הוא טס עכשיו?",
      quizRight: "✅ נכון! התשובה: {n}", quizWrong: "❌ כמעט. התשובה: {n}", quizNext: "שאלה הבאה", quizClose: "סגירה", quizWait: "רגע…",
      quizScore: "צדקת ב-{r} מתוך {n}", quizNone: "צריך מטוס קרוב עם תמונה. ננסה שוב עוד רגע.", quizDemo: "מצב הדגמה: צללית במקום תמונה", photoBy: "צילום: {n}",
      passport: "🛂 הדרכון שלי", passportHint: "כל מדינה שמטוס שפתחת טס ממנה או אליה נכנסת לדרכון.", passportEmpty: "עוד אין מדינות. פתחו מטוס עם מסלול כדי לקבל דגל.",
      passportNew: "דגל חדש בדרכון: {f}", passportN: "{n} מדינות",
      see_easy: "👀 קל לראות: {d}° מעל האופק", see_low: "👀 קשה לראות: נמוך מדי באופק", see_night: "👀 בלילה רואים רק את האורות המהבהבים",
      see_cloud: "👀 כנראה מאחורי העננים עכשיו", see_far: "👀 רחוק מדי כדי לראות בעין",
      rwyLand: "🛬 נוחתים עכשיו במסלול {r}", rwyUp: "🛫 ממריאים ממסלול {r}"
    },
    en: {
      group: "✨ More in the sky", kid: "🧒 Kid mode", kidHint: "A simple screen with the closest planes, the album and a quiz. Opens every time until you turn it off here.",
      digest: "🌙 Evening summary push (8 PM)", digestHint: "How many of the planes you picked passed near you today. Sent only when phone notifications are on.",
      places: "📍 Saved places", placeName: "Place name, e.g. Home", placeSave: "Save the current location", placePick: "🗺️ Pick a location on the map",
      placeUse: "Use {n}", placeDel: "Delete {n}", placeNone: "No saved places yet.", placeFull: "You can save up to 6 places.", placeNeed: "First set a location, from GPS or the map.",
      placeSet: "Alerts are now for {n}.", pickNote: "Tap the map where you want to get alerts.", picked: "Location picked. Alerts are now for this spot.",
      kidTitle: "✈️ Planes above me", kidBack: "Back to the map", kidAlbum: "📒 My album", kidQuiz: "🎯 Quiz", kidNone: "No planes nearby right now. Let's wait together!",
      kidOver: "Right above you!", kidFar: "{d} km away", kidHigh: "Very high in the sky", kidMid: "Halfway up the sky", kidLow: "Low and easy to see",
      quiz: "🎯 Guess the plane", quizQ_model: "Which aircraft model is this?", quizQ_airline: "Which airline is this?",
      quizQ_country: "Which country is it flying to?", quizQ_dest: "Which city is it flying to?", quizQ_alt: "How high is it flying right now?", quizQ_speed: "How fast is it flying right now?",
      quizRight: "✅ Right! Answer: {n}", quizWrong: "❌ Almost. Answer: {n}", quizNext: "Next question", quizClose: "Close", quizWait: "One moment…",
      quizScore: "{r} right out of {n}", quizNone: "We need a nearby plane with a photo. Let's try again in a moment.", quizDemo: "Demo mode: a silhouette instead of a photo", photoBy: "Photo: {n}",
      passport: "🛂 My passport", passportHint: "Every country a plane you opened flies from or to goes into the passport.", passportEmpty: "No countries yet. Open a plane with a route to get a flag.",
      passportNew: "New flag in your passport: {f}", passportN: "{n} countries",
      see_easy: "👀 Easy to see: {d}° above the horizon", see_low: "👀 Hard to see: too low on the horizon", see_night: "👀 At night you only see the blinking lights",
      see_cloud: "👀 Probably behind the clouds now", see_far: "👀 Too far to see with your eyes",
      rwyLand: "🛬 Landing now on runway {r}", rwyUp: "🛫 Taking off from runway {r}"
    }
  };
  const tx = (k, v = {}) => String((TX[S.lang] || TX.he)[k] ?? k).replace(/\{(\w+)\}/g, (_, x) => v[x] ?? "");
  const IS = () => { const o = store.get("sky-ideas", {}); return o && typeof o === "object" ? o : {}; };
  const setIS = (k, v) => store.set("sky-ideas", { ...IS(), [k]: v });
  const R = Math.PI / 180, shuffle = a => a.map(x => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  const typeNm = t => (S.lang === "he" && ACINFO[t]?.n) || ACINFO[t]?.en || t;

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
      if (Math.hypot((p.lat - TLV[0]) * 111, (p.lon - TLV[1]) * 94) > 15) continue;
      const ph = phaseOf(p); if (!ph) continue;
      let best = "", bd = 30;
      for (const [h, n] of RWY) { const diff = Math.abs(((p.track - h + 540) % 360) - 180); if (diff < bd) { bd = diff; best = n; } }
      if (best) c[ph][best] = (c[ph][best] || 0) + 1;
    }
    const top = o => Object.entries(o).sort((a, b) => b[1] - a[1])[0]?.[0];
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
      fetch(`https://api.open-meteo.com/v1/forecast?latitude=${la}&longitude=${lo}&current=cloud_cover`, { signal: AbortSignal.timeout(6000) })
        .then(r => r.ok ? r.json() : null).then(j => { const v = j?.current?.cloud_cover; if (Number.isFinite(v)) cloud.v = v; }).catch(() => {});
    }
    return cloud.v;
  }
  window.seeKind = (p, sun, cl) => {
    if (!(p.altM > 0) || !(p.km > 0)) return "";
    const el = Math.atan2(p.altM, p.km * 1000) / R;
    return p.km > 60 ? "far" : el < 8 ? "low" : sun < -6 ? "night" : cl != null && cl >= 80 && p.altM > 1200 ? "cloud" : "easy";
  };
  window.seeLine = p => {
    const k = seeKind(p, sunAlt(me[0], me[1], Date.now()), clouds());
    return k && k !== "easy" ? `<p class="eta seeit">${esc(tx("see_" + k, { d: Math.round(Math.atan2(p.altM, p.km * 1000) / R) }))}</p>` : "";
  };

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
    const waitBtn = next || btn, oldText = waitBtn?.textContent;
    if (waitBtn) { waitBtn.disabled = true; waitBtn.textContent = tx("quizWait"); waitBtn.setAttribute("aria-busy", "true"); }
    try { await quizInner(trigger); }
    finally {
      quizBusy = false;
      if (waitBtn?.isConnected && waitBtn !== quizBox?.querySelector(".quiz-next")) {
        waitBtn.disabled = false; waitBtn.textContent = oldText; waitBtn.removeAttribute("aria-busy");
        if (!quizBox && document.activeElement === document.body) waitBtn.focus(); // אין שאלה (quizNone): פוקוס חוזר לכפתור, לא ל-body
      }
    }
  }
  function closeQuiz() { quizBox?.remove(); quizBox = null; if (quizBack?.isConnected && !quizBack.closest("[hidden]")) quizBack.focus(); else $("nav-map")?.focus(); }
  async function quizInner(trigger) {
    quizBack = trigger || document.activeElement;
    const cands = shuffle([...planes.values()].filter(p => p.t && ACINFO[p.t] && !p.stale)).slice(0, 6);
    cands.forEach(p => { if (typeof loadExtra === "function") loadExtra(p.hex); else loadPhoto(p.hex); }); // תמונה וגם מסלול, ליעד ולמדינה
    let ready = [];
    if (DEMO) ready = cands; // בדמו אין תמונות אמיתיות (hex לדוגמה): החידון רץ על צללית, לא מת תמיד ב-quizNone
    for (let i = 0; !DEMO && i < 10; i++) {
      ready = cands.filter(c => EXTRA.get(c.hex)?.photo);
      if (ready.some(c => EXTRA.get(c.hex)?.route) || (ready.length && i >= 3)) break;
      await new Promise(r => setTimeout(r, 400));
    }
    if (!ready.length) { note(tx("quizNone"), false, "explain"); return; }
    const routeOf = p => EXTRA.get(p.hex)?.route || null;
    const feasible = QUIZ_KINDS.filter(k => !(DEMO && (k === "country" || k === "dest")) && ready.some(p => buildQuiz(p, routeOf(p), k))); // מסלול הדמו מומצא: לא שואלים עליו
    const sc = store.get("sky-quiz", { r: 0, n: 0 });
    if (!feasible.length) { note(tx("quizNone"), false, "explain"); return; }
    const pickedKind = quizPick(sc.deck, sc.last, feasible);
    const forKind = shuffle(ready.filter(p => buildQuiz(p, routeOf(p), pickedKind.kind)));
    const p = forKind.find(x => x.hex !== sc.lastHex) || forKind[0]; // לא אותו מטוס פעמיים ברצף, כשיש אחר
    const q = buildQuiz(p, routeOf(p), pickedKind.kind), ph = EXTRA.get(p.hex)?.photo || null;
    const base = { ...sc, deck: pickedKind.deck, last: q.kind, lastHex: p.hex };
    store.set("sky-quiz", base); // גם סגירה בלי תשובה נחשבת, כדי שהשאלה הבאה תהיה שונה
    closeQuiz();
    quizBox = document.createElement("div");
    quizBox.className = "modal-backdrop quiz"; quizBox.setAttribute("role", "dialog"); quizBox.setAttribute("aria-modal", "true"); quizBox.setAttribute("aria-labelledby", "quiz-h");
    const art = ph ? `<img class="quiz-img" src="${esc(ph.src)}" alt="">`
      : `<div class="quiz-img quiz-sil" aria-hidden="true"><svg viewBox="-10 -10 20 20"><g transform="rotate(${Math.round(p.track || 0)})">${shapeFor(planeGroup(p))}</g></svg></div>`;
    quizBox.innerHTML = `<div class="modal-card"><h2 id="quiz-h" tabindex="-1">${esc(tx("quizQ_" + q.kind))}</h2>${art}`
      + (q.clue ? `<p class="hint quiz-clue"><bdi lang="en" dir="ltr">${esc(q.clue)}</bdi></p>` : "")
      + `<p class="hint">${esc(ph ? tx("photoBy", { n: ph.by || "Planespotters" }) : tx("quizDemo"))}</p><div class="quiz-opts">`
      + q.opts.map(n => `<button class="quiz-opt" data-n="${esc(n)}"><bdi lang="en" dir="ltr">${esc(n)}</bdi></button>`).join("")
      + `</div><p class="quiz-res" role="status"></p><p class="hint quiz-score">${esc(tx("quizScore", { r: base.r || 0, n: base.n || 0 }))}</p>`
      + `<div class="row"><button class="quiz-next">${esc(tx("quizNext"))}</button><button class="quiz-x">${esc(tx("quizClose"))}</button></div></div>`;
    document.body.appendChild(quizBox);
    quizBox.addEventListener("click", e => {
      if (e.target === quizBox || e.target.closest(".quiz-x")) return closeQuiz();
      if (e.target.closest(".quiz-next")) return quiz(quizBack);
      const b = e.target.closest(".quiz-opt"); if (!b || quizBox.classList.contains("done")) return;
      quizBox.classList.add("done");
      const ok = b.dataset.n === q.right, s2 = { ...base, r: (base.r || 0) + (ok ? 1 : 0), n: (base.n || 0) + 1 };
      store.set("sky-quiz", s2);
      quizBox.querySelectorAll(".quiz-opt").forEach(o => { o.disabled = true; o.classList.toggle("ok", o.dataset.n === q.right); });
      if (!ok) b.classList.add("bad");
      const res = quizBox.querySelector(".quiz-res");
      res.textContent = tx(ok ? "quizRight" : "quizWrong", { n: "" });
      const ans = document.createElement("span"); ans.lang = "en"; ans.dir = "ltr";
      ans.textContent = q.right + (q.fact && q.fact !== q.right ? " (" + q.fact + ")" : "");
      res.appendChild(ans);
      quizBox.querySelector(".quiz-score").textContent = tx("quizScore", { r: s2.r, n: s2.n });
      quizBox.querySelector(".quiz-next").focus();
    });
    quizBox.addEventListener("keydown", e => { // מלכודת פוקוס בתוך הדיאלוג
      if (e.key !== "Tab") return;
      const els = [...quizBox.querySelectorAll("button:not(:disabled), [tabindex]")].filter(el => el.offsetParent !== null);
      if (!els.length) return;
      const first = els[0], last = els[els.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
    quizBox.querySelector("#quiz-h").focus(); // הפוקוס על השאלה, לא על תשובה שנראית נבחרה
  }

  // ---------- מצב ילדים ----------
  let kidBox = null, kidBack = null;
  function kidCards() {
    const list = nearestPlanes().filter(p => !p.stale).slice(0, 3);
    if (!list.length) return `<p class="kid-none">${esc(tx("kidNone"))}</p>`;
    return list.map(p => {
      const g = planeGroup(p), el = p.altM > 0 && p.km > 0 ? Math.atan2(p.altM, p.km * 1000) / R : 0;
      const kf = (S.lang === "en" ? KIDFACT_TYPE_EN : KIDFACT_TYPE)[p.t] || (S.lang === "en" ? KIDFACT_EN : KIDFACT)[p.info.c] || "";
      return `<button class="kid-card" data-hex="${esc(p.hex)}"><svg viewBox="-10 -10 20 20" aria-hidden="true" style="--c:${groupColor(g)}"><g transform="rotate(${Math.round(p.track || 0)})">${shapeFor(g)}</g></svg>`
        + `<span><b><bdi>${esc(typeNm(p.t) || typeName(p))}</bdi></b><small>${esc(p.km <= OVER_KM ? tx("kidOver") : tx("kidFar", { d: Math.round(p.km) }))} · ${esc(tx(el >= 45 ? "kidHigh" : el >= 15 ? "kidMid" : "kidLow"))}</small>${kf ? `<em>💡 ${kf}</em>` : ""}</span></button>`;
    }).join("");
  }
  function drawKid() { if (kidBox) { const h = kidCards(), l = kidBox.querySelector(".kid-list"); if (l.dataset.k !== h) { l.dataset.k = h; l.innerHTML = h; } const c = kidBox.querySelector(".kid-ch"), ch = window.challengeHtml ? challengeHtml() : ""; if (c && c.dataset.k !== ch) { c.dataset.k = ch; c.innerHTML = ch; } } } // האתגר היומי מגיע מ-ideas2.js
  function openKid() {
    if (kidBox) return;
    kidBack = document.activeElement;
    kidBox = document.createElement("section");
    kidBox.className = "kid"; kidBox.setAttribute("role", "dialog"); kidBox.setAttribute("aria-labelledby", "kid-h");
    kidBox.innerHTML = `<div class="kid-head"><h2 id="kid-h">${esc(tx("kidTitle"))}</h2><button class="kid-x">${esc(tx("kidBack"))}</button></div><div class="kid-ch"></div><div class="kid-list"></div>`
      + `<div class="kid-btns"><button class="kid-album">${esc(tx("kidAlbum"))}</button><button class="kid-quiz">${esc(tx("kidQuiz"))}</button></div>`;
    document.body.appendChild(kidBox);
    drawKid();
    kidBox.addEventListener("click", e => {
      if (e.target.closest(".kid-x")) return closeKid();
      if (e.target.closest(".kid-quiz")) return quiz(e.target.closest("button"));
      if (e.target.closest(".kid-album")) { closeKid(); openList("album-sheet"); return; }
      const c = e.target.closest(".kid-card"); if (c) { closeKid(); pick(c.dataset.hex); }
    });
    kidBox.querySelector(".kid-x").focus();
  }
  function closeKid() { kidBox?.remove(); kidBox = null; if (kidBack?.isConnected && kidBack !== document.body && !kidBack.closest("[hidden]")) kidBack.focus(); else $("nav-map")?.focus(); kidBack = null; } // חזרה ממצב ילדים עם פוקוס, לא ל-body
  document.addEventListener("keydown", e => {
    if (e.key !== "Escape") return;
    if (quizBox) { e.stopImmediatePropagation(); closeQuiz(); } else if (kidBox) { e.stopImmediatePropagation(); closeKid(); }
  }, true);

  // ---------- הגדרות: מצב ילדים, סיכום ערב ומקומות שמורים ----------
  const places = () => (Array.isArray(IS().places) ? IS().places : []).filter(x => x && typeof x.n === "string" && Array.isArray(x.ll) && x.ll.every(Number.isFinite));
  function drawPlaces() {
    const box = $("places"); if (!box) return;
    const list = places();
    box.innerHTML = list.length ? list.map((x, i) => `<span class="flight-chip place"><button class="place-use" data-i="${i}" aria-label="${esc(tx("placeUse", { n: x.n }))}"><bdi>${esc(x.n)}</bdi></button><button data-del="${i}" aria-label="${esc(tx("placeDel", { n: x.n }))}">✕</button></span>`).join("") : `<p class="hint">${esc(tx("placeNone"))}</p>`;
  }
  function buildSettings() {
    const where = $("where"), loc = where?.closest(".group");
    if (!loc || $("ideas-set")) return;
    loc.insertAdjacentHTML("beforeend", `<h3 class="cat-h">${esc(tx("places"))}</h3><div id="places" class="flights-list"></div>`
      + `<form id="place-form" class="flight-form"><input id="place-name" maxlength="20" autocomplete="off" placeholder="${esc(tx("placeName"))}" aria-label="${esc(tx("placeName"))}" aria-describedby="place-status"><button type="submit">${esc(tx("placeSave"))}</button></form>`
      + `<p class="hint" id="place-status" role="status"></p><button class="wide" id="place-pick">${esc(tx("placePick"))}</button>`);
    loc.insertAdjacentHTML("afterend", `<details class="group" id="ideas-set"><summary><h2>${esc(tx("group"))}</h2></summary>`
      + `<label class="line"><span>${esc(tx("kid"))}</span><input type="checkbox" class="sw" id="kid-sw"${IS().kid ? " checked" : ""}></label><p class="hint">${esc(tx("kidHint"))}</p>`
      + `<label class="line"><span>${esc(tx("digest"))}</span><input type="checkbox" class="sw" id="digest-sw"${IS().digest ? " checked" : ""}></label><p class="hint">${esc(tx("digestHint"))}</p></details>`);
    drawPlaces();
    $("kid-sw").addEventListener("change", e => { setIS("kid", e.target.checked); if (e.target.checked) { location.hash = "#home"; openKid(); } });
    $("digest-sw").addEventListener("change", e => { setIS("digest", e.target.checked); pushSync(true); });
    $("place-form").addEventListener("submit", e => {
      e.preventDefault();
      const st = $("place-status"), n = $("place-name").value.trim().slice(0, 20), list = places();
      if (!S.me) { st.textContent = tx("placeNeed"); return; }
      if (!n) { $("place-name").focus(); return; }
      if (list.length >= 6) { st.textContent = tx("placeFull"); return; }
      setIS("places", [...list.filter(x => x.n !== n), { n, ll: [+S.me[0].toFixed(4), +S.me[1].toFixed(4)] }]);
      $("place-name").value = ""; st.textContent = ""; drawPlaces();
    });
    $("places").addEventListener("click", e => {
      const list = places(), u = e.target.closest(".place-use"), d = e.target.closest("[data-del]");
      if (d) { setIS("places", list.filter((_, i) => i !== +d.dataset.del)); drawPlaces(); return; }
      if (u) { const x = list[+u.dataset.i]; if (x) { setManual(x.ll); $("place-status").textContent = tx("placeSet", { n: x.n }); } }
    });
    $("place-pick").addEventListener("click", () => {
      location.hash = "#home"; note(tx("pickNote"), false, "explain");
      map.once("click", e => { setManual([e.latlng.lat, e.latlng.lng]); note(tx("picked"), false, "explain"); });
    });
  }

  const css = document.createElement("style");
  css.textContent = `.seeit{margin-top:4px}
.kid{position:fixed;inset:0;z-index:1500;background:var(--bg);display:flex;flex-direction:column;gap:14px;padding:calc(16px + var(--st)) 16px calc(16px + var(--sb));overflow-y:auto}
.kid-head{display:flex;align-items:center;justify-content:space-between;gap:10px}.kid-head h2{margin:0;font-size:28px;font-weight:800}
.kid-list{display:grid;gap:12px}.kid-card{display:flex;align-items:center;gap:16px;text-align:start;background:var(--solid);border:2px solid var(--line);border-radius:24px;padding:16px;min-height:110px}
.kid-card svg{width:72px;height:72px;flex:none;fill:var(--c)}.kid-card span{display:flex;flex-direction:column;gap:4px}.kid-card b{font-size:24px}.kid-card small{font-size:17px;color:var(--muted)}.kid-card em{font-style:normal;font-size:15px}
.kid-none{font-size:20px;text-align:center;margin:40px 0}.kid-btns{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:auto}.kid-btns button{min-height:64px;font-size:20px;font-weight:800;border-radius:20px}
.quiz-img{width:100%;max-height:42dvh;object-fit:cover;border-radius:16px;margin:8px 0 2px}.quiz-sil{display:grid;place-items:center;background:var(--acc-soft);min-height:180px}.quiz-sil svg{width:150px;height:150px;fill:#eda100}.quiz-clue{font-weight:700;text-align:center;font-size:16px}.quiz h2:focus{outline:none}.quiz-opts{display:grid;gap:8px;margin:10px 0}.quiz-opt{min-height:52px;font-weight:700;font-size:17px;border-radius:14px}
.quiz-opt.ok{background:#15803d;border-color:#15803d;color:#fff}.quiz-opt.bad{background:#dc2626;border-color:#dc2626;color:#fff}.quiz-res{font-size:19px;font-weight:800;margin:4px 0}.quiz .row{display:flex;gap:8px}.quiz .row button{flex:1}
.pp-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(88px,1fr));gap:8px;margin:8px 0}.pp-flag{display:flex;flex-direction:column;align-items:center;gap:2px;background:var(--bg);border:1px solid var(--line);border-radius:14px;padding:8px 4px;text-align:center}.pp-flag b{font-size:34px;line-height:1}.pp-flag small{font-size:12px}
.place .place-use{background:none;border:0;min-height:44px;font-weight:700;padding:0 6px}
@media(prefers-reduced-motion:reduce){.kid,.quiz .modal-card{animation:none}}`;
  document.head.appendChild(css);

  buildSettings();
  scanRare();
  setInterval(() => { if (document.hidden) return; scanRare(); recordPassport(); drawKid(); }, 2500);
  if (IS().kid && !DEMO && location.hash !== "#settings") openKid();
  window.skyIdeas = { quiz, openKid, closeKid, passportHtml, recordPassport, buildQuiz, quizPick, QUIZ_KINDS };
})();
