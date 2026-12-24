// Microsoft Clarity trial, browser side: off unless the Worker says enabled.
// The third-party script is only fetched then; with no trial configured this
// file makes one same-origin config request and loads nothing external.
// No consent is collected in the app, so consent is denied (cookieless,
// no ad sharing) and sensitive areas are masked before Clarity starts.
(function () {
  if (/(^|\/)(admin|privacy)(\.html)?$/.test(location.pathname)) return;
  var MASK = "input,textarea,select,[contenteditable],#settings,#feedback-modal,#welcome,#alerts,#infobox,#sheet,#album-sheet,#alerts-sheet,#nearlist,#note";
  function mask(root) {
    if (root.nodeType !== 1) return;
    if (root.matches && root.matches(MASK)) root.setAttribute("data-clarity-mask", "true");
    if (root.querySelectorAll) root.querySelectorAll(MASK).forEach(function (el) { el.setAttribute("data-clarity-mask", "true"); });
  }
  fetch("/api/clarity-config", { cache: "no-store" }).then(function (r) { return r.json(); }).then(function (c) {
    var until = Number(c && c.until) || 0, now = Date.now();
    // Re-check on the client too: a stale or wrong config never starts it.
    if (!c || !c.enabled || !/^[A-Za-z0-9]{6,20}$/.test(String(c.id || ""))) return;
    if (!(now < until && until - now <= 7 * 86400000)) return;
    if (window.clarity) return;
    mask(document.documentElement);
    // Sheets built later by lazy code get the same masking.
    new MutationObserver(function (ms) { ms.forEach(function (m) { m.addedNodes.forEach(mask); }); })
      .observe(document.documentElement, { childList: true, subtree: true });
    window.clarity = function () { (window.clarity.q = window.clarity.q || []).push(arguments); };
    window.clarity("consentv2", { ad_Storage: "denied", analytics_Storage: "denied" });
    var s = document.createElement("script");
    s.async = true; s.src = "https://www.clarity.ms/tag/" + c.id;
    document.head.appendChild(s);
    // A page left open past the trial end must not keep recording: reload
    // once the trial ends (when hidden, so nobody is interrupted mid-use);
    // the fresh config then answers disabled and nothing loads.
    setTimeout(function () {
      if (document.hidden) location.reload();
      else document.addEventListener("visibilitychange", function () { if (document.hidden) location.reload(); });
    }, until - now);
  }).catch(function () {});
})();
