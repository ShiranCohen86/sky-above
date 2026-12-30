// דף הפרטיות: קצר, ומתאר רק מה שהקוד עושה. טיוטה עד לבדיקה של עורך דין. הרשימה המלאה, הספקים והכלים הזמניים ב-privacy-card.js (מחוץ לתקציב הטעינה).
const HE = {
  t: "פרטיות",
  body: `<p>אין חשבון, אין פרסומות ואין מכירת מידע. עודכן: 31.12.2026.</p>
  <h2>מה נשאר בטלפון</h2>
  <p>ההגדרות, המיקום המדויק, יומן הטיסות, האלבום, הניקוד וכיול המצפן. במצב מצלמה התמונה לא יוצאת מהמכשיר.</p>
  <h2>מה נשמר בשרת</h2>
  <p>כדי להראות מטוסים ומזג אוויר, הטלפון שולח לשרת אזור מעוגל (כ-5 ק"מ למטוסים, כ-1 ק"מ למזג אוויר), גם של מקומות שמורים. הוא לא נשמר כמיקום שלך. בלי התראות, השרת לא שומר את המיקום שלך. עם התראות נשמרת הנקודה האחרונה בלבד: כל עדכון דורס את הקודם, ואין היסטוריית מיקום.</p>
  <p>מנהל האפליקציה (אדם אחד) רואה במסך הניהול את ההגדרות, המכשיר, ספק האינטרנט, הטיסות שבחרת וההתראה האחרונה. במקום המיקום הוא רואה רק עיר ואזור גדול.</p>
  <div id="stored"><p>הרשימה המלאה לא נטענה. צריך חיבור לרשת.</p></div>
  <h2>מחיקה ועותקי גיבוי</h2>
  <p>כיבוי ההתראות מוחק מיד מהשרת את כל הרשומות של המכשיר. "למחוק את הנתונים שלי" בהגדרות מוחק גם את מה שבטלפון ומוציא מאתגר החברים. אם השרת לא אישר את המחיקה, מופיעה הודעה לנסות שוב. בלי עדכון 45 יום הרשומה נמחקת לבד. תגובות ונתוני שימוש לא מחוברים אליך, ולכן נמחקים רק בתאריך שלהם.</p>
  <p>המנהל מוריד מדי פעם עותק גיבוי, מוצפן בסיסמת המנהל, ושומר אותו אצלו. יש בו כל מה שנשמר בשביל ההתראות (כולל כתובת ההתראות, המכשיר, העיר, הטיסות שבחרת וההתראה האחרונה), אבל המיקום מעוגל לכ-1 ק"מ ואין מקומות שמורים. יש בו גם תגובות, מזהי קבוצות חברים ומפתח השליחה של השרת. <b>עותק גיבוי שהמנהל הוריד שורד מחיקה מהשרת</b>, אבל שחזור ממנו לא מחזיר את מי שמחק: השרת שומר סימן מחיקה (hash בלבד) 45 יום, ורשומה ישנה יותר נמחקת ממילא. חריג אחד: אם כל השרת אבד, גם הסימן אבד, והרשומה עלולה לחזור עד 45 יום מהעדכון האחרון שלה. עותק שנשמר בשרת לפני שחזור, גם הוא עם מיקום מעוגל, נמחק אחרי 7 ימים, ומחיקה שלך מוחקת אותך גם ממנו.</p>
  <h2>ילדים</h2>
  <p>לא מבקשים שם, גיל או כתובת. הניקוד, האלבום והמשחקים של הילדים נשמרים בטלפון. הורה הוא שמפעיל מיקום, התראות ואתגר חברים, ובאתגר עדיף כינוי ולא שם אמיתי, כי שאר הקבוצה רואה אותו. הורה יכול למחוק בהגדרות, כמו שכתוב למעלה.</p>
  <div id="vendors"><p>רשימת השירותים החיצוניים לא נטענה. צריך חיבור לרשת.</p></div>
  <h2>יצירת קשר</h2>
  <p>שאלה או בקשה בנושא פרטיות: <a href="mailto:shiranc@muse.ai">shiranc@muse.ai</a> (רואים את הכתובת שלך). או הגדרות ← "לכתוב תגובה": אנונימי, בלי תשובה אישית.</p>
  <h2>מה אין</h2>
  <p>היסטוריית מיקום, fingerprinting או מעקב פרסומי. <a href="terms.html">תנאי שימוש</a> · <a href="sources.html">מקורות ורישיונות</a></p>`
};
const EN = {
  t: "Privacy",
  body: `<p>No account, no ads and no selling of data. Updated: 2026-12-31.</p>
  <h2>What stays on your phone</h2>
  <p>Settings, exact location, flight log, album, scores and compass calibration. In camera mode the picture never leaves your device.</p>
  <h2>What the server keeps</h2>
  <p>To show planes and weather, the phone sends our server a rounded area (about 5 km for planes, about 1 km for weather), also for saved places. It is not kept as your location. Without alerts, the server does not store your location. With alerts it keeps only the last point: each update overwrites the one before, with no location history.</p>
  <p>The app's admin (one person) sees your settings, device, internet provider, chosen flights and last alert on the admin screen. In place of your location there is only a city and a large area.</p>
  <div id="stored"><p>The full list did not load. A connection is needed.</p></div>
  <h2>Deletion and backup copies</h2>
  <p>Turning alerts off deletes all of this device's records from the server right away. "Delete my data" in Settings also clears your phone and takes you out of the friends challenge. If the server did not confirm the deletion, a message asks you to try again. After 45 days without an update the record is deleted by itself. Feedback and usage data are not linked to you, so they go only on their own date.</p>
  <p>From time to time the admin downloads a backup, encrypted with the admin password, and keeps it. It holds everything kept for alerts (including the push address, device, city, chosen flights and last alert), but the location is rounded to about 1 km and saved places are left out. It also holds feedback, friend-group IDs and the server's sending key. <b>A backup copy the admin downloaded survives server deletion</b>, but restoring it does not bring back anyone who deleted: the server keeps a deletion mark (a hash only) for 45 days, and older records are deleted anyway. One exception: if the whole server is lost, the mark is lost too, and the record could return until 45 days after its last update. A copy kept on the server before a restore, also with a rounded location, is deleted after 7 days, and deleting your data removes you from it too.</p>
  <h2>Children</h2>
  <p>We don't ask for a name, age or address. Children's scores, album and games are kept on the phone. A parent should be the one to turn on location, alerts and the friends challenge, and a nickname is better than a real name there, because the rest of the group sees it. A parent can delete data in Settings, as described above.</p>
  <div id="vendors"><p>The list of outside services did not load. A connection is needed.</p></div>
  <h2>Contact</h2>
  <p>A privacy question or request: <a href="mailto:shiranc@muse.ai">shiranc@muse.ai</a> (we see your address). Or Settings → "Write feedback": anonymous, no personal reply.</p>
  <h2>What there isn't</h2>
  <p>Location history, fingerprinting or ad tracking. <a href="terms.html">Terms</a> · <a href="sources.html">Sources and licenses</a></p>`
};
const lang = document.documentElement.lang === "he" ? "he" : "en", d = lang === "en" ? EN : HE;
document.title = d.t + " · " + document.title;
document.getElementById("t").textContent = d.t;
document.getElementById("body").innerHTML = d.body;
if (lang === "en") { const b = document.querySelector(".back"); b.setAttribute("aria-label", "Back"); b.textContent = "←"; }
