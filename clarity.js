// Clarity trial: off unless Worker enables; consent denied, sensitive areas masked.
(function () {
  if (/(^|\/)(admin|privacy|terms)(\.html)?$/.test(location.pathname)) return;
  // A shared link can carry a group join code or a followed flight in the
  // URL, stripped only when lazy code loads. Recording must not race that:
  // such a session is simply not recorded.
  if (/[?&](group|f)=/.test(location.search || "")) return;
  // Every area that can show personal content: fields, settings/feedback/welcome,
  // alerts and saved places, Discover/collection, search, kids, the TLV board,
  // any dialog, and the map itself (it shows the user's area). MUSE-19/20.
  var MASK = "input,textarea,select,[contenteditable],#settings,#feedback-modal,#welcome,#alerts,#alerts-sheet,#nearlist,#note,#infobox,#sheet,#album-sheet,#discover,#search-panel,#kids-panel,.kid,.tlvboard,.modal-backdrop,[role=dialog],#whatsnew,#now,#map,#status,#count,#i2-pkbar,.nomap,#u8-chips,#inactive";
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
    // Hard stop at the trial end, even on a visible page: reload so the
    // fresh config answers disabled and recording cannot continue past
    // the promised end. One reload at a known end time beats recording
    // past it. (MUSE-19)
    setTimeout(function () { location.reload(); }, until - now);
    // Sleep/throttle can delay the timer past the end: re-check on wake.
    var wake = function () { if (Date.now() >= until) location.reload(); };
    document.addEventListener("visibilitychange", wake); addEventListener("pageshow", wake);
  }).catch(function () {});
})();
