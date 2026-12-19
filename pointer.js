// "Where is it in the sky?": point the phone and an arrow shows which way to turn and how high to look.
// Loaded only when the button is tapped, so it doesn't weigh on the first load.
// openSkyPointer({ target: () => ({ bearing, elev, name }) | null, lang, close, noSensor, onClose })
(function () {
  const TX = {
    he: { ahead: "הוא בכיוון הזה", right: "תסתובב ימינה", left: "תסתובב שמאלה", up: "הרם את הטלפון לכ-{d}° מעל האופק", upOk: "בדיוק בגובה הנכון" },
    en: { ahead: "It's this way", right: "Turn right", left: "Turn left", up: "Raise the phone to about {d}° above the horizon", upOk: "Right at the right height" }
  };
  let el = null, stop = null, onKey = null, onCloseCb = null;
  const norm = d => ((d % 360) + 540) % 360 - 180; // -180..180
  window.openSkyPointer = async function (opts) {
    closeSkyPointer();
    const tx = { ...(TX[opts.lang] || TX.en), close: opts.close, noSensor: opts.noSensor };
    el = document.createElement("div");
    el.className = "skyptr";
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-modal", "true");
    el.style.cssText = "position:fixed;inset:0;z-index:1006;background:rgba(10,18,32,.94);color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;padding:24px;text-align:center;font-size:18px";
    el.innerHTML = '<div class="sp-name" style="font-weight:700;font-size:20px"></div>'
      + '<svg viewBox="-60 -60 120 120" width="220" height="220" aria-hidden="true"><circle r="56" fill="none" stroke="rgba(255,255,255,.25)" stroke-width="2"/>'
      + '<g class="sp-arrow"><path d="M0-50 14-18H5V40H-5V-18H-14z" fill="#eda100"/></g></svg>'
      + '<div class="sp-turn" aria-live="polite"></div><div class="sp-up"></div>'
      + '<button class="sp-x" style="min-height:48px;min-width:140px;border-radius:24px;border:0;font-size:17px;font-weight:700"></button>';
    el.querySelector(".sp-x").textContent = tx.close;
    onCloseCb = opts.onClose || null;
    const finish = () => { const cb = onCloseCb; onCloseCb = null; closeSkyPointer(); cb && cb(); }; // סגירה אחת, פוקוס חוזר לכפתור "בשמיים?"
    el.querySelector(".sp-x").addEventListener("click", finish);
    onKey = e => { if (e.key === "Escape") { e.stopImmediatePropagation(); e.preventDefault(); finish(); } }; // Escape סוגר רק את המצפן, לא את כרטיס המטוס מאחור
    document.addEventListener("keydown", onKey, true);
    document.body.appendChild(el);
    el.querySelector(".sp-x").focus();
    const turn = el.querySelector(".sp-turn"), up = el.querySelector(".sp-up"), arrow = el.querySelector(".sp-arrow");
    // iOS asks for permission on a tap; Android gives the compass without asking
    try {
      if (typeof DeviceOrientationEvent !== "undefined" && typeof DeviceOrientationEvent.requestPermission === "function") {
        if (await DeviceOrientationEvent.requestPermission() !== "granted") { turn.textContent = tx.noSensor; return; }
      }
    } catch { turn.textContent = tx.noSensor; return; }
    let got = false, lastSay = "";
    const onOri = e => {
      const tg = opts.target();
      if (!el || !tg) return;
      let heading = null;
      if (typeof e.webkitCompassHeading === "number") heading = e.webkitCompassHeading; // iOS: degrees from north
      else if (e.absolute && typeof e.alpha === "number") heading = (360 - e.alpha) % 360;
      if (heading == null) return;
      got = true;
      const so = screen.orientation && typeof screen.orientation.angle === "number" ? screen.orientation.angle : 0;
      const diff = norm(tg.bearing - (heading + so));
      arrow.setAttribute("transform", `rotate(${diff.toFixed(1)})`);
      el.querySelector(".sp-name").textContent = tg.name || "";
      // how high: the back of the phone points at beta-90 degrees above the horizon
      const tilt = typeof e.beta === "number" ? e.beta - 90 : null;
      const say = Math.abs(diff) <= 12 ? tx.ahead : diff > 0 ? tx.right : tx.left;
      if (say !== lastSay) { turn.textContent = say; lastSay = say; }
      const want = Math.round(tg.elev);
      up.textContent = tg.elev > 0 ? (tilt != null && Math.abs(tilt - want) <= 8 ? tx.upOk : tx.up.replace("{d}", want)) : "";
    };
    const evName = "ondeviceorientationabsolute" in window ? "deviceorientationabsolute" : "deviceorientation";
    window.addEventListener(evName, onOri);
    stop = () => window.removeEventListener(evName, onOri);
    setTimeout(() => { if (el && !got) turn.textContent = tx.noSensor; }, 2500);
  };
  window.closeSkyPointer = function () {
    if (onKey) { document.removeEventListener("keydown", onKey, true); onKey = null; }
    if (stop) { stop(); stop = null; }
    if (el) { el.remove(); el = null; }
  };
})();
