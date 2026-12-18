// גרסת האפליקציה ומה חדש בכל גרסה. בכל שחרור: מעלים את APP_VERSION ומוסיפים רשומה בראש הרשימה.
// המשתמש רואה בפתיחה את הסעיפים של הגרסאות שעוד לא ראה.
window.APP_VERSION = "2.11.1";
window.CHANGELOG = [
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
  },
  {
    version: "2.11.0", date: "2026-12-18",
    he: ["התראה על מטוס במצוקה: מטוס שמשדר קוד חירום מסומן באדום, ומקבלים התראה כשהוא עד 30 ק\"מ ממך",
      "התראה לפי מספר טיסה: בפרטי המטוס יש כפתור \"התראה על הטיסה הזו\", ובהגדרות אפשר להוסיף מספר טיסה",
      "ההכרזה הקולית אומרת עכשיו משפט מלא: מי עובר, מתי, איזה מטוס ולאן להסתכל",
      "שיתוף מטוס שולח גם טקסט: החברה, סוג המטוס, מאיפה לאן, גובה ומהירות",
      "אלבום מטוסים לילדים: כל סוג מטוס שפותחים עליו פרטים נכנס לאלבום כמדבקה"],
    en: ["Emergency alerts: a plane squawking an emergency code shows in red, and you get an alert when it's within 30 km of you",
      "Alerts by flight number: the plane's details have an \"Alert me about this flight\" button, and you can add a flight number in settings",
      "Spoken alerts now say a full sentence: who passes, when, which plane and where to look",
      "Sharing a plane now sends text too: the airline, the plane type, where from and to, altitude and speed",
      "A plane album for kids: every plane type you open goes into the album as a sticker"]
  },
  {
    version: "2.10.10", date: "2026-12-18",
    he: ["במעבר עם Tab מגיעים קודם לכפתורים של המסך ורק אחר כך למטוסים במפה"],
    en: ["With the Tab key you now reach the screen's buttons first, and the planes on the map after them"]
  },
  {
    version: "2.10.9", date: "2026-12-18",
    he: ["כשהטלפון מחדש את הרישום להתראות, ההתראות ממשיכות להגיע גם בלי לפתוח את האפליקציה", "התראה שלא הספיקה להגיע עד שהמטוס עבר כבר לא תקפוץ באיחור", "אחרי \"רק להסתכל במפה\" מופיע כפתור לקביעת המיקום שלך, ולא כפתור הדגמה", "קישור ששותף על מטוס שכבר לא באזור שלך מציג הודעה ברורה", "בעברית סמל המטוס בפס ההתקדמות פונה לכיוון הנכון", "כפתור המידע קריא יותר על מפה כהה, ועמוד הפרטים ידידותי יותר לקורא מסך", "דף הפרטיות מפרט עכשיו גם מה נשמר לגבי כתובת ה-IP ושעות השקט"],
    en: ["When your phone renews its alert registration, alerts keep arriving without opening the app", "An alert that couldn't arrive before the plane passed no longer shows up late", "After \"Just look at the map\" you get a button to set your location, not a demo button", "A shared link to a plane that isn't near you shows a clear message", "In Hebrew, the plane in the progress bar points the right way", "The info button is easier to read on dark maps, and the details panel works better with screen readers", "The privacy page now also covers what's kept about your IP address and quiet hours"]
  },
  {
    version: "2.10.8", date: "2026-12-18",
    he: ["שעות השקט זזות לבד במעבר בין שעון קיץ לחורף", "ההתראה השנייה (כשהמטוס ממש מעליך) לא מגיעה בשעות השקט, אחרי שהתראות כובו או כשעברת את מספר ההתראות היומי", "מטוס מהיר שחוזר לעבור מעליך יכול להתריע שוב אחרי 20 דקות", "שמות דגמים מוצגים נכון, למשל PC-12 ולא Pc-12", "מטוס בלי אות קריאה כבר לא מסומן בטעות כמטוס פרטי", "משך זמן ארוך לא מוצג יותר כמו 1:60"],
    en: ["Quiet hours now follow daylight saving changes on their own", "The second alert (when the plane is right overhead) respects quiet hours, turned-off alerts and the daily limit", "A fast plane that passes over you again can alert again after 20 minutes", "Model names show correctly, like PC-12 instead of Pc-12", "A plane with no callsign is no longer wrongly labeled Private", "Long durations no longer show as 1:60"]
  },
  {
    version: "2.10.7", date: "2026-12-18",
    he: ["אפשר לעבור לעברית כבר במסך הפתיחה, ובחירת השפה נמצאת עכשיו ראשונה בהגדרות", "במסך קטן הכפתור הראשי של מסך הפתיחה תמיד נראה", "כפתורים וטקסטים קטנים גדלו, כדי שיהיה קל יותר ללחוץ ולקרוא", "מקלדת ושלט של טלוויזיה מגיעים עכשיו גם למטוסים שעל המפה", "ההודעה שהמיקום לא מוגדר כבר לא מכסה את כפתורי הזום"],
    en: ["You can switch to Hebrew right on the welcome screen, and Language is now first in Settings", "On small screens the welcome screen's main button is always visible", "Small buttons and text are bigger, so they're easier to tap and read", "A keyboard or TV remote can now reach the planes on the map", "The 'location not set' message no longer covers the zoom buttons"]
  },
  {
    version: "2.10.6", date: "2026-12-18",
    he: ["כשפותחים חלון, החלונות האחרים נסגרים", "גוררים חלון למטה מהכותרת כדי למזער אותו, ושוב כדי לסגור. נגיעה בפס מחזירה אותו"],
    en: ["Opening a panel closes the others", "Drag a panel down from its top to minimize it, and again to close it. Tap the strip to bring it back"]
  }
  // גרסאות קודמות (2.10.5 ומטה) נשמרות בהיסטוריית ה-git, כדי שהקובץ שנטען בכל פתיחה יישאר קטן
];
