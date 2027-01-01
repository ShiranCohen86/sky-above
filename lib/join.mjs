// משיכה אחת לכמה בקשות (OPS-dead-request). ב-Worker, בקשה שהטלפון שלה התנתק מתה באמצע, וההבטחה שלה לא נגמרת אף פעם.
// לכן מי שמצטרף מחכה רק עד שהמשיכה בת 8 שניות, ואז מושך בעצמו. בלי זה כל הבקשות באותו מופע נתקעות עד שהוא מתחלף.
export const joinWait = { ms: 8000 };
export const flight = p => ({ p, at: Date.now() });
const left = f => f ? f.at + joinWait.ms - Date.now() : 0;
// מחזיר { v } או { e } כשמשיכה משותפת נגמרה, ו-null כשאין למה לחכות. כשאין משיכה, חייבים לא לחכות כלל:
// בודקים קודם map.has, אחרת שתי בקשות באותו רגע ימשכו שתיהן. אחרי משיכה שמתה, הראשון מושך והשאר מצטרפים אליו
export async function join(map, key) {
  for (let f; left(f = map.get(key)) > 0;) {
    let timer;
    const r = await Promise.race([f.p.then(v => ({ v }), e => ({ e })), new Promise(done => { timer = setTimeout(done, left(f), null); })]).catch(() => null);
    clearTimeout(timer); if (r) return r;
    if (map.get(key) === f) map.delete(key);
  }
  return null;
}
