// גרסת האפליקציה ומה חדש בכל גרסה. בכל שחרור: מעלים את APP_VERSION ומוסיפים רשומה בראש הרשימה.
// המשתמש רואה בפתיחה את הסעיפים של הגרסאות שעוד לא ראה.
window.APP_VERSION = "2.10.10";
window.CHANGELOG = [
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
  },
  {
    version: "2.10.5", date: "2026-12-18",
    he: ["התראה לטלפון ברורה יותר: כותרת אחת שאומרת מתי ואיפה המטוס יעבור, ושורות קצרות", "הסמל בהתראה ובשורת המצב הוא צורת כלי הטיס עצמו, ולא ריבוע לבן"],
    en: ["Phone alerts are clearer: one title that says when and where the plane passes, and short lines", "The alert and status bar icon is the aircraft's own shape, not a white square"]
  },
  {
    version: "2.10.4", date: "2026-12-18",
    he: ["תגובה ששולחים מתיבת התגובות מגיעה מיד לצוות האפליקציה ונבדקת"],
    en: ["Feedback you send now reaches the app team right away and gets checked"]
  },
  {
    version: "2.10.3", date: "2026-12-18",
    he: ["התראה מוצגת גם כשמסך ההגדרות פתוח, ובאנר ההתראה מראה את כל הטקסט", "מיקום שבחרת ידנית נשמר גם אחרי שסוגרים ופותחים", "כיבוי התראות לטלפון נשמר, ואפשר להפעיל אותן שוב מההגדרות"],
    en: ["Alerts now show while Settings is open, and the alert banner shows its full text", "A location you set by hand stays after you close and reopen the app", "Turning off phone notifications now sticks, and you can turn them back on in Settings"]
  },
  {
    version: "2.10.2", date: "2026-12-18",
    he: ["מטוס שעובר ממש מעליך מתריע עכשיו תמיד, גם אם הסוג שלו לא נבחר, והתראה לא הולכת לאיבוד כשאתה בהגדרות"],
    en: ["A plane passing right over you now always alerts, even if its type is not selected, and an alert is no longer lost while you are in Settings"]
  },
  {
    version: "2.10.1", date: "2026-12-18",
    he: ["האפליקציה בודקת גרסה חדשה מיד בכניסה ומתעדכנת לבד בפתיחה אחת, בלי להישאר על גרסה ישנה"],
    en: ["The app checks for a new version the moment it opens and updates itself in a single open, instead of staying on an old version"]
  },
  {
    version: "2.10.0", date: "2026-12-18",
    he: ["סרגל ניווט חדש למטה: מפה, הכי קרוב, התראות והגדרות — וההגדרות מסודרות במקטעים קצרים וברורים"],
    en: ["A new bottom navigation bar: Map, Closest, Alerts and Settings — and Settings is organized into short, clear sections"]
  },
  {
    version: "2.9.8", date: "2026-12-18",
    he: ["הכתובת הישנה ב-Vercel מפנה עכשיו לכתובת הראשית, כדי שלא תישאר גרסה ישנה של האפליקציה"],
    en: ["The old Vercel address now redirects to the main address, so no old copy of the app is left behind"]
  },
  {
    version: "2.9.7", date: "2026-12-18",
    he: ["האפליקציה בודקת עכשיו גרסה חדשה בכל פתיחה וחזרה למסך ומתעדכנת לבד, בלי להישאר על גרסה ישנה"],
    en: ["The app now checks for a new version on every open and return to the screen and updates itself, instead of staying on an old version"]
  },
  {
    version: "2.9.6", date: "2026-12-18",
    he: ["כל המטוסים בצהוב אחד בדיוק כמו ב-Flightradar — רק מטוס שנבחר מקבל צבע אחר"],
    en: ["Every plane is one Flightradar yellow — only the selected plane gets a different color"]
  },
  {
    version: "2.9.5", date: "2026-12-18",
    he: ["המטוסים בצהוב אחיד כמו ב-Flightradar — הצבע מסמן רק מטוס מתקרב או נבחר, וכפתור המקרא ברור עם כיתוב",
         "מי שרוצה צבע שונה לכל סוג מטוס יכול להפעיל זאת בהגדרות, תחת מפה"],
    en: ["Planes are one Flightradar yellow — color only marks an approaching or selected plane, and the Legend button is clearly labeled",
         "Want a different color per plane type? Turn it on in Settings, under Map"]
  },
  {
    version: "2.9.4", date: "2026-12-18",
    he: ["כפתור עגול חדש למטה במסך הראשי פותח חלון תגובות וביקורות, בלי להיכנס להגדרות"],
    en: ["A new round button at the bottom of the main screen opens feedback and reviews, no need to dig into Settings"]
  },
  {
    version: "2.9.3", date: "2026-12-18",
    he: ["לחיצה על התראה פותחת את האפליקציה עם המטוס מסומן, גיליון פרטים פתוח ומצב ההתראה: למה התרענו, מרחק עכשיו ומתי יעבור"],
    en: ["Tapping an alert opens the app with the plane marked, its details open, and the alert status: why we alerted, distance now, and when it passes"]
  },
  {
    version: "2.9.2", date: "2026-12-18",
    he: ["המונה למעלה אומר שוב במפורש: מטוסים ברדיוס 90 ק״מ ממך"],
    en: ["The counter again says it plainly: planes within 90 km of you"]
  },
  {
    version: "2.9.1", date: "2026-12-18",
    he: ["המטוסים על המפה בדיוק כמו ב-Flightradar, בלי עיגול סביבם — מטוס מתקרב או נבחר מסומן בצבע"],
    en: ["Planes on the map look just like Flightradar, with no circle around them — approaching or selected planes are marked by color"]
  },
  {
    version: "2.9.0", date: "2026-12-18",
    he: ["אפשר לקבוע מיקום ידנית לפי עיר או מרכז המפה, בלי GPS",
         "שעות שקט בלילה (23:00–07:00) ותקרה יומית להתראות, כדי לא להעיר ולא להציף"],
    en: ["Set your location manually by city or map center, no GPS needed",
         "Quiet hours at night (23:00-07:00) and a daily alert cap, so alerts never wake or flood you"]
  },
  {
    version: "2.8.3", date: "2026-12-18",
    he: ["האפליקציה נפתחת באנגלית כברירת מחדל, אפשר לעבור לעברית בהגדרות",
         "שמות חברות תעופה ודגמי מטוסים תמיד באנגלית, גם בעברית"],
    en: ["The app now opens in English by default; switch to Hebrew in Settings",
         "Airline and aircraft model names always stay in English"]
  },
  {
    version: "2.8.2", date: "2026-12-18",
    he: ["השרת חסין יותר: רשומה פגומה לא עוצרת התראות לכולם, ומחיקת נתונים מתבצעת רק אחרי אישור מהשרת"],
    en: ["A hardier server: one corrupt record no longer stops alerts for everyone, and data deletion happens only after server confirmation"]
  },
  {
    version: "2.8.1", date: "2026-12-18",
    he: ["נתונים נקיים יותר: רשומה פגומה לא מפילה את המפה, קפיצת מיקום בודדת לא מקפיצה מטוס, ומיקום ישן לא מוצג כחי",
         "חוסך סוללה ברקע, וניסוח התראה עם מרחק המעבר האמיתי"],
    en: ["Cleaner data: a malformed record no longer breaks the map, a single position jump no longer teleports a plane, and stale positions are not shown as live",
         "Less battery use in the background, and alerts state the real pass distance"]
  },
  {
    version: "2.8.0", date: "2026-12-18",
    he: ["דף הפרטיות נטען שוב, התראת מתקרב לא חוזרת כל שנייה, ובלי מיקום אין התראות על תל אביב",
         "באנרי התראה קצרים עם כפתור סגירה, שלא מכסים את המטוס הנבחר",
         "פתיחה ראשונה בשלבים עם הסבר, וחיווי ברור כשההתראות לא פעילות"],
    en: ["Privacy page loads again, approaching alerts no longer repeat every second, and no location means no Tel Aviv alerts",
         "Short alert banners with a close button that never cover the selected plane",
         "Step-by-step first run with explanations, and a clear note when alerts are off"]
  },
  {
    version: "2.7.3", date: "2026-12-18",
    he: ["המטוסים על המפה דקים ואלגנטיים יותר, כמו ב-Flightradar, והמקרא מראה את צורת כל מטוס"],
    en: ["Planes on the map are slimmer and more elegant, Flightradar-style, and the legend shows each plane's shape"]
  },
  {
    version: "2.7.2", date: "2026-12-18",
    he: ["מהיר וחסכוני יותר בסוללה ובנתונים, גם מחוץ לישראל"],
    en: ["Faster and lighter on battery and data, also outside Israel"]
  },
  {
    version: "2.7.1", date: "2026-12-18",
    he: ["אבטחה חזקה יותר להתראות ולדף המנהל, והודעה ברורה אם מכסת ההתראות מלאה"],
    en: ["Stronger security for notifications and the admin page, and a clear message if the notification quota is full"]
  },
  {
    version: "2.7.0", date: "2026-12-18",
    he: ["שורת סטטוס: מתי הנתונים עודכנו ומאיזה מקור, וקרדיט מפה נראה תמיד",
         "התראה אומרת את מרחק המעבר האמיתי, לא תמיד \"מעליך\"",
         "הגדרות מסודרות לפי סדר השימוש, עם עזרה, גרסה והתראות אחרונות",
         "כפתורי זום, שיתוף מטוס, והסבר כשהמפה מחוץ לאזור הנתונים"],
    en: ["A status line: when data updated and from which source, plus always-visible map credit",
         "Alerts state the real passing distance, not always \"over you\"",
         "Settings in use order, with help, version and recent alerts",
         "Zoom buttons, plane sharing, and a note when the map leaves the data area"]
  },
  {
    version: "2.6.0", date: "2026-12-18",
    he: ["סימוני מטוסים ומסוקים גדולים וברורים יותר, ואייקון הגדרות ברור"],
    en: ["Bigger, clearer plane and helicopter markers, and a clear settings icon"]
  },
  {
    version: "2.5.0", date: "2026-12-18",
    he: ["דף פרטיות ברור בהגדרות, וכפתור למחיקת הנתונים שלך"],
    en: ["A clear privacy page in Settings, and a delete-my-data button"]
  },
  {
    version: "2.4.0", date: "2026-12-18",
    he: ["לחיצה על מספר המטוסים פותחת רשימת הכי קרוב אליי"],
    en: ["Tap the plane count for a closest-to-me list"]
  },
  {
    version: "2.3.0", date: "2026-12-18",
    he: ["פתיחה ראשונה ברורה: בוחרים סוגי מטוסים ומפעילים התראות בלחיצה אחת"],
    en: ["A clear first run: pick plane types and turn on alerts in one tap"]
  },
  {
    version: "2.2.0", date: "2026-12-18",
    he: [
      "לחיצה על מטוס פותחת גיליון עשיר: מסלול עם התקדמות, נתונים חיים וכפתור מעקב",
      "העקבות בולטים בצבע לפי גובה, עם היסטוריית מסלול אמיתית מההמראה כשיש"
    ],
    en: [
      "Tapping a plane opens a rich sheet: route progress, live data and a follow button",
      "Bold altitude-colored trails, with real trail history since takeoff when available"
    ]
  },
  {
    version: "2.1.0", date: "2026-12-18",
    he: [
      "כל מטוס בצבע ובצורה לפי הסוג שלו, עם מקרא במפה",
      "תוויות חכמות: שם, גובה ומהירות, בלי חפיפות",
      "מטוס שמתקרב אליך ומטוס נבחר בולטים עם טבעת, והתנועה במפה חלקה"
    ],
    en: [
      "Every plane has a color and shape by type, with a map legend",
      "Smart labels: name, altitude and speed, without overlaps",
      "Approaching and selected planes stand out with a ring, and map movement is smooth"
    ]
  },
  {
    version: "2.0.0", date: "2026-12-18",
    he: [
      "עיצוב חדש: בהיר, נקי ופשוט, עם אייקונים ברורים ופחות אימוג'ים",
      "המיקום שלך מתעדכן חי כשהאפליקציה פתוחה, אז ההתראות מדויקות גם בתנועה",
      "בהתראה מופיעה תמונת המטוס עצמו, ולאיזה כיוון בשמיים להסתכל",
      "אפשר להפעיל הקראה קולית של ההתראה בהגדרות",
      "פחות התראות שווא: מטוסים לא מוכרים ומיקומים ישנים או קופצים כבר לא מתריעים",
      "מצב דוגמה מסומן בבירור, עם כפתור יציאה",
      "האפליקציה נפתחת מהר יותר, ואפשר לכבות התראות לטלפון בהגדרות"
    ],
    en: [
      "New design: bright, clean and simple, with clear icons and fewer emojis",
      "Your location updates live while the app is open, so alerts stay accurate on the move",
      "Alerts show the plane's own photo, and which way in the sky to look",
      "Optional spoken alerts, in Settings",
      "Fewer false alerts: unknown types and stale or jumping positions no longer alert",
      "Demo mode is clearly marked, with an exit button",
      "The app opens faster, and phone notifications can be turned off in Settings"
    ]
  }
];
