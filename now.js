// MKT-31: מסך "עכשיו". השמיים הם המסך: המטוס הבא מצויר בכיוון ובגובה שבהם באמת רואים אותו, בלי מצפן ובלי הרשאה.
// ui8.js טוען את הקובץ עם העיצוב החדש (MKT-30). בלעדיו האפליקציה עובדת כמו קודם.
(function () {
  if (typeof window === "undefined" || window.skyNow) return;
  const TX = {
    he: {
      now: "עכשיו", coll: "האוסף שלי", n0: "אין עכשיו מטוס שאפשר לראות מכאן", n1: "מטוס אחד שאפשר לראות מכאן", nN: "{n} מטוסים שאפשר לראות מכאן",
      inT: "מעליך בעוד {t}", over: "עובר מעליך עכשיו", near: "הכי קרוב עכשיו, לא עובר מעליך", lowNote: "מטוסים נמוכים ומסוקים לא תמיד מופיעים כאן.",
      fromTo: "{a} אל {b}", up: "להסתכל ישר למעלה", look: "להסתכל ל{d}", low: "נמוך בשמיים", mid: "באמצע השמיים", high: "גבוה בשמיים", away: "{k} ק\"מ ממך",
      remind: "להזכיר לי", reminded: "התזכורת פעילה", fixed: "יש לך מעקב קבוע אחרי המטוס הזה.", remL: "תזכורת: {x}", remT: "בעוד {t}", remNow: "עכשיו", remNo: "לבטל", remNoL: "לבטל את התזכורת", remOff: "התזכורת בוטלה", remBack: "להחזיר", remSwap: "התזכורת הקודמת בוטלה.", remOn: "נתריע לך כשהמטוס יתקרב.", remOnApp: "נתריע לך כשהמטוס יתקרב, אם האפליקציה פתוחה. כדי לקבל התראה גם כשהיא סגורה, אפשר להפעיל התראות לטלפון בהגדרות.", more: "לראות במפה",
      loadT: "מחפשים מטוסים מעליך", loadS: "זה לוקח כמה שניות.",
      offT: "אין חיבור לנתוני הטיסות", srcT: "מקור המטוסים לא עונה, אין התראות כרגע", srcS: "ננסה שוב לבד. המטוסים יחזרו כשהמקור יחזור.", offS: "ננסה שוב לבד. המטוסים יחזרו לשמיים כשיהיה חיבור.", retry: "לנסות שוב",
      tooLow: "עוד לא רואים אותו: נמוך מדי באופק", hard: "בכיוון {d}, נמוך וקשה לראות", lowAll: "טס נמוך, ואולי לא יראו אותו מכאן", emptyT: "לא קיבלנו כרגע נתונים על מטוס קרוב", emptyS: "ייתכן שיש מטוס שהמקור שלנו לא רואה. ברגע שנקבל נתונים הוא יופיע כאן.", farT: "{n} מטוסים במפה", farT1: "מטוס אחד במפה", farS: "לא בטוח שרואים אותם מכאן: הם רחוקים, נמוכים, או שחסר לנו נתון.", farS1: "לא בטוח שרואים אותו מכאן: הוא רחוק, נמוך, או שחסר לנו נתון.", nextS: "הבא שאולי אפשר יהיה לראות: {x}, בעוד {t}.", toMap: "לפתוח את המפה",
      locT: "איפה להסתכל?", locS: "עם המיקום שלך נראה איזה מטוס עובר מעליך ולאן להסתכל.", gps: "להשתמש במיקום שלי", cancel: "ביטול", city: "לבחור יישוב", cityL: "שם היישוב",
      deg: "{d} מעלות מעל האופק", sky: "השמיים עכשיו"
    },
    en: {
      now: "Now", coll: "Collection", n0: "No plane you can see from here now", n1: "1 plane you can see from here", nN: "{n} planes you can see from here",
      inT: "Above you in {t}", over: "Passing above you now", near: "Closest now, not passing above you", lowNote: "Low-flying planes and helicopters do not always appear here.",
      fromTo: "{a} to {b}", up: "Look straight up", look: "Look {d}", low: "low in the sky", mid: "halfway up the sky", high: "high in the sky", away: "{k} km from you",
      remind: "Remind me", reminded: "Reminder is on", fixed: "You already follow this plane.", remL: "Reminder: {x}", remT: "in {t}", remNow: "now", remNo: "Cancel", remNoL: "Cancel the reminder", remOff: "The reminder was cancelled", remBack: "Bring it back", remSwap: "The previous reminder was cancelled.", remOn: "We'll alert you when the plane gets close.", remOnApp: "We'll alert you when the plane gets close, while the app is open. To get it when the app is closed too, turn on phone notifications in settings.", more: "Show on the map",
      loadT: "Looking for planes above you", loadS: "This takes a few seconds.",
      offT: "No connection to flight data", srcT: "The plane source is not responding, no alerts right now", srcS: "We'll keep trying. The planes come back when the source does.", offS: "We'll keep trying. The planes come back to the sky when there is a connection.", retry: "Try again",
      tooLow: "You can't see it yet: too low on the horizon", hard: "To the {d}, low and hard to see", lowAll: "Flying low, you may not see it from here", emptyT: "We have no data on a nearby plane right now", emptyS: "There may be a plane our source does not see. It will show up here as soon as we get data.", farT: "{n} planes on the map", farT1: "1 plane on the map", farS: "You may not see them from here: they are far, low, or we are missing data.", farS1: "You may not see it from here: it is far, low, or we are missing data.", nextS: "Next one you may be able to see: {x}, in {t}.", toMap: "Open the map",
      locT: "Where should you look?", locS: "With your location we can show which plane passes above you and where to look.", gps: "Use my location", cancel: "Cancel", city: "Choose a town", cityL: "Town name",
      deg: "{d} degrees above the horizon", sky: "The sky now"
    }
  };
  // אותו כלל של cats.js. העותק כאן רק למקרה של cats.js ישן במטמון
  const elevOf = window.elevOf || ((altM, km) => altM > 0 && km >= 0 ? Math.atan2(altM, km * 1000) * 180 / Math.PI : null), eyeOk = window.eyeOk || ((altM, km) => km <= 60 && elevOf(altM, km) >= 10);
  const HALF = 75, OLD_S = 60, SHOW_MAX = 7, SIDE = 40;

  // ---------- חישוב בלבד, בלי דף ----------
  const turn = (a, b) => ((a - b + 540) % 360) - 180; // כמה צריך להסתובב מ-b אל a, בין 180- ל-180
  // מקום על המסך באחוזים: שמאל וימין לפי הכיוון, למעלה ולמטה לפי הזווית מעל האופק. null = מאחורי הגב
  function project(bearing, elev, centre) {
    const d = turn(bearing, centre); if (Math.abs(d) > HALF) return null;
    return { x: 50 + d / HALF * SIDE, y: 82 - Math.max(0, Math.min(90, elev)) / 90 * 70 };
  }
  // מרכז המבט: אחת משמונה רוחות. מתחלף רק כשהמטוס כבר בצד, כדי שהשמיים לא יקפצו
  const centreFor = (bearing, was) => was != null && Math.abs(turn(bearing, was)) <= 40 ? was : Math.round(bearing / 45) * 45 % 360;
  // אותם מסננים של ההתראות: מטוס על הקרקע או עם מיקום לא אמין לא "עובר מעליך"
  const flying = p => !p.stale && !p.gnd && !p.suspect && Number.isFinite(p.bearing) && (typeof alertableOf !== "function" || alertableOf(p));
  // "השמיים שלך": מטוס שאפשר לראות בעין (eyeOk ב-cats.js, אחד לכל האפליקציה) ושהנתון שלו אמין. אותו כלל למונה, לציור ולכרטיס (SCAN-H)
  const seen = p => flying(p) && eyeOk(p.altM, p.km);
  // מי הבא שאפשר יהיה לראות: לפי הנקודה הכי קרובה במעבר, בחצי השעה הקרובה
  const nextSeen = l => l.filter(p => flying(p) && !seen(p) && p.motionKnown && p.cpaT > 0 && p.cpaT < 1800 && eyeOk(p.altM, p.cpaKm)).sort((a, b) => a.cpaT - b.cpaT)[0] || null;
  // המטוס של הכרטיס: מי שמעליך עכשיו, אחריו מי שיגיע ראשון, ואם אין, הקרוב ביותר שאפשר לראות
  function choose(list) {
    const ok = list.filter(seen);
    const best = (arr, f) => arr.reduce((m, p) => !m || f(p) < f(m) ? p : m, null);
    const over = best(list.filter(p => flying(p) && p.km <= OVER_KM), p => p.km); // גם נמוך מאוד או בלי גובה ידוע: הוא מעליך
    const next = best(list.filter(p => flying(p) && p.motionKnown && p.cpaT > 0 && p.cpaT < 3600 && p.cpaKm <= OVER_KM), p => p.cpaT);
    const p = over || next || best(ok, x => x.km); if (!p) return null;
    return { p, kind: p.km <= OVER_KM ? "over" : p.motionKnown && p.cpaT > 0 && p.cpaT < 3600 && p.cpaKm <= OVER_KM ? "next" : "near" };
  }
  // המונה אומר כמה אפשר לראות עכשיו. מטוס שבדרך ועוד נמוך לא נספר; מטוס שמעליך בלי גובה ידוע כן
  const countOf = (near, m) => near.length + (m?.kind === "over" && m.p.altM == null ? 1 : 0);
  const stateOf = ({ demo, loc, at, now, online, fails }) => demo ? "ok" : !loc ? "loc" : !at ? fails || !online ? "off" : "load" : now - at > OLD_S * 1000 ? fails || !online ? "off" : "load" : "ok";
  const skyOf = sun => sun < -6 ? "night" : sun < 6 ? "dusk" : "day";
  // תזכורת היא מעקב אחרי מטוס אחד עם תוקף (till), ואחת בכל פעם. התוקף נשמר על המעקב עצמו, ולכן מעקב בלי תוקף הוא תמיד קבוע ולא נמחק
  function remindFor(list, p, name, now) {
    const was = list.find(w => w.h === p.hex); if (was) return was.till ? { list: list.filter(w => w !== was), on: false } : { list, on: true };
    const rest = list.filter(w => !w.till);
    return rest.length >= HEX_MAX ? null : { list: [...rest, { h: p.hex, n: name, till: now + (Math.max(0, p.cpaT || 0) + 600) * 1000 }], on: true, swap: rest.length < list.length };
  }
  const remindOver = (list, now) => list.some(w => w.till <= now) ? list.filter(w => !(w.till <= now)) : null;
  // SCAN-D: השורה של התזכורת הפעילה. הזמן מהמטוס אם רואים אותו, אחרת מהשעה שנשמרה
  const remLeft = (w, p, now) => p?.motionKnown && !p.stale ? p.cpaT > 0 ? p.cpaT : 0 : Math.max(0, (w.till - now) / 1000 - 600);
  // התראה פתוחה יורדת עם הביטול רק אם הגיעה מהתזכורת: לא מצוקה, לא טיסה שמופיעה ברשימה, ולא סוג שנבחר
  const onlyRem = (p, alerts, flight) => !p.sos && !flight && !(p.cats || []).some(c => alerts.includes(c));
  // MKT-32: "גלו" הופך ל"האוסף שלי". מה שאספת קודם ומרכז הילדים איתו, ושאר הכלים נשארים אחריו. אף כלי לא נעלם
  function collection({ TX, SECS, ITEMS, INSIGHTS }) {
    const he = TX.he, en = TX.en, swap = (o, from, to) => { for (const k of Object.keys(o)) o[k] = typeof o[k] === "string" ? o[k].replaceAll(from, to) : Array.isArray(o[k]) ? o[k].map(s => s.replaceAll(from, to)) : o[k]; };
    swap(he, 'במסך "גלו"', 'במסך "האוסף שלי"'); swap(he, 'ב"גלו"', 'ב"האוסף שלי"'); swap(en, "Discover", "My collection");
    Object.assign(he, { disc: "האוסף שלי", discH: "האוסף שלי" }); Object.assign(en, { disc: "Collection", discH: "My collection" });
    const order = ["mine", "play", "tlv", "special", "now"]; SECS.sort((a, b) => order.indexOf(a[0]) - order.indexOf(b[0]));
    const kids = ITEMS.find(i => i[0] === "kids"), at = ITEMS.findIndex(i => i[1] === "mine");
    if (kids && at >= 0) { kids[1] = "mine"; ITEMS.splice(ITEMS.indexOf(kids), 1); ITEMS.splice(ITEMS.findIndex(i => i[1] === "mine"), 0, kids); }
    INSIGHTS.length = 0; // הכרטיסים האלה הם עכשיו המסך "עכשיו", והכלים שלהם חוזרים לשורות רגילות
  }
  window.skyNow = { collection, remindFor, remindOver, remLeft, onlyRem, project, centreFor, choose, stateOf, elevOf, skyOf, seen, nextSeen, countOf };
  if (typeof document === "undefined" || !document.getElementById?.("nav-closest")) return;

  // ---------- המסך ----------
  const tx = (k, v = {}) => String(TX[S.lang][k] ?? k).replace(/\{(\w+)\}/g, (_, x) => v[x] ?? "");
  const css = document.createElement("style");
  css.textContent = `
#now{position:absolute;inset:0;z-index:1002;display:flex;flex-direction:column;background:#143c68;overflow:hidden;color:var(--text)}
#now[hidden]{display:none}
body.now-on #main>:is(#map,.hud,.zoomctl,.credit,.info,.areanote,#legend,#layers),body.now-on :is(.u8-chips,.u8-apt){visibility:hidden}
.now-sky{position:relative;flex:1;min-height:0;overflow:hidden;background:linear-gradient(#0f62c4,#4fa9ec 55%,#d9f1ff)}
.now-sky[data-sky=dusk]{background:linear-gradient(#143c68,#4d6fa8 45%,#f0a27a 85%,#ffd9a0)}
.now-sky[data-sky=night]{background:linear-gradient(#071526,#0f2a4d 60%,#1d4470)}
.now-land{position:absolute;left:0;right:0;bottom:-1px;width:100%;height:12%;display:block}
.now-star{display:none}.now-sky[data-sky=night] .now-star{display:block;position:absolute;inset:0;width:100%;height:80%}
.now-path{position:absolute;inset:0;width:100%;height:100%;overflow:visible;pointer-events:none}
.now-path path{fill:none;stroke:#fff;stroke-width:3;stroke-linecap:round;stroke-dasharray:1 9;vector-effect:non-scaling-stroke}
body.now-on:not(:has(.sheet:not([hidden]))) #note{top:calc(var(--s5) + var(--s4) + var(--st) + var(--alerth,0px));bottom:auto}
/* פס העדכון עולה למעלה, מתחת לשורת המקור ולהודעה: למטה יושב כרטיס המטוס */
body.now-on:not(:has(.sheet:not([hidden]))) #update-bar{top:calc(104px + var(--st) + var(--alerth,0px) + var(--noteh,0px));bottom:auto}
body.now-on:has(#demo-bar:not([hidden])):not(:has(.sheet:not([hidden]))) #update-bar{top:calc(168px + var(--st) + var(--alerth,0px) + var(--noteh,0px))}
/* הכרטיס כבר אומר את זה ומציע את אותו כפתור */
body.now-on #note[data-kind=data],body:has(#now[data-st=loc]:not([hidden])) #note[data-kind=explain]:has(#loc-btn){display:none}
.now-n{position:absolute;z-index:2;inset-inline-start:var(--s4);top:calc(var(--s3) + var(--st));margin:0;padding:6px 14px;border-radius:var(--rad-full);background:#12304fd9;color:#fff;font:600 var(--fs-4)/1.3 var(--f-head)}
html.sky3 .now-src{position:absolute;z-index:2;inset-inline-start:var(--s4);top:calc(var(--s3) + 32px + var(--st));max-width:calc(100% - 96px);min-height:48px;padding:0;border:0;background:none;text-align:start}
.now-src span{display:block;padding:3px 14px;border-radius:var(--rad-l);background:#12304fd9;color:#fff;font:400 var(--fs-1)/1.5 var(--f-body)}
body.now-on .infobox{z-index:1003;bottom:auto;top:calc(104px + var(--st))}
html.sky3 body.now-on .demobar:not(.updatebar){z-index:1003;bottom:auto;top:calc(104px + var(--st) + var(--alerth,0px))}
body.now-on:has(#demo-bar:not([hidden])):not(:has(.sheet:not([hidden]))) #note{top:calc(168px + var(--st) + var(--alerth,0px))}
html.sky3 .now-p{position:absolute;width:48px;height:48px;min-height:48px;margin:-24px 0 0 -24px;padding:0;border:0;border-radius:var(--rad-full);background:none;overflow:visible;transition:left 1s linear,top 1s linear}
.now-p svg{display:block;width:34px;height:34px;margin:7px;overflow:visible}
.now-p svg :is(path,.eng){fill:var(--yellow);stroke:#12304f;stroke-width:1;stroke-linejoin:round;paint-order:stroke}
.now-p .rotor{fill:none;stroke:#12304f;stroke-width:1.3}
html.sky3 .now-p.main{z-index:1;width:88px;height:88px;margin:-44px 0 0 -44px}
.now-p.main svg{width:80px;height:80px;margin:4px}.now-p.main svg :is(path,.eng){fill:var(--pick);stroke:#fff;stroke-width:.7}
.now-p span{position:absolute;top:100%;left:50%;transform:translate(-50%,-4px);padding:1px 8px;border-radius:var(--rad-full);background:#12304fd9;color:#fff;font:600 var(--fs-1)/1.5 var(--f-body);white-space:nowrap}
.now-p.main span{display:none}
.now-dir{position:absolute;left:0;right:0;bottom:calc(var(--s3) + var(--s2));height:28px;direction:ltr}
.now-dir i{position:absolute;transform:translateX(-50%);padding:2px 12px;border-radius:var(--rad-full);background:#fff;color:#12304f;font:600 var(--fs-2)/1.6 var(--f-head);white-space:nowrap}
.now-dir i.on{background:#12304f;color:#fff}
.now-card .now-low{margin:var(--s2) 0 0;color:var(--muted);font-size:var(--fs-2);line-height:1.4}
.now-card{position:relative;z-index:2;margin:calc(-1*var(--s3)) var(--s3) var(--s3);padding:var(--s4)!important;flex:none;max-height:62%;overflow-y:auto}
.now-rem{display:flex;align-items:center;gap:var(--s2);padding:var(--s2) var(--s3);border-radius:var(--rad-l);background:var(--paper);color:var(--text);font-size:var(--fs-3);line-height:1.4}.now-rem[hidden]{display:none}.now-rem span{flex:1;min-width:0;overflow-wrap:anywhere}.now-rem .btn3{flex:none;padding:0 var(--s3)}
#now .now-rem{position:relative;z-index:2;margin:calc(-1*var(--s3)) var(--s3) var(--s4);box-shadow:var(--shadow)}#alerts-sheet .now-rem{margin:var(--s2) 0;background:var(--horizon)}
.now-card p,.now-card h2{margin:0;overflow-wrap:anywhere}
.now-card .k{color:var(--pick-tx);font:600 var(--fs-4)/1.4 var(--f-head);font-variant-numeric:tabular-nums}
.now-card h2{font-size:var(--fs-lead);line-height:1.2}
.now-card .s{color:var(--muted);font-size:var(--fs-3)}
.now-card .look{margin:var(--s2) 0 var(--s3);font:600 var(--fs-4)/1.4 var(--f-head)}
.now-b{display:flex;flex-wrap:wrap;gap:var(--s2)}.now-b .btn3{flex:1 1 130px;padding:0 var(--s3)}
.now-card .s+.now-b{margin-top:var(--s3)}
.now-b [aria-pressed=true]{background:var(--horizon);color:var(--text)}
@media(orientation:landscape) and (max-height:560px){#now{flex-direction:row}.now-sky{height:100%}.now-card{width:44%;margin:var(--s3);max-height:calc(100% - 24px);align-self:center}}
@media(max-height:680px){html.sky3 .now-p.main{width:60px;height:60px;margin:-30px 0 0 -30px}.now-p.main svg{width:54px;height:54px;margin:3px}.now-p span{display:none}.now-card{padding:var(--s3)!important}.now-card .look{margin:var(--s1) 0 var(--s2)}.now-b .btn3{flex-basis:110px;padding:0 var(--s2);font-size:var(--fs-3)}}
@media(min-width:1000px){.now-card{width:100%;max-width:520px;align-self:center}}
.now-land,.now-path{pointer-events:none}
/* הגדרות: אותו כפתור מהסרגל, למעלה ובכל המסכים. כשחלון פתוח מעל המסך הוא לא נראה */
#nav-settings.now-set{position:fixed;z-index:1451;top:calc(12px + var(--st));inset-inline-end:12px;width:48px;height:48px;display:grid;place-items:center;border-radius:var(--rad-full);background:var(--paper);color:var(--text);box-shadow:var(--shadow)}
#nav-settings.now-set svg{width:24px;height:24px}
#nav-settings.now-set span{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
body:has(#settings:not([hidden]),.modal-backdrop:not([hidden]),.kid,.tlvboard,.skyptr:not([hidden]),.i2-cam,.i7-wall,.gb-class-x,#welcome:not([hidden]),#layers:not([hidden]),#legend:not([hidden]),#search-panel:not([hidden])) #nav-settings.now-set{display:none}
html.sky3 .bottomnav.u8-5:not(:has(#nav-settings)){grid-template-columns:repeat(4,1fr)}
html.sky3 .top-end{top:calc(68px + var(--st))}
@media(orientation:landscape) and (max-height:480px){html.sky3 .top-end{top:calc(12px + var(--st));inset-inline-end:68px;flex-direction:row-reverse}html.sky3 #layers{top:calc(68px + var(--st))}html.sky3 .alerts{inset-inline-end:188px}html.sky3.u8-kid .alerts{inset-inline-end:244px}}
html.sky3 .u8-dhead .x{display:none}
body.now-on .top-end{z-index:1003}body.now-on .top-end>:not(#kids-btn){display:none!important}html.u8-kid body.now-on #kids-btn{visibility:visible}
@media(prefers-reduced-motion:reduce){html.sky3 .now-p{transition:none}}`;
  document.head.appendChild(css);

  const box = document.createElement("section");
  box.id = "now"; box.hidden = true;
  const stars = Array.from({ length: 34 }, (_, i) => `<circle cx="${(i * 61.8) % 100}" cy="${(i * i * 7.3) % 96}" r="${i % 4 ? .25 : .45}"/>`).join("");
  box.innerHTML = `<p class="now-n"></p><button class="now-src" data-a="src" aria-controls="infobox"><span></span></button><div class="now-sky" role="group"><svg class="now-star" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" fill="#fff" aria-hidden="true">${stars}</svg>
<svg class="now-path" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d=""/></svg><div class="now-ps"></div>
<svg class="now-land" viewBox="0 0 360 60" preserveAspectRatio="none" aria-hidden="true"><path d="M0 60v-30h22v-16h16v12h30v-20h12v28h26v-16h20v22h34v-30h14v14h28v-22h18v30h32v-16h24v12h16v-20h30v28h38V60z" fill="#1b4f86"/><path d="M0 60V46Q90 34 180 42T360 38V60z" fill="#143c68"/></svg>
<div class="now-dir" aria-hidden="true"></div></div><div class="now-card card3"></div><p class="sr-only" aria-live="polite"></p>`;
  $("main").insertBefore(box, $("sheet"));
  // מסך הפתיחה כבר פתוח: גם המסך הזה לא מגיב מאחוריו, וכשהוא נסגר הפוקוס לא הולך לאיבוד
  const wel = $("welcome"); box.inert = !wel.hidden;
  new MutationObserver(() => { if (wel.hidden) { box.inert = false; const a = document.activeElement; if (open && (!a || a === document.body || a === $("count"))) nav.focus(); } }).observe(wel, { attributes: true, attributeFilter: ["hidden"] });
  const q = s => box.querySelector(s), nBox = q(".now-n"), src = q(".now-src"), sky = q(".now-sky"), ps = q(".now-ps"), pathEl = q(".now-path path"), dirs = q(".now-dir"), card = q(".now-card"), live = q("[aria-live]");
  let open = false, trying = false, centre = null, main = null, said = "";
  const put = (el, h) => { if (el.__h !== h) { el.__h = h; el.innerHTML = h; return true; } };

  const keep = list => { if (list === S.watchHex) return; S.watchHex = list; save(); pushSync(true); drawFlights(); };
  const sweepReminder = () => keep(remindOver(S.watchHex, Date.now()) || S.watchHex);
  function remind(p) {
    stopAlertSound();
    const r = remindFor(S.watchHex, p, String(label(p) || p.reg || p.hex.toUpperCase()).slice(0, 24), Date.now());
    if (r && !r.on) { unremind(); return; }
    if (!r) { note(t("flightsFull", { n: HEX_MAX }), false, "explain"); return; }
    undone = null; store.set("sky-rem", { h: p.hex, m: typeName(p) }); keep(r.list); tick(); draw(); rems();
    if (r.on) note(tx(typeof pushLive !== "undefined" && pushLive ? "remOn" : "remOnApp") + (r.swap ? " " + tx("remSwap") : ""), false, "win");
  }
  let undone = null; // { w, at } אחרי ביטול, עד שמחזירים או חצי דקה
  const reminder = () => S.watchHex.find(w => w.till > Date.now());
  function unremind() {
    const w = reminder(); if (!w) return;
    const p = planes.get(w.h), txt = $("note").textContent; undone = { w, at: Date.now() };
    if (txt.startsWith(tx("remOn")) || txt.startsWith(tx("remOnApp"))) hideNote();
    if (p && onlyRem(p, S.alerts, matchFlight(p.call, S.flights) || matchFlight(EXTRA.get(p.hex)?.route?.iataCall, S.flights))) {
      for (const a of [...$("alerts").children]) if (a.dataset.hex === w.h) { stopAlertSound(true, w.h); dismissAlert(a); }
      swReg?.getNotifications?.().then(l => { for (const n of l) if (String(n.tag).split("|")[0] === w.h) n.close(); }).catch(() => {});
    }
    keep(S.watchHex.filter(x => x !== w)); tick(); draw(); rems();
  }
  function reremind() { if (!undone) return; const w = undone.w; undone = null; const l = S.watchHex.filter(x => !x.till); if (l.length >= HEX_MAX) note(t("flightsFull", { n: HEX_MAX }), false, "explain"); else if (w.till > Date.now()) keep([...l, w]); tick(); draw(); rems(); }
  function remHtml() {
    if (undone && Date.now() - undone.at > 3e4) undone = null;
    const w = DEMO ? null : reminder(); if (!w) return undone ? `<span role="status">${esc(tx("remOff"))}</span><button class="btn3" data-r="on">${esc(tx("remBack"))}</button>` : "";
    const p = planes.get(w.h), m = p ? typeName(p) : store.get("sky-rem", null)?.h === w.h ? store.get("sky-rem", null).m : "", s = remLeft(w, p, Date.now());
    const x = [p ? label(p) : w.n || w.h.toUpperCase(), m].filter(Boolean).map(v => "\u2068" + v + "\u2069").join(" · ");
    return `<span>${esc(tx("remL", { x }))} · ${esc(s > 0 ? tx("remT", { t: mins(s) }) : tx("remNow"))}</span><button class="btn3" data-r="off" aria-label="${esc(tx("remNoL"))}">${esc(tx("remNo"))}</button>`;
  }
  const remEls = []; // אותה שורה ב"עכשיו" ובלשונית "התראות"
  function rems() {
    if (!remEls.length) for (const at of [card, $("alerts-sheet-title")]) {
      const el = document.createElement("div"); el.className = "now-rem"; at === card ? card.before(el) : at.after(el); remEls.push(el);
      el.addEventListener("click", e => { const b = e.target.closest("[data-r]"); if (!b) return; b.dataset.r === "off" ? unremind() : reremind(); (el.querySelector("button") || card.querySelector("[data-a]"))?.focus({ preventScroll: true }); });
    }
    const h = remHtml(); for (const el of remEls) { el.hidden = !h; if (el.__h !== h) { const f = el.contains(document.activeElement); el.__h = h; el.innerHTML = h; if (f) (el.querySelector("button") || (el === remEls[0] ? card.querySelector("[data-a]") : $("alerts-x")))?.focus({ preventScroll: true }); } }
  }
  // המסלול בלבד. loadExtra מביא גם תמונה, ואין סיבה לבקש אותה לפני שפתחו את הכרטיס
  function loadRoute(p) {
    if (DEMO) return loadExtra(p.hex);
    const x = extraGet(p.hex), call = (p.call || "").toUpperCase(), now = Date.now();
    if (x.routeCall && x.routeCall !== call) { x.route = null; x.noRoute = false; x.routeAt = 0; }
    x.routeCall = call;
    if (x.route || now - (x.routeAt || 0) <= 60000 || !API_URL || !/^[A-Z0-9]{3,8}$/.test(call)) return;
    x.routeAt = now;
    fetch(`${API_URL.replace(/\/$/, "")}/route?call=${call}`, { signal: globalThis.AbortSignal?.timeout?.(6000) }).then(r => r.ok ? r.json() : null)
      .then(j => { if (!j || x.routeCall !== call) return; x.noRoute = !(j.route?.from && j.route.to); if (!x.noRoute) { x.route = j.route; draw(); } }).catch(() => {});
  }
  const city = a => a?.city || a?.name || a?.iata || "";
  const lookTxt = p => { const e = elevOf(p.altM, p.km); if (e != null && !eyeOk(p.altM, p.km)) return p.km <= OVER_KM ? tx("hard", { d: dir(p.bearing) }) : p.motionKnown && p.cpaT > 0 && eyeOk(p.altM, p.cpaKm) ? tx("tooLow") : tx("lowAll"); if (e == null) return tx("look", { d: dir(p.bearing) }); if (p.km < 1 || e > 75) return tx("up"); const u = lookUpOf(p.altM, p.km); return tx("look", { d: dir(p.bearing) }) + (u ? ", " + tx(u) : ""); };
  const btn = (a, k, pri, pressed) => `<button class="btn3${pri ? " pri" : ""}" data-a="${a}"${pressed == null ? "" : ` aria-pressed="${pressed}"`}>${esc(tx(k))}</button>`;
  // SCAN-74: אין נתונים על מטוס קרוב, או שיש מטוסים במפה ולא רואים אותם מכאן. אלה שני דברים שונים
  function emptyCard(list) {
    const n = list.filter(p => !p.stale && p.km <= 90).length, nx = nextSeen(list), b = btn("map", "toMap", 1); if (!n) return plain("emptyT", "emptyS", b);
    return `<h2>${esc(tx(n > 1 ? "farT" : "farT1", { n }))}</h2><p class="s">${esc(tx(n > 1 ? "farS" : "farS1"))}</p>${nx ? `<p class="look">${esc(tx("nextS", { x: "\u2068" + label(nx) + "\u2069", t: mins(nx.cpaT) }))}</p>` : ""}<div class="now-b">${b}</div>`;
  }
  const plain = (t, s, b) => `<h2>${esc(tx(t))}</h2><p class="s">${esc(tx(s))}</p>${b ? `<div class="now-b">${b}</div>` : ""}`;

  function planeCard({ p, kind }) {
    const r = EXTRA.get(p.hex)?.route, a = city(r?.from), b = city(r?.to), on = hexWatched(p.hex), fixed = on && !S.watchHex.find(w => w.h === p.hex).till;
    const k = kind === "over" ? tx("over") : kind === "next" ? tx("inT", { t: mins(p.cpaT) }) : tx(kind) + " · " + tx("away", { k: Math.round(p.km) });
    return `<p class="k">${esc(k)}</p><h2><bdi>${esc(label(p))}</bdi></h2><p class="s"><bdi>${esc(typeName(p))}</bdi></p>`
      + (a && b ? `<p class="s">${esc(tx("fromTo", { a: "\u2068" + a + "\u2069", b: "\u2068" + b + "\u2069" }))}</p>` : "")
      + `<p class="look">${esc(lookTxt(p))}</p>${fixed ? `<p class="s">${esc(tx("fixed"))}</p>` : ""}<div class="now-b">`
      + (kind === "next" && !DEMO && !fixed ? btn("remind", on ? "reminded" : "remind", !on, on) : "") + btn("more", "more", kind !== "next" || DEMO || fixed) + "</div>";
  }
  // הדרך של המטוס עד הנקודה הקרובה, באותה תנועה שהמפה מציירת
  function pathD(p) {
    if (!p.motionKnown || !(p.cpaT > 0)) return "";
    const x0 = Math.sin(p.bearing * Math.PI / 180) * p.km, y0 = Math.cos(p.bearing * Math.PI / 180) * p.km, out = []; let was = p.bearing;
    for (const [x, y] of [[0, 0], ...pathOf(p.kmh, p.hdg ?? p.track, p.rateNow ?? 0, Math.min(p.cpaT, 900), 5)]) {
      const X = x0 + x, Y = y0 + y, b = (Math.atan2(X, Y) * 180 / Math.PI + 360) % 360;
      if (Math.abs(turn(b, was)) > 12) break; was = b; // כמעט מעל הראש הכיוון מתהפך בבת אחת, והקו היה נשבר
      const s = project(b, elevOf(p.altM, Math.hypot(X, Y)) ?? 0, centre);
      if (!s) break; out.push(s.x.toFixed(1) + " " + s.y.toFixed(1));
    }
    return out.length > 1 ? "M" + out.join("L") : "";
  }
  function drawSky(list) {
    const shown = list.filter(p => p === main?.p || seen(p)).map(p => [p, project(p.bearing, elevOf(p.altM, p.km) ?? 10, centre)]).filter(x => x[1])
      .sort((a, b) => (b[0] === main?.p) - (a[0] === main?.p) || a[0].km - b[0].km).slice(0, SHOW_MAX);
    const kept = new Set();
    for (const [p, at] of shown) {
      kept.add(p.hex);
      let el = ps.querySelector(`[data-hex="${CSS.escape(p.hex)}"]`);
      if (!el) { el = document.createElement("button"); el.dataset.hex = p.hex; el.innerHTML = "<svg viewBox='-10 -10 20 20' aria-hidden='true'><g></g></svg><span></span>"; ps.appendChild(el); }
      const isMain = p === main?.p; el.className = "now-p" + (isMain ? " main" : "");
      el.style.left = at.x.toFixed(2) + "%"; el.style.top = at.y.toFixed(2) + "%";
      const g = el.querySelector("g"); put(g, planeShape(p)); g.setAttribute("transform", `rotate(${Math.round(turn(p.hdg ?? p.track ?? 0, centre))})`);
      const name = label(p), sp = el.querySelector("span"); if (sp.textContent !== name) sp.textContent = name;
      const e = elevOf(p.altM, p.km), lab = [name, dir(p.bearing), e == null ? "" : tx("deg", { d: Math.round(e) })].filter(Boolean).join(", ");
      if (el.getAttribute("aria-label") !== lab) el.setAttribute("aria-label", lab);
      if (isMain) el.setAttribute("aria-current", "true"); else el.removeAttribute("aria-current");
    }
    for (const el of [...ps.children]) if (!kept.has(el.dataset.hex)) el.remove();
    pathEl.setAttribute("d", main ? pathD(main.p) : "");
    put(dirs, [-45, 0, 45].map(o => `<i class="${o ? "" : "on"}" style="left:${50 + o / HALF * SIDE}%">${esc(dir((centre + o + 360) % 360))}</i>`).join(""));
  }
  function draw() {
    if (!open || document.hidden) return;
    const st = trying ? "load" : stateOf({ demo: DEMO, loc: !!S.me, at: lastDataAt, now: Date.now(), online: navigator.onLine, fails });
    const list = st === "ok" ? [...planes.values()] : [], near = list.filter(seen);
    main = choose(list); if (main) centre = centreFor(main.p.bearing, centre); else centre ??= 270;
    box.dataset.st = st;
    sky.dataset.sky = skyOf(typeof window.sunAlt === "function" ? window.sunAlt(me[0], me[1], Date.now()) : 30);
    sky.setAttribute("aria-label", tx("sky"));
    const n = countOf(near, main); nBox.hidden = st !== "ok"; const nt = tx(n > 1 ? "nN" : "n" + n, { n }); if (nBox.textContent !== nt) nBox.textContent = nt;
    src.hidden = st !== "ok"; const age = $("status").textContent + (globalThis.skyPlace?.(1) || ""); if (src.firstChild.textContent !== age) src.firstChild.textContent = age; // גיל הנתון, "חלק מהמקורות", ובלחיצה המקורות
    drawSky(list);
    if (main) loadRoute(main.p);
    const html = st === "loc" ? cityOn ? plain("locT", "locS", btn("gps", "gps", 1) + btn("nocity", "cancel")).replace('<div class="now-b">', `<div class="welcome-city"><label><span>${esc(tx("cityL"))}</span><select id="now-city" hidden></select><small class="now-wait">${esc(t("loading"))}</small></label></div>$&`) : plain("locT", "locS", btn("gps", "gps", 1) + btn("city", "city")) : st === "load" ? plain("loadT", "loadS") : st === "off" ? plain(failWhy && failWhy === self.noSrc?.() ? "srcT" : "offT", failWhy && failWhy === self.noSrc?.() ? "srcS" : "offS", btn("retry", "retry", 1))
      : (main ? planeCard(main) : emptyCard(list)) + (globalThis.oneSrc?.() ? `<p class="now-low">${esc(tx("lowNote"))}</p>` : ""); // מקור אחד בלבד: רואה פחות מטוסים נמוכים
    if (st !== "loc") cityOn = false;
    const f = document.activeElement?.closest?.("#now [data-a]")?.dataset.a;
    if (put(card, html) && f) (card.querySelector(`[data-a="${f}"]`) || card.querySelector("[data-a]"))?.focus({ preventScroll: true });
    if (cityOn) towns();
    // קורא מסך שומע רק כשמתחלף המטוס או המצב, ולא כל שנייה
    const key = st + (main ? main.p.hex + main.kind : ""); if (key !== said) { said = key; live.textContent = card.querySelector(main ? ".look" : "h2") ? [...card.querySelectorAll("p:not(.now-low),h2")].map(x => x.textContent).join(", ") : ""; }
  }
  // בחירת יישוב בתוך המסך: אותו חיפוש של ההגדרות. בחירה מציגה מיד את המטוסים של אותו מקום. בלי הקובץ עוברים להגדרות
  let cityOn = false;
  function towns(focus) {
    const sel = card.querySelector("select"); if (!sel || card.querySelector(".town-q")) return;
    loadJs("towns.js").then(() => {
      if (!sel.isConnected) return;
      card.querySelector(".now-wait")?.remove();
      skyTowns.mount(sel, ll => { cityOn = false; setManual(ll); tick(); draw(); /* tick: המרחקים מהמקום החדש, לפני שבוחרים איזה מטוס להציג */ (card.querySelector("[data-a]") || nav).focus({ preventScroll: true }); return false; });
      if (focus) card.querySelector(".town-q")?.focus();
    }).catch(() => { if (!cityOn) return; const stay = here(); noCity(); if (stay) citySettings(); });
  }
  const here = () => open && $("settings").hidden && !globalThis.skyBusy?.() && ["discover", ...LISTS].every(id => $(id)?.hidden !== false); // מי שכבר עבר למסך אחר לא נזרק להגדרות
  function noCity(focus) { cityOn = false; draw(); if (focus) card.querySelector('[data-a="city"]')?.focus({ preventScroll: true }); }
  // Escape בשדה ריק סוגר אותו; עם טקסט, השדה עצמו מנקה קודם
  card.addEventListener("keydown", e => { const q = card.querySelector(".town-q"); if (e.key === "Escape" && cityOn && q?.value && e.target !== q) { e.preventDefault(); e.stopPropagation(); q.focus(); } else if (e.key === "Escape" && cityOn && !q?.value) { e.preventDefault(); e.stopPropagation(); noCity(true); } }, true);
  function citySettings() { location.hash = "#settings"; setTimeout(() => { const c = $("city-q") || $("city"); for (let d = c.closest("details"); d; d = d.parentNode.closest("details")) d.open = true; c.scrollIntoView({ block: "center" }); c.focus({ preventScroll: true }); }, 350); }
  // המטוס שנבחר כאן נפתח על המפה, באמצע השטח שנשאר מעל הכרטיס שלו
  function onMap(hex) {
    const p = planes.get(hex); if (!p) return;
    show(false); map.setView([p.lat, p.lon], Math.max(map.getZoom(), 10), { animate: false });
    pick(hex); const sh = $("sheet"); map.stop();
    if (!WIDE.matches) { sh.style.transition = "none"; sh.classList.add("min"); } // הכרטיס מכווץ, אחרת הוא מסתיר את המטוס. נגיעה פותחת אותו
    centerAbove([p.lat, p.lon], { animate: false }); setTimeout(() => { sh.style.transition = ""; if (sh.classList.contains("min")) sh.querySelector(".u8-grab2")?.focus({ preventScroll: true }); }, 50);
  }
  box.addEventListener("click", e => {
    const pl = e.target.closest(".now-p"); if (pl) { onMap(pl.dataset.hex); return; }
    const a = e.target.closest("[data-a]")?.dataset.a; if (!a) return;
    if (a === "remind" && main) remind(main.p);
    else if (a === "more" && main) onMap(main.p.hex);
    else if (a === "map") { show(false); $("nav-map").focus(); }
    else if (a === "gps") { window.gpsHeld = 0; locate(true, ok => { draw(); if (!ok && !$("gps-ok")) note(t("gpsFail"), false, "explain"); }); }
    else if (a === "city") { cityOn = true; draw(); towns(true); }
    else if (a === "nocity") noCity(true);
    else if (a === "src") $("info-btn").click();
    else if (a === "retry" && !trying) { trying = true; draw(); const end = () => { trying = false; draw(); }; Promise.all([load(true).catch(() => {}), new Promise(r => setTimeout(r, 800))]).then(end, end); }
  });

  // ---------- ניווט: "עכשיו" במקום "הכי קרוב". המסך שנפתח הוא המפה (החלטת הבעלים, 31.12.2026) ----------
  const nav = $("nav-closest"), baseNav = setNav;
  setNav = function (id) { baseNav.call(this, open && id === "nav-map" ? "nav-closest" : !open && id === "nav-closest" ? "nav-map" : id); if (id !== "nav-closest" || open) $("count").setAttribute("aria-expanded", !$("nearlist").hidden); nav.removeAttribute("aria-expanded"); };
  function show(on) {
    open = on; box.hidden = !on; document.body.classList.toggle("now-on", on);
    if ($("settings").hidden) setNav(!$("alerts-sheet").hidden ? "nav-alerts" : "nav-map");
    if (on) draw(); else map.invalidateSize();
  }
  nav.addEventListener("click", e => {
    e.stopImmediatePropagation(); e.preventDefault();
    if (!$("sheet").hidden) unpick();
    if (location.hash === "#settings") { location.hash = "#home"; route(); }
    closeLists(); shutPanels(); globalThis.skyUi8?.closeDisc?.(false); show(true);
  }, true);
  $("nav-map").addEventListener("click", () => show(false), true);
  $("sheet").addEventListener("click", e => { if (e.target.closest(".follow")) show(false); }, true); // "במרכז" הוא פעולה על המפה
  document.addEventListener("click", e => { if (e.target.closest?.("#place-pick")) show(false); }, true); // בחירת מקום בהקשה על המפה
  // הכפתור שפתח חלון אולי הוחלף בינתיים, ומונה המטוסים מוסתר כאן: הפוקוס חוזר לכרטיס ולא הולך לאיבוד
  const home = f => function () { const r = f.apply(this, arguments), a = document.activeElement; if (open && (!a || a === document.body || a === $("count") || a.closest("[hidden]"))) (card.querySelector("[data-a]") || nav).focus({ preventScroll: true }); return r; };
  focusBack = home(focusBack); dropTop = home(dropTop);
  addEventListener("skytool", e => { if (e.detail === "i7:replay" || e.detail === "i6:res") show(false); }); // רק שני הכלים האלה מציירים על המפה
  let arranged = false; const born = Date.now(); if (typeof loadJs === "function") loadJs("less.js").then(() => names()).catch(() => {});
  function arrange() {
    const u = globalThis.skyUi8, d = $("nav-disc"), set = $("nav-settings"); if (arranged || !u?.SECS || !d || !set) return;
    if (!window.skyLess && Date.now() - born < 8000) return; // מחכים לרשימה המצומצמת; בלי הקובץ נשארים כל הכלים
    arranged = true; collection(u); window.skyLess?.items(u.ITEMS, !!store.get("sky-ideas", null)?.group?.id); u.drawDisc();
    d.querySelector("span").textContent = tx("coll"); d.querySelector("svg").innerHTML = '<path d="M12 6.5v13M12 6.5 3.5 4.5v13l8.5 2 8.5-2v-13z"/>';
    set.classList.add("now-set"); document.body.insertBefore(set, $("main"));
    // יוצאים מההגדרות: הפוקוס חוזר לכפתור שפתח אותן, אחרי שהמסך חזר
    document.querySelector(".back")?.addEventListener("click", () => setTimeout(() => set.focus(), 60));
  }
  function names() {
    arrange();
    const s = nav.querySelector("span") || nav.lastChild; if (s?.dataset) delete s.dataset.i18n; if (s && s.textContent !== tx("now")) s.textContent = tx("now");
    if (nav.dataset.now) return; nav.dataset.now = "1"; nav.setAttribute("aria-controls", "now");
    const i = nav.querySelector("svg"); if (i) i.innerHTML = '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.8 2.2"/>';
    nav.parentNode.insertBefore(nav, $("nav-map").nextSibling);
  }
  addEventListener("skylang", () => { try { names(); draw(); } catch {} });
  setInterval(() => { try { names(); sweepReminder(); rems(); draw(); } catch (e) { if (window.skyUi8Debug) console.error(e); } }, 1000);
  Object.assign(window.skyNow, { TX, show, draw, isOpen: () => open });
  names();
})();
