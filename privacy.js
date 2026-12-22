const HE = {
  t: "פרטיות",
  body: `<p><b>במכשיר:</b> הגדרות, מיקום, סיכום מעברי מטוסים (סימולטור, מקומי) וכיול מצפן ב-localStorage. מחיקה בהגדרות ← "למחוק את הנתונים שלי".</p>
  <p><b>מה נשלח לשרת ההתראות:</b> רק עם התראות לטלפון — כתובת ההתראות של הדפדפן, המיקום האחרון המדויק שלך (נקודה אחת עם זמן ודיוק; כל עדכון דורס את הקודם, אין היסטוריית מיקום), מקומות מופעלים (שם, מיקום ושעות, עד 3; נמחקים בכיבוי/מחיקה), סוגי המטוסים והטיסות שבחרת, ההגדרות (כולל אזור הזמן ושעות השקט) וגרסת האפליקציה, תאריכי יצירה/עדכון, ומונה התראות עם ההתראה האחרונה (כולל מספר טיסה). מהבקשה האחרונה נשמרים גם מכשיר, מערכת הפעלה, דפדפן וגרסתו, שפה ועיר/מדינה/ספק מ-Cloudflare — בלי IP ובלי fingerprinting. המנהל (אדם אחד, עם סיסמה) רואה את זה במסך ניהול פרטי; כניסות וקריאות (משתמשים, תגובות, שימוש) נרשמות ביומן ביקורת נפרד (עד אחת ל-5 דקות), שנמחק אחרי 30 יום. נמחק אחרי 45 יום בלי עדכון, או מיד בכיבוי התראות — אבל עותק גיבוי שהמנהל הוריד שורד מחיקה מהשרת. קובץ הגיבוי כולל את המיקומים ואת מפתח ההתראות, מוצפן בסיסמת המנהל, ונשמר רק במכשיר של המנהל. עותק לפני שחזור: עד 7 ימים.</p>
  <p><b>נתוני טיסות:</b> אזור מעוגל (כ-5 ק"מ) נשלח לשרת ולמקורות הטיסות (adsb.fi, adsb.lol, OpenSky) (או דרך גיבוי ב-Vercel), לא המיקום המדויק.</p>
  <p><b>כתובת IP:</b> נגד שימוש לרעה נשמר hash חד-כיווני שלה עד שעה (בכניסת מנהל: 30 יום), בלי הכתובת. Cloudflare רואה אותה ביומני הבקשות הרגילים.</p>
  <p><b>נתוני שימוש (רק בהסכמה):</b> שגיאות, לחיצות בלי תגובה וטעינות איטיות, בלי מיקום ובלי מזהה, עד 14 יום.</p>
  <p><b>תגובות:</b> עד 180 יום, רק המנהל קורא, ונשלחות גם לבדיקה אוטומטית אצל Anthropic (Claude). בלי פרטים אישיים.</p>
  <p><b>צדדים שלישיים:</b> אריחי מפה (Esri, OpenStreetMap, OpenTopoMap), Leaflet (unpkg) ותמונות מטוסים (Planespotters) נטענים מהשרתים שלהם ורואים את ה-IP שלך; שרתי המפה רואים גם את האזור המוצג. ל-Open-Meteo: מיקום מעוגל לכ-10 ק"מ (עננים). קול מגדל שולח הכרזות ל-Azure Speech, כולל שם מקום שהגדרת (בלי קואורדינטות). הפונט מקומי.</p>
  <p><b>מצלמה ואוספים מהשדה:</b> במצב מצלמה התמונה נשארת במכשיר. טיסת איסוף נשמרת בשרת עד 30 שעות (פוש לפני נחיתה). עם סיכום ערב נשמרים עד 3 ימים מספר מטוסים שעברו לידך, שמות דגמים ושורת שיאים/אתגר. עם התראות נשמר גם ממוצע מטוסים לידך בכל שעה ("מתי הכי עמוס"). יומן הטיסות רק בטלפון. גם נשמרים: מטוסים שהשתקת (יום), טיסת המראה (30 שעות), מצב שעון, ובאתגר חברים השם והניקוד שלך (עד 90 יום, נמחקים ביציאה).</p>
  <p><b>מה אין:</b> חשבון, היסטוריית מיקום, fingerprinting, מעקב פרסומי, מכירת מידע. לא לניווט.</p>`
};
const EN = {
  t: "Privacy",
  body: `<p><b>On device:</b> settings, location, a close-pass summary (simulator, local) and compass calibration in localStorage. Delete in Settings → "Delete my data".</p>
  <p><b>Sent to the alert server:</b> only with phone notifications — your push address, your exact last location (one point with time and accuracy; overwritten each update, no location history), enabled saved places (name, location, hours, up to 3; removed when turned off or deleted), plane types and flights you chose, your settings (including time zone and quiet hours) and app version, created/updated dates, and an alert counter with the last alert (including flight number). From your last request: device, operating system, browser and its version, language and coarse city/country/provider from Cloudflare — no IP, no fingerprinting. The admin (one person, password-protected) sees this on a private admin screen; visits and reads (users, feedback, usage) are written to a separate audit log (at most one per 5 minutes), deleted after 30 days. Deleted after 45 days without an update, or immediately when notifications are turned off — but a backup copy the admin downloaded survives server deletion. The backup file includes locations and the push key, is encrypted with the admin password, and is kept only on the admin's device. Pre-restore copy: up to 7 days.</p>
  <p><b>Flight data:</b> a rounded area (about 5 km) goes to our server and flight-data sources (adsb.fi, adsb.lol, OpenSky) (or via a Vercel backup), not your exact location.</p>
  <p><b>IP address:</b> against abuse, a one-way hash of it is kept up to an hour (admin logins: 30 days), not the address. Cloudflare sees it in standard request logs.</p>
  <p><b>Usage data (only if you agree):</b> errors, taps that did nothing and slow loads, no location or ID, up to 14 days.</p>
  <p><b>Feedback:</b> up to 180 days, admin-only, also sent for an automatic Anthropic (Claude) check. No personal details.</p>
  <p><b>Third parties:</b> map tiles (Esri, OpenStreetMap, OpenTopoMap), Leaflet (unpkg) and plane photos (Planespotters) load from their servers and see your IP; map servers also see the area on screen. Open-Meteo: location rounded to about 10 km (clouds). Tower voice sends announcements to Azure Speech, including a saved place name (no coordinates). The font is bundled.</p>
  <p><b>Camera and airport pickup:</b> in camera mode the picture stays on your device. A pickup flight is kept up to 30 hours (push before landing). With the evening summary: up to 3 days of planes passed near you, model names, records/challenge line. With alerts: average planes near you per hour ("Busiest times"). Flights log only on your phone. Also kept: planes you muted (a day), a takeoff flight (30 hours), watch mode, and in a friends challenge your name and scores (up to 90 days, removed when you leave).</p>
  <p><b>What there isn't:</b> an account, location history, fingerprinting, ad tracking, selling data. Not for navigation.</p>`
};
let lang = "en";
try { const raw = localStorage.getItem("sky-settings"), saved = JSON.parse(raw || "{}").lang;
  lang = saved === "he" || saved === "en" ? saved : raw && /^he|^iw/i.test(navigator.language || "") ? "he" : "en"; } catch {}
const d = lang === "en" ? EN : HE;
document.documentElement.lang = lang;
document.documentElement.dir = lang === "en" ? "ltr" : "rtl";
document.getElementById("t").textContent = d.t;
document.getElementById("body").innerHTML = d.body;
if (lang === "en") { const b = document.querySelector(".back"); b.setAttribute("aria-label", "Back"); b.textContent = "←"; }
