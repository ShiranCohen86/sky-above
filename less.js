// MKT-33: פחות כלים על המסך. now.js טוען את הקובץ עם העיצוב החדש. שום נתון שמור לא משתנה ולא נמחק,
// והגדרה שהוסתרה נשארת גלויה למי שהיא דלוקה אצלו, כדי שתמיד אפשר יהיה לכבות אותה.
(function () {
  if (typeof window === "undefined" || window.skyLess) return;
  // כלים שיוצאים מ"האוסף שלי": הוסרו, הוסתרו, או נמצאים עכשיו במקום אחר (מסך "עכשיו", לוח נתב"ג, האלבום, שיתוף, מרכז הילדים)
  const OUT = new Set(["mom", "guess", "sky7", "heat", "link", "grp", "wall", "camera", "spots", "busy", "res", "cd", "say", "challenge", "sky4", "departs", "pickup", "day", "records", "week"]);
  // SCAN-107 (החלטת הבעלים, 1.1.2027): להשקה רק מה שסביב ההתראה. הכלים כאן כבויים, ומחזירים אותם אחד אחד לפי שימוש: מוחקים מהרשימה. הנתונים נשמרים
  const LATER = new Set(["album", "year", "noise", "replay", "iss"]);
  // כלי שנכנס לתוך כלי אחר: כפתור בתוך החלון שלו. לוח שמיים ויום הטיסה כבויים (SCAN-107). האלבום נפתח רק ממרכז הילדים, בלי "השיאים שלי"
  const INSIDE = { tlv: ["i2:departs"], "i3:my": ["i2:pickup"] };
  // מי שכבר בקבוצת חברים רואה אותה: משם יוצאים ממנה
  function items(ITEMS, inGroup) {
    for (let i = ITEMS.length - 1; i >= 0; i--) if ((OUT.has(ITEMS[i][0]) || LATER.has(ITEMS[i][0])) && !(inGroup && ITEMS[i][0] === "grp")) ITEMS.splice(i, 1);
    for (const it of ITEMS) { if (it[1] === "labs") it[1] = "special"; if (it[0] === "noise") it[2] = "i7:noise"; if (it[0] === "go") it[1] = "special"; }
  }
  // 13 סוגים הפכו לחמש קבוצות. כל סוג נמצא בקבוצה אחת בדיוק, ושאר התנאים תחת "מתקדם"
  const GROUPS = [["mil", ["fighter", "mil"]], ["heli", ["heli"]], ["big", ["giant", "wide", "four", "cargo"]], ["pax", ["narrow", "il", "prop"]], ["small", ["small", "biz"]]];
  const TOP = ["over", "sos"], MORE = ["special", "rare", "low", "land", "up"];
  const groupState = (on, ids) => { const n = ids.filter(i => on.includes(i)).length; return !n ? "off" : n === ids.length ? "on" : "part"; };
  const groupWant = (on, ids) => groupState(on, ids) !== "on";
  const groupSet = (on, ids, want) => want ? [...new Set([...on, ...ids])] : on.filter(x => !ids.includes(x));
  // SCAN-F: הסיכום נבנה מאותם מתגים שרואים: שורות למעלה, קבוצות, ומה שתחת "מתקדם". קבוצה חלקית כתובה עם מה שדלוק בה
  const summaryOf = (on, name, group) => [...TOP, ...MORE, ...GROUPS.flatMap(g => g[1])].every(i => on.includes(i)) ? group("all") : [...TOP.filter(i => on.includes(i)).map(name),
    ...GROUPS.map(([k, ids]) => { const st = groupState(on, ids); return st === "off" ? "" : st === "on" ? group(k) : `${group(k)} (${group("only")} ${ids.filter(i => on.includes(i)).map(name).join(", ")})`; }),
    ...MORE.filter(i => on.includes(i)).map(name)].filter(Boolean).join(", ");
  const noteOk = (kind, acted, waiting) => kind !== "win" || acted || waiting;
  window.skyLess = { noteOk, items, GROUPS, TOP, MORE, INSIDE, OUT, LATER, summaryOf, groupState, groupSet, groupWant };
  if (typeof document === "undefined" || !document.getElementById?.("nav-closest")) return;

  const TX = {
    he: { atPick: "מוצג המקום שבחרת. לחיצה נוספת תעבור למיקום מה-GPS.", noGps: "לא קיבלנו מיקום מה-GPS. נשארים במקום שבחרת.", fActive: "סינון פעיל", noneShown: "אין מטוסים מהסוגים שבחרת. לבחור סוגים", g_mil: "צבאיים", g_heli: "מסוקים", g_big: "גדולים וענקים", g_pax: "מטוסי נוסעים", g_small: "קטנים ומנהלים", d_mil: "מטוסי קרב ומטוסים צבאיים", d_big: "רחבי גוף, ג'מבו, 4 מנועים ומטען", d_pax: "כולל חברות ישראליות ומטוסי מדחף", d_small: "מטוסים קטנים ומטוסי מנהלים",
      part: "רק: {x}", s_only: "רק", line: "הקו המנוקד במפה: כיוון הטיסה ב-5 הדקות הבאות, לא היעד", s_all: "כל הסוגים", s_over: "מעליי", s_sos: "חירום", s_special: "מיוחדים", s_rare: "נדירים", s_low: "נמוכים", s_land: "נוחתים", s_up: "ממריאים", open: "לבחור מה בתוך {x}", types: "סוגי מטוסים", adv: "מתקדם", advH: "רדיוס, תנאים נוספים ובדיקת התראות", filter: "סינון", only: "רק הסוגים שלי", up: "עולה", down: "יורד", more: "עוד כאן" },
    en: { atPick: "Showing the place you chose. Tap again to use your GPS location.", noGps: "No GPS location. Staying on the place you chose.", fActive: "a filter is on", noneShown: "No planes of your types right now. Choose types", g_mil: "Military", g_heli: "Helicopters", g_big: "Large and giant", g_pax: "Airliners", g_small: "Small and business", d_mil: "Fighter jets and military aircraft", d_big: "Wide-body, jumbo, 4 engines and cargo", d_pax: "Including Israeli airlines and propeller planes", d_small: "Small planes and business jets",
      part: "Only: {x}", s_only: "only", line: "Dotted line on the map: where it is heading in the next 5 minutes, not its destination", s_all: "All types", s_over: "Overhead", s_sos: "Emergency", s_special: "Special", s_rare: "Rare", s_low: "Low", s_land: "Landing", s_up: "Taking off", open: "Choose what is in {x}", types: "Plane types", adv: "Advanced", advH: "Distance, more conditions and alert checks", filter: "Filter", only: "Only my types", up: "climbing", down: "descending", more: "Also here" }
  };
  window.skyLess.TX = TX;
  const tx = k => TX[S.lang][k] ?? k, safe = f => function () { try { return f.apply(this, arguments); } catch (e) { if (window.skyUi8Debug) console.error(e); } };
  const css = document.createElement("style");
  css.textContent = `
html.sky3 .less3,html.sky3 #sheet :is(.follow,.u8-solo-b,.ics,.trailkey,.sdet .tags,.stats>div[title]),html.sky3 #layers [data-lx=legend],html.sky3 #gb-kid-btn,html.sky3 #gb-class-btn,html.sky3 #gb-voice-now{display:none!important}
html.sky3 .sheet-btns{grid-template-columns:repeat(auto-fit,minmax(120px,1fr))}
html.sky3 .sheet-btns button.watch:not([hidden]){order:-1;grid-column:1/-1;background:var(--sky);color:var(--on-sky)}
html.sky3:not(.less-ct) .ac:not(.sel,.sos){--c:var(--yellow)!important}
/* חירום: סימן קבוע שלא תלוי בצבע או בהבהוב (SCAN-73) */
.ac.sos::after,.sos-mk{content:"!";content:"!" / "";display:grid;place-items:center;width:18px;height:18px;border-radius:50%;background:var(--sos);color:var(--on-strong);border:2px solid var(--on-strong);font:800 var(--fs-1)/1 var(--f-head);box-sizing:content-box}
.ac.sos::after{position:absolute;left:-26px;top:-26px;z-index:1;pointer-events:none}.ac.sos.lab-left::after{left:auto;right:-26px}
.ac.sos:not(.sel) .cs{border-inline-start-color:var(--sos)!important}.ac.sos.lab-left:not(.sel) .cs{border-inline-start-color:var(--line)!important;border-inline-end-color:var(--sos)!important}html.dark .ac.sos:not(.sel) svg :is(path,.eng){stroke:var(--on-strong)}
.sos-mk{display:inline-grid;margin-inline-end:6px;vertical-align:middle}
.near-row .sos-w{font-size:inherit;color:var(--sos-tx)}
html.sky3 .u8-chips:not(.open){display:none}
html.sky3 button.less-f.less-f{grid-column:1/-1;justify-self:start;min-height:48px;padding:0 16px;border-radius:var(--rad-full);background:var(--paper);border:0;box-shadow:var(--shadow);font:600 var(--fs-3)/1 var(--f-head);color:var(--text)}
html.sky3 .less-f[aria-expanded=true]{background:var(--sky);color:var(--on-sky)}
.less-f+.less-f{margin-inline-start:0}
html.sky3 :is(.hud.top-start,.hud.top-end,.areanote,#layers,.legend){margin-top:var(--alerth,0px)}
html.sky3 :is(#layers,.legend){max-height:calc(100dvh - var(--navh) - var(--st) - 24px - var(--alerth,0px))}
@media(orientation:landscape) and (max-height:480px){html.sky3 :is(.hud.top-end,#layers,.legend){margin-top:0;max-height:calc(100dvh - var(--navh) - var(--st) - 80px)}html.sky3 body:has(#alerts>*+*) .hud.top-start>p:not(.sr-only){display:none}}
html.sky3 body:has(#note[data-kind=explain]:not([hidden]) #loc-btn) #inactive{display:none}
html.sky3 #less-f.less-on::after{content:"";display:inline-block;width:10px;height:10px;margin-inline-start:8px;border-radius:var(--rad-full);background:currentColor}
html.sky3 button#less-none.less-f{max-width:calc(100vw - 24px);white-space:normal;text-align:start;line-height:1.3}
.less-in{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0}.less-in button{flex:1 1 140px}
html.sky3 #settings label:has(>input.sw)::after{content:"כבוי";content:"כבוי" / "";order:1;margin-inline-start:auto;flex:none;font-size:var(--fs-2);color:var(--muted)}
html.sky3 #settings label>input.sw{order:2}
html.sky3 #settings label:has(>input.sw:checked)::after{content:"דולק";content:"דולק" / ""}
html.sky3 #settings label:has(>input.sw:indeterminate)::after{content:"חלקי";content:"חלקי" / ""}
html.sky3[lang=en] #settings label:has(>input.sw)::after{content:"Off";content:"Off" / ""}
html.sky3[lang=en] #settings label:has(>input.sw:checked)::after{content:"On";content:"On" / ""}
html.sky3[lang=en] #settings label:has(>input.sw:indeterminate)::after{content:"Partly on";content:"Partly on" / ""}
html.sky3 input.sw:indeterminate::before{background:color-mix(in srgb,var(--warn-tx) 70%,var(--solid));border-color:var(--warn-tx)}
html.sky3 input.sw:indeterminate::after{content:"–";inset-inline-start:17px;color:var(--warn-tx)}html.dark.sky3 input.sw:indeterminate::after{background:var(--bg)}
#settings .less-g{cursor:default}.less-g label{display:flex;min-height:48px;align-items:center;gap:10px;cursor:pointer}
#settings .less-o{display:flex;align-items:center;gap:8px;background:none;border:0;padding:0;min-height:48px;text-align:start;color:var(--text);font-family:inherit;font-weight:inherit}
.less-o i{flex:none;width:8px;height:8px;border:solid var(--muted);border-width:0 2px 2px 0;transform:rotate(45deg)}.less-o[aria-expanded=true] i{transform:rotate(-135deg)}
.less-sub{margin-inline-start:12px;padding-inline-start:12px;border-inline-start:2px solid var(--line)}.less-sub[hidden]{display:none}
html[dir=rtl] .ac .cs i{direction:rtl}.less-d{display:block;color:var(--muted);font-size:var(--fs-2);font-weight:400}`;
  document.head.appendChild(css);

  // ---------- סוגי ההתראות ----------
  const catRow = c => `<label class="cat"><span class="nm">${esc(catName(c))}</span><input type="checkbox" class="sw" data-cat="${c.id}"${S.alerts.includes(c.id) ? " checked" : ""}></label>`;
  const byId = id => CATS.find(c => c.id === id);
  const baseCats = drawCats, opened = new Set(); // קבוצות פתוחות, עד שיוצאים מהאפליקציה
  window.skyLess.summary = () => summaryOf(Array.isArray(S.alerts) ? S.alerts : [], id => TX[S.lang]["s_" + id] || catName(byId(id)), k => tx((k === "only" || k === "all" ? "s_" : "g_") + k));
  drawCats = function () {
    baseCats.apply(this, arguments);
    const grp = ([k, ids]) => { const st = groupState(S.alerts, ids), d = st === "part" ? tx("part").replace("{x}", ids.filter(i => S.alerts.includes(i)).map(i => catName(byId(i))).join(", ")) : TX[S.lang]["d_" + k] || ""; const nm = `${esc(tx("g_" + k))}${d ? `<small class="less-d">${esc(d)}</small>` : ""}`, sw = `<input type="checkbox" class="sw" data-grp="${k}"${st === "off" ? "" : " checked"}`;
      if (ids.length < 2) return `<label class="cat"><span class="nm">${nm}</span>${sw}></label>`;
      const o = opened.has(k); // SCAN-G: השם פותח את הסוגים שבפנים, והמתג מדליק או מכבה את כולם
      return `<div class="cat less-g"><button type="button" class="nm less-o" data-open="${k}" aria-expanded="${o}" aria-controls="less-g-${k}" aria-label="${esc(tx("open").replace("{x}", tx("g_" + k)) + (d ? ". " + d : ""))}"><i aria-hidden="true"></i><span>${nm}</span></button><label>${sw} aria-label="${esc(tx("g_" + k))}"></label></div><div class="less-sub" id="less-g-${k}"${o ? "" : " hidden"}>${ids.map(id => catRow(byId(id))).join("")}</div>`; };
    $("cats").innerHTML = TOP.map(id => catRow(byId(id))).join("") + `<p class="hint">${esc(t("sosNote"))}</p><h3 class="cat-h">${esc(tx("types"))}</h3>` + GROUPS.map(grp).join("");
    for (const [k, ids] of GROUPS) { const b = $("cats").querySelector(`[data-grp="${k}"]`); if (b) b.indeterminate = groupState(S.alerts, ids) === "part"; }
    const m = $("less-cats"); if (m) m.innerHTML = MORE.map(id => catRow(byId(id))).join("");
  };
  document.addEventListener("click", safe(e => {
    const k = e.target.closest?.("[data-open]")?.dataset.open; if (!k) return;
    opened.has(k) ? opened.delete(k) : opened.add(k); drawCats(); document.querySelector(`[data-open="${k}"]`)?.focus();
  }));
  document.addEventListener("change", safe(e => {
    const g = e.target.dataset?.grp, c = e.target.closest?.("#less-cats") && e.target.dataset.cat; if (!g && !c) return;
    const ids = g ? GROUPS.find(x => x[0] === g)[1] : [c];
    S.alerts = groupSet(S.alerts, ids, groupWant(S.alerts, ids)); // קבוצה חלקית: ההקשה משלימה אותה, ולא מוחקת את מה שנבחר
    save(); pushSync(true); drawCats();
    document.querySelector(g ? `[data-grp="${g}"]` : `#less-cats [data-cat="${c}"]`)?.focus();
  }));

  // ---------- כוונת כשנבחר מקום: קודם המקום שבחרת ----------
  // לחיצה ראשונה חוזרת אליו בלי GPS. לחיצה נוספת תוך 10 שניות מבקשת GPS, ואם אין, נשארים בו ולא מציגים שגיאה כללית
  let picked = 0;
  document.addEventListener("click", safe(e => {
    if (!e.target.closest?.("#locate") || !S.meManual || !S.me) return;
    e.stopPropagation();
    const go = () => map.setView(me, Math.max(map.getZoom(), 9));
    if (Date.now() - picked > 1e4) { picked = Date.now(); go(); note(tx("atPick"), 0, "explain"); return; }
    picked = 0; $("note").hidden = true;
    locate(true, ok => { if (!ok && !$("gps-ok")) { go(); note(tx("noGps"), 0, "explain"); } /* gps-ok: הודעת שיבוש GPS נשארת */ });
  }), true);

  // ---------- הגדרות ----------
  const line = id => $(id)?.closest(".line"), hintOf = el => { const n = el?.nextElementSibling; return n?.matches?.("p.hint") && !n.querySelector("button,select,input") ? n : null; };
  const hide = (id, off) => { const el = line(id); if (!el) return; el.classList.toggle("less3", off); hintOf(el)?.classList.toggle("less3", off); };
  function advanced() {
    let a = $("less-adv"); const near = line("near"), host = near?.closest('[data-u8g2="alerts"]') || a?.parentNode; if (!host) return;
    if (!a) {
      a = document.createElement("details"); a.className = "sub"; a.id = "less-adv"; a.dataset.keep = "1";
      a.innerHTML = `<summary></summary><p class="hint" id="less-adv-h"></p><div id="less-cats"></div>`; host.appendChild(a); drawCats();
    }
    a.querySelector("summary").textContent = tx("adv"); $("less-adv-h").textContent = tx("advH");
    for (const id of ["near", "gb-win", "i7-vis", "i7-flip"]) { const el = line(id); if (el && !a.contains(el)) { const h = hintOf(el); a.insertBefore(el, $("less-cats")); if (h) a.insertBefore(h, $("less-cats")); } }
    const d = $("diag-box"); if (d && !a.contains(d)) a.appendChild(d);
  }
  const shown = new Set();
  const settings = safe(() => {
    advanced(); news();
    for (const id of ["colorByType", "only", "i6-night", "i7-save", "i6-watch"]) { if ($(id)?.checked) shown.add(id); hide(id, !shown.has(id)); } // נשאר עד שיוצאים מההגדרות, כדי שאפשר יהיה להתחרט
    hide("u8-labs", true); if ($("u8-quiet") && !$("u8-quiet").checked) shown.add("u8-quiet"); if ((S.voiceLang || "auto") !== "auto") shown.add("voice-lang");
    for (const id of ["u8-quiet", "voice-lang"]) hide(id, !shown.has(id));
  });

  // ---------- מפה: כפתור סינון אחד, ושובל בצבע אחד ----------
  altColor = m => m == null ? "#64748b" : "#ff5a36";
  function filter() {
    const chips = $("u8-chips"); if (!chips) return;
    let b = $("less-f");
    if (!b) {
      chips.insertAdjacentHTML("beforebegin", `<button class="less-f" id="less-f" aria-expanded="false" aria-controls="u8-chips"></button>`); b = $("less-f");
      chips.insertAdjacentHTML("afterend", `<button class="less-f" id="less-only" aria-pressed="false" hidden></button>`);
      b.addEventListener("click", () => { const o = chips.classList.toggle("open"); b.setAttribute("aria-expanded", o); filter(); });
      // מעבר למסך אחר סוגר את השורה, אלא אם יש סינון פעיל שחייב להישאר גלוי
      document.querySelector(".bottomnav").addEventListener("click", () => { if (!chips.querySelector("[data-f][aria-pressed=true],.u8-clr")) { chips.classList.remove("open"); b.setAttribute("aria-expanded", "false"); filter(); } }, true); // בשלב הלכידה: חלק ממסכי הניווט עוצרים את ההקשה
      $("less-only").addEventListener("click", () => { $("only").click(); b.focus(); filter(); });
      chips.addEventListener("click", () => setTimeout(filter, 0)); // "ניקוי" או שבב: הסימן והמשפט מתעדכנים מיד
    }
    if (b.textContent !== tx("filter")) b.textContent = tx("filter");
    // סינון פעיל תמיד נראה, כדי שלא ייראה כאילו נעלמו מטוסים
    if (chips.querySelector("[data-f][aria-pressed=true],.u8-clr") && !chips.classList.contains("open")) { chips.classList.add("open"); b.setAttribute("aria-expanded", "true"); }
    const o = $("less-only"); o.hidden = S.only || !chips.classList.contains("open"); if (o.textContent !== tx("only")) o.textContent = tx("only");
    // MUSE-37: סינון פעיל מסומן על הכפתור (גם לקורא מסך), וכשהוא מסתיר את הכול אומרים זאת ומקשרים לבחירת הסוגים
    const on = S.only || !!chips.querySelector("[data-f][aria-pressed=true]"), name = tx("filter") + (on ? ", " + tx("fActive") : "");
    b.classList.toggle("less-on", on); if (b.getAttribute("aria-label") !== name) b.setAttribute("aria-label", name);
    let none = $("less-none"); const list = [...planes.values()].filter(p => p.km <= 90 && !p.stale), hid = S.only && list.length > 0 && !list.some(p => p.hot);
    if (!none && hid) {
      o.insertAdjacentHTML("afterend", `<button class="less-f" id="less-none" hidden></button>`); none = $("less-none");
      // אל בחירת הסוגים עצמה: ההגדרות, הקבוצות שמסביב ל-#cats פתוחות, והפוקוס על הכותרת שלה
      none.addEventListener("click", () => { $("nav-settings").click(); setTimeout(() => { let d = $("cats").closest("details"); const s = d.querySelector("summary"); for (; d; d = d.parentElement.closest("details")) d.open = true; s.scrollIntoView({ block: "start" }); s.focus(); }, 80); });
    }
    if (none) {
      if (!hid && document.activeElement === none) b.focus();
      if (hid && none.hidden !== false && $("data-live")) $("data-live").textContent = tx("noneShown");
      none.hidden = !hid; if (none.textContent !== tx("noneShown")) none.textContent = tx("noneShown");
    }
  }

  // התווית במפה בעברית: מטרים וקמ"ש, במקום FL ו-km/h
  const baseLabel = labelDetail;
  labelDetail = p => S.lang !== "he" ? baseLabel(p) : [p.sos ? "🆘" : "", p.altM == null ? "" : fmt(p.altM) + " מ'" + (!p.vsKnown ? "" : p.vs > 2 ? "▲" : p.vs < -2 ? "▼" : ""), p.gsKnown ? Math.round(p.kmh) + " קמ\"ש" : ""].filter(Boolean).join(" · ");

  // ---------- כרטיס המטוס ----------
  const baseSheet = drawSheet;
  drawSheet = function () {
    const r = baseSheet.apply(this, arguments);
    try {
      const p = planes.get(picked), sh = $("sheet"); if (!p || !sh) return r;
      for (const d of sh.querySelectorAll(".stats>div")) for (const n of d.childNodes) if (n.nodeType === 3 && /[▲▼]/.test(n.nodeValue)) n.nodeValue = n.nodeValue.trim().replace(/ /g, "\u00a0").replace(/\u00a0?([▲▼])/, " $1").replace("▲", "· " + tx("up")).replace("▼", "· " + tx("down"));
      const v = sh.querySelector(".sdet .ssec"), txt = [p.altM != null ? fmt(p.altM / .3048) + " " + t("ft") : "", p.trackKnown ? dir(p.track) : ""].filter(Boolean).join(" · ");
      if (v && v.textContent !== txt) v.textContent = txt;
      // MUSE-33: הקו הכתום הוא כיוון ולא יעד. המקרא מוסתר בעיצוב הזה, לכן זה כתוב בפרטים של המטוס
      const ln = p.motionKnown && p.kmh > 0 ? tx("line") : "", had = sh.querySelector(".less-ln");
      if (v && ln && !had) v.insertAdjacentHTML("afterend", `<p class="ssec less-ln">${esc(ln)}</p>`); else if (had && !ln) had.remove();
    } catch (e) { if (window.skyUi8Debug) console.error(e); }
    return r;
  };
  // שורה אחת על עננים וראות, ובלי הערכת רעש
  function oneLine() { if (typeof window.skyLine4 !== "function" || window.skyLine4.less) return; window.skyLine4 = p => { if (!p || p.stale || (window.seeLine?.(p))) return ""; const v = window.skyCloudText4?.(p); return v ? `<p class="eta seeit">${esc(v)}</p>` : ""; }; window.skyLine4.less = true; }

  // ---------- הודעות ----------
  // הודעת הישג לא קופצת לפני שהמשתמש עשה משהו בעצמו. מסך הפתיחה לא נחשב, ומי שמחכה לטיסה בשדה תמיד מקבל את ההודעה עליה
  let acted = false, held = null;
  for (const ev of ["pointerdown", "keydown", "click"]) addEventListener(ev, e => {
    if (acted || e.target.closest?.("#welcome")) return; acted = true;
  }, true);
  const baseNote = note;
  note = function (text, retry, kind) { if (kind === "win" && !document.documentElement.classList.contains("u8-kid") && String(text).startsWith(t("albumNew", { name: "" }))) return; // SCAN-107: המדבקה נאספת, בלי להפנות לאלבום. במצב ילדים כן
    if (!noteOk(kind, acted, !!store.get("sky-ideas", null)?.pickup)) { held = [...arguments]; return; } return baseNote.apply(this, arguments); };
  function news() {
    const v = $("version"); if (!v || typeof CHANGELOG === "undefined") return;
    let d = $("less-news"); if (!d) { v.insertAdjacentHTML("beforebegin", `<details class="sub" id="less-news"><summary></summary><ul></ul></details>`); d = $("less-news"); }
    const h = CHANGELOG.slice(0, 3).map(e => `<li>${(e[S.lang] || e.he).map(esc).join(", ")}<small class="less-d"><bdi>${esc(e.version)}</bdi> · <bdi>${esc(e.date.split("-").reverse().map(Number).join("."))}</bdi></small></li>`).join("");
    d.firstChild.textContent = t("whatsNew"); if (d.lastChild.__h !== h) { d.lastChild.__h = h; d.lastChild.innerHTML = h; }
  }

  // ---------- כלי בתוך כלי ----------
  function inside(id) {
    const list = (INSIDE[id] || []).filter(k => window.skyTools?.[k]); if (!list.length) return;
    const host = id === "tlv" ? document.querySelector(".tlvboard .tb-chips") : id === "album" ? $("album-body") : [...document.querySelectorAll(".modal-backdrop.i2 .i2-body")].pop();
    if (!host) return false; if (host.parentNode.querySelector(".less-in")) return true;
    const w = document.createElement("div"); w.className = "less-in"; w.setAttribute("role", "group"); w.setAttribute("aria-label", tx("more"));
    w.innerHTML = list.map(k => `<button class="wide" data-less="${k}">${esc(skyUi8.deEmoji(skyTools[k].label()))}</button>`).join("");
    host.insertAdjacentElement(id === "tlv" ? "beforebegin" : "afterend", w);
    w.addEventListener("click", e => {
      const k = e.target.closest("[data-less]")?.dataset.less; if (!k) return; e.stopPropagation();
      if (id === "tlv") document.querySelector(".tlvboard .tb-x")?.click(); else if (id === "album") $("album-x").click(); else w.closest(".modal-backdrop")?.querySelector(".i2-x")?.click();
      setTimeout(() => { $("nav-disc").focus(); if (!skyUi8.openTool?.(k)) skyTools[k].run(); }, 60); // בסגירה הפוקוס חוזר לאוסף
    });
    return true;
  }
  const attach = (id, n = 0) => { if (inside(id) === false && n < 20) setTimeout(() => attach(id, n + 1), 100); };
  addEventListener("skytool", e => setTimeout(() => attach(e.detail), 0));
  $("tlv-open")?.addEventListener("click", () => attach("tlv"));

  const beat = safe(() => { oneLine(); filter(); if (acted && held && $("note").hidden) { const h = held; held = null; note(...h); } // ההודעה חיכתה, לא נעלמה
    document.documentElement.classList.toggle("less-ct", !!S.colorByType); if (!$("settings").hidden) settings(); else shown.clear(); });
  addEventListener("hashchange", () => setTimeout(beat, 120)); addEventListener("skylang", () => setTimeout(() => { safe(drawCats)(); beat(); }, 120));
  setInterval(() => { if (!document.hidden) beat(); }, 1000);
  safe(drawCats)(); beat();
})();
