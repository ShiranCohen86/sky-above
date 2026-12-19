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
    key = ""; sessionStorage.removeItem("sky-admin"); $("login").hidden = false; $("bar").hidden = true; $("fb-push").hidden = true; $("list").textContent = ""; return;
  }
  if (!r.ok) { $("msg").textContent = "משהו השתבש. נסה שוב בעוד רגע."; return; }
  sessionStorage.setItem("sky-admin", key);
  $("login").hidden = true; $("bar").hidden = false;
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
    meta.append(s, b); box.append(p);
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
  for (const [label, text] of [["", t.summary], ["מה לעשות: ", t.fix]]) {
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
// גיבוי: קובץ עם מפתחות הפוש וכל המנויים. כדאי לשמור אותו במקום בטוח, הוא מאפשר לשלוח התראות בשם האפליקציה
$("backup").addEventListener("click", async () => {
  const r = await call("/admin/backup").catch(() => null);
  if (!r || !r.ok) { $("msg").textContent = "הגיבוי לא הצליח. נסה שוב."; return; }
  const url = URL.createObjectURL(new Blob([await r.text()], { type: "application/json" }));
  const a = document.createElement("a"); a.href = url; a.download = `sky-above-backup-${new Date().toISOString().slice(0, 10)}.json`; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  $("msg").textContent = "הקובץ ירד. כדאי לשמור אותו במקום בטוח ופרטי: הוא מאפשר לשלוח התראות בשם האפליקציה.";
});
$("restore").addEventListener("change", async e => {
  const f = e.target.files && e.target.files[0]; e.target.value = "";
  if (!f) return;
  if (!confirm("לשחזר את מפתחות הפוש מהקובץ? אם המפתחות שונים מהנוכחיים, מי שנרשם מאז הגיבוי יצטרך להפעיל התראות מחדש.")) return;
  const r = await call("/admin/restore", { method: "POST", body: await f.text() }).catch(() => null);
  const j = r ? await r.json().catch(() => ({})) : {};
  $("msg").textContent = j.ok ? `שוחזר. נוספו ${j.added} מנויים שחסרו.` : "הקובץ לא נראה כמו גיבוי של האפליקציה.";
});
$("out").addEventListener("click", () => { key = ""; sessionStorage.removeItem("sky-admin"); $("list").textContent = ""; $("msg").textContent = ""; $("bar").hidden = true; $("fb-push").hidden = true; $("login").hidden = false; });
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
