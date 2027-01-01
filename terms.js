const HE = {
  t: "תנאי שימוש",
  body: `<p><b>מה זה:</b> Sky Above מציגה מטוסים חיים ממקורות ציבוריים ומתריעה לפני שסוג מטוס שבחרת עובר לידך. עודכן: 1.1.2027.</p>
<p><b>לא לניווט:</b> הנתונים עלולים להיות חסרים, מאוחרים או שגויים. מטוס בלי משדר לא נראה, ומטוסים נמוכים לא תמיד מופיעים. לא לניווט, לא לבטיחות טיסה ולא להחלטות חירום.</p>
<p><b>התראות:</b> מאמץ סביר בלבד, בלי הבטחת מסירה. התראה תלויה בהרשאות, בדפדפן/מערכת ההפעלה, בחיבור ובמיקום האחרון שסונכרן. כשהאפליקציה סגורה אין מעקב מיקום ברקע.</p>
<p><b>האחריות שלך:</b> הרשאות מיקום/התראות, שעות שקט, ובמצב ילדים אחריות ההורה. אל תשתמש בשירות כדי להטריד, לעקוב אחרי אדם או לעקוף מגבלות קצב.</p>
<p><b>נתונים וקרדיט:</b> נתוני המטוסים ברישיון <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>. שאר הנתונים והספריות בתנאי בעליהם, לפי <a href="sources.html">דף המקורות</a>. שאר הקוד והעיצוב שלנו.</p>
<p><b>פרטיות:</b> ראו <a href="privacy.html">דף הפרטיות</a>. אפשר למחוק נתונים בהגדרות בכל זמן.</p>
<p><b>שינויים והפסקה:</b> השירות עלול להשתנות או להיפסק. שימוש לרעה עלול לחסום גישה. תנאים אלה עלולים להתעדכן; הגרסה כאן היא הקובעת.</p>
<p><b>אחריות:</b> במידה המותרת בדין, אין אחריות לנזק מהסתמכות על נתון חסר/מאוחר או מהתראה שהוחמצה. הדין החל: ישראל.</p>`
};
const EN = {
  t: "Terms of use",
  body: `<p><b>What this is:</b> Sky Above shows live aircraft from public sources and alerts you before a plane type you picked passes near you. Updated: 2027-01-01.</p>
<p><b>Not for navigation:</b> data can be missing, delayed or wrong. Aircraft without a transponder are invisible, and low ones may be missing. Not for navigation, flight safety or emergency decisions.</p>
<p><b>Alerts:</b> best effort only, no delivery guarantee. Alerts depend on permissions, browser/OS, connection and your last synced location. A closed app cannot track location in the background.</p>
<p><b>Your responsibility:</b> location/notification permissions, quiet hours, and parental responsibility in kids mode. Do not use the service to harass, track a person, or bypass rate limits.</p>
<p><b>Data and credit:</b> plane data is licensed <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>. Other data and libraries have their own terms (<a href="sources.html">sources</a>). All other code and design is ours.</p>
<p><b>Privacy:</b> see the <a href="privacy.html">privacy page</a>. You can delete your data in Settings at any time.</p>
<p><b>Changes and stopping:</b> the service may change or stop. Abuse may block access. These terms may be updated; the version here governs.</p>
<p><b>Liability:</b> to the extent permitted by law, no liability for reliance on missing/delayed data or a missed alert. Governing law: Israel.</p>`
};
const lang = document.documentElement.lang === "he" ? "he" : "en", d = lang === "en" ? EN : HE;
document.title = d.t + " · Sky Above";
document.getElementById("t").textContent = d.t;
document.getElementById("body").innerHTML = d.body;
if (lang === "en") { const b = document.querySelector(".back"); b.setAttribute("aria-label", "Back"); b.textContent = "←"; }
