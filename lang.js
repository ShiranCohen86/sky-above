// שפה/כיוון לפני הציור הראשון (head)
(function () {
  var lang = null, had = false;
  try { var raw = localStorage.getItem("sky-settings"); had = !!raw; lang = (JSON.parse(raw || "{}") || {}).lang; } catch (e) {}
  // חדש: אנגלית; קיים בלי שפה: לפי מכשיר
  if (lang !== "he" && lang !== "en") lang = had && /^he|^iw/i.test(navigator.language || "") ? "he" : "en";
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === "he" ? "rtl" : "ltr";
  document.title = lang === "he" ? "השמיים מעלינו" : "Sky Above";
})();
