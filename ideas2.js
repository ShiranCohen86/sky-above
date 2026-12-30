// השמיים מעלינו - רעיונות שנבחרו ב-19.12.2026 (סבב שני): מה רועש עכשיו, שיאי השמיים, אוספים מהשדה,
// קיצורים מהאייקון, מצב מצלמה, אתגר יומי לילדים, ומי ימריא מעליי. טיסות מיוחדות הן קטגוריה ב-cats.js.
// נטען אחרי ideas.js, ולא בפתיחה הראשונה. משתמש בפונקציות ובמשתנים של app.js.
(function () {
  const TX = {
    he: {
      noise: "מה רועש עכשיו?", noiseIs: "כנראה זה {n}: {d} ק\"מ ממך, בגובה {a} מ'", noiseNone: "אין כרגע מטוס קרוב מספיק כדי שתשמע אותו.",
      needLoc: "צריך את המיקום שלך בשביל זה. אפשר להפעיל אותו בהגדרות.",
      more: "עוד בשמיים", records: "🏆 השיאים שלי", pickup: "🛬 אוספים מהשדה", camera: "📷 מצב מצלמה", challenge: "🏅 האתגר של היום", departs: "🛫 מי ימריא מעליי",
      close: "סגירה",
      recTitle: "🏆 השיאים שלי השבוע", recHint: "נספרים מטוסים שעברו עד 10 ק\"מ ממך כשהאפליקציה פתוחה. מתחיל מחדש בכל יום שני.",
      recHigh: "🏔️ הכי גבוה", recFast: "🚀 הכי מהיר", recBig: "🐋 הכי גדול", recNone: "עוד אין שיא השבוע", recLast: "בשבוע שעבר: {h}, {f}, {b}",
      m: "{v} מ'", kmh: "{v} קמ\"ש",
      pkTitle: "🛬 אוספים מהשדה", pkHint: "מספר הטיסה שנוחתת בנתב\"ג, למשל LY316.", pkSave: "לעקוב", pkRemove: "להפסיק לעקוב", pkPh: "מספר טיסה",
      pkBad: "זה לא נראה כמו מספר טיסה. נסה למשל LY316.", pkLoading: "בודק בלוח של נתב\"ג…", pkFail: "לא הצלחתי לקרוא את הלוח של נתב\"ג. אנסה שוב בעוד כמה דקות.",
      pkNotYet: "הטיסה עוד לא מופיעה בלוח הנחיתות (הוא מראה עד 6 שעות קדימה). אמשיך לבדוק.",
      pkRow: "{f} מ{c}", pkTimes: "מתוכננת {s} · מעודכנת {e}", pkTerm: "טרמינל {t}",
      pkPush: "תקבל פוש כחצי שעה לפני הנחיתה וכשהיא נוחתת, גם כשהאפליקציה סגורה.", pkNoPush: "כדי לקבל התראה גם כשהאפליקציה סגורה, צריך להפעיל התראות לטלפון בהגדרות.",
      pkLanded: "✅ {f} נחתה", st: { LANDED: "נחתה", "ON TIME": "בזמן", EARLY: "מקדימה", FINAL: "שעה סופית", "NOT FINAL": "שעה משוערת", DELAYED: "מתעכבת", CANCELED: "בוטלה", CANCELLED: "בוטלה", DIVERTED: "הוסטה לשדה אחר" },
      camHint: "כוונו את הטלפון לשמיים. השמות מופיעים ליד המטוסים.", camNo: "לא קיבלתי גישה למצלמה, אז מוצגים רק השמות. אפשר לאשר מצלמה בהגדרות הדפדפן.",
      camSensor: "אין בטלפון חיישן כיוון זמין, אז אי אפשר להצמיד שמות לשמיים.", camOff: "{n} מטוסים קרובים מחוץ לתמונה. סובבו את הטלפון לאט.",
      chTitle: "🏅 האתגר של היום", chFind: "מצאו: {x}", chDone: "✅ מצאתם! {n}", chBadges: "{n} תגים עד עכשיו", chHint: "נחשב כשמטוס כזה נמצא עד 25 ק\"מ ממכם כשהאפליקציה פתוחה. אתגר חדש בכל יום.",
      chWin: "🏅 כל הכבוד! מצאתם {x}: {n}",
      dpTitle: "🛫 מי ימריא מעליי", dpHint: "הערכה לפי הכיוון מנתב\"ג ליעד. המסלול בפועל תלוי בבקרת הטיסה ובמסלול הפעיל.",
      dpNow: "עכשיו בדרך: {n}, יעבור כ-{d} ק\"מ ממך בעוד {m} דק'", dpRow: "{t} · {f} ל{c}: כ-{d} ק\"מ ממך", dpNone: "בשעה הקרובה לא נראה שהמראה מנתב\"ג תעבור קרוב אליך.",
      dpLoading: "בודק את ההמראות של השעה הקרובה…", dpFail: "לא הצלחתי לקרוא את לוח ההמראות. אפשר לנסות שוב בעוד כמה דקות.", dpFar: "הבית שלך רחוק מנתב\"ג, אז המראות עוברות כבר גבוה מאוד מעליך.",
      newHint: "חדש בלשונית \"הכי קרוב\": מי ימריא מעליי, אוספים מהשדה, מצלמה, שיאים ואתגר יומי. כפתור הרמקול על המפה מראה מה רועש.",
      pkBar: "🛬 {f} · {t} · {s}", pkBarLanded: "✅ {f} נחתה · {t}",
      share: "📤 לשתף את האפליקציה", shareText: "התראה לפני שמטוס עובר מעליך", shareCopied: "הקישור הועתק. אפשר להדביק אותו בכל מקום.",
      dxRec: "🏆 השבוע: הכי גבוה {h}, הכי מהיר {f}", dxDone: "🏅 מצאתם היום את האתגר: {x}", dxTodo: "🏅 האתגר של היום עוד מחכה: {x}",
      camCal: "🎯 לכייל", camCalPick: "נגעו בשם של מטוס שאתם רואים, ואז במקום שבו הוא באמת נמצא בתמונה.", camCalWhere: "עכשיו נגעו במקום שבו {n} באמת נמצא.", camCalDone: "כויל. השמות יושבים עכשיו במקום.", camCalReset: "איפוס כיול", camCalStop: "ביטול", camCalCancel: "הכיול בוטל. הכיול השמור נשאר.", camCalCleared: "הכיול אופס.", camCalBad: "הסטייה גדולה מדי, אז לא שמרנו אותה — כנראה נגעתם במטוס אחר. הכיול הקודם נשאר.", camDist: "{k} ק\"מ · {a} מ'"
    },
    en: {
      noise: "What's that noise?", noiseIs: "Probably {n}: {d} km from you, {a} m up", noiseNone: "No plane is close enough to hear right now.",
      needLoc: "This needs your location. You can turn it on in Settings.",
      more: "More in the sky", records: "🏆 My records", pickup: "🛬 Airport pickup", camera: "📷 Camera mode", challenge: "🏅 Today's challenge", departs: "🛫 Who takes off over me",
      close: "Close",
      recTitle: "🏆 My records this week", recHint: "Counts planes that passed within 10 km of you while the app was open. Starts over every Monday.",
      recHigh: "🏔️ Highest", recFast: "🚀 Fastest", recBig: "🐋 Biggest", recNone: "No record yet this week", recLast: "Last week: {h}, {f}, {b}",
      m: "{v} m", kmh: "{v} km/h",
      pkTitle: "🛬 Airport pickup", pkHint: "The flight number landing at Ben Gurion, for example LY316.", pkSave: "Follow", pkRemove: "Stop following", pkPh: "Flight number",
      pkBad: "That doesn't look like a flight number. Try for example LY316.", pkLoading: "Checking the Ben Gurion board…", pkFail: "I couldn't read the Ben Gurion board. I'll try again in a few minutes.",
      pkNotYet: "The flight isn't on the arrivals board yet (it shows up to 6 hours ahead). I'll keep checking.",
      pkRow: "{f} from {c}", pkTimes: "Scheduled {s} · Updated {e}", pkTerm: "Terminal {t}",
      pkPush: "You'll get a notification about half an hour before landing and when it lands, even with the app closed.", pkNoPush: "To get alerts with the app closed, turn on phone notifications in Settings.",
      pkLanded: "✅ {f} has landed", st: { LANDED: "Landed", "ON TIME": "On time", EARLY: "Early", FINAL: "Final time", "NOT FINAL": "Estimated", DELAYED: "Delayed", CANCELED: "Cancelled", CANCELLED: "Cancelled", DIVERTED: "Diverted" },
      camHint: "Point the phone at the sky. Names show up next to the planes.", camNo: "I didn't get camera access, so only the names show. You can allow the camera in the browser settings.",
      camSensor: "This phone has no direction sensor available, so names can't be placed in the sky.", camOff: "{n} nearby planes are outside the picture. Turn the phone slowly.",
      chTitle: "🏅 Today's challenge", chFind: "Find: {x}", chDone: "✅ Found it! {n}", chBadges: "{n} badges so far", chHint: "Counts when such a plane is within 25 km while the app is open. A new challenge every day.",
      chWin: "🏅 Well done! You found {x}: {n}",
      dpTitle: "🛫 Who takes off over me", dpHint: "An estimate from the direction between Ben Gurion and the destination. The real path depends on air traffic control and the runway in use.",
      dpNow: "On its way now: {n}, will pass about {d} km from you in {m} min", dpRow: "{t} · {f} to {c}: about {d} km from you", dpNone: "No departure from Ben Gurion in the next hour seems to pass close to you.",
      dpLoading: "Checking the next hour's departures…", dpFail: "I couldn't read the departures board. Try again in a few minutes.", dpFar: "Your home is far from Ben Gurion, so departures are already very high over you.",
      newHint: "New in the Closest tab: who takes off over me, airport pickup, camera, records and a daily challenge. The speaker button on the map shows what's making noise.",
      pkBar: "🛬 {f} · {t} · {s}", pkBarLanded: "✅ {f} has landed · {t}",
      share: "📤 Share the app", shareText: "An alert before a plane passes over you", shareCopied: "Link copied. You can paste it anywhere.",
      dxRec: "🏆 This week: highest {h}, fastest {f}", dxDone: "🏅 Today's challenge found: {x}", dxTodo: "🏅 Today's challenge is still waiting: {x}",
      camCal: "🎯 Calibrate", camCalPick: "Tap the name of a plane you can see, then tap where it really is in the picture.", camCalWhere: "Now tap where {n} really is.", camCalDone: "Calibrated. The names now sit in place.", camCalReset: "Reset calibration", camCalStop: "Cancel", camCalCancel: "Calibration cancelled. The saved one is kept.", camCalCleared: "Calibration reset.", camCalBad: "That deviation is too large, so we didn't save it — you probably tapped a different plane. Your previous calibration stays.", camDist: "{k} km · {a} m"
    }
  };
  const L = () => TX[S.lang] || TX.he;
  const tx = (k, v = {}) => String(L()[k] ?? k).replace(/\{(\w+)\}/g, (_, x) => v[x] ?? "");
  const IS = () => { const o = store.get("sky-ideas", {}); return o && typeof o === "object" ? o : {}; };
  const setIS = (k, v) => { const o = { ...IS() }; if (v === undefined) delete o[k]; else o[k] = v; store.set("sky-ideas", o); };
  const R = Math.PI / 180, TLV = [32.0114, 34.8867], API = () => (typeof API_URL === "string" ? API_URL : "").replace(/\/$/, "");
  const kmBetween = (a, b) => { const dLa = (b[0] - a[0]) * R, dLo = (b[1] - a[1]) * R, h = Math.sin(dLa / 2) ** 2 + Math.cos(a[0] * R) * Math.cos(b[0] * R) * Math.sin(dLo / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h)); };
  const bearing = (a, b) => { const y = Math.sin((b[1] - a[1]) * R) * Math.cos(b[0] * R), x = Math.cos(a[0] * R) * Math.sin(b[0] * R) - Math.sin(a[0] * R) * Math.cos(b[0] * R) * Math.cos((b[1] - a[1]) * R); return (Math.atan2(y, x) / R + 360) % 360; };
  const nameOf = p => (typeof label === "function" ? label(p) : p.call || p.hex) || "";
  const typeOf = p => (typeof typeName === "function" && p.info ? typeName(p) : p.t) || "";
  const fmt = n => Math.round(n).toLocaleString(S.lang === "en" ? "en-US" : "he-IL");
  const live = () => [...planes.values()].filter(p => !p.stale);

  // ---------- חלון כללי ----------
  const stack = [], inertN = new Map(); // refcount: חלון מקונן לא משחרר את הרקע של החלון שמתחתיו
  function modal(title, body, onClick) {
    const back = document.activeElement, box = document.createElement("div");
    box.className = "modal-backdrop i2"; box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true");
    const id = "i2h" + Date.now(); box.setAttribute("aria-labelledby", id);
    box.innerHTML = `<div class="modal-card"><h2 id="${id}">${esc(title)}</h2><div class="i2-body">${body}</div><button class="i2-x wide">${esc(tx("close"))}</button></div>`;
    const bg = [...document.body.children].filter(el => el !== box); // רקע אינרטי בזמן חלון, משוחזר בסגירה
    let closed = false;
    const close = () => { if (closed) return; closed = true; box.remove();
      const i = stack.indexOf(close); if (i >= 0) stack.splice(i, 1);
      bg.forEach(el => { const r = inertN.get(el); if (!r) return;
        if (--r.n > 0) return; inertN.delete(el); el.inert = r.was; }); // משוחזר למצב שלפני החלון הראשון
      box.onClose?.(); if (back?.isConnected && !back.closest("[hidden]")) back.focus(); else $("count")?.focus(); };
    box.addEventListener("click", e => { if (e.target === box || e.target.closest(".i2-x")) return close(); onClick?.(e, box, close); });
    document.body.appendChild(box); stack.push(close);
    bg.forEach(el => { const r = inertN.get(el) || { n: 0, was: !!el.inert }; r.n++; inertN.set(el, r); el.inert = true; });
    // הפוקוס על הכותרת ולא על שדה, כדי שהמקלדת לא תקפוץ מיד, וקורא מסך מתחיל מהכותרת
    const h = box.querySelector("h2"); h.tabIndex = -1; h.focus();
    // אחרי שמירה או מחיקה שמוחקות את הכפתור שהיה בפוקוס, הפוקוס חוזר לחלון ולא הולך לאיבוד
    box.addEventListener("click", () => setTimeout(() => { if (box.isConnected && !box.contains(document.activeElement)) h.focus(); }, 0));
    return box;
  }
  document.addEventListener("keydown", e => { if (e.key === "Escape" && stack.length) { e.stopImmediatePropagation(); stack[stack.length - 1](); } }, true);

  // ---------- 1. מה רועש עכשיו? ----------
  const LOUD = { giant: 5, wide: 4, fighter: 6, narrow: 3, heli: 3, biz: 2, prop: 1.5, small: 1 };
  function loudest(list) {
    let best = null, bs = 0;
    for (const p of list) {
      if (p.altM == null || !(p.km >= 0)) continue;
      const d = Math.hypot(p.km, Math.max(0, p.altM) / 1000);
      if (d > 12) continue;
      const s = (LOUD[p.info?.c] || 2) / Math.max(d, 0.3) ** 2;
      if (s > bs) { bs = s; best = { p, d }; }
    }
    return best;
  }
  function noise() {
    if (!S.me && !DEMO) { note(tx("needLoc"), false, "explain"); return; }
    const b = loudest(live());
    if (!b) { note(tx("noiseNone"), false, "explain"); return; }
    pick(b.p.hex);
    note(tx("noiseIs", { n: nameOf(b.p), d: b.d.toFixed(1), a: fmt(b.p.altM) }), false, "explain");
  }

  // ---------- 2. שיאי השמיים שלי ----------
  const SIZE = { giant: 6, wide: 5, narrow: 3, fighter: 2.5, biz: 2, prop: 1.5, heli: 1.2, small: 1 };
  const sizeOf = p => (SIZE[p.info?.c] || 0) + (p.info?.e >= 4 ? 0.5 : 0);
  const weekOf = (d = new Date()) => { const m = new Date(d.getFullYear(), d.getMonth(), d.getDate() - (d.getDay() + 6) % 7); return `${m.getFullYear()}-${m.getMonth() + 1}-${m.getDate()}`; };
  function recs() {
    const r = store.get("sky-records", null), w = weekOf();
    const ok = r && typeof r === "object" && r.cur && typeof r.cur === "object";
    if (ok && r.week === w) return r;
    return { week: w, cur: {}, last: ok ? r.cur : (r?.last || {}) };
  }
  function scanRecords(list = live()) {
    if (DEMO || !S.me) return;
    const r = recs(); let dirty = !store.get("sky-records", null) || store.get("sky-records").week !== r.week;
    for (const p of list) {
      if (!(p.km <= 10)) continue;
      const cand = { high: p.altM, fast: p.gsKnown === false ? null : p.kmh, big: sizeOf(p) };
      for (const k of ["high", "fast", "big"]) {
        const v = cand[k];
        if (!Number.isFinite(v) || v <= 0 || (r.cur[k] && r.cur[k].v >= v)) continue;
        r.cur[k] = { v: Math.round(v * 10) / 10, n: nameOf(p), t: typeOf(p), at: Date.now() }; dirty = true;
      }
    }
    if (dirty) store.set("sky-records", r);
  }
  const recVal = (k, x) => !x ? tx("recNone") : `${x.n}${x.t && x.t !== x.n ? " · " + x.t : ""}${k === "high" ? " · " + tx("m", { v: fmt(x.v) }) : k === "fast" ? " · " + tx("kmh", { v: fmt(x.v) }) : ""}`;
  function recordsHtml() {
    const r = recs(), rows = [["high", "recHigh"], ["fast", "recFast"], ["big", "recBig"]];
    const last = r.last && (r.last.high || r.last.fast || r.last.big) ? `<p class="hint">${esc(tx("recLast", { h: r.last.high?.n || "-", f: r.last.fast?.n || "-", b: r.last.big?.n || "-" }))}</p>` : "";
    return rows.map(([k, l]) => `<div class="i2-rec"><b>${esc(tx(l))}</b><span><bdi>${esc(recVal(k, r.cur[k]))}</bdi></span></div>`).join("") + `<p class="hint">${esc(tx("recHint"))}</p>` + last;
  }
  const records = () => modal(tx("recTitle"), recordsHtml());

  // ---------- 3. אוספים מהשדה ----------
  // "YYYY-MM-DDTHH:MM" בשעון ישראל -> ms
  const ilParts = ms => Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jerusalem", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(ms).map(x => [x.type, x.value]));
  const ilStr = ms => { const p = ilParts(ms); return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`; };
  const ilMs = (v, now = Date.now()) => { const m0 = now - now % 60000; return Date.parse(v + ":00Z") - (Date.parse(ilStr(m0) + ":00Z") - m0); };
  const boards = {};
  async function board(dir) {
    const c = boards[dir];
    if (c && Date.now() - c.at < 120000) return c.rows;
    const r = await fetch(`${API()}/tlv?dir=${dir}`, { signal: AbortSignal.timeout(10000) });
    if (!r.ok) throw new Error("board " + r.status);
    const rows = (await r.json())?.flights;
    if (!Array.isArray(rows)) throw new Error("board");
    boards[dir] = { at: Date.now(), rows };
    return rows;
  }
  const pickupNow = () => { const p = IS().pickup; return p && typeof p.f === "string" && Number.isFinite(p.at) && Date.now() - p.at < 30 * 3600000 ? p : null; };
  const findRow = (rows, f) => rows.find(r => r && [r.flight, ...(Array.isArray(r.also) ? r.also : [])].some(x => matchFlight(x, [f])));
  const stName = r => { const en = String(r.status?.en || "").toUpperCase(); return L().st[en] || (S.lang === "en" ? r.status?.en : r.status?.he) || ""; };
  const pushOn = () => typeof Notification !== "undefined" && Notification.permission === "granted" && !S.pushOff;
  function pickupHtml() {
    const p = pickupNow();
    return `<p class="hint">${esc(tx("pkHint"))}</p><form class="flight-form i2-pk"><input class="i2-pk-in" maxlength="8" autocomplete="off" value="${esc(p?.f || "")}" placeholder="${esc(tx("pkPh"))}" aria-label="${esc(tx("pkPh"))}"><button type="submit">${esc(tx("pkSave"))}</button></form>`
      + `<div class="i2-pk-st" role="status"></div>` + (p ? `<button class="wide i2-pk-rm">${esc(tx("pkRemove"))}</button>` : "")
      + `<p class="hint">${esc(tx(pushOn() ? "pkPush" : "pkNoPush"))}</p>`;
  }
  async function drawPickup(box) {
    const st = box.querySelector(".i2-pk-st"), p = pickupNow(); if (!st || !p) return;
    st.textContent = tx("pkLoading");
    try {
      const row = findRow(await board("A"), p.f);
      if (!row) { st.textContent = tx("pkNotYet"); return; }
      const city = S.lang === "en" ? row.city?.en : row.city?.he || row.city?.en;
      st.innerHTML = `<div class="i2-rec"><b><bdi>${esc(tx("pkRow", { f: row.flight, c: city || "" }))}</bdi></b><span>${esc(tx("pkTimes", { s: String(row.sched).slice(11, 16), e: String(row.est).slice(11, 16) }))}</span>`
        + `<span>${esc(stName(row))}${row.terminal ? " · " + esc(tx("pkTerm", { t: row.terminal })) : ""}</span>`
        + ((e => e ? `<span>${esc(e.line)}</span>` : "")(window.skyIdeas7?.etaFor?.(p.f))) + `</div>`; // 2.46: זמן נחיתה לפי המיקום החי
    } catch { st.textContent = tx("pkFail"); }
  }
  function pickup() {
    const box = modal(tx("pkTitle"), pickupHtml(), (e, b, close) => {
      if (e.target.closest(".i2-pk-rm")) { setIS("pickup", undefined); setIS("pickupSeen", undefined); pushSync(true); close(); }
    });
    box.addEventListener("submit", e => {
      e.preventDefault();
      const f = flightNorm(box.querySelector(".i2-pk-in")?.value);
      if (!/^[A-Z0-9]{3,8}$/.test(f) || !/\d/.test(f)) { box.querySelector(".i2-pk-st").textContent = tx("pkBad"); return; }
      setIS("pickup", { f, at: Date.now() }); setIS("pickupSeen", undefined); pushSync(true);
      box.querySelector(".i2-body").innerHTML = pickupHtml();
      drawPickup(box);
    });
    drawPickup(box);
  }
  // התראת המראה מלוח נתב"ג (169): הלוח שולח את הטיסה, כאן נשמרת ונשלחת לשרת
  addEventListener("skytakeoff", e => {
    const f = flightNorm(e.detail?.f || "");
    setIS("takeoff", /^[A-Z0-9]{3,8}$/.test(f) && /\d/.test(f) ? { f, at: Date.now() } : undefined);
    if (typeof pushSync === "function") pushSync(true);
  });
  // "להתריע כשהיא נוחתת" מלוח הנחיתות (סריקה 6, 93): אותה התראת "אוספים מהשדה"
  addEventListener("skypickup", e => {
    const f = flightNorm(e.detail?.f || "");
    setIS("pickup", /^[A-Z0-9]{3,8}$/.test(f) && /\d/.test(f) ? { f, at: Date.now() } : undefined);
    if (typeof pushSync === "function") pushSync(true);
    if (typeof drawPkBar === "function") drawPkBar();
  });
  // כשהאפליקציה פתוחה: הודעה קצרה כשהטיסה נחתה (הפוש מהשרת מכסה את הזמן שהיא סגורה)
  let pkCheck = 0, pkRow = null, pkKey = "";
  async function watchPickup() {
    const p = pickupNow();
    if (!p) { if (IS().pickup) setIS("pickup", undefined); pkRow = null; drawPkBar(); return; }
    if (pkKey !== p.f + p.at) { pkKey = p.f + p.at; pkRow = null; pkCheck = 0; }
    if (Date.now() - pkCheck >= 180000) {
      pkCheck = Date.now();
      try {
        const row = findRow(await board("A"), p.f);
        if (row) pkRow = row;
        if (row && /LANDED/i.test(row.status?.en || "") && IS().pickupSeen !== p.f + p.at) { setIS("pickupSeen", p.f + p.at); note(tx("pkLanded", { f: row.flight }), false, "win"); }
      } catch {}
    }
    drawPkBar();
  }
  // פס קטן על המפה עם הטיסה שאוספים: שעה וסטטוס, ונגיעה פותחת את החלון. נעלם שעה אחרי הנחיתה
  function drawPkBar() {
    const p = pickupNow(), r = pkRow, landed = r && /LANDED/i.test(r.status?.en || "");
    const show = p && r && !(landed && Date.now() - ilMs(r.est) > 3600000);
    let bar = $("i2-pkbar");
    if (!show) { bar?.remove(); return; }
    if (!bar) {
      $("main")?.insertAdjacentHTML("beforeend", '<button id="i2-pkbar" class="i2-pkbar"></button>');
      bar = $("i2-pkbar"); if (!bar) return;
      bar.addEventListener("click", pickup);
    }
    const txt = landed ? tx("pkBarLanded", { f: r.flight, t: String(r.est).slice(11, 16) }) : tx("pkBar", { f: r.flight, t: String(r.est).slice(11, 16), s: stName(r) });
    if (bar.textContent !== txt) bar.textContent = txt;
  }

  // ---------- 5. מצב מצלמה ----------
  const norm = d => ((d % 360) + 540) % 360 - 180;
  async function camera() {
    if (!S.me && !DEMO) { note(tx("needLoc"), false, "explain"); return; }
    const box = document.createElement("div");
    box.className = "i2-cam"; box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.setAttribute("aria-label", tx("camera"));
    box.innerHTML = `<video playsinline muted autoplay></video><div class="i2-cam-l" aria-hidden="true"></div><p class="i2-cam-h" aria-live="polite">${esc(tx("camHint"))}</p><div class="i2-cam-b"><button class="i2-cam-cal">${esc(tx("camCal"))}</button><button class="i2-cam-x">${esc(tx("close"))}</button></div>`;
    document.body.appendChild(box);
    const video = box.querySelector("video"), layer = box.querySelector(".i2-cam-l"), hint = box.querySelector(".i2-cam-h");
    const HF = 55, tH = Math.tan(HF / 2 * R); // שדה הראייה האופקי של מצלמה אחורית בטלפון לאורך
    let stream = null, heading = null, pitch = 0, raf = 0, last = 0, got = false, cal = 0, sel = null, msgUntil = 0;
    const aimed = new Set();
    // תקרה 60° כמו בכיול המצפן: ערך שמור פגום לא מסובב את המצלמה
    const off = () => { const o = IS().camOff; if (!o || !Number.isFinite(o.h) || !Number.isFinite(o.p)) return { h: 0, p: 0 };
      const h = norm(o.h); return { h: Math.abs(h) > 60 ? 0 : h, p: Math.max(-60, Math.min(60, o.p)) }; };
    const say = (t, ms = 4000) => { hint.textContent = t; msgUntil = Date.now() + ms; };
    const evName = "ondeviceorientationabsolute" in window ? "deviceorientationabsolute" : "deviceorientation";
    const back = document.activeElement;
    const close = () => { cancelAnimationFrame(raf); stream?.getTracks().forEach(t => t.stop()); removeEventListener(evName, onOri); box.remove(); stack.splice(stack.indexOf(close), 1); if (back?.isConnected && !back.closest("[hidden]")) back.focus(); else $("count")?.focus(); }; // X/Escape במצלמה מחזירים פוקוס לכפתור שפתח
    stack.push(close);
    box.querySelector(".i2-cam-x").addEventListener("click", close);
    // כיול: נוגעים בשם של מטוס, ואז במקום שבו הוא באמת נראה. ההפרש נשמר למצפן ולהטיה
    box.querySelector(".i2-cam-cal").addEventListener("click", e => {
      e.stopPropagation();
      // באמצע כיול הכפתור מבטל רק את הכיול הנוכחי; הכיול השמור נמחק רק בכפתור "לאפס" כשלא מכיילים
      if (cal) { cal = 0; sel = null; say(tx("camCalCancel")); e.currentTarget.textContent = off().h || off().p ? tx("camCalReset") : tx("camCal"); return; }
      if (off().h || off().p) { if (e.currentTarget.textContent === tx("camCalReset")) { setIS("camOff", undefined); say(tx("camCalCleared")); e.currentTarget.textContent = tx("camCal"); return; } }
      cal = 1; sel = null; say(tx("camCalPick"), 15000); e.currentTarget.textContent = tx("camCalStop");
    });
    box.addEventListener("click", e => {
      if (!cal || e.target.closest(".i2-cam-b")) return;
      const tag = e.target.closest(".i2-tag");
      if (tag) { sel = planes.get(tag.dataset.hex) || null; if (sel) say(tx("camCalWhere", { n: nameOf(sel) }), 15000); return; }
      if (!sel || heading == null) return;
      const W = box.clientWidth, H = box.clientHeight, tV = tH * H / W, r = box.getBoundingClientRect();
      const ax = Math.atan((e.clientX - r.left - W / 2) / (W / 2) * tH) / R, ay = Math.atan((H / 2 - (e.clientY - r.top)) / (H / 2) * tV) / R;
      const el = Math.atan2(sel.altM, sel.km * 1000) / R;
      // השמות מצוירים לפי heading+o.h; מחפשים את התיקון שמביא את המטוס לנקודה שנגעו בה
      const nh = norm(sel.bearing - ax - heading), np = el - ay - pitch;
      cal = 0; sel = null;
      if (Math.abs(nh) > 60 || Math.abs(np) > 60) { say(tx("camCalBad"), 8000); box.querySelector(".i2-cam-cal").textContent = off().h || off().p ? tx("camCalReset") : tx("camCal"); return; } // כנראה מטוס אחר: לא דורסים
      setIS("camOff", { h: nh, p: np });
      say(tx("camCalDone")); box.querySelector(".i2-cam-cal").textContent = tx("camCalReset");
    });
    box.querySelector(".i2-cam-x").focus();
    // באייפון בקשת המצפן חייבת לצאת עוד בתוך הלחיצה, לפני שמחכים למצלמה (ממצא 88)
    const oriPerm = typeof DeviceOrientationEvent !== "undefined" && typeof DeviceOrientationEvent.requestPermission === "function" ? DeviceOrientationEvent.requestPermission().catch(() => {}) : null;
    try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false }); video.srcObject = stream; }
    catch { hint.textContent = tx("camNo"); }
    // נסגר בזמן שחיכינו לאישור הרשאה: המצלמה נכבית ולא נשארת דולקת ברקע (ממצא 85), ולא נרשם מאזין מצפן (ממצא 93)
    if (!box.isConnected) { stream?.getTracks().forEach(t => t.stop()); return; }
    await oriPerm;
    if (!box.isConnected) return;
    function onOri(e) {
      let h = null;
      if (typeof e.webkitCompassHeading === "number") h = e.webkitCompassHeading; // iOS: מעלות מהצפון
      else if (e.absolute && typeof e.alpha === "number") h = (360 - e.alpha) % 360;
      if (h == null) return;
      got = true;
      const so = screen.orientation && typeof screen.orientation.angle === "number" ? screen.orientation.angle : 0;
      heading = (h + so) % 360;
      if (typeof e.beta === "number") pitch = e.beta - 90; // גב הטלפון מכוון beta-90 מעלות מעל האופק
    }
    addEventListener(evName, onOri);
    const sensorCheck = () => { if (!box.isConnected || got) return; if (cal || Date.now() < msgUntil) { setTimeout(sensorCheck, 1000); return; } hint.textContent = tx("camSensor"); }; // "אין חיישן" לא דורס רמז כיול באמצע כיול
    setTimeout(sensorCheck, 2500);
    const frame = ts => {
      raf = requestAnimationFrame(frame);
      if (ts - last < 100 || heading == null) return;
      last = ts;
      const W = box.clientWidth, H = box.clientHeight, tV = tH * H / W, o = off(), hd = heading + o.h, pt = pitch + o.p;
      let out = 0, html = "";
      const near = live().filter(p => p.altM > 0 && p.km > 0 && p.km <= 50).sort((a, b) => a.km - b.km).slice(0, 12);
      for (const p of near) {
        const el = Math.atan2(p.altM, p.km * 1000) / R, da = norm(p.bearing - hd), de = el - pt;
        if (Math.abs(da) > 80 || Math.abs(de) > 80) { out++; continue; }
        const x = W / 2 + Math.tan(da * R) / tH * W / 2, y = H / 2 - Math.tan(de * R) / tV * H / 2;
        if (x < 0 || x > W || y < 0 || y > H) { out++; continue; }
        // רטט קצר כשהמטוס במרכז המסך (173), פעם אחת לכל מטוס עד שהוא יוצא מהמרכז
        const mid = Math.abs(x - W / 2) < W * .12 && Math.abs(y - H / 2) < H * .15;
        if (mid && !aimed.has(p.hex)) { aimed.add(p.hex); try { navigator.vibrate?.(90); } catch {} } else if (Math.abs(x - W / 2) > W * .2 || Math.abs(y - H / 2) > H * .25) aimed.delete(p.hex); // נדרך רק כשיצא בבירור מהמרכז (סריקה 6, 32)
        html += `<span class="i2-tag${sel && sel.hex === p.hex ? " sel" : ""}" data-hex="${esc(p.hex)}" style="left:${x.toFixed(0)}px;top:${y.toFixed(0)}px"><b>✈️ <bdi>${esc(nameOf(p))}</bdi></b><small>${esc(tx("camDist", { k: p.km.toFixed(1), a: fmt(p.altM) }))}</small></span>`;
      }
      if (layer.dataset.k !== html) { layer.dataset.k = html; layer.innerHTML = html; }
      if (got && Date.now() > msgUntil) hint.textContent = out && !html ? tx("camOff", { n: out }) : tx("camHint");
    };
    raf = requestAnimationFrame(frame);
  }

  // ---------- 6. אתגר יומי לילדים ----------
  const CH = [
    { he: "מטוס עם 4 מנועים", en: "a plane with 4 engines", t: p => p.info?.e >= 4 },
    { he: "מסוק", en: "a helicopter", t: p => p.info?.c === "heli" },
    { he: "מטוס מטען", en: "a cargo plane", t: p => !!p.cats?.includes("cargo") },
    { he: "מטוס שנוחת", en: "a plane that's landing", t: p => phaseOf(p) === "land" },
    { he: "מטוס שממריא", en: "a plane taking off", t: p => phaseOf(p) === "up" },
    { he: "מטוס עם מדחפים", en: "a propeller plane", t: p => !!p.info?.prop },
    { he: "מטוס בגובה של יותר מ-11 ק\"מ", en: "a plane higher than 11 km", t: p => p.altM > 11000 },
    { he: "מטוס ענק או רחב גוף", en: "a big wide-body plane", t: p => p.info?.c === "wide" || p.info?.c === "giant" },
    { he: "מטוס של חברה מחו\"ל", en: "a plane from a foreign airline", t: p => !!AIRLINES_EN[p.pre] && !ISRAELI.has(p.pre) },
    { he: "מטוס של חברה ישראלית", en: "a plane from an Israeli airline", t: p => !!p.cats?.includes("il") },
    { he: "מטוס קטן", en: "a small plane", t: p => p.info?.c === "small" }
  ];
  const localDay = (ms = Date.now()) => Math.floor((ms - new Date(ms).getTimezoneOffset() * 60000) / 86400000);
  const today = (ms = Date.now()) => CH[localDay(ms) % CH.length];
  const chState = () => { const s = store.get("sky-ch", null), d = localDay(); return s && typeof s === "object" && Number.isFinite(s.n) ? (s.day === d ? s : { day: d, done: false, n: s.n }) : { day: d, done: false, n: 0 }; };
  const chName = c => S.lang === "en" ? c.en : c.he;
  function checkChallenge(list = live()) {
    if (DEMO || !S.me) return;
    const s = chState(); if (s.done) return;
    const c = today(), p = list.find(x => x.km <= 25 && c.t(x));
    if (!p) { if (store.get("sky-ch", null)?.day !== s.day) store.set("sky-ch", s); return; }
    store.set("sky-ch", { day: s.day, done: true, by: nameOf(p), n: s.n + 1 });
    note(tx("chWin", { x: chName(c), n: nameOf(p) }), false, "win");
  }
  window.challengeHtml = () => {
    const s = chState(), c = today();
    return `<div class="i2-ch"><b>${esc(tx("chTitle"))}</b><span>${esc(tx("chFind", { x: chName(c) }))}</span><small>${esc(s.done ? tx("chDone", { n: s.by || "" }) : "")}${s.done ? " · " : ""}${esc(tx("chBadges", { n: s.n }))}</small></div>`;
  };
  const challenge = () => modal(tx("chTitle"), challengeHtml() + `<p class="hint">${esc(tx("chHint"))}</p>`);

  // ---------- 8. מי ימריא מעליי ----------
  // מרחק הבית מהקו הגדול בין נתב"ג ליעד, ורק בקטע הראשון (עד 250 ק"מ מהשדה)
  function passKm(home, dest) {
    const d13 = kmBetween(TLV, home) / 6371, t13 = bearing(TLV, home) * R, t12 = bearing(TLV, dest) * R;
    const xt = Math.asin(Math.sin(d13) * Math.sin(t13 - t12)), at = Math.acos(Math.cos(d13) / Math.cos(xt)) * (Math.cos(t13 - t12) < 0 ? -1 : 1);
    const atKm = at * 6371;
    return atKm < 0 || atKm > 250 ? null : Math.abs(xt * 6371);
  }
  const icaoCall = f => { const m = /^([A-Z][0-9]|[0-9][A-Z]|[A-Z]{2})(\d{1,4}[A-Z]?)$/.exec(f); const ic = m && window.IATA_ICAO?.[m[1]]; return ic ? [].concat(ic)[0] + m[2] : f; };
  const routes = new Map();
  async function routeOf(f) {
    if (!routes.has(f)) routes.set(f, fetch(`${API()}/route?call=${encodeURIComponent(icaoCall(f))}`, { signal: AbortSignal.timeout(8000) }).then(r => r.ok ? r.json() : null).then(j => j?.route || null).catch(() => null));
    return routes.get(f);
  }
  function nowOver(list = live()) {
    return list.filter(p => phaseOf(p) === "up" && p.motionKnown && p.cpaT > 0 && p.cpaT <= 1200 && p.cpaKm <= 15 && kmBetween(TLV, [p.lat, p.lon]) <= 60)
      .sort((a, b) => a.cpaT - b.cpaT).slice(0, 3);
  }
  // רק מה שעוד לא המריא: הסטטוס בלוח מתעדכן פעם ב-15 דקות, ולכן גם טיסה שהשעה שלה עברה וטיסה שהמטוס שלה כבר באוויר יורדות
  function stillToGo(rows, now = Date.now(), list = live()) {
    const nums = r => [r.flight, ...(Array.isArray(r.also) ? r.also : [])];
    return rows.filter(r => r && !/CANCEL|DEPARTED/i.test(r.status?.en || "") && ilMs(r.est, now) >= now - 60000 && ilMs(r.est, now) <= now + 3600000
      && !list.some(p => p.call && phaseOf(p) === "up" && nums(r).some(x => matchFlight(p.call, [x]))));
  }
  async function departures() {
    if (!S.me && !DEMO) { note(tx("needLoc"), false, "explain"); return; }
    const box = modal(tx("dpTitle"), `<div class="i2-dp" role="status">${esc(tx("dpLoading"))}</div><p class="hint">${esc(tx("dpHint"))}</p>`);
    const out = box.querySelector(".i2-dp"), home = S.me || me;
    const nowLines = nowOver().map(p => `<p class="i2-rec"><b>${esc(tx("dpNow", { n: nameOf(p), d: p.cpaKm.toFixed(0), m: Math.max(1, Math.round(p.cpaT / 60)) }))}</b></p>`);
    if (kmBetween(TLV, home) > 120) { out.innerHTML = nowLines.join("") + `<p>${esc(tx("dpFar"))}</p>`; return; }
    let rows;
    try { rows = await board("D"); } catch { out.innerHTML = nowLines.join("") + `<p>${esc(tx("dpFail"))}</p>`; return; }
    const now = Date.now();
    const soon = stillToGo(rows, now).slice(0, 12);
    const found = [];
    await Promise.all(soon.map(async r => {
      const rt = await routeOf(r.flight), to = rt?.to;
      if (!Number.isFinite(to?.lat) || !Number.isFinite(to?.lon)) return;
      const d = passKm(home, [to.lat, to.lon]);
      if (d != null && d <= 25) found.push({ r, d });
    }));
    if (!box.isConnected) return;
    found.sort((a, b) => a.r.est < b.r.est ? -1 : 1);
    const lines = found.map(({ r, d }) => `<p class="i2-rec"><bdi>${esc(tx("dpRow", { t: String(r.est).slice(11, 16), f: r.unsure ? [r.flight, ...r.also].join(" / ") : r.flight, c: S.lang === "en" ? r.city?.en : r.city?.he || r.city?.en, d: Math.max(1, Math.round(d)) }))}</bdi></p>`);
    out.innerHTML = nowLines.join("") + (lines.join("") || (nowLines.length ? "" : `<p>${esc(tx("dpNone"))}</p>`));
  }

  // ---------- כפתורים: שורה אחת במסך "הכי קרוב" (רשימת המטוסים נשארת למעלה), וכפתור רמקול על המפה ----------
  // האמוג'י בתחילת הכפתור מוסתר מקורא המסך, שיקרא רק את המילים
  const lab = s => esc(s).replace(/^(\p{Extended_Pictographic}\uFE0F?)\s*/u, '<span aria-hidden="true">$1</span> ');
  function relabel() {
    for (const b of document.querySelectorAll("[data-i2]")) b.innerHTML = lab(tx(b.dataset.i2));
    if ($("i2-h")) $("i2-h").textContent = tx("more"); // סריקה 6, 66: כותרת גלויה, והשורה נשברת לכמה שורות במקום גלילה נסתרת
    const nb = $("noise-btn"); if (nb) { nb.setAttribute("aria-label", tx("noise")); nb.title = tx("noise"); }
    const sh = $("i2-share"); if (sh) sh.textContent = tx("share"); // "לשתף את האפליקציה" בשפה החדשה (ממצא 89)
  }
  if (typeof addEventListener === "function") addEventListener("skylang", relabel);
  function buildButtons() {
    const tlv = $("tlv-open"), alb = $("album-open2");
    if (tlv && !$("i2-row")) {
      ($("nearlist-body") || tlv).insertAdjacentHTML($("nearlist-body") ? "afterend" : "beforebegin", `<h3 class="i2-h" id="i2-h">${esc(tx("more"))}</h3><div id="i2-row" class="i2-row" role="group" aria-labelledby="i2-h"></div>`); // כלים אחרי הרשימה, לא מחסן לפניה
      const row = $("i2-row");
      for (const b of [tlv, alb]) if (b) { b.classList.remove("wide"); row.appendChild(b); } // אותם כפתורים, רק במקום אחר
      row.insertAdjacentHTML("beforeend", ["departs", "pickup", "camera", "records", "challenge"].map(k => `<button data-i2="${k}" aria-haspopup="dialog">${lab(tx(k))}</button>`).join(""));
      row.addEventListener("click", e => { const b = e.target.closest("[data-i2]"); if (b) ACT[b.dataset.i2](); });
    }
    const loc = $("locate");
    if (loc && !$("noise-btn")) {
      loc.insertAdjacentHTML("afterend", `<button class="fab i2-noise" id="noise-btn" aria-label="${esc(tx("noise"))}" title="${esc(tx("noise"))}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4Z"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/></svg></button>`);
      $("noise-btn").addEventListener("click", noise);
    }
    // לשתף את האפליקציה: בהגדרות, ליד הקישור לפרטיות
    const priv = document.querySelector('a[href="privacy.html"]')?.closest("p");
    if (priv && !$("i2-share")) {
      priv.insertAdjacentHTML("beforebegin", `<button class="wide" id="i2-share">${esc(tx("share"))}</button>`);
      $("i2-share").addEventListener("click", shareApp);
    }
  }
  const APP_LINK = "https://sky-above.shiranc86.workers.dev/";
  async function shareApp() {
    const data = { title: S.lang === "en" ? "Sky Above" : "השמיים מעלינו", text: tx("shareText"), url: APP_LINK };
    try { if (navigator.share) { await navigator.share(data); return; } } catch (e) { if (e?.name === "AbortError") return; }
    try { await navigator.clipboard.writeText(APP_LINK); note(tx("shareCopied"), false, "win"); } catch { note(APP_LINK, false, "explain"); }
  }
  // "חדש!" על "הכי קרוב": בוטל ב-2.47 (תיקון 22, שיפור 19). בלי נקודה אדומה ובלי הודעת קידום,
  // גם לא למשתמש חדש. רמז אחד לכל היותר ביום מגיע מ-ui8.js
  const NEWK = "sky-new2160";
  function newHint() { if (!DEMO && !store.get(NEWK, 0)) store.set(NEWK, 1); }
  // סיכום הערב בשרת: שורת שיאים ושורת אתגר, נשלחות עם הסנכרון כשהן משתנות (לכל היותר פעם ב-15 דקות)
  const dayStr = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  function dxNow() {
    const r = recs().cur, s0 = chState(), c = today();
    const rec = r.high || r.fast ? tx("dxRec", { h: r.high ? `${r.high.n} (${tx("m", { v: fmt(r.high.v) })})` : "-", f: r.fast ? `${r.fast.n} (${tx("kmh", { v: fmt(r.fast.v) })})` : "-" }) : "";
    return { day: dayStr(), r: rec.slice(0, 120), c: tx(s0.done ? "dxDone" : "dxTodo", { x: chName(c) }).slice(0, 120) };
  }
  let dxAt = 0;
  function syncDx() {
    if (DEMO || !IS().digest) return;
    const d = dxNow(), cur = IS().dx;
    if (cur && cur.day === d.day && cur.r === d.r && cur.c === d.c) return;
    if (Date.now() - dxAt < 900000 && cur && cur.day === d.day) return;
    dxAt = Date.now(); setIS("dx", d); pushSync(true);
  }

  const ACT = { departs: departures, pickup, camera, records, challenge, noise };

  // ---------- 4. קיצורים מהאייקון (manifest shortcuts): ./#noise, ./#near, ./#tlv, ./#kid ----------
  function shortcut() {
    const h = location.hash.slice(1);
    const run = { noise, near: () => openList("nearlist"), tlv: () => $("tlv-open")?.click(), kid: () => window.skyIdeas?.openKid(), camera, pickup, departs: departures }[h];
    if (!run) return;
    history.replaceState(null, "", "#home");
    run();
  }

  const css = document.createElement("style");
  css.textContent = `.i2-row{display:flex;flex-wrap:wrap;gap:8px;margin:4px 0 2px;padding:2px 0 6px}.i2-h{margin:12px 0 0;font-size:var(--fs-4);font-weight:800}.i2-row button{flex:none;white-space:nowrap;min-height:48px;border-radius:999px;font-weight:700;padding:0 14px}
#nav-closest.i2-new{position:relative}#nav-closest.i2-new::after{content:"";position:absolute;top:6px;inset-inline-end:calc(50% - 20px);width:10px;height:10px;border-radius:50%;background:var(--rec);border:2px solid var(--panel)}
.i2-pkbar{position:absolute;z-index:1001;left:50%;transform:translateX(-50%);bottom:calc(84px + var(--sb));max-width:90%;min-height:48px;border-radius:999px;background:var(--panel);box-shadow:var(--shadow);font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
body:has(.sheet:not([hidden])) .i2-pkbar{display:none}
body:has(.sheet.min:not([hidden])) .note{bottom:calc(88px + var(--sb))}
.i2-noise svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}
.i2 .i2-rec{display:flex;flex-direction:column;gap:2px;background:var(--bg);border:1px solid var(--line);border-radius:14px;padding:10px 12px;margin:8px 0}.i2 .i2-rec b{font-size:var(--fs-4)}
.i2-ch{display:flex;flex-direction:column;gap:4px;background:var(--solid);border:2px dashed var(--line);border-radius:20px;padding:12px 14px}.i2-ch b{font-size:var(--fs-5)}.i2-ch span{font-size:var(--fs-5);font-weight:800}.i2-ch small{color:var(--muted);font-size:var(--fs-4)}
.i2-cam{position:fixed;inset:0;z-index:1600;background:black;color:var(--on-strong);overflow:hidden}.i2-cam video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.i2-cam-l{position:absolute;inset:0;pointer-events:none}.i2-tag{pointer-events:auto;position:absolute;transform:translate(-50%,-50%);display:flex;flex-direction:column;align-items:center;background:var(--ov-72);border:1px solid var(--wall-line);border-radius:12px;padding:4px 8px;white-space:nowrap}.i2-tag small{opacity:.85}
.i2-cam-h{position:absolute;inset-inline:16px;top:calc(16px + var(--st));margin:0;text-align:center;font-weight:700;background:var(--ov-60);border-radius:12px;padding:8px}
.i2-tag.sel{border-color:var(--sel);box-shadow:0 0 0 3px var(--sel)}
.i2-cam-b{position:absolute;left:0;right:0;bottom:calc(20px + var(--sb));display:flex;justify-content:center;gap:10px}.i2-cam-b button{min-height:52px;min-width:130px;border-radius:26px;font-size:var(--fs-4);font-weight:800}`;
  document.head.appendChild(css);

  buildButtons();
  shortcut();
  addEventListener("hashchange", shortcut);
  newHint();
  setInterval(() => { if (document.hidden) return; const l = live(); scanRecords(l); checkChallenge(l); watchPickup(); syncDx(); }, 3000);
  window.skyIdeas2 = { modal, noise, loudest, records, recordsHtml, scanRecords, recs, weekOf, pickup, camera, challenge, checkChallenge, today, CH, departures, passKm, icaoCall, ilMs, nowOver, stillToGo };
})();
