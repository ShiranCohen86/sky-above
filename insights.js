// השמיים מעלינו 2.49: כרטיס שימוש אישי, רק למי שאישר בנפרד. נטען מ-usage.js, אחרי שהמפה כבר עובדת.
// נשלח: מתי נכנסת ולכמה זמן, איזה דגם, חברה ויעד יש למטוס שפתחת, באילו כלים השתמשת, ואיזו טיסה התחלת לעקוב אחריה.
// לא נשלח: מיקום, שם וטקסט שכתבת. כיבוי מוחק את הכרטיס מהשרת מיד (lib/insights.mjs).
(function () {
  if (typeof window === "undefined" || window.skyCard) return;
  const TX = {
    he: { ask: "👋 לעזור לי להבין איך משתמשים באפליקציה?",
      body: "באישור שלך יישמר כרטיס שימוש אישי: מתי נכנסת ולכמה זמן, מאיפה (התראה, מסך הבית או דפדפן), אילו מטוסים פתחת ומאיפה ולאן הם טסים, באילו כלים השתמשת ואחרי איזו טיסה עקבת, וגם סוג המכשיר והדפדפן, גרסת האפליקציה, השפה, והעיר והמדינה המשוערות. אם ההתראות פעילות, הכרטיס מחובר אליהן.",
      body2: "רק מנהל האפליקציה רואה אותו, והוא נמחק אחרי 90 יום. בלי שם, בלי היסטוריית מיקומים ובלי מה שכתבת. אם הטלפון של ילד, הורה צריך לאשר. אפשר לכבות ולמחוק בכל רגע בהגדרות.",
      yes: "כן, אפשר", no: "לא, תודה", sw: "כרטיס שימוש אישי", hint: "מתי נכנסת, אילו מטוסים ויעדים פתחת ובאילו כלים השתמשת, עד 90 יום. כיבוי מוחק את הכרטיס מהשרת.",
      thanks: "תודה! אפשר לכבות ולמחוק בהגדרות.", gone: "הכרטיס נמחק.", fail: "אין חיבור כרגע. שום דבר חדש לא נשלח, והמחיקה תושלם בכניסה הבאה.", more: "דף הפרטיות" },
    en: { ask: "👋 Help me understand how people use the app?",
      body: "If you agree, a personal usage card is kept: when you came and for how long, how you got in (alert, home screen or browser), which planes you opened and where they fly from and to, which tools you used and which flight you followed, plus device and browser type, app version, language, and approximate city and country. If alerts are on, the card is linked to them.",
      body2: "Only the app's admin sees it, and it's deleted after 90 days. No name, no location history and nothing you typed. On a child's phone, a parent should agree. You can turn it off and delete it any time in Settings.",
      yes: "Yes, that's fine", no: "No thanks", sw: "Personal usage card", hint: "When you came, which planes and destinations you opened and which tools you used, up to 90 days. Turning it off deletes the card from the server.",
      thanks: "Thanks! You can turn it off and delete it in Settings.", gone: "Your card was deleted.", fail: "No connection right now. Nothing new is sent, and the deletion will finish next time.", more: "Privacy page" }
  };
  const tx = k => (TX[S.lang] || TX.he)[k] ?? k;
  const KEY = "sky-card", GAP = 30 * 60000, MAX_S = 6 * 3600;
  const st = () => { const v = store.get(KEY, {}); return v && typeof v === "object" ? v : {}; };
  const setSt = o => store.set(KEY, { ...st(), ...o });
  const on = () => st().on === true && !DEMO && /^[0-9a-f]{32}$/.test(st().id || "");
  const api = () => (typeof PUSH_URL === "string" && PUSH_URL ? PUSH_URL : location.origin).replace(/\/$/, "");
  const newId = () => [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, "0")).join("");

  // ---------- כניסה אחת: זמן שהמסך באמת גלוי. חזרה תוך חצי שעה (או טעינה מחדש) ממשיכה אותה כניסה ----------
  const home = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  const SS = "sky-visit";
  let nextVia = /[?&]focus=/.test(location.search) ? "alert" : "", v = null, shownAt = 0;
  let planesBuf = [], toolsBuf = [], followBuf = [], linkSent = false;
  const read = () => { try { const x = JSON.parse(sessionStorage.getItem(SS) || "null"); return x && Number.isFinite(x.s) && Number.isFinite(x.last) ? x : null; } catch { return null; } };
  const keep = () => { try { if (v) sessionStorage.setItem(SS, JSON.stringify(v)); } catch {} };
  function begin() {
    if (!on() || shownAt) return;
    const now = Date.now(), old = v || read();
    v = old && now - old.last < GAP && old.d < MAX_S ? old : { s: now, d: 0, last: now, h: new Date().getHours(), via: nextVia || (home() ? "home" : "web") };
    nextVia = ""; shownAt = now; keep();
  }
  function pause() {
    if (!v || !shownAt) return;
    const now = Date.now(); v.d = Math.min(MAX_S, v.d + Math.max(0, now - shownAt) / 1000); v.last = now; shownAt = 0; keep();
  }

  // ---------- מה נפתח ----------
  const apt = a => a && /^[A-Z]{3}$/.test(a.iata || "") ? { i: a.iata, c: String(a.city || "").slice(0, 30), n: String(a.country || "").slice(0, 30) } : undefined;
  let last = null, wait = null; const seen = new Map();
  function sawPlane(hex) {
    const p = planes.get(hex); if (!p || planesBuf.length >= 40) return;
    const r = typeof EXTRA !== "undefined" ? EXTRA.get(hex)?.route : null, g = typeof planeGroup === "function" ? planeGroup(p) : "unknown";
    // מטוס צבאי: רק הסוג, בלי מפעיל
    planesBuf.push({ t: String(p.info?.en || p.t || "").slice(0, 40), a: g === "mil" ? "" : String(r?.airline || AIRLINES_EN[p.pre] || "").slice(0, 40), to: apt(r?.to), fr: apt(r?.from), g });
  }
  let follow = null;
  setInterval(() => {
    if (!on() || document.hidden) return;
    const now = Date.now();
    // המסלול נטען רגע אחרי שהכרטיס נפתח, אז מחכים לו עד 6 שניות
    if (wait && (picked !== wait.hex || EXTRA.get(wait.hex)?.route || now - wait.at > 6000)) { sawPlane(wait.hex); wait = null; }
    if (picked !== last) {
      last = picked;
      if (picked && now - (seen.get(picked) || 0) > 600000) { seen.set(picked, now); wait = { hex: picked, at: now }; }
    }
    const f = [...S.flights]; if (follow) for (const x of f) if (!follow.includes(x) && followBuf.length < 5) followBuf.push(x);
    follow = f;
  }, 1000);
  const DISC = { kids: "kids", noise: "noise" }; // שני אלה נפתחים ישר מ"מה אפשר לעשות", בלי ללחוץ על הכפתור המקורי
  const IDS = { "kids-btn": "kids", "noise-btn": "noise", "tlv-open": "tlv", "album-open2": "album", "nav-alerts": "alerts", "nav-closest": "near", "nav-settings": "settings" };
  document.addEventListener("click", e => {
    if (!on() || toolsBuf.length >= 40) return;
    const b = e.target.closest?.("button[data-i2],button[data-i3],button[data-i4],button[data-i6],button[data-i7],button[data-u8],button[id],a[id]"); if (!b || (b.id === "noise-btn" && !e.isTrusted)) return; // הלחיצה שהקוד עושה בשביל המשתמש כבר נספרה
    const n = ["i2", "i3", "i4", "i6", "i7"].find(k => b.dataset[k]), u = n ? n + ":" + b.dataset[n] : DISC[b.dataset.u8] || IDS[b.id];
    if (u) toolsBuf.push(u);
  }, true);
  // לחיצה על התראה כשהאפליקציה כבר פתוחה ברקע
  navigator.serviceWorker?.addEventListener("message", e => { if (e.data?.hex) nextVia = "alert"; });

  // ---------- שליחה: אחרי 20 שניות, כל 5 דקות, ובמעבר לרקע ----------
  async function link() {
    if (linkSent) return undefined;
    try {
      if (!("serviceWorker" in navigator)) return null;
      const reg = await navigator.serviceWorker.getRegistration(), sub = reg && await reg.pushManager?.getSubscription();
      return sub && !S.pushOff ? { endpoint: sub.endpoint, token: pushToken() } : null;
    } catch { return undefined; }
  }
  let linkNow;
  function body() {
    const d = Math.round(v.d + (shownAt ? (Date.now() - shownAt) / 1000 : 0));
    return JSON.stringify({ id: st().id, s: v.s, d: Math.min(MAX_S, d), h: v.h, via: v.via, inst: home(), v: window.APP_VERSION || "", lang: S.lang,
      p: planesBuf, u: toolsBuf, f: followBuf, ...(linkNow !== undefined ? { link: linkNow } : {}) });
  }
  function send() {
    if (!on() || !v) return;
    if (wait) { sawPlane(wait.hex); wait = null; }
    const b = body(); let ok = false;
    try { ok = !!navigator.sendBeacon && navigator.sendBeacon(api() + "/visit", new Blob([b], { type: "text/plain" })); } catch {}
    if (!ok) { try { fetch(api() + "/visit", { method: "POST", body: b, keepalive: true, headers: { "Content-Type": "text/plain" } }).catch(() => {}); } catch {} }
    planesBuf = []; toolsBuf = []; followBuf = []; if (linkNow !== undefined) { linkSent = true; linkNow = undefined; }
  }
  document.addEventListener("visibilitychange", () => { if (document.hidden) { pause(); send(); } else begin(); });
  addEventListener("pagehide", () => { if (shownAt) { pause(); send(); } });
  setInterval(() => { if (!document.hidden) send(); }, 300000);
  const start = () => { begin(); link().then(l => { linkNow = l; }); setTimeout(() => { if (!document.hidden) send(); }, 20000); };

  // ---------- מחיקה: מפסיקים לשלוח מיד, ומנסים שוב בכניסה הבאה אם אין חיבור ----------
  async function wipe(id) {
    const r = await fetch(api() + "/visit/forget", { method: "POST", body: JSON.stringify({ id }), headers: { "Content-Type": "text/plain" } });
    if (!r.ok) throw new Error(r.status);
  }
  // del = כרטיסים שעוד לא נמחקו מהשרת. כל אחד יוצא מהרשימה רק אחרי שהשרת אישר
  const owed = s => Array.isArray(s.del) ? s.del : [];
  async function wipeOwed() {
    for (const id of owed(st())) { await wipe(id); const n = st(), left = owed(n).filter(x => x !== id); delete n.del; store.set(KEY, { ...n, ...(left.length ? { del: left } : {}) }); }
  }
  async function forget() {
    const s = st(), del = [...new Set([...owed(s), ...(s.id ? [s.id] : [])])].slice(-10);
    v = null; shownAt = 0; planesBuf = []; toolsBuf = []; followBuf = []; linkSent = false;
    try { sessionStorage.removeItem(SS); } catch {}
    store.set(KEY, { on: false, asked: s.asked || Date.now(), ...(del.length ? { del } : {}) });
    await wipeOwed();
  }
  function agree() { const del = owed(st()); store.set(KEY, { on: true, id: newId(), asked: Date.now(), ...(del.length ? { del } : {}) }); wipeOwed().catch(() => {}); follow = null; start(); }

  // ---------- הסכמה והגדרה ----------
  const busy = () => [...document.querySelectorAll("#welcome,#whatsnew,#feedback-modal,#sheet,#nearlist,#alerts-sheet,#album-sheet,#settings,#discover,.kid,#kids-panel")].some(el => !el.hidden && el.getClientRects().length) || document.querySelector(".modal-backdrop:not([hidden])");
  function ask(n = 0) {
    const s = st(), u = store.get("sky-usage", {}) || {};
    if (DEMO || s.on != null || s.asked) return;
    if (!n && !(u.asked && Date.now() - u.asked > 12 * 3600000)) return; // שאלה אחת בכל ביקור: קודם הנתונים האנונימיים, וזו ביום אחר
    if (busy() || !window.skyIdeas2?.modal) { if (n < 20) setTimeout(() => ask(n + 1), 15000); return; }
    setSt({ asked: Date.now() });
    window.skyIdeas2.modal(tx("ask"), `<p>${esc(tx("body"))}</p><p>${esc(tx("body2"))} <a href="privacy.html">${esc(tx("more"))}</a></p><div class="u-row"><button class="c-no">${esc(tx("no"))}</button><button class="c-yes">${esc(tx("yes"))}</button></div>`, (e, b, close) => {
      if (e.target.closest(".c-yes")) { agree(); syncSw(); close(); note(tx("thanks"), false, "explain"); }
      else if (e.target.closest(".c-no")) { setSt({ on: false }); syncSw(); close(); }
    });
  }
  const syncSw = () => { const el = $("card-sw"); if (el) el.checked = on(); };
  function setting() {
    const at = $("usage-hint"); if (!at || $("card-sw")) return;
    at.insertAdjacentHTML("afterend", `<label class="line"><span id="card-lbl">${esc(tx("sw"))}</span><input type="checkbox" class="sw" id="card-sw"></label><p class="hint" id="card-hint">${esc(tx("hint"))}</p>`);
    syncSw();
    $("card-sw").addEventListener("change", async e => {
      if (DEMO) { e.target.checked = false; return; }
      if (e.target.checked) { agree(); note(tx("thanks"), false, "explain"); return; }
      try { await forget(); note(tx("gone"), false, "explain"); } catch { note(tx("fail"), false, "explain"); }
    });
  }
  addEventListener("skylang", () => { if ($("card-lbl")) { $("card-lbl").textContent = tx("sw"); $("card-hint").textContent = tx("hint"); } });
  setting();
  if (!DEMO) wipeOwed().catch(() => {});
  if (on()) start(); else setTimeout(ask, 25000);
  window.skyCard = { forget, state: st, on };
})();
