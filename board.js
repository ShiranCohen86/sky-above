// Ben Gurion arrivals and departures board, from the Israel Airports Authority's open data.
// Loaded only when the button is tapped, so it doesn't weigh on the first load.
// openTlvBoard({ api, lang, onClose })
(function () {
  const TX = {
    he: { title: "לוח נתב\"ג", arr: "נחיתות", dep: "המראות", from: "מוצא", to: "יעד", close: "סגור", refresh: "רענון", loading: "טוען את הלוח…", none: "אין טיסות בשעות הקרובות", noMatch: "לא נמצאה טיסה כזו", fail: "הלוח לא זמין כרגע. נסה שוב בעוד כמה דקות.", term: "טרמינל {t}", src: "רשות שדות התעופה · עודכן ב-{t}", search: "חיפוש עיר, חברה או מספר טיסה", fAll: "הכל", fIl: "חברות ישראליות", fLate: "מתעכבות ובוטלו", fHour: "בשעה הקרובה", fLbl: "סינון", tkOn: "🔔 להתריע כשהיא ממריאה", tkOff: "🔕 לא להתריע", tkLbl: "התראה כש-{f} ממריאה", tkSet: "נודיע לך לפני ש-{f} ממריאה וכשהיא המריאה.", pkOn: "🔔 להתריע כשהיא נוחתת", pkLbl: "התראה כש-{f} נוחתת", pkSet: "נודיע לך לפני ש-{f} נוחתת וכשהיא נחתה.", tkNoPush: "כדי לקבל את ההתראה גם כשהאפליקציה סגורה, צריך להפעיל התראות לטלפון בהגדרות.", now: "עכשיו", late: "באיחור של {m}", early: "מוקדם ב-{m}", onTime: "בזמן", was: "במקום {t}", min: "{n} דק'", hr: "{h} שע' {n} דק'", also: "גם {f}" },
    en: { title: "Ben Gurion board", arr: "Arrivals", dep: "Departures", from: "From", to: "To", close: "Close", refresh: "Refresh", loading: "Loading the board…", none: "No flights in the next few hours", noMatch: "No matching flight", fail: "The board isn't available right now. Try again in a few minutes.", term: "Terminal {t}", src: "Israel Airports Authority · updated {t}", search: "Search city, airline or flight", fAll: "All", fIl: "Israeli airlines", fLate: "Delayed or cancelled", fHour: "Next hour", fLbl: "Filter", tkOn: "🔔 Alert me at takeoff", tkOff: "🔕 Stop alert", tkLbl: "Alert when {f} takes off", tkSet: "We'll tell you before {f} takes off and when it has.", pkOn: "🔔 Alert me when it lands", pkLbl: "Alert when {f} lands", pkSet: "We'll tell you before {f} lands and when it has.", tkNoPush: "To get it while the app is closed, turn on phone alerts in settings.", now: "Now", late: "{m} late", early: "{m} early", onTime: "On time", was: "was {t}", min: "{n} min", hr: "{h} h {n} min", also: "also {f}" }
  };
  // סטטוסים של רשות שדות התעופה במילים פשוטות, עם צבע
  const STATUS = {
    "LANDED": { he: "נחתה", en: "Landed", tone: "ok" },
    "DEPARTED": { he: "המריאה", en: "Departed", tone: "ok" },
    "ON TIME": { he: "בזמן", en: "On time", tone: "ok" },
    "EARLY": { he: "מקדימה", en: "Early", tone: "ok" },
    "FINAL": { he: "שעה סופית", en: "Final time", tone: "info" },
    "NOT FINAL": { he: "שעה משוערת", en: "Estimated", tone: "muted" },
    "DELAYED": { he: "מתעכבת", en: "Delayed", tone: "warn" },
    "CANCELED": { he: "בוטלה", en: "Cancelled", tone: "bad" },
    "CANCELLED": { he: "בוטלה", en: "Cancelled", tone: "bad" },
    "DIVERTED": { he: "הוסטה לשדה אחר", en: "Diverted", tone: "bad" }
  };
  const CSS = `.tb-rwy{margin:0 2px 8px;font-weight:700;font-size:14px;color:var(--acc,#2563eb)}
.tlvboard{position:fixed;inset:0;z-index:1006;background:var(--bg,#f4f7fb);color:var(--ink,#16233f);display:flex;flex-direction:column;padding:calc(10px + env(safe-area-inset-top)) 12px 0}
.tlvboard .tb-head{display:flex;align-items:center;gap:8px}
.tlvboard .tb-head h2{flex:1;margin:0;font-size:22px;line-height:1.2}
.tlvboard .tb-sub{display:block;font-size:12px;font-weight:400;color:var(--muted,#5b6b8c)}
.tlvboard .tb-icon{min-width:44px;padding:0;border-radius:50%;font-size:20px}
.tlvboard .tb-tabs{display:flex;background:var(--line,#e3eaf4);border-radius:999px;padding:4px;margin:12px 0 8px}
.tlvboard .tb-tab{flex:1;border:0;border-radius:999px;background:transparent;font-weight:600;color:var(--ink,#16233f)}
.tlvboard .tb-tab[aria-selected=true]{background:var(--solid,#fff);color:var(--ink,#16233f);box-shadow:0 1px 4px rgba(22,35,63,.15)}
.tlvboard .tb-q{width:100%;min-height:44px;border:1px solid var(--line,#e3eaf4);border-radius:12px;padding:0 14px;font:inherit;background:var(--solid,#fff);color:inherit;margin-bottom:8px}
.tlvboard .tb-list{flex:1;overflow-y:auto;padding-bottom:calc(12px + env(safe-area-inset-bottom))}
.tlvboard .tb-row{display:grid;grid-template-columns:76px 1fr auto;gap:2px 12px;align-items:start;background:var(--solid,#fff);border-radius:14px;padding:12px;margin-bottom:8px;box-shadow:0 1px 3px rgba(22,35,63,.06)}
.tlvboard .tb-row.past{opacity:.75}
.tlvboard .tb-time{font-size:22px;font-weight:700;line-height:1.1;font-variant-numeric:tabular-nums}
.tlvboard .tb-delta{font-size:12px;font-weight:600;margin-top:4px}
.tlvboard .tb-city{font-size:18px;font-weight:700;line-height:1.25}
.tlvboard .tb-dirlbl{display:block;font-size:12px;font-weight:400;color:var(--muted,#5b6b8c)}
.tlvboard .tb-meta{font-size:13px;color:var(--muted,#5b6b8c);margin-top:2px}
.tlvboard .tb-pill{font-size:13px;font-weight:700;border-radius:999px;padding:3px 10px;white-space:nowrap}
.tlvboard .t-ok{background:#e7f6ee;color:#05603a}.tlvboard .t-info{background:#e8effd;color:#1d4ed8}.tlvboard .t-muted{background:#eef1f6;color:#475467}
.tlvboard .t-warn{background:#fff4e0;color:#8a4b00}.tlvboard .t-bad{background:#fdeceb;color:#a4161a}
.tlvboard .c-warn{color:#8a4b00}.tlvboard .c-ok{color:#05603a}.tlvboard .c-muted{color:var(--muted,#5b6b8c)}
.tlvboard .tb-now{display:flex;align-items:center;gap:8px;margin:6px 0 10px;color:var(--hot,#e11d48);font-size:13px;font-weight:700}
.tlvboard .tb-now::before,.tlvboard .tb-now::after{content:"";flex:1;height:2px;background:currentColor;opacity:.5}
.tlvboard .tb-chips{display:flex;gap:6px;overflow-x:auto;margin-bottom:8px;padding-bottom:2px}
.tlvboard .tb-chip{flex:none;min-height:44px;padding:4px 12px;border-radius:999px;border:1px solid var(--line,#e3eaf4);background:var(--solid,#fff);color:inherit;font:inherit;font-size:14px}
.tlvboard .tb-chip[aria-pressed=true]{background:var(--acc,#1d4ed8);border-color:var(--acc,#1d4ed8);color:#fff}
.tlvboard .tb-tk{grid-column:2 / 4;justify-self:start;min-height:44px;margin-top:6px;padding:4px 12px;border-radius:999px;font-size:14px}
.tlvboard .tb-tk[aria-pressed=true]{background:var(--acc-soft,#e8effd);border-color:var(--acc,#1d4ed8)}
.tlvboard .tb-note{margin:0 2px 8px;font-size:13px;color:var(--muted,#5b6b8c)}
.tlvboard .tb-msg{text-align:center;color:var(--muted,#5b6b8c);padding:32px 12px}`;
  let el = null, timer = 0, lastFocus = null, onKey = null;
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  // "WIZZ AIR MALTA" -> "Wizz Air Malta"
  const titleCase = s => String(s || "").toLowerCase().replace(/(^|[\s\-/(])([a-z])/g, (m, a, b) => a + b.toUpperCase());
  const mins = t => { const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(t || ""); return m ? Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5]) / 60000 : NaN; };
  const ilNow = ms => { const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jerusalem", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date(ms)).map(x => [x.type, x.value])); return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`; };
  const statusOf = (f, lang) => { const k = String(f.status && f.status.en || "").trim().toUpperCase(), s = STATUS[k]; return s ? { text: s[lang], tone: s.tone } : { text: (f.status && (f.status[lang] || f.status.en)) || "", tone: "muted" }; };
  const dur = (n, tx) => n >= 60 ? tx.hr.replace("{h}", Math.floor(n / 60)).replace("{n}", n % 60) : tx.min.replace("{n}", n);
  // התראת המראה (169): טיסה אחת מלוח ההמראות, נשמרת עם שאר ההגדרות ונשלחת לשרת בסנכרון הבא
  const takeoffNow = () => { try { const o = JSON.parse(localStorage.getItem("sky-ideas")) || {}, t = o.takeoff; return t && typeof t.f === "string" && Date.now() - t.at < 30 * 3600000 ? t.f : ""; } catch { return ""; } };
  // סריקה 6, 93: גם בנחיתות יש "להתריע כשהיא נוחתת" (אותה התראת "אוספים מהשדה"), בלי לחפש את הכפתור בשורת הכלים
  const pickupNow = () => { try { const o = JSON.parse(localStorage.getItem("sky-ideas")) || {}, t = o.pickup; return t && typeof t.f === "string" && Date.now() - t.at < 30 * 3600000 ? t.f : ""; } catch { return ""; } };
  const IL_AIR = /^(EL AL|ISRAIR|ARKIA|AIR HAIFA|SUNDOR)/i;
  // שורה בלוח: שעה מעודכנת גדולה, כמה דקות איחור או הקדמה, העיר, החברה והמספר, וסטטוס במילים
  function rowHtml(f, dir, lang, tx, nowMin, tk) {
    const st = statusOf(f, lang), est = f.est || f.sched, delta = Math.round(mins(est) - mins(f.sched));
    const was = `<div class="tb-delta c-muted">${esc(tx.was.replace("{t}", f.sched.slice(11, 16)))}</div>`;
    const deltaHtml = !Number.isFinite(delta) ? "" : delta >= 5 ? `<div class="tb-delta c-warn">${esc(tx.late.replace("{m}", dur(delta, tx)))}</div>${was}`
      : delta <= -5 ? `<div class="tb-delta c-ok">${esc(tx.early.replace("{m}", dur(-delta, tx)))}</div>${was}` : `<div class="tb-delta c-muted">${esc(tx.onTime)}</div>`;
    const city = lang === "he" ? (f.city && f.city.he) || titleCase(f.city && f.city.en) : titleCase(f.city && f.city.en);
    const also = Array.isArray(f.also) && f.also.length ? ` · ${esc(tx.also.replace("{f}", f.also.join(", ")))}` : "";
    const past = mins(est) < nowMin - 10 && st.tone === "ok";
    return `<div class="tb-row${past ? " past" : ""}"><div><div class="tb-time">${esc(est.slice(11, 16))}</div>${deltaHtml}</div>`
      + `<div><div class="tb-city"><span class="tb-dirlbl">${esc(dir === "A" ? tx.from : tx.to)}</span>${esc(city)}</div>`
      + `<div class="tb-meta">${esc(titleCase(f.airline))} · <bdi>${esc(f.flight)}</bdi>${also}</div>${f.terminal ? `<div class="tb-meta">${esc(tx.term.replace("{t}", f.terminal))}</div>` : ""}</div>`
      + `<span class="tb-pill t-${st.tone}">${esc(st.text)}</span>`
      + (!(dir === "D" ? /DEPARTED|CANCEL/ : /LANDED|CANCEL/).test(String(f.status && f.status.en || "").toUpperCase()) && mins(est) >= nowMin - 5
        ? `<button class="tb-tk" data-tk="${esc(f.flight)}" aria-pressed="${tk === f.flight}" aria-label="${esc(TX[lang][dir === "D" ? "tkLbl" : "pkLbl"].replace("{f}", f.flight))}">${esc(tk === f.flight ? TX[lang].tkOff : TX[lang][dir === "D" ? "tkOn" : "pkOn"])}</button>` : "")
      + `</div>`;
  }

  window.openTlvBoard = function (opts) {
    closeTlvBoard();
    const lang = opts.lang === "en" ? "en" : "he", tx = TX[lang];
    let dir = "A", q = "", flt = "";
    const data = { A: null, D: null };
    lastFocus = document.activeElement;
    el = document.createElement("section");
    el.className = "tlvboard";
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-modal", "true");
    el.setAttribute("aria-label", tx.title);
    el.dir = lang === "en" ? "ltr" : "rtl";
    el.innerHTML = `<style>${CSS}</style><div class="tb-head"><h2>${esc(tx.title)}<span class="tb-sub"></span></h2>`
      + `<button class="tb-icon tb-refresh" aria-label="${esc(tx.refresh)}">↻</button><button class="tb-icon tb-x" aria-label="${esc(tx.close)}">✕</button></div>`
      + `<div class="tb-tabs" role="tablist"><button role="tab" class="tb-tab" aria-controls="tb-panel" data-d="A">🛬 ${esc(tx.arr)}</button><button role="tab" class="tb-tab" aria-controls="tb-panel" data-d="D">🛫 ${esc(tx.dep)}</button></div>`
      + (opts.runway ? `<p class="tb-rwy">${esc(opts.runway)}</p>` : "") // המסלול הפעיל לפי המטוסים שעל המפה (ideas.js)
      + `<div class="tb-chips" role="group" aria-label="${esc(tx.fLbl)}">${[["", tx.fAll], ["il", tx.fIl], ["late", tx.fLate], ["hour", tx.fHour]].map(([k, n]) => `<button class="tb-chip" data-f="${k}" aria-pressed="${k === ""}">${esc(n)}</button>`).join("")}</div>`
      + `<p class="tb-note" role="status"></p>`
      + `<input class="tb-q" type="search" enterkeyhint="search" placeholder="${esc(tx.search)}" aria-label="${esc(tx.search)}">`
      + `<div class="tb-list" id="tb-panel" role="tabpanel"></div>`;
    document.body.appendChild(el);
    const list = el.querySelector(".tb-list"), sub = el.querySelector(".tb-sub");
    const close = () => { closeTlvBoard(); opts.onClose && opts.onClose(); };
    // סריקה 6, 69: tabindex מתגלגל וחיצים בין הלשוניות, כמו ש-role="tab" מבטיח
    const tabs = () => el.querySelectorAll(".tb-tab").forEach(b => { b.setAttribute("aria-selected", b.dataset.d === dir); b.tabIndex = b.dataset.d === dir ? 0 : -1; });
    function draw(scrollToNow) {
      const j = data[dir];
      if (!j) return;
      if (j.error) { list.innerHTML = `<p class="tb-msg">${esc(tx.fail)}</p>`; return; }
      const words = q.trim().toLowerCase();
      const nowMin = mins(ilNow(j.now || Date.now())), tk = dir === "A" ? pickupNow() : takeoffNow();
      const keep = f => !flt || (flt === "il" ? IL_AIR.test(String(f.airline || "")) : flt === "late" ? ["warn", "bad"].includes(statusOf(f, lang).tone) : (d => d >= -5 && d <= 60)(mins(f.est || f.sched) - nowMin));
      const rows = (Array.isArray(j.flights) ? j.flights : []).filter(f => keep(f) && (!words || [f.flight, f.airline, f.city && f.city.en, f.city && f.city.he, ...(f.also || [])].join(" ").toLowerCase().includes(words)));
      let html = "", nowShown = false;
      for (const f of rows) {
        if (!nowShown && mins(f.est || f.sched) >= nowMin) { if (html) html += `<div class="tb-now">${esc(tx.now)}</div>`; nowShown = true; }
        html += rowHtml(f, dir, lang, tx, nowMin, tk);
      }
      list.innerHTML = html || `<p class="tb-msg">${esc(words || flt ? tx.noMatch : tx.none)}</p>`;
      // שעת העדכון בשעון ישראל, כמו שעות הלוח עצמו, גם כשהמכשיר בחו"ל
      sub.textContent = tx.src.replace("{t}", new Date(j.now || Date.now()).toLocaleTimeString(lang === "he" ? "he-IL" : "en-US", { timeZone: "Asia/Jerusalem", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }));
      // גוללים לטיסות של עכשיו רק בפתיחה, במעבר לשונית או ברענון ידני; רענון אוטומטי לא מזיז את המשתמש
      const nowEl = list.querySelector(".tb-now");
      if (scrollToNow && nowEl && !words) list.scrollTop = Math.max(0, nowEl.offsetTop - list.offsetTop - 8);
    }
    async function load(scrollToNow) {
      if (!data[dir]) list.innerHTML = `<p class="tb-msg">${esc(tx.loading)}</p>`;
      const want = dir;
      try {
        const r = await fetch(`${opts.api}/tlv?dir=${want}`, { cache: "no-store", signal: AbortSignal.timeout(10000) });
        if (!r.ok) throw new Error(r.status);
        const j = await r.json();
        if (!el) return;
        data[want] = j;
      } catch { if (el && !data[want]) data[want] = { error: true }; }
      if (el && want === dir) draw(scrollToNow);
    }
    el.querySelector(".tb-x").addEventListener("click", close);
    el.querySelector(".tb-refresh").addEventListener("click", () => { if (data[dir] && data[dir].error) data[dir] = null; load(true); });
    el.querySelector(".tb-q").addEventListener("input", e => { q = e.target.value; draw(); });
    el.querySelector(".tb-chips").addEventListener("click", e => {
      const b = e.target.closest("[data-f]"); if (!b) return;
      flt = b.dataset.f; el.querySelectorAll(".tb-chip").forEach(c => c.setAttribute("aria-pressed", c === b)); draw(true);
    });
    list.addEventListener("click", e => {
      const b = e.target.closest("[data-tk]"); if (!b) return;
      const f = b.getAttribute("aria-pressed") === "true" ? "" : b.dataset.tk;
      dispatchEvent(new CustomEvent(dir === "A" ? "skypickup" : "skytakeoff", { detail: { f } })); // ideas2.js שומר ומסנכרן
      // סריקה 6, ממצא 22: ההבטחה רק כשההתראות לטלפון באמת פעילות בשרת (כפתור "כבה" מוצג רק אז), לא רק כשיש הרשאה
      const pOff = document.getElementById("push-off"), push = !!pOff && !pOff.hidden;
      el.querySelector(".tb-note").textContent = f ? tx[dir === "A" ? "pkSet" : "tkSet"].replace("{f}", f) + (push ? "" : " " + tx.tkNoPush) : "";
      const tk = b.dataset.tk; draw(); list.querySelector(`[data-tk="${String(tk).replace(/[^A-Za-z0-9]/g, "")}"]`)?.focus(); // הכפתור נבנה מחדש: הפוקוס נשאר עליו
    });
    el.querySelectorAll(".tb-tab").forEach(b => b.addEventListener("click", () => { dir = b.dataset.d; tabs(); if (data[dir] && !data[dir].error) draw(true); load(true); }));
    el.querySelector(".tb-tabs").addEventListener("keydown", e => { if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return; const t = [...el.querySelectorAll(".tb-tab")], n = t.find(b => b.dataset.d !== dir); if (!n) return; e.preventDefault(); n.click(); n.focus(); });
    onKey = e => { if (e.key === "Escape") { e.stopImmediatePropagation(); e.preventDefault(); close(); } }; // Escape סוגר רק את הלוח, לא את "הכי קרוב" מאחור
    document.addEventListener("keydown", onKey, true);
    tabs(); load(true);
    timer = setInterval(() => { if (!document.hidden) load(false); }, 120000);
    el.querySelector(".tb-x").focus();
  };
  window.closeTlvBoard = function () {
    clearInterval(timer); timer = 0;
    if (onKey) { document.removeEventListener("keydown", onKey, true); onKey = null; }
    const wasOpen = !!el;
    if (el) { el.remove(); el = null; }
    if (!wasOpen) { lastFocus = null; return; } // סגירה בתחילת פתיחה לא גונבת פוקוס
    if (lastFocus && lastFocus.isConnected && lastFocus.focus && !lastFocus.closest("[hidden]")) lastFocus.focus(); // חזרה לרשימה שמאחור, עם פוקוס
    else document.getElementById("nav-closest")?.focus();
    lastFocus = null;
  };
})();
