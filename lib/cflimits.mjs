// מתי התוכנית החינמית של Cloudflare כבר לא מספיקה (OPS-cf-limits). הערכה מתוך השרת, בלי מפתח ל-Cloudflare:
// מספרים בלבד, נצברים בזיכרון ונשמרים ברשומה אחת בערך פעם בדקה, ולא בכל בקשה. מה שנצבר ולא נשמר לפני שהשרת נרדם לא נספר.
// המספר הקובע הוא זה שבחשבון ב-Cloudflare.
const KEY = "cf", DAY = 864e5, MIN = 60000;
export const USES = ["req", "hub", "write", "read"];
// המגבלות היומיות של התוכנית החינמית (developers.cloudflare.com/workers/platform/pricing ו-durable-objects/platform/pricing), עד 00:00 UTC
export const CAPS = { req: 1e5, hub: 1e5, write: 1e5, read: 5e6 }, NEAR = 70, DAYS = 3, WEEK = 7;
const dayOf = t => new Date(t).toISOString().slice(0, 10);
const big = v => Number.isInteger(v) && v > 0 ? Math.min(v, 1e6) : 0;

// שגיאה בגלל מגבלה, או null. הטקסט המלא לא נשמר ולא נשלח, רק הסוג
export function limitKind(e) {
  const m = String(e?.message || "");
  if (/subrequests/i.test(m)) return "sub";
  if (/exceeded[^.]*cpu/i.test(m)) return "cpu";
  if (!/exceeded allowed|free tier/i.test(m)) return null;
  return /written|write/i.test(m) ? "write" : /rows read/i.test(m) ? "read" : /duration/i.test(m) ? "time" : "req";
}

// עוטף את האחסון וסופר שורות לפי כללי החיוב: get ו-list הן קריאות, put, delete ו-setAlarm הן כתיבות
export function meterStorage(storage) {
  const m = { write: 0, read: 0, hub: 0, err: null, rec: null };
  const many = k => Array.isArray(k) ? k.length : 1;
  const COST = { get: ([k]) => { m.read += many(k); }, getAlarm: () => { m.read++; }, delete: ([k]) => { m.write += many(k); }, setAlarm: () => { m.write++; }, deleteAlarm: () => { m.write++; },
    put: ([k]) => { m.write += k && typeof k === "object" ? Object.keys(k).length : 1; } };
  const seen = e => { m.err = limitKind(e) || m.err; throw e; }, fns = new Map();
  const view = new Proxy(storage, { get(t, p) {
    const f = Reflect.get(t, p, t); if (typeof f !== "function") return f;
    if (fns.get(p)?.f !== f) fns.set(p, { f, run: (...a) => {
      COST[p]?.(a);
      let out; try { out = f.apply(t, a); } catch (e) { seen(e); }
      return typeof out?.then !== "function" ? out : out.then(v => { if (p === "list") m.read += Math.max(1, v?.size || 0); return v; }, seen);
    } });
    return fns.get(p).run;
  } });
  return { storage: view, meter: m };
}
// ctx של ה-Durable Object עם האחסון הסופר. כל השאר עובר כמו שהוא
export function meterCtx(ctx) {
  const { storage, meter } = meterStorage(ctx.storage);
  return { meter, ctx: new Proxy(ctx, { get(t, p) { if (p === "storage") return storage; const v = Reflect.get(t, p, t); return typeof v === "function" ? v.bind(t) : v; } }) };
}

// הצד של ה-Worker: בקשות וקריאות ל-Hub, נצברות בזיכרון של המופע ונשלחות פעם בדקה, או אחרי 50 בקשות
export function edgeMeter(every = 50) {
  const c = { req: 0, hub: 0, err: null, at: 0 };
  return {
    hit() { c.req++; }, fail(e) { c.err = limitKind(e) || c.err; },
    stub: s => new Proxy({}, { get: (_, p) => p === "then" ? undefined : (...a) => { c.hub++; return s[p](...a); } }),
    due: now => now - c.at >= (c.req >= every || c.err ? 5000 : MIN), // גם כשהכול נכשל, לכל היותר דיווח אחד ב-5 שניות
    async send(stub, now = Date.now()) {
      const v = { req: c.req, hub: c.hub, err: c.err }; c.req = c.hub = 0; c.err = null; c.at = now;
      try { await stub.limitsAdd(v); } catch { c.req += v.req; c.hub += v.hub; c.err ||= v.err; } // לא הגיע: נשלח בפעם הבאה
    }
  };
}

const pct = (x, i) => (x?.[i] || 0) / CAPS[USES[i]] * 100;
const top = x => USES.reduce((best, k, i) => pct(x, i) > best.pct ? { k, pct: pct(x, i) } : best, { k: "req", pct: 0 });
function view(r, now) {
  const today = r?.d?.[dayOf(now)] || [0, 0, 0, 0], from = dayOf(now - (WEEK - 1) * DAY);
  const over = Object.entries(r?.d || {}).filter(([d, x]) => d >= from && d <= dayOf(now) && top(x).pct >= NEAR), t = top(today);
  const hit = Object.entries(r?.err || {}).filter(([, d]) => d >= dayOf(now - DAY)).map(([k]) => k)[0] || null;
  return { today: Object.fromEntries(USES.map((k, i) => [k, { used: today[i], cap: CAPS[k] }])), top: { k: t.k, pct: Math.floor(t.pct) }, over: over.length, hit };
}
export const limitState = async (storage, now = Date.now()) => view(await storage.get(KEY), now);

// מוסיף את מה שנצבר ומחזיר הודעות למנהל: 70% ממגבלה בשלושה ימים מתוך שבוע (פעם בשבוע), או שגיאת מגבלה (פעם ביום לכל סוג)
export async function addLimits(storage, m, c = {}, now = Date.now()) {
  const got = m.rec || await storage.get(KEY), r = m.rec ||= { at: 0, d: {}, told: "", err: {}, ...(got || {}) }; // יש מופע אחד, אז הזיכרון הוא המקור
  const day = dayOf(now), out = [], was = r.err, due = r.due || [], cur = r.d[day] || [0, 0, 0, 0], told = r.told, d0 = r.d, used = [m.write, m.read, m.hub];
  const add = [big(c.req), big(c.hub) + 1 + m.hub, m.write + 1, m.read]; m.write = m.read = m.hub = 0; // ועוד הכתיבה והקריאה של הדיווח הזה
  r.d = Object.fromEntries([...Object.entries(r.d).filter(([d]) => d > dayOf(now - WEEK * DAY) && d !== day), [day, cur.map((n, i) => n + add[i])]]);
  const fail = k => { if (k && r.err[k] !== day) { r.err = { ...r.err, [k]: day }; out.push({ err: k }); } };
  fail(m.err || (KINDS.has(c.err) ? c.err : null)); due.forEach(fail); r.due = []; m.err = null;
  // השרת שתק עד סוף היום של Cloudflare וחזר מיד אחריו: כך נראית מכסה שנגמרה, גם כשלא היה אפשר להודיע באותו רגע
  if (r.at && dayOf(r.at) !== day && now - r.at >= 10 * MIN && now % DAY < 10 * MIN && !FULL.some(k => was[k] === dayOf(r.at))) fail("stop");
  const over = Object.entries(r.d).filter(([d, x]) => d <= day && top(x).pct >= NEAR);
  if (over.length >= DAYS && !(r.told && now - Date.parse(r.told) < WEEK * DAY)) { r.told = day; const t = over.map(([, x]) => top(x)).sort((a, b) => b.pct - a.pct)[0]; out.push({ days: over.length, k: t.k, pct: Math.floor(t.pct) }); }
  try { await storage.put(KEY, { ...r, at: now }); r.at = now; return out; }
  catch (e) {
    const k = limitKind(e); m.err = null; r.told = told; if (!k) { r.d = d0; m.write += used[0]; m.read += used[1]; m.hub += used[2]; r.err = was; r.due = [...new Set([...due, ...out.map(x => x.err).filter(Boolean)])]; throw e; } // תקלה רגעית: ההודעה תצא בדיווח הבא
    // אי אפשר לרשום שכבר הודענו, והזיכרון נמחק כשהשרת נרדם. לכן לפי הזמן מהשמירה האחרונה: בדקה הראשונה, ואז לכל היותר פעם ב-6 שעות
    const age = now - r.at, first = was[k] !== day; r.err = { ...r.err, [k]: day };
    return m.retry?.has(k) && due.includes(k) || first && (age < 1.8 * MIN || age % (6 * 60 * MIN) < MIN) ? [{ err: k }] : [];
  }
}
// ההודעה לא הגיעה לאף מכשיר: מבטלים את הסימון ורושמים ניסיון נוסף, עד 5 ביום לכל סוג. נשמר, כי השרת נרדם בין הדיווחים
export async function unsent(storage, m, k, now = Date.now()) {
  const r = m.rec, day = dayOf(now); if (!r) return;
  if (r.tries?.day !== day) r.tries = { day };
  if ((r.tries[k] || 0) >= 5) return;
  r.tries = { ...r.tries, [k]: (r.tries[k] || 0) + 1 };
  const { [k]: _, ...rest } = r.err; r.err = rest; r.due = [...new Set([...(r.due || []), k])]; (m.retry ||= new Set()).add(k); // בזיכרון בלבד: כשאי אפשר לשמור, ניסיון שנטען מהאחסון היה חוזר בכל דקה
  await storage.put(KEY, r).catch(() => {});
}
const FULL = ["write", "read", "time", "req"]; // מכסות יומיות. cpu ו-sub הן חריגה של פעולה אחת
const KINDS = new Set(["write", "read", "time", "cpu", "sub", "req"]);
export const USE_HE = { req: "בקשות לשרת", hub: "קריאות לשרת ההתראות", write: "כתיבות לאחסון", read: "קריאות מהאחסון" };
const ERR_HE = { write: "מכסת הכתיבות היומית נגמרה. התראות והגדרות לא נשמרות עד 00:00 UTC.", read: "מכסת הקריאות היומית נגמרה. ההתראות לא עובדות עד 00:00 UTC.", time: "מכסת זמן הריצה היומית נגמרה. ההתראות לא עובדות עד 00:00 UTC.",
  cpu: "הבדיקה של הדקה חרגה מזמן העיבוד המותר ונעצרה באמצע. ייתכן שחלק מההתראות לא נשלחו.", sub: "פעולה אחת חרגה ממספר הפניות המותר החוצה, ונעצרה באמצע.", req: "אחת המכסות היומיות נגמרה. השרת מוגבל עד 00:00 UTC.",
  stop: "השרת לא רץ או לא הצליח לשמור עד 00:00 UTC, וחזר מיד אחר כך. כך נראית מכסה יומית שנגמרה." };
export const limitNotice = x => ({ hex: "", url: "admin.html", tag: "cf-" + (x.err || "near"),
  title: x.err ? "⛔ מגבלה של Cloudflare נחצתה" : "☁️ השרת מתקרב למכסה היומית",
  body: x.err ? `${ERR_HE[x.err]} כדאי לבדוק בחשבון ב-Cloudflare אם צריך להגדיל את התוכנית.`
    : `${x.days} ימים בשבוע האחרון עברו ${NEAR}% ממכסה יומית של Cloudflare. הכי גבוה: ${USE_HE[x.k]}, ${x.pct}%. זו הערכה. כדאי להשוות לחשבון ולהחליט אם להגדיל.` });
