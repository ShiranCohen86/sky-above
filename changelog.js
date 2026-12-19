// גרסת האפליקציה ומה חדש בכל גרסה. בכל שחרור: מעלים את APP_VERSION ומוסיפים רשומה בראש הרשימה.
// המשתמש רואה בפתיחה את הסעיפים של הגרסאות שעוד לא ראה.
window.APP_VERSION = "2.16.1";
window.CHANGELOG = [
  {
    version: "2.16.1", date: "2026-12-19",
    he: ["🆘 התראת מצוקה לא נבלעת עוד בהתראה רגילה שקדמה לה", "🎯 \"ממש מעליי\" מתריע גם ברדיוס 2 ק\"מ, עם פחות כפילויות באנר ופוש", "📡 נתונים ישנים או סותרים לא מוצגים כחיים ולא מתריעים"],
    en: ["🆘 An emergency alert is no longer swallowed by an earlier regular alert", "🎯 \"Right over me\" alerts even with a 2 km radius, with fewer banner/push duplicates", "📡 Stale or conflicting data is not shown as live and does not alert"]
  },
  {
    version: "2.16.0", date: "2026-12-19",
    he: ["🔊 \"מה רועש עכשיו?\", 📷 מצב מצלמה ו-🛫 מי ימריא מעליי", "🛬 אוספים מהשדה: פוש לפני הנחיתה וכשנחתה", "🏆 שיאי השבוע, 🏅 אתגר יומי לילדים ו-🚒 טיסות מיוחדות"],
    en: ["🔊 \"What's that noise?\", 📷 camera mode and 🛫 who takes off over me", "🛬 Airport pickup: a push before landing and when it lands", "🏆 Weekly records, 🏅 a daily kids' challenge and 🚒 special flights"]
  },
  // גרסאות קודמות וגרסאות ביניים נשמרות בהיסטוריית ה-git, כדי שהקובץ שנטען בכל פתיחה יישאר קטן
];
