// למה משיכה מ-FlyItalyADSB נכשלה: שורה ביומן לכל כישלון, ברגע שהוא קורה, כדי שטעינה מחדש של ה-Hub לא תמחק אותה.
//   kind: quota = הספק דחה במכסה (429), http = קוד שגיאה אחר, timeout = לא ענה בזמן, network = החיבור נפל,
//         body = ענה אבל התשובה לא נקראה, shape = ענה 200 בלי רשימת מטוסים (אולי סירוב במילים), empty = ריק אחרי שהיו מטוסים,
//         cooling = לא פנינו כי עוד מחכים אחרי quota, off = המקור כבוי אצלנו
//   waitS: כמה שניות הספק ביקש לחכות (Retry-After), או null אם לא אמר. pull: shared = המשיכה של הארץ, other = מחוץ לה
// בלי כתובת, בלי מקום, בלי משתמש ובלי הטקסט שהספק החזיר
const DAY = 86400;
export function askedWait(v, now = Date.now()) {
  const s = String(v ?? "").trim(); if (!s) return null;
  const n = /^\d+(\.\d+)?$/.test(s) ? Number(s) : /^[A-Z][a-z]{2}, .+ GMT$/.test(s) ? (Date.parse(s) - now) / 1000 : NaN; // מספר שניות, או תאריך HTTP
  return Number.isFinite(n) ? Math.min(31 * DAY, Math.max(0, Math.ceil(n))) : null;
}
export const logFail = o => console.log(JSON.stringify({ event: "fly-fail", ...o }));
// עוטף את הפנייה עצמה: רושם ומחזיר בדיוק מה שהגיע. seen מספר לקורא אם הסיבה כבר נרשמה, ומה היא
export function watchFly(fetcher, pull, log = logFail, seen = {}, now = Date.now) {
  const note = o => { seen.noted = true; seen.why = o; try { log({ pull, ...o }); } catch {} };
  const fell = (e, other) => { note({ kind: e?.name === "TimeoutError" || e?.name === "AbortError" ? "timeout" : other, status: null, waitS: null }); throw e; };
  return async (url, init) => {
    let r;
    try { r = await fetcher(url, init); } catch (e) { fell(e, "network"); }
    if (!r.ok) note({ kind: r.status === 429 ? "quota" : "http", status: r.status, waitS: askedWait(r.headers?.get?.("Retry-After"), now()) });
    else if (typeof r.json === "function") { // אותה תשובה בדיוק, ורק כשקוראים אותה בודקים אם יש בה רשימה
      const read = r.json.bind(r);
      r.json = async () => { let j; try { j = await read(); } catch (e) { fell(e, "body"); } if (!Array.isArray(j?.ac || j?.aircraft)) note({ kind: "shape", status: r.status, waitS: null }); return j; };
    }
    return r;
  };
}
