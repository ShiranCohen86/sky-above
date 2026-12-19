// השמיים מעלינו - רעיונות שנבחרו ב-19.12.2026 (סבב שלישי): מתי הכי עמוס מעליך, שמיים ריקים מהרגיל, ויומן הטיסות שלי.
// נטען אחרי ideas2.js, ולא בפתיחה הראשונה. משתמש בפונקציות ובמשתנים של app.js, ובחלון (modal) של ideas2.js.
(function () {
  const TX = {
    he: {
      busy: "📊 מתי הכי עמוס", busyTitle: "📊 מתי הכי עמוס מעליך",
      busyHint: "כמה מטוסים יש בממוצע עד 15 ק\"מ ממך בכל שעה ביום. נאסף כשהאפליקציה פתוחה, ובשרת גם כשהיא סגורה אם הפעלת התראות לטלפון.",
      busyFew: "עוד אוסף נתונים. כדאי לחזור לכאן בעוד יום-יומיים, אז התמונה תהיה ברורה.",
      busyTop: "הכי עמוס: {h} (בערך {n} מטוסים בבת אחת)", busyLow: "הכי שקט ביום: {h} (בערך {n})", busyBest: "השעה הכי טובה לצפות לפני החושך: {h}",
      busyNow: "עכשיו: {c} מטוסים, ובדרך כלל בשעה הזו כ-{u}", busyNoData: "אין עדיין נתונים לשעה הזו",
      busyBased: "מבוסס על כ-{n} שעות של דגימה מהשבועיים האחרונים.",
      empty: "🌫️ השמיים ריקים מהרגיל: {c} מטוסים עד 15 ק\"מ ממך, ובדרך כלל בשעה הזו יש כ-{u}.",
      my: "✈️ הטיסות שלי", myTitle: "✈️ הטיסות שלי", myHint: "מספר הטיסה כמו שהוא בכרטיס, למשל LY315, והתאריך. נשמר רק בטלפון שלך.",
      myPh: "מספר טיסה", myFind: "לחפש", myAdd: "להוסיף ליומן", myBad: "זה לא נראה כמו מספר טיסה. נסו למשל LY315.",
      myLoading: "מחפש את המסלול…", myNone: "לא מצאתי מסלול לטיסה הזו. אולי מספר הטיסה השתנה מאז. נסו את המספר שבכרטיס.",
      myFound: "{f}: {r}, {km} ק\"מ", myEmpty: "עוד אין טיסות ביומן. הוסיפו את הטיסה הראשונה למעלה.",
      myStats: "{n} טיסות · {km} ק\"מ · {c} מדינות", myCountries: "מדינות: {c}", myDel: "למחוק את {f}", myDup: "הטיסה הזו כבר ביומן בתאריך הזה.",
      myDate: "תאריך", myGone: "{f} נמחקה מהיומן.", myUndo: "לבטל", busyNowLbl: "עכשיו", busySum: "הכי עמוס ב-{h}, בערך {n} מטוסים"
    },
    en: {
      busy: "📊 Busiest times", busyTitle: "📊 When it's busiest above you",
      busyHint: "How many planes are within 15 km of you on average, for each hour of the day. Collected while the app is open, and by the server even when it's closed if phone alerts are on.",
      busyFew: "Still collecting. Check back in a day or two for a clear picture.",
      busyTop: "Busiest: {h} (about {n} planes at once)", busyLow: "Quietest in the day: {h} (about {n})", busyBest: "Best time to watch before dark: {h}",
      busyNow: "Now: {c} planes, usually about {u} at this hour", busyNoData: "No data for this hour yet",
      busyBased: "Based on about {n} hours of samples from the last two weeks.",
      empty: "🌫️ The sky is emptier than usual: {c} planes within 15 km of you, usually about {u} at this hour.",
      my: "✈️ My flights", myTitle: "✈️ My flights", myHint: "The flight number as on your ticket, like LY315, and the date. Kept only on your phone.",
      myPh: "Flight number", myFind: "Look up", myAdd: "Add to my log", myBad: "That doesn't look like a flight number. Try LY315.",
      myLoading: "Looking up the route…", myNone: "I couldn't find a route for this flight. The number may have changed since. Try the number on your ticket.",
      myFound: "{f}: {r}, {km} km", myEmpty: "No flights in your log yet. Add your first one above.",
      myStats: "{n} flights · {km} km · {c} countries", myCountries: "Countries: {c}", myDel: "Delete {f}", myDup: "This flight is already in your log for that date.",
      myDate: "Date", myGone: "{f} was removed from your log.", myUndo: "Undo", busyNowLbl: "now", busySum: "Busiest at {h}, about {n} planes"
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
    if (!b || Math.hypot((b.lat - me[0]) * 111, (b.lon - me[1]) * 94) > 10) b = { lat: me[0], lon: me[1], day, ...blank() }; // מיקום חדש: מתחילים מחדש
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
      const sub = await (await navigator.serviceWorker.ready).pushManager.getSubscription();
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
  function busyText({ avg, samples }) {
    const have = avg.map((v, h) => [v, h]).filter(([v]) => v != null);
    if (have.length < 6) return { lines: [], few: true };
    const top = have.reduce((a, b) => b[0] > a[0] ? b : a), day = have.filter(([, h]) => h >= 7 && h <= 21);
    const low = day.length ? day.reduce((a, b) => b[0] < a[0] ? b : a) : null;
    const dusk = have.filter(([, h]) => h >= 7 && h <= 16); // לפני החושך בחורף
    const best = dusk.length ? dusk.reduce((a, b) => b[0] > a[0] ? b : a) : null;
    const lines = [tx("busyTop", { h: hh(top[1]), n: fmt(top[0]) })];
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
      const look = v == null ? `fill="none" stroke="currentColor" stroke-dasharray="2 2" stroke-width="1"` : `fill="${h === now ? "#eda100" : "var(--acc, #3b82f6)"}"`;
      return `<rect x="${h * 12 + 1}" y="${110 - ht}" width="10" height="${v == null ? 8 : ht}" rx="2" ${look}><title>${hh(h)}: ${v == null ? esc(tx("busyNoData")) : fmt(v)}</title></rect>`;
    }).join("");
    const lbl = [0, 6, 12, 18].map(h => `<text x="${h * 12 + 6}" y="126" font-size="11" text-anchor="middle" fill="currentColor">${hh(h)}</text>`).join("");
    // השעה הנוכחית מסומנת גם במילה, לא רק בצבע
    const nowLbl = `<text x="${now * 12 + 6}" y="10" font-size="10" font-weight="700" text-anchor="middle" fill="currentColor">${esc(tx("busyNowLbl"))}</text>`;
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
    if (!list.length) return `<p class="i3-muted">${esc(tx("myEmpty"))}</p>`;
    const st = myStats(list);
    return `<p class="i2-rec"><b>${esc(tx("myStats", { n: st.n, km: fmt(st.km), c: st.countries.length }))}</b>${st.countries.length ? `<small>${esc(tx("myCountries", { c: st.countries.join(", ") }))}</small>` : ""}</p>
      <div id="i3-map" class="i3-map"></div>` + list.map(x => `<p class="i2-rec i3-row"><span><b><bdi>${esc(x.f)}</bdi></b> · ${esc(x.date || "")}<br><bdi dir="ltr">${esc(place(x.from))} (${esc(x.from.iata)}) → ${esc(place(x.to))} (${esc(x.to.iata)})</bdi></span><button class="i3-del" data-del="${esc(x.id)}" aria-label="${esc(tx("myDel", { f: x.f }))}">✕</button></p>`).join("");
  }
  let mapObj = null;
  function drawMap(box) {
    const el = box.querySelector("#i3-map");
    if (mapObj) { try { mapObj.remove(); } catch {} mapObj = null; }
    if (!el || typeof L === "undefined") return;
    const list = mine();
    mapObj = L.map(el, { zoomControl: false, attributionControl: true, worldCopyJump: true });
    const l = (typeof LAYERS === "object" && (LAYERS[S.layer] || LAYERS.terrain)) || null;
    if (l) L.tileLayer(l.url, { maxZoom: 8, attribution: l.attr || "" }).addTo(mapObj);
    const all = [];
    for (const x of list) { const pts = gcPath(x.from, x.to); all.push(...pts); L.polyline(pts, { color: "#eda100", weight: 3, opacity: .9 }).addTo(mapObj); for (const a of [x.from, x.to]) L.circleMarker([a.lat, a.lon], { radius: 4, color: "#1e3a8a", fillOpacity: 1 }).addTo(mapObj).bindTooltip(a.iata || place(a)); }
    if (all.length) mapObj.fitBounds(all, { padding: [16, 16], maxZoom: 6 }); else mapObj.setView([32, 34.8], 3);
  }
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
      if (e.target.closest("#i3-undo") && undo) { store.set(MK, [...mine(), undo].slice(-500)); undo = null; msg.textContent = ""; b.querySelector("#i3-list").innerHTML = myList(); drawMap(b); b.querySelector("#i3-f").focus(); return; }
      if (e.target.closest("#i3-add") && pending) {
        pending.date = b.querySelector("#i3-d").value || pending.date; // התאריך כמו שהוא עכשיו, גם אם שונה אחרי החיפוש
        if (mine().some(x => x.f === pending.f && x.date === pending.date)) { msg.textContent = tx("myDup"); return; }
        store.set(MK, [...mine(), pending].slice(-500)); pending = null; msg.textContent = "";
        b.querySelector("#i3-f").value = ""; b.querySelector("#i3-list").innerHTML = myList(); drawMap(b); return;
      }
      if (!e.target.closest("#i3-go")) return;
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
    setTimeout(() => drawMap(box), 50); // אחרי שהחלון קיבל גודל
  }

  // ---------- כפתורים וקיצורים ----------
  const ACT = { busy, my: myFlights };
  const lab = s => esc(s).replace(/^(\p{Extended_Pictographic}\uFE0F?)\s*/u, '<span aria-hidden="true">$1</span> ');
  addEventListener("skylang", () => { for (const b of document.querySelectorAll("[data-i3]")) b.innerHTML = lab(tx(b.dataset.i3)); });
  function buildButtons() {
    const row = $("i2-row");
    if (!row || row.querySelector("[data-i3]")) return;
    row.insertAdjacentHTML("beforeend", ["busy", "my"].map(k => `<button data-i3="${k}">${lab(tx(k))}</button>`).join(""));
    row.addEventListener("click", e => { const b = e.target.closest("[data-i3]"); if (b) ACT[b.dataset.i3](); });
  }
  function shortcut() {
    const run = { busy, myflights: myFlights }[location.hash.slice(1)];
    if (!run) return;
    history.replaceState(null, "", "#home");
    run();
  }
  const css = document.createElement("style");
  css.textContent = `.i3-chart{width:100%;height:auto;color:var(--muted);margin:6px 0}.i3-muted{color:var(--muted)}
.i3-form{display:flex;gap:8px;flex-wrap:wrap}.i3-form input{flex:1 1 120px;min-height:44px;border-radius:12px;border:1px solid var(--line);padding:0 10px;font-size:16px;background:var(--bg);color:inherit}.i3-form button,#i3-add{min-height:44px;border-radius:12px;font-weight:700;padding:0 14px}
.i3-map{height:220px;border-radius:16px;overflow:hidden;margin:8px 0;border:1px solid var(--line)}
.i3-row{flex-direction:row!important;justify-content:space-between;align-items:center}.i3-del{min-width:44px;min-height:44px;border-radius:50%}`;
  document.head.appendChild(css);

  buildButtons();
  shortcut();
  addEventListener("hashchange", shortcut);
  sample();
  setInterval(() => { sample(); emptyCheck(); }, 60000);
  serverBusy();
  window.skyIdeas3 = { busy, busyAvg, busyText, chartSvg, sample, localBusy, emptyCheck, myFlights, myStats, gcKm, gcPath, lookup, cleanAp };
})();
