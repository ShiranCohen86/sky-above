// דף מנהל: קריאת תגובות. הסיסמה ב-sessionStorage בלבד, נמחקת ביציאה.
const $ = id => document.getElementById(id);
const api = (typeof PUSH_URL === "string" && PUSH_URL) ? PUSH_URL.replace(/\/$/, "") : location.origin;
localStorage.removeItem("sky-admin"); // מפתח ישן לא נשמר יותר במכשיר
let key = sessionStorage.getItem("sky-admin") || "";
const when = t => new Date(t).toLocaleString("he-IL", { dateStyle: "short", timeStyle: "short" });

async function call(path, opts = {}) {
  return fetch(api + path, { ...opts, cache: "no-store", headers: { "Content-Type": "application/json", Authorization: "Bearer " + key } });
}
async function load() {
  $("msg").textContent = "טוען…";
  let r;
  try { r = await call("/admin/notes"); } catch { $("msg").textContent = "אין חיבור לשרת. נסה שוב בעוד רגע."; return; }
  if (r.status === 401 || r.status === 429 || r.status === 503) {
    $("msg").textContent = r.status === 401 ? "הסיסמה לא נכונה." : r.status === 429 ? "יותר מדי ניסיונות. אפשר לנסות שוב בעוד שעה." : "עוד לא הוגדרה סיסמת מנהל ב-Cloudflare (ADMIN_KEY).";
    key = ""; sessionStorage.removeItem("sky-admin"); $("login").hidden = false; $("bar").hidden = true; $("fb-push").hidden = true; $("list").textContent = ""; clearUsers(); clearUsage(); return;
  }
  if (!r.ok) { $("msg").textContent = "משהו השתבש. נסה שוב בעוד רגע."; return; }
  sessionStorage.setItem("sky-admin", key);
  localStorage.setItem("sky-admin-dev", "1"); // קישור המנהל מופיע באפליקציה רק במכשיר הזה (149)
  $("login").hidden = true; $("bar").hidden = false; $("users-sec").hidden = false; $("notes-sec").hidden = false;
  loadUsers();
  const { notes, audit, ai, stats } = await r.json();
  if (stats) { // כמה מנויים בחרו כל סוג התראה, בלי מיקום או זהות
    const top = Object.entries(stats.byCat || {}).sort((a, b) => b[1] - a[1]).map(([c, n]) => `${c}: ${n}`).join(" · ");
    $("stats").textContent = `${stats.subs} מנויים להתראות${top ? " · " + top : ""}${stats.flights ? ` · ${stats.flights} עוקבים אחרי טיסה` : ""}${stats.hexes ? ` · ${stats.hexes} אחרי מטוס` : ""}`;
  }
  const fails = (audit || []).filter(a => !a.ok).length;
  $("msg").textContent = (notes.length ? `${notes.length} תגובות, החדשות למעלה` : "עוד אין תגובות.") + (fails ? ` · ${fails} ניסיונות כניסה כושלים אחרונים` : "")
    + (ai ? "" : " · הבדיקה האוטומטית כבויה: עוד לא הוגדר ANTHROPIC_API_KEY ב-Cloudflare");
  pushState();
  loadUsage();
  call("/admin/health").then(async r => { const h = await r.json().catch(() => null);
    if (h) $("stats").textContent += ` · מצב: ${h.pushState}/${h.scanState}${h.quotaWarn ? " · אזהרת מכסה" : ""}`; }).catch(() => {});
  const list = $("list"); list.textContent = "";
  for (const n of notes) {
    const box = document.createElement("article"); box.className = "note";
    const p = document.createElement("p"); p.textContent = n.text; p.dir = "auto";
    const meta = document.createElement("div"); meta.className = "meta";
    const s = document.createElement("span"); s.className = "muted"; s.textContent = when(n.at) + (n.lang === "en" ? " · English" : "");
    const b = document.createElement("button"); b.className = "del"; b.type = "button"; b.textContent = "🗑️ מחיקה";
    b.addEventListener("click", async () => {
      b.disabled = true;
      const d = await call("/admin/delete", { method: "POST", body: JSON.stringify({ id: n.id }) }).catch(() => null);
      if (d && d.ok) load(); else { b.disabled = false; $("msg").textContent = "לא הצלחתי למחוק. נסה שוב."; }
    });
    // "תוקן בגרסה" (175): מי שכתב יראה את זה בפתיחה הבאה של האפליקציה
    const fx = document.createElement("button"); fx.className = "del"; fx.type = "button"; fx.textContent = n.fixed ? "✅ תוקן ב-" + n.fixed : "✅ תוקן";
    fx.addEventListener("click", async () => {
      const ver = prompt("באיזו גרסה זה תוקן? (למשל " + (n.fixed || "2.35.0") + ")", n.fixed || "");
      if (!ver || !/^\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(ver.trim())) return;
      fx.disabled = true;
      const d = await call("/admin/fixed", { method: "POST", body: JSON.stringify({ id: n.id, ver: ver.trim() }) }).catch(() => null);
      const j = d && d.ok ? await d.json().catch(() => null) : null;
      if (j && j.ok) load(); else { fx.disabled = false; $("msg").textContent = "לא הצלחתי לסמן. נסה שוב."; }
    });
    meta.append(s, fx, b); box.append(p);
    const t = triageView(n.triage); if (t) box.append(t);
    box.append(meta); list.append(box);
  }
}
// מה שהבדיקה האוטומטית החליטה על התגובה
const URG = { high: "דחוף", medium: "בינוני", low: "לא דחוף" };
const KIND = { bug: "באג", feature: "בקשה", question: "שאלה", praise: "מחמאה", noise: "לא רלוונטי" };
function triageView(t) {
  if (!t || typeof t !== "object") return null;
  const box = document.createElement("div"); box.className = "triage";
  const head = document.createElement("strong");
  if (t.error) {
    head.textContent = t.error === "cap" ? "⏸️ לא נבדקה: הגעתי לתקרת הבדיקות של היום" : "⚠️ הבדיקה האוטומטית לא הצליחה";
    box.append(head); return box;
  }
  box.classList.add(t.needsFix ? "fix" : "ok");
  head.textContent = t.needsFix ? `🔧 צריך תיקון · ${URG[t.urgency] || ""} · ${KIND[t.kind] || ""}` : `✅ לא צריך תיקון · ${KIND[t.kind] || ""}`;
  box.append(head);
  for (const [label, text] of [["", t.summary], ["הצעה לבדוק: ", t.fix]]) {
    if (!text) continue;
    const p = document.createElement("p"); p.textContent = label + text; box.append(p);
  }
  return box;
}

// התראות על תגובות חדשות למכשיר הזה. משתמש באותו רישום פוש של האפליקציה, ולא מבטל אותו בכיבוי.
const pushOk = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
const keyBytes = k => Uint8Array.from(atob(k.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((k.length + 3) % 4)), c => c.charCodeAt(0));
let pushOn = false;
async function currentSub() {
  const reg = await navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).then(() => navigator.serviceWorker.ready);
  return { reg, sub: await reg.pushManager.getSubscription() };
}
function showPush() {
  const b = $("fb-push"); b.hidden = !pushOk;
  b.textContent = pushOn ? "🔕 להפסיק התראות על תגובות במכשיר הזה" : "🔔 לקבל התראה על כל תגובה במכשיר הזה";
}
async function pushState() {
  if (!pushOk) return showPush();
  try {
    const { sub } = await currentSub();
    pushOn = false;
    if (sub && Notification.permission === "granted") {
      const r = await call("/admin/push/state", { method: "POST", body: JSON.stringify({ endpoint: sub.endpoint }) });
      pushOn = r.ok && (await r.json()).on;
      // הרישום של המכשיר התחלף (למשל אחרי רישום מחדש באפליקציה): נרשמים שוב בשקט
      if (!pushOn && localStorage.getItem("sky-admin-push") === "1") pushOn = await turnOn(sub);
    }
  } catch {}
  showPush();
}
async function turnOn(existing) {
  const r = await call("/admin/push/on", { method: "POST", body: JSON.stringify({ sub: existing.toJSON() }) });
  if (r.ok) localStorage.setItem("sky-admin-push", "1");
  return r.ok;
}
$("fb-push").addEventListener("click", async () => {
  const b = $("fb-push"); b.disabled = true;
  try {
    const { reg, sub } = await currentSub();
    if (pushOn) {
      if (sub) await call("/admin/push/off", { method: "POST", body: JSON.stringify({ endpoint: sub.endpoint }) });
      localStorage.removeItem("sky-admin-push"); pushOn = false;
    } else {
      if (await Notification.requestPermission() !== "granted") { $("msg").textContent = "צריך לאשר התראות בדפדפן כדי לקבל עדכון על תגובות."; return; }
      const { key } = await (await fetch(api + "/push/key", { cache: "no-store" })).json();
      const s = sub || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(key) });
      pushOn = await turnOn(s);
      $("msg").textContent = pushOn ? "מעכשיו תגיע לכאן התראה על כל תגובה חדשה, עם ההחלטה אם צריך תיקון." : "לא הצלחתי להפעיל התראות. נסה שוב בעוד רגע.";
    }
  } catch { $("msg").textContent = "לא הצלחתי לשנות את ההתראות. נסה שוב בעוד רגע."; }
  finally { b.disabled = false; showPush(); }
});
// חוזרים לדף (למשל מהתראה): רואים את התגובה החדשה בלי ללחוץ רענון
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && key) load(); });

$("login").addEventListener("submit", e => { e.preventDefault(); key = $("key").value.trim(); $("key").value = ""; if (key) load(); });
$("reload").addEventListener("click", load);
// גיבוי מוצפן בסיסמת המנהל (ממצא 6): PBKDF2 + AES-GCM בדפדפן, לפני ההורדה.
// קובץ שדלף בלי הסיסמה לא חושף מפתח פרטי או מיקומים. שחזור קובץ ישן לא
// מוצפן עדיין נתמך, עם אזהרה למחוק אותו.
// בצאנקים של 32K: spread על כל הבייטים בבת אחת קורס ב-RangeError בגיבוי גדול
const b64 = buf => { const u = new Uint8Array(buf); let s = "";
  for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768));
  return btoa(s); };
const unb64 = t => Uint8Array.from(atob(t), c => c.charCodeAt(0));
async function backupKey(salt) {
  const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(key), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "PBKDF2", salt, iterations: 210000, hash: "SHA-256" },
    base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}
async function encryptBackup(plain) {
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await backupKey(salt), new TextEncoder().encode(plain));
  return JSON.stringify({ app: "sky-above", kind: "push-backup-enc", v: 1, kdf: "PBKDF2-SHA256-210k",
    salt: b64(salt), iv: b64(iv), data: b64(ct) });
}
async function decryptBackup(text) {
  const j = JSON.parse(text);
  if (!j || j.kind !== "push-backup-enc") return { plain: text, encrypted: false };
  const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(j.iv) },
    await backupKey(unb64(j.salt)), unb64(j.data));
  return { plain: new TextDecoder().decode(pt), encrypted: true };
}
$("backup").addEventListener("click", async () => {
  if (!confirm("הגיבוי כולל את מפתחות הפוש ואת כל המנויים: מיקום אחרון מדויק, הגדרות ומטא-נתוני מכשיר/ספק. הקובץ יורד מוצפן בסיסמת המנהל שלך — בלי הסיסמה אי אפשר לשחזר ממנו, והעותק שורד גם מחיקה מהשרת. להוריד?")) return;
  const r = await call("/admin/backup").catch(() => null);
  if (!r || !r.ok) { $("msg").textContent = "הגיבוי לא הצליח. נסה שוב."; return; }
  let sealed;
  try { sealed = await encryptBackup(await r.text()); }
  catch { $("msg").textContent = "הצפנת הגיבוי נכשלה — לא הורד קובץ לא מוצפן. נסה שוב."; return; }
  const url = URL.createObjectURL(new Blob([sealed], { type: "application/json" }));
  const a = document.createElement("a"); a.href = url; a.download = `sky-above-backup-${new Date().toISOString().slice(0, 10)}.json`; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  $("msg").textContent = "הקובץ ירד מוצפן בסיסמת המנהל. שמור אותו במקום בטוח ופרטי, ומחק עותקי גיבוי ישנים לא מוצפנים.";
});
$("restore").addEventListener("change", async e => {
  const f = e.target.files && e.target.files[0]; e.target.value = "";
  if (!f) return;
  if (!confirm("לשחזר את מפתחות הפוש מהקובץ? אם המפתחות שונים מהנוכחיים, מי שנרשם מאז הגיבוי יצטרך להפעיל התראות מחדש.")) return;
  let body, wasEncrypted = true;
  try {
    const opened = await decryptBackup(await f.text());
    body = opened.plain; wasEncrypted = opened.encrypted;
  } catch { $("msg").textContent = "לא הצלחתי לפענח את הקובץ בסיסמה הנוכחית. לא שונה כלום."; return; }
  if (!wasEncrypted && !confirm("זה קובץ גיבוי ישן לא מוצפן. לשחזר ממנו בכל זאת? אחרי השחזור כדאי למחוק אותו ולהוריד גיבוי מוצפן.")) return;
  const r = await call("/admin/restore", { method: "POST", body }).catch(() => null);
  // כשל רשת אינו "קובץ פגום": ייתכן שהשחזור כבר בוצע ורק התשובה אבדה.
  if (!r) { $("msg").textContent = "החיבור נכשל באמצע השחזור — לא ידוע אם בוצע. בדוק את המנויים לפני ניסיון חוזר (שחזור חוזר של אותו קובץ לא דורס את preRestore)."; return; }
  const j = await r.json().catch(() => null);
  if (j && j.ok) $("msg").textContent = `שוחזר. נוספו ${j.added} מנויים שחסרו${j.rejected ? `, ${j.rejected} נדחו (לא תקינים או מעבר לתקרה)` : ""}. ${j.preRestoreSaved === false ? "המפתחות זהים לנוכחיים, אז preRestore הקיים לא נדרס." : "המצב שלפני השחזור נשמר בשרת ל-7 ימים (preRestore)."}`;
  else if (j && j.error === "bad backup") $("msg").textContent = "הקובץ לא נראה כמו גיבוי תקין של האפליקציה. לא שונה כלום.";
  else if (r.status === 401) $("msg").textContent = "הסיסמה לא נכונה. השחזור לא בוצע.";
  else if (r.status === 429 || r.status === 503) $("msg").textContent = "השרת חסם את הבקשה לפני הביצוע. השחזור לא בוצע.";
  else $("msg").textContent = "השרת החזיר שגיאה — לא ידוע אם השחזור בוצע. בדוק את המנויים לפני ניסיון חוזר.";
});
function clearUsage() { $("usage").hidden = true; $("usage-body").textContent = ""; }
function signOut(msg) { key = ""; sessionStorage.removeItem("sky-admin"); $("list").textContent = ""; $("msg").textContent = msg || ""; $("stats").textContent = ""; $("bar").hidden = true; $("fb-push").hidden = true; $("login").hidden = false; clearUsers(); clearUsage(); }
$("out").addEventListener("click", () => signOut());
// נעילת חוסר פעילות (ממצא 14): סיסמה אחת בלי MFA, אז לפחות לא נשארת פתוחה
// לנצח בטאב שנשכח. 30 דקות בלי מגע/מקלדת = יציאה; פעילות מאפסת את השעון.
const IDLE_MS = 30 * 60000; let lastActive = Date.now();
for (const ev of ["pointerdown", "keydown", "wheel"]) addEventListener(ev, () => { lastActive = Date.now(); }, { passive: true }); // wheel: קריאה בגלילה היא פעילות
setInterval(() => { if (key && Date.now() - lastActive > IDLE_MS) signOut("נותקת אחרי 30 דקות בלי פעילות. הכנס את הסיסמה שוב."); }, 30000);
// מסך משתמשים: מיקום אחרון מדויק, הגדרות, מכשיר מה-request ופעילות. הכול textContent.
let allUsers = [], lastPushError = null;
const STATE = { active: "פעיל", quiet: "שעות שקט", paused: "מושהה", "no-watch": "בלי מעקב", invalid: "רשומה פגומה" };
function clearUsers() { allUsers = []; lastPushError = null; $("users").textContent = ""; $("u-msg").textContent = ""; $("users-sec").hidden = true; $("notes-sec").hidden = true; }
async function loadUsers() {
  $("u-msg").textContent = "טוען משתמשים…";
  let r;
  try { r = await call("/admin/users"); } catch { $("u-msg").textContent = "אין חיבור לשרת. רשימת המשתמשים לא נטענה."; return; }
  if (!r.ok) { $("u-msg").textContent = r.status === 401 ? "הסיסמה לא נכונה." : "לא הצלחתי לטעון משתמשים. נסה רענון."; return; }
  const j = await r.json();
  allUsers = j.users || []; lastPushError = j.lastPushError || null;
  drawUsers();
}
function drawUsers() {
  const q = $("u-search").value.trim().toLowerCase(), f = $("u-filter").value;
  const shown = allUsers.filter(u => (!f || u.state === f) && (!q || JSON.stringify(u).toLowerCase().includes(q)));
  $("u-msg").textContent = (allUsers.length
    ? `${allUsers.length} משתמשים${shown.length !== allUsers.length ? ` · מוצגים ${shown.length}` : ""}`
    : "עוד אין מנויים להתראות.")
    + (lastPushError ? ` · דחיית פוש אחרונה: קוד ${lastPushError.status} מ-${lastPushError.host} · TTL ${lastPushError.ttl} · ${lastPushError.bytes} בתים · ${when(lastPushError.at)}` : "");
  const box = $("users"); box.textContent = "";
  for (const u of shown) box.append(userCard(u));
  if (allUsers.length && !shown.length) $("u-msg").textContent = "אין משתמשים שמתאימים לחיפוש.";
}
function row(dl, label, value) {
  if (value == null || value === "") return;
  const dt = document.createElement("dt"); dt.textContent = label;
  const dd = document.createElement("dd");
  if (value instanceof Node) dd.append(value); else dd.textContent = value;
  dl.append(dt, dd);
}
function userCard(u) {
  const card = document.createElement("article"); card.className = "user";
  const h = document.createElement("h3");
  const id = document.createElement("span"); id.textContent = "משתמש " + u.id; id.dir = "ltr";
  const badge = document.createElement("span"); badge.className = "badge " + u.state; badge.textContent = STATE[u.state] || u.state;
  h.append(id, badge); card.append(h);
  const dl = document.createElement("dl"); dl.className = "kv";
  row(dl, "נוצר", u.created ? when(u.created) : "לא ידוע (לפני מסך הניהול)");
  row(dl, "נראה לאחרונה", u.updated ? when(u.updated) : "—");
  if (u.loc) {
    const span = document.createElement("span");
    const coords = `${u.loc.lat.toFixed(6)}, ${u.loc.lon.toFixed(6)}`;
    const a = document.createElement("a");
    a.href = `https://www.openstreetmap.org/?mlat=${u.loc.lat}&mlon=${u.loc.lon}#map=16/${u.loc.lat}/${u.loc.lon}`;
    a.target = "_blank"; a.rel = "noopener noreferrer"; a.textContent = coords; a.dir = "ltr";
    span.append(a, document.createTextNode(
      `${u.loc.exact ? " · מדויק" : " · מעוגל (לקוח ישן)"}${u.loc.acc != null ? ` · דיוק כ-${u.loc.acc} מ׳` : ""}${u.loc.at ? " · " + when(u.loc.at) : ""}`));
    row(dl, "מיקום אחרון", span);
  } else row(dl, "מיקום אחרון", "אין");
  const st = u.settings || {};
  const chips = document.createElement("span"); chips.className = "chips";
  for (const c of [...(st.alerts || []), ...(st.flights || []).map(x => "טיסה " + x), ...(st.hexes ? [`${st.hexes} מטוסים במעקב`] : [])]) {
    const chip = document.createElement("span"); chip.className = "chip"; chip.textContent = c; chips.append(chip);
  }
  row(dl, "מתריע על", chips.childNodes.length ? chips : "כלום כרגע");
  row(dl, "הגדרות", `מראש ${st.lead ?? "—"} דק׳ · קרוב עד ${st.near ?? "—"} ק״מ · שעות שקט ${st.quiet ? "כן" : "לא"} · צליל ${st.sound ? "כן" : "לא"} · קול ${st.voice ? "כן" : "לא"} · סיכום ערב ${st.digest ? "כן" : "לא"} · שפה ${st.lang === "en" ? "English" : "עברית"}${st.zone ? " · " + st.zone : ""}${st.ver ? " · גרסה " + st.ver : ""}`);
  const m = u.meta;
  row(dl, "מכשיר", m ? [m.device, m.os, m.browser].filter(Boolean).join(" · ") || "לא ידוע" : "עוד לא סונכרן מהגרסה החדשה");
  if (m) row(dl, "מהבקשה", [m.city, m.country, m.isp, m.acceptLang ? "שפת דפדפן " + m.acceptLang : ""].filter(Boolean).join(" · "));
  const act = u.activity || {};
  row(dl, "התראות", `${act.pushes || 0} נשלחו בסך הכול · היום ${act.today || 0}${act.lastPushAt ? " · אחרונה " + when(act.lastPushAt) : ""}${act.lastAlert ? ` · ${act.lastAlert.call || act.lastAlert.cat || ""}` : ""}`);
  if (act.pushError || act.authStreak) row(dl, "תקלת פוש", `קוד ${act.pushError || "—"}${act.pushErrorAt ? " · " + when(act.pushErrorAt) : ""} · רצף כשלי אימות ${act.authStreak || 0}${act.pausedUntil ? " · מושהה עד " + when(act.pausedUntil) : ""}`);
  card.append(dl);
  return card;
}
$("u-search").addEventListener("input", drawUsers);
$("u-filter").addEventListener("change", drawUsers);

if (key) load();

// מעקב שימוש (57): הדוחות היומיים הממוספרים, והיום עד עכשיו
async function loadUsage() {
  const box = $("usage-body"), sec = $("usage");
  let j = null;
  try { const r = await call("/admin/usage"); j = r.ok ? await r.json() : null; } catch {}
  if (!j) { sec.hidden = true; return; }
  sec.hidden = false; box.textContent = "";
  const block = (title, rep) => {
    const h = document.createElement("h3"); h.textContent = `${title} · ${rep.sessions || 0} כניסות`; box.appendChild(h);
    if (!rep.items || !rep.items.length) { const p = document.createElement("p"); p.textContent = "אין הצעות."; box.appendChild(p); return; }
    const ol = document.createElement("ol");
    for (const it of rep.items) { const li = document.createElement("li"); li.textContent = it.he; ol.appendChild(li); }
    box.appendChild(ol);
    if (rep.leastOpened && rep.leastOpened.length) { const p = document.createElement("p"); p.textContent = "הכי פחות נפתחו: " + rep.leastOpened.join(", "); box.appendChild(p); }
  };
  block("היום עד עכשיו", j.today || {});
  for (const r of j.reports || []) block(r.day, r);
}
