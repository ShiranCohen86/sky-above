// שפה/כיוון לפני ציור ראשון
(function () {
  var lang = null, had = false;
  try { var raw = localStorage.getItem("sky-settings"); had = !!raw; lang = (JSON.parse(raw || "{}") || {}).lang; } catch (e) {}
  if (lang !== "he" && lang !== "en") lang = had && /^he|^iw/i.test(navigator.language || "") ? "he" : "en";
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === "he" ? "rtl" : "ltr";
  document.title = lang === "he" ? "השמיים מעלינו" : "Sky Above";
})();

// עדכון ראשון מה-head; app.js מחכה ל-updFirst
const bootHe = () => document.documentElement.lang === "he";
const bootDemo = () => new URLSearchParams(location.search).has("demo");
let swReg = null;
const swReady = "serviceWorker" in navigator
  ? navigator.serviceWorker.register("sw.js", { updateViaCache: "none" })
      .then(r => { swReg = r; r.update().catch(() => {}); return r; }).catch(() => null)
  : Promise.resolve(null);
function versionNewer(a, b) {
  const pa = String(a).split(".").map(Number), pb = String(b).split(".").map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) > (pb[i] || 0);
  }
  return false;
}
function whatsNewEntries(seen) {
  return (typeof CHANGELOG !== "undefined" ? CHANGELOG : [])
    .filter(e => versionNewer(e.version, seen || "0") && !versionNewer(e.version, APP_VERSION));
}
let pendingVersion = null;
function uiBusy() {
  return bootDemo() || ["sheet", "feedback-modal", "welcome", "whatsnew", "nearlist", "alerts-sheet", "album-sheet", "settings"]
    .some(id => { const e = document.getElementById(id); return e && !e.hidden; });
}
function showUpdateBar(v) {
  const bar = document.getElementById("update-bar");
  if (!bar) return; // לפני DOM
  if (v) document.getElementById("update-text").textContent = bootHe() ? `גרסה חדשה ${v} זמינה` : `New version ${v} is available`;
  bar.hidden = false;
}
let applyingUpdate = false;
async function applyUpdate() {
  if (applyingUpdate) return;
  applyingUpdate = true;
  let activated = false;
  try {
    const reg = swReg || await swReady;
    if (reg) {
      await Promise.race([reg.update().catch(() => {}), new Promise(r => setTimeout(r, 4000))]);
      const worker = reg.installing || reg.waiting;
      if (worker) activated = await new Promise(res => {
        const done = v => { clearTimeout(to); res(v); };
        const to = setTimeout(() => done(false), 4000);
        worker.addEventListener("statechange", () => {
          if (worker.state === "activated") done(true);
          else if (worker.state === "redundant") done(false);
        });
      });
    }
  } catch {}
  if (!activated) {
    try { const ks = await caches.keys(); await Promise.all(ks.filter(k => k !== "sky-recent" && k !== "sky-static").map(k => caches.delete(k))); } catch {}
  }
  location.reload();
}
function reloadOnceFor(v) {
  // מגן לולאה: לא שוב לאותה גרסה תוך 2 דק׳
  try {
    const prev = JSON.parse(sessionStorage.getItem("sky-updated-to") || "null");
    if (prev && prev.v === v && Date.now() - prev.at < 2 * 60 * 1000) { showUpdateBar(v); return false; }
    sessionStorage.setItem("sky-updated-to", JSON.stringify({ v, at: Date.now() }));
  } catch {}
  applyUpdate();
  return true;
}
let lastUpdateCheck = 0;
async function checkForUpdate(force) {
  if (bootDemo() || typeof APP_VERSION === "undefined") return false;
  if (!force && Date.now() - lastUpdateCheck < 60000) return false;
  lastUpdateCheck = Date.now();
  (async () => { try { await (swReg || await swReady)?.update(); } catch {} })();
  try {
    const r = await fetch("changelog.js?nocache=" + Date.now(), { cache: "no-store", signal: AbortSignal.timeout ? AbortSignal.timeout(4000) : undefined });
    if (!r.ok) return false;
    const m = (await r.text()).match(/APP_VERSION\s*=\s*"([\d.]+)"/);
    if (!m || !versionNewer(m[1], APP_VERSION)) return false;
    pendingVersion = m[1];
    if (uiBusy() || document.hidden) { showUpdateBar(pendingVersion); return false; }
    return reloadOnceFor(pendingVersion);
  } catch { return false; }
}
let updFirstDone;
const updFirst = new Promise(r => updFirstDone = r); // ברענון לא נפתר; app.js שם timeout
checkForUpdate(true).then(a => { if (!a) updFirstDone(); }, () => updFirstDone()); // מיד בכניסה, לפני מטוסים
setInterval(() => { if (!document.hidden) checkForUpdate(); }, 5 * 60 * 1000);
document.addEventListener("visibilitychange", () => { if (!document.hidden) checkForUpdate(); });
for (const ev of ["pageshow", "focus"]) addEventListener(ev, () => checkForUpdate());
addEventListener("online", () => checkForUpdate(true)); // חזרת רשת: מיד, בלי throttle
if ("serviceWorker" in navigator) {
  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (!hadController) return;
    if (!uiBusy() && !document.hidden) reloadOnceFor(pendingVersion || "sw");
    else showUpdateBar(pendingVersion);
  });
}
document.addEventListener("DOMContentLoaded", () => {
  document.getElementById("update-refresh").addEventListener("click", applyUpdate);
  document.getElementById("update-dismiss").addEventListener("click", () => {
    document.getElementById("update-bar").hidden = true; pendingVersion = null;
  });
  if (pendingVersion && !applyingUpdate) showUpdateBar(pendingVersion);
});
