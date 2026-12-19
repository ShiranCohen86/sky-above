// גרסת האפליקציה ומה חדש בכל גרסה. בכל שחרור: מעלים את APP_VERSION ומוסיפים רשומה בראש הרשימה.
// המשתמש רואה בפתיחה את הסעיפים של הגרסאות שעוד לא ראה.
window.APP_VERSION = "2.15.2";
window.CHANGELOG = [
  {
    version: "2.15.2", date: "2026-12-19",
    he: ["התראה אמיתית מגיעה גם כהתראת מכשיר כשהאפליקציה פתוחה, לא רק כבאנר"],
    en: ["A real alert now also arrives as a device notification while the app is open, not only as a banner"]
  },
  {
    version: "2.15.1", date: "2026-12-19",
    he: ["התאוששות עצמית מתקלות טעינה/עדכון, ומצב טעינה/חיבור כן עם \"נסה שוב\""],
    en: ["Self-recovery from loading/update hiccups, honest loading/offline state with \"Try again\""]
  },
  {
    version: "2.15.0", date: "2026-12-19",
    he: ["🧒 מצב ילדים, 🎯 חידון \"נחש את המטוס\" ו-🛂 דרכון דגלים", "🛬 התראות \"נוחת בקרוב\", \"ממריא\" ו-🦄 \"אורח נדיר\"", "👀 \"אראה אותו?\", מסלול פעיל בנתב\"ג, מקומות שמורים ו-🌙 סיכום ערב"],
    en: ["🧒 Kid mode, 🎯 \"Guess the plane\" quiz and a 🛂 flag passport", "🛬 \"Landing soon\", \"Taking off\" and 🦄 \"Rare visitor\" alerts", "👀 \"Will I see it?\", Ben Gurion's active runway, saved places and a 🌙 evening summary"]
  },
  {
    version: "2.14.3", date: "2026-12-19",
    he: ["תוקן: האפליקציה נתקעה על \"טוען\" אחרי העדכון הקודם"],
    en: ["Fixed: the app got stuck on \"Loading\" after the previous update"]
  },
  // גרסאות קודמות (2.14.2 ומטה) נשמרות בהיסטוריית ה-git, כדי שהקובץ שנטען בכל פתיחה יישאר קטן
];
