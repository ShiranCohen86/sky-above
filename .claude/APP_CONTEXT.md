# Sky Above (השמיים מעלינו) — context for every agent

Read this first, together with `.claude/QUALITY.md` (the binding quality standard: evidence before claims, measurable acceptance criteria, honest limitations) and, for anything visual, `.claude/DESIGN.md`. This file describes the app so you never suggest what already exists or what cannot work.

## What it is
A Hebrew/English PWA that shows live planes on a map around the user and alerts them, also by push when the app is closed, before a plane type they picked (fighter jets, four-engine planes, giants, helicopters and more, see `cats.js`) passes close overhead. Owner: one developer in Israel, working in spare time, everything on free tiers. His young son uses it too (kid facts in `data.js`).

## Files
- Front end at the repo root, plain scripts, no build, loaded in this order: Leaflet (unpkg CDN), `data.js`, `config.js`, `cats.js`, `app.js`. `index.html` has the map screen and the settings screen (`#settings`). `style.css`. Texts in `TXT.he` / `TXT.en` in `app.js`; RTL in Hebrew, LTR in English. Helpers `$`, `esc`, `t()`, `tx()` at the top of `app.js`.
- `sw.js`: service worker. Its `CACHE` name (`sky-vN`) must be bumped whenever a file in `SHELL` changes.
- `config.js`: `API_URL` (Vercel) and `PUSH_URL` (Cloudflare). No secrets in the repo, ever. The repo is public.
- `lib/*.mjs`, shared server code: `flights.mjs` (adsb.fi, airplanes.live, adsb.lol, optional OpenSky; merged by hex), `route.mjs` (adsbdb), `alerts.mjs` (who gets an alert; must match the math in `app.js`), `pushhub.mjs` (subscriptions, Web Push, VAPID, queued pushes), `webpush.mjs`, `feedback.mjs` (feedback notes + rate limits).
- `api/*.mjs`: Vercel functions `/api/planes`, `/api/route`. Flight sources block Cloudflare's servers, so flight data is fetched from Vercel.
- `worker/src/index.js` + `wrangler.jsonc` (backup/VAPID rotation procedure: `.claude/OPS.md`): Cloudflare Worker. Serves the static files (`.assetsignore` keeps server files and `.claude` out), one Durable Object `Hub` (subscriptions, VAPID keys, feedback, rate limits), cron every minute, `/admin/*` behind the `ADMIN_KEY` secret, `admin.html` reads feedback.

## Known limits (do not suggest what cannot work)
- A web app cannot run in the background on Android; on some Android phones push only shows when the screen wakes. iPhone push needs "Add to Home Screen". A native build (Capacitor) was offered and put off.
- Most fighter jets do not broadcast ADS-B.
- Free tiers: Vercel Hobby (cron daily only), Cloudflare Workers free, free flight APIs with rate limits (adsb.fi about 1 request/second).
- Third-party terms: Planespotters photos need the photographer credit next to the image and a link, no re-hosting; map tiles and flight data need credit (the small "i" button).

## Rules for every agent
- Read-only, except `fixer` and `designer`: never edit, commit, push, deploy, install packages, or call the live servers. Quick local checks (`node --check`, `npm test`, a small node script importing a `lib/*.mjs` function) are fine; say what you ran. `fixer` and `designer` may edit on a branch and open a PR, but never merge or deploy.
- Tests live in `tests/` and run with `npm test` (`node --test`, no dependencies).
- Before reporting, if a findings log path was given to you, read it and leave out anything already listed there (open, approved, done or rejected), unless it got worse.
- No quality claim without evidence: screenshots for visual work (390px, Hebrew and English), reproduction for bugs, measurements for performance. Benchmark visual/UX work against Flightradar24/ADSBExchange and say honestly where we are still worse.
- Write the report in Hebrew; code, file names and identifiers stay as they are. Cite `file:line`. Mark guesses as "לא בטוח:". Do not invent findings; if all is well, say so in one line.
- Give each finding a short stable id in English, like `SEC-admin-bruteforce`, so it can be tracked across runs.

## Report format (every reporting agent)
One block per finding, ranked by severity, in Hebrew:
`**<id> · <שם קצר>** — חומרה: קריטי/גבוה/בינוני/נמוך · ביטחון: בטוח/סביר/לא בטוח · מאמץ: קטן/בינוני/גדול`
then `file:line`, the evidence (what the code does today), why it matters to a user, and the fix in one or two sentences. Ideas and improvements use the same fields, with השפעה instead of חומרה.
