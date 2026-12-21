// קול מגדל פיקוח מהשרת (lazy, לא ב-shell): כל משפט נמשך בנפרד מ-POST
// /api/tts (Azure דרך ה-Worker, או 501 בלי secret), ומתנגן ב-Web Audio עם
// עיבוד רדיו אמיתי: highpass 300Hz + lowpass 3400Hz + compressor + רחש עדין,
// וקשש לפני המשפט הראשון (ב-app.js), בין כל משפט, ובסיום. כשל/501/איטי
// בכל נקודה -> שאר המשפטים מקול המכשיר עם אותו פיצול וקשש (launchVoice/
// nextPart ב-app.js), בלי לאבד את ההכרזה. עצירה בטיפול: dropVoice ב-app.js
// עוצר src, מבטל fetch ומעיר ממתין. נטען מראש כשקול+מגדל פעילים.
window.__skySayTemplates = {
  fr: { towerHead: "Annonce de la tour de contrôle", sayFlight: "vol {f}", sayRoute: "de {a} à {b}", from: "en provenance de", to: "à destination de",
    pnOverIn: "passera juste au-dessus de vous {when}", pnMayIn: "passera peut-être près de vous {when}", pnNearIn: "passera à environ {d} kilomètres de vous {when}",
    pnOverNow: "est juste au-dessus de vous maintenant", pnNearNow: "passe maintenant à environ {d} kilomètres de vous",
    sosSay: "Attention, avion en détresse", aircraft: "Avion", look: "Regardez vers {d}",
    dirs: ["le nord", "le nord-est", "l'est", "le sud-est", "le sud", "le sud-ouest", "l'ouest", "le nord-ouest"],
    up_low: "bas, près de l'horizon", up_mid: "à mi-hauteur du ciel", up_high: "haut, presque au-dessus de vous",
    lt1: "moins d'une minute", m1: "une minute", mN: "{n} minutes", in: "dans {t}", now: "maintenant" },
  ru: { towerHead: "Объявление диспетчерской вышки", sayFlight: "рейс {f}", sayRoute: "из {a} в {b}", from: "вылетел из", to: "летит в",
    pnOverIn: "пролетит прямо над вами {when}", pnMayIn: "может пролететь рядом с вами {when}", pnNearIn: "пролетит примерно в {d} километрах от вас {when}",
    pnOverNow: "прямо над вами сейчас", pnNearNow: "пролетает сейчас примерно в {d} километрах от вас",
    sosSay: "Внимание, самолёт в бедствии", aircraft: "Самолёт", look: "Смотрите на {d}",
    dirs: ["север", "северо-восток", "восток", "юго-восток", "юг", "юго-запад", "запад", "северо-запад"],
    up_low: "низко, у горизонта", up_mid: "примерно посреди неба", up_high: "высоко, почти над вами",
    lt1: "меньше минуты", m1: "одну минуту", mN: "{n} минуты", mOne: "{n} минута", mFew: "{n} минуты", mMany: "{n} минут", in: "через {t}", now: "сейчас" },
  ar: { towerHead: "إعلان برج المراقبة", sayFlight: "رحلة {f}", sayRoute: "من {a} إلى {b}", from: "قادمة من", to: "متجهة إلى",
    pnOverIn: "ستمر فوقك مباشرة {when}", pnMayIn: "قد تمر بالقرب منك {when}", pnNearIn: "ستمر على بعد نحو {d} كيلومترات منك {when}",
    pnOverNow: "فوقك مباشرة الآن", pnNearNow: "تمر الآن على بعد نحو {d} كيلومترات منك",
    sosSay: "انتباه، طائرة في حالة طوارئ", aircraft: "طائرة", look: "انظر باتجاه {d}",
    dirs: ["الشمال", "الشمال الشرقي", "الشرق", "الجنوب الشرقي", "الجنوب", "الجنوب الغربي", "الغرب", "الشمال الغربي"],
    up_low: "منخفضة، قرب الأفق", up_mid: "في منتصف السماء تقريبًا", up_high: "عالية، فوقك تقريبًا",
    lt1: "أقل من دقيقة", m1: "دقيقة واحدة", mN: "{n} دقائق", mTwo: "دقيقتان", mFew: "{n} دقائق", mMany: "{n} دقيقة", in: "بعد {t}", now: "الآن" }
};
// מפתח ריבוי דקות ru/ar (sayMins ב-app.js); fr וברירת מחדל: mN
window.__skyMinKey = (l, n) => l === "ru" ? n % 10 === 1 && n % 100 !== 11 ? "mOne" : n % 10 > 1 && n % 10 < 5 && (n % 100 < 12 || n % 100 > 14) ? "mFew" : "mMany"
  : l === "ar" ? n === 2 ? "mTwo" : n < 11 ? "mFew" : "mMany" : "mN";
window.__skyVoiceLib=(()=>{ // ספריית קול: scope נפרד, בלי התנגשות עם stubs ב-app.js
const MALE_VOICES = /\b(asaf|david|mark|guy|christopher|eric|alex|daniel|fred|aaron|george|ryan|brian|henri|thomas|dmitry|pavel|yuri|shakir|hamed|tariq)\b|#male|[-_ ]male\b/i;
const FEMALE_VOICES = /\b(carmit|zira|samantha|karen|moira|tessa|fiona|victoria|ava|susan|jenny|aria|denise|amelie|svetlana|ekaterina|irina|salma|amina|layla)\b|#female|[-_ ]female\b/i;
function pickVoice(voices, lang, style, exclude) {
  let inLang = (voices || []).filter(v => v && v.name !== exclude && (lang === "he" ? /^(he|iw)/i : new RegExp("^" + lang, "i")).test(v.lang || ""));
  if (!inLang.length) inLang = (voices || []).filter(v => v && (lang === "he" ? /^(he|iw)/i : new RegExp("^" + lang, "i")).test(v.lang || "")); // קול יחיד בשפה: retry חוזר אליו, לא לברירת מחדל
  const exact = { he: /^(he|iw)[-_]IL/i, en: /^en[-_]US/i, fr: /^fr[-_]FR/i, ru: /^ru[-_]RU/i, ar: /^ar[-_](EG|SA|IL)/i }[lang];
  const sc = v => (v.default ? 2 : 0) + (v.localService ? 1 : 0) + (exact && exact.test(v.lang || "") ? 4 : 0), best = l => l.slice().sort((a, b) => sc(b) - sc(a))[0];
  if (style !== "tower") return best(inLang);
  return best(inLang.filter(v => MALE_VOICES.test(v.name || "") && !FEMALE_VOICES.test(v.name || "")))
    || best(inLang.filter(v => !FEMALE_VOICES.test(v.name || ""))) || best(inLang);
}
function noiseSrc() {
  if (!actx.createBuffer || !actx.sampleRate) return null;
  if (!noiseBuf) { noiseBuf = actx.createBuffer(1, actx.sampleRate, actx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const s = actx.createBufferSource(); s.buffer = noiseBuf; s.loop = true; return s;
}
function voiceMissing(lang) { try { const vs = speechSynthesis.getVoices() || []; return vs.length > 0 && !pickVoice(vs, lang, "normal"); } catch { return false; } }
function drawVoiceHint() { const el = document.getElementById?.("voice-nolang"); if (!el) return; const vl = voiceLangOf(); el.hidden = !(S.voice && voiceMissing(vl)); if (!el.hidden) el.textContent = t("voiceNoLang", { lang: VOICE_LANG_NAMES[vl] || vl }); }
function radioNoise(hiss) { // קשש חלק מהקול, לא מהצליל
  if (document.hidden) return () => {}; // קבוצה B: אין קשש ברקע
  try {
    actx = actx || new AudioContext(); actx.resume?.();
    const t0 = actx.currentTime, g = actx.createGain(); let src = noiseSrc();
    if (src) { const f = actx.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = hiss ? 1100 : 1600; f.Q.value = hiss ? .5 : .7; src.connect(f).connect(g); }
    else if (!hiss) { src = actx.createOscillator(); src.type = "sine"; src.frequency.value = 1250; src.connect(g); }
    else return () => {};
    g.gain.setValueAtTime(.0001, t0); if (!hiss) g.gain.exponentialRampToValueAtTime(.16, t0 + .008); g.gain.exponentialRampToValueAtTime(hiss ? .006 : .0001, t0 + (hiss ? .15 : .11));
    g.connect(actx.destination); const n = { o: src, g }; beepNodes.add(n); src.onended = () => beepNodes.delete(n); src.start(t0);
    if (!hiss) src.stop(t0 + .12);
    return () => { try { const t = actx.currentTime; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0, t + .08); src.stop(t + .1); } catch {} beepNodes.delete(n); };
  } catch { return () => {}; }
}
const radioClick = () => radioNoise(false);
return {pickVoice,voiceMissing,drawVoiceHint,radioNoise}; })();
let ttsOff = 0; // תבניות הכרזה fr/ru/ar כאן (lazy, תקציב shell); app.js קורא __skySayTemplates
// שרת לא זמין עד הזמן הזה: לא מנסים שוב, מדברים מהמכשיר

async function ttsBuf(j, text) {
  try {
    const c = new AbortController(); j.ctl = c;
    const tm = setTimeout(() => c.abort(), 2500); // איטי = fallback, לא המתנה
    try {
      // timeout כולל גוף ו-decode: גוף תקוע או decode תקוע לא תוקעים את התור
      return await Promise.race([(async () => {
        const r = await fetch(API_URL + "/tts", { method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text, lang: j.lang }), signal: c.signal });
        if (!r.ok) { // 501 = אין secret בשרת: לא שואלים שוב 5 דקות; אחרת דקה
          ttsOff = Date.now() + (r.status === 501 ? 3e5 : r.status === 400 ? 0 : 6e4); // 400 = משפט בעייתי, לא שרת מת
          return null;
        }
        return await actx.decodeAudioData(await r.arrayBuffer());
      })(), new Promise((_, bad) => setTimeout(() => bad(new Error("tts timeout")), 3000))]);
    } finally { clearTimeout(tm); }
  } catch {
    if (!j.done) ttsOff = Date.now() + 6e4; // ביטול מטיפול אינו כשל שרת
    return null;
  }
}
// fallback למכשיר; בלי speechSynthesis מסיימים ומשחררים את התור
const devVoice = j => {
  if (!("speechSynthesis" in window)) return endVoice(j, false);
  // רעיון 30: Azure נכשל וגם אין קול מכשיר בשפה שנבחרה -> ההכרזה כולה
  // בשפת הממשק (alt), לא טקסט צרפתי בקול עברי. משפטים שכבר נאמרו מהשרת
  // לא חוזרים: alt מתחיל מהמשפט הנוכחי רק אם עוד לא דיברנו בכלל.
  if (j.alt && j.i === 0 && typeof voiceMissing === "function" && voiceMissing(j.lang)) {
    j.lang = j.alt.lang; j.parts = j.tower ? j.alt.text.match(/[^.!?]+[.!?]?/g).map(x => x.trim()).filter(Boolean) : [j.alt.text]; j.alt = null;
  }
  launchVoice(j, false);
};

function playBuf(j, buf) {
  return new Promise(res => {
    j.wake = () => res(true); // dropVoice מעיר: לא נתקעים על onended אבוד
    try {
      const s = actx.createBufferSource(); s.buffer = buf; j.src = s;
      const f = (t, fr) => { const x = actx.createBiquadFilter(); x.type = t; x.frequency.value = fr; return x; },
        cp = actx.createDynamicsCompressor(), g = actx.createGain();
      cp.threshold.value = -20; cp.ratio.value = 8; g.gain.value = 1.3;
      s.connect(f("highpass", 300)).connect(f("lowpass", 3400)).connect(cp).connect(g).connect(actx.destination);
      const n = { o: s, g }, tm = later(() => res(true), buf.duration * 1e3 + 3e3);
      beepNodes.add(n); // stopAlertSound מנמיך ועוצר מיד גם את זה
      s.onended = () => { beepNodes.delete(n); clearTimeout(tm); voiceTimers.delete(tm); res(true); };
      j.hiss(); j.hiss = radioNoise(true); s.start();
    } catch { res(false); }
  });
}

async function towerSay(j) {
  try {
    actx = actx || new AudioContext();
    // resume בלי מחווה עלול לא להסתיים לעולם: מרוץ עם timeout, ואז fallback
    await Promise.race([actx.resume?.(), new Promise(r => setTimeout(r, 250))]);
    if (j.done) return;
    if (document.hidden) return endVoice(j, false); // לא קול ברקע
    if (!actx.decodeAudioData || (actx.state && actx.state !== "running")) throw 0;
    let nx = ttsBuf(j, j.parts[0]); // המשפט הבא נמשך בזמן שהנוכחי מתנגן
    for (j.i = 0; j.i < j.parts.length; j.i++) {
      const buf = await nx;
      if (j.done) return;
      if (document.hidden) return endVoice(j, false);
      if (!buf) return devVoice(j); // שארית מהמכשיר, קשש בין משפטים
      nx = j.i + 1 < j.parts.length ? ttsBuf(j, j.parts[j.i + 1]) : null;
      if (!await playBuf(j, buf)) { if (!j.done) devVoice(j); return; }
      if (j.done) return;
      j.hiss(); j.hiss = () => {};
      if (j.i + 1 < j.parts.length) {
        radioClick(j.pv); // קשש בין משפטים, אחרי שהמילה האחרונה נגמרה
        await new Promise(r => { j.wake = r; j.tm.add(later(r, 140)); });
        if (j.done) return;
      }
    }
    endVoice(j, true); // קשש סיום
  } catch { if (!j.done) devVoice(j); }
}

window.__skyTowerSay = j => {
  if (document.hidden) return endVoice(j, false);
  if (typeof fetch !== "function" || Date.now() <= ttsOff) return devVoice(j);
  towerSay(j);
};
