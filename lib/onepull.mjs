// משיכה משותפת (MKT-11): משיכה אחת של FlyItalyADSB לכל הארץ, פעם ב-12 שניות לכל היותר, לכל המפות ולכל ההתראות.
// כבוי עד שמגדירים ב-Worker את המשתנה PLANES_ONE=on. כשהוא דלוק אין פנייה ל-adsb.fi, ל-adsb.lol או ליציאת הגיבוי (oneOn ב-licensed.mjs).
// 12 שניות ברצף הן 7,200 משיכות ביום ו-223,200 בחודש של 31 יום, מתוך 300,000 בחינם. כשאף אחד לא שואל, רק סריקת ההתראות מושכת.
import { planes, snapCell, coolingUntil } from "./flights.mjs";
import { kmBetween } from "./geo.mjs";
import { watchFly, logFail } from "./flyfail.mjs";

export const GAP_MS = 12000, STALE_MS = 120000, CENTER = [31.4, 34.9], RADIUS_KM = 350, REACH_KM = 111;
// ניסיון חוזר אחד, רק אחרי 503 שבו הספק אמר לחכות מעט. הניסיון השני מתחיל תוך 4 שניות ונגמר תוך 7.5, כי מי ששואל את ה-Hub מחכה 8,
// אף פעם לא אחרי 429, ועד 150 ביום: בלי תקרה, יום של תקלות היה גומר את המכסה היומית של כל הארץ (OPS-fly-retry)
const RETRY_MS = 4000, RETRY_DAY = 150;
const EMPTY_MIN = 3; // תשובה ריקה אחרי שראינו כמה מטוסים היא כמעט תמיד תקלה, לא שמיים ריקים
const at = p => ({ lat: p[0], lon: p[1] });
// בתוך האזור: כל המעגל סביב המשתמש נמצא במשיכה. מחוץ לו יש משיכה לפי מקום, עם תקרה קטנה משלה
export const covers = (la, lo) => kmBetween(at(CENTER), at([+snapCell(la), +snapCell(lo)])) + REACH_KM <= RADIUS_KM;
// 12 בדקה ולא 20, כדי שתמיד יישאר מקום ל-5 המשיכות בדקה של הארץ
export const outGate = (spend, day) => () => spend([["fly-min", 1, 12, 60000], ["fly-out-day", 1, 500, 86400000], ["fly-day", 1, day, 86400000]]);

// בתוך ה-Hub, עותק אחד לכל השרת. calls נספר רק אצל מי שבאמת משך
export function onePull({ key, spend, day = 8000, fetcher = fetch, now = Date.now, log = logFail, holdMs = GAP_MS, sleep = ms => new Promise(r => setTimeout(r, ms)) }) {
  let last = null, tried = 0, why = [], busy = null, n = { pulls: 0, fails: 0, gated: 0, retries: 0 };
  const view = calls => {
    const age = last ? now() - last.at : Infinity;
    if (age > STALE_MS) return { ac: [], sources: [], failed: why, calls, flyCalls: calls, age: 0 };
    return { ac: last.ac, sources: ["FlyItalyADSB"], failed: age >= GAP_MS ? why : [], calls, flyCalls: calls, now: last.at, age: Math.round(age / 1000), ...(age >= GAP_MS * 2 ? { stale: true } : {}) };
  };
  async function pull() {
    tried = now();
    const turn = (...more) => spend([["fly-min", 1, 20, 60000], ["fly-day", 1, day, 86400000], ...more]).catch(() => false);
    if (!await turn()) { n.gated++; why = ["FlyItalyADSB"]; return 0; }
    let seen, calls = 0;
    const ask = async () => {
      seen = {};
      const got = await planes(...CENTER, { sources: ["FlyItalyADSB"], flyKey: key, fetcher: watchFly(fetcher, "shared", log, seen, now), km: RADIUS_KM }).catch(() => null);
      if (got?.flyCalls) { n.pulls += got.flyCalls; calls += got.flyCalls; }
      return got;
    };
    let r = await ask();
    const bad = seen.why, wait = bad?.status === 503 && bad.waitS != null ? Math.max(1000, bad.waitS * 1000) : Infinity;
    if (now() - tried + wait <= RETRY_MS) {
      await sleep(wait);
      if (coolingUntil("FlyItalyADSB") <= Date.now() && await turn(["fly-retry-day", 1, RETRY_DAY, 86400000])) { n.retries++; tried = now(); r = await ask(); }
    }
    const empty = !r?.ac?.length && last && last.ac.length >= EMPTY_MIN && now() - last.at < STALE_MS;
    if (r?.sources.length && !empty) { last = { at: now(), ac: r.ac }; why = []; } else {
      n.fails++; why = ["FlyItalyADSB"];
      if (!seen.noted) log({ pull: "shared", kind: coolingUntil("FlyItalyADSB") > Date.now() ? "cooling" : r?.sources.length ? "empty" : "off", status: null, waitS: null });
    }
    return calls;
  }
  return {
    async get() {
      if (busy && now() - tried < GAP_MS) { let timer; await Promise.race([busy.catch(() => {}), new Promise(f => { timer = setTimeout(f, holdMs); })]); clearTimeout(timer); return view(0); } // משיכה שלא נגמרה ב-12 שניות לא תיגמר: לא מחכים לה
      if (now() - tried < GAP_MS) return view(0); // גם אחרי כישלון: לא מנסים שוב לפני הזמן
      let calls = 0;
      const mine = busy = pull();
      try { calls = await mine; } finally { if (busy === mine) busy = null; }
      return view(calls);
    },
    // לשורת היומן של הדקה: כמה משיכות, כמה נכשלו וכמה מטוסים. בלי מקומות ובלי משתמשים
    stats() { const s = { ...n, planes: last ? last.ac.length : 0, ageS: last ? Math.round((now() - last.at) / 1000) : null }; n = { pulls: 0, fails: 0, gated: 0, retries: 0 }; return s; }
  };
}

// בכל מופע של ה-Worker: עותק של המשיכה האחרונה, כדי ש-500 משתמשים לא יהיו 500 פניות ל-Hub.
// אף בקשה לא מחכה לבקשה אחרת: כשטלפון מתנתק הבקשה שלו מתה באמצע, וכל מי שחיכה לה נתקע (קרה ב-1.1.2027, OPS-dead-request).
// בזמן שמישהו שואל, השאר מקבלים את העותק. בלי עותק הם בודקים כל עשירית שנייה אם הגיע, ואחרי 4 שניות הראשון שואל והשאר מחכים לו
const ASK_MS = 8000, LOOK_MS = 100, LOOKS = 40;
export function oneCopy(now = Date.now, askMs = ASK_MS) {
  let mem = null, asking = 0, wait = 0;
  const old = () => mem.v.age * 1000 + now() - mem.at;
  const aged = () => ({ ...mem.v, age: Math.round(old() / 1000), ...(mem.held && old() >= GAP_MS * 2 ? { stale: true } : {}) });
  // ה-Hub יכול להיטען מחדש באמצע ולשכוח את המשיכה האחרונה. תשובה ריקה שלו לא מוחקת עותק טוב שעוד לא עברו עליו 2 דקות
  const keep = v => mem?.v.sources.length && old() <= STALE_MS && (!v?.sources.length || (!v.ac.length && mem.v.ac.length >= EMPTY_MIN));
  const hold = () => { mem = { ...mem, held: true, v: { ...mem.v, failed: ["FlyItalyADSB"] } }; };
  return async ask => {
    if (mem && now() < wait) return aged();
    if (now() < asking && mem?.v.sources.length && old() <= STALE_MS) return aged();
    for (let had = mem, turn = asking, left = LOOKS; now() < asking && left > 0; left--) {
      await new Promise(f => setTimeout(f, LOOK_MS)); if (mem !== had) return aged();
      if (asking !== turn) { turn = asking; left = askMs / LOOK_MS; }
    }
    const until = asking = now() + askMs; let timer;
    const v = await Promise.race([ask(), new Promise(f => { timer = setTimeout(f, askMs, null); })]).catch(() => null);
    clearTimeout(timer); if (asking === until) asking = 0;
    if (!v) { // ה-Hub לא ענה: גם אחרי זה לא שואלים שוב בכל בקשה
      if (!mem || now() >= wait) { if (keep(null)) hold(); else mem = { at: now(), v: { ac: [], sources: [], failed: ["FlyItalyADSB"], age: 0 } }; wait = now() + 4000; }
    } else if (!(v.now < mem?.v.now)) { // תשובה שהתעכבה לא דורסת חדשה ממנה
      if (keep(v)) hold(); else mem = { at: now(), v };
      wait = now() + (mem.v.sources.length && !mem.v.failed.length ? Math.max(2000, GAP_MS - mem.v.age * 1000) : 4000);
    }
    return aged();
  };
}

// למנהל, כשיש מקור אחד: מה קרה בסריקה. היא מואטת גם כשיש הרבה אזורים, ולא רק כשהמקור לא ענה
export const scanNote = r => r.fetchOk === 0 && r.fetchFail > 0
  ? { title: "⚠️ לא הגיעו מטוסים בסריקה", body: "השרת ניסה לקבל מטוסים ולא הצליח, ולכן לא נבדקו התראות בסריקה הזאת. הוא מנסה שוב כל דקה." }
  : { title: "⚠️ חלק מהאזורים לא נסרקו בזמן", body: "חלק מהאזורים לא נבדקו בסריקה הזאת, או נבדקו באיחור, ולכן התראות עלולות להתאחר. השרת מנסה שוב כל דקה." };

// החלק של משתמש אחד או של אזור התראות אחד
export function near(snap, la, lo) {
  const c = at([+snapCell(la), +snapCell(lo)]);
  return { ...snap, requested: ["FlyItalyADSB"], ac: snap.ac.filter(a => kmBetween(c, a) <= REACH_KM) };
}
