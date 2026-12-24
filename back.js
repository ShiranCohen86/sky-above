// השמיים מעלינו: כפתור "חזור" באנדרואיד (2.47, תיקון 11). נטען מיד בפתיחה, לפני שאר הקבצים,
// כדי ש"חזור" בשניות הראשונות יסגור חלון ולא יצא מהאפליקציה. עבר לכאן מ-ideas.js.
(() => {
  if (typeof history === "undefined" || typeof MutationObserver === "undefined" || !document.body) return;
  // ---------- כפתור "חזור" באנדרואיד ----------
  // כל חלון שנפתח מוסיף צעד בהיסטוריה, ו"חזור" סוגר את החלון העליון (כמו Escape) במקום לצאת מהאפליקציה.
  // ההגדרות כבר עובדות דרך #settings. צעד שנשאר אחרי סגירה בכפתור מדולג לבד.
  const BACK_OVERLAYS = "#sheet,#nearlist,#alerts-sheet,#album-sheet,#feedback-modal,#welcome,#whatsnew,#legend,#layers,#infobox,#discover,.kid,#kids-panel,#search-panel,.tlvboard,.skyptr,.i7-rp,.gb-class,.i6-cd"; // כיתה: חזור סוגר אותה ועדכון לא טוען מחדש באמצע (43)
  const openOverlays = () => [...document.querySelectorAll(BACK_OVERLAYS)].filter(el => !el.hidden).length + document.querySelectorAll(".modal-backdrop:not([hidden]),.i2-cam").length;
  window.skyBusy = () => openOverlays() > 0; // עדכון גרסה לא טוען מחדש באמצע חלון מהקבצים הנוספים (ממצא 86)
  let backOpen = openOverlays(), backDepth = history.state?.skyBack || 0, backHref = location.href;
  // חלון שכבר פתוח כשהקובץ נטען (למשל מסך הפתיחה) מקבל גם הוא צעד, כדי ש"חזור" יסגור אותו ולא יצא מהאפליקציה
  // backHref מתעדכן בכל צעד שלנו: קיצור דרך שהחליף את הכתובת (replaceState) לא נחשב ניווט (ממצא 6)
  const step = () => { backDepth++; history.pushState({ ...(history.state || {}), skyBack: backDepth }, ""); backHref = location.href; };
  if (backOpen) step();
  new MutationObserver(() => {
    const n = openOverlays();
    if (n > backOpen) step();
    backOpen = n;
  }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["hidden"] });
  addEventListener("popstate", e => {
    const n = e.state?.skyBack || 0;
    // מעבר בין כתובות (#settings, #home) הוא ניווט רגיל, לא צעד של חלון: צעדי החלונות לא משנים את הכתובת
    if (location.href !== backHref) {
      // הכתובת התחלפה (יציאה מההגדרות, או לשונית "מפה" בפעם הראשונה) וחלון נשאר פתוח על המפה: הוא מקבל צעד חדש,
      // כדי ש"חזור" יסגור אותו, ולא יפתח שוב את ההגדרות או ייבלע בלי תגובה
      const left = !location.href.endsWith("#settings") && !e.state;
      backHref = location.href; backDepth = n;
      if (left) for (let i = openOverlays(); i > 0; i--) step();
      return;
    }
    // לחיצה על לשונית "מפה" כשכבר במפה: אותה כתובת, אירוע בלי מצב, והצעד הנוכחי נשאר. זה לא "חזור", ולכן ספירת הצעדים לא משתנה
    if (!e.state && backDepth && history.state?.skyBack === backDepth) {
      if (openOverlays()) document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      return;
    }
    if (n >= backDepth) return;
    backDepth = n;
    if (openOverlays()) document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    else history.back(); // צעד ישן של חלון שכבר נסגר: ממשיכים אחורה
  });
})();
