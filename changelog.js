// גרסת האפליקציה ומה חדש בכל גרסה. בכל שחרור: מעלים את APP_VERSION ומוסיפים רשומה בראש הרשימה.
// המשתמש רואה בפתיחה את הסעיפים של הגרסאות שעוד לא ראה.
window.APP_VERSION = "2.14.0";
window.CHANGELOG = [
  {
    version: "2.14.0", date: "2026-12-19",
    he: ["🆘 מטוס במצב חירום מתריע פעם אחת, אחרי שני דיווחים", "📒 האלבום בעברית וגם מרשימת \"הכי קרוב\"", "האפליקציה מהירה וחסכונית יותר בסוללה, ועובדת גם בלי רשת"],
    en: ["🆘 An emergency plane alerts once, after two reports", "📒 The album is also in the Closest list", "The app is faster, easier on the battery and works offline"]
  },
  {
    version: "2.13.3", date: "2026-12-19",
    he: ["🔔 כשמפעילים התראות מגיעה הודעה שהן פעילות, והשרת יציב יותר גם כשיש הרבה משתמשים"],
    en: ["🔔 Turning on alerts sends a note that they're on, and the server stays steady with many users"]
  },
  {
    version: "2.13.2", date: "2026-12-19",
    he: ["לוח נחיתות והמראות בנתב\"ג, ברשימת \"הכי קרוב\": כמה דקות איחור, סטטוס במילים פשוטות וחיפוש טיסה"],
    en: ["Ben Gurion arrivals and departures board, in the Closest list: minutes late, plain statuses and flight search"]
  }
  // גרסאות קודמות (2.11.1 ומטה) נשמרות בהיסטוריית ה-git, כדי שהקובץ שנטען בכל פתיחה יישאר קטן
];
