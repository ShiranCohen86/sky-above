// קול מגדל פיקוח מהשרת (lazy, לא ב-shell): כל משפט נמשך בנפרד מ-POST
// /api/tts (Azure דרך ה-Worker, או 501 בלי secret), ומתנגן ב-Web Audio עם
// עיבוד רדיו אמיתי: highpass 300Hz + lowpass 3400Hz + compressor + רחש עדין,
// וקשש לפני המשפט הראשון (ב-app.js), בין כל משפט, ובסיום. כשל/501/איטי
// בכל נקודה -> שאר המשפטים מקול המכשיר עם אותו פיצול וקשש (launchVoice/
// nextPart ב-app.js), בלי לאבד את ההכרזה. עצירה בטיפול: dropVoice ב-app.js
// עוצר src, מבטל fetch ומעיר ממתין. נטען מראש כשקול+מגדל פעילים.
let ttsOff = 0; // שרת לא זמין עד הזמן הזה: לא מנסים שוב, מדברים מהמכשיר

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
const devVoice = j => "speechSynthesis" in window ? launchVoice(j, false) : endVoice(j, false);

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
    if (!actx.decodeAudioData || (actx.state && actx.state !== "running")) throw 0;
    let nx = ttsBuf(j, j.parts[0]); // המשפט הבא נמשך בזמן שהנוכחי מתנגן
    for (j.i = 0; j.i < j.parts.length; j.i++) {
      const buf = await nx;
      if (j.done) return;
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
  if (typeof fetch !== "function" || Date.now() <= ttsOff) return devVoice(j);
  towerSay(j);
};
