// השמיים מעלינו - רעיונות שנבחרו ב-19.12.2026 (סבב שלישי): מתי הכי עמוס מעליך, שמיים ריקים מהרגיל, יומן הטיסות שלי, וחיפוש חי במטוסים שעל המפה.
// נטען אחרי ideas2.js, ולא בפתיחה הראשונה. משתמש בפונקציות ובמשתנים של app.js, ובחלון (modal) של ideas2.js.
(function () {
  const TX = {
    he: {
      csvH: "תאריך,טיסה,מוצא,עיר מוצא,יעד,עיר יעד,ק\"מ", busy: "📊 מתי הכי עמוס", busyTitle: "📊 מתי הכי עמוס מעליך",
      busyHint: "כמה מטוסים יש בממוצע עד 15 ק\"מ ממך בכל שעה ביום. נאסף כשהאפליקציה פתוחה, ובשרת גם כשהיא סגורה אם הפעלת התראות לטלפון.",
      busyFew: "עוד אוסף נתונים. כדאי לחזור לכאן בעוד יום-יומיים, אז התמונה תהיה ברורה.",
      busyTop: "הכי עמוס: {h} (בערך {n} מטוסים בבת אחת)", busyLow: "הכי שקט ביום: {h} (בערך {n})", busyBest: "השעה הכי טובה לצפות לפני החושך: {h}", busyToday: "👀 היום הכי כדאי להסתכל למעלה ב-{h}, אז עוברים בערך {n} מטוסים.",
      busyNow: "עכשיו: {c} מטוסים, ובדרך כלל בשעה הזו כ-{u}", busyNoData: "אין עדיין נתונים לשעה הזו",
      busyBased: "מבוסס על כ-{n} שעות של דגימה מהשבועיים האחרונים.",
      empty: "🌫️ השמיים ריקים מהרגיל: {c} מטוסים עד 15 ק\"מ ממך, ובדרך כלל בשעה הזו יש כ-{u}.",
      my: "✈️ הטיסות שלי", myTitle: "✈️ הטיסות שלי", myHint: "מספר הטיסה כמו שהוא בכרטיס, למשל LY315, והתאריך. נשמר רק בטלפון שלך.",
      myPh: "מספר טיסה", myFind: "לחפש", myAdd: "להוסיף ליומן", myBad: "זה לא נראה כמו מספר טיסה. נסו למשל LY315.",
      myLoading: "מחפש את המסלול…", myNoSrc: "אין לנו נתוני מסלולים כרגע, אז אי אפשר להוסיף טיסה לפי מספר. מה ששמרת נשאר כאן.", myNone: "לא מצאתי מסלול לטיסה הזו. אולי מספר הטיסה השתנה מאז. נסו את המספר שבכרטיס.",
      myFound: "{f}: {r}, {km} ק\"מ", myEmpty: "עוד אין טיסות ביומן. הוסיפו את הטיסה הראשונה למעלה.",
      myStats: "{n} טיסות · {km} ק\"מ · {c} מדינות", myCountries: "מדינות: {c}", myDel: "למחוק את {f}", myDup: "הטיסה הזו כבר ביומן בתאריך הזה.",
      myDate: "תאריך", myShare: "📤 שיתוף כתמונה", myCsv: "⬇️ שמירה כקובץ", myShareTitle: "הטיסות שלי", myShareMore: "ועוד {n} טיסות", myShareFail: "לא הצלחתי ליצור תמונה. אפשר לשמור כקובץ.", myGone: "{f} נמחקה מהיומן.", myUndo: "לבטל", busyNowLbl: "עכשיו", busySum: "הכי עמוס ב-{h}, בערך {n} מטוסים",
      srchBtn: "חיפוש טיסה", srchClear: "לנקות", srchTitle: "חיפוש במטוסים החיים", srchPh: "טיסה, חברה, רישום או דגם — למשל ELY001",
      srchHint: "אפשר לכתוב מספר טיסה, חברה, רישום או דגם. עברית מוצאת חברות ודגמים מוכרים, למשל אל על. לשאר עדיף אנגלית: ELY001, 4X-xxx, Boeing 787.",
      srchLive: "{n} מטוסים חיים באזור", srchFound: "{n} תוצאות · מתעדכן חי", srchFound1: "תוצאה אחת · מתעדכן חי", srchNone: "לא נמצא במטוסים החיים כרגע",
      srchNoneHint: "אולי הוא עוד לא באזור, כבר יצא ממנו, או שהשם שונה. התוצאות מתעדכנות לבד — אפשר להשאיר פתוח.",
      srchMore: "ועוד {n} — צמצמו את החיפוש", srchWait: "עוד טוען מטוסים חיים…", gbGroup: "חלון, כיתה ונגישות", win: "חלון צפייה בבית", winOff: "כבוי — כל הכיוונים",
      winHint: "התראות באפליקציה רק למטוסים שנראים מכיוון החלון או המרפסת. מעליך, חירום וטיסה במעקב תמיד מתריעים. התראות לטלפון כשהאפליקציה סגורה לא משתנות.",
      voiceDir: "הכרזת כיוון בקול", voiceDirHint: "מקריא את המטוס הקרוב: כיוון, מרחק וגובה, בלי מסך. רק כשהאפליקציה פתוחה, לא ברקע.",
      voiceNow: "איפה המטוס הקרוב?", voiceNone: "אין כרגע מטוס קרוב.", voiceSay: "{name}, לכיוון {d}, {km} ק\"מ ממך, גובה {alt} מטר.",
      classBtn: "מצב כיתה", classTitle: "מצב כיתה", classExit: "יציאה", classNone: "אין כרגע מטוסים קרובים.", classNext: "המטוס הקרוב עכשיו",
      kidBtn2: "ילד מצביע — חץ ענק למטוס", relAds: "ADS-B חי", relMlat: "MLAT — מיקום מחושב", relOld: "נתון לפני {s} שניות", relStale: "נתון ישן",
      kmUnit: "ק\"מ", mUnit: "מ'", srchClose: "סגירה"
    },
    en: {
      csvH: "date,flight,from,from_city,to,to_city,km", busy: "📊 Busiest times", busyTitle: "📊 When it's busiest above you",
      busyHint: "How many planes are within 15 km of you on average, for each hour of the day. Collected while the app is open, and by the server even when it's closed if phone alerts are on.",
      busyFew: "Still collecting. Check back in a day or two for a clear picture.",
      busyTop: "Busiest: {h} (about {n} planes at once)", busyLow: "Quietest in the day: {h} (about {n})", busyBest: "Best time to watch before dark: {h}", busyToday: "👀 Today's best time to look up is {h}, with about {n} planes passing.",
      busyNow: "Now: {c} planes, usually about {u} at this hour", busyNoData: "No data for this hour yet",
      busyBased: "Based on about {n} hours of samples from the last two weeks.",
      empty: "🌫️ The sky is emptier than usual: {c} planes within 15 km of you, usually about {u} at this hour.",
      my: "✈️ My flights", myTitle: "✈️ My flights", myHint: "The flight number as on your ticket, like LY315, and the date. Kept only on your phone.",
      myPh: "Flight number", myFind: "Look up", myAdd: "Add to my log", myBad: "That doesn't look like a flight number. Try LY315.",
      myLoading: "Looking up the route…", myNoSrc: "We have no route data right now, so a flight cannot be added by its number. What you saved stays here.", myNone: "I couldn't find a route for this flight. The number may have changed since. Try the number on your ticket.",
      myFound: "{f}: {r}, {km} km", myEmpty: "No flights in your log yet. Add your first one above.",
      myStats: "{n} flights · {km} km · {c} countries", myCountries: "Countries: {c}", myDel: "Delete {f}", myDup: "This flight is already in your log for that date.",
      myDate: "Date", myShare: "📤 Share as image", myCsv: "⬇️ Save as file", myShareTitle: "My flights", myShareMore: "and {n} more flights", myShareFail: "Couldn't make an image. You can save it as a file.", myGone: "{f} was removed from your log.", myUndo: "Undo", busyNowLbl: "now", busySum: "Busiest at {h}, about {n} planes",
      srchBtn: "Search flights", srchClear: "Clear", srchTitle: "Search live planes", srchPh: "Flight, airline, registration or model — e.g. ELY001",
      srchHint: "Type a flight number, airline, registration or model: ELY001, El Al, 4X-xxx, Boeing 787.",
      srchLive: "{n} live planes in the area", srchFound: "{n} results · updating live", srchFound1: "1 result · updating live", srchNone: "Not among the live planes right now",
      srchNoneHint: "It may not be in the area yet, may have left, or the name may differ. Results update on their own — you can leave this open.",
      srchMore: "and {n} more — narrow the search", srchWait: "Still loading live planes…", gbGroup: "Window, class & access", win: "Home viewing window", winOff: "Off — all directions",
      winHint: "In-app alerts only for planes visible from your window or balcony direction. Overhead, emergencies and followed flights always alert. Closed-app phone alerts are unchanged.",
      voiceDir: "Spoken direction", voiceDirHint: "Reads the nearest plane aloud: direction, distance and altitude, no screen needed. Only while the app is open, never in the background.",
      voiceNow: "Where is the nearest plane?", voiceNone: "No plane nearby right now.", voiceSay: "{name}, to the {d}, {km} km away, altitude {alt} metres.",
      classBtn: "Classroom mode", classTitle: "Classroom mode", classExit: "Exit", classNone: "No planes nearby right now.", classNext: "Nearest plane now",
      kidBtn2: "Kid pointing — big arrow to the plane", relAds: "Live ADS-B", relMlat: "MLAT — calculated position", relOld: "Data {s}s old", relStale: "Stale data",
      kmUnit: "km", mUnit: "m", srchClose: "Close"
    }
  };
  const LX = () => TX[S.lang] || TX.he; // לא L: השם הזה שייך לספריית המפה (Leaflet)
  const tx = (k, v = {}) => String(LX()[k] ?? k).replace(/\{(\w+)\}/g, (_, x) => v[x] ?? "");
  const fmt = n => Math.round(n).toLocaleString(S.lang === "en" ? "en-US" : "he-IL");
  const modal = (...a) => window.skyIdeas2.modal(...a);
  const hh = h => `${String(h).padStart(2, "0")}:00`;
  const API = () => (typeof API_URL === "string" ? API_URL : "").replace(/\/$/, "");

  // ---------- 6. מתי הכי עמוס: דגימה מקומית כל דקה, ונתוני השרת כשיש התראות לטלפון ----------
  const R = 15, BK = "sky-busy";
  const blank = () => ({ s: Array(24).fill(0), n: Array(24).fill(0) });
  const dayStr = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const fresh = () => typeof fails !== "undefined" && fails === 0 && !dataPartial && Date.now() - lastDataAt < 90000; // נתונים טריים ומלאים, אחרת "ריק" הוא תקלה ולא שמיים ריקים
  const countNow = () => [...planes.values()].filter(p => !p.stale && p.km <= R).length;
  function localBusy() {
    const b = store.get(BK, null);
    return b && Array.isArray(b.s) && b.s.length === 24 && Array.isArray(b.n) && b.n.length === 24 ? b : null;
  }
  function sample() {
    if (DEMO || !S.me || document.hidden || !fresh()) return;
    const me = S.me, day = dayStr(), h = new Date().getHours();
    let b = localBusy();
    if (!b || distKm(me, [b.lat, b.lon]) > 10) b = { lat: me[0], lon: me[1], day, ...blank() }; // מיקום חדש: מתחילים מחדש
    const days = Math.round((Date.parse(day) - Date.parse(b.day)) / 86400000);
    if (days > 0) { const f = 0.93 ** Math.min(days, 60); b.s = b.s.map(x => x * f); b.n = b.n.map(x => x * f); b.day = day; }
    b.s[h] = Math.round((b.s[h] + countNow()) * 10) / 10; b.n[h] = Math.round((b.n[h] + 1) * 10) / 10;
    store.set(BK, b);
  }
  let srv = null, srvAt = 0;
  async function serverBusy() {
    if (DEMO || typeof pushApi !== "function" || !pushApi() || S.pushOff) return null;
    if (srv && Date.now() - srvAt < 1800000) return srv;
    try {
      const sub = await (await swR()).pushManager.getSubscription();
      if (!sub) return null;
      const r = await fetch(pushApi() + "/push/busy", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ endpoint: sub.endpoint, token: pushToken() }), signal: AbortSignal.timeout ? AbortSignal.timeout(8000) : undefined });
      const j = r.ok ? await r.json() : null;
      if (j && Array.isArray(j.s) && j.s.length === 24) { srv = j; srvAt = Date.now(); }
    } catch {}
    return srv;
  }
  // ממוצע לכל שעה; null כשיש פחות מ-20 דגימות בשעה
  function busyAvg(...parts) {
    const s = Array(24).fill(0), n = Array(24).fill(0);
    for (const p of parts) if (p) for (let i = 0; i < 24; i++) { s[i] += +p.s[i] || 0; n[i] += +p.n[i] || 0; }
    return { avg: s.map((x, i) => n[i] >= 20 ? x / n[i] : null), samples: n.reduce((a, b) => a + b, 0) };
  }
  function busyText({ avg, samples }, nowH = new Date().getHours()) {
    const have = avg.map((v, h) => [v, h]).filter(([v]) => v != null);
    if (have.length < 6) return { lines: [], few: true };
    // משפט פתיחה (170): השעה הכי עמוסה שעוד נשארה היום, עד 21:00
    const left = have.filter(([, h]) => h >= nowH && h <= 21), today = left.length ? left.reduce((a, b) => b[0] > a[0] ? b : a) : null;
    const top = have.reduce((a, b) => b[0] > a[0] ? b : a), day = have.filter(([, h]) => h >= 7 && h <= 21);
    const low = day.length ? day.reduce((a, b) => b[0] < a[0] ? b : a) : null;
    const dusk = have.filter(([, h]) => h >= 7 && h <= 16); // לפני החושך בחורף
    const best = dusk.length ? dusk.reduce((a, b) => b[0] > a[0] ? b : a) : null;
    const lines = [...(today ? [tx("busyToday", { h: hh(today[1]), n: fmt(today[0]) })] : []), tx("busyTop", { h: hh(top[1]), n: fmt(top[0]) })];
    if (low && low[1] !== top[1]) lines.push(tx("busyLow", { h: hh(low[1]), n: fmt(low[0]) }));
    if (best && best[1] !== top[1]) lines.push(tx("busyBest", { h: hh(best[1]) }));
    lines.push(tx("busyBased", { n: fmt(samples / 60) }));
    return { lines, few: false };
  }
  function chartSvg(avg) {
    const max = Math.max(1, ...avg.map(v => v || 0)), now = new Date().getHours(), W = 24 * 12;
    const bars = avg.map((v, h) => {
      const ht = v == null ? 2 : Math.max(2, Math.round(v / max * 100));
      // שעה בלי נתונים: מסגרת מקווקות שנראית, לא פס אפור כמעט שקוף
      const look = v == null ? `fill="none" stroke="currentColor" stroke-dasharray="2 2" stroke-width="1"` : `style="fill:${h === now ? "var(--plane-deep)" : "var(--acc)"}"`;
      return `<rect x="${h * 12 + 1}" y="${110 - ht}" width="10" height="${v == null ? 8 : ht}" rx="2" ${look}><title>${hh(h)}: ${v == null ? esc(tx("busyNoData")) : fmt(v)}</title></rect>`;
    }).join("");
    const lbl = [0, 6, 12, 18].map(h => `<text x="${h * 12 + 6}" y="126" font-size="12" text-anchor="middle" fill="currentColor">${hh(h)}</text>`).join("");
    // השעה הנוכחית מסומנת גם במילה, לא רק בצבע
    const nowLbl = `<text x="${now * 12 + 6}" y="10" font-size="12" font-weight="700" text-anchor="middle" fill="currentColor">${esc(tx("busyNowLbl"))}</text>`;
    const have = avg.map((v, h) => [v, h]).filter(([v]) => v != null), top = have.length ? have.reduce((a, b) => b[0] > a[0] ? b : a) : null;
    const sum = tx("busyTitle") + (top ? ". " + tx("busySum", { h: hh(top[1]), n: fmt(top[0]) }) : "");
    return `<svg class="i3-chart" viewBox="0 0 ${W} 130" role="img" aria-label="${esc(sum)}" dir="ltr">${bars}${lbl}${nowLbl}</svg>`;
  }
  async function busy() {
    const box = modal(tx("busyTitle"), `<p class="i3-muted">${esc(tx("busyHint"))}</p><div class="i3-busy">${chartSvg(busyAvg(localBusy()).avg)}</div>`);
    const draw = () => {
      const a = busyAvg(localBusy(), srv), t = busyText(a), h = new Date().getHours(), u = a.avg[h];
      const now = S.me && fresh() ? `<p class="i2-rec"><b>${esc(u == null ? tx("busyNoData") : tx("busyNow", { c: countNow(), u: fmt(u) }))}</b></p>` : "";
      const out = box.querySelector(".i3-busy");
      if (out) out.innerHTML = chartSvg(a.avg) + now + (t.few ? `<p>${esc(tx("busyFew"))}</p>` : t.lines.map(l => `<p class="i2-rec">${esc(l)}</p>`).join(""));
    };
    draw();
    if (await serverBusy()) draw();
  }

  // ---------- 8. שמיים ריקים מהרגיל: הודעה אחת לכל היותר פעם ב-3 שעות ----------
  const EK = "sky-empty-at";
  function emptyCheck() {
    if (DEMO || !S.me || document.hidden || !fresh()) return;
    const h = new Date().getHours(), a = busyAvg(localBusy(), srv), u = a.avg[h], c = countNow();
    if (u == null || u < 4 || c > u * 0.3) return;
    if (Date.now() - store.get(EK, 0) < 3 * 3600000) return;
    store.set(EK, Date.now());
    note(tx("empty", { c, u: fmt(u) }), false, "explain");
  }

  // ---------- 10. יומן הטיסות שלי (רק במכשיר) ----------
  const MK = "sky-myflights";
  const mine = () => { const v = store.get(MK, []); return Array.isArray(v) ? v.filter(x => x && x.from && x.to) : []; };
  const rad = d => d * Math.PI / 180;
  function gcKm(a, b) {
    const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lon - a.lon) / 2) ** 2;
    return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
  }
  // נקודות על הקשת הגדולה, כדי שהקו במפה ייראה כמו מסלול טיסה אמיתי
  function gcPath(a, b, n = 48) {
    const p1 = [rad(a.lat), rad(a.lon)], p2 = [rad(b.lat), rad(b.lon)], d = gcKm(a, b) / 6371;
    if (!(d > 0)) return [[a.lat, a.lon], [b.lat, b.lon]];
    const out = [];
    for (let i = 0; i <= n; i++) {
      const f = i / n, A = Math.sin((1 - f) * d) / Math.sin(d), B = Math.sin(f * d) / Math.sin(d);
      const x = A * Math.cos(p1[0]) * Math.cos(p1[1]) + B * Math.cos(p2[0]) * Math.cos(p2[1]);
      const y = A * Math.cos(p1[0]) * Math.sin(p1[1]) + B * Math.cos(p2[0]) * Math.sin(p2[1]);
      const z = A * Math.sin(p1[0]) + B * Math.sin(p2[0]);
      out.push([Math.atan2(z, Math.hypot(x, y)) * 180 / Math.PI, Math.atan2(y, x) * 180 / Math.PI]);
    }
    for (let i = 1; i < out.length; i++) while (out[i][1] - out[i - 1][1] > 180) out[i][1] -= 360; // בלי קפיצה מעל קו התאריך
    for (let i = 1; i < out.length; i++) while (out[i - 1][1] - out[i][1] > 180) out[i][1] += 360;
    return out;
  }
  function myStats(list) {
    const cs = new Map();
    let km = 0;
    for (const x of list) { km += gcKm(x.from, x.to); for (const a of [x.from, x.to]) if (a.cc) cs.set(a.cc, a.country || a.cc); }
    return { n: list.length, km, countries: [...cs.values()] };
  }
  const place = a => a.city || a.name || a.iata || "";
  const coord = v => v != null && v !== "" && Number.isFinite(+v);
  // שדה בלי קואורדינטות (null נהפך ל-0) לא מצויר באמצע האוקיינוס
  const cleanAp = a => a && coord(a.lat) && coord(a.lon) && !(+a.lat === 0 && +a.lon === 0) ? { iata: String(a.iata || "").slice(0, 4), city: String(a.city || a.name || "").slice(0, 60), cc: /^[A-Z]{2}$/.test(a.cc || "") ? a.cc : "", country: String(a.country || "").slice(0, 60), lat: +a.lat, lon: +a.lon } : null;
  async function lookup(f) {
    const call = window.skyIdeas2?.icaoCall ? window.skyIdeas2.icaoCall(f) : f;
    const r = await fetch(`${API()}/route?call=${encodeURIComponent(call)}`, { signal: AbortSignal.timeout ? AbortSignal.timeout(8000) : undefined });
    const j = r.ok ? await r.json() : null, rt = j?.route;
    const from = cleanAp(rt?.from), to = cleanAp(rt?.to);
    return from && to ? { from, to } : null;
  }
  function myList() {
    const list = mine().sort((a, b) => String(b.date).localeCompare(String(a.date)));
    if (!list.length) return noRoutes() ? "" : `<p class="i3-muted">${esc(tx("myEmpty"))}</p>`;
    const st = myStats(list);
    return `<p class="i2-rec"><b>${esc(tx("myStats", { n: st.n, km: fmt(st.km), c: st.countries.length }))}</b>${st.countries.length ? `<small>${esc(tx("myCountries", { c: st.countries.join(", ") }))}</small>` : ""}</p>
      ${globalThis.ROUTE_OUT ? `<div class="i3-form"><button id="i3-share">${esc(tx("myShare"))}</button><button id="i3-csv">${esc(tx("myCsv"))}</button></div>` : ""}
      <div id="i3-map" class="i3-map"></div>` + list.map(x => `<p class="i2-rec i3-row"><span><b><bdi>${esc(x.f)}</bdi></b> · ${esc(x.date || "")}<br><bdi dir="ltr">${esc(place(x.from))} (${esc(x.from.iata)}) → ${esc(place(x.to))} (${esc(x.to.iata)})</bdi></span><button class="i3-del" data-del="${esc(x.id)}" aria-label="${esc(tx("myDel", { f: x.f }))}">✕</button></p>`).join("");
  }
  // רקע למפה קטנה (הטיסות שלי, מפת החום). מקור שלא עונה מתחלף: Esri, אחריו CARTO כשיש מפתח, ובסוף OpenStreetMap. המפה לא נשארת ריקה
  function smallMap(m, max, last) {
    if (typeof LAYERS !== "object" || typeof mapSrc !== "function") return; // app.js מגרסה קודמת, עד הרענון
    m.attributionControl?.setPrefix?.(false); // רק הקרדיט של המפה. Leaflet רשום במסך המקורות
    const l = LAYERS[S.layer] || LAYERS.terrain, was = mapSrc(l.k), t = tiles(l, max, last); let bad = 0, got = false;
    t.on("tileload", () => { got = true; });
    const next = () => queueMicrotask(() => { // לא מתוך האירוע עצמו: Leaflet עוד משתמש בשכבה אחריו
      if (got || last || !bad || !m.hasLayer(t)) return; // נטענה, כבר הוחלפה, או שהחלון נסגר
      m.removeLayer(t); smallMap(m, max, !(mapSrc(l.k) !== was || mapStep(l.k)));
    });
    t.on("tileerror", () => { if (++bad >= 3) next(); });
    t.on("load", next); // מעט אריחים, וכולם נכשלו
    t.addTo(m);
  }
  let mapObj = null;
  function drawMap(box) {
    const el = box.querySelector("#i3-map");
    if (mapObj) { try { mapObj.remove(); } catch {} mapObj = null; }
    if (!el || typeof L === "undefined") return;
    const list = mine();
    mapObj = L.map(el, { zoomControl: false, attributionControl: true, worldCopyJump: true });
    smallMap(mapObj, 8);
    const all = [];
    for (const x of list) { const pts = gcPath(x.from, x.to); all.push(...pts); L.polyline(pts, { color: "#b96a00", weight: 3, opacity: .9 }).addTo(mapObj); for (const a of [x.from, x.to]) L.circleMarker([a.lat, a.lon], { radius: 4, color: "#1e3a8a", fillOpacity: 1 }).addTo(mapObj).bindTooltip(a.iata || place(a)); }
    if (all.length) mapObj.fitBounds(all, { padding: [16, 16], maxZoom: 6 }); else mapObj.setView([32, 34.8], 3);
  }
  // ייצוא היומן (163): קובץ CSV שנפתח באקסל, ותמונה לשיתוף ב-WhatsApp. הכפתורים מוסתרים כש-ROUTE_OUT כבוי
  function logCsv() {
    const q = v => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const rows = mine().sort((a, b) => String(a.date).localeCompare(String(b.date)));
    return [tx("csvH").split(","), ...rows.map(x => [x.date, x.f, x.from.iata, place(x.from), x.to.iata, place(x.to), Math.round(gcKm(x.from, x.to))])].map(r => r.map(q).join(",")).join("\r\n");
  }
  function saveFile(blob, name) {
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  function logCard() {
    const list = mine().sort((a, b) => String(b.date).localeCompare(String(a.date))), st = myStats(list), rtl = S.lang !== "en";
    const show = list.slice(0, 12), W = 1080, pad = 64, rowH = 78, H = 330 + show.length * rowH + (list.length > show.length ? 70 : 0) + 90;
    const c = document.createElement("canvas"); c.width = W; c.height = H;
    const g = c.getContext("2d"), font = (s, w = 400) => { g.font = `${w} ${s}px Rubik, "Segoe UI", Arial, sans-serif`; };
    const x0 = rtl ? W - pad : pad;
    g.fillStyle = "#ffffff"; g.fillRect(0, 0, W, H);
    g.fillStyle = "#1d4ed8"; g.fillRect(0, 0, W, 200);
    g.direction = rtl ? "rtl" : "ltr"; g.textAlign = "start"; g.fillStyle = "#ffffff";
    font(64, 700); g.fillText("✈️ " + tx("myShareTitle"), x0, 110);
    font(36); g.fillText(tx("myStats", { n: st.n, km: fmt(st.km), c: st.countries.length }), x0, 165);
    let y = 270;
    for (const x of show) {
      g.direction = "ltr"; g.textAlign = rtl ? "right" : "left";
      // סריקה 6, 75: בעברית החץ מצביע שמאלה (א ← ב), כמו בשאר האפליקציה, ושורה ארוכה נחתכת בגבול מילה
      // (הקנבס מצייר משמאל לימין, אז בעברית היעד נכתב ראשון כדי שהמוצא יהיה מימין)
      const rt = (a, b) => rtl ? `${b} ← ${a}` : `${a} → ${b}`, cut = (s, n) => s.length <= n ? s : s.slice(0, n).replace(/\s+\S*$/, "") + "…";
      g.fillStyle = "#16233f"; font(38, 700); g.fillText(rt(x.from.iata, x.to.iata), x0, y);
      g.fillStyle = "#5b6b8c"; font(30); g.fillText(cut(`${x.f} · ${x.date || ""} · ${rt(place(x.from), place(x.to))}`, 60), x0, y + 38);
      y += rowH;
    }
    g.direction = rtl ? "rtl" : "ltr"; g.textAlign = "start";
    if (list.length > show.length) { g.fillStyle = "#5b6b8c"; font(32); g.fillText(tx("myShareMore", { n: list.length - show.length }), x0, y + 10); y += 70; }
    g.fillStyle = "#1d4ed8"; font(30, 700); g.fillText(t("title"), x0, H - 40);
    return c;
  }
  async function shareLog(msg) {
    const blob = await new Promise(res => { try { logCard().toBlob(b => res(b), "image/png"); } catch { res(null); } });
    if (!blob) { msg.textContent = tx("myShareFail"); return; }
    const file = new File([blob], "my-flights.png", { type: "image/png" });
    if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file], title: tx("myShareTitle") }); return; } catch (e) { if (e?.name === "AbortError") return; } }
    saveFile(blob, file.name);
  }
  const noRoutes = () => !DEMO && window.srcOff?.("adsbdb") === true; // SCAN-76: מקור המסלולים כבוי. לא שואלים, ולא אומרים שמספר הטיסה שגוי
  function myFlights() {
    let pending = null, seq = 0, undo = null;
    const today = dayStr();
    const box = modal(tx("myTitle"), `<p class="i3-muted">${esc(tx("myHint"))}</p>
      <div class="i3-form"><input id="i3-f" maxlength="8" autocomplete="off" autocapitalize="characters" placeholder="${esc(tx("myPh"))}" aria-label="${esc(tx("myPh"))}"><input id="i3-d" type="date" value="${today}" aria-label="${esc(tx("myDate"))}"><button id="i3-go">${esc(tx("myFind"))}</button></div>
      <p id="i3-msg" role="status" aria-live="polite"></p><div id="i3-list">${myList()}</div>`, async (e, b) => {
      const msg = b.querySelector("#i3-msg");
      const del = e.target.closest("[data-del]");
      if (del) {
        const gone = mine().find(x => x.id === del.dataset.del);
        store.set(MK, mine().filter(x => x.id !== del.dataset.del)); b.querySelector("#i3-list").innerHTML = myList(); drawMap(b);
        if (gone) { undo = gone; msg.innerHTML = `${esc(tx("myGone", { f: gone.f }))} <button id="i3-undo">${esc(tx("myUndo"))}</button>`; b.querySelector("#i3-undo").focus(); }
        return;
      }
      if (e.target.closest("#i3-share")) { shareLog(msg); return; } // ייצוא ושיתוף (163)
      if (e.target.closest("#i3-csv")) { saveFile(new Blob(["\uFEFF" + logCsv()], { type: "text/csv" }), "my-flights.csv"); return; }
      if (e.target.closest("#i3-undo") && undo) { store.set(MK, [...mine(), undo].slice(-500)); undo = null; msg.textContent = ""; b.querySelector("#i3-list").innerHTML = myList(); drawMap(b); b.querySelector("#i3-f").focus(); return; }
      if (e.target.closest("#i3-add") && pending) {
        pending.date = b.querySelector("#i3-d").value || pending.date; // התאריך כמו שהוא עכשיו, גם אם שונה אחרי החיפוש
        if (mine().some(x => x.f === pending.f && x.date === pending.date)) { msg.textContent = tx("myDup"); return; }
        store.set(MK, [...mine(), pending].slice(-500)); pending = null; msg.textContent = "";
        b.querySelector("#i3-f").value = ""; b.querySelector("#i3-list").innerHTML = myList(); drawMap(b); return;
      }
      if (!e.target.closest("#i3-go") || noRoutes()) return;
      const f = String(b.querySelector("#i3-f").value || "").toUpperCase().replace(/\s+/g, ""), date = b.querySelector("#i3-d").value || today;
      if (!/^[A-Z0-9]{2,3}\d{1,4}[A-Z]?$/.test(f)) { msg.textContent = tx("myBad"); return; }
      msg.textContent = tx("myLoading"); pending = null;
      const my = ++seq; // רק החיפוש האחרון נחשב, גם אם תשובה ישנה מגיעה אחריו
      let r = null;
      try { r = await lookup(f); } catch {}
      if (my !== seq) return;
      if (!r) { msg.textContent = tx("myNone"); return; }
      pending = { id: f + "-" + date + "-" + Date.now().toString(36), f, date, from: r.from, to: r.to, at: Date.now() };
      const route = `<bdi dir="ltr">${esc(place(r.from))} → ${esc(place(r.to))}</bdi>`;
      msg.innerHTML = esc(tx("myFound", { f, r: "\u0001", km: fmt(gcKm(r.from, r.to)) })).replace("\u0001", route) + ` <button id="i3-add">${esc(tx("myAdd"))}</button>`;
      b.querySelector("#i3-add").focus();
    });
    box.querySelector("#i3-f").addEventListener("keydown", e => { if (e.key === "Enter") box.querySelector("#i3-go").click(); });
    box.onClose = () => { if (mapObj) { try { mapObj.remove(); } catch {} mapObj = null; } };
    if (noRoutes()) { box.querySelector(".i3-form").hidden = true; box.querySelector(".i3-muted").hidden = true; box.querySelector("#i3-msg").textContent = tx("myNoSrc"); }
    setTimeout(() => drawMap(box), 50); // אחרי שהחלון קיבל גודל
  }

  // ---------- חיפוש חי: טיסה / חברה / רישום / דגם, רק במטוסים שעל המפה עכשיו ----------
  // שמות חברות ודגמים תמיד באנגלית, גם בממשק עברי. אין חיפוש בשרת ואין הבטחה על מטוס שלא באזור.
  let iataRev = null; // ICAO -> [IATA], נבנה פעם אחת
  // כינויי חיפוש בעברית (44): שמות חברות/דגמים נשארים באנגלית בתצוגה,
  // אבל מי שמקליד "אל על" או "דרימליינר" מוצא את המטוס החי.
  const HE_AIRLINE = { ELY: "אל על", ISR: "ישראייר", AIZ: "ארקיע", RYR: "ריינאייר", WZZ: "וויז וויזאייר", WMT: "וויז", WUK: "וויז",
    EZY: "איזיגט איזי גט", EJU: "איזיגט", EZS: "איזיגט", THY: "טורקיש טורקיה", PGT: "פגסוס", UAE: "אמירייטס אמירויות",
    FDB: "פליידובאי דובאי", ETD: "אתיחאד", DLH: "לופטהנזה", AFR: "אייר פראנס צרפת", BAW: "בריטיש בריטניה", KLM: "קאלם הולנד",
    AEE: "אייגיאן יוון", AUA: "אוסטריאן אוסטריה", SWR: "סוויס שוויץ", ITY: "איטה איטליה", LOT: "לוט פולין",
    UAL: "יונייטד", DAL: "דלתא", AAL: "אמריקן", RJA: "ירדן רויאל גורדניאן", MSR: "מצרים", ETH: "אתיופיאן אתיופיה",
    QTR: "קטאר", CPA: "קתאי", AIC: "הודו אינדיה", SVA: "סעודיה", GFA: "מפרץ גאלף", FDX: "מטען פדקס", UPS: "מטען",
    IAF: "חיל האוויר צבאי", RCH: "צבא ארצות הברית", BBG: "בלובירד", TUS: "טוס", CYP: "קפריסין", FIN: "פינאייר פינלנד",
    SAS: "סקנדינביה", IBE: "איבריה ספרד", VLG: "וולינג", TAP: "פורטוגל", BEL: "בריסל בלגיה", AHY: "אזרבייגן",
    UZB: "אוזבקיסטן", HVN: "וייטנאם", CAL: "טייוואן צינה", SXS: "סאן אקספרס", TOM: "טוי", TVS: "סמארטווינגס",
    ENT: "אנטר", BTI: "אייר בלטיק", AEA: "אייר אירופה", NOZ: "נורווגיה", NSZ: "נורווגיה", ICL: "מטען", CLX: "מטען קרגו" };
  const HE_TYPE = [[/^B7|^B38|^B39/, "בואינג"], [/^A3|^A2/, "איירבוס"], [/^B78/, "דרימליינר"], [/^B74/, "גמבו"],
    [/^A38/, "ענק"], [/^C17|^C13|^A400/, "מטען צבאי"], [/^F1|^F2|^F3/, "קרב צבאי"], [/^H|^EC|^AS|^R44|^UH|^AH/, "מסוק"],
    [/^C1|^P28|^SR2|^DA4/, "קטן פרטי"], [/^GLF|^CL6|^E55/, "פרטי סילון"], [/^AT7|^DH8/, "מדחף"], [/^E1|^E7|^BCS/, "אמבראר"]];
  function searchFields(p) {
    const G = globalThis, call = String(p.call || "").toUpperCase(), pre = String(p.pre || call.slice(0, 3)).toUpperCase();
    const variants = [], iata = [];
    if (/^[A-Z]{3}\d/.test(call)) {
      const num = call.slice(3), bare = num.replace(/^0+(?=\d)/, "");
      variants.push(call, pre + bare);
      if (!iataRev) { iataRev = {}; for (const [code, icao] of Object.entries(G.IATA_ICAO || {})) for (const x of [].concat(icao)) (iataRev[x] ||= []).push(code); }
      for (const code of iataRev[pre] || []) { iata.push(code.toLowerCase()); variants.push(code + num, code + bare); }
    } else if (call) variants.push(call);
    const routeAirline = typeof EXTRA !== "undefined" ? EXTRA.get(p.hex)?.route?.airline : "";
    const airlineName = (G.AIRLINES_EN || {})[pre] || routeAirline || p.owner || "";
    const typeFull = p.info?.en || (G.ACINFO || {})[p.t]?.en || (G.TYPES || {})[p.t] || p.desc || "";
    return {
      variants, iata, pre: pre.toLowerCase(), t: String(p.t || "").toLowerCase(), hex: String(p.hex || "").toLowerCase(),
      reg: String(p.reg || "").toUpperCase().replace(/[^A-Z0-9]/g, "").toLowerCase(),
      texts: [[airlineName.toLowerCase(), 70], [typeFull.toLowerCase(), 66], [String(p.owner || "").toLowerCase(), 60], [String(p.desc || "").toLowerCase(), 52],
        [HE_AIRLINE[pre] || "", 72], [HE_TYPE.filter(([re]) => re.test(String(p.t || "").toUpperCase())).map(([, w]) => w).join(" "), 68]],
      phrase: [airlineName.toLowerCase(), typeFull.toLowerCase(), HE_AIRLINE[pre] || ""]
    };
  }
  function tokenScore(tok, f) {
    const tc = tok.replace(/[^a-z0-9]/g, "");
    let s = 0; const upd = v => { if (v > s) s = v; };
    if (tc.length >= 2) {
      for (const v of f.variants) { const vl = v.toLowerCase(); if (vl === tc) upd(100); else if (vl.startsWith(tc)) upd(82); else if (tc.length >= 3 && vl.includes(tc)) upd(55); }
      if (f.reg) { if (f.reg === tc) upd(96); else if (f.reg.startsWith(tc)) upd(78); else if (tc.length >= 3 && f.reg.includes(tc)) upd(62); }
      if (f.pre) { if (f.pre === tc) upd(74); else if (f.pre.startsWith(tc)) upd(66); }
      for (const c of f.iata) { if (c === tc) upd(74); else if (c.startsWith(tc)) upd(64); }
      if (f.t) { if (f.t === tc) upd(76); else if (f.t.startsWith(tc)) upd(68); }
      if (f.hex && f.hex.startsWith(tc)) upd(40);
    }
    for (const [txt, w] of f.texts) {
      if (!txt) continue;
      const words = txt.split(/[^a-z0-9\u0590-\u05FF]+/).filter(Boolean);
      if (words.some(wd => wd === tok || (tc && wd === tc))) upd(w + 6);
      else if (words.some(wd => wd.startsWith(tok) || (tc && wd.startsWith(tc)))) upd(w);
      else if (tok.length >= 3 && txt.includes(tok)) upd(w - 10);
    }
    return s;
  }
  // כל מילה בחיפוש חייבת להתאים לאיזה שדה; דירוג לפי חוזק ההתאמה ואז מרחק
  function searchPlanes(q, list) {
    const query = String(q || "").trim().toLowerCase(), tokens = query.split(/\s+/).filter(Boolean);
    if (query.replace(/[^a-z0-9\u0590-\u05FF]/g, "").length < 2 || !tokens.length) return []; // עברית היא חיפוש (44)
    const out = [];
    for (const p of list || [...planes.values()]) {
      if (!p || p.stale) continue; // מיקום ישן אינו "חי"
      const f = searchFields(p);
      let score = 0, ok = true;
      for (const tok of tokens) { const s = tokenScore(tok, f); if (!s) { ok = false; break; } score += s; }
      if (!ok) continue;
      if (tokens.length > 1 && f.phrase.some(txt => txt && txt.includes(query))) score += 15;
      out.push({ p, score });
    }
    return out.sort((a, b) => b.score - a.score || (a.p.km ?? 999) - (b.p.km ?? 999));
  }
  let searchBox = null;
  const SRCH_MAX = 12;
  function searchRow(p) {
    const sel = typeof picked !== "undefined" && picked === p.hex;
    const sos = !!p.sos && !p.stale, color = sel ? "#d63a12" : sos ? SOS_COLOR : typeof groupColor === "function" && typeof planeGroup === "function" ? groupColor(planeGroup(p)) : "#eda100"; // צהוב אחד, נבחר אחר, בלי עיגול
    const shape = typeof planeShape === "function" ? planeShape(p) : typeof shapeFor === "function" ? shapeFor(planeGroup(p)) : "";
    const name = typeof label === "function" ? label(p) : p.call || p.reg || p.hex;
    const type = p.info && typeof typeName === "function" ? typeName(p) : (globalThis.ACINFO || {})[p.t]?.en || p.t || "";
    const km = Number.isFinite(p.km) ? p.km.toFixed(1) + " " + (S.lang === "he" ? "ק\"מ" : "km") : "";
    const sub = [sos ? t("sos_" + p.sos) : "", type, p.call && p.call !== name ? p.call : "", p.reg && p.reg !== name && p.reg !== p.call ? p.reg : "", km,
      typeof dir === "function" && Number.isFinite(p.bearing) ? dir(p.bearing) : ""].filter(Boolean).map(x => `<bdi>${esc(x)}</bdi>`).join(" · ");
    return `<li><button class="srch-row" data-hex="${esc(p.hex)}"><svg viewBox="-10 -10 20 20" aria-hidden="true" style="--c:${color}"><g transform="rotate(${Math.round(p.hdg ?? p.track ?? 0)})">${shape}</g></svg><span class="srch-main"><b>${sos ? '<span class="sos-mk" aria-hidden="true">!</span>' : ""}<bdi>${esc(name)}</bdi></b><small>${sub}</small></span></button></li>`;
  }
  function drawSearch() {
    if (!searchBox) return;
    const q = searchBox.querySelector("#srch-in").value, live = [...planes.values()].filter(p => !p.stale);
    let status, html;
    const cb = searchBox.querySelector(".srch-c"); if (cb) cb.hidden = !q;
    if (q.trim().length < 2) { status = tx("srchLive", { n: live.filter(p => p.km <= 90 && (!S.only || p.hot)).length }); /* אותו מספר כמו במונה של המפה */ html = `<p class="srch-hint">${esc(tx("srchHint"))}</p>`; }
    else {
      const all = searchPlanes(q, live), sos1 = r => !!r.p.sos && !r.p.stale, res = [...all.filter(sos1), ...all.filter(r => !sos1(r))]; // חירום ראשון
      if (!res.length) {
        const loading = typeof dataState === "function" && dataState() === "loading";
        status = loading ? tx("srchWait") : tx("srchNone");
        html = loading ? "" : `<p class="srch-hint">${esc(tx("srchNoneHint"))}</p><p class="srch-hint">${esc(tx("srchHint"))}</p>`;
      } else {
        status = res.length === 1 ? tx("srchFound1") : tx("srchFound", { n: res.length });
        html = `<ul class="srch-ul">${res.slice(0, SRCH_MAX).map(r => searchRow(r.p)).join("")}</ul>`
          + (res.length > SRCH_MAX ? `<p class="srch-hint">${esc(tx("srchMore", { n: res.length - SRCH_MAX }))}</p>` : "");
      }
    }
    const st = searchBox.querySelector("#srch-status");
    if (st.textContent !== status) st.textContent = status; // aria-live: מכריז רק כשמשהו השתנה
    const body = searchBox.querySelector("#srch-results");
    if (body.dataset.k !== html && !body.contains(document.activeElement)) { body.dataset.k = html; body.innerHTML = html; } // עדכון חי בלי לגנוב פוקוס מהתוצאות
  }
  function closeSearch(focus = true) {
    if (!searchBox) return;
    searchBox.remove(); searchBox = null;
    const btn = $("search-btn");
    btn?.setAttribute("aria-expanded", "false");
    if (focus) btn?.focus({ preventScroll: true });
  }
  function openSearch() {
    if (searchBox) return;
    if (typeof closeLists === "function") closeLists();
    if (typeof shutPanels === "function") shutPanels();
    if (!$("sheet")?.hidden && typeof unpick === "function") unpick(); // דבר אחד פתוח בכל פעם, בלי מחסן
    searchBox = document.createElement("section");
    searchBox.id = "search-panel"; searchBox.className = "srch";
    searchBox.setAttribute("role", "dialog"); searchBox.setAttribute("aria-modal", "false"); searchBox.setAttribute("aria-labelledby", "srch-h");
    searchBox.innerHTML = `<div class="srch-head"><h2 id="srch-h">${esc(tx("srchTitle"))}</h2><button class="srch-x" aria-label="${esc(tx("srchClose"))}">✕</button></div>`
      + `<div class="srch-f"><input id="srch-in" type="text" inputmode="search" enterkeyhint="search" dir="auto" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="40" placeholder="${esc(tx("srchPh"))}" aria-label="${esc(tx("srchTitle"))}" aria-describedby="srch-status"><button class="srch-c" type="button" hidden>${esc(tx("srchClear"))}</button></div>`
      + `<p id="srch-status" class="srch-status" aria-live="polite"></p><div id="srch-results" role="group" aria-label="${esc(tx("srchTitle"))}"></div>`;
    document.body.appendChild(searchBox);
    const btn = $("search-btn"), top = btn ? Math.round(btn.getBoundingClientRect().bottom + 8) : 120;
    searchBox.style.top = top + "px"; // מתחת לכפתור: לחיצה שנייה עליו סוגרת
    searchBox.style.maxHeight = `calc(100dvh - ${top + 12}px)`;
    btn?.setAttribute("aria-expanded", "true");
    searchBox.querySelector("#srch-in").addEventListener("input", drawSearch);
    searchBox.addEventListener("click", e => {
      if (e.target.closest(".srch-x")) return closeSearch();
      if (e.target.closest(".srch-c")) { const i = searchBox.querySelector("#srch-in"); i.value = ""; drawSearch(); i.focus(); return; }
      const b = e.target.closest("[data-hex]"); if (!b) return;
      const p = planes.get(b.dataset.hex);
      if (!p) return drawSearch(); // יצא מהאזור בין הציור ללחיצה: מתעדכן, לא נפתח ריק
      closeSearch(false);
      $("search-btn")?.focus({ preventScroll: true }); // pick שומר את זה כפוקוס לחזרה
      if (typeof pick === "function") pick(p.hex); // כמו בחירה רגילה: נבחר בצבע אחר וכרטיס נפתח
      if (typeof centerAbove === "function") centerAbove([p.lat, p.lon]); // וממוקד מעל הכרטיס
    });
    searchBox.addEventListener("keydown", e => {
      const rows = [...searchBox.querySelectorAll(".srch-row")], i = rows.indexOf(document.activeElement);
      if (e.key === "Enter" && e.target.id === "srch-in" && rows[0]) { e.preventDefault(); rows[0].click(); }
      else if (e.key === "ArrowDown") { e.preventDefault(); (rows[i + 1] || rows[0])?.focus(); }
      else if (e.key === "ArrowUp") { e.preventDefault(); if (i <= 0) searchBox.querySelector("#srch-in").focus(); else rows[i - 1].focus(); }
    });
    drawSearch();
    searchBox.querySelector("#srch-in").focus({ preventScroll: true });
  }
  function buildSearchBtn() {
    const anchor = $("count");
    if (!anchor || $("search-btn")) return;
    anchor.insertAdjacentHTML("afterend", `<button class="pill srch-btn" id="search-btn" aria-expanded="false" aria-controls="search-panel" aria-label="${esc(tx("srchBtn"))}" title="${esc(tx("srchBtn"))}"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.1 15.1 20.5 20.5"/></svg><span>${esc(tx("srchBtn"))}</span></button>`);
    $("search-btn").addEventListener("click", () => searchBox ? closeSearch() : openSearch()); // לחיצה שנייה סוגרת
  }
  const searchBtnLabel = () => {
    const b = $("search-btn");
    if (b && b.getAttribute("aria-label") !== tx("srchBtn")) { b.setAttribute("aria-label", tx("srchBtn")); b.title = tx("srchBtn"); b.querySelector("span").textContent = tx("srchBtn"); }
  };
  addEventListener("skylang", searchBtnLabel); // עם שאר המסך, לא עד שנייה אחר כך
  addEventListener("click", e => { // לחיצה מחוץ לפאנל סוגרת, בלי לגנוב את הפעולה
    if (searchBox && !document.querySelector(".modal-backdrop.i2") && !e.target.closest("#search-panel,#search-btn")) closeSearch(false);
  }, true);
  addEventListener("keydown", e => {
    if (e.key !== "Escape" || !searchBox) return;
    if (document.querySelector(".modal-backdrop.i2,#kids-panel,.kid")) return; // חלון מעלינו נסגר קודם
    if (["feedback-modal", "welcome", "whatsnew"].some(id => { const el = $(id); return el && !el.hidden; })) return;
    e.stopImmediatePropagation(); closeSearch();
  }, true);

  // ---------- קבוצה B: חלון צפייה (4), כיוון בקול (8), תג אמינות (12), מצב כיתה (15) ----------
  const IS3 = () => { const o = store.get("sky-ideas", {}); return o && typeof o === "object" ? o : {}; };
  const setIS3 = (k, v) => store.set("sky-ideas", { ...IS3(), [k]: v });
  const angDiff = (a, b) => Math.abs(((a - b + 540) % 360) - 180);
  // חלון: רק מטוסים בכיוון החלון (±60°) מתריעים באפליקציה; מעליך תמיד, SOS/מעקב פטורים ב-app.js, פוש סגור לא משתנה
  function winOk(g, loc) {
    const w = IS3().win;
    if (w == null || !Number.isFinite(w) || (loc && loc.id !== "me")) return true;
    // סריקה 6, 42: מטוס שיעבור ממש מעליך מקבל את האזהרה המוקדמת גם כשהוא בא מצד אחר של החלון
    return !g || g.km <= 3 || (g.cpaT > 0 && g.cpaKm <= (globalThis.OVER_KM || 3)) || angDiff(g.bearing, w) <= 60;
  }
  window.__winOk = winOk;
  // תג אמינות: מקור + גיל נתון, במילים ובצבע מרוסן
  function relTag(p) {
    if (!p) return null;
    const age = Number.isFinite(p.ageS) ? p.ageS : null;
    if (p.stale || (age != null && age > 60)) return { k: "stale", txt: tx("relStale") };
    if (p.srcType === "mlat") return { k: "mlat", txt: tx("relMlat") };
    if (age != null && age > 20) return { k: "old", txt: tx("relOld", { s: age }) };
    return { k: "adsb", txt: tx("relAds") };
  }
  const nearestLive = () => [...planes.values()].filter(p => !p.stale && Number.isFinite(p.km)).sort((a, b) => a.km - b.km)[0] || null;
  // כיוון בקול הוא אזימוט עולמי במילים ("מזרח"), לא יחסי לטלפון: כיול המצפן (camOff) לא חל ולא מזיז אותו
  function speakDirText(p) {
    if (!p) return tx("voiceNone");
    const d = typeof dir === "function" ? dir(p.bearing) : "";
    return tx("voiceSay", { name: label(p), d, km: Math.max(1, Math.round(p.km)), alt: p.altM > 0 ? Math.round(p.altM).toLocaleString(S.lang === "en" ? "en-US" : "he-IL") : "—" });
  }
  let voiceLastHex = "", voiceLastAt = 0;
  function speakDir(force) {
    const p = nearestLive(), text = speakDirText(p);
    if (document.hidden || classBox) return text; // הכרזת כיוון רק באפליקציה פתוחה, לא ברקע ולא בכיתה
    const live = $("gb-live"); if (live) live.textContent = text;
    if (!force && (!p || Date.now() - voiceLastAt < 20000 || (p.hex === voiceLastHex && Date.now() - voiceLastAt < 45000))) return text;
    voiceLastHex = p?.hex || ""; voiceLastAt = Date.now();
    try {
      // דרך תור הקול: stopAlertSound עוצר גם את זה, והתראת SOS מקדימה אותו, בלי חפיפה
      if (typeof sayText === "function") sayText(text, false, false, S.lang === "en" ? "en" : "he");
      else {
        const ss = window.speechSynthesis;
        if (ss && typeof SpeechSynthesisUtterance !== "undefined") {
          const u = new SpeechSynthesisUtterance(text);
          u.lang = S.lang === "en" ? "en-US" : "he-IL";
          ss.speak(u);
        }
      }
    } catch {}
    return text;
  }
  // מצב כיתה: מסך גדול נקי, בלי התראות אישיות
  let classBox = null, classBack = null;
  function classHtml() {
    const list = [...planes.values()].filter(p => !p.stale && Number.isFinite(p.km)).sort((a, b) => a.km - b.km).slice(0, 4);
    if (!list.length) return `<p class="gb-class-none">${esc(tx("classNone"))}</p>`;
    const p = list[0], d = typeof dir === "function" ? dir(p.bearing) : "";
    return `<div class="gb-class-main"><small>${esc(tx("classNext"))}</small><b><bdi>${esc(label(p))}</bdi></b>`
      + `<span><bdi>${esc(typeName(p))}</bdi> · ${esc(d)} · ${p.km.toFixed(1)} ${esc(tx("kmUnit"))}${p.altM > 0 ? " · " + Math.round(p.altM).toLocaleString(S.lang === "en" ? "en-US" : "he-IL") + " " + esc(tx("mUnit")) : ""}</span></div>`
      + list.slice(1).map(x => `<p class="gb-class-row"><bdi>${esc(label(x))}</bdi> · <bdi>${esc(typeName(x))}</bdi> · ${x.km.toFixed(1)} ${esc(tx("kmUnit"))}</p>`).join("");
  }
  function drawClass() { const b = classBox?.querySelector(".gb-class-body"); if (!b) return; const h = classHtml();
    if (b.dataset.k !== h) { b.dataset.k = h; b.innerHTML = h; }
    const near = [...planes.values()].filter(p => !p.stale && Number.isFinite(p.km)).sort((a, c) => a.km - c.km)[0];
    const live = classBox.querySelector("#gb-class-live"), txt = near ? `${label(near)} · ${typeName(near)}` : "";
    if (live && live.dataset.k !== txt) { live.dataset.k = txt; live.textContent = txt; } } // מכריז רק כשהקרוב ביותר מתחלף (41)
  function openClass(trigger) {
    if (classBox) return closeClass();
    classBack = trigger || document.activeElement;
    classBox = document.createElement("section");
    classBox.className = "gb-class"; classBox.setAttribute("role", "dialog"); classBox.setAttribute("aria-modal", "true"); classBox.setAttribute("aria-labelledby", "gb-class-h");
    classBox.innerHTML = `<div class="gb-class-head"><h2 id="gb-class-h">${esc(tx("classTitle"))}</h2><button class="gb-class-x">${esc(tx("classExit"))}</button></div><p class="sr-only" id="gb-class-live" aria-live="polite"></p><div class="gb-class-body"></div>`;
    document.body.appendChild(classBox);
    document.body.classList.add("gb-class-on");
    try { if (typeof stopAlertSound === "function") stopAlertSound(); window.speechSynthesis?.cancel(); } catch {} // שקט מרגע הכניסה
    drawClass();
    classBox.querySelector(".gb-class-x").addEventListener("click", closeClass);
    classBox.querySelector(".gb-class-x").focus();
  }
  function closeClass() {
    classBox?.remove(); classBox = null;
    document.body.classList.remove("gb-class-on");
    $("gb-class-btn")?.setAttribute("aria-expanded", "false"); // גם בסגירה ב-X/Escape/חזור (45)
    if (classBack?.isConnected && classBack !== document.body && !classBack.closest?.("[hidden]")) classBack.focus();
    classBack = null;
  }
  addEventListener("keydown", e => { if (e.key === "Escape" && classBox) { e.stopImmediatePropagation(); closeClass(); } }, true);
  // תגי אמינות ברשימת הכי-קרוב ובכרטיס, בלי לגעת ברינדור של app.js
  function tagReliability() {
    if (typeof document === "undefined" || !document.querySelectorAll) return;
    for (const row of document.querySelectorAll(".near-row[data-hex]")) {
      const p = planes.get(row.dataset.hex), r = relTag(p), small = row.querySelector("small");
      if (!r || !small) continue;
      let s = small.querySelector(".rel-tag");
      if (!s) { s = document.createElement("bdi"); s.className = "rel-tag"; small.appendChild(s); }
      const txt = " · " + r.txt;
      s.dir = S.lang === "en" ? "ltr" : "rtl"; // ADS-B חי נקרא בסדר הנכון
      if (s.textContent !== txt) s.textContent = txt;
      if (s.dataset.k !== r.k) s.dataset.k = r.k;
    }
    const tags = document.querySelector("#sheet .tags");
    if (tags && typeof picked !== "undefined" && picked) {
      const r = relTag(planes.get(picked));
      let s = tags.querySelector(".rel-tag");
      if (r && !s) { s = document.createElement("bdi"); s.className = "tag rel-tag"; tags.appendChild(s); }
      if (r && s) { s.dir = S.lang === "en" ? "ltr" : "rtl"; if (s.textContent !== r.txt) s.textContent = r.txt; s.dataset.k = r.k; }
    }
  }
  function buildGroupB() {
    const anchor = $("ideas-set") || $("where")?.closest?.(".group");
    if (!anchor || $("gb-set")) return;
    const dirs = [0, 45, 90, 135, 180, 225, 270, 315];
    const win = IS3().win;
    anchor.insertAdjacentHTML("afterend", `<details class="group" id="gb-set"><summary><h2>${esc(tx("gbGroup"))}</h2></summary>`
      + `<label class="line"><span>${esc(tx("win"))}</span><select id="gb-win"><option value="">${esc(tx("winOff"))}</option>`
      + dirs.map(d => `<option value="${d}"${win === d ? " selected" : ""}>${esc(typeof dir === "function" ? dir(d) : d + "°")}</option>`).join("") + `</select></label>`
      + `<p class="hint">${esc(tx("winHint"))}</p>`
      + `<label class="line"><span>${esc(tx("voiceDir"))}</span><input type="checkbox" class="sw" id="gb-voice"${IS3().voiceDir ? " checked" : ""}></label>`
      + `<p class="hint">${esc(tx("voiceDirHint"))}</p><button class="wide" id="gb-voice-now">${esc(tx("voiceNow"))}</button>`
      + `<p class="sr-only" id="gb-live" aria-live="polite"></p>`
      + `<button class="wide" id="gb-class-btn" aria-expanded="false">${esc(tx("classBtn"))}</button>`
      + `<button class="wide" id="gb-kid-btn">${esc(tx("kidBtn2"))}</button></details>`);
    $("gb-win").addEventListener("change", e => setIS3("win", e.target.value === "" ? null : +e.target.value));
    $("gb-voice").addEventListener("change", e => { setIS3("voiceDir", e.target.checked); if (e.target.checked) speakDir(true); });
    $("gb-voice-now").addEventListener("click", () => speakDir(true));
    $("gb-class-btn").addEventListener("click", e => { openClass(e.currentTarget); e.currentTarget.setAttribute("aria-expanded", String(!!classBox)); });
    $("gb-kid-btn").addEventListener("click", () => window.skyIdeas?.openKid());
  }
  // החלפת שפה מעדכנת את התוויות במקום, ולא בונה מחדש: מ-2.47 (ui8.js) הפקדים האלה יושבים במקטעים אחרים בהגדרות,
  // ובנייה מחדש הייתה יוצרת עותקים עם אותם מזהים בלי מאזינים
  function relabelB() {
    if (!$("gb-set")) { buildGroupB(); return; }
    const set = (el, s) => { if (el && el.textContent !== s) el.textContent = s; };
    const hintOf = id => { const n = $(id)?.closest(".line")?.nextElementSibling; return n?.matches?.("p.hint") ? n : null; };
    set($("gb-set").querySelector("summary h2"), tx("gbGroup"));
    set($("gb-win")?.closest(".line")?.querySelector("span"), tx("win")); set(hintOf("gb-win"), tx("winHint"));
    const w = $("gb-win"); if (w?.options?.length) { set(w.options[0], tx("winOff")); for (let i = 1; i < w.options.length; i++) set(w.options[i], typeof dir === "function" ? dir(+w.options[i].value) : w.options[i].value + "°"); }
    set($("gb-voice")?.closest(".line")?.querySelector("span"), tx("voiceDir")); set(hintOf("gb-voice"), tx("voiceDirHint"));
    set($("gb-voice-now"), tx("voiceNow")); set($("gb-class-btn"), tx("classBtn")); set($("gb-kid-btn"), tx("kidBtn2"));
  }
  addEventListener("skylang", () => { relabelB(); if (classBox) { const h = $("gb-class-h"); if (h) h.textContent = tx("classTitle"); drawClass(); } });
  const gbCss = document.createElement("style");
  gbCss.textContent = `body:has(.sheet:not([hidden])) .note{display:none}
.alert-main>span:first-child svg{fill:var(--k);stroke:var(--ol-a80);stroke-width:.8;stroke-linejoin:round}
.alert.sos .alert-main>span:first-child svg{fill:var(--on-strong)}
.demobar{white-space:normal;border-radius:18px;text-align:center}.demobar span{overflow:visible;text-overflow:clip}
.rel-tag{font-weight:700;white-space:nowrap}.rel-tag[data-k=adsb]{color:var(--ok-tx)}.rel-tag[data-k=mlat],.rel-tag[data-k=old]{color:var(--warn-tx)}.rel-tag[data-k=stale]{color:var(--err-tx)}
#sheet .rel-tag[data-k=adsb]{background:var(--ok-soft)}#sheet .rel-tag[data-k=mlat],#sheet .rel-tag[data-k=old]{background:var(--warn-soft)}#sheet .rel-tag[data-k=stale]{background:var(--err-soft)}
.gb-class{position:fixed;inset:0;z-index:1700;background:var(--bg);display:flex;flex-direction:column;gap:16px;padding:calc(20px + var(--st)) 24px calc(20px + var(--sb));overflow-y:auto}
.gb-class-head{display:flex;align-items:center;justify-content:space-between;gap:12px}.gb-class-head h2{margin:0;font-size:var(--fs-lead);font-weight:800}.gb-class-x{min-height:52px;padding:0 20px;border-radius:999px;font-weight:800}
.gb-class-main{background:var(--solid);border:2px solid var(--line);border-radius:28px;padding:28px;display:flex;flex-direction:column;gap:8px;text-align:center}
.gb-class-main small{font-size:var(--fs-5);color:var(--muted);font-weight:700}.gb-class-main b{font-size:clamp(40px,9vw,76px);line-height:1.05}.gb-class-main span{font-size:clamp(20px,4.5vw,32px);font-weight:700}
.gb-class-row{font-size:clamp(18px,4vw,26px);font-weight:600;margin:0;padding:14px 20px;background:var(--solid);border:1px solid var(--line);border-radius:18px}
.gb-class-none{font-size:var(--fs-lead);text-align:center;margin:60px 0}
body.gb-class-on .alerts,body.gb-class-on .note{display:none}
#gb-set .wide{display:block;width:calc(100% - 36px)}
body:has(.kid) .alerts{display:none}
.demobar{bottom:84px}`;
  document.head.appendChild(gbCss);
  buildGroupB();
  if (location.hash === "#class") openClass();
  setInterval(() => {
    if (document.hidden) return;
    tagReliability();
    if (classBox) drawClass();
    if (IS3().voiceDir) speakDir(false);
  }, 1000);

  // ---------- כפתורים וקיצורים ----------
  const ACT = { busy, my: myFlights };
  Object.assign(window.skyTools ||= {}, Object.fromEntries(Object.keys(ACT).map(k => ["i3:" + k, { label: () => tx(k), run: ACT[k] }])));
  function shortcut() {
    const run = { busy, myflights: myFlights }[location.hash.slice(1)];
    if (!run) return;
    history.replaceState(null, "", "#home");
    run();
  }
  const css = document.createElement("style");
  css.textContent = `.i3-chart{width:100%;height:auto;color:var(--muted);margin:6px 0}.i3-muted{color:var(--muted)}
.i3-form{display:flex;gap:8px;flex-wrap:wrap}.i3-form input{flex:1 1 120px;min-height:48px;border-radius:12px;border:1px solid var(--line);padding:0 10px;font-size:var(--fs-4);background:var(--bg);color:inherit}.i3-form button,#i3-add{min-height:48px;border-radius:12px;font-weight:700;padding:0 14px}
.leaflet-container .leaflet-control-attribution{font-size:var(--fs-1);line-height:1.5;padding:2px 6px;color:var(--ink);background:var(--solid);direction:ltr}.leaflet-container .leaflet-control-attribution a{color:var(--acc)}
.i3-map{height:220px;border-radius:16px;overflow:hidden;margin:8px 0;border:1px solid var(--line)}
.i3-row{flex-direction:row!important;justify-content:space-between;align-items:center}.i3-del{min-width:48px;min-height:48px;border-radius:50%}
.srch-btn{display:flex;align-items:center;gap:7px;min-height:48px;font-weight:800}
.srch-btn svg{width:19px;height:19px;fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round}
.srch-btn[aria-expanded="true"]{background:var(--acc-soft);color:var(--acc);border-color:var(--acc)}
.srch{position:fixed;z-index:1550;inset-inline-start:12px;width:min(430px,calc(100vw - 24px));display:flex;flex-direction:column;background:var(--solid);border:1px solid var(--line);border-radius:24px;box-shadow:var(--shadow-lg);padding:12px;animation:in .18s}
.srch-head{display:flex;align-items:center;justify-content:space-between;gap:10px}
.srch-head h2{margin:0;font-size:var(--fs-5);font-weight:800}
.srch-x{width:48px;min-height:48px;padding:0;border-radius:50%;background:var(--acc-soft);border:0;flex:none}
#srch-in{width:100%;min-height:48px;margin-top:8px;border:1.5px solid var(--line);border-radius:14px;padding:0 14px;font-size:var(--fs-4);background:var(--bg);color:var(--ink)}
.srch-status{margin:8px 2px 0;color:var(--muted);font-size:var(--fs-3);font-weight:600}
#srch-results{overflow-y:auto;min-height:0}
.srch-hint{color:var(--muted);font-size:var(--fs-3);line-height:1.5;margin:8px 2px 4px}
.srch-ul{list-style:none;margin:8px 0 0;padding:0;display:grid;gap:4px}
.srch-row{width:100%;display:flex;align-items:center;gap:11px;text-align:start;background:var(--bg);border:1px solid var(--line);border-radius:14px;padding:9px 12px;min-height:54px}
.srch-row svg{width:27px;height:27px;flex:none;overflow:visible}
.srch-row svg path,.srch-row svg .eng{fill:var(--c);stroke:var(--outline);stroke-width:1;stroke-linejoin:round;paint-order:stroke}
.srch-row svg .rotor{fill:none;stroke:var(--outline);stroke-width:1.3;stroke-linecap:round}
.srch-main small bdi{display:inline-block}.srch-f{display:flex;gap:8px;align-items:center}.srch-f input{flex:1;min-width:0;margin:0}.srch-c{flex:none;min-height:48px;min-width:48px;padding:0 14px;border-radius:var(--r-sm);border:1px solid var(--line);background:var(--acc-soft);color:var(--acc-text,var(--ink));font:inherit;font-weight:600}.srch-c[hidden]{display:none}
.srch-main{flex:1;display:flex;flex-direction:column;line-height:1.25;min-width:0}
.srch-main b{font-size:var(--fs-4);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.srch-main small{color:var(--muted);font-size:var(--fs-2);line-height:1.35}`;
  document.head.appendChild(css);

  buildSearchBtn();
  shortcut();
  addEventListener("hashchange", shortcut);
  sample();
  setInterval(() => { sample(); emptyCheck(); }, 60000);
  setInterval(() => { if (document.hidden) return; searchBtnLabel(); if (searchBox) { if (location.hash === "#settings") closeSearch(false); else drawSearch(); } }, 1000); // תוצאות חיות, בלי לגנוב פוקוס
  serverBusy();
  window.skyIdeas3 = { smallMap, logCsv, logCard, busy, busyAvg, busyText, chartSvg, sample, localBusy, emptyCheck, myFlights, myStats, gcKm, gcPath, lookup, cleanAp, searchPlanes, openSearch, closeSearch, relTag, tagReliability, winOk, speakDir, classOn: () => !!classBox, speakDirText, openClass, closeClass, buildGroupB };
})();
