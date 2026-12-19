// גרסת האפליקציה ומה חדש בכל גרסה. בכל שחרור: מעלים את APP_VERSION ומוסיפים רשומה בראש הרשימה.
// המשתמש רואה בפתיחה את הסעיפים של הגרסאות שעוד לא ראה.
window.APP_VERSION = "2.13.1";
window.CHANGELOG = [
  {
    version: "2.13.1", date: "2026-12-19",
    he: ["לוח נחיתות והמראות בנתב\"ג, ברשימת \"הכי קרוב\". טיסה עם כמה מספרים מופיעה פעם אחת"],
    en: ["Ben Gurion arrivals and departures board, in the Closest list. A flight with several numbers shows once"]
  },
  {
    version: "2.12.0", date: "2026-12-19",
    he: ["התראה על מטוס מסוים: בפרטי המטוס יש כפתור \"התראה על המטוס הזה\", בכל טיסה שלו",
      "🧭 \"איפה הוא בשמיים?\": מכוונים את הטלפון והחץ מראה לאן להסתכל",
      "ההתראה אומרת גם כמה גבוה להסתכל, והפוש לא נעצר אחרי חידוש רישום"],
    en: ["Alerts for one plane: the details have an \"Alert me about this plane\" button, on any of its flights",
      "🧭 \"Where is it in the sky?\": point the phone and the arrow shows where to look",
      "Alerts say how high to look, and push doesn't stop after a re-registration"]
  }
  // גרסאות קודמות (2.11.1 ומטה) נשמרות בהיסטוריית ה-git, כדי שהקובץ שנטען בכל פתיחה יישאר קטן
];
