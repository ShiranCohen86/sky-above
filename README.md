# השמיים מעלינו · Sky Above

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

Flight data comes from the Vercel API in `config.js`; push needs the
Cloudflare Worker. Demo mode works fully offline except map tiles.

## Test and check

```sh
npm test        # node --test (run `npm ci` first for the worker SDK)
npm run check   # static checks: element ids, shell cache hash, secret patterns, asset allowlist
node scripts/bump-cache.mjs   # after changing any shell file: sets sw.js CACHE from content hash
```

CI (`.github/workflows/ci.yml`) syntax-checks every JS/MJS file and runs the tests on each PR.

## Architecture

- Front end at the repo root, plain scripts, no build: `lang.js` (language/dir
  before first paint), Leaflet (unpkg CDN, SRI), `data.js`, `config.js`,
  `cats.js`, `changelog.js`, `app.js`, `style.css`, `sw.js`, `privacy.html`,
  `admin.html` + `admin.js`.
- `lib/*.mjs` — shared server code: flight sources and merging
  (`flights.mjs`), route lookup (`route.mjs`, adsbdb), alert decision
  (`alerts.mjs`, must match `app.js`), push subscriptions/VAPID/queue
  (`pushhub.mjs`, `webpush.mjs`), feedback + admin lockout/audit
  (`feedback.mjs`), photo lookup (`photo.mjs`), OpenSky trail history
  (`track.mjs`), CORS allowlist and rate limits.
- `api/*.mjs` — Vercel functions `/api/planes`, `/api/route`, `/api/track`.
  Flight sources block Cloudflare's servers, so flight data is fetched from Vercel.
- `worker/src/index.js` + `wrangler.jsonc` — Cloudflare Worker: static assets,
  one Durable Object (`Hub`) for subscriptions/VAPID/feedback/rate limits,
  per-minute cron, `/admin/*` behind the `ADMIN_KEY` secret, `/health`.
  Push subscriptions are protected by a per-device registration token
  (only its hash is stored server-side).

## Deploy and rollback

Merging to `main` deploys: Cloudflare Workers Builds serves the app/push/cron,
Vercel serves the flight APIs. Both deploy from this repo.
Rollback = revert the merge commit on `main` (or redeploy a previous commit in
the Cloudflare/Vercel dashboards). The service worker cache name is derived
from shell content (`scripts/bump-cache.mjs`), so a rollback also rolls the cache.
VAPID backup/rotation procedure: `.claude/OPS.md`.

Secrets live only in Cloudflare/Vercel settings (`ADMIN_KEY`, optional
`OPENSKY_CLIENT_ID`/`OPENSKY_CLIENT_SECRET`, optional `ADSB_LOL_API_KEY`) — never in this public repo.

Optional data-source keys (Vercel → project → Settings → Environment Variables, then redeploy):
- **adsb.lol**: request a free API key at https://www.adsb.lol (doubles the daily quota
  from 500 to 1,000 requests/day) and set it as `ADSB_LOL_API_KEY`. Sent as `x-api-key`.
- **OpenSky**: register free at https://opensky-network.org, create an OAuth client in
  your account, and set `OPENSKY_CLIENT_ID` + `OPENSKY_CLIENT_SECRET` (4,000 credits/day).

## Data sources, terms, attribution

Terms checked 2026-12-19 (airplanes.live closed its free API in Aug 2026 and was removed). All sources are free/non-commercial tier; adding
paid features or large scale requires re-checking each source's terms first.

| Source | Used for | Notes |
|---|---|---|
| [adsb.fi](https://adsb.fi), [adsb.lol](https://adsb.lol) | live ADS-B positions | free community feeds; credited in-app; ~1 req/s per source, cached per location cell |
| [OpenSky Network](https://opensky-network.org) | optional extra positions + trail history | non-commercial use; sparse experimental tracks |
| [adsbdb](https://www.adsbdb.com) | flight route (from/to) | free API |
| [Planespotters](https://www.planespotters.net) | plane photos | hotlinked, photographer credit + link shown, never re-hosted |
| [Esri](https://www.esri.com) / [OpenStreetMap](https://www.openstreetmap.org/copyright) / [OpenTopoMap](https://opentopomap.org) | map tiles | full attribution shown on the map at all times |

Data is incomplete: planes without a transponder, or broadcasting without
position, do not appear. **Not for navigation or flight safety.**

Privacy: exact location stays on the device; the push server stores a location
rounded to ~100 m for up to 45 days after the last update; feedback is kept up
to 180 days. Full text in `privacy.html`; delete-my-data is in Settings.

## License

No license has been chosen yet — all rights reserved by the owner until one is.
Third-party data and tiles remain under their own terms above.

## Server secrets (Cloudflare)

- `ADMIN_KEY`: password for the admin page.
- `ANTHROPIC_API_KEY` (optional): lets Claude sort new feedback and tell the admin which notes need a fix. Without it the admin still gets every note.
- `CALL_BUDGET`, `VERCEL_DAILY` (optional): raise the per-call and daily limits on a paid plan.

The admin page has a "backup" button that downloads the push keys and subscriptions; keep that file somewhere private.
