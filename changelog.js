// גרסת האפליקציה ומה חדש בכל גרסה. בכל שחרור: מעלים את APP_VERSION ומוסיפים רשומה בראש הרשימה.
// המשתמש רואה בפתיחה את הסעיפים של הגרסאות שעוד לא ראה.
window.APP_VERSION = "2.15.0";
window.CHANGELOG = [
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
  {
    version: "2.14.2", date: "2026-12-19",
    he: ["כפתור היציאה ממצב הדגמה גדול יותר, וההגדרות לא מאבדות פוקוס"],
    en: ["The demo exit button is bigger, and settings no longer lose focus"]
  },
  {
    version: "2.14.1", date: "2026-12-19",
    he: ["הוסר מקור נתונים שנסגר, אז הודעת \"חלק מהמקורות לא עונים\" לא תופיע קבוע"],
    en: ["Removed a data source that shut down, so the \"some sources are not answering\" note no longer shows permanently"]
  },
  {
    version: "2.14.0", date: "2026-12-19",
    he: ["🆘 מטוס במצב חירום מתריע פעם אחת, אחרי שני דיווחים", "📒 האלבום בעברית וגם מרשימת \"הכי קרוב\"", "האפליקציה מהירה וחסכונית יותר בסוללה, ועובדת גם בלי רשת"],
    en: ["🆘 An emergency plane alerts once, after two reports", "📒 The album is also in the Closest list", "The app is faster, easier on the battery and works offline"]
  },
  {
    version: "2.13.5", date: "2026-12-19",
    he: ["בלוח נתב\"ג: שעת העדכון בשעון ישראל גם מחו\"ל, והרענון האוטומטי לא מקפיץ את הרשימה"],
    en: ["Ben Gurion board: the updated time is Israel time even abroad, and auto-refresh no longer jumps the list"]
  },
  {
    version: "2.13.4", date: "2026-12-19",
    he: ["בהגדרות, במקטע אודות, יש קישור לדף המנהל והביקורות"],
    en: ["Settings now link to the admin and reviews page, under About"]
  },
  {
    version: "2.13.3", date: "2026-12-19",
    he: ["🔔 כשמפעילים התראות מגיעה הודעה שהן פעילות, והשרת יציב יותר גם כשיש הרבה משתמשים"],
    en: ["🔔 Turning on alerts sends a note that they're on, and the server stays steady with many users"]
  }
  // גרסאות קודמות (2.13.2 ומטה) נשמרות בהיסטוריית ה-git, כדי שהקובץ שנטען בכל פתיחה יישאר קטן
];
