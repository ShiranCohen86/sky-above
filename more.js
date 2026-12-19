// השמיים מעלינו - חלקים שלא צריך בפתיחה הראשונה: משוב, מה חדש, נתוני דוגמה, שיתוף, היסטוריית התראות ואלבום.
// מחרוזות שרק הקובץ הזה צריך (משוב, היסטוריה, שיתוף ואלבום), כדי שלא יכבידו על הפתיחה
// איחוד דיווחי מקורות (עותק זהה ל-lib/merge.mjs, טסט משותף שומר על זהות)
function mergeReports(list) {
  list = (Array.isArray(list) ? list : []).filter(a => a && Number.isFinite(a.lat) && Number.isFinite(a.lon));
  if (!list.length) return {};
  const ky = la => 111.13292 - 0.55982 * Math.cos(2 * la * Math.PI / 180), kx = la => Math.max(5, 111.32 * Math.cos(la * Math.PI / 180));
  const dlon = (a, b) => ((a - b + 540) % 360) - 180;
  const at = a => {
    const age = Math.min(a.seen_pos || 0, 60), d = (a.gs || 0) * 1.852 / 3600 * age, r = (a.track ?? a.true_heading ?? 0) * Math.PI / 180;
    return [a.lat + Math.cos(r) * d / ky(a.lat), a.lon + Math.sin(r) * d / kx(a.lat)];
  };
  const dist = (a, b) => { const [la, lo] = at(a), [lb, lob] = at(b); return Math.hypot((la - lb) * ky(la), dlon(lo, lob) * kx(la)); };
  const score = a => list.filter(b => dist(a, b) <= 5).length;
  const rank = a => a.src === "opensky" ? 2.5 : ({ adsb_icao: 0, adsb_icao_nt: 1, adsb_other: 1, mlat: 3, mode_s: 3, tisb_icao: 4, tisb_other: 4 })[a.type] ?? 2; // mode_s: מיקום MLAT; opensky: ADS-B מצטבר
  const best = [...list].sort((x, y) => score(y) - score(x) || rank(x) - rank(y) || (x.seen_pos ?? 99) - (y.seen_pos ?? 99))[0];
  const out = { ...best };
  const rival = list.find(a => a !== best && score(a) === score(best) && rank(a) === rank(best) && dist(a, best) > 5
    && Math.abs((a.seen_pos ?? 99) - (best.seen_pos ?? 99)) <= 20 && (a.seen_pos ?? 99) <= 60);
  if (rival) out.disputed = 1; else delete out.disputed;
  for (const f of ["flight", "r", "t", "desc", "category", "gs", "track", "alt_baro", "dbFlags", "ownOp", "squawk", "emergency"])
    if (out[f] == null) {
      const donor = list.find(a => a[f] != null && a[f] !== "ground" && (a.seen_pos ?? 0) <= 60 && dist(a, best) <= 5);
      if (donor) out[f] = donor[f];
    }
  return out;
}
Object.assign(TXT.he, { fbSent: "תודה! התגובה נשלחה.", fbFail: "לא הצלחתי לשלוח את התגובה. נסה שוב בעוד רגע.", fbMany: "שלחת הרבה תגובות. אפשר לשלוח עוד בעוד שעה.", fbShort: "כתוב קודם מה היית רוצה לשפר.", recentEmpty: "עוד לא היו התראות.", shareCopied: "הקישור הועתק", shareHead: "✈️ {name} בשמיים עכשיו", albumProg: "אספת {n} מתוך {total} סוגי מטוסים", albumEmpty: "האלבום עוד ריק. לחצו על מטוס במפה כדי לקבל את המדבקה הראשונה.", albumOnce: "ראית פעם אחת", albumTimes: "ראית {n} פעמים" });
Object.assign(TXT.en, { fbSent: "Thanks! Your feedback was sent.", fbFail: "I couldn't send your feedback. Try again in a moment.", fbMany: "You've sent a lot of feedback. You can send more in an hour.", fbShort: "Write what you'd like improved first.", recentEmpty: "No alerts yet.", shareCopied: "Link copied", shareHead: "✈️ {name} in the sky right now", albumProg: "You collected {n} of {total} plane types", albumEmpty: "The album is empty. Tap a plane on the map to get your first sticker.", albumOnce: "Seen once", albumTimes: "Seen {n} times" });
// עיצוב האלבום וההיסטוריה: רק כשהקובץ הזה נטען, כדי שלא יכביד על הפתיחה
document.head.appendChild(Object.assign(document.createElement("style"), { textContent: ".recent-row{width:100%;display:flex;align-items:center;gap:11px;text-align:start;background:var(--bg);border:1px solid var(--line);border-radius:14px;padding:10px 14px;min-height:52px;margin-bottom:6px}\n.album-bar{height:10px;border-radius:999px;background:var(--line);overflow:hidden;margin-bottom:12px}\n.album-bar div{height:100%;background:#eda100}\n.album-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(104px,1fr));gap:8px}\n.sticker{display:flex;flex-direction:column;align-items:center;gap:4px;text-align:center;background:var(--bg);border:1px solid var(--line);border-radius:14px;padding:10px 6px}\n.sticker svg{width:42px;height:42px}\n.sticker svg path,.sticker svg .eng{fill:var(--c)}\n.sticker svg .rotor{fill:none;stroke:var(--c);stroke-width:1.1;stroke-linecap:round}\n.sticker b{font-size:13px;line-height:1.3}\n.sticker small{font-size:12px;opacity:.75}" }));
// נטען מ-app.js דרך more() רק כשפותחים אחד מהם, כדי שהקובץ הראשי יישאר קטן. משתמש בפונקציות של app.js.
// מודל משוב אחד, נפתח מהכפתור העגול במסך הראשי וגם מההגדרות
// var ולא let/const, ומאזינים רק פעם אחת: אם loadJs ניסה שוב אחרי timeout
// והסקריפט הישן רץ באיחור, ביצוע שני לא מכפיל מאזינים ולא נופל על הכרזה כפולה.
var moreOnce = !window.__skyMore; window.__skyMore = true;
var fbReturnFocus = null, fbCloseTimer = null;
function openFeedback(trigger) {
  clearTimeout(fbCloseTimer);
  fbReturnFocus = trigger || document.activeElement;
  $("fb-status").textContent = "";
  $("feedback-modal").hidden = false;
  $("fb-text").focus();
}
function closeFeedback() {
  clearTimeout(fbCloseTimer);
  $("feedback-modal").hidden = true;
  if (fbReturnFocus && fbReturnFocus.isConnected) fbReturnFocus.focus();
  fbReturnFocus = null;
}
// פתיחת המודל בבעלות app.js (הוא טוען את הקובץ הזה עצל); מאזין כפול כאן פתח אותו פעמיים
if (moreOnce) $("fb-close").addEventListener("click", closeFeedback);
if (moreOnce) $("fb-cancel").addEventListener("click", closeFeedback);
if (moreOnce) $("feedback-modal").addEventListener("click", e => { if (e.target === e.currentTarget) closeFeedback(); });
if (moreOnce) $("feedback-modal").addEventListener("keydown", e => {
  if (e.key !== "Tab") return; // מלכודת פוקוס בתוך המודל
  const items = [...$("feedback-modal").querySelectorAll("button, textarea, input")].filter(el => !el.disabled);
  const first = items[0], last = items[items.length - 1];
  if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
});
if (moreOnce) $("fb-btn").addEventListener("click", async () => {
  const b = $("fb-btn"), el = $("fb-status"), box = $("fb-text"), raw = box.value.trim();
  if (raw.length < 3) { el.textContent = t("fbShort"); box.focus(); return; }
  const kind = document.querySelector('input[name="fb-kind"]:checked')?.value || "idea";
  const dev = (navigator.userAgentData?.platform || (/Android|iPhone|iPad|Windows|Mac|Linux/.exec(navigator.userAgent) || ["?"])[0]) + (matchMedia("(display-mode: standalone)").matches ? " app" : "");
  const text = `[${kind}] ${raw}\n(${typeof APP_VERSION === "string" ? APP_VERSION : "?"} · ${dev})`; // גרסה ומכשיר, כדי שאפשר יהיה לשחזר
  b.disabled = true; el.textContent = "";
  try {
    // timeout: שליחה תקועה לא משאירה כפתור disabled לנצח (ממצא 15)
    const r = await fetch(pushApi() + "/feedback", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text, lang: S.lang }), signal: AbortSignal.timeout ? AbortSignal.timeout(10000) : undefined });
    el.textContent = r.ok ? t("fbSent") : t(r.status === 429 ? "fbMany" : "fbFail");
    if (r.ok) { box.value = ""; fbCloseTimer = setTimeout(closeFeedback, 1600); }
  } catch { el.textContent = t("fbFail"); }
  finally { b.disabled = false; }
});

var TEMPL = [["ELY", "B789"], ["ISR", "A320"], ["WZZ", "A21N"], ["UAE", "A388"], ["IAF", "F16"], ["IAF", "F35"], ["ICL", "B744"], ["DLH", "A346"], ["", "C172"], ["", "EC35"], ["RYR", "B738"], ["RCH", "C17"]];
var demo = null;
function demoData() {
  if (!demo) demo = TEMPL.map(([pre, ty], i) => { const a = i * 0.52, d = 15 + i * 6, c = ACINFO[ty].c; return { hex: ("d0000" + i.toString(16)).slice(-6), flight: pre ? pre + (100 + i * 37) : "", r: pre ? "" : "4X-C" + "ABDEFGHK"[i % 8] + "Z", t: ty, dbFlags: ["IAF", "RCH"].includes(pre) ? 1 : 0, lat: me[0] + Math.cos(a) * d / KY(), lon: me[1] + Math.sin(a) * d / KX(), track: (a * 180 / Math.PI + 180 + (i % 3 - 1) * 8) % 360, gs: c === "fighter" ? 600 : c === "small" ? 100 : c === "heli" ? 120 : 430, alt_baro: c === "small" || c === "heli" ? 1500 : 20000 + i * 1500, ...(pre === "DLH" ? { squawk: "7700" } : {}) }; }); // מטוס אחד במצוקה, כדי לראות איך זה נראה
  for (const a of demo) { const d = a.gs * 1.852 / 3600 * 8, r = a.track * Math.PI / 180; a.lat += Math.cos(r) * d / KY(); a.lon += Math.sin(r) * d / KX(); if (Math.hypot((a.lat - me[0]) * KY(), (a.lon - me[1]) * KX()) > 95) a.track = (a.track + 180) % 360; }
  return demo;
}

function showWhatsNew() {
  if (DEMO || typeof APP_VERSION === "undefined") return;
  const seen = store.get("sky-seen-version", null);
  if (seen == null && !HAD_SETTINGS) { store.set("sky-seen-version", APP_VERSION); return; } // משתמש חדש: לא מציקים
  const entries = whatsNewEntries(seen);
  if (!entries.length) return;
  $("whatsnew-body").innerHTML = entries.map(e =>
    `<p class="ver">${esc(e.version)} · ${esc(e.date)}</p><ul>${(e[S.lang] || e.he).map(i => `<li>${esc(i)}</li>`).join("")}</ul>`).join("");
  $("whatsnew").hidden = false;
  $("whatsnew-ok").focus();
}
if (moreOnce) $("whatsnew-ok").addEventListener("click", () => {
  $("whatsnew").hidden = true;
  store.set("sky-seen-version", APP_VERSION); // נשמר רק אחרי סגירה
});

function shareText(p) {
  const r = EXTRA.get(p.hex)?.route, pl = a => a?.city || a?.name || a?.iata || "", n = x => Math.round(x).toLocaleString("en-US"), name = label(p);
  return [t("shareHead", { name }), typeName(p) + (p.call && p.call !== name ? " · " + p.call : ""),
    r && pl(r.from) && pl(r.to) ? t("pnRoute", { a: pl(r.from), b: pl(r.to) }) : "",
    p.altM > 0 && p.gsKnown ? t("pnAlt", { m: n(p.altM), kmh: n(p.kmh) }) : ""].filter(Boolean).map(dirLine).join("\n");
}
async function sharePlane(hex) {
  const url = location.origin + location.pathname + "?focus=" + encodeURIComponent(hex);
  const p = planes.get(hex), title = p ? label(p) : t("title"), text = p ? shareText(p) : "";
  try { if (navigator.share) { await navigator.share({ title, text, url }); return; } throw 0; }
  catch (e) {
    if (e?.name === "AbortError") return; // המשתמש סגר את חלון השיתוף
    try { await navigator.clipboard.writeText(text ? text + "\n" + url : url); note(t("shareCopied"), false, "explain"); } catch {}
  }
}

async function drawRecent() {
  const box = $("recent"); if (!box) return;
  let list = store.get("sky-recent", []);
  try { // התראות פוש שהגיעו כשהאפליקציה סגורה נשמרו ב-cache על ידי ה-SW
    const r = await (await caches.open("sky-recent")).match("recent");
    if (r) {
      const swList = await r.json();
      const seen = new Set(list.map(x => x.hex + x.at));
      list = [...swList.filter(x => !seen.has(x.hex + x.at)), ...list].sort((a, b) => b.at - a.at).slice(0, 10);
      store.set("sky-recent", list);
    }
  } catch {}
  box.innerHTML = list.length ? list.map(r => {
    const c = catById(r.cat);
    const when = new Date(r.at).toLocaleTimeString(S.lang === "he" ? "he-IL" : "en-US", { hour: "2-digit", minute: "2-digit" });
    return `<button class="recent-row" data-hex="${esc(r.hex)}"><span aria-hidden="true">${c ? c.icon : ""}</span><span class="near-main"><b><bdi>${esc(r.name)}</bdi></b><small><bdi>${esc(r.type)}</bdi></small></span><span class="near-meta">${esc(when)}</span></button>`;
  }).join("") : `<p class="hint">${esc(t("recentEmpty"))}</p>`;
}

function drawAlbum() {
  const album = albumGet(), total = new Set(Object.values(ACINFO).map(i => i.en)).size; // סוגים שונים לפי שם, בלי כפילויות קוד
  const codes = Object.keys(album).filter(k => ACINFO[k] && Number.isFinite(album[k]?.n)).sort((a, b) => (album[b].last || 0) - (album[a].last || 0));
  const pct = Math.round(codes.length / total * 100);
  $("album-body").innerHTML = `<p class="album-prog">${esc(t("albumProg", { n: codes.length, total }))}</p><div class="album-bar"><div style="width:${pct}%"></div></div>`
    + (codes.length ? `<div class="album-grid">${codes.map(k => {
      const i = ACINFO[k], g = planeGroup({ info: i, pre: "" });
      return `<div class="sticker"><svg viewBox="-10 -10 20 20" aria-hidden="true" style="--c:${GROUPS[g].color}">${shapeFor(g)}</svg><b><bdi>${esc((S.lang === "he" && i.n) || i.en || k)}</bdi></b><small>${esc(t(album[k].n === 1 ? "albumOnce" : "albumTimes", { n: album[k].n }))}</small></div>`;
    }).join("")}</div>` : `<p class="hint">${esc(t("albumEmpty"))}</p>`);
}
// ---------- עקבות ומסלול על המפה ----------
// קו העקבות צבוע לפי הגובה: נמוך כתום, באמצע ירוק, גבוה כחול וסגול.
// קו מקווקו מחבר את שדה היציאה אל תחילת העקבות, ואת המטוס אל שדה הנחיתה.
var altColor = m => m == null ? "#64748b" : `hsl(${Math.round(20 + Math.min(Math.max(m, 0), 12500) / 12500 * 250)},95%,55%)`; // גובה חסר אינו גובה נמוך
function arc(a, b, n = 48) {
  const R = Math.PI / 180, [p1, l1, p2, l2] = [a[0] * R, a[1] * R, b[0] * R, b[1] * R];
  const d = 2 * Math.asin(Math.sqrt(Math.sin((p2 - p1) / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin((l2 - l1) / 2) ** 2));
  if (!d) return [a, b];
  const out = [];
  for (let i = 0; i <= n; i++) {
    const f = i / n, A = Math.sin((1 - f) * d) / Math.sin(d), B = Math.sin(f * d) / Math.sin(d);
    const x = A * Math.cos(p1) * Math.cos(l1) + B * Math.cos(p2) * Math.cos(l2), y = A * Math.cos(p1) * Math.sin(l1) + B * Math.cos(p2) * Math.sin(l2), z = A * Math.sin(p1) + B * Math.sin(p2);
    out.push([Math.atan2(z, Math.hypot(x, y)) / R, Math.atan2(y, x) / R]);
  }
  for (let i = 1; i < out.length; i++) while (out[i][1] - out[i - 1][1] > 180) out[i][1] -= 360; // בלי קפיצה מעבר לקו התאריך
  for (let i = 1; i < out.length; i++) while (out[i - 1][1] - out[i][1] > 180) out[i][1] += 360;
  return out;
}
// ממזג היסטוריית OpenSky עם נקודות שנאספו מאז פתיחת האפליקציה, בלי כפילות בסוף
function mergeTrail(hist, session) {
  if (!hist?.length) return session || [];
  if (!session?.length) return hist;
  const end = hist[hist.length - 1];
  const extra = session.filter(pt => Math.hypot((pt[0] - end[0]) * kyAt(pt[0]), (pt[1] - end[1]) * kxAt(pt[0])) > 1);
  return [...hist, ...extra];
}
function trailSegs(segs) {
  for (const [pts] of segs) L.polyline(pts, { color: "#ffffff", weight: 8, opacity: .9, interactive: false, lineJoin: "round", lineCap: "round" }).addTo(trackLayer);
  for (const [pts, color] of segs) L.polyline(pts, { color, weight: 4.5, opacity: .98, interactive: false, lineJoin: "round", lineCap: "round" }).addTo(trackLayer);
}
function clearTrack() { if (trackLayer) map.removeLayer(trackLayer); if (liveSeg) map.removeLayer(liveSeg); trackLayer = liveSeg = null; }
function drawTrack() {
  const p = planes.get(tracked);
  if (!p) { clearTrack(); tracked = null; return; }
  const here = [p.lat, p.lon];
  const tr = mergeTrail(EXTRA.get(p.hex)?.track?.points, p.trail || []);
  if (trailDirty || !trackLayer) {
    trailDirty = false;
    if (trackLayer) map.removeLayer(trackLayer);
    trackLayer = L.layerGroup().addTo(map);
    const r = EXTRA.get(p.hex)?.route, ok = a => a && a.lat != null && a.lon != null;
    const arcLine = (pts, color, cls) => {
      L.polyline(pts, { color: "#ffffff", weight: 5, opacity: .75, interactive: false }).addTo(trackLayer);
      return L.polyline(pts, { color, weight: 2.5, opacity: .95, dashArray: "5 6", interactive: false, className: cls }).addTo(trackLayer);
    };
    if (ok(r?.from)) {
      arcLine(arc([r.from.lat, r.from.lon], tr[0] || here), "#7c3aed", "fromline");
      L.marker([r.from.lat, r.from.lon], { icon: L.divIcon({ className: "", html: `<div class="apt from">${esc(r.from.iata || r.from.icao)}</div>`, iconSize: [0, 0] }), interactive: false }).addTo(trackLayer);
    }
    if (ok(r?.to)) {
      arcLine(arc(here, [r.to.lat, r.to.lon]), "#16233f", "toline");
      L.marker([r.to.lat, r.to.lon], { icon: L.divIcon({ className: "", html: `<div class="apt to">${esc(r.to.iata || r.to.icao)}</div>`, iconSize: [0, 0] }), interactive: false }).addTo(trackLayer);
    }
    // מקטעים רצופים באותו צבע מתאחדים; קודם קו מתאר לבן לכל העקבות, אז הצבע לפי גובה
    const segs = [];
    let seg = [], segColor = null;
    const flushSeg = () => { if (seg.length > 1) segs.push([seg, segColor]); seg = []; };
    for (let i = 1; i < tr.length; i++) {
      const color = altColor(tr[i][2]);
      if (color !== segColor) { flushSeg(); segColor = color; seg = [tr[i - 1].slice(0, 2)]; }
      seg.push(tr[i].slice(0, 2));
    }
    flushSeg();
    trailSegs(segs);
    trackBuilt = { hex: p.hex, n: tr.length, hist: EXTRA.get(p.hex)?.track?.points?.length || 0 };
    if (tr.length) { // נקודת התחלת העקבות ונקודות כיוון לאורך הדרך
      L.circleMarker(tr[0].slice(0, 2), { radius: 5, color: "#fff", weight: 2, fillColor: altColor(tr[0][2]), fillOpacity: 1, interactive: false }).addTo(trackLayer);
      for (let i = 12; i < tr.length - 1; i += 12)
        L.circleMarker(tr[i].slice(0, 2), { radius: 3, color: "#fff", weight: 1.5, fillColor: altColor(tr[i][2]), fillOpacity: 1, interactive: false }).addTo(trackLayer);
    }
  }
  else if (trailGrew && trackBuilt?.hex === p.hex && trackBuilt.hist === (EXTRA.get(p.hex)?.track?.points?.length || 0) && tr.length > trackBuilt.n) {
    // נקודות חדשות בסוף העקבות: רק המקטעים החדשים, בלי לבנות מחדש מאות קווים
    const segs = [];
    for (let i = trackBuilt.n; i < tr.length; i++) segs.push([[tr[i - 1].slice(0, 2), tr[i].slice(0, 2)], altColor(tr[i][2])]);
    trailSegs(segs);
    trackBuilt.n = tr.length;
  }
  trailGrew = false;
  const lastPt = tr[tr.length - 1];
  if (lastPt) {
    const pts = [lastPt.slice(0, 2), here];
    if (liveSeg) liveSeg.setLatLngs(pts).setStyle({ color: altColor(p.altM) });
    else liveSeg = L.polyline(pts, { color: altColor(p.altM), weight: 4.5, opacity: .98, interactive: false }).addTo(map);
  }
  const to = trackLayer && trackLayer.getLayers().find(l => l.options && l.options.className === "toline");
  const r = EXTRA.get(p.hex)?.route;
  if (to && r?.to?.lat != null) to.setLatLngs(arc(here, [r.to.lat, r.to.lon]));
}

