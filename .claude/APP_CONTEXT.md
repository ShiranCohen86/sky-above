# Sky Above (השמיים מעלינו) — context for every agent

Read this first, together with `.claude/QUALITY.md` (the binding quality standard: evidence before claims, measurable acceptance criteria, honest limitations) and, for anything visual, `.claude/DESIGN.md`. This file describes the app so you never suggest what already exists or what cannot work.

## What it is
A Hebrew/English PWA that shows live planes on a map around the user and alerts them, also by push when the app is closed, before a plane type they picked (fighter jets, four-engine planes, giants, helicopters and more, see `cats.js`) passes close overhead. Owner: one developer in Israel, working in spare time, everything on free tiers. His young son uses it too (kid facts in `data.js`).

## Files
- Front end at the repo root, plain scripts, no build, loaded in this order: `lang.js` (language/dir before first paint), Leaflet (unpkg CDN, SRI), `data.js`, `config.js`, `cats.js`, `changelog.js` (version + what's new), `app.js`. `index.html` has the map screen and the settings screen (`#settings`). `style.css`, `privacy.html`, `admin.html`+`admin.js`. CSP in `_headers`. Texts in `TXT.he` / `TXT.en` in `app.js`; RTL in Hebrew, LTR in English. Default language for a new user is English regardless of device language; a saved choice is kept, and existing settings without a saved language keep the old device-based behavior. Airline names, aircraft models/manufacturers and professional terms (callsign, Registration, FL, squawk, ADS-B) always stay in English, including in Hebrew UI and push alerts (`AIRLINES_EN` in `data.js` is the only airline map). Helpers `$`, `esc`, `t()`, `tx()` at the top of `app.js`.
- `sw.js`: service worker. Its `CACHE` name is the content hash of the shell files: after changing any shell file run `node scripts/bump-cache.mjs` (CI/tests verify via `npm run check`).
- Updates: the canonical origin is `sky-above.shiranc86.workers.dev`; Vercel serves only `/api/*` (a PWA installed from the Vercel origin once stayed on an old version because Vercel deploys were rate-limited — 2026-12-18). The app registers the SW first thing in `app.js` (`updateViaCache:"none"`), checks `changelog.js` (no-store) immediately on entry, on foreground/pageshow/focus/online and every 5 minutes, and auto-reloads once per version (2-minute loop guard) when no sheet/modal is open. Cloudflare 307-redirects `/index.html` and `/privacy.html`, so the SW stores/serves only de-redirected copies (`clean()` in `sw.js`); a cached redirected response served to a navigation fails with ERR_FAILED.
- `config.js`: `API_URL` (Vercel) and `PUSH_URL` (Cloudflare). No secrets in the repo, ever. The repo is public.
- `lib/*.mjs`, shared server code: `flights.mjs` (adsb.fi, adsb.lol, optional OpenSky; merged by hex), `route.mjs` (adsbdb), `alerts.mjs` (who gets an alert; must match the math in `app.js`), `pushhub.mjs` (subscriptions, Web Push, VAPID, queued pushes), `webpush.mjs`, `feedback.mjs` (feedback notes, admin lockout + audit log), `photo.mjs` (Planespotters, host allowlist), `track.mjs` (OpenSky trail history), `cors.mjs`/`ratelimit.mjs`. Push subscriptions carry a per-device registration token (hash only server-side).
- `api/*.mjs`: Vercel functions `/api/planes`, `/api/route`, `/api/track`. Flight sources block Cloudflare's servers, so flight data is fetched from Vercel.
- `worker/src/index.js` + `wrangler.jsonc` (backup/VAPID rotation procedure: `.claude/OPS.md`): Cloudflare Worker. Serves the static files (`.assetsignore` keeps server files and `.claude` out), one Durable Object `Hub` (subscriptions, VAPID keys, feedback, rate limits), cron every minute, `/admin/*` behind the `ADMIN_KEY` secret with audit log, `/health`, `admin.html` reads feedback. Run/test/deploy/rollback and source terms: `README.md`.

## Known limits (do not suggest what cannot work)
- A web app cannot run in the background on Android; on some Android phones push only shows when the screen wakes. iPhone push needs "Add to Home Screen". A native build (Capacitor) was offered and put off.
- Most fighter jets do not broadcast ADS-B.
- Free tiers: Vercel Hobby (cron daily only), Cloudflare Workers free, free flight APIs with rate limits (adsb.fi about 1 request/second).
- Third-party terms: Planespotters photos need the photographer credit next to the image and a link, no re-hosting; map tiles and flight data need credit (the small "i" button).

## Agent roster (9, one owner per domain)
- `alert-data-specialist` — alert logic and flight-data quality. `code-reviewer` — diff review. `company-audit` — full company audit plus improvements/features modes. `designer` — implements visual design. `fixer` — implements one reproduced fix. `qa-tester` — QA plus simulated users/devices. `reliability-ops` — reliability/ops plus performance. `security-auditor` — security/privacy. `ui-ux-reviewer` — UX plus accessibility/i18n.
- Former overlapping agents were merged into these owners; do not recreate them or report the same finding twice. Familiar commands (`/improve`, `/ideas`, `/a11y`, `/perf`, `/users`) are aliases into the merged owners; `/alerts` runs the alert/data specialist.

## Rules for every agent
- Read-only, except `fixer` and `designer`: never edit, commit, push, deploy, install packages, or call the live servers (exception: the mandatory live data-source health check defined in the source-owning agents, for those agents only). Quick local checks (`node --check`, `npm test`, a small node script importing a `lib/*.mjs` function) are fine; say what you ran. `fixer` and `designer` may edit on a branch and open a PR, but never merge or deploy.
- Tests live in `tests/` and run with `npm test` (`node --test`, no dependencies).
- Pre-merge agent review (owner rule, 2026-12-19): every code change (app/server code, tests, CI/workflows, content, `.claude/` agent instructions; pure documentation exempt, owner-approved exception documented in the PR) is reviewed before merge by the relevant agent for each listed domain it touches, never the author — alerts/flight data: `alert-data-specialist`; UI/QA: `qa-tester`; UX/accessibility/i18n: `ui-ux-reviewer`; security/privacy: `security-auditor`; server/push/cron/deploy/performance: `reliability-ops`; general/cross-domain: `code-reviewer` in addition. Self-review, tests and CI are not a substitute. The merger runs the review and documents it in the PR body (reviewer agent, reviewed commit, what was checked, findings and outcome, what was not checked); a material commit after review needs re-review or reviewer approval of the delta; an open critical/high finding blocks merge. Full rule: `.claude/QUALITY.md`.
- Before reporting, if a findings log path was given to you, read it and leave out anything already listed there (open, approved, done or rejected), unless it got worse.
- No quality claim without evidence: screenshots for visual work (390px, Hebrew and English), reproduction for bugs, measurements for performance. Benchmark visual/UX work against Flightradar24/ADSBExchange and say honestly where we are still worse.
- Write the report in Hebrew; code, file names and identifiers stay as they are. Cite `file:line`. Mark guesses as "לא בטוח:". Do not invent findings; if all is well, say so in one line.
- Give each finding a short stable id in English, like `SEC-admin-bruteforce`, so it can be tracked across runs.

## Report format (every reporting agent)
One block per finding, ranked by severity, in Hebrew:
`**<id> · <שם קצר>** — חומרה: קריטי/גבוה/בינוני/נמוך · ביטחון: בטוח/סביר/לא בטוח · מאמץ: קטן/בינוני/גדול`
then `file:line`, the evidence (what the code does today), why it matters to a user, and the fix in one or two sentences. Ideas and improvements use the same fields, with השפעה instead of חומרה.
