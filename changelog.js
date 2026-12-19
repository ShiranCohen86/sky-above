// גרסת האפליקציה ומה חדש בכל גרסה. בכל שחרור: מעלים את APP_VERSION ומוסיפים רשומה בראש הרשימה.
// המשתמש רואה בפתיחה את הסעיפים של הגרסאות שעוד לא ראה.
window.APP_VERSION = "2.14.4";
window.CHANGELOG = [
  {
    version: "2.14.4", date: "2026-12-19",
    he: ["התאוששות עצמית מתקלות טעינה/עדכון, ומצב טעינה/חיבור כן עם \"נסה שוב\""],
    en: ["Self-recovery from loading/update hiccups, honest loading/offline state with \"Try again\""]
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
  // גרסאות קודמות (2.13.2 ומטה) נשמרות בהיסטוריית ה-git, כדי שהקובץ שנטען בכל פתיחה יישאר קטן
];
