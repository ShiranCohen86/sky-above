// שפה וכיוון לפני הציור הראשון, כדי שלא יהיה הבזק עברית למשתמש אנגלית.
// נקרא ב-head לפני style.css; app.js קורא את אותה הגדרה אחר כך.
(function () {
  var lang = null, had = false;
  try { var raw = localStorage.getItem("sky-settings"); had = !!raw; lang = (JSON.parse(raw || "{}") || {}).lang; } catch (e) {}
  // משתמש חדש נפתח באנגלית תמיד; משתמש קיים בלי שפה שמורה נשאר לפי המכשיר, כדי לא להפוך לו שפה
  if (lang !== "he" && lang !== "en") lang = had && /^he|^iw/i.test(navigator.language || "") ? "he" : "en";
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === "he" ? "rtl" : "ltr";
  document.title = lang === "he" ? "השמיים מעלינו" : "Sky Above";
})();
