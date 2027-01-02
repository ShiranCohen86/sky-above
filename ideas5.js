// השמיים מעלינו - שיפורים שנבחרו ב-20.12.2026: סינון ופירוט ברשימת הקרובים (161, 177), חיפוש והסברים בהגדרות
// והגדרות קצרות יותר (172, 178), ומצב כהה מלא (176). נטען אחרי usage.js, ולא בפתיחה הראשונה. משתמש בפונקציות של app.js.
(function () {
  if (typeof loadJs === "function") loadJs("cats2.js").catch(() => {}); // סוגי מטוסים נוספים (סריקה 6, 39)
  if (typeof loadJs === "function") setTimeout(() => loadJs("ui8.js").catch(() => {}), 0); // 2.47: הממשק המסודר (גלו, סינון, הגדרות ב-5 מקטעים)
  const TX = {
    he: {
      myFlight: "הטיסה שעקבת אחריה, {f}", myPlane: "המטוס שעקבת אחריו, {f}", fOver: "מעליך ממש עכשיו", fOverIn: "מעליך {when}", fMayIn: "אולי לידך {when}", fNearIn: "{when}, במרחק כ-{d} ק\"מ", fNear: "כ-{d} ק\"מ ממך עכשיו",
      pushOffNote: "ההתראות לטלפון כבויות, אז ההתראה תגיע רק כשהאפליקציה פתוחה. אפשר להפעיל אותן בהגדרות.", all: "הכל", filterLbl: "סינון לפי סוג", srch: "חיפוש בהגדרות", srchPh: "למשל: קול, רדיוס, שקט", srchNone: "לא נמצאה הגדרה כזו.",
      theme: "מראה", themeAuto: "לפי הטלפון", themeLight: "בהיר", themeDark: "כהה",
      hLead: "כמה זמן לפני שהמטוס עובר תקבל התראה.", hNear: "התראה רק על מטוסים שיעברו עד המרחק הזה ממך.",
      hOnly: "מסתיר מהמפה מטוסים מסוגים שלא בחרת להתראות.", hLabels: "מספר הטיסה וחברת התעופה ליד כל מטוס במפה.",
      hQuiet: "בשעות האלה הטלפון שקט, חוץ ממטוס בחירום וטיסה שאתה עוקב אחריה.", hVoiceStyle: "\"מגדל פיקוח\" נשמע כמו קשר רדיו, \"רגיל\" הוא קול פשוט.",
      hTheme: "\"לפי הטלפון\" עובר לכהה כשהטלפון במצב כהה.", fixed: "🎉 תיקנו את מה שכתבת לנו, והתיקון עלה בגרסה {v}. תודה שעזרת!", fixedN: "🎉 תיקנו {n} דברים שכתבת לנו (גרסה {v}). תודה שעזרת!"
    },
    en: {
      myFlight: "The flight you follow, {f}", myPlane: "The plane you follow, {f}", fOver: "right above you now", fOverIn: "over you {when}", fMayIn: "may pass near you {when}", fNearIn: "about {d} km from you {when}", fNear: "about {d} km from you now",
      pushOffNote: "Phone alerts are off, so the alert only comes while the app is open. You can turn them on in settings.", all: "All", filterLbl: "Filter by type", srch: "Search settings", srchPh: "e.g. voice, radius, quiet", srchNone: "No setting matches.",
      theme: "Appearance", themeAuto: "Match phone", themeLight: "Light", themeDark: "Dark",
      hLead: "How long before the plane passes you get the alert.", hNear: "Alerts only for planes that pass within this distance of you.",
      hOnly: "Hides plane types you didn't pick for alerts from the map.", hLabels: "Flight number and airline next to each plane on the map.",
      hQuiet: "During these hours your phone stays quiet, except for planes in an emergency and flights you follow.", hVoiceStyle: "\"Control tower\" sounds like radio talk, \"Normal\" is a plain voice.",
      hTheme: "\"Match phone\" turns dark when your phone is in dark mode.", fixed: "🎉 We fixed what you wrote to us. It's in version {v}. Thanks for helping!", fixedN: "🎉 We fixed {n} things you wrote to us (version {v}). Thanks for helping!"
    }
  };
  const tx = k => (TX[S.lang] || TX.he)[k] ?? k;
  const gname = g => (GROUPS[g] || GROUPS.unknown)[S.lang === "en" ? "en" : "he"];

  // ---------- 161 + 177: סינון מהיר לפי סוג ברשימת הקרובים, שהוא גם הפירוט של המונה ----------
  let typeFilter = "";
  const baseNearest = nearestPlanes;
  let inNear = false; // הסינון רק לרשימת "הכי קרוב", לא למסך הילדים (סריקה 6, ממצא 10)
  nearestPlanes = function () { const l = baseNearest(); return typeFilter && inNear ? l.filter(p => planeGroup(p) === typeFilter) : l; };
  function drawChips() {
    const box = $("near-chips"); if (!box) return;
    const counts = {};
    for (const p of baseNearest()) { const g = planeGroup(p); counts[g] = (counts[g] || 0) + 1; }
    if (typeFilter && !counts[typeFilter]) typeFilter = ""; // הסוג נעלם: חוזרים להכל
    const total = Object.values(counts).reduce((a, b) => a + b, 0);
    const chips = [["", tx("all"), total], ...Object.keys(GROUPS).filter(g => counts[g]).map(g => [g, gname(g), counts[g]])];
    const html = total ? chips.map(([g, n, c]) => `<button class="chip" data-g="${g}" aria-pressed="${typeFilter === g}">${g ? `<span class="gdot" style="--c:${GROUPS[g].color}"></span>` : ""}${esc(n)} <b>${c}</b></button>`).join("") : "";
    if (box.dataset.k !== html) { // הפוקוס נשאר על אותו כפתור אחרי ציור מחדש (סריקה 6, ממצא 27)
      const fg = box.contains(document.activeElement) ? document.activeElement.dataset.g : null;
      box.dataset.k = html; box.innerHTML = html;
      if (fg != null) box.querySelector(`[data-g="${fg}"]`)?.focus();
    }
    box.hidden = !total;
  }
  function buildChips() {
    if ($("near-chips") || !$("nearlist-body")) return;
    $("nearlist-body").insertAdjacentHTML("beforebegin", `<div class="near-chips" id="near-chips" role="group" aria-label="${esc(tx("filterLbl"))}" hidden></div>`);
    $("near-chips").addEventListener("click", e => {
      const b = e.target.closest("[data-g]"); if (!b) return;
      typeFilter = b.dataset.g; drawChips(); drawNearList();
    });
  }
  const baseDrawNear = drawNearList;
  drawNearList = function () { buildChips(); drawChips(); inNear = true; try { baseDrawNear(); } finally { inNear = false; } };

  // ---------- 172: חיפוש בהגדרות, והגדרות קצרות יותר ----------
  function buildSearch() {
    const body = document.querySelector("#settings .setbody");
    if (!body || $("set-search")) return;
    body.insertAdjacentHTML("afterbegin", `<div class="set-search"><label class="sr-only" for="set-search">${esc(tx("srch"))}</label><input id="set-search" type="search" autocomplete="off" aria-label="${esc(tx("srch"))}" placeholder="${esc(tx("srchPh"))}"><p class="hint" id="set-none" role="status" hidden>${esc(tx("srchNone"))}</p></div>`);
    $("set-search").addEventListener("input", filterSettings);
  }
  const norm = s => String(s || "").toLowerCase().replace(/["'״׳]/g, "");
  // החיפוש פותח קבוצות ותת-קבוצות בעצמו, והמשתמש יכול לפתוח/לסגור תוך כדי: שום דבר מזה לא
  // הופך למצב שלו. בתחילת החיפוש מצלמים את מצב הפתיחה, ובניקוי (גם ביציאה מההגדרות,
  // שמנקה וקוראת לכאן) משחזרים אותו בדיוק. ui8 לא שומר setOpen מ-toggle בזמן חיפוש.
  let preSearchOpen = null;
  function filterSettings() {
    const q = norm($("set-search").value.trim()), body = document.querySelector("#settings .setbody");
    if (q && !preSearchOpen) preSearchOpen = [...body.querySelectorAll(":scope > .group, details.sub")].map(el => [el, !!el.open]);
    if (!q && preSearchOpen) { for (const [el, open] of preSearchOpen) el.open = open; preSearchOpen = null; }
    let any = false;
    for (const g of body.querySelectorAll(":scope > .group")) {
      const items = [...g.querySelectorAll(".line, .wide, details.sub, .hint:not(#set-none)")].filter(el => !el.closest(".set-search"));
      let hit = !q || norm(g.querySelector("summary")?.textContent).includes(q);
      const own = [];
      for (const el of items) {
        // סריקה 6, ממצא 28: "רדיוס" מוצא את הגדרת המרחק, ושורה שנמצאה פותחת את כל התת-קבוצות הסגורות שמעליה
        const mine = !!q && (norm(el.textContent + " " + (el.getAttribute("aria-label") || "")).includes(q) || /^(רדיוס|radius|מרחק|distance)/.test(q) && !!el.querySelector?.("#near"));
        const m = !q || hit || mine;
        el.classList.toggle("srch-hide", !!q && !m);
        if (q && m) hit = true;
        if (mine && !el.matches("details.sub")) own.push(el);
      }
      if (q) for (const b of g.querySelectorAll("[aria-describedby]")) { const h = $(b.getAttribute("aria-describedby")); if (h && b.classList.contains("srch-hide") !== h.classList.contains("srch-hide")) for (const x of [b, h]) x.classList.remove("srch-hide"); } // כפתור וההסבר שלו נמצאים יחד
      for (const el of own) for (let d = el.parentElement?.closest("details.sub"); d && g.contains(d); d = d.parentElement?.closest("details.sub")) { d.open = true; d.classList.remove("srch-hide"); }
      if (q) { g.classList.toggle("srch-hide", !hit); if (hit && g.tagName === "DETAILS") g.open = true; }
      else g.classList.remove("srch-hide");
      any = any || hit;
    }
    $("set-none").hidden = !q || any;
    shorten();
  }
  // שעות שקט רק כשהן פעילות, וסגנון הקול רק כשהקול פועל: פחות שורות במסך
  function shorten() {
    const searching = !!$("set-search")?.value.trim();
    for (const id of ["qf", "qt"]) $(id)?.closest(".line")?.classList.toggle("set-off", !S.quiet && !searching);
    for (const el of [$("voice-style")?.closest(".line"), $("voice-sample")]) el?.classList.toggle("set-off", !S.voice && !searching);
  }

  // ---------- 178: הסברים קצרים ליד הגדרות מבלבלות ----------
  function addHints() {
    for (const [id, k] of [["lead", "hLead"], ["near", "hNear"], ["only", "hOnly"], ["labels", "hLabels"], ["quiet", "hQuiet"], ["voice-style", "hVoiceStyle"], ["theme", "hTheme"]]) {
      const line = $(id)?.closest(".line"); if (!line) continue;
      const nx = line.nextElementSibling;
      if (nx?.dataset.h4) { nx.textContent = tx(k); continue; }
      line.insertAdjacentHTML("afterend", `<p class="hint" data-h4="${k}">${esc(tx(k))}</p>`);
    }
  }

  // ---------- 176: מצב כהה מלא ----------
  const THEME = "sky-theme";
  const theme = () => { const v = store.get(THEME, "light"); return ["auto", "light", "dark"].includes(v) ? v : "light"; };
  const mq = window.matchMedia?.("(prefers-color-scheme: dark)") || { matches: false };
  function applyTheme() {
    const dark = theme() === "dark" || theme() === "auto" && mq.matches || document.documentElement.classList.contains("night"); // צפייה לילית מדליקה גם כהה (סריקה 6, 25)
    document.documentElement.classList.toggle("dark", dark);
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#0f172a" : "#f2f7fb");
  }
  mq.addEventListener?.("change", applyTheme);
  function buildTheme() {
    if ($("theme")) return;
    const anchor = $("colorByType")?.closest(".line"); if (!anchor) return;
    anchor.insertAdjacentHTML("beforebegin", `<label class="line"><span id="theme-l"></span><select id="theme"></select></label>`);
    $("theme").addEventListener("change", e => { store.set(THEME, e.target.value); applyTheme(); });
    drawTheme();
  }
  function drawTheme() {
    const sel = $("theme"); if (!sel) return;
    $("theme-l").textContent = tx("theme");
    sel.innerHTML = [["auto", "themeAuto"], ["light", "themeLight"], ["dark", "themeDark"]].map(([v, k]) => `<option value="${v}">${esc(tx(k))}</option>`).join("");
    sel.value = theme();
  }

  // ---------- 175: "תוקן בגרסה X" למי שכתב תגובה ----------
  async function checkFixed() {
    const mine = store.get("sky-myfb", []);
    const open = Array.isArray(mine) ? mine.filter(x => x && typeof x.id === "string" && !x.fixed && Date.now() - (x.at || 0) < 180 * 864e5) : [];
    const last = store.get("sky-myfb-check", 0);
    if (!open.length || DEMO || Date.now() - last < 6 * 3600000) return;
    store.set("sky-myfb-check", Date.now());
    const base = (typeof PUSH_URL === "string" && PUSH_URL ? PUSH_URL : location.origin).replace(/\/$/, "");
    let fixed = null;
    try { const r = await fetch(base + "/feedback/status", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids: open.map(x => x.id) }), signal: AbortSignal.timeout?.(8000) }); fixed = r.ok ? (await r.json()).fixed : null; } catch {}
    const got = fixed && typeof fixed === "object" ? open.filter(x => typeof fixed[x.id] === "string") : [];
    if (!got.length) return;
    const v = got.map(x => fixed[x.id]).reduce((m, x) => !m || versionNewer(String(x), String(m)) ? x : m, ""); // סריקה 6, 30: 2.10 אחרי 2.9
    // סריקה 6, 94: מסומן כ"נראה" רק כשההודעה באמת הוצגה, ולא נדרסת בהודעה אחרת שכבר על המסך
    noteOnce(got.length === 1 ? tx("fixed").replace("{v}", v) : tx("fixedN").replace("{n}", got.length).replace("{v}", v),
      () => store.set("sky-myfb", store.get("sky-myfb", []).map(x => x && fixed[x.id] ? { ...x, fixed: fixed[x.id] } : x)));
  }
  // הודעה חד-פעמית: מחכה שהמקום יתפנה (עד 10 דקות), ורק אז מוצגת ומסומנת
  function noteOnce(text, done, tries = 0) {
    if (typeof note !== "function" || !$("note")) return;
    if ((!$("note").hidden || document.hidden) && tries < 40) { setTimeout(() => noteOnce(text, done, tries + 1), 15000); return; }
    note(text, false, "win"); done?.();
  }
  window.skyNoteOnce = noteOnce;

  // ---------- הועברו מה-shell (תקציב הטעינה הראשונה) ----------
  // צליל ורטט לפי סוג התראה (166); app.js קורא אותם, ועד שהקובץ נטען יש ברירת מחדל
  globalThis.skyHz = { sos: 1320, flight: 990, over: 660, fighter: 520, heli: 440 };
  globalThis.skyVib = { sos: [600, 200, 600, 200, 600], flight: [150, 100, 150, 100, 150], over: [700], fighter: [100, 80, 100, 80, 400], heli: [80, 60, 80, 60, 80, 60, 80], giant: [500, 150, 500], four: [500, 150, 500], wide: [400, 150, 400], mil: [100, 60, 100, 60, 100], cargo: [250, 100, 250, 100, 250], prop: [200, 100, 200], small: [200, 100, 200], low: [120, 80, 500] };
  // השתקת מטוס מההתראה (160): ה-SW שומר במטמון ומודיע לחלון הפתוח
  globalThis.skyMute = globalThis.skyMute || {};
  caches?.open("sky-recent").then(c => c.match("mute")).then(r => r && r.json()).then(m => { if (m) Object.assign(globalThis.skyMute, m, { ...globalThis.skyMute }); }).catch(() => {});
  navigator.serviceWorker?.addEventListener("message", e => { if (e.data?.mute) globalThis.skyMute[e.data.mute] = Date.now() + 864e5; });
  // קישור המנהל רק במכשיר שנכנס לדף המנהל (149)
  if ($("adm")) $("adm").hidden = !store.get("sky-admin-dev", 0);
  // בורר שעות השקט (159)
  for (const [id, k] of [["qf", "quietFrom"], ["qt", "quietTo"]]) {
    const el = $(id); if (!el || el.options.length) continue;
    el.innerHTML = Array.from({ length: 24 }, (_, h) => `<option value="${h}">${String(h).padStart(2, "0")}:00`).join("");
    el.value = S[k]; el.addEventListener("change", e => { S[k] = +e.target.value; save(); pushSync(true); });
  }
  // "מה חדש מאז הביקור הקודם" (174)
  addEventListener("pagehide", () => store.set("sky-last-visit", Date.now()));
  // סריקה 6, ממצא 31: אפליקציה מותקנת נסגרת בלי pagehide, אז שומרים גם כשהיא יורדת לרקע
  document.addEventListener("visibilitychange", () => { if (document.hidden) store.set("sky-last-visit", Date.now()); });

  document.head.appendChild(Object.assign(document.createElement("style"), { textContent:
    ".near-chips{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0 4px}.near-chips .chip{min-height:48px}" +
    ".chip{display:inline-flex;align-items:center;gap:6px;min-height:48px;padding:4px 12px;border-radius:999px;border:1px solid var(--line);background:var(--solid);color:var(--ink);font:inherit;font-size:var(--fs-3)}" +
    ".chip .gdot{width:12px;height:12px}.chip[aria-pressed=true]{background:var(--acc);border-color:var(--acc);color:var(--on-acc)}" +
    "#settings :is(.group,.line,.wide,.hint,.cat,summary,button,input,select,a){scroll-margin-top:calc(132px + var(--st))}" + // לא נעצרים מתחת לשורת החיפוש
    ".set-search{position:sticky;top:calc(64px + var(--st));z-index:1;background:var(--bg);padding:6px 0 4px}" +
    ".set-search input{width:100%;min-height:48px;padding:8px 14px;border:1px solid var(--field-line);border-radius:var(--r-sm);background:var(--solid);color:var(--ink);font:inherit}" +
    ".srch-hide,.set-off{display:none!important}"
  }));

  function setup() { buildSearch(); buildTheme(); addHints(); shorten(); }
  for (const id of ["quiet", "voice"]) $(id)?.addEventListener("change", () => { shorten(); addHints(); });
  addEventListener("skylang", () => { setup(); drawTheme(); addHints(); const s = $("set-search"); if (s) { s.placeholder = tx("srchPh"); s.setAttribute("aria-label", tx("srch")); const lb = document.querySelector('label[for="set-search"]'); if (lb) lb.textContent = tx("srch"); $("set-none").textContent = tx("srchNone"); } $("near-chips")?.setAttribute("aria-label", tx("filterLbl")); if ($("near-chips")) $("near-chips").dataset.k = ""; });
  addEventListener("hashchange", () => { if (location.hash !== "#settings" && $("set-search")?.value) { $("set-search").value = ""; filterSettings(); } });
  // סריקה 6, 85: "נתריע כשהטיסה תגיע" רק כשההתראות לטלפון באמת פעילות; אחרת אומרים שההתראה תגיע רק כשהאפליקציה פתוחה
  const pushOn = () => DEMO || (typeof pushLive !== "undefined" && pushLive);
  if (typeof toggleWatch === "function" && !toggleWatch.__i5) {
    const tw = toggleWatch, tp = togglePlaneWatch;
    toggleWatch = function (p) { const was = isWatched(p); tw(p); if (!was && isWatched(p) && !pushOn()) note(t("watchAdded", { f: flightNorm(p.call) }) + " " + tx("pushOffNote"), false, "win"); };
    togglePlaneWatch = function (p) { const was = hexWatched(p.hex); tp(p); if (!was && hexWatched(p.hex) && !pushOn()) note(t("pwatchAdded", { f: S.watchHex[S.watchHex.length - 1]?.n || "" }) + " " + tx("pushOffNote"), false, "win"); };
    toggleWatch.__i5 = true;
  }
  // SCAN-82: ההתראה המקומית על טיסה או מטוס במעקב אומרת שזה מה שעוקבים אחריו (במצוקה הכותרת הרגילה)
  if (typeof pushNote === "function" && !pushNote.__i5) {
    const pn = pushNote;
    pushNote = function (p, cat, when, soon, g = p, loc = null) {
      const r = pn.call(this, p, cat, when, soon, g, loc);
      if (cat?.id !== "flight" || p.sos) return r;
      const byFlight = matchFlight(p.call, S.flights), d = Math.max(1, Math.round(soon ? g.cpaKm : g.km)), over = (soon && g.lands ? g.cpaKm : d) <= OVER_KM;
      const who = tx(byFlight ? "myFlight" : "myPlane").replace("{f}", byFlight || p.call || p.reg || p.hex.toUpperCase());
      const k = soon ? Math.abs(p.rateNow ?? p.rate ?? 0) > .3 ? "fMayIn" : over ? "fOverIn" : "fNearIn" : over ? "fOver" : "fNear";
      r[0] = dirLine(who + ": " + tx(k).replace("{when}", when).replace("{d}", d));
      return r;
    };
    pushNote.__i5 = true;
  }
  // סריקה 6, 89: בכרטיס ההתראה באפליקציה, טיסה במעקב מופיעה בשם שלה (חברה/מספר) עם הסיבה, כמו בהתראה לטלפון
  if (typeof alertWording === "function" && !alertWording.__i5) {
    const aw = alertWording;
    alertWording = function (p, when, soon, g = p) {
      let h = aw(p, when, soon, g);
      if (p.followed) { const n = label(p); if (n && n !== p.hex.toUpperCase()) h = h.replace(esc(typeName(p)), "<bdi>" + esc(n) + "</bdi>"); h += "<br>" + esc(p.planeWatch && !matchFlight(p.call, S.flights) ? t("followedPlane") : t("followedFlight", { f: p.call || p.followed })); }
      return h;
    };
    alertWording.__i5 = true;
  }
  // רענון, עדכון גרסה או חזרה מעמוד אחר לא מאבדים את המקום: המפה, המטוס הפתוח, הגלילה בהגדרות וטיוטת המשוב.
  // בלשונית הזו בלבד (sessionStorage), חצי שעה, ובלי לכתוב אחרי מחיקת נתונים. קישור להתראה או לשיתוף קודם למקום השמור
  const VIEW = "sky-view", VIEW_MS = 18e5, TAB = "sky-tab", setOpen = () => [...document.querySelectorAll("#settings details[open]")];
  const setKey = d => d.id || d.dataset.u8g2 || d.querySelector("summary")?.textContent || "";
  // מה פתוח מעל המפה, לפי הכפתור שפותח אותו. "עכשיו" ראשון, כי ההתראות נפתחות מעליו
  const opened = () => [[document.body.classList.contains("now-on"), "nav-closest"], [$("discover") && !$("discover").hidden, "nav-disc"], [!$("alerts-sheet").hidden, "nav-alerts"], [!$("nearlist").hidden, "count"]].filter(x => x[0]).map(x => x[1]);
  // הכלי הפתוח, לפי השם שבו נפתח ("skytool"). החלון שלו הוא זה שנוסף אחרי שנפתח, וכשהוא נסגר אין למה לחזור.
  // כלי חדש מבטל את החיפוש של הקודם. מצלמה והקראה לא נפתחות לבד, ו-#wall נשמר בכתובת
  const TOOLBOX = ".modal-backdrop.i2,.tlvboard,#album-sheet,#kids-panel,.i6-cd", shownNow = () => [...document.querySelectorAll(TOOLBOX)].filter(x => x.isConnected && !x.hidden);
  let tool = null, toolN = 0;
  addEventListener("skytool", e => {
    const was = shownNow(), my = ++toolN, look = n => { if (my !== toolN) return; const x = shownNow().find(x => !was.includes(x)); if (x) tool = { id: e.detail, x }; else if (n < 40) setTimeout(look, 150, n + 1); };
    tool = null; if (!/^(i2:camera|i6:say)$/.test(e.detail)) setTimeout(look, 0, 0);
  });
  const toolOn = () => tool && tool.x.isConnected && !tool.x.hidden ? tool.id : document.querySelector(".tlvboard") ? "tlv" : !$("album-sheet").hidden ? "album" : ""; // ללוח ולאלבום יש עוד כפתורים
  function keepView() {
    try {
      if (DEMO || window.skyGone || !localStorage.getItem("sky-settings")) return sessionStorage.removeItem(VIEW);
      // המזהה נמחק עם שאר הנתונים, גם כשהלשונית הזו בעמוד הפרטיות ולא שומעת על המחיקה. בלי מזהה זהה לא משחזרים
      const w = localStorage.getItem(TAB) || Math.random().toString(36).slice(2); localStorage.setItem(TAB, w);
      const c = map.getCenter(), on = location.hash === "#settings", text = $("fb-text")?.value;
      sessionStorage.setItem(VIEW, JSON.stringify({ w, at: Date.now(), c: [c.lat, c.lng], z: map.getZoom(), p: picked || null, tabs: on ? [] : opened(), tool: on ? "" : toolOn(), min: $("sheet").classList.contains("min"),
        ...(on ? { y: scrollY, open: setOpen().map(setKey), q: $("set-search")?.value || "" } : {}), ...(text ? { fb: text } : {}) }));
    } catch {}
  }
  function backView() {
    let v, w; try { v = JSON.parse(sessionStorage.getItem(VIEW) || "null"); sessionStorage.removeItem(VIEW); w = localStorage.getItem(TAB); } catch {}
    if (!v || !w || v.w !== w || !(Date.now() - v.at < VIEW_MS) || !Array.isArray(v.c)) return;
    const fb = $("fb-text"); if (v.fb && fb && !fb.value) { fb.value = v.fb; fb.dispatchEvent(new Event("input")); }
    if (/[?&](focus|demo|f|group)=/.test(location.search)) return;
    // הקובץ נטען מאוחר. אם המפה כבר זזה מהמקום שבו האפליקציה נפתחת, נבחר מטוס או נפתחה רשימה (גם מקיצור דרך), לא נוגעים
    const c = map.getCenter(), o = typeof at0 === "undefined" ? me : at0, home = map.getZoom() === 9 && Math.abs(c.lat - o[0]) < .01 && Math.abs(c.lng - o[1]) < .01; // at0: איפה המפה נפתחה. me כבר יכול להתעדכן מה-GPS
    const set = location.hash === "#settings"; if (!set && (!home || picked || LISTS.some(id => !$(id).hidden) || opened().length)) return;
    const start = Date.now(), late = () => hit || lastAct > start || !!(typeof acted !== "undefined" && acted), did = new Set(); let hit = false, own = false; addEventListener("click", () => { if (!own) hit = true; }, { capture: true }); // קורא מסך שולח רק click
    // קיצור דרך (מרכז הילדים, לוח נתב״ג) נפתח בחלון משלו: לא פותחים כלום מתחתיו. הכתובת כבר התחלפה, אז קוראים את זו שהדף נטען איתה (hash0 ו-acted: app.js)
    const came = typeof hash0 === "undefined" ? "" : hash0.slice(1), short = !!came && !/^(home|settings)$/.test(came);
    // נגיעה של המשתמש, גם לפני שהקובץ הזה נטען, קודמת לשחזור, וכל קבוצה משוחזרת פעם אחת
    if (home && !picked) map.setView(v.c, v.z || 9, { animate: false });
    const settle = n => { // המטוסים וההגדרות מגיעים אחרי הטעינה
      let more = false;
      if (v.p && !picked && !late()) { if (planes.get(v.p)?.km != null) { pick(v.p); $("sheet").classList.toggle("min", !!v.min); map.setView(v.c, v.z || 9, { animate: false }); } else more = true; }
      if (v.tabs?.length && !short && !set && !picked && !v.p && !late()) {
        if (!$("nav-disc") || v.tabs[0] === "nav-closest" && !document.querySelector(".now-p,[data-a]")) more = true; // הקבצים שפותחים אותם עוד נטענים
        else { own = true; for (const id of v.tabs.splice(0)) if (!opened().includes(id)) $(id)?.click(); own = false; }
      }
      // אחרי המסך שמתחתיו. הקובץ של הכלי והמטוסים שהוא מראה עוד נטענים
      if (v.tool && !v.tabs?.length && !short && !set && !late()) {
        own = true; if ((n > 5 || typeof lastDataAt === "undefined" || lastDataAt) && window.skyUi8?.openTool?.(v.tool)) v.tool = ""; else more = true; own = false;
      }
      if (v.y != null && location.hash === "#settings" && !late()) {
        for (const d of document.querySelectorAll("#settings details")) if (!did.has(d)) { did.add(d); d.open = v.open.includes(setKey(d)); }
        const q = $("set-search"); if (q && v.q && q.value !== v.q) { q.value = v.q; filterSettings(); }
        scrollTo(0, v.y); more ||= n < 4;
      }
      if (more && n < 20) setTimeout(settle, 500, n + 1);
    };
    settle(0);
  }
  addEventListener("pagehide", keepView);
  // סריקה 6, 96: כיבוי שנכשל אומר שההתראות עוד עלולות להגיע, ולא "מחיקה"
  if (typeof TXT === "object") { Object.assign(TXT.he, { pushOffFail: "לא הצלחתי לכבות את ההתראות בשרת, אז הן עוד עלולות להגיע. נסה שוב כשיש חיבור." }); Object.assign(TXT.en, { pushOffFail: "Couldn't turn off notifications on the server, so they may still arrive. Try again when you're online." }); }
  // ביקורת P1-SCALE-1: אפליקציה פתוחה בלי שום נגיעה 3 דקות (טאבלט על השולחן, טלוויזיה) שואלת כל 20 שניות ולא כל 8.
  // זה רוב העומס על מכסת הבקשות היומית של השרת. מטוס נבחר נשאר בקצב מלא, ונגיעה ראשונה מושכת מיד
  const IDLE_MS = 180000, IDLE_GAP = 20000;
  let lastAct = Date.now();
  const woke = () => { const was = Date.now() - lastAct > IDLE_MS; lastAct = Date.now(); self.staleS = typeof planes !== "undefined" && !planes.size ? 60 : undefined; if (was && !fails && Date.now() < nextLoadAt) { nextLoadAt = 0; load(); } };
  for (const ev of ["pointerdown", "keydown", "wheel", "touchstart"]) addEventListener(ev, woke, { capture: true, passive: true });
  if (typeof load === "function" && !load.__i5) {
    const ld = load;
    load = async function (force) {
      const r = await ld(force), idle = !fails && !picked && Date.now() - lastAct > IDLE_MS;
      // במנוחה הנתון מגיע כל ~24 שניות ויכול להיות בן 25 שניות מהשרת: הסטטוס לא נצבע "ישן" לפני 60 שניות
      self.staleS = idle ? 60 : typeof planes !== "undefined" && !planes.size ? 60 : undefined; // SCAN-38: שמיים ריקים נשאלים כל 30 שניות
      if (idle) nextLoadAt = Math.max(nextLoadAt, Date.now() + IDLE_GAP);
      if (!fails && typeof planes !== "undefined" && !planes.size) nextLoadAt = Math.max(nextLoadAt, Date.now() + 3e4);
      return r;
    };
    load.__i5 = true;
  }
  // ביקורת P2-UX-1: Escape סוגר את ההגדרות (הסייר: 17 פעמים ב-11 ריצות Escape לא סגר אותן). נרשם על window בשלב הלכידה,
  // לפני כל מאזין אחר, ועוצר את האירוע: אחרת השרשרת של app.js הייתה גם מבטלת את המטוס הנבחר שמתחת להגדרות.
  // חלון מעל ההגדרות (ideas2/ideas3/ideas6, משוב, פתיחה) נסגר קודם, וחיפוש עם טקסט מתנקה קודם
  addEventListener("keydown", e => {
    if (e.key !== "Escape" || $("settings").hidden || location.hash !== "#settings") return;
    // נראה = יש לו מלבן על המסך: חלון בתוך הורה עם hidden (כמו כרטיס המשוב) לא נחשב פתוח
    const seen = el => !!el && el.getClientRects().length > 0;
    if ([...document.querySelectorAll('[aria-modal="true"],.modal-backdrop,.i2-cam,.gb-class,.i6-cd,.skyptr,.tlvboard,#kids-panel,.kid,#search-panel')].some(seen)) return;
    if (["feedback-modal", "welcome", "whatsnew"].some(id => seen($(id)))) return;
    // התראה שמצלצלת מעל ההגדרות (SOS) נסגרת קודם, בשרשרת של app.js
    if ([...($("alerts")?.children || [])].some(seen)) return;
    const sr = $("set-search"); if (sr && sr.value && document.activeElement === sr) return;
    e.stopImmediatePropagation();
    if (typeof closeLists === "function") closeLists();
    location.hash = "#home"; $("nav-settings")?.focus();
  }, true);
  applyTheme(); setup(); setTimeout(checkFixed, 4000);
  window.skyIdeas5 = { checkFixed, drawChips, filterSettings, shorten, applyTheme, theme, setFilter: g => { typeFilter = g; } };
  backView();
})();
