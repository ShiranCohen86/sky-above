// שגיאות של ה-Worker נספרות בזיכרון ונשלחות ל-Hub יחד: קריאה אחת לכל היותר ל-5 שניות (לכל מופע של ה-Worker), עם המספר שנצבר.
// שגיאה בודדת נשלחת מיד. כשהשליחה נכשלת הספירה נשמרת ויוצאת עם השגיאה הבאה.
export const ERR_GAP_MS = 5000, ERR_KINDS = 20, ERR_STUCK_MS = 30000; // אחרי 30 שניות Cloudflare עוצרת עבודת רקע של בקשה
export function errorBatch() {
  const count = new Map(); let waiting = 0, sent = 0;
  const add = (kind, n) => { const k = count.has(kind) || count.size < ERR_KINDS ? kind : "Other"; count.set(k, (count.get(k) || 0) + n); };
  async function run(send) {
    const wait = Math.min(ERR_GAP_MS, sent + ERR_GAP_MS - Date.now()), mine = waiting;
    if (wait > 0) await new Promise(r => setTimeout(r, wait));
    if (waiting !== mine) return; // בקשה אחרת לקחה את השליחה
    const batch = [...count]; count.clear(); waiting = 0; sent = Date.now();
    try { await send(batch); } catch { for (const [k, n] of batch) add(k, n); }
  }
  // keep: ctx.waitUntil, כדי שההמתנה תמשיך אחרי שהתשובה נשלחה
  return (kind, send, keep = () => {}) => {
    add(String(kind || "Error").slice(0, 40), 1);
    if (waiting && Date.now() - waiting < ERR_STUCK_MS) return;
    waiting = Date.now(); keep(run(send));
  };
}
