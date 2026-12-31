// Admin kit: the shared building blocks of the admin screens of Pepe Kids
// and Sky Above. The same file lives in both repositories; change both.
// Everything user-written goes through textContent, never innerHTML.
(() => {
  "use strict";
  const h = (tag, attrs = {}, ...kids) => {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v === null || v === undefined || v === false) continue;
      if (k === "class") el.className = v;
      else if (k === "on") for (const [ev, fn] of Object.entries(v)) el.addEventListener(ev, fn);
      else if (k === "style") for (const [p, val] of Object.entries(v)) el.style.setProperty(p, val);
      else el.setAttribute(k, v === true ? "" : String(v));
    }
    for (const kid of kids.flat(Infinity))
      if (kid !== null && kid !== undefined && kid !== false) el.append(kid);
    return el;
  };
  const TZ = "Asia/Jerusalem";
  const num = (n) => Number(n || 0).toLocaleString("he-IL");
  const when = (t) => (t ? new Date(t).toLocaleString("he-IL", { timeZone: TZ, dateStyle: "short", timeStyle: "short" }) : "לא ידוע");
  const date = (t) => (t ? new Date(t).toLocaleDateString("he-IL", { timeZone: TZ, day: "numeric", month: "numeric", year: "numeric" }) : "לא ידוע");
  const count = (n, one, many) => (n === 1 ? one : `${num(n)} ${many}`);
  const span = (ms) => {
    const m = Math.floor(Math.max(0, ms) / 60000);
    if (m < 1) return "פחות מדקה";
    if (m < 60) return count(m, "דקה", "דקות");
    const hr = Math.floor(m / 60);
    if (hr < 24) return hr === 2 ? "שעתיים" : count(hr, "שעה", "שעות");
    const d = Math.floor(hr / 24);
    return d === 2 ? "יומיים" : count(d, "יום", "ימים");
  };
  const ago = (t, now = Date.now()) => (t ? "לפני " + span(now - t) : "עוד לא");

  // ---- Dialogs: native <dialog>, so focus, Esc and Tab are handled. ----
  function dialog({ title, text, ok, danger, input }) {
    return new Promise((resolve) => {
      const back = document.activeElement;
      const field = input ? h("input", { type: input.type || "text", "aria-label": input.label,
        placeholder: input.label, autocomplete: input.autocomplete || "off", ...(input.type === "number" ? { min: input.min, max: input.max } : {}), required: true }) : null;
      let value = null;
      const okBtn = h("button", { type: "submit", class: danger ? "danger" : "primary" }, ok || "אישור");
      const cancel = h("button", { type: "button", on: { click: () => d.close() } }, "ביטול");
      const grip = h("div", { class: "ak-grip", "aria-hidden": "true" });
      const d = h("dialog", { class: "ak-dialog", "aria-labelledby": "ak-dt" },
        h("form", { method: "dialog", on: { submit: () => { value = field ? field.value : true; } } },
          grip, h("h2", { id: "ak-dt" }, title), text ? h("p", {}, text) : null, field,
          h("div", { class: "ak-actions" }, okBtn, cancel)));
      // Drag the grip down to cancel; the Cancel button always remains.
      let dragY = null;
      grip.addEventListener("pointerdown", (e) => { dragY = e.clientY; try { grip.setPointerCapture(e.pointerId); } catch {} });
      grip.addEventListener("pointermove", (e) => { if (dragY !== null) d.style.transform = `translateY(${Math.max(0, e.clientY - dragY)}px)`; });
      const dragEnd = (e) => { const dy = dragY === null ? 0 : e.clientY - dragY; dragY = null; d.style.transform = ""; if (dy > 70) d.close(); };
      grip.addEventListener("pointerup", dragEnd);
      grip.addEventListener("pointercancel", () => { dragY = null; d.style.transform = ""; });
      d.addEventListener("close", () => { d.remove(); try { back && back.focus(); } catch {} resolve(value); });
      document.body.append(d); d.showModal();
      (field || (danger ? cancel : okBtn)).focus();
    });
  }
  const confirm = (o) => dialog(o).then((v) => v === true);
  const ask = (o) => dialog({ ...o, input: o.input || { label: o.label, type: o.type, autocomplete: o.autocomplete } });

  let toastTimer = null;
  function toast(text, kind = "ok") {
    let t = document.getElementById("ak-toast");
    if (!t) { t = h("div", { id: "ak-toast", role: "status", "aria-live": "polite" }); document.body.append(t); }
    t.className = kind; t.textContent = text; t.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, 5000);
  }
  // One press at a time: a double tap never sends the same action twice.
  const busy = (fn) => async (e) => {
    const b = e.currentTarget;
    if (b.disabled) return;
    b.disabled = true;
    try { await fn(e); } finally { b.disabled = false; }
  };

  // ---- Status line and lists ----
  const LEVEL = { green: ["✓", "הכול תקין"], yellow: ["!", "כדאי לשים לב"], red: ["✕", "יש תקלה"] };
  const status = (level, text) => h("section", { class: "ak-status " + level },
    h("span", { class: "ak-dot", "aria-hidden": "true" }, LEVEL[level][0]),
    h("div", {}, h("strong", {}, LEVEL[level][1]), h("p", {}, text)));
  const todo = (items) => (items.length
    ? h("ul", { class: "ak-todo" }, items.map((i) => h("li", {},
      h("button", { type: "button", on: { click: i.go } },
        h("span", { class: "ak-todo-i " + (i.level || "yellow"), "aria-hidden": "true" }, i.icon || "•"),
        h("span", { class: "ak-todo-t" }, h("b", {}, i.title), i.sub ? h("small", {}, i.sub) : null),
        h("span", { class: "ak-go", "aria-hidden": "true" }, "‹")))))
    : h("p", { class: "ak-empty" }, "אין כרגע שום דבר שמחכה לך."));
  const tiles = (items) => h("dl", { class: "ak-tiles" }, items.map((i) =>
    h("div", {}, h("dt", {}, i.label), h("dd", {}, typeof i.value === "number" ? num(i.value) : i.value,
      i.sub ? h("small", {}, i.sub) : null))));
  const badge = (text, tone = "") => h("span", { class: "ak-badge " + tone }, text);
  const kv = (rows) => h("dl", { class: "ak-kv" }, rows.filter((r) => r && r[1] !== null && r[1] !== undefined && r[1] !== "")
    .map(([k, v]) => [h("dt", {}, k), h("dd", {}, v)]));
  // Two lines closed, everything else on tap. key keeps it open on refresh.
  const card = ({ key, title, badges = [], sub, body = [], ltr = false }) =>
    h("details", { class: "ak-card", "data-key": key },
      h("summary", {}, h("span", { class: "ak-card-t" }, h("b", { dir: ltr ? "ltr" : "auto" }, title), badges),
        sub ? h("small", {}, sub) : null),
      h("div", { class: "ak-card-b" }, body));
  const section = (title, ...body) => h("section", { class: "ak-sec" }, title ? h("h2", {}, title) : null, body);
  const panel = (...body) => h("div", { class: "ak-panel" }, body);

  // ---- Charts: one series each, so no legend; a table sits under each. ----
  const dayLabel = (d) => { const [, m, dd] = d.split("-"); return `${Number(dd)}.${Number(m)}`; };
  function bars({ title, days, values, unit = "" }) {
    const max = Math.max(1, ...values), total = values.reduce((a, b) => a + b, 0);
    const last = values.length - 1;
    const text = (i) => `${i === last ? "היום" : dayLabel(days[i])}: ${num(values[i])}${unit ? " " + unit : ""}`;
    const out = h("output", { class: "ak-read" }, text(last));
    const cols = values.map((v, i) => h("i", { class: i === last ? "on" : "", style: { "--v": (v / max) * 100 + "%" } }));
    const pick = (e) => {
      const r = plot.getBoundingClientRect();
      const i = Math.min(last, Math.max(0, Math.floor(((e.clientX - r.left) / r.width) * values.length)));
      cols.forEach((c, j) => c.classList.toggle("on", j === i)); out.textContent = text(i);
    };
    const plot = h("div", { class: "ak-plot", dir: "ltr", role: "img",
      "aria-label": `${title}, ${values.length} ימים, סך הכול ${num(total)}`,
      on: { pointerdown: pick, pointermove: pick } }, cols);
    return h("figure", { class: "ak-chart" },
      h("figcaption", {}, h("b", {}, title), out), plot,
      h("div", { class: "ak-axis", dir: "ltr", "aria-hidden": "true" }, h("span", {}, dayLabel(days[0])), h("span", {}, "היום")),
      h("details", { class: "ak-table", "data-key": "t:" + title }, h("summary", {}, "טבלה"),
        h("table", {}, h("tbody", {}, days.map((d, i) => h("tr", {}, h("th", { scope: "row" }, dayLabel(d)), h("td", {}, num(values[i])))).reverse()))));
  }
  function rank({ title, rows, empty = "עוד אין מספיק נתונים.", note }) {
    const max = Math.max(1, ...rows.map((r) => r.n)), sum = rows.reduce((a, r) => a + r.n, 0);
    return h("figure", { class: "ak-chart" }, h("figcaption", {}, h("b", {}, title)),
      rows.length ? h("ol", { class: "ak-rank" }, rows.map((r) => h("li", {},
        h("span", { class: "ak-rank-l", dir: "auto" }, r.label),
        h("span", { class: "ak-rank-n" }, num(r.n), sum ? h("small", {}, ` · ${Math.round((r.n / sum) * 100)}%`) : null),
        h("i", { "aria-hidden": "true", style: { "--v": (r.n / max) * 100 + "%" } }))))
        : h("p", { class: "ak-empty" }, empty),
      note ? h("p", { class: "ak-note" }, note) : null);
  }
  const meter = ({ label, used, cap, warn = 0.8 }) => {
    const p = cap ? used / cap : 0, tone = p >= 1 ? "red" : p >= warn ? "yellow" : "";
    return h("div", { class: "ak-meter " + tone },
      h("div", {}, h("span", {}, label), h("b", {}, `${num(used)} מתוך ${num(cap)}`)),
      h("div", { class: "ak-track", role: "meter", "aria-label": label, "aria-valuemin": 0, "aria-valuemax": cap, "aria-valuenow": Math.min(used, cap) },
        h("i", { style: { "--v": Math.min(100, p * 100) + "%" } })),
      tone ? h("small", {}, p >= 1 ? "המכסה נגמרה להיום" : `נוצלו ${Math.round(p * 100)}%`) : null);
  };
  const toggle = ({ label, sub, on, change }) => {
    const b = h("button", { type: "button", id: "sw:" + label, role: "switch", "aria-checked": String(!!on), class: "ak-switch",
      on: { click: busy(() => change(b.getAttribute("aria-checked") !== "true")) } },
    h("span", {}, h("b", {}, label), sub ? h("small", {}, sub) : null), h("i", { "aria-hidden": "true" }));
    return b;
  };
  const select = ({ label, value, options, change }) => h("label", { class: "ak-select" }, h("span", {}, label),
    h("select", { id: "sel:" + label, on: { change: (e) => change(e.target.value) } },
      options.map(([v, t]) => h("option", { value: v, selected: v === value }, t))));
  const filters = ({ value, options, change, label }) => h("div", { class: "ak-filters", role: "group", "aria-label": label },
    options.map(([v, t]) => h("button", { type: "button", id: `flt:${label}:${v}`, "aria-pressed": String(v === value), on: { click: () => change(v) } }, t)));

  // ---- Quiet refresh: same place on the page, same cards open. ----
  // Focus goes back to the same control by id; if that control is gone (an
  // approved request), to the panel, never silently to the page top.
  function swap(root, ...nodes) {
    const y = scrollY, act = document.activeElement, inside = act && act !== root && root.contains(act);
    const key = inside && act.tagName === "SUMMARY" ? act.parentElement.dataset.key : null;
    const open = new Set([...root.querySelectorAll("details[open][data-key]")].map((d) => d.dataset.key));
    const focusId = inside ? act.id : "";
    root.replaceChildren(...nodes.flat(Infinity).filter(Boolean));
    root.querySelectorAll("details[data-key]").forEach((d) => { if (open.has(d.dataset.key)) d.open = true; });
    if (inside) {
      const f = (focusId && document.getElementById(focusId))
        || (key && [...root.querySelectorAll("details[data-key]")].find((d) => d.dataset.key === key)?.firstElementChild) || root;
      if (f === root) root.tabIndex = -1;
      f.focus({ preventScroll: true });
    }
    scrollTo({ top: y, behavior: "instant" });
  }
  function tabs(nav, list, onShow) {
    let current = null;
    const show = (id, focus = false) => {
      if (!list.some((t) => t.id === id)) id = list[0].id;
      const changed = current !== id; current = id;
      for (const t of list) {
        const on = t.id === id, b = t.button;
        b.setAttribute("aria-selected", String(on)); b.tabIndex = on ? 0 : -1;
        document.getElementById("p-" + t.id).hidden = !on;
        if (on && focus) b.focus();
      }
      if (changed) { try { history.replaceState(null, "", "#" + id); } catch {} scrollTo({ top: 0, behavior: "instant" }); onShow(id); }
    };
    for (const t of list) {
      t.count = h("em", { hidden: true });
      t.button = h("button", { type: "button", role: "tab", id: "t-" + t.id, "aria-controls": "p-" + t.id, on: { click: () => show(t.id) } },
        h("span", { class: "ak-tab-i", "aria-hidden": "true" }, t.icon), h("span", {}, t.label), t.count);
      nav.append(t.button);
    }
    // Swipe between tabs (RTL: swipe right = next). Tap always remains;
    // gestures starting on a control never switch tabs.
    for (const t of list) {
      const panel = document.getElementById("p-" + t.id);
      if (!panel) continue;
      let start = null;
      panel.addEventListener("pointerdown", (e) => {
        if (e.pointerType === "mouse") return;
        if (e.target.closest("button,input,select,textarea,a,summary,label")) return;
        start = { x: e.clientX, y: e.clientY, at: Date.now() };
      });
      panel.addEventListener("pointerup", (e) => {
        if (!start) return;
        const dx = e.clientX - start.x, dy = e.clientY - start.y, dt = Date.now() - start.at;
        start = null;
        if (Math.abs(dx) < 70 || Math.abs(dy) > 50 || dt > 800) return;
        const i = list.findIndex((x) => x.id === current);
        const step = dx > 0 ? 1 : -1; // admin is RTL
        show(list[(i + step + list.length) % list.length].id);
      });
      panel.addEventListener("pointercancel", () => { start = null; });
    }
    nav.addEventListener("keydown", (e) => {
      const step = e.key === "ArrowLeft" ? 1 : e.key === "ArrowRight" ? -1 : 0; // RTL order
      if (!step) return;
      e.preventDefault();
      const i = list.findIndex((t) => t.id === current);
      show(list[(i + step + list.length) % list.length].id, true);
    });
    addEventListener("hashchange", () => show(location.hash.slice(1)));
    return { show, get current() { return current; },
      badge: (id, n) => { const c = list.find((t) => t.id === id).count; c.hidden = !n; c.textContent = n ? num(n) : ""; } };
  }
  window.AK = { h, num, when, date, span, ago, count, confirm, ask, toast, busy, status, todo, tiles, badge, kv,
    card, section, panel, bars, rank, meter, toggle, select, filters, swap, tabs };
})();
