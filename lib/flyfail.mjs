// למה משיכה מ-FlyItalyADSB נכשלה: שורה ביומן לכל כישלון, ברגע שהוא קורה, כדי שטעינה מחדש של ה-Hub לא תמחק אותה.
//   kind: quota = הספק דחה במכסה (429), http = קוד שגיאה אחר, timeout = לא ענה בזמן, network = החיבור נפל,
//         body = ענה אבל התשובה לא נקראה, empty = ריק אחרי שהיו מטוסים, cooling = לא פנינו כי עוד מחכים אחרי quota
//   waitS: כמה שניות הספק ביקש לחכות (Retry-After), או null אם לא אמר. pull: shared = המשיכה של הארץ, other = מחוץ לה
// בלי כתובת, בלי מקום, בלי משתמש ובלי הטקסט שהספק החזיר
const DAY = 86400;
export function askedWait(v, now = Date.now()) {
  const s = String(v ?? "").trim(); if (!s) return null;
  const n = /^\d+(\.\d+)?$/.test(s) ? Number(s) : /[a-z]/i.test(s) ? (Date.parse(s) - now) / 1000 : NaN; // מספר שניות, או תאריך
  return Number.isFinite(n) ? Math.min(31 * DAY, Math.max(0, Math.round(n))) : null;
}
export const logFail = o => console.log(JSON.stringify({ event: "fly-fail", ...o }));
// עוטף את הפנייה עצמה: רושם ומחזיר בדיוק מה שהגיע. seen מספר לקורא אם הסיבה כבר נרשמה
export function watchFly(fetcher, pull, log = logFail, seen = {}, now = Date.now) {
  const note = o => { seen.noted = true; try { log({ pull, ...o }); } catch {} };
  return async (url, init) => {
    let r;
    try { r = await fetcher(url, init); } catch (e) { note({ kind: e?.name === "TimeoutError" || e?.name === "AbortError" ? "timeout" : "network", status: null, waitS: null }); throw e; }
    if (!r.ok) note({ kind: r.status === 429 ? "quota" : "http", status: r.status, waitS: askedWait(r.headers?.get?.("Retry-After"), now()) });
    return r;
  };
}
