// Sentry trial (Sky Above only): off unless a DSN is set in Cloudflare.
// Strict scrubbing: no exact location, tokens, keys, passwords or user data
// ever leave in an event. No breadcrumbs, no user, no request body/headers.
export function scrubText(s) {
  return String(s ?? "")
    .replace(/https?:\/\/[^\s"')]+/gi, u => { try { const x = new URL(u); return x.origin + x.pathname; } catch { return "[url]"; } })
    .replace(/\b(lat|lon|lng|latitude|longitude|token|key|password|secret|authorization|endpoint)\s*[:=]\s*[^\s,;]+/gi, "$1=[redacted]")
    .replace(/\bBearer\s+[A-Za-z0-9._~+/-]+=*/gi, "Bearer [redacted]")
    .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, "[email]")
    .replace(/-?\d{1,3}\.\d{4,}\s*,\s*-?\d{1,3}\.\d{4,}/g, "[location]")
    .replace(/\b[A-Za-z0-9_-]{32,}\b/g, "[redacted]")
    .slice(0, 300);
}
export function parseDsn(dsn) {
  try {
    const u = new URL(String(dsn || ""));
    const project = u.pathname.replace(/\//g, "");
    if (!/^[0-9a-f]{16,64}$/i.test(u.username) || u.password || u.port || !/^\d+$/.test(project) || !/^o\d+\.ingest(\.(us|de))?\.sentry\.io$/.test(u.hostname)) return null;
    return { key: u.username, host: u.hostname, project };
  } catch { return null; }
}
export function sentryOn(env, now = Date.now()) {
  if (!parseDsn(env?.SENTRY_DSN)) return false;
  const until = Date.parse(env?.SENTRY_UNTIL || "");
  // fail-closed trial: a valid end date is required, at most 7 days ahead
  return Number.isFinite(until) && now <= until && until - now <= 7 * 86400000;
}
function frames(stack) {
  return String(stack || "").split("\n").slice(1, 11).map(line => {
    const m = line.match(/([A-Za-z0-9_.-]+\.(?:js|mjs)):(\d+):(\d+)/);
    return m ? { filename: m[1], lineno: +m[2], colno: +m[3], in_app: true } : null;
  }).filter(Boolean).reverse();
}
export function buildEvent(err, { platform = "worker", release = "", path = "" } = {}) {
  const name = scrubText(err?.name || "Error").slice(0, 60) || "Error";
  return {
    event_id: crypto.randomUUID().replace(/-/g, ""),
    timestamp: new Date().toISOString(), platform: "javascript", level: "error",
    logger: "sky-above", release: scrubText(release).slice(0, 40) || undefined,
    tags: { surface: platform, path: /^\/[a-z0-9/_-]*$/i.test(String(path).split("?")[0]) ? String(path).split("?")[0].slice(0, 80) : "/" },
    exception: { values: [{ type: name, value: "scrubbed", stacktrace: { frames: frames(err?.stack) } }] },
  };
}
// Returns {sent, code}: code is Sentry's HTTP status (0 = network/off).
// Never throws and never exposes the DSN; callers must not claim delivery
// on anything but sent:true.
export async function captureSentry(env, err, opts = {}, fetchFn = fetch) {
  if (!sentryOn(env)) return { sent: false, code: 0 };
  const d = parseDsn(env.SENTRY_DSN), ev = buildEvent(err, opts);
  const payload = JSON.stringify(ev);
  const body = [JSON.stringify({ event_id: ev.event_id, sent_at: ev.timestamp, dsn: env.SENTRY_DSN }),
    JSON.stringify({ type: "event", length: new TextEncoder().encode(payload).length }), payload].join("\n");
  try {
    const r = await fetchFn(`https://${d.host}/api/${d.project}/envelope/`, {
      method: "POST", body, signal: AbortSignal.timeout(3000),
      headers: { "Content-Type": "application/x-sentry-envelope",
        "X-Sentry-Auth": `Sentry sentry_version=7, sentry_client=sky-above/1, sentry_key=${d.key}` },
    });
    return { sent: !!r.ok, code: r.status || 0, eventId: ev.event_id, project: d.project, host: d.host };
  } catch { return { sent: false, code: 0 }; }
}
// Browser events arrive scrubbed (name + frames only); re-validate here.
// Separate counters: a burst of browser errors never silences server errors.
// Each starts over after a day, so a fault that is still there is reported
// again. Per isolate, in memory: a new isolate starts from zero.
export const SENT_MAX = 60, SENT_RESET_MS = 86400000, SENT_RETRY_MS = 50000;
const counter = () => ({ n: 0, seen: new Set(), at: 0 });
const browserSent = counter(), workerSent = counter(), inFlight = new Set();
const today = (c, now) => { if (now - c.at >= SENT_RESET_MS) { c.n = 0; c.seen.clear(); c.at = now; } return c; };
export async function captureBrowser(env, body, fetchFn = fetch) {
  if (!sentryOn(env)) return { sent: false, code: 0, off: true };
  const c = today(browserSent, Date.now());
  if (c.n >= SENT_MAX) return { sent: false, code: 0, capped: true };
  const name = String(body?.name || "Error").replace(/[^A-Za-z0-9_.-]/g, "").slice(0, 60) || "Error";
  const frames = (Array.isArray(body?.frames) ? body.frames : []).slice(0, 10).map(f =>
    /^[A-Za-z0-9_.-]+\.js$/.test(f?.filename || "") ? { filename: f.filename, lineno: Math.min(99999, +f.lineno || 0), colno: Math.min(9999, +f.colno || 0), in_app: true } : null).filter(Boolean);
  const sig = name + (frames[0]?.filename || "") + (frames[0]?.lineno || "");
  if (c.seen.has(sig) || inFlight.has(sig)) return { sent: false, code: 0, deduped: true };
  inFlight.add(sig); c.n++;
  const err = new Error("scrubbed"); err.name = name;
  err.stack = "Error\n" + frames.slice().reverse().map(f => ` at ${f.filename}:${f.lineno}:${f.colno}`).join("\n");
  try {
    const res = await captureSentry(env, err, { platform: "browser", release: String(body?.release || "").slice(0, 20), path: "/" }, fetchFn);
    if (res.sent) c.seen.add(sig); else c.n = Math.max(0, c.n - 1); // failure may retry, not deduped or capped away
    return res;
  } finally { inFlight.delete(sig); }
}
// Worker errors (requests and the scheduled run): same cap and dedupe. A
// failed delivery is given back, and tried again after a short pause (shorter
// than the minute between scheduled runs).
export async function captureWorker(env, err, opts = {}, fetchFn = fetch, now = Date.now()) {
  if (!sentryOn(env)) return { sent: false, code: 0, off: true };
  const c = today(workerSent, now), sig = (opts.path === "/scheduled" ? "s:" : "w:") + (err?.name || "Error");
  if (c.seen.has(sig) || now - (c.failAt || -Infinity) < SENT_RETRY_MS) return { sent: false, code: 0, deduped: true };
  if (c.n >= SENT_MAX) return { sent: false, code: 0, capped: true };
  c.seen.add(sig); c.n++;
  const res = await captureSentry(env, err, opts, fetchFn);
  if (res.sent) c.failAt = 0;
  else { c.failAt = now; c.seen.delete(sig); c.n = Math.max(0, c.n - 1); }
  return res;
}

// Safe diagnostics: project id + ingest host are public in any DSN;
// the key never leaves. Lets the owner confirm the DSN points at the
// dashboard project being checked (a 200 to the wrong project is silent).
export function sentryDiag(env) { const d = parseDsn(env?.SENTRY_DSN); return d ? { project: d.project, host: d.host } : null; }
