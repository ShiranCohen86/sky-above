// מידע על דגמי מטוסים וקטגוריות לסינון ולהתראות.
// n=שם בעברית, e=מספר מנועים, c=סוג, mil=צבאי, cargo=מטען, prop=מדחפים
window.ACINFO = {
  A319:{en:"Airbus A319",n:"איירבוס A319",e:2,c:"narrow"}, A320:{en:"Airbus A320",n:"איירבוס A320",e:2,c:"narrow"}, A20N:{en:"Airbus A320neo",n:"איירבוס A320neo",e:2,c:"narrow"},
  A321:{en:"Airbus A321",n:"איירבוס A321",e:2,c:"narrow"}, A21N:{en:"Airbus A321neo",n:"איירבוס A321neo",e:2,c:"narrow"}, BCS3:{en:"Airbus A220",n:"איירבוס A220",e:2,c:"narrow"},
  B737:{en:"Boeing 737",n:"בואינג 737",e:2,c:"narrow"}, B738:{en:"Boeing 737-800",n:"בואינג 737-800",e:2,c:"narrow"}, B739:{en:"Boeing 737-900",n:"בואינג 737-900",e:2,c:"narrow"},
  B38M:{en:"Boeing 737 MAX 8",n:"בואינג 737 MAX 8",e:2,c:"narrow"}, B39M:{en:"Boeing 737 MAX 9",n:"בואינג 737 MAX 9",e:2,c:"narrow"},
  E190:{en:"Embraer 190",n:"אמבראר 190",e:2,c:"narrow"}, E195:{en:"Embraer 195",n:"אמבראר 195",e:2,c:"narrow"}, E295:{en:"Embraer E195-E2",n:"אמבראר E2",e:2,c:"narrow"},
  A332:{en:"Airbus A330-200",n:"איירבוס A330-200",e:2,c:"wide"}, A333:{en:"Airbus A330-300",n:"איירבוס A330-300",e:2,c:"wide"}, A339:{en:"Airbus A330neo",n:"איירבוס A330neo",e:2,c:"wide"},
  A343:{en:"Airbus A340-300",n:"איירבוס A340-300",e:4,c:"wide"}, A346:{en:"Airbus A340-600",n:"איירבוס A340-600",e:4,c:"wide"},
  A359:{en:"Airbus A350",n:"איירבוס A350",e:2,c:"wide"}, A35K:{en:"Airbus A350-1000",n:"איירבוס A350-1000",e:2,c:"wide"},
  B763:{en:"Boeing 767",n:"בואינג 767",e:2,c:"wide"}, B772:{en:"Boeing 777",n:"בואינג 777",e:2,c:"wide"}, B77W:{en:"Boeing 777-300ER",n:"בואינג 777-300",e:2,c:"wide"},
  B77L:{en:"Boeing 777 Freighter",n:"בואינג 777 מטען",e:2,c:"wide",cargo:1}, B788:{en:"Boeing 787-8 Dreamliner",n:"בואינג 787-8 דרימליינר",e:2,c:"wide"},
  B789:{en:"Boeing 787-9 Dreamliner",n:"בואינג 787-9 דרימליינר",e:2,c:"wide"}, B78X:{en:"Boeing 787-10 Dreamliner",n:"בואינג 787-10 דרימליינר",e:2,c:"wide"},
  MD11:{en:"McDonnell Douglas MD-11",n:"מקדונל דאגלס MD-11",e:3,c:"wide",cargo:1},
  A388:{en:"Airbus A380, the world's largest airliner",n:"איירבוס A380, מטוס הנוסעים הגדול בעולם",e:4,c:"giant"}, B744:{en:"Boeing 747-400 Jumbo",n:"בואינג 747-400 ג'מבו",e:4,c:"giant"},
  B748:{en:"Boeing 747-8 Jumbo",n:"בואינג 747-8 ג'מבו",e:4,c:"giant"}, A124:{en:"Antonov An-124 Ruslan",n:"אנטונוב An-124 רוסלן",e:4,c:"giant",cargo:1},
  A3ST:{en:"Airbus Beluga",n:"איירבוס בלוגה",e:2,c:"giant",cargo:1}, BLCF:{en:"Boeing Dreamlifter",n:"בואינג דרימליפטר",e:4,c:"giant",cargo:1},
  C5M:{en:"Lockheed C-5 Galaxy",n:"לוקהיד C-5 גלקסי",e:4,c:"giant",mil:1,cargo:1},
  AT72:{en:"ATR 72",n:"ATR 72",e:2,c:"prop",prop:1}, AT76:{en:"ATR 72-600",n:"ATR 72-600",e:2,c:"prop",prop:1}, DH8D:{en:"De Havilland Dash 8",n:"דה הבילנד דאש 8",e:2,c:"prop",prop:1},
  C208:{en:"Cessna Caravan",n:"ססנה קרוואן",e:1,c:"prop",prop:1}, PC12:{en:"Pilatus PC-12",n:"פילאטוס PC-12",e:1,c:"prop",prop:1},
  C172:{en:"Cessna 172",n:"ססנה 172",e:1,c:"small",prop:1}, C152:{en:"Cessna 152",n:"ססנה 152",e:1,c:"small",prop:1}, C182:{en:"Cessna 182",n:"ססנה 182",e:1,c:"small",prop:1},
  PA28:{en:"Piper Cherokee",n:"פייפר צ'רוקי",e:1,c:"small",prop:1}, P28A:{en:"Piper Cherokee",n:"פייפר צ'רוקי",e:1,c:"small",prop:1},
  DA40:{en:"Diamond DA40",n:"דיאמונד DA40",e:1,c:"small",prop:1}, SR22:{en:"Cirrus SR22",n:"סירוס SR22",e:1,c:"small",prop:1},
  NG5:{en:"BRM Aero Bristell",n:"בריסטל NG5",e:1,c:"small",prop:1}, WT9:{en:"Aerospool WT9 Dynamic",n:"WT9 דינמיק",e:1,c:"small",prop:1},
  VL3:{en:"JMB VL-3",n:"VL-3",e:1,c:"small",prop:1}, SR20:{en:"Cirrus SR20",n:"סירוס SR20",e:1,c:"small",prop:1},
  DA42:{en:"Diamond DA42",n:"דיאמונד DA42",e:2,c:"small",prop:1}, DA62:{en:"Diamond DA62",n:"דיאמונד DA62",e:2,c:"small",prop:1},
  C150:{en:"Cessna 150",n:"ססנה 150",e:1,c:"small",prop:1}, C206:{en:"Cessna 206",n:"ססנה 206",e:1,c:"small",prop:1},
  GLF5:{en:"Gulfstream G550",n:"גלפסטרים G550",e:2,c:"biz"}, GLF6:{en:"Gulfstream G650",n:"גלפסטרים G650",e:2,c:"biz"}, GLEX:{en:"Bombardier Global",n:"בומברדייה גלובל",e:2,c:"biz"},
  GL7T:{en:"Bombardier Global 7500",n:"בומברדייה גלובל 7500",e:2,c:"biz"}, CL35:{en:"Bombardier Challenger 350",n:"בומברדייה צ'לנג'ר 350",e:2,c:"biz"}, C68A:{en:"Cessna Latitude",n:"ססנה לטיטיוד",e:2,c:"biz"},
  C56X:{en:"Cessna Citation Excel",n:"ססנה אקסל",e:2,c:"biz"}, LJ45:{en:"Learjet 45",n:"לירג'ט 45",e:2,c:"biz"}, FA7X:{en:"Dassault Falcon 7X",n:"דאסו פאלקון 7X",e:3,c:"biz"},
  FA8X:{en:"Dassault Falcon 8X",n:"דאסו פאלקון 8X",e:3,c:"biz"}, PC24:{en:"Pilatus PC-24",n:"פילאטוס PC-24",e:2,c:"biz"},
  EC35:{en:"Airbus H135 helicopter",n:"מסוק איירבוס H135",e:2,c:"heli"}, EC45:{en:"Airbus H145 helicopter",n:"מסוק איירבוס H145",e:2,c:"heli"}, AS65:{en:"Dauphin helicopter",n:"מסוק דולפין",e:2,c:"heli"},
  S76:{en:"Sikorsky S-76 helicopter",n:"מסוק סיקורסקי S-76",e:2,c:"heli"}, R44:{en:"Robinson R44 helicopter",n:"מסוק רובינסון R44",e:1,c:"heli"}, B06:{en:"Bell 206 helicopter",n:"מסוק בל 206",e:1,c:"heli"},
  AT8T:{en:"Air Tractor AT-802 (firefighting)",n:"אייר טרקטור (מטוס כיבוי)",e:1,c:"prop",prop:1},
  H60:{en:"Black Hawk helicopter",n:"מסוק בלאק הוק (ינשוף)",e:2,c:"heli",mil:1}, AS50:{en:"Ecureuil helicopter",n:"מסוק אקוריי",e:1,c:"heli"},
  F16:{en:"F-16 Fighting Falcon",n:"F-16 (נץ / ברק / סופה)",e:1,c:"fighter",mil:1}, F15:{en:"F-15 Eagle",n:"F-15 (בז / רעם)",e:2,c:"fighter",mil:1},
  F35:{en:"F-35 Lightning II",n:"F-35 אדיר",e:1,c:"fighter",mil:1}, F18:{en:"F/A-18 Hornet",n:"F/A-18 הורנט",e:2,c:"fighter",mil:1},
  EUFI:{en:"Eurofighter Typhoon",n:"יורופייטר טייפון",e:2,c:"fighter",mil:1}, RFAL:{en:"Dassault Rafale",n:"דאסו רפאל",e:2,c:"fighter",mil:1},
  F22:{en:"F-22 Raptor",n:"F-22 ראפטור",e:2,c:"fighter",mil:1}, M346:{en:"M-346 trainer jet",n:"M-346 לביא (מטוס אימון)",e:2,c:"fighter",mil:1},
  C130:{en:"C-130 Hercules",n:"C-130 הרקולס (קרנף)",e:4,c:"prop",prop:1,mil:1,cargo:1}, C30J:{en:"C-130J Super Hercules",n:"C-130J שמשון",e:4,c:"prop",prop:1,mil:1,cargo:1},
  A400:{en:"Airbus A400M",n:"איירבוס A400M",e:4,c:"prop",prop:1,mil:1,cargo:1}, C17:{en:"Boeing C-17 Globemaster",n:"בואינג C-17 גלובמאסטר",e:4,c:"wide",mil:1,cargo:1},
  K35R:{en:"KC-135 tanker",n:"KC-135 מטוס תדלוק",e:4,c:"wide",mil:1}, B703:{en:"Boeing 707 tanker",n:"בואינג 707 ראם (תדלוק)",e:4,c:"wide",mil:1},
  K46:{en:"KC-46 tanker",n:"KC-46 מטוס תדלוק",e:2,c:"wide",mil:1}, E3TF:{en:"E-3 AWACS (flying radar)",n:"E-3 אוואקס (מכ\"ם מעופף)",e:4,c:"wide",mil:1},
  P8:{en:"P-8 Poseidon",n:"P-8 פוסידון",e:2,c:"narrow",mil:1}, G550:{en:"Gulfstream G550 (military)",n:"גלפסטרים איתן (מודיעין)",e:2,c:"biz",mil:1}
};
// קידומות אות קריאה של חברות מטען
window.CARGO = new Set(["FDX","UPS","GTI","CLX","ABW","CKS","BOX","GEC","MPH","ICL","BCS","DHK","DHX","NCA","ADB","CAO","SQC"]);
window.ISRAELI = new Set(["ELY","ISR","AIZ","ICL","IAF"]);
// קודי חירום שמטוס משדר (squawk) או מצב חירום מדווח: 7700 חירום כללי, 7600 תקלת קשר, 7500 חטיפה
window.SOS = {"7700":"general","7600":"radio","7500":"hijack"};
// מצב חירום מדווח -> סוג, רק ערכים מוכרים
window.SOS_EMERG = {general:"general",lifeguard:"general",minfuel:"general",nordo:"radio",unlawful:"hijack",downed:"general"};
const ownKey = (o, k) => typeof k === "string" && Object.prototype.hasOwnProperty.call(o, k) ? o[k] : "";
window.sosOf = a => (a && (ownKey(SOS, a.squawk) || ownKey(SOS_EMERG, a.emergency))) || "";
// כללי התראה משותפים לאפליקציה ולשרת. שקט לפני התראה חוזרת: איטי/מרחף שעתיים
window.alertCooldownMin = (kmh, motionKnown) => !motionKnown || kmh < 200 ? 120 : 20;
// soon: יעבור בקרוב לפי התנועה; overhead: כבר בתוך רדיוס ההתראה, גם אם נקודת המעבר רחוקה מה-lead
window.alertDecide = (p, leadSec, nearKm) => p.motionKnown && p.cpaT > 0 && p.cpaT <= leadSec && p.cpaKm <= nearKm ? "soon" : p.km <= nearKm ? "overhead" : null;
window.alertStageDue=(p,lead,near,done=[])=>{
  if (done.includes("over") || done.includes("once")) return null; const tDone = t => done.some(d => d[0] === "t" && +d.slice(1) <= t);
  if (lead > 60 && p.km <= 3 && p.cpaKm <= near && (!done.length || p.motionKnown && p.kmh >= 50)) return "over";
  if (!p.motionKnown || p.cpaT <= 0 || p.cpaKm > near || !done.length && p.km <= near && p.cpaT > lead && p.kmh < 50) return !done.length && p.km <= near ? "over" : null;
  if (lead <= 60) return !done.length && (p.cpaT <= lead || p.km <= near) ? "once" : null;
  if (!done.length && p.cpaT > 60 && p.cpaT <= 90) return "t60";
  if (!done.length && p.km <= near && p.cpaT > lead) return "t" + lead; // כבר בתוך הרדיוס: שלב ראשון עכשיו, גם כשהמעבר רחוק מה-lead
  const due = [lead, 60].filter(t => p.cpaT <= t && !tDone(t)); // lead כפי שנבחר (5/8 דק'), לא תקרה של 3
  return due.length && !(done.length && p.kmh < 50) ? "t" + Math.min(...due) : null;
};
// חיזוי מתעקם: קצב פנייה דועך x0.94/ש', clamp ±3, היסטים [מזרח,צפון] ק"מ
// כמה שניות קדימה מותר לנחש מיקום מדיווח ישן לחישובי התראה (משותף לאפליקציה ולשרת). הציור על המפה ממשיך עד 90
window.PREDICT_MAX_S=60;
window.pathOf=(k,tr,r,secs,step=5)=>{r=Math.max(-3,Math.min(3,r||0));const pts=[[0,0]];let x=0,y=0;
for(let t=0;t<secs;t+=step){const s=Math.min(step,secs-t),a=(tr+r*(1-.94**(t+s/2))/.061875)*Math.PI/180;x+=k*s*Math.sin(a)/3600;y+=k*s*Math.cos(a)/3600;pts.push([x,y]);}return pts;};
// CPA מתעקם [שניות,ק"מ]; בלי פנייה הנוסחה הישרה המדויקת
window.cpaOf=(x,y,k,tr,r)=>{r=Math.max(-3,Math.min(3,r||0));const v=k/3600,a=tr*Math.PI/180,vx=v*Math.sin(a),vy=v*Math.cos(a);
if(!v||Math.abs(r)<.03){const t=v?-(x*vx+y*vy)/(v*v):0;return[t,t>0?Math.hypot(x+vx*t,y+vy*t):Math.hypot(x,y)];}
let best=[0,Math.hypot(x,y)],prev=best[1],px=0,py=0,t=0;
for(;t<900;t+=2){const h=(tr+r*(1-.94**(t+1))/.061875)*Math.PI/180;px+=v*2*Math.sin(h);py+=v*2*Math.cos(h);
const d=Math.hypot(x+px,y+py);if(d<best[1])best=[t+2,d];if(t>180&&d>prev)break;prev=d;}
if(best[0]>=898){const h=(tr+r/.061875)*Math.PI/180,ux=v*Math.sin(h),uy=v*Math.cos(h),s=-((x+px)*ux+(y+py)*uy)/(v*v);
if(s>0)return[900+s,Math.hypot(x+px+ux*s,y+py+uy*s)];}return best;};
// כמה גבוה להסתכל: זווית מעל האופק לפי הגובה והמרחק
window.lookUpOf = (altM, km) => {
  if (!(altM > 0) || !(km > 0)) return "";
  const deg = Math.atan2(altM, km * 1000) * 180 / Math.PI;
  return deg < 15 ? "low" : deg < 50 ? "mid" : "high";
};
// רדיוס ההתראה למטוס במצוקה (נדיר וחשוב)
window.SOS_KM = 30;
// שלב טיסה: מתחת ל-3 ק"מ ויורד = נוחת, עולה = ממריא
window.phaseOf = p => p && p.altM > 0 && p.altM < 3000 && p.vs != null ? p.vs < -2.5 ? "land" : p.vs > 2.5 ? "up" : "" : "";
// קוד חירום: שני דיווחים בהפרש 20 שניות, התראה אחת ביממה למטוס
window.SOS_CONFIRM_MS = 20000;
// "מעליך" עד 3 ק"מ, וצורת סמל ההתראה (משותף לאפליקציה ולשרת)
window.OVER_KM = 3;
window.alertShape = p => { const c = p?.info?.c;
  return c === "fighter" || p?.mil || p?.info?.mil ? "fighter" : c === "heli" ? "heli" : c === "wide" || c === "giant" || p?.info?.cargo || CARGO.has(p?.pre) ? "wide" : c === "small" || c === "prop" ? "prop" : "jet"; };
window.SOS_ONCE_MS = 24 * 3600000;
// טיסות מיוחדות
window.FIRE = new Set(["AT8T","AT6T","CL2T","CL4T"]);
let flyC = [-1, false];
window.flyoverDay = (ms = Date.now()) => { const k = Math.floor(ms / 36e5); if (flyC[0] !== k) { const o = {}; try { for (const x of new Intl.DateTimeFormat("en-u-ca-hebrew", { timeZone: "Asia/Jerusalem", month: "long", day: "numeric", weekday: "short" }).formatToParts(ms)) o[x.type] = x.value; } catch {} const d = +o.day, w = o.weekday;
  flyC = [k, o.month === "Iyar" && (d === 5 ? !/Mon|Fri|Sat/.test(w) : (d === 3 || d === 4) && w === "Thu" || d === 6 && w === "Tue")]; } return flyC[1]; }; // 5 באייר, או התאריך שאליו הוזז
window.CATS = [
  {id:"sos", icon:"🆘", en:"Plane in an emergency (squawk 7700/7600/7500)", name:"מטוס במצוקה (קוד חירום)", t:p => !!p.sos},
  {id:"fighter", icon:"⚡", en:"Fighter jets", name:"מטוסי קרב", t:p => p.info.c === "fighter"},
  {id:"mil", icon:"🎖️", en:"Military aircraft", name:"מטוסים צבאיים", t:p => !!(p.mil || p.info.mil)},
  {id:"four", icon:"✳️", en:"4+ engines", name:"4 מנועים ויותר", t:p => p.info.e >= 4},
  {id:"giant", icon:"🐋", en:"Giants (Jumbo, A380 and more)", name:"ענקים (ג'מבו, A380 ועוד)", t:p => p.info.c === "giant"},
  {id:"wide", icon:"🛫", en:"Large planes (wide-body)", name:"מטוסים גדולים (רחבי גוף)", t:p => p.info.c === "wide" || p.info.c === "giant"},
  {id:"narrow", icon:"✈️", en:"Regular airliners", name:"מטוסי נוסעים רגילים", t:p => p.info.c === "narrow"},
  {id:"cargo", icon:"📦", en:"Cargo planes", name:"מטוסי מטען", t:p => !!p.info.cargo || CARGO.has(p.pre)},
  {id:"prop", icon:"🌀", en:"Propeller planes", name:"מטוסי מדחף", t:p => !!p.info.prop},
  {id:"small", icon:"🛩️", en:"Small planes", name:"מטוסים קטנים", t:p => p.info.c === "small"},
  {id:"biz", icon:"💼", en:"Business jets", name:"מטוסי מנהלים", t:p => p.info.c === "biz"},
  {id:"heli", icon:"🚁", en:"Helicopters", name:"מסוקים", t:p => p.info.c === "heli"},
  {id:"il", icon:"🇮🇱", en:"Israeli airlines", name:"חברות ישראליות", t:p => ISRAELI.has(p.pre) && p.pre !== "IAF" && !p.mil}, // חיל האוויר אינו חברת תעופה
  {id:"low", icon:"⬇️", en:"Flying low (under 1,000 m)", name:"טסים נמוך (מתחת ל-1,000 מ')", t:p => p.altM != null && p.altM < 1000},
  {id:"over", icon:"🎯", en:"Right over me (within 3 km)", name:"עוברים ממש מעליי (עד 3 ק\"מ)", t:p => p.km <= 3 || p.motionKnown && p.cpaT > 0 && p.cpaT <= 480 && p.cpaKm <= 3},
  {id:"land", icon:"🛬", en:"Landing soon", name:"נוחת בקרוב", t:p => phaseOf(p) === "land"},
  {id:"up", icon:"↗️", en:"Taking off", name:"ממריא", t:p => phaseOf(p) === "up"},
  {id:"special", icon:"🚒", en:"Special flights (firefighting, rescue, flypast)", name:"טיסות מיוחדות (כיבוי, חילוץ, מטס)", t:p => FIRE.has(p.t) || !!(p.mil || p.info.mil) && (p.info.c === "heli" && p.altM != null && p.altM < 1000 || flyoverDay())},
  {id:"rare", icon:"🦄", en:"Rare visitor (type or airline not seen for 30 days)", name:"אורח נדיר (דגם או חברה שלא נראו 30 יום)", t:p => !!p.rare || !!(globalThis.rareOf && rareOf(p))}
];
// התראה לפי מספר טיסה: "LY315", "ELY315", "ly 315" כולם אותה טיסה
window.flightNorm = s => String(s || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
const FLT_RE = /^([A-Z]{3}|[A-Z][0-9]|[0-9][A-Z]|[A-Z]{2})(\d{1,4})([A-Z]{0,2})$/;
function fltParts(s) {
  const m = FLT_RE.exec(s);
  if (!m) return null;
  const map = window.IATA_ICAO || {};
  const pre = m[1].length === 3 ? [m[1]] : [].concat(map[m[1]] || []);
  return { pre, n: +m[2], suf: m[3] };
}
// האם אות הקריאה של המטוס (למשל ELY315) מתאים לאחת הטיסות ברשימה
// הרשימה מפוענחת פעם אחת לכל מערך (הוא מוחלף כשמשנים אותו), לא לכל מטוס בכל שנייה
const fltCache = new WeakMap();
const fltList = list => { let v = fltCache.get(list); if (!v) { v = list.map(raw => { const f = flightNorm(raw); return [f, f && fltParts(f)]; }).filter(x => x[0]); fltCache.set(list, v); } return v; };
window.matchFlight = (call, list) => {
  const c = flightNorm(call);
  if (!c || !Array.isArray(list)) return "";
  const cp = fltParts(c);
  for (const [f, fp] of fltList(list)) {
    if (f === c) return f;
    if (cp && fp && cp.n === fp.n && cp.suf === fp.suf && fp.pre.some(x => cp.pre.includes(x))) return f;
  }
  return "";
};
window.FLIGHT_CAT = {id:"flight", icon:"🔔", en:"A flight you follow", name:"טיסה שעקבת אחריה"};
window.FLIGHTS_MAX = 10;
// מטוסים מסוימים שעוקבים אחריהם (לפי קוד המטוס, hex), לא לפי מספר טיסה
window.HEX_MAX = 10;
window.cleanHexes = v => Array.isArray(v) ? [...new Set(v.map(x => String(x || "").toLowerCase()).filter(x => /^[0-9a-f]{6}$/.test(x)))].slice(0, HEX_MAX) : [];
// עובדה לילדים לפי סוג
window.KIDFACT_EN = {
  fighter:"A fighter jet can fly faster than sound, over 1,200 km/h!",
  giant:"Giant planes like this are as long as 7 buses in a row.",
  wide:"A wide-body plane has two aisles, and sometimes more than 300 passengers.",
  narrow:"A plane like this has one aisle in the middle and dozens to about 180 passengers.",
  prop:"This plane has propellers that spin very fast, like a giant fan.",
  small:"A small plane like this carries only 2 to 6 people, and pilots often learn to fly in one.",
  biz:"A business jet is like a private taxi in the sky, for just a few passengers.",
  heli:"A helicopter can hover in one place and land almost anywhere."
};
window.KIDFACT = {
  fighter:"מטוס קרב יכול לטוס מהר יותר מהקול, יותר מ-1,200 קמ\"ש!",
  giant:"מטוסי ענק כאלה ארוכים כמו 7 אוטובוסים אחד אחרי השני.",
  wide:"במטוס רחב גוף יש שני מעברים בין הכיסאות, ולפעמים יותר מ-300 נוסעים.",
  narrow:"במטוס כזה יש מעבר אחד באמצע, ועשרות עד כ-180 נוסעים.",
  prop:"למטוס הזה יש מדחפים שמסתובבים מהר מאוד, כמו מאוורר ענק.",
  small:"מטוס קטן כזה לוקח רק 2 עד 6 אנשים, ולפעמים טייסים לומדים לטוס עליו.",
  biz:"מטוס מנהלים הוא כמו מונית פרטית בשמיים, לכמה נוסעים בלבד.",
  heli:"מסוק יכול לעמוד באוויר במקום אחד ולנחות כמעט בכל מקום."
};

// עובדה לפי דגם ספציפי, כשעובדת הקטגוריה הייתה שגויה לדגם הזה (למשל מטוס אימון שאינו על-קולי)
window.KIDFACT_TYPE = {
  M346: "זה מטוס אימון: בו טייסי קרב לומדים לטוס, והוא לא עובר את מהירות הקול.",
  C130: "ההרקולס יכול לנחות גם על מסלול עפר קצר, ולפתוח דלת מאחור כדי להצניח ציוד."
};
window.KIDFACT_TYPE_EN = {
  M346: "This is a trainer jet: fighter pilots learn to fly in it, and it does not break the sound barrier.",
  C130: "A Hercules can land on a short dirt strip and open its rear door to drop supplies by parachute."
};
