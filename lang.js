// שפה וכיוון לפני הציור הראשון, כדי שלא יהיה הבזק עברית למשתמש אנגלית.
// נקרא ב-head לפני style.css; app.js קורא את אותה הגדרה אחר כך.
(function () {
  var lang = null;
  try { lang = (JSON.parse(localStorage.getItem("sky-settings") || "{}") || {}).lang; } catch (e) {}
  if (lang !== "he" && lang !== "en") lang = /^he|^iw/i.test(navigator.language || "") ? "he" : "en";
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === "he" ? "rtl" : "ltr";
  document.title = lang === "he" ? "השמיים מעלינו" : "Sky Above";
})();
