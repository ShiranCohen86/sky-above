// חמש צלליות המטוסים שעל המפה ואייקוני הממשק, מחושבים ממידות. הקובץ הזה הוא התיעוד של איך הן צוירו (ASSETS-provenance).
// נכתב ב-1.1.2027 ב-Claude Code, ממספרים: אורך, רוחב גוף, מוטה ושיפוע כנף בפרופורציות שבחרנו לכל סוג. זה לא שרטוט של דגם מסוים.
// node scripts/shapes.mjs מדפיס את הצורות; tests/shapes.test.mjs בודק שמה שב-app.js וב-index.html זהה למה שיוצא מכאן.
// ציר y הוא אורך המטוס (האף ב-y שלילי), ציר x הוא הכנפיים. היחידה היא עשירית מחצי האורך.
const n = v => String(Math.sign(v) * Math.round(Math.abs(v) * 10) / 10 || 0).replace(/^(-?)0\./, "$1.");
// כתיב קצר: אחרי M הזוגות הבאים הם קווים ישרים, ורווח רק כשבלעדיו שני מספרים היו נדבקים
const glue = xs => xs.map(n).reduce((s, v) => s + (!s || v[0] === "-" || (v[0] === "." && /\.\d*$/.test(s)) ? "" : " ") + v, "");
const line = pts => "M" + glue(pts.flat());
// צד ימין בלבד, מהאף לזנב. צד שמאל הוא אותן נקודות בסימן הפוך, ולכן הציור סימטרי בהגדרה
const both = half => [...half, ...half.slice().reverse().filter(([x]) => x).map(([x, y]) => [-x, y])];
const mirror = half => line(both(half)) + "z";
const body = half => `<path d="${mirror(half)}"/>`;
// מנועים: מלבנים שבולטים לפני שפת ההתקפה, זוג לכל [מרחק מהגוף, התחלה, רוחב, אורך]
const pods = (...list) => `<path class="eng" d="${list.flatMap(([x, y, w, h]) => [x, -x - w].map(a => `M${glue([a, y])}h${n(w)}v${n(h)}h${n(-w)}z`)).join("")}"/>`;

// מטוס נוסעים: w חצי רוחב גוף, root/tip שפת ההתקפה בשורש ובקצה, back שפת הזרימה בקצה, kink שבירת שפת הזרימה, tail זנב אופקי
const airliner = ({ w, nose, root, span, tip, back, kink, end, tail }) => [
  [0, nose], [w * .55, nose + .6], [w * .9, nose + 1.7], [w, nose + 3], [w, root], [span, tip], [span, back], kink, [w, end],
  [w * .7, tail.root], [tail.span, tail.tip], [tail.span, tail.tip + 1.1], [w * .4, tail.tip + .6], [0, tail.tip + 1.6]];

const JET = airliner({ w: 1, nose: -9.6, root: -2.4, span: 8.4, tip: 2.6, back: 3.8, kink: [3.1, 1.9], end: 2.2, tail: { root: 6, span: 3.3, tip: 7.6 } });
let JETS; // חצי צללית של מטוס קרב, משמשת גם לאייקון הקטן של שני מטוסים
export const SHAPES = {
  // צר גוף: מוטה קצת קטן מהאורך, שני מנועים
  jet: pods([2.4, -3.1, 1.5, 3.4]) + body(JET),
  // רחב גוף, ענק ומטען: גוף עבה, כנף עמוקה, ארבעה מנועים
  wide: pods([2.7, -4, 1.6, 3.6], [5.7, -1.7, 1.4, 3.2]) + body(airliner({ w: 1.4, nose: -9.8, root: -3.4, span: 9.4, tip: 2.6, back: 4, kink: [3.8, 2], end: 2.6, tail: { root: 5.8, span: 4, tip: 7.7 } })),
  // קרב: כנף משולשת קטומה ושני מייצבים נפרדים
  fighter: body(JETS = [[0, -9.8], [.8, -6.6], [1.2, -3.4], [1.9, -2.4], [6.6, 3], [6.6, 4.4], [2.2, 4.8], [2.2, 5.4], [4.2, 7.4], [4.2, 8.6], [1.4, 8.2], [.9, 7.4], [0, 7.4]]),
  // מדחף: כנף ישרה, וקו המדחף לפני האף
  prop: '<path class="rotor" d="M-2.8-7.4H2.8"/>' + body([[0, -8.6], [.7, -7.4], [1.1, -5], [1.1, -3.4], [8.2, -2.9], [8.2, -1], [1.1, -.4], [.6, 5.2], [3.2, 5.7], [3.2, 7.1], [.5, 7.4], [0, 8.2]]),
  // מסוק: ארבעה להבים, תא עגול, זנב דק ורוטור אחורי בצד
  heli: '<path class="rotor" d="M-6.9-8.9 6.9 4.9M6.9-8.9-6.9 4.9"/>' + `<path d="${line([[-.9, -6.6], [.9, -6.6], [2.1, -4.9], [2.3, -2], [1.5, .6], [.6, 1.8], [.5, 7.2], [2, 7.5], [2, 8.5], [.5, 8.7], [.3, 9.6], [-.5, 9.6], [-.5, 1.8], [-1.5, .6], [-2.3, -2], [-2.1, -4.9]])}z"/>`
};

// אייקוני ממשק בתיבה של 24: גם הם ממידות, במקום ציורים שדמו לאייקונים מוכרים
const deg = (r, a) => [12 + r * Math.sin(a * Math.PI / 180), 12 - r * Math.cos(a * Math.PI / 180)];
// גלגל שיניים: שמונה שיניים, 45 מעלות לכל אחת, 17 מעלות לראש השן ו-27 לבסיס שלה. החור באמצע הולך לכיוון ההפוך ולכן נשאר ריק
const gear = line([...Array(8)].flatMap((_, i) => [[7.2, -13.5], [9.8, -8.5], [9.8, 8.5], [7.2, 13.5]].map(([r, a]) => deg(r, i * 45 + a)))) + "zM12 8.8a3.2 3.2 0 1 0 0 6.4 3.2 3.2 0 0 0 0-6.4z";
const close = pts => line(pts) + "z", turn = (pts, a, x = 12, y = 12) => pts.map(([u, v]) => { const r = a * Math.PI / 180; return [x + u * Math.cos(r) - v * Math.sin(r), y + u * Math.sin(r) + v * Math.cos(r)]; });
const ring = (r, x = 12, y = 12) => `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}"/>`, path = d => `<path d="${d}"/>`;
const ray = (a, from, to) => line([deg(from, a), deg(to, a)]), eight = f => [...Array(8)].map((_, i) => f(i)).join("");
const star = (k, r, inner) => close([...Array(k * 2)].map((_, i) => deg(i % 2 ? inner : r, i * 180 / k)));
// רמקול: תיבה וחרוט; גלים: קשתות של 80 מעלות סביב פי החרוט
const horn = "M3.5 9.5H7l5-4v13l-5-4H3.5z", arc = r => { const [x, y] = deg(r, 50), d = 2 * (12 - y); return `M${glue([x, y])}a${n(r)} ${n(r)} 0 0 1 0 ${n(d)}`; };
// מטוס מהצד, לאורך ציר x: גוף, זנב וכנף. ההמראה והנחיתה הן אותו ציור בהטיה הפוכה
const side = [[9.5, .4], [7, -1.6], [-5.6, -1.6], [-7.6, -4.6], [-9.2, -4.6], [-8.4, 1.4], [-1.2, 1.4], [-4, 5], [-1.8, 5], [3.4, 1.4], [8, 1.4]];
// סיפה: קשת סביב מרכז הראש, ושני משיקים לחוד. נקודת ההשקה היא לפי זווית שהקוסינוס שלה רדיוס/מרחק
const drop = (r, y, tip) => { const a = Math.acos(r / (tip - y)), x = r * Math.sin(a), v = y + r * Math.cos(a); return `M12 ${n(tip)} ${glue([12 - x, v])}A${n(r)} ${n(r)} 0 1 1 ${glue([12 + x, v])}z`; };
export const UI = {
  disc: ring(9) + path(close([[6, 45], [2.2, 135], [6, 225], [2.2, 315]].map(([r, a]) => deg(r, a)))), // מצפן: מעוין על ציר צפון-מזרח
  walk: ring(1.8, 12.5, 4.2) + path("M12.3 8 11.5 14 8 21M11.5 14l3.6 2.8.9 4.2M7.6 12.4l4.7-4 4 3.6"), // ראש, גב, שתי רגליים ושתי ידיים
  speak: path(horn + arc(4.5)),
  noise: path(horn + arc(4.5) + arc(8)),
  timer: ring(7.5, 12, 13.5) + path("M12 9v4.5h3.2M12 6V3M9.8 3h4.4"),
  sun: ring(4.2) + path(eight(i => ray(i * 45, 7, 9.5))),
  board: '<rect x="2.5" y="5" width="19" height="14" rx="1.5"/>' + path("M6 9.5h6M6 14.5h4.5M15.5 9.5H18M15.5 14.5H18"), // לוח טיסות: יעד ושעה בשתי שורות
  up: path("M3 21h18" + close(turn(side, -24, 12, 11))),
  down: path("M3 21h18" + close(turn(side, 24, 12, 10))),
  chart: path("M3.5 20.5h17" + [[7, 6], [12, 15], [17, 10]].map(([x, h]) => `M${n(x)} 20.5v${n(-h)}`).join("")),
  pin: path(drop(6.5, 9.5, 21.5)) + ring(2.2, 12, 9.5),
  bag: '<rect x="3.5" y="8" width="17" height="12" rx="2"/>' + path("M9 8V4h6v4M8 8v12M16 8v12"), // מזוודה: ידית ושתי רצועות
  book: path("M12 6.5v13M12 6.5 3.5 4.5v13l8.5 2 8.5-2v-13z"), // ספר פתוח: שתי מקביליות סביב השדרה
  trophy: path("M7.5 3.5h9v5a4.5 4.5 0 0 1-9 0zM7.5 5H4a3.6 3.6 0 0 0 3.6 4.5M16.5 5H20a3.6 3.6 0 0 1-3.6 4.5M12 13v7.5M8.5 20.5h7"),
  cal: '<rect x="4" y="5.5" width="16" height="15" rx="1.5"/>' + path("M4 10.5h16M8.5 3v4.5M15.5 3v4.5M13.5 14H16v2.5h-2.5z"),
  star: path(star(5, 9.4, 4.2)),
  spark: path(eight(i => ray(i * 45, 3.6, i % 2 ? 7 : 9.4))),
  wave: path([1.2, 5, 8.2, 3.6, 1.8].map((h, i) => `M${4 + i * 4} ${n(12 - h)}v${n(h * 2)}`).join("")),
  flag: path("M5.5 21.5v-18h13L15.5 8l3 4.5h-13"),
  target: ring(9) + ring(5) + ring(1.2),
  kid: ring(2.8, 12, 5.5) + path("M12 8.3V15M6.5 11h11M8 21l4-6 4 6"),
  sat: path(close(turn([[-1.8, -2.6], [1.8, -2.6], [1.8, 2.6], [-1.8, 2.6]], 45)) + [1, -1].map(s => line(turn([[1.8 * s, 0], [4.6 * s, 0]], 45)) + close(turn([[4.6 * s, -3.6], [9.6 * s, -3.6], [9.6 * s, 3.6], [4.6 * s, 3.6]], 45))).join("")), // גוף ושני לוחות שמש רחבים על ציר של 45 מעלות
  jets: path([[6.6, 8.5], [17.4, 15.5]].map(([x, y]) => close(both(JETS).map(([u, v]) => [x + u * .62, y + v * .62]))).join("")), // אותה צללית קרב שעל המפה, פעמיים
  fire: path("M12 21.5A6.5 6.5 0 0 1 5.5 15c0-4.5 5-6.5 5.5-12.5 4 2.5 7.5 7 7.5 12.5a6.5 6.5 0 0 1-6.5 6.5zM12 21.5a3 3 0 0 1-3-3c0-2 2-3 3-5 1 2 3 3 3 5a3 3 0 0 1-3 3z"),
  cam: path("M3 7.5h4.5l1.5-3h6l1.5 3H21v12H3z") + ring(3.8, 12, 13.2),
  rew: path("M11.5 6v12l-8-6zM20.5 6v12l-8-6z"),
  tv: '<rect x="2.5" y="4.5" width="19" height="13" rx="1.5"/>' + path("M10 17.5 9 21M14 17.5l1 3.5M7 21h10"),
  link: '<g transform="rotate(-45 12 12)"><rect x="1.5" y="8.5" width="12" height="7" rx="3.5"/><rect x="10.5" y="8.5" width="12" height="7" rx="3.5"/></g>', // שתי חוליות חופפות
  grid: [3.5, 13].flatMap(y => [3.5, 13].map(x => `<rect x="${x}" y="${y}" width="7.5" height="7.5" rx="1"/>`)).join(""),
  users: ring(3.3, 9, 8) + path("M3 20a6 6 0 0 1 12 0M15.5 5.2a3 3 0 0 1 0 5.8M17.5 14.3a6 6 0 0 1 4 5.7"),
  legend: [6, 12, 18].map(y => ring(1.2, 5, y)).join("") + path("M10 6h10M10 12h10M10 18h10"),
  info: ring(9) + path("M12 11.5v5M12 7.6v.2"),
  filter: path("M3.5 4.5h17L14 12.5v7L10 17v-4.5z"),
  clock: ring(8.5) + path("M12 7v5l3.8 2.2"),
  // index.html
  layers: path("M12 3l8.5 4.5L12 12 3.5 7.5zM3.5 12l8.5 4.5 8.5-4.5M3.5 16.5 12 21l8.5-4.5"), // שלושה מעוינים ברווח קבוע של 4.5
  locate: ring(7) + '<circle cx="12" cy="12" r="2" fill="currentColor" stroke="none"/>' + path("M12 2v3M12 19v3M2 12h3M19 12h3"),
  map: path("M3 6.5 9 4l6 2.5L21 4v13.5L15 20l-6-2.5L3 20zM9 4v13.5M15 6.5V20"), // שלושה קפלים שווים ברוחב 6
  list: path("M4 6.5h16M4 12h12M4 17.5h8"),
  // ideas.js, ideas3.js, pointer.js, now.js
  kids: '<circle cx="12" cy="6" r="4" fill="currentColor" stroke="none"/>' + path("M12 10.5v5M6.5 10l5.5 2.5 5.5-2.5M8 21l4-5.5 4 5.5"),
  search: ring(6.5, 10.5, 10.5) + path("M15.1 15.1 20.5 20.5"),
  look: path("M0-42 16-12H6V38H-6V-12H-16z"),
  needle: path("M0-40 12-15H4.5V32H-4.5V-15H-12z").replace("/>", ' style="fill:var(--plane)"/>'),
  notch: path("M0-57 6-47H-6z"), // סימן הכיוון בראש לוח ההצבעה
  hills: path("M0 60V46Q90 34 180 42T360 38V60z"),
  // קו הבתים של "עכשיו": [רוחב, גובה] לכל בניין, 360 בסך הכול
  town: path("M0 60" + [[22, 30], [16, 46], [30, 34], [12, 54], [26, 26], [20, 42], [34, 20], [14, 50], [28, 36], [18, 58], [32, 28], [24, 44], [16, 32], [30, 52], [38, 24]].map(([w, h], i, l) => { const d = (i ? l[i - 1][1] : 0) - h; return `v${d}h${w}`; }).join("") + "V60z"),
  gear,
  bell: '<path d="M4.5 17h15M7 17v-6a5 5 0 0 1 10 0v6M12 6V3.5"/><path d="M10 20.5h4"/>', // כיפה: חצי עיגול על שני קירות ישרים, קו בסיס, ידית וענבל
  mute: '<path d="M4.5 17H17M7 17v-5M8.5 7.5A5 5 0 0 1 17 11v3M12 6V3.5M10 20.5h4M3.5 4l17 16"/>', // אותו פעמון, עם קו אלכסוני
  eye: '<path d="M2.5 12a11 11 0 0 1 19 0 11 11 0 0 1-19 0Z"/><circle cx="12" cy="12" r="2.4"/>', // שתי קשתות שוות ועיגול
  chat: '<path d="M3.5 4.5h17v12H12l-4.5 4v-4h-4Z"/>', // מלבן עם זווית
  plane: `<path d="${line(both(JET).map(p => p.map(v => 12 + v * 1.05)))}z"/>` // אותו מטוס שעל המפה
};
if (process.argv[1]?.endsWith("shapes.mjs")) for (const [k, v] of Object.entries({ ...SHAPES, ...UI })) console.log(`    ${k}: '${v}',`);
