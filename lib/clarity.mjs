// Microsoft Clarity trial (Sky Above only): off unless the owner sets a
// project id AND a trial end date in Cloudflare. No id in code, ever.
// Fail-closed like Sentry: a valid end date is required, at most 7 days
// ahead, so a forgotten trial turns itself off instead of recording forever.
export function clarityId(env) {
  const id = typeof env?.CLARITY_ID === "string" ? env.CLARITY_ID.trim() : "";
  return /^[A-Za-z0-9]{6,20}$/.test(id) ? id : null;
}
export function clarityOn(env, now = Date.now()) {
  if (!clarityId(env)) return false;
  const until = Date.parse(env?.CLARITY_UNTIL || "");
  return Number.isFinite(until) && now < until && until - now <= 7 * 86400000;
}
// The id is public once enabled (it ships to every browser), but it is
// only handed out while the trial is on: off, expired or misconfigured
// answers carry no id and no end date.
export function clarityConfig(env, now = Date.now()) {
  return clarityOn(env, now)
    ? { enabled: true, id: clarityId(env), until: Date.parse(env.CLARITY_UNTIL) }
    : { enabled: false, until: 0 };
}
