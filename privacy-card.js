// דף הפרטיות: הרשימה המלאה של מה שנשמר, מי עוד מקבל מידע, והכלים הזמניים. קובץ נפרד, כי privacy.js נספר בתקציב הטעינה הראשונה של האפליקציה.
// שירות חדש בקוד חייב שורה כאן; tests/sources.test.mjs בודק את זה מול הכתובות שבקוד.
(function () {
  const at = document.getElementById("vendors"); if (!at) return;
  const he = document.documentElement.lang === "he", n = he ? 0 : 1;
  document.getElementById("stored").innerHTML = [`<details><summary>הרשימה המלאה</summary><ul>
  <li><b>התראות:</b> כתובת ההתראות של הדפדפן, המיקום האחרון המדויק (עם זמן ודיוק), עד 3 מקומות מופעלים (שם, מיקום ושעות), סוגי המטוסים והטיסות שבחרת, מטוסים שהשתקת (יום), ההגדרות (כולל אזור הזמן ושעות השקט), גרסת האפליקציה ותאריכי יצירה/עדכון.</li>
  <li><b>מונה מפות:</b> כמה אריחי מפה האפליקציה ביקשה מכל ספק. מספרים בלבד, מכל המשתמשים יחד, בלי מיקום ובלי מזהה. עד סוף החודש, ואחריו נשאר רק הסכום של כל ספק.</li>
  <li><b>מונה התראות:</b> כמה נשלחו והוצגו, והאחרונה (כולל מספר טיסה).</li>
  <li><b>מכשיר:</b> סוג, מערכת הפעלה, דפדפן וגרסתו, שפה, ועיר, מדינה וספק אינטרנט לפי החיבור. בלי כתובת IP.</li>
  <li><b>אוספים מהשדה והמראה:</b> הטיסה שבחרת, כ-30 שעות.</li>
  <li><b>סיכום ערב:</b> מספר המטוסים שעברו לידך, דגמים ושיאים, עד 3 ימים. <b>מתי הכי עמוס:</b> ממוצע מטוסים לפי שעה, כל עוד ההתראות פעילות.</li>
  <li><b>אתגר חברים:</b> השם שבחרת והניקוד, עד 90 יום או עד שיוצאים.</li>
  <li><b>תגובות:</b> עד 180 יום. נקראות אצל המנהל ונבדקות אוטומטית. לא לכתוב בהן פרטים אישיים.</li>
  <li><b>נתוני שימוש (רק בהסכמה):</b> שגיאות, לחיצות בלי תגובה או חוזרות, טעינות איטיות, אילו מסכים נפתחו, סוג המכשיר, הדפדפן, השפה והגרסה. בלי מיקום ובלי מזהה, עד 14 יום.</li>
  <li><b>כרטיס שימוש אישי:</b> הוסר ב-30.12.2026. כרטיס ישן של מי שאישר אותו נמחק כשהאפליקציה נפתחת, ולכל המאוחר אחרי 90 יום.</li>
  <li><b>נגד שימוש לרעה:</b> hash חד-כיווני של כתובת ה-IP, עד שעה (בכניסת מנהל: 30 יום).</li>
  <li><b>כניסות של המנהל:</b> נרשמות ביומן ביקורת, שנמחק אחרי 30 יום.</li></ul></details>`,
  `<details><summary>The full list</summary><ul>
  <li><b>Alerts:</b> your browser's push address, your exact last location (with time and accuracy), up to 3 enabled places (name, location, hours), plane types and flights you chose, planes you muted (a day), your settings (including time zone and quiet hours), app version and created/updated dates.</li>
  <li><b>Map counter:</b> how many map tiles the app asked each provider for. Numbers only, all users together, with no location and no identifier. Kept until the end of the month, then only one total per provider stays.</li>
  <li><b>Alert counter:</b> how many were sent and shown, and the last one (including flight number).</li>
  <li><b>Device:</b> type, operating system, browser and its version, language, and city, country and internet provider from your connection. No IP address.</li>
  <li><b>Airport pickup and takeoff:</b> the flight you chose, about 30 hours.</li>
  <li><b>Evening summary:</b> how many planes passed near you, models and records, up to 3 days. <b>Busiest times:</b> average planes per hour, while alerts are on.</li>
  <li><b>Friends challenge:</b> the name you chose and your scores, up to 90 days or until you leave.</li>
  <li><b>Feedback:</b> up to 180 days. Read by the admin and checked automatically. Please leave out personal details.</li>
  <li><b>Usage data (only if you agree):</b> errors, taps that did nothing or were repeated, slow loads, which screens were opened, device type, browser, language and version. No location or ID, up to 14 days.</li>
  <li><b>Personal usage card:</b> removed on 2026-12-30. An old card of someone who agreed to it is deleted when the app is opened, and after 90 days at the latest.</li>
  <li><b>Against abuse:</b> a one-way hash of your IP address, up to an hour (admin logins: 30 days).</li>
  <li><b>Admin visits:</b> written to an audit log, deleted after 30 days.</li></ul></details>`][n];
  const V = [
    ["Cloudflare", "מארחת את האפליקציה והשרת. רואה כתובת IP ביומני הבקשות הרגילים.", "Hosts the app and the server. Sees your IP address in standard request logs."],
    ["Google, Apple, Mozilla, Microsoft", "שירות ההתראות של הדפדפן שלך מעביר את ההתראות, מוצפנות.", "Your browser's push service delivers the alerts, encrypted."],
    ["adsb.fi, adsb.lol, FlyItalyADSB, Vercel", "נתוני טיסות. מקבלים מהשרת אזור מעוגל, לא את המיקום המדויק ולא את ה-IP שלך.", "Flight data. They get a rounded area from our server, not your exact location or your IP."],
    ["adsbdb", "מקבל מהשרת מספר טיסה בלבד.", "Gets only a flight number from our server."],
    ["Planespotters", "תמונות מטוסים. נטענות ישירות מהם, אז הם רואים את ה-IP שלך, איזה מטוס פתחת, וכמה מטוסים שנבדקו לחידון.", "Plane photos. Loaded directly from them, so they see your IP, which plane you opened, and a few planes checked for the quiz."],
    ["Esri, CARTO, OpenStreetMap", "המפות. נטענות ישירות משם, אז הם רואים את ה-IP שלך ואת האזור שעל המסך. צילום הלוויין מגיע מ-Esri, ושמות היישובים שעליו מ-CARTO או מ-Esri. השטח, הרחובות והלילה מגיעים מ-Esri או מ-CARTO, ואם שניהם לא זמינים, מ-OpenStreetMap.", "Maps. Loaded directly from them, so they see your IP and the area on screen. Satellite photos come from Esri, and the place names on them from CARTO or Esri. Terrain, Streets and Night come from Esri or CARTO, and from OpenStreetMap when neither is available."],
    ["Open-Meteo", "מזג אוויר ואיכות אוויר. מהשרת: מיקום מעוגל לכ-1 ק\"מ, בלי IP. בחלק מהכלים ישירות מהמכשיר: מעוגל לכ-10 ק\"מ, עם ה-IP.", "Weather and air quality. From our server: location rounded to about 1 km, no IP. Some tools ask directly from your device: rounded to about 10 km, with your IP."],
    ["Microsoft Azure Speech", "קול מגדל, רק כשהוא מופעל בשרת. מקבל את משפט ההכרזה, כולל שם מקום שהגדרת, בלי קואורדינטות.", "Tower voice, only when it is enabled on the server. Gets the announcement text, including a saved place name, no coordinates."],
    ["Anthropic (Claude)", "בדיקה אוטומטית של תגובות. מקבלת את הטקסט של התגובה.", "Automatic check of feedback. Gets the feedback text."],
    ["CelesTrak, data.gov.il", "תחנת החלל ולוח נתב\"ג. לא מקבלים שום פרט עליך.", "Space station and the Ben Gurion board. They get nothing about you."]
  ];
  const T = [
    ["Sentry (ניסיון):", "Sentry (trial):",
      "הניסיון הסתיים ב-6.1.2027. כבוי כברירת מחדל. רק אם המנהל הפעיל אותו נשלחים סוג שגיאה ומיקום בקוד בלבד, בלי הודעת השגיאה עצמה, מיקום, טוקנים או פרטי משתמש; עובר דרך השרת שלנו, אז כתובת ה-IP שלך לא מגיעה ל-Sentry.",
      "The trial ended on 2027-01-06. Off by default. Only if the admin enabled it: error type and code location only, with no error message, location, tokens or user data; it passes through our server, so your IP never reaches Sentry."],
    ["Microsoft Clarity (ניסוי בלבד):", "Microsoft Clarity (trial only):",
      "הניסיון הסתיים ב-6.1.2027, והדפדפן חוסם את הסקריפט. כך זה פעל: רק בניסיון מוגבל שהמנהל מפעיל במפורש (עד 7 ימים בכל פעם) נטען סקריפט של Microsoft שמקליט שימוש במסך (הקלטות הפעלה ומפות חום) לשיפור הממשק. שדות טקסט ואזורים רגישים (הגדרות, משוב, התראות, מקומות שמורים, חיפוש, גלו והאוסף, מרכז הילדים, לוח נתב״ג) ממוסכים ולא נשלחים, והמפה עצמה ממוסכת; לא נאספת הסכמה לעוגיות, אז Clarity פועל בלי עוגיות ובלי שיתוף לפרסום. מיקום מדויק לא נשלח בכוונה, ופרטים אישיים לא אמורים להיראות בהקלטה. Microsoft מקבלת IP, מכשיר ודפדפן (User-Agent) ונתוני שימוש כמעבדת מידע. כבוי או הסתיים — הסקריפט לא נטען. לא במסך הניהול ולא בדף הזה.",
      "The trial ended on 2027-01-06, and the browser blocks the script. This is how it worked: only during a limited trial the admin explicitly turns on (up to 7 days at a time) does a Microsoft script load and record screen use (session recordings and heatmaps) to improve the interface. Text fields and sensitive areas (settings, feedback, alerts, saved places, search, Discover and your collection, the kids center, the TLV board) are masked and not sent, and the map itself is masked; no cookie consent is collected, so Clarity runs cookieless with no ad sharing. Exact location is not intentionally sent, and personal details should not be visible in the recording. Microsoft receives your IP, device and browser (User-Agent) and usage data as a data processor. Off or over — the script does not load. Never on the admin screen or this page."]
  ];
  // שואלים את השרת מה כבוי ואם יש מפתח מפה, כמו שהמפה שואלת. עד שיש תשובה, או כשאין, הקרדיט של המפות מוצג
  let known = false;
  const off = k => (known || (k !== "Esri" && k !== "CARTO")) && globalThis.srcOff?.(k);
  const draw = () => at.innerHTML = `<h2>${["מי עוד מקבל מידע", "Who else gets data"][n]}</h2><ul>${V.map(([names, ...x]) => [names.split(", ").filter(k => !off(k)).join(", "), ...x]).filter(v => v[0]).map(v => `<li><b><bdi>${v[0]}</bdi>:</b> ${v[1 + n]}</li>`).join("")}</ul>`
    + `<details><summary>${["כלים זמניים לשיפור האפליקציה", "Temporary tools for improving the app"][n]}</summary>${T.map(x => `<p><b>${x[n]}</b> ${x[2 + n]}</p>`).join("")}</details>`;
  draw();
  fetch("/api/map-config", { cache: "no-store", signal: AbortSignal.timeout?.(6000) }).then(r => r.ok ? r.json() : Promise.reject())
    .then(j => { globalThis.ESRI_KEY = j.esriKey || ""; globalThis.CARTO_KEY = j.cartoKey || ""; globalThis.SRC_OFF = Array.isArray(j.off) ? j.off : []; known = true; draw(); }).catch(() => {});
})();
