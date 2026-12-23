// דף הפרטיות, הפסקה על כרטיס השימוש האישי (2.49). קובץ נפרד, כי privacy.js נספר בתקציב הטעינה הראשונה של האפליקציה.
(function () {
  const body = document.getElementById("body"); if (!body) return;
  const TX = {
    he: { b: "כרטיס שימוש אישי (רק בהסכמה נפרדת):", t: "מתי נכנסת, לכמה זמן ומאיפה (התראה, מסך הבית או דפדפן), דגמי המטוסים שפתחת, חברות התעופה שלהם ומאיפה ולאן הם טסים, הכלים שהשתמשת בהם, הטיסות שהתחלת לעקוב אחריהן, סוג המכשיר, מערכת ההפעלה, הדפדפן והגרסה שלו, השפה, גרסת האפליקציה, והעיר והמדינה המשוערות לפי חיבור האינטרנט. אם ההתראות פעילות, הכרטיס מחובר אליהן. רק מנהל האפליקציה רואה אותו, והוא משמש להבנה איך ולמה משתמשים באפליקציה. בלי שם, בלי מיקום מדויק, בלי היסטוריית מיקומים ובלי טקסט שכתבת. כל פרט נמחק אחרי 90 יום. כיבוי בהגדרות, או \"למחוק את הנתונים שלי\", מוחק את הכרטיס מהשרת מיד." },
    en: { b: "Personal usage card (only if you agree separately):", t: "when you came, for how long and how you got in (alert, home screen or browser), the plane types you opened with their airline and where they fly from and to, the tools you used, flights you started following, device type, operating system, browser and its version, language, app version, and an approximate city and country from your internet connection. If alerts are on, the card is linked to them. Only the app's admin sees it, to understand how and why people use the app. No name, no exact location, no location history and nothing you typed. Every detail is deleted after 90 days. Turning it off in Settings, or \"Delete my data\", deletes the card from the server right away." }
  };
  const x = TX[document.documentElement.lang === "he" ? "he" : "en"], p = document.createElement("p"), b = document.createElement("b");
  b.textContent = x.b; p.append(b, " " + x.t);
  const s = document.createElement("p"), sb = document.createElement("b");
  sb.textContent = document.documentElement.lang === "he" ? "Sentry (ניסיון):" : "Sentry (trial):";
  s.append(sb, document.documentElement.lang === "he" ? " כבוי כברירת מחדל. רק אם המנהל הפעיל אותו נשלחים סוג שגיאה, הודעה מנוקה ומיקום בקוד, בלי הודעה חופשית, מיקום, טוקנים או פרטי משתמש; עובר דרך השרת שלנו, אז כתובת ה-IP שלך לא מגיעה ל-Sentry." : " off by default. Only if the admin enabled it: error type, scrubbed message and code location, with no free message, location, tokens or user data; it passes through our server, so your IP never reaches Sentry.");
  const at = [...body.children].find(el => /נתוני שימוש|Usage data/.test(el.textContent)); if (at) at.after(p, s); else body.append(p, s);
})();
