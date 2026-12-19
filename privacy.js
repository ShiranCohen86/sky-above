// דף פרטיות סטטי, עברית ואנגלית לפי שפת האפליקציה
const HE = {
  t: "פרטיות",
  body: `<p><b>מה נשמר במכשיר שלך:</b> ההגדרות והמיקום האחרון, ב-localStorage. אפשר למחוק הכול בהגדרות ← "למחוק את הנתונים שלי".</p>
  <p><b>מה נשלח לשרת ההתראות:</b> רק אם הפעלת התראות לטלפון — כתובת ההתראות של הדפדפן, מיקום מעוגל לכ-100 מטר, סוגי המטוסים, מספרי הטיסות והמטוסים שבחרת לקבל עליהם התראה, השפה, אזור הזמן ושעות השקט. זה נשמר עד 45 יום מהעדכון האחרון, ואז נמחק. כיבוי ההתראות בהגדרות מוחק את הרשומה מיד.</p>
  <p><b>נתוני טיסות:</b> כדי להביא מטוסים סביבך, אזור מעוגל (כ-5 ק"מ) נשלח לשרת שלנו ולמקורות נתוני הטיסות (adsb.fi, adsb.lol, OpenSky). כשהמקורות לא עונים לשרת, האזור המעוגל עובר גם דרך שרת גיבוי שלנו אצל Vercel. המיקום המדויק לא נשלח אליהם.</p>
  <p><b>כתובת IP:</b> כדי למנוע שימוש לרעה, השרת שלנו שומר גרסה מוצפנת חד-כיוונית (hash עם מפתח סודי) של כתובת ה-IP שלך עד שעה, בלי הכתובת עצמה. ניסיונות כניסה שגויים לדף המנהל נשמרים ביומן עד 30 יום. ספק האירוח שלנו (Cloudflare) רואה את כתובת ה-IP ביומני הבקשות הרגילים שלהם.</p>
  <p><b>נתוני שימוש (רק אם הסכמת):</b> שגיאות בקוד, לחיצות שלא עשו כלום, טעינות איטיות, אילו מסכים נפתחו, גרסת האפליקציה, השפה וסוג המכשיר והדפדפן. בלי מיקום, בלי מזהה קבוע ובלי מה שכתבת. נשמרים כמונים לכל יום עד 14 יום, ורק מנהל האפליקציה רואה אותם. אפשר לכבות בהגדרות.</p>
  <p><b>תגובות:</b> מה שכתבת בתיבת התגובות נשמר עד 180 יום ורק מנהל האפליקציה קורא אותו. כדי למיין תגובות, הטקסט נשלח גם לבדיקה אוטומטית אצל Anthropic (Claude). אל תכתוב פרטים אישיים.</p>
  <p><b>צדדים שלישיים:</b> אריחי מפה (Esri, OpenStreetMap, OpenTopoMap), פונט (Google Fonts), ספריית מפה (Leaflet מ-unpkg) ותמונות מטוסים (Planespotters) נטענים מהשרתים שלהם ורואים את כתובת ה-IP שלך, כמו בכל אתר. שרתי המפה רואים גם איזה אזור מוצג על המסך. כדי לומר אם מטוס מאחורי עננים, נשלח ל-Open-Meteo מיקום מעוגל לכ-10 ק"מ.</p>
  <p><b>מצלמה ואוספים מהשדה:</b> במצב מצלמה התמונה מוצגת רק במכשיר ולא נשלחת. מספר טיסה שבחרת לאסוף נשמר בשרת ההתראות עד 30 שעות, כדי לשלוח פוש לפני הנחיתה. אם הפעלת סיכום ערב, השרת שומר עד 3 ימים כמה מטוסים עברו לידך היום ואת שמות הדגמים, ואת שורת השיאים והאתגר של היום, שמתחלפת כל יום. כשההתראות פעילות השרת שומר גם כמה מטוסים יש בממוצע לידך בכל שעה, בשביל "מתי הכי עמוס". יומן הטיסות שלך נשמר רק בטלפון.</p>
  <p><b>מה אין:</b> אין חשבון, אין מעקב פרסומי, אין מכירת מידע. נתוני הטיסות אינם לניווט.</p>`
};
const EN = {
  t: "Privacy",
  body: `<p><b>On your device:</b> your settings and last location, in localStorage. Delete everything in Settings → "Delete my data".</p>
  <p><b>Sent to the alert server:</b> only if you turned on phone notifications — your browser's push address, a location rounded to about 100 m, the plane types, flight numbers and planes you chose alerts for, language, time zone and quiet hours. Kept up to 45 days after the last update, then deleted. Turning notifications off in Settings deletes the record immediately.</p>
  <p><b>Flight data:</b> to fetch planes around you, a rounded area (about 5 km) is sent to our server and to flight-data sources (adsb.fi, adsb.lol, OpenSky). When the sources don't answer our server, the rounded area also goes through our backup server at Vercel. Your exact location is not sent to them.</p>
  <p><b>IP address:</b> to prevent abuse, our server keeps a one-way scrambled version (a keyed hash) of your IP address for up to an hour, not the address itself. Failed sign-ins to the admin page stay in a log for up to 30 days. Our host (Cloudflare) sees your IP address in their standard request logs.</p>
  <p><b>Usage data (only if you agreed):</b> code errors, taps that did nothing, slow loads, which screens were opened, the app version, language and device and browser type. No location, no lasting ID and nothing you typed. Kept as daily counts for up to 14 days and seen only by the app admin. You can turn it off in Settings.</p>
  <p><b>Feedback:</b> what you write in the feedback box is kept up to 180 days and read only by the app admin. To sort feedback, the text is also sent for an automatic check by Anthropic (Claude). Don't write personal details.</p>
  <p><b>Third parties:</b> map tiles (Esri, OpenStreetMap, OpenTopoMap), the font (Google Fonts), the map library (Leaflet from unpkg) and plane photos (Planespotters) load from their servers and see your IP address, as on any website. The map servers also see which area is on screen. To tell if a plane is behind clouds, a location rounded to about 10 km is sent to Open-Meteo.</p>
  <p><b>Camera and airport pickup:</b> in camera mode the picture stays on your device and is never sent. A flight you chose to pick up is kept on the alert server for up to 30 hours, to send a push before it lands. If you turned on the evening summary, the server keeps for up to 3 days how many planes passed near you today with their model names, plus today's records and challenge line, which is replaced every day. With alerts on, the server also keeps the average number of planes near you per hour, for "Busiest times". Your flights log stays only on your phone.</p>
  <p><b>What there isn't:</b> no account, no ad tracking, no selling data. Flight data is not for navigation.</p>`
};
let lang = "en"; // חדש: אנגלית; קיים בלי שפה שמורה: לפי המכשיר
try { const raw = localStorage.getItem("sky-settings"), saved = JSON.parse(raw || "{}").lang;
  lang = saved === "he" || saved === "en" ? saved : raw && /^he|^iw/i.test(navigator.language || "") ? "he" : "en"; } catch {}
const d = lang === "en" ? EN : HE;
document.documentElement.lang = lang;
document.documentElement.dir = lang === "en" ? "ltr" : "rtl";
document.getElementById("t").textContent = d.t;
document.getElementById("body").innerHTML = d.body;
