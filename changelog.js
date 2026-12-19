// גרסת האפליקציה ומה חדש בכל גרסה. בכל שחרור: מעלים את APP_VERSION ומוסיפים רשומה בראש הרשימה.
// המשתמש רואה בפתיחה את הסעיפים של הגרסאות שעוד לא ראה.
window.APP_VERSION = "2.13.4";
window.CHANGELOG = [
  {
    version: "2.13.4", date: "2026-12-19",
    he: ["בהגדרות, במקטע אודות, יש קישור לדף המנהל והביקורות"],
    en: ["Settings now link to the admin and reviews page, under About"]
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
  // גרסאות קודמות (2.12.0 ומטה) נשמרות בהיסטוריית ה-git, כדי שהקובץ שנטען בכל פתיחה יישאר קטן
];
