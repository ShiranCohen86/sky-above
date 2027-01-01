# השמיים מעלינו · Sky Above

התראה לפני שמטוס עובר מעליך · An alert before a plane passes over you.

Hebrew/English PWA that shows live planes overhead on a map and alerts you —
including by push when the app is closed — before the plane types you picked
(fighters, giants, wide-bodies, helicopters and more) pass close to you.

Production: https://sky-above.shiranc86.workers.dev

## Run locally

No build step. The app itself has no dependencies; the Cloudflare worker uses `@anthropic-ai/sdk` for the optional feedback check. Serve the repo root with any static server:

```sh
python3 -m http.server 8000
# open http://localhost:8000/?demo=1   (demo planes, no network data needed)
```

Flight data comes from the same Cloudflare Worker (`/api/*`, see `config.js`);
locally without the worker the app falls back to asking the flight sources
directly. Demo mode works fully offline except map tiles.

## Where the drawings come from

"Drawn from numbers" = calculated from proportions we chose (length, span, sweep), or written as coordinates, in `scripts/shapes.mjs`, in Claude Code on 1 Jan 2027. `scripts/icons.mjs` renders the files from them. This is a statement by the author and not proof of who drew something. A bell, a map or a magnifying glass looks alike in many icon sets; the numbers here are our own. The project has no license file, so its own drawings are not offered for reuse.

| Drawing | Made | By | Status |
|---|---|---|---|
| Five map silhouettes (`app.js`: jet, wide, fighter, prop, heli), the legend button and the settings gear and bell (`index.html`) | 1 Jan 2027 | Claude Code, for the owner | Drawn from numbers |
| `plane`, `chat`, `mute`, `eye` in `ui8.js` | 1 Jan 2027 | Claude Code, for the owner | Drawn from numbers. They replace drawings whose source was not documented |
| App icons, share picture and notification icons in `lib/logo-icons.mjs`; status bar icons `icons/b-*.png` | 1 Jan 2027 | `scripts/icons.mjs` | Rendered from the silhouettes. Text in Rubik (OFL) |
| `icons/n-*.png`, `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, `apple-touch-icon.png`, `og.png` in `icons/` | 17-19 Dec 2026 | Scripts by Claude | Old, not served: the Worker answers these addresses from `lib/logo-icons.mjs` |
| All other icons in `ui8.js`, `index.html`, `ideas.js`, `ideas2.js`, `ideas3.js`, the arrow and north mark in `pointer.js`, and the houses and hills in `now.js` | 1 Jan 2027 | Claude Code, for the owner | Drawn from numbers. They replace drawings from 18-31 Dec 2026 whose source was not documented |
| Charts, compass letters, moment pictures (`ideas3.js`, `ideas6.js`, `pointer.js`) and stars (`now.js`) | 19-31 Dec 2026 | Code in this repo | Circles, bars and text placed by a formula, not a drawing |
| Text signs and emoji (✕ ✓ › 🔔 ✈ and others) | | The fonts of the device | Characters, not drawings |
| The picture made for sharing (`more.js`) | | Code in this repo | Drawn on a canvas from the silhouettes and text |
| Map zoom and attribution in `vendor/leaflet.js` | | Leaflet | BSD-2-Clause, see `vendor/leaflet-LICENSE.txt` |

## Test and check

```sh
npm test            # static check + node --test (run `npm ci` first for the worker SDK)
npm run check       # element ids, shell cache hash, secret patterns, asset allowlist, version sync
npm run check:worker # offline Worker bundle/config check; real `wrangler deploy --dry-run` if wrangler is installed
npm run test:coverage # zero-dependency Node coverage over lib/ + scripts/ (client code is not counted there)
npm run branches    # branch/PR hygiene report only — never deletes anything
node scripts/bump-cache.mjs   # after changing any shell/lazy file: sets sw.js CACHE+VERSION from changelog.js
```

Version source of truth is `changelog.js` (`APP_VERSION` + current entry);
older entries live in `OLD_NEWS` in lazy `more.js` so the shell stays small.
`sw.js` `VERSION`/`CACHE` are generated, never hand-edited, and the current
version number is deliberately not pinned in docs — it drifts within a day.
Coverage note: many client tests are behavior tests (VM-booted code, browser
journeys), but some are source-text pins (version/CSP/allowlist contracts).
A source-text pin proves a string exists, not that a journey works; prefer
behavior tests for new coverage.

CI (`.github/workflows/ci.yml`) syntax-checks every JS/MJS file and runs the tests on each ready PR.

### CI and owner settings

Workflows: `ci.yml` (syntax, tests, offline worker bundle, 10-minute timeout), `pr-review-gate.yml`
(PR body must name an independent reviewer and the reviewed HEAD; `scripts/check-pr-body.mjs`),
`user-sim.yml` (5 devices on every ready PR, all 11 three times a week on main), `explorer.yml` (twice a week on main),
`live-check.yml` (production check once an hour, `scripts/live-check.mjs`). On a draft PR the jobs `simulate`, `test`
and `body` are skipped, and GitHub shows a skipped job as passed: a skipped run can also appear after a real one
on the same commit. Before merging, ignore the skipped runs: for each of the three, the newest other run on that commit
must be `success`. The light jobs run on `ubuntu-slim`.

Owner-only settings (GitHub / Cloudflare UI):
1. Ruleset on `main` with an empty bypass list (classic branch protection lets admins merge anyway unless bypassing
   is turned off): require the checks `simulate` (owner decision 2026-12-23: a failed user simulation blocks merging),
   `test` (CI) and `body` (Review gate). A required check must run on every PR, so `user-sim.yml` has no `paths`
   filter and commit messages can't use `[skip ci]`; don't require `explore` (not run on PRs) or `Workers Builds`
   (fails on PR branches).
2. Cloudflare → Workers → sky-above → Builds: turn off non-production branch builds (they always fail
   on PR branches and train everyone to ignore red checks).
3. Optional: install wrangler in CI (`npm i --no-save wrangler`) so `npm run check:worker` also runs
   the real `wrangler deploy --dry-run`.

Two browser agents (Playwright, mocked flight data, no live servers):
- `scripts/user-sim.mjs` — fixed scenarios on 11 devices × 2 personas (`user-sim.yml`; 5 of the devices on a PR). Screenshots are kept
  3 days, only for failed or manual runs.
- `scripts/explorer.mjs` — the explorer agent: every run draws a device, language, place, data mode
  (normal, empty, busy, emergency, slow, flaky, partial) and a different sequence of actions, then checks
  for JS errors, dead taps, windows that Escape/Back don't close, Back leaving the app, broken text,
  covered buttons and slow steps. It learns which actions find problems (`explorer-memory.json`, kept in
  the Actions cache). Replay a run: `node scripts/explorer.mjs --sessions=1 --seed=<seed>`.
  Runs on main twice a week (12 runs, report as an issue labelled `explorer`) or manually, not on PRs.

Usage data (`usage.js`, `lib/usage.mjs`): only with the user's consent, no location or lasting ID.
The personal usage card was removed in 2.59 (MKT-13): nothing is collected or shown, a stored card is deleted when its device opens the app, and the rest expire after 90 days (`lib/insights.mjs`).
Daily counts (`ug:` keys, 14 days) become a numbered report for the admin page and an admin push.

## Architecture

- Front end at the repo root, plain scripts, no build: `lang.js` (language/dir
  before first paint), Leaflet (unpkg CDN, SRI), `data.js`, `config.js`,
  `cats.js`, `changelog.js`, `app.js`, `style.css`, `sw.js`, `privacy.html`,
  `admin.html` + `admin.js`. Lazy files load after first paint or on demand
  (`more.js`, `extra.js`, `ideas.js`–`ideas6.js`, `usage.js`, `pointer.js`, `board.js`,
  `voice.js`, `cats2.js`); the SW precaches only the first lazy files and caches the rest
  after first use, so install does not download the whole lazy set.
- `lib/*.mjs` — shared server code: flight sources and merging
  (`flights.mjs`), route lookup (`route.mjs`, adsbdb), alert decision
  (`alerts.mjs`, must match `app.js`), push subscriptions/VAPID/queue
  (`pushhub.mjs`, `webpush.mjs`), feedback + admin lockout/audit
  (`feedback.mjs`), the source switch
  (`licensed.mjs`, values in `config.js`), CORS allowlist and rate limits.
- `lib/api.mjs` — the flight-data API (`/api/planes`, `/api/route`,
  `/api/track`, `/api/tlv`), served by the same Worker: per-IP rate limits,
  location-cell cache + Cache API so upstream sources are not flooded.
  `POST /api/tts` (`lib/tts.mjs`) is the Tower voice: one sentence per
  request to Azure Speech, cached by text+language; without the Azure
  secrets it answers 501 and the client falls back to the device voice
  with the same sentence split and squelch. Client side is lazy `voice.js`
  (Web Audio radio processing), preloaded when Tower voice is on.
  It speaks only sentences shaped like the app's announcements or short
  names (`lib/saytpl.mjs`, templates generated from the client by
  `node scripts/saytpl-gen.mjs --write`; a test fails when they drift).
- `worker/src/index.js` + `wrangler.jsonc` — Cloudflare Worker: static assets,
  the API above, one Durable Object (`Hub`) for subscriptions/VAPID/feedback,
  per-minute cron that reads the flight sources directly, `/admin/*` behind
  the `ADMIN_KEY` secret, `/health`.
- `api/*.mjs` + `vercel.json` + `legacy/sw-cleanup.js` — fallback egress only.
  **Not called while `PLANES_ONE` is `on` (since 2027-01-01): all planes come from
  FlyItalyADSB, in one shared pull, and push alerts do not depend on Vercel.
  The rest of this item describes the state with the switch off.**
  Measured live on 2026-12-19 (2.17.1): adsb.fi/adsb.lol block or rate-limit
  Cloudflare egress on most requests, so when both sources fail from the
  Worker it fetches planes through the old Vercel address (`PLANES_API` var).
  Only `api/planes.mjs` is left there; with the optional `PLANES_API_KEY`
  secret set on both sides it answers only the Worker.
  The client never calls it; the app itself redirects to the Worker, and
  `/sw.js` serves a cleanup worker for old PWAs. Delete all of this once the
  sources allow Cloudflare egress (an adsb.lol key may help) — until then
  deleting the Vercel project would kill push alerts.
  Push subscriptions are protected by a per-device registration token
  (only its hash is stored server-side).

## Deploy and rollback

Merging to `main` deploys two things: Cloudflare Workers Builds serves the
app, the flight-data API, push and cron, and Vercel deploys the fallback
egress (`api/*.mjs`, see `vercel.json`).
Cloudflare deploys only when the tests pass: `wrangler deploy` first runs
`scripts/deploy-gate.mjs` (`build.command` in `wrangler.jsonc`), which runs
`npm test`; when it fails nothing is uploaded and the live version stays. The
gate does not run the simulated users and does not cover Vercel: only the
required checks on `main` do (see "CI and owner settings"). Redeploying an
older version from the Cloudflare dashboard does not run it.
If a red test blocks an urgent fix, fix or revert the merge that broke the test;
the version that is live keeps running meanwhile. Version numbers are not pinned
in tests, so a hotfix that only bumps the version passes.

Rollback = roll forward: re-release the old code under a **higher** version
(for example 2.44.1 with 2.43.0's code). An open page reloads or shows the
update bar only when `APP_VERSION` goes up, so a plain revert that lowers the
version keeps running on every open phone until the app is closed. Reverting
the merge commit (or redeploying an older commit in the Cloudflare dashboard)
also brings back that version's server behavior, and keys that newer code
prunes (`grp:`, `pkd:`, `fbfix:`) stay without a pruner until the next
release. The service worker cache name is derived from shell content
(`scripts/bump-cache.mjs`), so either way the cache rolls with the code.
VAPID backup/rotation procedure: `.claude/OPS.md`.

Secrets live only in the Cloudflare Worker settings (`ADMIN_KEY`, optional
`ADSB_LOL_API_KEY`, `FLYITALYADSB_API_KEY`, `AZURE_SPEECH_KEY` + `AZURE_SPEECH_REGION`) — never in
this public repo.

Optional data-source key (Cloudflare Dashboard → Workers & Pages → `sky-above`
→ Settings → Variables and Secrets → add secret, then it applies on the next
deploy/request):
- **adsb.lol**: request a free API key at https://www.adsb.lol (doubles the daily quota
  from 500 to 1,000 requests/day) and set it as `ADSB_LOL_API_KEY`. Sent as `x-api-key`
  by the Worker only; it never reaches the client.
- **FlyItalyADSB**: set a free key as `FLYITALYADSB_API_KEY` in the Worker (and in Vercel
  for the fallback egress). Sent as `X-Api-Key` by the server only; without it the source
  is silently off. Free tier 30/min and 300K/month, radius in km; a global DO gate
  (20/min, 8,000/day, `FLYITALY_DAY` overrides the day cap) keeps direct+fallback
  attempts inside it. Credit in-app: Flight data: FlyItalyADSB (flyitalyadsb.com), CC BY-SA 4.0.

## Data sources, terms, attribution

Terms checked 2026-12-19 (airplanes.live closed its free API in Aug 2026 and was removed). All sources are free/non-commercial tier; adding
paid features or large scale requires re-checking each source's terms first.

| Source | Used for | Notes |
|---|---|---|
| [adsb.fi](https://adsb.fi), [adsb.lol](https://adsb.lol) | live ADS-B positions, **off since 2027-01-01** (`PLANES_ONE`) | free community feeds; credited in-app; ~1 req/s per source, cached per location cell |
| [FlyItalyADSB](https://flyitalyadsb.com) | live ADS-B positions, the only source since 2027-01-01 (keyed) | free 30/min, 300K/month; Flight data: FlyItalyADSB (flyitalyadsb.com), CC BY-SA 4.0; off without `FLYITALYADSB_API_KEY` |
| [adsbdb](https://www.adsbdb.com) | flight route (from/to) | free API |
| [Planespotters](https://www.planespotters.net) | plane photos | hotlinked in the plane card and the quiz only, photographer credit + link to the photo page, never re-hosted, saved to a file or put in a notification |
| [Open-Meteo](https://open-meteo.com) | current clouds/visibility/rain via `/api/weather` (location rounded to ~1 km, cached 15 min, silent `{ok:false}` on failure); hourly wind, 250 hPa temperature/humidity direct from device (contrails, quiet night, best hour) | CC BY 4.0, free non-commercial, no key |
| [CelesTrak](https://celestrak.org) | space station orbit (TLE), via `/api/iss`; only the cron asks: at most one request every 2 h for the whole system, and it stops after any answer other than 200/500/503 until the admin restarts it (`lib/tle.mjs`). The last good orbit is kept in the Durable Object (shown with its age, up to 30 days) | public orbital data |
| [satellite.js](https://github.com/shashwatak/satellite-js) 5.0.0 | space station pass math, vendored as `sat.js` | MIT, license header kept in the file |
| [CARTO](https://carto.com/basemaps) | fallback for the terrain, street and dark maps when Esri static tiles fail | needs a free key (`CARTO_API_KEY`, Worker secret); without it CARTO is never contacted. A monthly guard (`lib/tilequota.mjs`, `tiles.js`) estimates usage from anonymous counts, warns at 50, 70 and 85%, and stops the provider at 95% (`CARTO_TILES_MONTH`, default 1,000,000) |
| [Esri](https://www.esri.com) | map tiles | attribution shown on the map at all times; every source and licence is listed in `sources.html` (`sources.js`) |

Data is incomplete: planes without a transponder, or broadcasting without
position, do not appear. **Not for navigation or flight safety.**

Privacy: with notifications on, the push server stores only the exact last
location (one point, overwritten on each sync, no history) plus alert settings
and coarse request metadata (device/browser, city/country/ISP from Cloudflare,
no IP, no fingerprinting) for up to 45 days after the last update; the admin
can see subscribers on a password-protected admin screen. Feedback is kept up
to 180 days. Full text in `privacy.html`; delete-my-data is in Settings.

## License

No license has been chosen yet — all rights reserved by the owner until one is.
Third-party data and tiles remain under their own terms above.

## Server secrets (Cloudflare)

- `ADMIN_KEY`: password for the admin page.
- `ANTHROPIC_API_KEY` (optional): lets Claude sort new feedback and tell the admin which notes need a fix. Without it the admin still gets every note.
- `CALL_BUDGET`, `SOURCE_DAILY` (optional): raise the per-call and daily source-fetch limits on a paid plan.
- `ADSB_LOL_API_KEY`, `FLYITALYADSB_API_KEY` (optional secrets): see the source keys above.
- `AZURE_SPEECH_KEY` + `AZURE_SPEECH_REGION` (optional secrets): Azure Speech
  for the real Tower radio voice (`he-IL-AvriNeural` /
  `en-US-ChristopherNeural`). **Use the Free F0 tier only — never S0 /
  pay-as-you-go.** `/api/tts` is a public proxy with a global per-minute and per-day
  char budget kept in the Durable Object, plus per-IP budgets in isolate
  memory; it is not a persistent billing guard; on F0 the worst case is the free quota running out and Tower
  falling back to the device voice, never a bill. Create a Speech resource
  on F0 in the Azure portal, copy KEY 1 and the region (e.g. `westeurope`)
  into the Worker's Variables and Secrets. Without them Tower uses the
  device voice with squelch.

The admin page has a "backup" button that downloads the push keys and subscriptions; keep that file somewhere private.
