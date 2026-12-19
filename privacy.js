// פרטיות: עברית/אנגלית לפי שפת האפליקציה
const HE = {
  t: "פרטיות",
  body: `<p><b>במכשיר שלך:</b> הגדרות ומיקום אחרון ב-localStorage. מחיקה: הגדרות ← "למחוק את הנתונים שלי".</p>
  <p><b>מה נשלח לשרת ההתראות:</b> רק עם התראות לטלפון — כתובת ההתראות של הדפדפן, המיקום האחרון המדויק שלך (נקודה אחת עם זמן ודיוק; כל עדכון דורס את הקודם, אין היסטוריית מיקום), סוגי המטוסים והטיסות שבחרת וההגדרות (מראש, מרחק, צליל, קול, סיכום ערב, שפה, אזור הזמן ושעות השקט). מהבקשה האחרונה נשמרים גם מכשיר/דפדפן/שפה ועיר/מדינה/ספק מ-Cloudflare — בלי IP ובלי fingerprinting. המנהל (אדם אחד, עם סיסמה) רואה את זה במסך ניהול פרטי; כל כניסה נרשמת ביומן ביקורת. נמחק אחרי 45 יום בלי עדכון, או מיד בכיבוי התראות.</p>
  <p><b>נתוני טיסות:</b> אזור מעוגל (כ-5 ק"מ) נשלח לשרת שלנו ולמקורות הטיסות (adsb.fi, adsb.lol, OpenSky). המיקום המדויק לא נשלח אליהם.</p>
  <p><b>כתובת IP:</b> נגד שימוש לרעה, השרת שומר hash חד-כיווני של ה-IP עד שעה, בלי הכתובת עצמה. Cloudflare רואה את ה-IP ביומני הבקשות הרגילים שלהם.</p>
  <p><b>תגובות:</b> נשמרות עד 180 יום, רק המנהל קורא, והטקסט נשלח גם לבדיקה אוטומטית אצל Anthropic (Claude). אל תכתוב פרטים אישיים.</p>
  <p><b>צדדים שלישיים:</b> אריחי מפה (Esri, OpenStreetMap, OpenTopoMap), פונט (Google Fonts), Leaflet (מ-unpkg) ותמונות מטוסים (Planespotters) נטענים מהשרתים שלהם ורואים את ה-IP שלך, כמו בכל אתר; שרתי המפה רואים גם את האזור המוצג. ל-Open-Meteo נשלח מיקום מעוגל לכ-10 ק"מ (עננים).</p>
  <p><b>מצלמה ואוספים מהשדה:</b> במצב מצלמה התמונה נשארת במכשיר ולא נשלחת. טיסה שבחרת לאסוף נשמרת בשרת עד 30 שעות (פוש לפני נחיתה). עם סיכום ערב, השרת שומר עד 3 ימים כמה מטוסים עברו לידך היום, שמות דגמים ושורת שיאים/אתגר יומית. עם התראות, נשמר גם ממוצע מטוסים לידך בכל שעה, בשביל "מתי הכי עמוס". יומן הטיסות נשמר רק בטלפון.</p>
  <p><b>מה אין:</b> חשבון, היסטוריית מיקום, fingerprinting, מעקב פרסומי או מכירת מידע. נתוני הטיסות אינם לניווט.</p>`
};
const EN = {
  t: "Privacy",
  body: `<p><b>On your device:</b> settings and last location in localStorage. Delete: Settings → "Delete my data".</p>
  <p><b>Sent to the alert server:</b> only with phone notifications — your browser's push address, your exact last location (one point with time and accuracy; each update overwrites it, no location history), the plane types and flights you chose and your settings (lead, distance, sound, voice, evening summary, language, time zone and quiet hours). From your last request: device/browser/language and coarse city/country/provider from Cloudflare — no IP, no fingerprinting. The admin (one person, password-protected) sees this on a private admin screen; every visit is written to an audit log. Deleted after 45 days without an update, or immediately when notifications are turned off.</p>
  <p><b>Flight data:</b> a rounded area (about 5 km) is sent to our server and flight-data sources (adsb.fi, adsb.lol, OpenSky). Your exact location is not sent to them.</p>
  <p><b>IP address:</b> against abuse, our server keeps a one-way hash of your IP for up to an hour, not the address itself. Cloudflare sees your IP in their standard request logs.</p>
  <p><b>Feedback:</b> kept up to 180 days, read only by the admin, and sent for an automatic check by Anthropic (Claude). Don't write personal details.</p>
  <p><b>Third parties:</b> map tiles (Esri, OpenStreetMap, OpenTopoMap), the font (Google Fonts), Leaflet (from unpkg) and plane photos (Planespotters) load from their servers and see your IP, as on any website; map servers also see the area on screen. Open-Meteo gets a location rounded to about 10 km (clouds).</p>
  <p><b>Camera and airport pickup:</b> in camera mode the picture stays on your device, never sent. A pickup flight is kept on the server up to 30 hours (push before landing). With the evening summary, the server keeps up to 3 days how many planes passed near you today, model names, and a daily records/challenge line. With alerts on, it also keeps the average planes near you per hour, for "Busiest times". Your flights log stays only on your phone.</p>
  <p><b>What there isn't:</b> an account, location history, fingerprinting, ad tracking or selling data. Flight data is not for navigation.</p>`
};
let lang = "en"; // חדש: אנגלית
try { const raw = localStorage.getItem("sky-settings"), saved = JSON.parse(raw || "{}").lang;
  lang = saved === "he" || saved === "en" ? saved : raw && /^he|^iw/i.test(navigator.language || "") ? "he" : "en"; } catch {}
const d = lang === "en" ? EN : HE;
document.documentElement.lang = lang;
document.documentElement.dir = lang === "en" ? "ltr" : "rtl";
document.getElementById("t").textContent = d.t;
document.getElementById("body").innerHTML = d.body;
