// השמיים מעלינו - הרעיונות שנבחרו ב-20.12.2026: מפת חום אישית (181), "נחש לאן" (183), אתגר בין חברים (184),
// "רגע מעליי" (185), מטוסי הצלה וכיבוי (186), מצב שעון (188), צפייה לילית (189), סיכום שבועי (190),
// כרטיס לכל סוג מטוס (191), ספירה לאחור למטוס הבא (192) וכפתור "מה מעליי" בקול (195).
// נטען אחרי ideas5.js, ולא בפתיחה הראשונה. משתמש בפונקציות של app.js ובחלון של ideas2.js.
(function () {
  const TX = {
    he: {
      heat: "🗺️ מפת החום שלי", heatT: "🗺️ איפה עוברים הכי הרבה מטוסים", heatHint: "מטוסים עד 25 ק\"מ ממך בשבוע האחרון, כפי שנאספו כשהאפליקציה פתוחה. כהה יותר = יותר מטוסים.", heatLg: ["מעט", "בינוני", "הכי הרבה"], heatTop: "הכי עמוס: כ-{d} ק\"מ ל{dir} ממך.", heatFew: "עוד אוסף נתונים. כדאי לחזור לכאן אחרי כמה שעות עם האפליקציה פתוחה.",
      guess: "🎯 נחש לאן", guessT: "🎯 לאן הוא טס?", guessQ: "{n} עובר לידך עכשיו. לאן הוא טס?", guessNone: "אין כרגע מטוס קרוב שידוע לאן הוא טס. ננסה שוב עוד רגע.", guessOk: "✅ נכון! +10 נקודות", guessOk0: "✅ נכון! על המטוס הזה כבר קיבלת נקודות היום", guessBad: "❌ הוא טס ל-{c}", guessPts: "{p} נקודות · {r} מתוך {n}", guessNext: "מטוס אחר",
      grp: "🏅 אתגר חברים", grpT: "🏅 אתגר בין חברים", grpHint: "טבלה משותפת לחידון, לדרכון, ל\"נחש לאן\" ולאלבום. נשמרים רק השם שבחרת והניקוד.", grpName: "השם שיופיע בטבלה", grpNew: "ליצור קבוצה", grpJoin: "להצטרף לקבוצה", grpShare: "📤 להזמין חברים", grpLeave: "לצאת מהקבוצה", grpSwitch: "הצטרפות לקבוצה הזו תוציא אותך מהקבוצה הנוכחית.",
      grpQ: "חידון", grpP: "מדינות", grpG: "נחש לאן", grpS: "אלבום", grpMe: " (אני)", grpFail: "לא הצלחנו להתחבר לטבלה. ננסה שוב בפתיחה הבאה.", grpGone: "הקבוצה כבר לא קיימת.", grpFull: "הקבוצה מלאה (30 חברים).", grpInvite: "בואו לזהות מטוסים איתי בשמיים מעלינו! הצטרפות לקבוצה שלנו:", grpBadName: "צריך שם קצר לטבלה.",
      mom: "⭐ רגעים מעליי", momT: "⭐ רגעים מעליי", momHint: "כשמטוס עובר ממש מעליך והאפליקציה פתוחה, הרגע נשמר כאן עם מפה קטנה. נשמר רק בטלפון.", momNone: "עוד אין רגעים. בפעם הבאה שמטוס יעבור ממש מעליך, הוא יופיע כאן.", momNew: "⭐ נשמר רגע: {n} עבר ממש מעליך", momDel: "למחוק",
      res: "🚒 הצלה וכיבוי", resLg: "טבעת טורקיז: הצלה, כיבוי וטיסה מיוחדת", resT: "🚒 מטוסי הצלה, כיבוי וטיסות מיוחדות", resNone: "אין כרגע באזור מטוסי כיבוי, הצלה או טיסות מיוחדות.", resMark: "לסמן אותם במפה", resFire: "מטוס כיבוי אש: מפזר מים או חומר מעכב בעירה על שריפות.", resHeli: "מסוק צבאי נמוך: לעיתים חילוץ או פינוי רפואי.", resVip: "טיסת מדינה: מטוס של נשיא, ממשלה או משלחת רשמית.", resOld: "מטוס היסטורי: כלי טיס ותיק, לרוב במטס או בתערוכה.", resFly: "מטס: מטוסים צבאיים בטיסת חג.", resShow: "במפה",
      watch: "⌚ התראה קצרה לשעון חכם", watchHint: "בשעון תופיע שורה אחת: לאן להסתכל. הרטט שונה לכל סוג.",
      night: "🔴 צפייה לילית (מסך אדום)", nightHint: "מסך אדום כהה שלא מסנוור כשמסתכלים לשמיים בלילה.",
      week: "📅 הסיכום השבועי", weekT: "📅 השבוע שלך בשמיים", weekLine: "השבוע עברו לידך {n} מטוסים מ-{c} מדינות.", weekBusy: "היום הכי עמוס: {d} ({n} מטוסים)", weekFew: "עוד אין מספיק נתונים לשבוע. הסיכום נבנה כשהאפליקציה פתוחה.", weekNote: "📅 השבוע עברו לידך {n} מטוסים. הסיכום המלא בכפתור \"📅 הסיכום השבועי\" ב\"הכי קרוב אליי\".", weekLineN: "השבוע עברו לידך {n} מטוסים.",
      card: "📇 כרטיס הדגם", cardPax: "נוסעים: בערך {n}", cardSpd: "מהירות שיוט: בערך {n} קמ\"ש", cardYear: "טס לראשונה ב-{y}", cardEng: "מנועים: {n}", cardCrew: "צוות: {n}", cardNote: "המספרים מעוגלים, ומשתנים לפי חברת התעופה.",
      cd: "⏱️ המטוס הבא מעליי", cdT: "המטוס הבא מעליך", cdNone: "אין כרגע מטוס בדרך ממש מעליך", cdIn: "בעוד", cdClose: "סגירה",
      say: "🔊 מה מעליי עכשיו", sayNone: "אין כרגע מטוסים קרובים אליך.", sayHead: "עכשיו יש {n} מטוסים עד 30 קילומטר ממך.", sayHead1: "עכשיו יש מטוס אחד עד 30 קילומטר ממך.", sayEx: "אין לי את המיקום שלך, אז זה ליד תל אביב, כדוגמה.", exTlv: "ליד תל אביב (דוגמה)", sayOne: "הכי קרוב: {t}{a}, {d} קילומטר ל{dir}{h}.", sayAlt: ", בגובה {h} מטר", sayNext: "הבא שיעבור מעליך: {t}, בעוד {w}.",
      days: ["ראשון", "שני", "שלישי", "רביעי", "חמישי", "שישי", "שבת"]
    },
    en: {
      heat: "🗺️ My heat map", heatT: "🗺️ Where most planes pass", heatHint: "Planes within 25 km of you over the last week, collected while the app is open. Darker = more planes.", heatLg: ["Few", "Some", "The most"], heatTop: "Busiest: about {d} km {dir} of you.", heatFew: "Still collecting. Check back after a few hours with the app open.",
      guess: "🎯 Guess where", guessT: "🎯 Where is it going?", guessQ: "{n} is passing near you now. Where is it flying to?", guessNone: "No nearby plane with a known destination right now. Let's try again in a moment.", guessOk: "✅ Right! +10 points", guessOk0: "✅ Right! You already got points for this plane today", guessBad: "❌ It's flying to {c}", guessPts: "{p} points · {r} of {n}", guessNext: "Another plane",
      grp: "🏅 Friends challenge", grpT: "🏅 Challenge your friends", grpHint: "A shared table for the quiz, passport, Guess where and the album. Only the name you pick and your scores are kept.", grpName: "Name shown in the table", grpNew: "Create a group", grpJoin: "Join the group", grpShare: "📤 Invite friends", grpLeave: "Leave the group", grpSwitch: "Joining this group takes you out of your current group.",
      grpQ: "Quiz", grpP: "Countries", grpG: "Guess", grpS: "Album", grpMe: " (me)", grpFail: "Couldn't reach the table. We'll try again next time.", grpGone: "This group no longer exists.", grpFull: "The group is full (30 members).", grpInvite: "Come spot planes with me on Sky Above! Join our group:", grpBadName: "Pick a short name for the table.",
      mom: "⭐ Moments above me", momT: "⭐ Moments above me", momHint: "When a plane passes right above you with the app open, the moment is saved here with a small map. Kept on this phone only.", momNone: "No moments yet. The next plane right above you will show up here.", momNew: "⭐ Moment saved: {n} passed right above you", momDel: "Delete",
      res: "🚒 Rescue & firefighting", resLg: "Teal ring: rescue, firefighting or special flight", resT: "🚒 Rescue, firefighting and special flights", resNone: "No firefighting, rescue or special flights around right now.", resMark: "Mark them on the map", resFire: "Firefighting plane: drops water or fire retardant on fires.", resHeli: "Low military helicopter: often rescue or medical evacuation.", resVip: "State flight: a president's, government or official delegation plane.", resOld: "Vintage aircraft: a historic plane, usually at a flypast or show.", resFly: "Flypast: military planes in a holiday flyover.", resShow: "On map",
      watch: "⌚ Short alerts for a smartwatch", watchHint: "The watch shows one line: where to look. Each type vibrates differently.",
      night: "🔴 Night viewing (red screen)", nightHint: "A dark red screen that doesn't dazzle you when you look up at night.",
      week: "📅 Weekly summary", weekT: "📅 Your week in the sky", weekLine: "This week {n} planes passed near you, from {c} countries.", weekBusy: "Busiest day: {d} ({n} planes)", weekFew: "Not enough data for the week yet. It's built while the app is open.", weekNote: "📅 This week {n} planes passed near you. Full summary: the \"📅 Weekly summary\" button in Closest to me.", weekLineN: "This week {n} planes passed near you.",
      card: "📇 Type card", cardPax: "Passengers: about {n}", cardSpd: "Cruise speed: about {n} km/h", cardYear: "First flew in {y}", cardEng: "Engines: {n}", cardCrew: "Crew: {n}", cardNote: "Numbers are rounded and vary by airline.",
      cd: "⏱️ Next plane above me", cdT: "Next plane above you", cdNone: "No plane is on its way right above you now", cdIn: "in", cdClose: "Close",
      say: "🔊 What's above me now", sayNone: "There are no planes near you right now.", sayHead: "There are {n} planes within 30 kilometers of you.", sayHead1: "There is one plane within 30 kilometers of you.", sayEx: "I don\'t have your location, so this is near Tel Aviv, as an example.", exTlv: "near Tel Aviv (example)", sayOne: "Closest: {t}{a}, {d} kilometers to the {dir}{h}.", sayAlt: ", at {h} meters", sayNext: "Next one right above you: {t}, in {w}.",
      days: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
    }
  };
  const tx = (k, v = {}) => String((TX[S.lang] || TX.he)[k] ?? TX.he[k] ?? k).replace(/\{(\w+)\}/g, (_, x) => v[x] ?? "");
  const M = () => window.skyIdeas2?.modal;
  // אימוג'י בראש תווית מוסתר מקורא המסך (סריקה 6, 78)
  const lab = s => esc(s).replace(/^(\p{Extended_Pictographic}\uFE0F?)\s*/u, '<span aria-hidden="true">$1</span> ');
  const IS = () => { const o = store.get("sky-ideas", {}); return o && typeof o === "object" ? o : {}; };
  const setIS = (k, v) => { const o = { ...IS() }; if (v === undefined) delete o[k]; else o[k] = v; store.set("sky-ideas", o); };
  const day = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const live = () => [...planes.values()].filter(p => !p.stale && Number.isFinite(p.km));
  const nameOf = p => (typeof label === "function" ? label(p) : p.call) || typeName(p);
  const route = p => (typeof EXTRA !== "undefined" ? EXTRA.get(p.hex)?.route : null) || null;
  const fresh = () => !DEMO && typeof lastDataAt !== "undefined" && Date.now() - lastDataAt < 120000;

  // ---------- איסוף מקומי: מפת חום (181) וסיכום שבועי (190) ----------
  const HK = "sky-heat", WK = "sky-week";
  function collect() {
    if (!S.me || !fresh() || document.hidden) return;
    const today = day(), heat = store.get(HK, {}), week = store.get(WK, {});
    const h = heat[today] || (heat[today] = {}), w = week[today] || (week[today] = { h: [], c: [] });
    for (const p of live()) {
      if (p.km <= 25 && Number.isFinite(p.lat) && Number.isFinite(p.lon)) { const k = (Math.round(p.lat * 100) / 100).toFixed(2) + "," + (Math.round(p.lon * 100) / 100).toFixed(2); h[k] = (h[k] || 0) + 1; }
      if (p.km <= 15 && !w.h.includes(p.hex) && w.h.length < 600) w.h.push(p.hex);
      const r = route(p);
      if (p.km <= 15 && r) for (const cc of [r.from?.cc, r.to?.cc]) if (/^[A-Z]{2}$/.test(cc || "") && !w.c.includes(cc)) w.c.push(cc);
    }
    const keep = Object.keys(heat).sort().slice(-7);
    store.set(HK, Object.fromEntries(keep.map(k => [k, heat[k]])));
    store.set(WK, Object.fromEntries(Object.keys(week).sort().slice(-8).map(k => [k, week[k]])));
  }
  function weekStats() {
    const week = store.get(WK, {}), days = Object.keys(week).sort().slice(-7), hex = new Set(), cc = new Set();
    let busy = null;
    for (const d of days) { for (const x of week[d].h || []) hex.add(x); for (const c of week[d].c || []) cc.add(c); if (!busy || (week[d].h || []).length > busy.n) busy = { d, n: (week[d].h || []).length }; }
    return { n: hex.size, c: cc.size, busy, days: days.length };
  }
  function weekly() {
    const s = weekStats();
    const dname = d => (TX[S.lang] || TX.he).days[new Date(d + "T12:00").getDay()]; // tx() מחזיר מחרוזת (סריקה 6, ממצא 18)
    M()(tx("weekT"), s.n < 5 ? `<p>${esc(tx("weekFew"))}</p>` : `<p class="i2-rec"><b>${esc(tx(s.c >= 2 ? "weekLine" : "weekLineN", { n: s.n, c: s.c }))}</b></p>` + (s.busy ? `<p class="i2-rec">${esc(tx("weekBusy", { d: dname(s.busy.d), n: s.busy.n }))}</p>` : ""));
  }
  // פעם בשבוע, ביום ראשון, הודעה קצרה עם הסיכום
  function weeklyNote() {
    const now = new Date(), key = day(now);
    if (now.getDay() !== 0 || IS().weekNote === key || DEMO) return;
    const s = weekStats(); if (s.n < 5) return;
    if (window.skyNoteOnce) window.skyNoteOnce(tx("weekNote", { n: s.n, c: s.c }), () => setIS("weekNote", key)); // סריקה 6, 94
    else { setIS("weekNote", key); if (typeof note === "function") note(tx("weekNote", { n: s.n, c: s.c }), false, "win"); }
  }
  let heatMap = null;
  function heatmap() {
    const heat = store.get(HK, {}), cells = {};
    for (const d of Object.values(heat)) for (const [k, n] of Object.entries(d)) cells[k] = (cells[k] || 0) + n;
    const list = Object.entries(cells);
    // סריקה 6, 77: סולם בגוון אחד (ענבר בהיר עד כהה) במקום אדום/ירוק, מקרא בשלוש מדרגות ושורת טקסט על האזור העמוס
    const HC = ["#fcd34d", "#f59e0b", "#b45309"], top = list.slice().sort((a, b) => b[1] - a[1])[0];
    let topLine = "";
    if (top && S.me) { const [la, lo] = top[0].split(",").map(Number), dy = (la - S.me[0]) * 110.6, dx = (lo - S.me[1]) * 111.32 * Math.cos(S.me[0] * Math.PI / 180), b = (Math.atan2(dx, dy) * 180 / Math.PI + 360) % 360; topLine = `<p>${esc(tx("heatTop", { d: Math.max(1, Math.round(Math.hypot(dx, dy))), dir: typeof dir === "function" ? dir(b) : "" }))}</p>`; }
    const lg = `<p class="i6-hlg" aria-hidden="true">${(TX[S.lang] || TX.he).heatLg.map((n, i) => `<span><i style="background:${HC[i]}"></i>${esc(n)}</span>`).join("")}</p>`;
    const box = M()(tx("heatT"), `<p class="i3-muted">${esc(tx("heatHint"))}</p>` + (list.length < 5 ? `<p>${esc(tx("heatFew"))}</p>` : topLine + `<div id="i6-heat" class="i6-map"></div>` + lg));
    box.onClose = () => { if (heatMap) { try { heatMap.remove(); } catch {} heatMap = null; } };
    if (list.length < 5 || typeof L === "undefined") return;
    setTimeout(() => {
      const el = box.querySelector("#i6-heat"); if (!el) return;
      heatMap = L.map(el, { zoomControl: false, attributionControl: true });
      const l = (typeof LAYERS === "object" && (LAYERS[S.layer] || LAYERS.terrain)) || null;
      if (l) L.tileLayer(l.url, { maxZoom: 13, attribution: l.attr || "" }).addTo(heatMap);
      const max = Math.max(...list.map(([, n]) => n));
      for (const [k, n] of list) {
        const [la, lo] = k.split(",").map(Number), f = n / max;
        L.rectangle([[la - .005, lo - .005], [la + .005, lo + .005]], { stroke: false, fillColor: f > .66 ? HC[2] : f > .33 ? HC[1] : HC[0], fillOpacity: .45 + f * .4 }).addTo(heatMap);
      }
      if (S.me) L.circleMarker(S.me, { radius: 6, color: "#1d4ed8", fillOpacity: 1 }).addTo(heatMap);
      heatMap.fitBounds(list.map(([k]) => k.split(",").map(Number)), { padding: [12, 12] });
    }, 50);
  }

  // ---------- "רגע מעליי" (185) ----------
  const MK = "sky-moments", momentAt = new Map();
  const moments = () => { const v = store.get(MK, []); return Array.isArray(v) ? v : []; };
  function watchMoments() {
    if (!S.me || !fresh() || document.hidden) return;
    for (const p of live()) {
      // סריקה 6, ממצא 20: מטוס נשמר פעם ב-6 שעות גם אחרי טעינה מחדש, לא על הקרקע, והודעה רק לרגע הראשון ביום
      if (!(p.km <= OVER_KM && p.altM > 300) || Date.now() - (momentAt.get(p.hex) || 0) < 30 * 60000) continue;
      momentAt.set(p.hex, Date.now());
      if (moments().some(x => x.hex === p.hex && Date.now() - x.at < 6 * 3600000)) continue;
      const r = route(p), kx = 111.32 * Math.cos(S.me[0] * Math.PI / 180);
      const near = live().filter(q => q.km <= 15).slice(0, 15).map(q => [+((q.lon - S.me[1]) * kx).toFixed(2), +((q.lat - S.me[0]) * 110.57).toFixed(2), q.hex === p.hex ? 1 : 0]);
      const m = { at: Date.now(), hex: p.hex, n: nameOf(p), t: typeName(p), alt: Math.round(p.altM), km: +p.km.toFixed(1), from: r?.from?.city || "", to: r?.to?.city || "", tr: Math.round(p.track || 0), near };
      store.set(MK, [m, ...moments()].slice(0, 50));
      if (typeof note === "function" && IS().momToast !== day()) { setIS("momToast", day()); note(tx("momNew", { n: m.n }), false, "win"); }
    }
  }
  const momentSvg = m => `<svg class="i6-mom" viewBox="-16 -16 32 32" aria-hidden="true"><circle r="15" fill="none" stroke="currentColor" opacity=".25"/><circle r="5" fill="none" stroke="currentColor" opacity=".25"/>`
    + (m.near || []).map(([x, y, me]) => `<circle cx="${x}" cy="${-y}" r="${me ? 1.6 : .9}" style="fill:${me ? "var(--sel)" : "var(--plane)"};stroke:var(--outline);stroke-width:.35"/>`).join("") + `<circle r="1.2" style="fill:var(--me)"/></svg>`;
  function momentsView() {
    const draw = () => { const l = moments(); return `<p class="i3-muted">${esc(tx("momHint"))}</p>` + (l.length ? l.map((m, i) => `<div class="i2-rec i6-momrow">${momentSvg(m)}<span><b><bdi>${esc(m.n)}</bdi></b> · ${esc(m.t)}<br>${esc(new Date(m.at).toLocaleString(S.lang === "en" ? "en-GB" : "he-IL", { dateStyle: "short", timeStyle: "short" }))} · ${m.alt.toLocaleString("en-US")} ${S.lang === "en" ? "m" : "מ'"}${m.from && m.to ? `<br><bdi dir="ltr">${esc(m.from)} → ${esc(m.to)}</bdi>` : ""}</span><button data-mdel="${i}" aria-label="${esc(tx("momDel"))}">🗑️</button></div>`).join("") : `<p>${esc(tx("momNone"))}</p>`); };
    M()(tx("momT"), draw(), (e, b) => { const d = e.target.closest("[data-mdel]"); if (!d) return; const l = moments(); l.splice(+d.dataset.mdel, 1); store.set(MK, l); b.querySelector(".i2-body").innerHTML = draw(); });
  }

  // ---------- "נחש לאן" (183) ----------
  const GK = "sky-guess";
  async function guess() {
    const sc = () => { const v = store.get(GK, {}); return { p: v.p || 0, r: v.r || 0, n: v.n || 0, h: Array.isArray(v.h) ? v.h : [] }; };
    let q = null, p = null;
    const asked = new Set();
    // מסלולים נטענים קודם למטוסים הקרובים, כמו בחידון (סריקה 6, ממצא 19)
    const near = live().filter(x => x.km <= 40).sort((a, b) => a.km - b.km).slice(0, 6);
    if (typeof loadExtra === "function") { near.forEach(x => loadExtra(x.hex)); for (let i = 0; i < 8 && !near.some(x => route(x)?.to?.city); i++) await new Promise(r => setTimeout(r, 400)); }
    const pickQ = () => {
      const build = window.skyIdeas?.buildQuiz;
      const cands = live().filter(x => x.km <= 40 && route(x)?.to?.city && !asked.has(x.hex)).sort((a, b) => a.km - b.km);
      for (const x of cands) { const qq = build && build(x, route(x), "dest"); if (qq) { p = x; asked.add(x.hex); q = { ...qq, opts: [qq.right, ...qq.opts.filter(o => o !== qq.right).slice(0, 2)].sort(() => Math.random() - .5) }; return true; } }
      return false;
    };
    const html = () => { const s = sc(); return pickQ() ? `<p class="i2-rec"><b>${esc(tx("guessQ", { n: nameOf(p) }))}</b></p><div class="quiz-opts">${q.opts.map(o => `<button class="quiz-opt" data-g="${esc(o)}"><bdi lang="en" dir="ltr">${esc(o)}</bdi></button>`).join("")}</div><p class="quiz-res" role="status"></p><p class="hint">${esc(tx("guessPts", s))}</p><button class="wide i6-gnext">${esc(tx("guessNext"))}</button>` : `<p>${esc(tx("guessNone"))}</p><p class="hint">${esc(tx("guessPts", s))}</p>`; };
    M()(tx("guessT"), html(), (e, b) => {
      if (e.target.closest(".i6-gnext")) { b.querySelector(".i2-body").innerHTML = html(); return; }
      const o = e.target.closest("[data-g]"); if (!o || o.disabled || !q) return;
      // נקודות פעם אחת לכל מטוס ביום, כדי שאי אפשר לצבור על אותו מטוס לטבלת החברים
      const ok = o.dataset.g === q.right, s = sc(), hk = p.hex + day(), fresh1 = !s.h.includes(hk);
      const s2 = { p: s.p + (ok && fresh1 ? 10 : 0), r: s.r + (ok ? 1 : 0), n: s.n + 1, h: fresh1 ? [...s.h, hk].slice(-100) : s.h };
      store.set(GK, s2);
      b.querySelectorAll("[data-g]").forEach(x => { x.disabled = true; x.classList.toggle("ok", x.dataset.g === q.right); });
      if (!ok) o.classList.add("bad");
      b.querySelector(".quiz-res").textContent = ok ? tx(fresh1 ? "guessOk" : "guessOk0") : tx("guessBad", { c: q.right });
      b.querySelector(".hint").textContent = tx("guessPts", s2);
      groupSync();
    });
  }

  // ---------- אתגר בין חברים (184) ----------
  const api = () => (typeof PUSH_URL === "string" && PUSH_URL ? PUSH_URL : location.origin).replace(/\/$/, "");
  const rnd = n => [...crypto.getRandomValues(new Uint8Array(n))].map(b => "abcdefghijklmnopqrstuvwxyz0123456789"[b % 36]).join("");
  const grp = () => { const g = IS().group; return g && /^[a-z0-9]{10}$/.test(g.id || "") && /^[a-z0-9]{12}$/.test(g.mid || "") ? g : null; };
  const scores = () => ({ q: store.get("sky-quiz", {}).r || 0, p: Object.keys(store.get("sky-passport", {}) || {}).length, g: store.get(GK, {}).p || 0, s: Object.keys(store.get("sky-album", {}) || {}).length });
  const post = async (path, body) => { const r = await fetch(api() + path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout?.(8000) }); const j = await r.json().catch(() => ({})); return { status: r.status, ...j }; };
  let lastSync = 0, lastSent = "";
  async function groupSync(force) {
    const g = grp(); if (!g || DEMO || (!force && Date.now() - lastSync < 60000)) return null;
    // ברקע או בלי שינוי בניקוד לא שולחים כל דקה (סריקה 6, ממצא 15); פעם ב-6 שעות כדי להישאר בטבלה
    const k = JSON.stringify([g.id, g.name, scores()]);
    if (!force && (document.hidden || (k === lastSent && Date.now() - lastSync < 6 * 3600000))) return null;
    lastSync = Date.now();
    try { const r = await post("/group/score", { id: g.id, mid: g.mid, name: g.name, scores: scores() }); if (r.status === 404) setIS("group", undefined); else if (r.ok) lastSent = k; return r; } catch { return null; }
  }
  // יציאה מהקבוצה מוחקת גם את השורה שלך בשרת (סריקה 6, ממצא 13). גם "למחוק את הנתונים שלי"
  // must: "למחוק את הנתונים שלי" לא ממשיך עד שהשרת מחק, אחרת המזהה אובד והשורה נשארת
  async function leave(must) {
    const g = grp(); if (!g) return;
    try { const r = await post("/group/leave", { id: g.id, mid: g.mid }); if (must && !r.ok) throw new Error(r.status); } catch (e) { if (must) throw e; }
    setIS("group", undefined);
  }
  function table(members) {
    return `<table class="i6-tbl"><thead><tr><th></th><th>${esc(tx("grpQ"))}</th><th>${esc(tx("grpP"))}</th><th>${esc(tx("grpG"))}</th><th>${esc(tx("grpS"))}</th></tr></thead><tbody>`
      + members.map((m, i) => `<tr${m.me ? ' class="me"' : ""}><th scope="row">${i + 1}. <bdi>${esc(m.n)}</bdi>${m.me ? esc(tx("grpMe")) : ""}</th><td>${m.q}</td><td>${m.p}</td><td>${m.g}</td><td>${m.s}</td></tr>`).join("") + `</tbody></table>`;
  }
  function group(joinId) {
    const form = id => `<p class="i3-muted">${esc(tx("grpHint"))}</p>${id && grp() && grp().id !== id ? `<p class="i3-muted">${esc(tx("grpSwitch"))}</p>` : ""}<div class="i3-form"><input id="i6-name" maxlength="20" autocomplete="nickname" aria-label="${esc(tx("grpName"))}" placeholder="${esc(tx("grpName"))}" value="${esc(IS().groupName || "")}"><button id="i6-go" data-join="${esc(id || "")}">${esc(tx(id ? "grpJoin" : "grpNew"))}</button></div><p id="i6-msg" role="status"></p>`;
    const g = grp();
    const box = M()(tx("grpT"), g && !joinId ? `<p class="i3-muted">${esc(tx("grpHint"))}</p><div id="i6-tbl">…</div><button class="wide" id="i6-share">${esc(tx("grpShare"))}</button><button class="wide" id="i6-leave">${esc(tx("grpLeave"))}</button><p id="i6-msg" role="status"></p>` : form(joinId), async (e, b, close) => {
      const msg = b.querySelector("#i6-msg");
      if (e.target.closest("#i6-go")) {
        const name = String(b.querySelector("#i6-name").value || "").trim().slice(0, 20);
        if (!name) { msg.textContent = tx("grpBadName"); return; }
        setIS("groupName", name);
        let id = e.target.closest("#i6-go").dataset.join;
        try {
          if (!id) { const r = await post("/group/new", {}); id = r.id; }
          const g2 = { id, mid: grp()?.id === id ? grp().mid : rnd(12), name };
          const r = await post("/group/score", { id: g2.id, mid: g2.mid, name, scores: scores() });
          if (!r.ok) { msg.textContent = tx(r.status === 404 ? "grpGone" : r.status === 409 ? "grpFull" : "grpFail"); return; }
          if (grp() && grp().id !== id) await leave(); // מעבר לקבוצה אחרת: יוצאים מהקודמת
          setIS("group", g2); close(); group();
        } catch { msg.textContent = tx("grpFail"); }
        return;
      }
      if (e.target.closest("#i6-leave")) { await leave(); close(); return; }
      if (e.target.closest("#i6-share")) {
        const url = location.origin + location.pathname + "?group=" + grp().id, text = tx("grpInvite");
        try { if (navigator.share) { await navigator.share({ text, url }); return; } } catch (er) { if (er?.name === "AbortError") return; }
        try { await navigator.clipboard.writeText(text + " " + url); msg.textContent = url; } catch { msg.textContent = url; }
      }
    });
    if (g && !joinId) groupSync(true).then(r => { const el = box.querySelector("#i6-tbl"); if (!el) return; if (r?.ok) el.innerHTML = table(r.members); else { el.textContent = tx(grp() ? "grpFail" : "grpGone"); } });
  }
  // הגעה מקישור הזמנה: ?group=xxxxxxxxxx
  function joinFromLink() {
    const id = new URLSearchParams(location.search).get("group");
    if (!id || !/^[a-z0-9]{10}$/.test(id)) return;
    history.replaceState(null, "", location.pathname + location.hash);
    if (grp()?.id === id) group(); else group(id);
  }

  // ---------- הצלה וכיבוי (186) ----------
  const VIP = /^(SAM|RRR|GAF|CTM|ASY|IAM|SPAR)\d/;
  const resKind = p => FIRE.has(p.t) ? (/^(AT8T|AT6T|CL2T|CL4T)$/.test(p.t) ? "resFire" : "resOld") : VIP.test(p.call || "") ? "resVip" : (p.mil || p.info?.mil) && p.info?.c === "heli" && p.altM < 1000 ? "resHeli" : (p.mil || p.info?.mil) && typeof flyoverDay === "function" && flyoverDay() ? "resFly" : "";
  const marked = () => IS().rescueMark === true;
  // סריקה 6, ממצא 26: הסימון ב-data-res ולא במחלקה (tick() בונה מחדש את className כל שנייה ומחק אותו),
  // טבעת בטורקיז בלי הבהוב כדי שלא תיראה כמו מצוקה, ושורה במקרא כשהסימון פעיל
  function markRescue() {
    const on = marked();
    for (const p of planes.values()) { const ac = p.marker?.getElement()?.firstChild; if (!ac?.dataset) continue; if (on && resKind(p)) ac.dataset.res = "1"; else delete ac.dataset.res; }
    const lg = $("legend"), row = lg?.querySelector(".lg-res");
    if (lg && on && !row) lg.insertAdjacentHTML("beforeend", `<div class="lg-row lg-res"><span class="i6-lgring" aria-hidden="true"></span>${esc(tx("resLg"))}</div>`);
    else if (row && !on) row.remove();
  }
  function rescue() {
    const draw = () => { const l = live().filter(p => resKind(p)).sort((a, b) => a.km - b.km); return (l.length ? l.map(p => `<div class="i2-rec"><span><b><bdi>${esc(nameOf(p))}</bdi></b> · ${esc(typeName(p))} · ${p.km.toFixed(1)} ${esc(t("km"))}<br>${esc(tx(resKind(p)))}</span><button data-rhex="${esc(p.hex)}">${esc(tx("resShow"))}</button></div>`).join("") : `<p>${esc(tx("resNone"))}</p>`)
      + `<label class="line"><span>${esc(tx("resMark"))}</span><input type="checkbox" class="sw" id="i6-rmark"${marked() ? " checked" : ""}></label>`; };
    const box = M()(tx("resT"), draw(), (e, b, close) => { const h = e.target.closest("[data-rhex]"); if (h) { close(); const p = planes.get(h.dataset.rhex); if (p) { map.panTo([p.lat, p.lon]); pick(p.hex); } } });
    box.addEventListener("change", e => { if (e.target.id === "i6-rmark") { setIS("rescueMark", e.target.checked || undefined); markRescue(); } });
  }

  // ---------- כרטיס לכל סוג (191): נוסעים, מהירות, שנה ראשונה ----------
  // [נוסעים, מהירות שיוט קמ"ש, שנת טיסה ראשונה, צוות]; מספרים מעוגלים לפי היצרנים
  const TC = {
    A319: [140, 830, 1995], A320: [170, 830, 1987], A20N: [180, 830, 2014], A321: [200, 830, 1993], A21N: [200, 830, 2017], BCS3: [140, 830, 2015],
    B737: [140, 840, 1997], B738: [180, 840, 1997], B739: [190, 840, 2000], B38M: [180, 840, 2016], B39M: [190, 840, 2018],
    B752: [200, 850, 1982], B763: [250, 850, 1986], B772: [310, 900, 1994], B77W: [370, 900, 2003], B788: [240, 900, 2009], B789: [290, 900, 2013], B78X: [320, 900, 2017],
    B744: [410, 910, 1988], B748: [410, 910, 2010], A332: [250, 870, 1997], A333: [290, 870, 1992], A339: [290, 870, 2017], A359: [320, 900, 2013], A35K: [360, 900, 2016], A388: [520, 900, 2005],
    E190: [100, 830, 2004], E195: [120, 830, 2004], AT76: [70, 510, 1988], AT72: [70, 510, 1988], DH8D: [78, 660, 1998],
    F16: [0, 900, 1974, 1], F35: [0, 900, 2006, 1], F15: [0, 900, 1972, 2], C130: [0, 540, 1954, 5], C30J: [0, 640, 1996, 3], H60: [0, 280, 1974, 4], AS65: [0, 280, 1975, 2], EC35: [0, 250, 1994, 1]
  };
  function cardHtml(p) {
    const c = TC[p.t]; if (!c) return "";
    const lines = [c[0] ? tx("cardPax", { n: c[0] }) : c[3] ? tx("cardCrew", { n: c[3] }) : "", tx("cardSpd", { n: c[1].toLocaleString("en-US") }), tx("cardYear", { y: c[2] }), p.info?.e ? tx("cardEng", { n: p.info.e }) : ""].filter(Boolean);
    return `<details class="i6-card"><summary>${lab(tx("card"))}</summary><ul>${lines.map(l => `<li>${esc(l)}</li>`).join("")}</ul><p class="hint">${esc(tx("cardNote"))}</p></details>`;
  }
  let cardOpen = false;
  function injectCard() {
    const sh = $("sheet"); if (!sh || sh.hidden || !picked) return;
    const p = planes.get(picked), cur = sh.querySelector(".i6-card");
    if (cur?.dataset.t === p?.t) return;
    if (cur) { cardOpen = cur.open; cur.remove(); }
    if (!p) return;
    const h = cardHtml(p); if (!h) return;
    sh.insertAdjacentHTML("beforeend", h);
    const el = sh.querySelector(".i6-card"); el.dataset.t = p.t; el.open = cardOpen;
    el.addEventListener("toggle", () => { cardOpen = el.open; });
  }
  if ($("sheet")) new MutationObserver(() => injectCard()).observe($("sheet"), { childList: true });

  // ---------- ספירה לאחור (192) ----------
  let cdBox = null, cdTimer = 0;
  function nextOver() { let best = null; for (const p of live()) if (p.motionKnown && p.cpaT > 0 && p.cpaT < 3600 && p.cpaKm <= OVER_KM && (!best || p.cpaT < best.cpaT)) best = p; return best; }
  function countdown() {
    if (cdBox) return;
    cdBox = document.createElement("div"); cdBox.className = "i6-cd"; cdBox.setAttribute("role", "dialog"); cdBox.setAttribute("aria-modal", "true"); cdBox.setAttribute("aria-label", tx("cdT"));
    cdBox.innerHTML = `<p class="i6-cd-h">${esc(tx("cdT"))}${S.me ? "" : `<br><small>${esc(tx("exTlv"))}</small>`}</p><p class="i6-cd-n" role="timer" aria-live="off"></p><p class="i6-cd-w"></p><button class="wide i6-cd-x">${esc(tx("cdClose"))}</button><p class="i6-cd-a" aria-live="polite" style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)"></p>`;
    document.body.appendChild(cdBox);
    const back = document.activeElement;
    // סריקה 6, ממצא 21: Escape ו"חזור" של אנדרואיד (שמשגר Escape על document) סוגרים, ו-Tab נשאר בתוך החלון
    const onKey = e => { if (e.key === "Escape") { e.stopImmediatePropagation(); close(); } else if (e.key === "Tab") { e.preventDefault(); cdBox?.querySelector(".i6-cd-x")?.focus(); } };
    const close = () => { clearInterval(cdTimer); document.removeEventListener("keydown", onKey, true); cdBox?.remove(); cdBox = null; if (back?.isConnected) back.focus(); };
    cdBox.querySelector(".i6-cd-x").addEventListener("click", close);
    document.addEventListener("keydown", onKey, true);
    const tickCd = () => {
      const p = nextOver(), n = cdBox.querySelector(".i6-cd-n"), w = cdBox.querySelector(".i6-cd-w");
      if (!p) { n.textContent = "—"; w.textContent = tx("cdNone"); return; }
      const s = Math.max(0, Math.round(p.cpaT)); n.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
      w.textContent = nameOf(p) + " · " + typeName(p);
      if (s === 60 || s === 10) cdBox.querySelector(".i6-cd-a").textContent = n.textContent + " · " + w.textContent; // קורא מסך שומע בדקה ובעשר שניות
    };
    tickCd(); cdTimer = setInterval(tickCd, 1000);
    cdBox.querySelector(".i6-cd-x").focus();
  }

  // ---------- "מה מעליי עכשיו" בקול (195) ----------
  function sayNow() {
    const l = live().filter(p => p.km <= 30).sort((a, b) => a.km - b.km);
    const sl = S.lang === "en" ? "en" : "he"; // סריקה 6, 29: קול בשפת הטקסט, לא בשפת הקול של ההתראות
    if (!l.length) { sayText((S.me ? "" : tx("sayEx") + " ") + tx("sayNone"), true, false, sl); return; }
    const p = l[0], air = (typeof airline === "function" ? airline(p) : "") || route(p)?.airline || "";
    const parts = [tx(l.length === 1 ? "sayHead1" : "sayHead", { n: l.length }), tx("sayOne", { t: typeName(p), a: air && air !== t("mil") ? (S.lang === "en" ? " of " : " של ") + air : "", d: Math.max(1, Math.round(p.km)), dir: dir(p.bearing), h: p.altM > 0 ? tx("sayAlt", { h: Math.round(p.altM).toLocaleString("en-US") }) : "" })]; // סריקה 6, 29: בלי "גובה 0" כשאין נתון
    const nx = nextOver(); if (nx) parts.push(tx("sayNext", { t: typeName(nx), w: mins(nx.cpaT) }));
    if (!S.me) parts.unshift(tx("sayEx")); // סריקה 6, 91: בלי מיקום לא מדברים כאילו זה "מעליך"
    sayText(parts.join(" "), true, false, sl);
  }

  // ---------- הגדרות: שעון חכם (188) וצפייה לילית (189) ----------
  // סריקה 6, ממצא 25: המחלקה night על html (הסגנון ב-dark.css, ו-app.js מדליק אותה כבר בטעינה, לפני המפה),
  // יחד עם מצב כהה. נכבית לבד כשהשמש זורחת אחרי שהודלקה בלילה (או 12 שעות אחרי שהודלקה ביום).
  const sunUp = t => S.me && typeof window.sunAlt === "function" ? window.sunAlt(S.me[0], S.me[1], t) > 0 : null;
  function applyNight() {
    const on = IS().night, at = typeof on === "number" ? on : 0, now = Date.now();
    if (on && sunUp(now) && (!sunUp(at) || now - at > 12 * 3600000)) { setIS("night", undefined); const c = $("i6-night"); if (c) c.checked = false; }
    const h = document.documentElement.classList, n = !!IS().night;
    if (h.contains("night") !== n) { h.toggle("night", n); if (window.skyIdeas5?.applyTheme) window.skyIdeas5.applyTheme(); else if (n) h.add("dark"); }
  }
  function buildSettings() {
    const lines = [["watch", "watchHint", "quiet"], ["night", "nightHint", "colorByType"]];
    for (const [k, h, after] of lines) {
      if ($("i6-" + k)) continue;
      const anchor = $(after)?.closest(".line"); if (!anchor) continue;
      anchor.insertAdjacentHTML("beforebegin", `<label class="line"><span data-i6="${k}">${lab(tx(k))}</span><input type="checkbox" class="sw" id="i6-${k}"${IS()[k] ? " checked" : ""}></label><p class="hint" data-i6="${h}">${esc(tx(h))}</p>`);
      $("i6-" + k).addEventListener("change", e => { setIS(k, e.target.checked ? (k === "night" ? Date.now() : true) : undefined); if (k === "watch") pushSync(true); else applyNight(); });
    }
  }

  // ---------- כפתורים ----------
  const ACT = { guess, grp: () => group(), mom: momentsView, res: rescue, heat: heatmap, week: weekly, cd: countdown, say: sayNow };
  function buildButtons() {
    const row = $("i2-row");
    if (!row || row.querySelector("[data-i6]")) return;
    row.insertAdjacentHTML("beforeend", Object.keys(ACT).map(k => `<button data-i6="${k}"${k === "say" ? "" : ' aria-haspopup="dialog"'}>${lab(tx(k))}</button>`).join(""));
    row.addEventListener("click", e => { const b = e.target.closest("[data-i6]"); if (b && ACT[b.dataset.i6]) ACT[b.dataset.i6](); });
  }
  addEventListener("skylang", () => { for (const b of document.querySelectorAll("[data-i6]")) b.innerHTML = b.tagName === "BUTTON" || b.tagName === "SPAN" ? lab(tx(b.dataset.i6)) : esc(tx(b.dataset.i6)); });
  function shortcut() { const run = { say: sayNow, countdown, guess, moments: momentsView }[location.hash.slice(1)]; if (run) { history.replaceState(null, "", "#home"); run(); } }

  const css = document.createElement("style");
  css.textContent = `.i6-map{height:260px;border-radius:16px;overflow:hidden;margin:8px 0;border:1px solid var(--line)}.i6-hlg{display:flex;gap:14px;font-size:var(--fs-2);color:var(--muted)}.i6-hlg i{display:inline-block;width:14px;height:14px;border-radius:3px;margin-inline-end:5px;vertical-align:-2px}
.i6-momrow{display:flex;gap:10px;align-items:center}.i6-momrow span{flex:1}.i6-mom{width:72px;height:72px;flex:none;color:var(--muted)}.i6-momrow button{min-width:48px}
.i6-tbl{width:100%;border-collapse:collapse;font-size:var(--fs-4);margin:8px 0}.i6-tbl th,.i6-tbl td{padding:6px 4px;border-bottom:1px solid var(--line);text-align:center}.i6-tbl th[scope=row]{text-align:start}.i6-tbl tr.me{background:var(--acc-soft);font-weight:700}
.i6-card{margin:10px 0 4px;border:1px solid var(--line);border-radius:14px;padding:8px 12px;background:var(--solid)}.i6-card summary{font-weight:700;min-height:48px;padding:10px 0;box-sizing:border-box;cursor:pointer}.i6-card ul{margin:6px 0;padding-inline-start:20px}
.i6-cd{position:fixed;inset:0;z-index:1700;background:var(--bg);color:var(--ink);display:flex;flex-direction:column;align-items:center;justify-content:center;padding:24px;text-align:center}
.i6-cd-h{font-size:var(--fs-6);font-weight:700;margin:0}.i6-cd-n{font-size:min(30vw,160px);font-weight:800;line-height:1.1;margin:12px 0;font-variant-numeric:tabular-nums}.i6-cd-w{font-size:var(--fs-5);color:var(--muted);min-height:30px}.i6-cd .wide{max-width:320px}
.ac[data-res]::before{box-shadow:0 0 0 3px var(--res),0 0 0 5px var(--on-strong)}.i6-lgring{display:inline-block;width:16px;height:16px;border-radius:50%;box-shadow:inset 0 0 0 3px var(--res);margin-inline-end:8px;vertical-align:middle}

`;
  document.head.appendChild(css);

  buildButtons(); buildSettings(); applyNight(); joinFromLink(); shortcut();
  addEventListener("hashchange", shortcut);
  setInterval(() => { collect(); watchMoments(); markRescue(); groupSync(); applyNight(); }, 60000);
  setInterval(() => { if (!document.hidden) { watchMoments(); markRescue(); } }, 5000);
  setTimeout(() => { collect(); weeklyNote(); groupSync(); }, 5000);
  // 2.46: ideas7.js נטען מכאן ולא מ-app.js, כדי לא להגדיל את הטעינה הראשונה
  if (typeof loadJs === "function") setTimeout(() => loadJs("ideas7.js").catch(() => {}), 300);
  window.skyIdeas6 = { leave, collect, weekStats, weekly, heatmap, watchMoments, moments, guess, group, groupSync, scores, resKind, cardHtml, TC, nextOver, countdown, sayNow, applyNight, buildSettings, TX };
})();
