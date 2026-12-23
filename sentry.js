// Sentry trial, browser side: off unless the Worker says enabled.
// Events go through our Worker (no DSN, IP or UA reaches Sentry directly).
// No free message, location, tokens or user data; max 5 per session.
(function () {
  var sent = 0, seen = {}, on = false, until = 0, queue = [];
  function report(err) {
    if (!on) { if (queue.length < 5) queue.push(err); return; }
    if (Date.now() > until || sent >= 5) return;
    var name = String(err && err.name || "Error").replace(/[^A-Za-z0-9_.-]/g, "").slice(0, 60) || "Error";
    var frames = String(err && err.stack || "").split("\n").slice(1, 11).map(function (line) {
      var m = line.match(/([A-Za-z0-9_.-]+\.js):(\d+):(\d+)/);
      return m ? { filename: m[1], lineno: +m[2], colno: +m[3], in_app: true } : null;
    }).filter(Boolean).reverse();
    var sig = name + (frames[0] ? frames[0].filename + frames[0].lineno : "");
    if (seen[sig]) return; seen[sig] = 1; sent++;
    fetch("/api/sentry-event", { method: "POST", keepalive: true,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: name, frames: frames, release: String(window.APP_VERSION || "") }) }).catch(function () {});
  }
  window.addEventListener("error", function (e) { report(e.error || e.message); });
  window.addEventListener("unhandledrejection", function (e) { report(e.reason); });
  fetch("/api/sentry-config", { cache: "no-store" }).then(function (r) { return r.json(); }).then(function (c) {
    on = !!(c && c.enabled); until = Number(c && c.until) || 0;
    if (on) queue.splice(0).forEach(report); else queue.length = 0;
  }).catch(function () { queue.length = 0; });
})();
