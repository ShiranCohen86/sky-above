// גרסת האפליקציה ומה חדש בכל גרסה. בכל שחרור: מעלים את APP_VERSION ומוסיפים רשומה בראש הרשימה.
// המשתמש רואה בפתיחה את הסעיפים של הגרסאות שעוד לא ראה.
window.APP_VERSION = "2.12.0";
window.CHANGELOG = [
  {
    version: "2.12.0", date: "2026-12-19",
    he: ["התראה על מטוס מסוים: בפרטי המטוס יש כפתור \"התראה על המטוס הזה\", בכל טיסה שלו",
      "🧭 \"איפה הוא בשמיים?\": מכוונים את הטלפון והחץ מראה לאן להסתכל",
      "ההתראה אומרת גם כמה גבוה להסתכל, והפוש לא נעצר אחרי חידוש רישום"],
    en: ["Alerts for one plane: the details have an \"Alert me about this plane\" button, on any of its flights",
      "🧭 \"Where is it in the sky?\": point the phone and the arrow shows where to look",
      "Alerts say how high to look, and push doesn't stop after a re-registration"]
  },
  {
    version: "2.11.1", date: "2026-12-18",
    he: ["מטוס במצוקה מוסבר במילים בהתראה, במקרא ובתווית, וגם טיסה שעוקבים אחריה אומרת כשהיא במצוקה",
      "מי שלא פתח את האפליקציה שבוע ממשיך לקבל התראות לטלפון",
      "מיקום המטוסים במפה מדויק יותר, וההתראה אומרת את המרחק הנכון",
      "הודעות קטנות נסגרות לבד או בהקשה, והמטוס שבחרת לא מוסתר מתחת לחלון הפרטים",
      "תיקוני יציבות ועומס בשרת ההתראות"],
    en: ["A plane in an emergency is explained in words in the alert, the legend and its label, and a flight you follow says when it's in an emergency",
      "Phone alerts keep coming even if you haven't opened the app for a week",
      "Planes sit more accurately on the map, and alerts give the right distance",
      "Small messages close by themselves or with a tap, and the plane you picked isn't hidden under the details panel",
      "Stability and load fixes on the alert server"]
  }
  // גרסאות קודמות (2.11.0 ומטה) נשמרות בהיסטוריית ה-git, כדי שהקובץ שנטען בכל פתיחה יישאר קטן
];
