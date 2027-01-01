// השמיים מעלינו - מחיקת הנתונים, תמונת המטוס והודעת המפה. נטען מ-app.js לפי דרישה.
// קובץ נפרד מ-more.js: העותק של more.js במטמון יכול להיות מהגרסה הקודמת, ושם הפונקציות האלה לא קיימות.
// כל שכבות המפה נפלו: app.js חוזר לבחירה של המשתמש ומנסה שוב כל דקה
TXT.he.tilesFail = "רקע המפה לא נטען. המטוסים וההתראות ממשיכים, וננסה שוב כל דקה.";
TXT.en.tilesFail = "The map background didn't load. Planes and alerts keep working, and we'll retry every minute.";
// הודעה אחת לכל נפילה: סבב כושל נוסף תוך 3 דקות הוא אותה נפילה. בלי רשת שותקים, ואומרים כשהיא חוזרת
var mapDown = 0;
function mapNote(now = Date.now()) {
  if (navigator.onLine === false) return;
  if (now - mapDown > 18e4) note(t("tilesFail"), false, "explain");
  mapDown = now;
}
// מחיקת כל הנתונים, אחרי לחיצה שנייה (app.js). שגיאה בכל שלב לפני הניקוי המקומי עוצרת הכול
async function wipeData() {
  if (store.get("sky-card")) await more(), await dropCard();
  if (store.get("sky-ideas", {})?.group) await loadIdeas(), await window.skyIdeas6.leave(true);
  // סימן ללשונית הזאת ולאחרות (ui8.js): בזמן המחיקה לא נרשמים שוב להתראות. מתחדש, כי ברשת איטית הביטול יכול לקחת יותר מדקה
  let told = 0, gap = false;
  const late = () => told && Date.now() - told > 50000; // הדף נתקע: ההגנה בלשוניות האחרות פגה
  const tell = on => { gap ||= late(); told = Date.now(); window.skyWipe?.(on); try { on ? localStorage.setItem("sky-wipe", Date.now()) : localStorage.removeItem("sky-wipe"); } catch {} };
  const drop = async () => {
    told = 0; gap = false; tell(true); const again = setInterval(() => tell(true), 20000);
    try {
      for (let i = 0; i < 20 && pushBusy; i++) await new Promise(r => setTimeout(r, 250)); // שליחה שכבר יצאה מכאן מסתיימת לפני הביטול
      await unsub(); // אחרי הכרטיס והקבוצה: אם משהו לפניו נכשל, ההתראות עוד רשומות ואפשר לנסות שוב
      try { await caches.delete("sky-recent"); } catch {}
    } catch (e) { tell(false); throw e; } finally { clearInterval(again); }
  };
  await drop();
  try { const st = await caches.open("sky-static"); for (const r of await st.keys()) if (/arcgis|openstreetmap|opentopomap/.test(r.url)) await st.delete(r); } catch {}
  if (gap || late()) await drop(); // לשונית אחרת יכלה להירשם שוב ולשמור עותק
  try { for (const s of [localStorage, sessionStorage]) for (const k of Object.keys(s).filter(k => k.startsWith("sky-"))) s.removeItem(k); } catch {}
  window.skyGone = true; // ideas5.js לא שומר את מקום המפה אחרי המחיקה
  S.me = null; // הסנכרון של סגירת הדף (pagehide) לא שולח את המיקום שוב
  location.href = "./";
}
