// השמיים מעלינו 2.47, תיקון 30: גיבוי לספריית המפה.
// רץ מיד אחרי Leaflet מ-unpkg. אם הוא לא נטען (רשת חוסמת, תקלה ב-unpkg), טוענים עותק מקומי זהה (vendor/, BSD-2).
// אם גם הוא לא נטען, מציגים רשימת מטוסים פשוטה במקום מסך ריק.
(function () {
  if (window.L) return;
  var src = (document.currentScript && document.currentScript.src) || "";
  if (!/\?2$/.test(src)) {
    document.write('<link rel="stylesheet" href="vendor/leaflet.css"><script src="vendor/leaflet.js"><\/script><script src="lf.js?2"><\/script>');
    return;
  }
  window.SKY_NOMAP = true;
  var he = document.documentElement.lang !== "en";
  var T = he ? { t: "המפה לא נטענה", s: "אפשר לראות כאן את המטוסים הקרובים. נסו לרענן בעוד רגע.", r: "לרענן", km: "ק\"מ", none: "אין כרגע מטוסים קרובים, או שהנתונים לא הגיעו.", ft: "מ'" }
    : { t: "The map didn't load", s: "Here are the nearby planes. Try refreshing in a moment.", r: "Refresh", km: "km", none: "No nearby planes right now, or the data didn't arrive.", ft: "m" };
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function km(a, b) { var ky = 111.13, kx = 111.32 * Math.cos(a[0] * Math.PI / 180); return Math.hypot((a[0] - b[0]) * ky, (a[1] - b[1]) * kx); }
  function draw(box, me) {
    var api = (typeof API_URL === "string" ? API_URL : "/api").replace(/\/$/, "");
    var g = function (x) { return (Math.round(x * 20) / 20).toFixed(2); }; // אותה רשת כמו האפליקציה, כדי לחלוק מטמון בשרת
    fetch(api + "/planes?lat=" + g(me[0]) + "&lon=" + g(me[1]), { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      var list = ((j && j.ac) || []).filter(function (a) { return typeof a.lat === "number" && typeof a.lon === "number"; })
        .map(function (a) { return { n: (a.flight || a.r || a.hex || "").trim(), t: a.t || "", d: km(me, [a.lat, a.lon]), alt: a.alt_baro }; })
        .sort(function (a, b) { return a.d - b.d; }).slice(0, 30);
      box.innerHTML = list.length ? "<ul>" + list.map(function (p) { return "<li><b>" + esc(p.n) + "</b> " + esc(p.t) + " · " + p.d.toFixed(1) + " " + T.km + (typeof p.alt === "number" ? " · " + Math.round(p.alt * 0.3048) + " " + T.ft : "") + "</li>"; }).join("") + "</ul>" : "<p>" + T.none + "</p>";
    }).catch(function () { box.innerHTML = "<p>" + T.none + "</p>"; });
  }
  addEventListener("DOMContentLoaded", function () {
    var me = [32.0853, 34.7818];
    try { var s = JSON.parse(localStorage.getItem("sky-settings") || "{}"); if (s && Array.isArray(s.me) && isFinite(s.me[0]) && isFinite(s.me[1])) me = s.me; } catch (e) {}
    var m = document.getElementById("map");
    var sec = document.createElement("section");
    sec.className = "nomap"; sec.setAttribute("role", "region"); sec.setAttribute("aria-labelledby", "nomap-h");
    sec.innerHTML = '<h1 id="nomap-h">' + T.t + "</h1><p>" + T.s + '</p><button class="wide" id="nomap-r">' + T.r + '</button><div class="nomap-list" aria-live="polite"></div>';
    (m && m.parentNode ? m.parentNode : document.body).insertBefore(sec, m || null);
    if (m) m.hidden = true;
    var nav = document.querySelector(".bottomnav"); if (nav) nav.hidden = true; // app.js לא רץ בלי מפה, אז הסרגל לא היה עושה כלום
    document.getElementById("nomap-r").addEventListener("click", function () { location.reload(); });
    draw(sec.querySelector(".nomap-list"), me);
  });
})();
