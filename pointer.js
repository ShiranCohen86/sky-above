// "Look here": full compass. Phone heading vs plane azimuth, arrow, verbal
// height/angle. Loaded only when the button is tapped (lazy, not first load).
// openSkyPointer({ target: () => ({ bearing, elev|null, km, name }) | null,
//   lang, close, noSensor, permission?: Promise<string>, onClose })
// Permission is requested by the caller inside the tap handler (iOS needs the
// user gesture; an async script load would lose it) — never on page load.
// No sensor / denied / desktop: honest static fallback (north-up dial, verbal
// direction + height, updated live), never a dead arrow pretending to track.
// Calibration: point the phone at the selected plane you actually see and
// follow it for a few seconds; the circular mean of (bearing - raw heading)
// is the compass deviation. It is stored only on this device, in the same
// sky-ideas camOff.h the camera mode already uses, so both get sharper
// together; it is never sent to the server (syncBody picks other keys).
(function () {
  const TX = {
    he: { title: "הסתכל כאן", ahead: "הוא בכיוון הזה — הסתכל קדימה", right: "תסתובב ימינה {d}°", left: "תסתובב שמאלה {d}°",
      face: "הטלפון פונה ל{dir} \u2066({d}°)\u2069", plane: "המטוס ב{dir} \u2066({d}°)\u2069", lookTo: "הסתכל לכיוון {dir} \u2066({d}°)\u2069",
      dirs: ["צפון", "צפון-מזרח", "מזרח", "דרום-מזרח", "דרום", "דרום-מערב", "מערב", "צפון-מערב"],
      up: "כ-{d}° מעל האופק", bands: ["קרוב לאופק", "נמוך בשמיים", "בערך באמצע השמיים", "גבוה בשמיים", "כמעט ממש מעליך"],
      tiltOk: "הטלפון בדיוק בגובה הנכון", raise: "הרם את הטלפון עוד כ-{d}°", lower: "הורד את הטלפון כ-{d}°",
      noElev: "גובה המטוס לא ידוע, אז אי אפשר לומר כמה להרים את המבט", dist: "מרחק {d} ק\"מ",
      waiting: "מחכה למצפן של הטלפון…", overhead: "הסתכל למעלה", gone: "המטוס כבר לא באזור",
      denied: "לא אושרה גישה למצפן, אז החץ לא עוקב אחרי הטלפון. הכיוון למעלה נכון לפי צפון.",
      noAns: "עדיין אין אישור למצפן, אז החץ לא עוקב אחרי הטלפון. הכיוון למעלה נכון לפי צפון, ואפשר לנסות שוב.",
      statik: "אין במכשיר או בדפדפן הזה מצפן זמין, אז החץ לא עוקב אחרי הטלפון. הכיוון למעלה נכון לפי צפון.",
      calib: "המצפן לא מדויק כרגע — נסה להזיז את הטלפון בצורת 8", retry: "לאפשר מצפן",
      calBtn: "🧭 כיול מצפן", calReset: "איפוס כיול", calStart: "התחל", calCancel: "ביטול",
      calExplain: "כוון את חלקו העליון של הטלפון אל המטוס הנבחר שאתה רואה, ועקוב אחריו לאט כ-5 שניות. נלמד את סטיית המצפן ונדייק את החץ. הכיול נשמר במכשיר הזה בלבד, ומשפר גם את מצב המצלמה.",
      calFollow: "עקוב אחרי המטוס לאט… עוד {s} שניות",
      calDone: "המצפן כויל: תיקון של \u2066{d}°\u2069 נשמר במכשיר הזה בלבד.",
      calAlready: "המצפן כבר מדויק — לא נמצאה סטייה שצריך לתקן.",
      calFail: "לא הצלחנו ללמוד כיול אמין מהמעקב הזה. הכיול הקודם נשאר. נסה שוב כשאתה רואה את המטוס בבירור ועוקב לאט.",
      calTooBig: "הסטייה שנמדדה גדולה מדי, אז לא שמרנו אותה — כנראה כוונת למטוס אחר. הכיול הקודם נשאר.",
      calOverhead: "המטוס כמעט מעליך או קרוב מאוד, והכיוון משתנה מהר מדי לכיול. בחר מטוס רחוק יותר ונסה שוב.",
      calGone: "המטוס כבר לא באזור, אז הכיול בוטל והכיול הקודם נשאר.",
      calActive: "כיול שמור במכשיר: תיקון \u2066{d}°\u2069",
      calResetDone: "הכיול אופס. המצפן חזר לקריאה הגולמית של המכשיר.",
      calNoSave: "לא הצלחנו לשמור את הכיול במכשיר, אז הוא יחול רק עד סגירת המסך הזה.",
      calResetFail: "לא הצלחנו לאפס את הכיול במכשיר, אז הוא נשאר כמו שהיה.",
      calBlockDemo: "אי אפשר לכייל במצב דוגמה — המטוסים לא אמיתיים, והכיול יישמר שגוי. צא מהדוגמה ובחר מטוס אמיתי שאתה רואה.",
      calBlockManual: "אי אפשר לכייל כשהמיקום ידני — הוא עלול לא להיות המקום שבו אתה עומד, והכיוון למטוס יחושב ממקום שגוי. עבור למיקום GPS ונסה שוב.",
      calBlockLoc: "אי אפשר לכייל בלי מיקום עדכני — הכיוון למטוס יחושב ממקום שגוי. סגור, רענן את המיקום ונסה שוב.",
      calBlockPlane: "נתוני המטוס לא עדכניים, אז הכיוון אליו לא אמין לכיול כרגע. חכה לעדכון או בחר מטוס אחר.",
      calBadSaved: "התיקון השמור במכשיר גדול מדי \u2066({d}°)\u2069 ולא הופעל — כנראה נשמר בטעות. אפשר לאפס אותו או לכייל מחדש." },
    en: { title: "Look here", ahead: "It's this way — look ahead", right: "Turn right {d}°", left: "Turn left {d}°",
      face: "Phone faces {dir} ({d}°)", plane: "Plane is {dir} ({d}°)", lookTo: "Look {dir} ({d}°)",
      dirs: ["north", "northeast", "east", "southeast", "south", "southwest", "west", "northwest"],
      up: "about {d}° above the horizon", bands: ["near the horizon", "low in the sky", "about halfway up the sky", "high in the sky", "almost right overhead"],
      tiltOk: "Phone is at just the right height", raise: "Raise the phone about {d}° more", lower: "Lower the phone about {d}°",
      noElev: "The plane's altitude is unknown, so we can't say how high to look", dist: "{d} km away",
      waiting: "Waiting for the phone compass…", overhead: "Look up", gone: "This plane already left the area",
      denied: "Compass access wasn't allowed, so the arrow can't follow your phone. The direction above is true by north.",
      noAns: "The compass has not been allowed yet, so the arrow can't follow your phone. The direction above is true by north, and you can try again.",
      statik: "No compass is available on this device or browser, so the arrow can't follow your phone. The direction above is true by north.",
      calib: "Compass looks inaccurate right now — try waving the phone in a figure-8", retry: "Enable compass",
      calBtn: "🧭 Calibrate compass", calReset: "Reset calibration", calStart: "Start", calCancel: "Cancel",
      calExplain: "Point the top of the phone at the selected plane you can see, and follow it slowly for about 5 seconds. We'll learn the compass deviation and sharpen the arrow. The calibration is saved on this device only, and also improves camera mode.",
      calFollow: "Follow the plane slowly… {s} more seconds",
      calDone: "Compass calibrated: a {d}° correction is saved on this device only.",
      calAlready: "Your compass is already accurate — no deviation worth correcting.",
      calFail: "We couldn't learn a reliable calibration from that follow. Your previous calibration stays. Try again when you can see the plane clearly and follow slowly.",
      calTooBig: "The measured deviation was too large to trust, so we didn't save it — you may have pointed at a different plane. Your previous calibration stays.",
      calOverhead: "The plane is almost overhead or very close, and its direction changes too fast to calibrate. Pick a farther plane and try again.",
      calGone: "The plane left the area, so calibration was cancelled and your previous calibration stays.",
      calActive: "Saved on this device: {d}° correction",
      calResetDone: "Calibration reset. The compass is back to the device's raw reading.",
      calNoSave: "We couldn't save the calibration on this device, so it applies only until you close this screen.",
      calResetFail: "We couldn't reset the calibration on this device, so it stays as it was.",
      calBlockDemo: "Can't calibrate in demo mode — these planes aren't real, and the calibration would be saved wrong. Exit the demo and pick a real plane you can see.",
      calBlockManual: "Can't calibrate with a manual location — it may not be where you're standing, so the direction to the plane would be worked out from the wrong place. Switch to GPS location and try again.",
      calBlockLoc: "Can't calibrate without a fresh location — the direction to the plane would be worked out from the wrong place. Close this, refresh your location and try again.",
      calBlockPlane: "This plane's data isn't fresh, so its direction isn't reliable enough to calibrate on right now. Wait for an update or pick another plane.",
      calBadSaved: "The correction saved on this device is too large ({d}°) and wasn't applied — it was probably saved by mistake. You can reset it or calibrate again." }
  };
  let el = null, stop = null, onKey = null, onCloseCb = null, timer = null;
  const norm = d => ((d % 360) + 540) % 360 - 180; // -180..180
  const fill = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? "");
  // כיול שמור: sky-ideas.camOff.h, אותו מפתח של מצב המצלמה (ideas2).
  // קוראים/כותבים בזהירות: JSON פגום לא נדרס (יש שם גם מקומות שמורים),
  // והטיית המצלמה p נשמרת כמו שהיא. שום דבר לא נשלח לשרת.
  const readIdeas = () => {
    try {
      const raw = localStorage.getItem("sky-ideas");
      if (!raw) return {};
      const o = JSON.parse(raw);
      return o && typeof o === "object" && !Array.isArray(o) ? o : null;
    } catch { return null; }
  };
  // תקרה: תיקון מעל 60° אינו סטיית מצפן אלא טעות (מטוס אחר/נגיעה שגויה
  // במצלמה). ערך שמור כזה לא מופעל, מוצגת אזהרה, ואפשר לאפס/לכייל מחדש.
  const CAP = 60, capped = v => Math.max(-CAP, Math.min(CAP, v));
  const loadOffset = () => {
    const h = readIdeas()?.camOff?.h;
    if (!Number.isFinite(h)) return { offset: 0, bad: 0 };
    const n = norm(h);
    return Math.abs(n) > CAP ? { offset: 0, bad: n } : { offset: n, bad: 0 };
  };
  const saveOffset = v => {
    const ideas = readIdeas();
    if (!ideas) return false;
    const p = Number.isFinite(ideas.camOff?.p) ? capped(ideas.camOff.p) : 0;
    if (!v && !p) delete ideas.camOff;
    else ideas.camOff = { h: Math.round(capped(v) * 10) / 10, p };
    try { localStorage.setItem("sky-ideas", JSON.stringify(ideas)); return true; } catch { return false; }
  };
  window.openSkyPointer = async function (opts) {
    window.closeSkyPointer();
    const tx = { ...(TX[opts.lang] || TX.en), close: opts.close, noSensor: opts.noSensor };
    const dirName = d => tx.dirs[Math.round(((d % 360) + 360) % 360 / 45) % 8];
    const band = e => tx.bands[e < 8 ? 0 : e < 25 ? 1 : e < 45 ? 2 : e < 65 ? 3 : 4];
    el = document.createElement("div");
    el.className = "skyptr";
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-modal", "true");
    el.setAttribute("aria-label", tx.title);
    el.dir = opts.lang === "he" ? "rtl" : "ltr";
    el.style.cssText = "position:fixed;inset:0;z-index:1006;background:var(--ov-96);color:var(--on-strong);display:flex;flex-direction:column;align-items:center;justify-content:safe center;gap:10px;padding:18px 24px calc(80px + var(--sb));text-align:center;font-size:var(--fs-5);overflow:auto";
    // Compass rose (cardinals) rotates against the phone heading; the yellow
    // arrow points at the plane relative to where the phone faces. No ring
    // is drawn around any plane — this is a dial, the arrow is the target.
    const rose = (opts.lang === "he" ? ["צפון", "", "מזרח", "", "דרום", "", "מערב", ""] : ["N", "NE", "E", "SE", "S", "SW", "W", "NW"]).map((c, i) => {
      const a = i * 45 * Math.PI / 180, x = (Math.sin(a) * 42).toFixed(1), y = (-Math.cos(a) * 42).toFixed(1);
      return `<text x="${x}" y="${y}" style="fill:${i === 0 ? "var(--sel)" : "var(--wall-dim)"}" font-size="${i % 2 ? 9 : 13}" font-weight="700" text-anchor="middle" dominant-baseline="middle">${c}</text>`;
    }).join("");
    el.innerHTML = '<div class="sp-name" dir="ltr" style="font-weight:700;font-size:var(--fs-5)"></div>'
      + `<svg viewBox="-60 -60 120 120" width="208" height="208" role="img" aria-label="${tx.title}"><g class="sp-rose">${rose}</g>`
      + '<path d="M0-57 6-47H-6z" style="fill:var(--on-strong)"/>'
      + '<g class="sp-arrow"><path d="M0-40 12-15H4.5V32H-4.5V-15H-12z" style="fill:var(--plane)"/></g></svg>'
      + '<div class="sp-turn" style="font-size:var(--fs-6);font-weight:800"></div><div class="sp-live" aria-live="polite" style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)"></div>'
      + '<div class="sp-sub" style="opacity:.85;font-size:var(--fs-4)"></div><div class="sp-up" style="font-size:var(--fs-4);white-space:pre-line"></div>'
      + '<div class="sp-note" style="opacity:.8;font-size:var(--fs-4);max-width:340px"></div>'
      + '<div class="sp-cal" aria-live="polite" style="opacity:.9;font-size:var(--fs-4);max-width:340px"></div>'
      + '<div class="sp-calbar" hidden role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" style="width:min(300px,80vw);height:8px;border-radius:4px;background:var(--wall-faint);overflow:hidden"><div class="sp-calfill" style="height:100%;width:0;background:var(--plane)"></div></div>'
      + '<div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:center">'
      + '<button class="sp-retry" hidden style="min-height:48px;min-width:140px;border-radius:24px;border:0;font-size:var(--fs-4);font-weight:700;background:var(--plane);color:var(--on-plane)"></button>'
      + '<button class="sp-cal-btn" hidden style="min-height:48px;border-radius:24px;border:1px solid var(--wall-line);background:transparent;color:var(--on-strong);padding:0 18px;font-size:var(--fs-4);font-weight:700"></button>'
      + '<button class="sp-cal-start" hidden style="min-height:48px;min-width:120px;border-radius:24px;border:0;font-size:var(--fs-4);font-weight:700;background:var(--plane);color:var(--on-plane)"></button>'
      + '<button class="sp-cal-cancel" hidden style="min-height:48px;min-width:120px;border-radius:24px;border:1px solid var(--wall-line);background:transparent;color:var(--on-strong);font-size:var(--fs-4);font-weight:700"></button>'
      + '<button class="sp-cal-reset" hidden style="min-height:48px;border-radius:24px;border:1px solid var(--wall-line);background:transparent;color:var(--on-strong);padding:0 18px;font-size:var(--fs-4);font-weight:700"></button>'
      + '<button class="sp-x" style="min-height:48px;min-width:140px;border-radius:24px;border:0;font-size:var(--fs-4);font-weight:700"></button></div>';
    el.querySelector(".sp-x").textContent = tx.close;
    el.querySelector(".sp-retry").textContent = tx.retry;
    el.querySelector(".sp-retry").hidden = true;
    el.querySelector(".sp-cal-btn").textContent = tx.calBtn;
    el.querySelector(".sp-cal-start").textContent = tx.calStart;
    el.querySelector(".sp-cal-cancel").textContent = tx.calCancel;
    el.querySelector(".sp-cal-reset").textContent = tx.calReset;
    onCloseCb = opts.onClose || null;
    let { offset, bad: badSaved } = loadOffset(), cal = null, calMsg = "", goneShown = false; // cal: {phase:"explain"|"collect", samples, t0, last}
    const signed = v => (v > 0 ? "+" : "") + Math.round(v);
    const badMsg = () => badSaved ? fill(tx.calBadSaved, { d: signed(badSaved) }) : "";
    // שער טריות (app.js מחשב calBlock): דמו/מיקום ידני/מיקום חסר או מעל
    // 15 דק׳/דיווח מטוס מעל 30 שנ׳ — האזימוט לא אמין, כיול עליו יישמר שגוי.
    const blockMsg = tg => tg?.calBlock ? tx["calBlock" + tg.calBlock[0].toUpperCase() + tg.calBlock.slice(1)] || "" : "";
    const finish = () => window.closeSkyPointer(true); // סגירה אחת, פוקוס חוזר לכפתור "בשמיים?"
    el.querySelector(".sp-x").addEventListener("click", finish);
    // Escape סוגר רק את השכבה העליונה: באמצע כיול הוא מבטל את הכיול בלבד,
    // אחרת את המצפן (לא את כרטיס המטוס מאחור)
    onKey = e => { if (e.key === "Escape") { e.stopImmediatePropagation(); e.preventDefault(); if (cal) cancelCal(); else finish(); } };
    const onTab = e => { // מלכודת פוקוס: Tab נשאר בתוך הדיאלוג
      if (e.key !== "Tab" || !el) return;
      const btns = [...el.querySelectorAll("button:not([hidden])")];
      if (!btns.length) return;
      const i = btns.indexOf(document.activeElement);
      e.preventDefault();
      btns[i < 0 ? (e.shiftKey ? btns.length - 1 : 0) : (i + (e.shiftKey ? -1 : 1) + btns.length) % btns.length].focus();
    };
    document.addEventListener("keydown", onKey, true);
    document.addEventListener("keydown", onTab, true);
    document.body.appendChild(el);
    el.querySelector(".sp-x").focus();
    const q = s => el.querySelector(s);
    const turn = q(".sp-turn"), sub = q(".sp-sub"), up = q(".sp-up"), note = q(".sp-note"),
      arrow = q(".sp-arrow"), roseG = q(".sp-rose"), retry = q(".sp-retry"), letters = [...el.querySelectorAll(".sp-rose text")],
      calBox = q(".sp-cal"), calBar = q(".sp-calbar"), calFill = q(".sp-calfill"),
      calBtn = q(".sp-cal-btn"), calStart = q(".sp-cal-start"), calCancel = q(".sp-cal-cancel"), calReset = q(".sp-cal-reset");
    const canAsk = typeof DeviceOrientationEvent !== "undefined" && typeof DeviceOrientationEvent.requestPermission === "function"; // רק היכן שיש באמת מה לאשר
    let closed = false, pending = false, askN = 0, late = 0; // בקשת האישור האחרונה בלבד קובעת: תשובה ישנה לא דורסת ניסיון חדש
    let heading = null, tilt = null, mode = "wait", inacc = false, lastSay = "", listening = false, onIt = false, buzzAt = 0;
    stop = () => { document.removeEventListener("keydown", onTab, true); clearTimeout(late); closed = true; };
    const put = (n, v) => { if (n.textContent !== v) n.textContent = v; }; // רק כשהטקסט השתנה (ממצא 118)
    const focusCal = () => (calBtn.hidden ? q(".sp-x") : calBtn).focus();
    // ביטול/כשל לעולם לא דורסים כיול שמור קודם
    const cancelCal = (msg = "") => { cal = null; calMsg = msg; render(); focusCal(); };
    const finishCal = () => {
      const s = cal.samples; cal = null;
      let sx = 0, sy = 0;
      for (const d of s) { const r = d * Math.PI / 180; sx += Math.cos(r); sy += Math.sin(r); }
      const R = s.length ? Math.hypot(sx, sy) / s.length : 0;
      const mean = norm(Math.atan2(sy, sx) * 180 / Math.PI);
      const sd = R > 0 ? Math.sqrt(-2 * Math.log(R)) * 180 / Math.PI : 999; // פיזור מעגלי
      if (s.length < 10 || sd > 14) calMsg = tx.calFail; // מעקב לא יציב: לא לומדים רעש
      else if (Math.abs(mean) > 60) calMsg = tx.calTooBig; // כנראה מטוס אחר, לא סטיית מצפן
      else {
        offset = Math.abs(mean) < 2 ? 0 : Math.round(mean * 10) / 10; badSaved = 0;
        calMsg = !saveOffset(offset) ? tx.calNoSave : offset ? fill(tx.calDone, { d: signed(offset) }) : tx.calAlready;
      }
      render(); focusCal();
    };
    calBtn.addEventListener("click", () => {
      if (mode !== "live" || heading == null) return; // בלי חיישן חי אין מה לכייל
      cal = { phase: "explain", samples: [] }; calMsg = ""; render();
      (calStart.hidden ? calCancel : calStart).focus(); // חסום: Start מוסתר, פוקוס לביטול
    });
    calStart.addEventListener("click", () => {
      const tg = opts.target();
      if (!tg) { cancelCal(tx.calGone); return; }
      const blocked = blockMsg(tg);
      if (blocked) { calMsg = ""; render(); calCancel.focus(); return; } // נשארים בהסבר; ההודעה נגזרת מהמצב ומתפנה כשהנתונים מתעדכנים
      // מעל הראש/קרוב מאוד האזימוט קופץ; כיול שם ילמד רעש
      if ((tg.elev != null && tg.elev >= 65) || (Number.isFinite(tg.km) && tg.km < 1.5)) { calMsg = tx.calOverhead; render(); return; }
      cal = { phase: "collect", samples: [], t0: Date.now(), last: 0 }; calMsg = ""; render(); calCancel.focus();
    });
    calCancel.addEventListener("click", () => cancelCal());
    calReset.addEventListener("click", () => {
      if (saveOffset(0)) { offset = 0; badSaved = 0; calMsg = tx.calResetDone; } else calMsg = tx.calResetFail;
      render(); focusCal();
    });
    const calUi = tg => {
      const blocked = blockMsg(tg);
      calBtn.hidden = !(mode === "live" && heading != null && !cal);
      calReset.hidden = (!offset && !badSaved) || !!cal; // גם תיקון פגום אפשר לאפס כאן
      calStart.hidden = cal?.phase !== "explain" || !!blocked; // חסום: אין "התחל", יש הסבר
      calCancel.hidden = !cal;
      q(".sp-x").hidden = !!cal; // בזמן כיול "ביטול" הוא היציאה; סגירה רק מעמיסה ונדחקת מהמסך
      calBar.hidden = cal?.phase !== "collect";
      if (cal?.phase === "collect") {
        const left = 5000 - (Date.now() - cal.t0);
        calFill.style.width = Math.min(100, Math.max(0, 100 - left / 50)) + "%";
        calBar.setAttribute("aria-valuenow", String(Math.round(Math.min(100, Math.max(0, 100 - left / 50)))));
        put(calBox, fill(tx.calFollow, { s: Math.max(1, Math.ceil(left / 1000)) }));
      } else put(calBox, cal?.phase === "explain" && blocked ? blocked
        : calMsg || (cal ? tx.calExplain : offset ? fill(tx.calActive, { d: signed(offset) }) : badMsg()));
      // פוקוס לא נופל לגוף כשהכפתור הממוקד מוסתר (חסימה/ביטול/מטוס נעלם)
      const ae = document.activeElement;
      if (!ae || ae === document.body || (ae.hidden && el.contains?.(ae)))
        (cal ? calCancel : !calBtn.hidden ? calBtn : q(".sp-x")).focus();
    };
    const render = () => {
      if (!el) return;
      const tg = opts.target();
      if (!tg) {
        if (cal) { cal = null; calMsg = tx.calGone; } // כיול באמצע: מבוטל, הקודם נשאר
        put(turn, tx.gone); put(sub, ""); put(up, ""); put(note, ""); put(calBox, calMsg || badMsg());
        retry.hidden = calBtn.hidden = calStart.hidden = calCancel.hidden = calReset.hidden = calBar.hidden = true;
        q(".sp-x").hidden = false; // היציאה חוזרת גם אם נעלם באמצע כיול (שם הסגירה מוסתרת)
        if (!goneShown) { goneShown = true; q(".sp-x").focus(); } // פוקוס לסגירה, פעם אחת במעבר
        arrow.setAttribute("opacity", ".25"); return;
      }
      goneShown = false;
      if (cal?.phase === "collect") {
        const blocked = blockMsg(tg); // הטריות פגה באמצע מעקב: עוצרים, הקודם נשאר
        if (blocked) { cal = null; calMsg = blocked; }
        else if (tg.elev != null && tg.elev >= 65) { cal = null; calMsg = tx.calOverhead; }
        else if (Date.now() - cal.t0 >= 5000) { finishCal(); return; }
      }
      arrow.removeAttribute("opacity"); retry.hidden = mode !== "denied" && mode !== "static" || !canAsk || !!cal;
      calUi(tg);
      put(q(".sp-name"), tg.name || "");
      const b = Math.round(((tg.bearing % 360) + 360) % 360) % 360;
      let say;
      if (mode === "live" && heading != null) {
        const faced = ((heading + offset) % 360 + 360) % 360; // כיוון מתוקן בכיול השמור
        const diff = norm(tg.bearing - faced);
        arrow.setAttribute("transform", `rotate(${diff.toFixed(1)})`);
        roseG.setAttribute("transform", `rotate(${(-faced).toFixed(1)})`);
        letters.forEach((t, i) => { const a = i * 45 * Math.PI / 180; t.setAttribute("transform", `rotate(${faced.toFixed(1)} ${(Math.sin(a) * 42).toFixed(1)} ${(-Math.cos(a) * 42).toFixed(1)})`); }); // letters stay upright
        arrow.firstChild.style.fill = Math.abs(diff) <= 12 ? "var(--aligned)" : "var(--plane)";
        // רטט כשמכוונים אל המטוס (173). סריקה 6, ממצא 32: נדרך מחדש רק אחרי 20° ולא יותר מפעם ב-2 שניות, כדי שרעד המצפן ליד 12° לא ירטיט שוב ושוב
        if (Math.abs(diff) <= 12 && !onIt && Date.now() - buzzAt > 2000) { buzzAt = Date.now(); try { navigator.vibrate && navigator.vibrate(90); } catch {} }
        if (Math.abs(diff) <= 12) onIt = true; else if (Math.abs(diff) > 20) onIt = false;
        say = Math.abs(diff) <= 12 ? tx.ahead : fill(diff > 0 ? tx.right : tx.left, { d: Math.round(Math.abs(diff)) });
        put(sub, fill(tx.face, { dir: dirName(faced), d: Math.round(faced) % 360 }) + " · " + fill(tx.plane, { dir: dirName(b), d: b }));
        put(note, inacc ? tx.calib : "");
      } else { // static / waiting: north-up, honest about not tracking
        arrow.setAttribute("transform", `rotate(${b})`);
        roseG.removeAttribute("transform"); letters.forEach(t => t.removeAttribute("transform"));
        arrow.firstChild.style.fill = "var(--plane)";
        say = fill(tx.lookTo, { dir: dirName(b), d: b });
        put(sub, ""); // השורה הגדולה כבר אומרת את זה
        put(note, mode === "wait" ? tx.waiting : mode === "denied" ? tx.denied : pending ? tx.noAns : tx.statik);
      }
      if (tg.elev != null && Number.isFinite(tg.elev) && tg.elev >= 65) say = tx.overhead;
      put(turn, say);
      const bucket = say.replace(/\d+°/g, "°");
      if (bucket !== lastSay) { q(".sp-live").textContent = say; lastSay = bucket; }
      const dist = Number.isFinite(tg.km) ? " · " + fill(tx.dist, { d: tg.km.toFixed(1) }) : "";
      if (tg.elev == null || !Number.isFinite(tg.elev)) put(up, tx.noElev + dist);
      else {
        const want = Math.max(0, Math.round(tg.elev));
        let tiltSay = "";
        if (mode === "live" && tilt != null) {
          const d = Math.round(want - tilt);
          tiltSay = Math.abs(d) <= 8 ? " · " + tx.tiltOk : " · " + fill(d > 0 ? tx.raise : tx.lower, { d: Math.abs(d) });
        }
        put(up, band(want) + " · " + fill(tx.up, { d: want }) + (tiltSay || dist ? "\n" + (tiltSay.replace(/^ · /, "") + dist).replace(/^ · /, "") : ""));
      }
    };
    render();
    timer = setInterval(render, 1000); // אזימוט/גובה חיים גם בלי אירועי חיישן; מטוס שנעלם לא משאיר מסך תקוע
    const onOri = e => {
      if (!el) return;
      let h = null;
      if (typeof e.webkitCompassHeading === "number" && e.webkitCompassHeading >= 0) {
        h = e.webkitCompassHeading; // iOS: degrees from north
        inacc = typeof e.webkitCompassAccuracy === "number" && (e.webkitCompassAccuracy < 0 || e.webkitCompassAccuracy > 50);
      } else if (e.absolute && typeof e.alpha === "number") h = (360 - e.alpha) % 360;
      if (h == null) return; // relative alpha has no north — never fake a heading from it
      const so = screen.orientation && typeof screen.orientation.angle === "number" ? screen.orientation.angle : 0;
      h = ((h + so) % 360 + 360) % 360;
      heading = heading == null ? h : ((heading + norm(h - heading) * .35) % 360 + 360) % 360; // circular smoothing, wrap-safe
      tilt = typeof e.beta === "number" ? e.beta - 90 : null; // back of phone above horizon
      if (mode !== "live") { mode = "live"; retry.hidden = true; }
      // דגימת כיול: סטייה = אזימוט מטוס פחות כיוון גולמי (בלי התיקון הישן),
      // כל 200ms, רק כשהמטוס לא מעל הראש
      if (cal?.phase === "collect" && Date.now() - cal.last >= 200) {
        const tg = opts.target();
        if (tg && !tg.calBlock && !(tg.elev != null && tg.elev >= 65)) { cal.last = Date.now(); cal.samples.push(norm(tg.bearing - heading)); }
      }
      render();
    };
    const listen = () => {
      if (listening) return;
      listening = true;
      window.addEventListener("deviceorientationabsolute", onOri);
      window.addEventListener("deviceorientation", onOri);
      const prev = stop;
      stop = () => { prev(); window.removeEventListener("deviceorientationabsolute", onOri); window.removeEventListener("deviceorientation", onOri); };
    };
    const ask = async first => {
      const n = ++askN; pending = true; clearTimeout(late);
      // Permission only from a tap: the caller's tap (opts.permission) or the retry tap.
      try {
        // תשובה שלא מגיעה לא משאירה את המסך מחכה: אחרי 8 שניות הכיוון מוצג בלי מצפן, ואפשר לבקש שוב
        late = setTimeout(() => { if (el && n === askN && mode === "wait") { mode = "static"; render(); } }, 8000);
        let r = first && opts.permission ? await opts.permission : null;
        if (r == null && typeof DeviceOrientationEvent !== "undefined" && typeof DeviceOrientationEvent.requestPermission === "function")
          r = await DeviceOrientationEvent.requestPermission();
        if (closed || n !== askN && r !== "granted") return; // אישור שהגיע אחרי סגירה שייך לחלון שכבר לא קיים
        pending = false; clearTimeout(late);
        if (r != null && r !== "granted") { mode = "denied"; retry.hidden = false; render(); return; }
      } catch { if (closed || n !== askN) return; pending = false; clearTimeout(late); mode = "denied"; retry.hidden = false; render(); return; }
      if (!el) return; // closed while permission was pending
      listen();
      setTimeout(() => { if (el && !closed && mode === "wait") { mode = "static"; render(); } }, 2500);
    };
    retry.addEventListener("click", () => { mode = "wait"; retry.hidden = true; render(); ask(false); });
    if (typeof DeviceOrientationEvent === "undefined") { mode = "static"; render(); }
    else ask(true);
  };
  // notify=true: user close (toggle/Escape/button) — onClose restores focus and
  // clears the pressed state. Internal reopen closes silently, no callback.
  window.closeSkyPointer = function (notify) {
    if (timer) { clearInterval(timer); timer = null; }
    if (onKey) { document.removeEventListener("keydown", onKey, true); onKey = null; }
    if (stop) { stop(); stop = null; }
    if (el) { el.remove(); el = null; }
    const cb = onCloseCb; onCloseCb = null;
    if (notify && cb) cb();
  };
})();
