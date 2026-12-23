// דף הפרטיות, הפסקה על כרטיס השימוש האישי (2.49). קובץ נפרד, כי privacy.js נספר בתקציב הטעינה הראשונה של האפליקציה.
(function () {
  const body = document.getElementById("body"); if (!body) return;
  const TX = {
    he: { b: "כרטיס שימוש אישי (רק בהסכמה נפרדת):", t: "מתי נכנסת ולכמה זמן, דגמי המטוסים, חברות התעופה והיעדים שפתחת, הכלים שהשתמשת בהם, הטיסות שהתחלת לעקוב אחריהן, סוג המכשיר, השפה, גרסת האפליקציה והעיר המשוערת לפי חיבור האינטרנט. אם ההתראות פעילות, הכרטיס מחובר אליהן. רק מנהל האפליקציה רואה אותו, והוא משמש להבנה איך ולמה משתמשים באפליקציה. בלי שם, בלי מיקום מדויק, בלי היסטוריית מיקומים ובלי טקסט שכתבת. כל פרט נמחק אחרי 90 יום. כיבוי בהגדרות, או \"למחוק את הנתונים שלי\", מוחק את הכרטיס מהשרת מיד." },
    en: { b: "Personal usage card (only if you agree separately):", t: "when you came and for how long, the plane types, airlines and destinations you opened, the tools you used, flights you started following, device type, language, app version and an approximate city from your internet connection. If alerts are on, the card is linked to them. Only the app's admin sees it, to understand how and why people use the app. No name, no exact location, no location history and nothing you typed. Every detail is deleted after 90 days. Turning it off in Settings, or \"Delete my data\", deletes the card from the server right away." }
  };
  const x = TX[document.documentElement.lang === "he" ? "he" : "en"], p = document.createElement("p"), b = document.createElement("b");
  b.textContent = x.b; p.append(b, " " + x.t);
  const at = [...body.children].find(el => /נתוני שימוש|Usage data/.test(el.textContent)); if (at) at.after(p); else body.append(p);
})();
