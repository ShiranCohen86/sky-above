// Ben Gurion arrivals and departures board, from the Israel Airports Authority's open data.
// Loaded only when the button is tapped, so it doesn't weigh on the first load.
// openTlvBoard({ api, lang, onClose })
(function () {
  const TX = {
    he: { title: "לוח נתב\"ג", arr: "נחיתות", dep: "המראות", from: "מ", to: "ל", close: "סגור", refresh: "רענון", loading: "טוען…", none: "אין טיסות בשעות הקרובות", fail: "הלוח לא זמין כרגע. נסה שוב בעוד כמה דקות.", term: "טרמינל {t}", src: "נתונים: רשות שדות התעופה, מתעדכן כל 15 דקות", at: "עודכן ב-{t}" },
    en: { title: "Ben Gurion board", arr: "Arrivals", dep: "Departures", from: "from", to: "to", close: "Close", refresh: "Refresh", loading: "Loading…", none: "No flights in the next few hours", fail: "The board isn't available right now. Try again in a few minutes.", term: "Terminal {t}", src: "Data: Israel Airports Authority, updated every 15 minutes", at: "Updated {t}" }
  };
  let el = null, timer = 0, lastFocus = null, onKey = null;
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const statusColor = s => /CANCEL/i.test(s) ? "#b91c1c" : /DELAY/i.test(s) ? "#b45309" : /^(LANDED|DEPARTED|FINAL)$/i.test(String(s || "").trim()) ? "#047857" : "inherit";

  window.openTlvBoard = function (opts) {
    closeTlvBoard();
    const lang = opts.lang === "en" ? "en" : "he", tx = TX[lang];
    let dir = "A";
    lastFocus = document.activeElement;
    el = document.createElement("section");
    el.className = "tlvboard";
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-modal", "true");
    el.setAttribute("aria-label", tx.title);
    el.dir = lang === "en" ? "ltr" : "rtl";
    el.style.cssText = "position:fixed;inset:0;z-index:1006;background:var(--solid,#fff);color:inherit;display:flex;flex-direction:column;padding:calc(12px + env(safe-area-inset-top)) 14px calc(12px + env(safe-area-inset-bottom))";
    el.innerHTML = `<div style="display:flex;align-items:center;gap:8px"><h2 style="flex:1;margin:0;font-size:20px">${esc(tx.title)}</h2>`
      + `<button class="tb-refresh" style="min-height:44px">${esc(tx.refresh)}</button><button class="tb-x" aria-label="${esc(tx.close)}" style="min-height:44px;min-width:44px">✕</button></div>`
      + `<div role="tablist" style="display:flex;gap:8px;margin:12px 0"><button role="tab" class="tb-tab" data-d="A" style="flex:1;min-height:44px">🛬 ${esc(tx.arr)}</button><button role="tab" class="tb-tab" data-d="D" style="flex:1;min-height:44px">🛫 ${esc(tx.dep)}</button></div>`
      + `<div class="tb-list" role="tabpanel" aria-live="polite" style="flex:1;overflow-y:auto"></div><p class="tb-src" style="margin:8px 0 0;font-size:12px;opacity:.75"></p>`;
    document.body.appendChild(el);
    const list = el.querySelector(".tb-list"), src = el.querySelector(".tb-src");
    const close = () => { closeTlvBoard(); opts.onClose && opts.onClose(); };
    const tabs = () => el.querySelectorAll(".tb-tab").forEach(b => { const on = b.dataset.d === dir; b.setAttribute("aria-selected", on); b.style.fontWeight = on ? "700" : "400"; b.style.outline = on ? "2px solid currentColor" : "none"; });
    async function load() {
      list.textContent = tx.loading;
      try {
        const r = await fetch(`${opts.api}/tlv?dir=${dir}`, { cache: "no-store", signal: AbortSignal.timeout(10000) });
        if (!r.ok) throw new Error(r.status);
        const j = await r.json();
        if (!el) return;
        const rows = Array.isArray(j.flights) ? j.flights : [];
        list.innerHTML = rows.length ? rows.map(f => {
          const late = f.est && f.est !== f.sched, time = (f.est || f.sched).slice(11, 16);
          const st = (f.status && (f.status[lang] || f.status.en)) || "", city = (f.city && (f.city[lang] || f.city.en)) || "";
          return `<div style="display:grid;grid-template-columns:auto 1fr auto;gap:2px 10px;padding:10px 2px;border-bottom:1px solid var(--line,#ddd)">`
            + `<b style="font-size:18px">${esc(time)}</b><span><bdi>${esc(f.flight)}</bdi> · ${esc(f.airline)}${Array.isArray(f.also) && f.also.length ? ` <small style="opacity:.75">(+<bdi>${esc(f.also.join(", "))}</bdi>)</small>` : ""}</span><span style="color:${statusColor(f.status && f.status.en)};font-weight:700">${esc(st)}</span>`
            + `<span style="font-size:12px;opacity:.75">${late ? `<s>${esc(f.sched.slice(11, 16))}</s>` : ""}</span><span>${esc(dir === "A" ? tx.from : tx.to)} ${esc(city)}</span><span style="font-size:12px;opacity:.75">${f.terminal ? esc(tx.term.replace("{t}", f.terminal)) : ""}</span></div>`;
        }).join("") : esc(tx.none);
        src.textContent = tx.src + " · " + tx.at.replace("{t}", new Date(j.now || Date.now()).toLocaleTimeString(lang === "he" ? "he-IL" : "en-US", { hour: "2-digit", minute: "2-digit" }));
      } catch { if (el) list.textContent = tx.fail; }
    }
    el.querySelector(".tb-x").addEventListener("click", close);
    el.querySelector(".tb-refresh").addEventListener("click", load);
    el.querySelectorAll(".tb-tab").forEach(b => b.addEventListener("click", () => { dir = b.dataset.d; tabs(); load(); }));
    onKey = e => { if (e.key === "Escape") close(); };
    document.addEventListener("keydown", onKey);
    tabs(); load();
    timer = setInterval(() => { if (!document.hidden) load(); }, 120000);
    el.querySelector(".tb-x").focus();
  };
  window.closeTlvBoard = function () {
    clearInterval(timer); timer = 0;
    if (onKey) { document.removeEventListener("keydown", onKey); onKey = null; }
    if (el) { el.remove(); el = null; }
    if (lastFocus && lastFocus.isConnected && lastFocus.focus) lastFocus.focus();
    lastFocus = null;
  };
})();
