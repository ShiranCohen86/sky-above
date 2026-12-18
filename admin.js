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
    key = ""; sessionStorage.removeItem("sky-admin"); $("login").hidden = false; $("bar").hidden = true; $("list").textContent = ""; return;
  }
  if (!r.ok) { $("msg").textContent = "משהו השתבש. נסה שוב בעוד רגע."; return; }
  sessionStorage.setItem("sky-admin", key);
  $("login").hidden = true; $("bar").hidden = false;
  const { notes, audit } = await r.json();
  const fails = (audit || []).filter(a => !a.ok).length;
  $("msg").textContent = (notes.length ? `${notes.length} תגובות, החדשות למעלה` : "עוד אין תגובות.") + (fails ? ` · ${fails} ניסיונות כניסה כושלים אחרונים` : "");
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
    meta.append(s, b); box.append(p, meta); list.append(box);
  }
}
$("login").addEventListener("submit", e => { e.preventDefault(); key = $("key").value.trim(); $("key").value = ""; if (key) load(); });
$("reload").addEventListener("click", load);
$("out").addEventListener("click", () => { key = ""; sessionStorage.removeItem("sky-admin"); $("list").textContent = ""; $("msg").textContent = ""; $("bar").hidden = true; $("login").hidden = false; });
if (key) load();
