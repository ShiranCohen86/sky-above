// השמיים מעלינו - מעקב שימוש לשיפור (רעיון 57). נטען אחרי ideas3.js, ולא בפתיחה הראשונה.
// רק בהסכמה: שגיאות בקוד, לחיצות שלא עשו כלום, לחיצות רצופות, טעינות איטיות, חלונות שנפתחו ונסגרו מיד,
// ואילו מסכים נפתחים. בלי מיקום, בלי מזהה קבוע ובלי טקסט שהמשתמש כתב. הדוח היומי מגיע למנהל.
(function () {
  const TX = {
    he: { ask: "📈 לעזור לשפר את האפליקציה?", askBody: "אפשר לשלוח לנו באופן אנונימי מתי משהו נתקע, לחיצה שלא עשתה כלום או שגיאה, כדי שנמצא ונתקן מהר. בלי מיקום, בלי שם ובלי מה שכתבת. אפשר לכבות בכל רגע בהגדרות.",
      yes: "כן, לעזור", no: "לא, תודה", sw: "שליחת נתוני שימוש אנונימיים לשיפור", swHint: "שגיאות, לחיצות שלא עבדו וטעינות איטיות. בלי מיקום ובלי פרטים מזהים.", thanks: "תודה! זה עוזר לנו לתקן מהר." },
    en: { ask: "📈 Help improve the app?", askBody: "You can send us, anonymously, when something gets stuck, a tap that did nothing, or an error, so we can find and fix it fast. No location, no name and nothing you typed. You can turn it off any time in Settings.",
      yes: "Yes, help", no: "No thanks", sw: "Send anonymous usage data to improve the app", swHint: "Errors, taps that didn't work and slow loads. No location and nothing that identifies you.", thanks: "Thanks! This helps us fix things fast." }
  };
  const tx = k => (TX[S.lang] || TX.he)[k] ?? k;
  const UK = "sky-usage";
  const st = () => { const v = store.get(UK, {}); return v && typeof v === "object" ? v : {}; };
  const setSt = o => store.set(UK, { ...st(), ...o });
  const on = () => st().on === true && !DEMO;
  const api = () => (typeof PUSH_URL === "string" && PUSH_URL ? PUSH_URL : location.origin).replace(/\/$/, "");

  // ---------- איסוף ----------
  let buf = [], sentToday = 0;
  const day = () => new Date().toISOString().slice(0, 10);
  function add(e) {
    if (!on() || buf.length >= 120) return;
    buf.push(e);
  }
  // שם קצר וקבוע לאלמנט: id, מפתח כפתור הרעיונות או מחלקה, אף פעם לא הטקסט שעליו
  const tgt = el => {
    if (!el) return "";
    const b = el.closest("[id],[data-cat],.near-row,.leaflet-marker-icon,button,a");
    if (!b) return el.tagName.toLowerCase();
    if (b.dataset.cat) return "cat";
    if (b.classList.contains("near-row")) return "near-row";
    if (b.classList.contains("leaflet-marker-icon")) return "plane";
    return b.id ? "#" + b.id : b.tagName.toLowerCase() + (b.className && typeof b.className === "string" ? "." + b.className.trim().split(/\s+/)[0] : "");
  };
  // שגיאות: גם אלה שנאספו לפני שהקובץ נטען (window.__skyErr ב-app.js)
  const errOf = (m, f, l) => add({ k: "err", m: String(m || "").slice(0, 200), f: String(f || "").split("/").pop().split("?")[0], l: l || 0 });
  for (const e of (window.__skyErr || [])) errOf(e.m, e.f, e.l);
  window.__skyErr = { push: e => errOf(e.m, e.f, e.l) }; // מכאן ישר לתור
  // מכאן הקובץ הזה תופס שגיאות בעצמו (הקובץ הראשי לא נוגע בהן, כדי לא להכביד על הטעינה הראשונה)
  addEventListener("error", e => errOf(e.message, e.filename, e.lineno));
  addEventListener("unhandledrejection", e => errOf(String(e.reason?.message || e.reason || ""), "promise", 0));
  // לחיצה שלא עשתה כלום: אין שינוי ב-DOM, בפוקוס, בכתובת או בגלילה תוך 900ms
  let muts = 0;
  // תזוזת המטוסים, שעון העדכון והרשימה החיה משתנים כל הזמן ולא נחשבים תגובה ללחיצה
  new MutationObserver(m => { if (!on()) return; muts += m.filter(x => { const el = x.target.nodeType === 1 ? x.target : x.target.parentElement; return !el?.closest?.(".leaflet-pane,#status,#count,.alerts,#nearlist-body"); }).length; }).observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true });
  // שינוי של מתג, תיבת סימון או רשימה הוא תגובה, גם בלי שינוי במסך
  for (const ev of ["change", "input"]) document.addEventListener(ev, () => { muts++; }, true);
  const recent = [];
  document.addEventListener("click", e => {
    if (!on()) return;
    const el = e.target.closest("button,a,[role=button],.near-row");
    if (!el || el.disabled) return;
    const t = tgt(el), m0 = muts, h0 = location.href, y0 = scrollY, now = Date.now();
    setTimeout(() => { if (muts === m0 && location.href === h0 && scrollY === y0 && document.visibilityState === "visible") add({ k: "dead", t }); }, 900);
    // שלוש לחיצות ויותר על אותו דבר תוך שנייה: כנראה תסכול
    recent.push([t, now]);
    while (recent.length && now - recent[0][1] > 1000) recent.shift();
    if (recent.filter(([x]) => x === t).length === 3) add({ k: "rage", t });
  }, true);
  // בקשות: איטיות (מעל 4 שניות) ונכשלות, לפי סוג בלבד (planes, route, push...)
  const kind = u => { try { const p = new URL(u, location.href).pathname; return (p.match(/\/(planes|route|track|tlv|push|feedback|busy|usage)\b/) || [, "other"])[1]; } catch { return "other"; } };
  const of = window.fetch;
  window.fetch = async function (input, init) {
    const t0 = performance.now(), u = typeof input === "string" ? input : input?.url || "", k = kind(u);
    try {
      const r = await of.apply(this, arguments);
      const ms = performance.now() - t0;
      if (k !== "usage" && k !== "other") { if (ms > 4000) add({ k: "slow", u: k, ms }); if (!r.ok && r.status !== 404) add({ k: "fail", u: k, c: String(r.status) }); }
      return r;
    } catch (err) {
      if (k !== "usage" && k !== "other" && err?.name !== "AbortError") add({ k: "fail", u: k, c: err?.name === "TimeoutError" ? "timeout" : "net" });
      throw err;
    }
  };
  // מסך שנתקע (משימה ארוכה): רק בדפדפנים שמדווחים על זה
  let screen = "map";
  try { new PerformanceObserver(l => { if (!on()) return; for (const x of l.getEntries()) if (x.duration >= 200) add({ k: "long", s: screen, ms: x.duration }); }).observe({ type: "longtask", buffered: false }); } catch {}
  // אילו חלונות נפתחים, וחלון שנסגר תוך 1.5 שניות בלי שום לחיצה בתוכו
  const WATCH = ["sheet", "nearlist", "alerts-sheet", "album-sheet", "feedback-modal", "settings"];
  const openAt = {}; let clicksIn = {};
  document.addEventListener("click", e => { for (const id of WATCH) if (e.target.closest("#" + id)) clicksIn[id] = (clicksIn[id] || 0) + 1; }, true);
  setInterval(() => {
    if (!on()) return; // בלי הסכמה לא בודקים כלום
    for (const id of WATCH) {
      const el = $(id), open = !!el && !el.hidden;
      if (open && !openAt[id]) { openAt[id] = Date.now(); clicksIn[id] = 0; add({ k: "open", s: id }); screen = id; }
      if (!open && openAt[id]) { if (Date.now() - openAt[id] < 1500 && !clicksIn[id]) add({ k: "quick", s: id }); openAt[id] = 0; if (screen === id) screen = "map"; }
    }
  }, 250);
  // כלי שנפתח מ"גלו" (ui8.js). אותם שמות כמו קודם, כדי שהסיכומים ימשיכו (הרעש לא נספר גם קודם)
  addEventListener("skytool", e => { const s = String(e.detail || ""); if (/^i[23]:(?!noise$)/.test(s) && on()) { add({ k: "open", s }); screen = s; } });

  // ---------- שליחה: כל דקה, ובמעבר לרקע ----------
  const dev = () => innerWidth < 600 ? "phone" : innerWidth < 1000 ? "tablet" : "desktop";
  const br = () => { const u = navigator.userAgent; return /SamsungBrowser/.test(u) ? "samsung" : /Firefox\//.test(u) ? "firefox" : /Edg\//.test(u) ? "edge" : /Chrome\//.test(u) ? "chrome" : /Safari\//.test(u) ? "safari" : "other"; };
  function flush() {
    if (!on() || !buf.length) return;
    const s = st();
    if (s.day !== day()) setSt({ day: day(), n: 0 });
    if ((st().n || 0) >= 300) { buf = []; return; } // תקרה יומית בכל מכשיר
    const e = buf.splice(0, 40);
    setSt({ n: (st().n || 0) + e.length });
    const body = JSON.stringify({ c: { v: window.APP_VERSION || "", lang: S.lang, dev: dev(), br: br() }, e });
    try {
      if (navigator.sendBeacon && navigator.sendBeacon(api() + "/usage", new Blob([body], { type: "text/plain" }))) return;
      of(api() + "/usage", { method: "POST", body, keepalive: true, headers: { "Content-Type": "text/plain" } }).catch(() => {});
    } catch {}
  }
  setInterval(flush, 300000); // כל 5 דקות, ובמעבר לרקע
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") flush(); });
  // כניסה אחת = אירוע אחד עם סוג המכשיר והדפדפן בלבד
  setTimeout(() => add({ k: "session", dev: dev(), br: br() }), 3000);

  // ---------- הסכמה והגדרה ----------
  const busy = () => [...document.querySelectorAll("#welcome,#whatsnew,#feedback-modal,#sheet,#nearlist,#alerts-sheet,#settings")].some(el => !el.hidden) || document.querySelector(".modal-backdrop:not([hidden])");
  function ask() {
    const s = st();
    if (DEMO || s.on != null || s.asked) return;
    setSt({ visits: (s.visits || 0) + 1 });
    if ((s.visits || 0) + 1 < 2) return; // לא בפעם הראשונה שפותחים את האפליקציה
    try { if (localStorage.getItem("sky-design") !== "old" && (s.visits || 0) + 1 < 4) return; } catch {} // בעיצוב החדש: לא בביקורים הראשונים
    const tryAsk = (n = 0) => {
      if (busy() || !window.skyIdeas2?.modal) { if (n < 20) setTimeout(() => tryAsk(n + 1), 15000); return; }
      setSt({ asked: Date.now() });
      window.skyIdeas2.modal(tx("ask"), `<p>${esc(tx("askBody"))}</p><div class="u-row"><button class="u-yes">${esc(tx("yes"))}</button><button class="u-no">${esc(tx("no"))}</button></div>`, (e, b, close) => {
        if (e.target.closest(".u-yes")) { setSt({ on: true }); syncSw(); close(); note(tx("thanks"), false, "explain"); }
        else if (e.target.closest(".u-no")) { setSt({ on: false }); syncSw(); close(); }
      });
    };
    setTimeout(tryAsk, 20000);
  }
  function syncSw() { const el = $("usage-sw"); if (el) el.checked = on(); }
  function buildSetting() {
    const priv = document.querySelector('[data-i18n="privacyLink"]')?.closest("p");
    if (!priv || $("usage-sw")) return;
    priv.insertAdjacentHTML("beforebegin", `<label class="line"><span id="usage-lbl">${esc(tx("sw"))}</span><input type="checkbox" class="sw" id="usage-sw"></label><p class="hint" id="usage-hint">${esc(tx("swHint"))}</p>`);
    syncSw();
    $("usage-sw").addEventListener("change", e => { setSt({ on: e.target.checked, asked: st().asked || Date.now() }); if (!e.target.checked) buf = []; });
  }
  if (typeof addEventListener === "function") addEventListener("skylang", () => { if ($("usage-lbl")) { $("usage-lbl").textContent = tx("sw"); $("usage-hint").textContent = tx("swHint"); } });
  const css = document.createElement("style");
  css.textContent = ".u-row{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}.u-row button{flex:1 1 140px;min-height:48px;border-radius:12px;font-weight:700}";
  document.head.appendChild(css);
  buildSetting();
  ask();
  // כרטיס השימוש האישי הוסר: מי שאישר אותו פעם, הכרטיס נמחק מהשרת. בלי חיבור מנסים שוב בפתיחה הבאה
  if (!DEMO && store.get("sky-card") && typeof more === "function") more().then(() => dropCard()).then(() => localStorage.removeItem("sky-card")).catch(() => {});
  window.skyUsage = { add, flush, tgt, kind, state: st, buffer: () => buf };
})();
