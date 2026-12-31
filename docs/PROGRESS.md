# Progress and handoff

## Goal
Portfolio project for a full-stack role (Node/Express, Postgres/Knex, REST, deployed).
covers Next.js + TypeScript + AI orchestration. Owner plans to read and re-implement later parts to own the code.

## Decisions
- Monorepo: `web/` (React/Vite, existing) + `api/` (Express 5 + TypeScript + Knex + Postgres).
- Data: Geoapify Places (OSM). Storing is allowed with attribution. Do NOT cache Mapbox search results (terms forbid it).
- Cache-aside by 0.05° tile, nearest-first, per-request cap, request coalescing, TTL 30 days.
- Browse without login; auth only for wishlist.
- Old RapidAPI Travel Advisor v1 is retired and v2 has no coordinates, so it is dropped.

## Done (layer 1)
- api skeleton, config validation, migrations (`places`, `fetched_tiles`, composite index), tile math, Geoapify client,
  Knex repo, places service, `/health`, `/api/places`, error handling, rate limit, request ids.
- 25 tests (21 unit, 4 Postgres integration). `EXPLAIN ANALYZE` evidence in `api/README.md`.
- Real Geoapify calls verified locally. Restaurant, hotel, and attraction requests returned valid
  results; progressive tile fetching and PostgreSQL caching were confirmed across requests.

## Done (layer 2)
- Firebase ID token verification via `jose` + Google JWKS (needs only FIREBASE_PROJECT_ID), `requireAuth` middleware,
  `wishlist` migration (composite PK, FK to places, index), repo, routes (GET /api/wishlist, GET /api/wishlist/ids,
  PUT/DELETE /api/wishlist/:placeId). User id always comes from the verified token, never from the client.
- 41 tests pass (33 unit + 8 against real Postgres), including negative auth cases (expired, wrong audience/issuer/key).

## Done (layer 3)
- Web now talks only to the API. Removed Firestore, RapidAPI/Tripadvisor code, demo data, `firestore.rules`.
- `services/apiClient.js` (ApiError, friendly 429/network messages), `placesApi` (map bounds -> API query, oversized
  viewports shrunk to the API's 0.5 degree cap), `wishlistApi` (bearer token from `AuthContext.getToken()`).
- Browsing is public (`/explore`); only `/wishlist` is behind `RequireAuth`. Logged-out users get Log in / Sign up in the
  header, and tapping a heart sends them to login and back.
- Wishlist: TanStack Query with an optimistic ids list (instant heart, rollback on error), items list refetched after changes.
- Pins and cards are synced (select either, the other highlights and scrolls). Pins/cards use per-type colour + icon since
  the data has no photos or ratings. Rating filter and sort were removed (no ratings in Geoapify data).
- Partial results from the API (`tilesFailed` / `tilesPending`) show an info notice; header count shows `meta.total`.
- Attribution footer (OpenStreetMap contributors + Geoapify) on Explore and Wishlist.
- Web: lint clean, 24 tests pass, build OK. - Web lint, 24 tests, and production build passed. Browser tested locally against the running API;
Explore rendered successfully with Mapbox and Firebase configured.

## Phase 0 progress

### P0-1 — Auto-continue pending tiles
- [x] Added bounded client-side continuation for pending tile responses (500 ms delay, maximum five continuation rounds).
- [x] Continuation stops on errors, completed results, query changes, and hidden tabs.
- [x] Explore displays an inline loading notice and progress indicator while continuation is active.
- [x] API tests, frontend tests, lint, build, and manual continuation verification passed; committed and pushed on `Consolidation`.

### P0-2 — Distance ordering and Load more
- [x] API accepts paired optional centre coordinates and defaults to the bounding-box centre.
- [x] Results order by approximate distance, then quality descending, name, and id.
- [x] Web appends 200-result pages through Load more; automatic pending-tile continuation remains separate.
- [x] API/web tests, lint, builds, and manual verification passed; committed and pushed on `Consolidation`.

## Next layers
4. Deploy: `render.yaml` (API), Neon (DB), Vercel (web), env/CORS, README screenshots + live link, CI green.
5. Later: user ratings, insights page (SQL aggregates + Recharts + paginated table), TypeScript for web, stale-tile refresh job.

## Open items for the owner
- Create Geoapify key, Neon (or Render) Postgres, Firebase project already exists.
- Revoke old exposed RapidAPI/Mapbox/Auth0 credentials. Investigate the legacy Firestore Wishlist
collection and its contents before deciding whether to migrate, preserve, or delete it.

### P0-3 — Tile hygiene
- [x] Empty tiles become stale after 24 hours; truncated tiles retain their shorter TTL.
- [x] Added `fetched_tiles.category_version` migration and `CATEGORY_VERSION = 1`; older-version tiles refresh on browse.
- [x] API unit tests and PostgreSQL integration tests passed (13/13); API typecheck/build passed.
- [x] Web tests, lint, and build passed.
- [x] Manually verified empty-tile caching, 24-hour expiry, category-version invalidation, and desktop/360px mobile layouts.
- [x] Committed and pushed to `Consolidation`.
- Scope excludes Geoapify category changes; category expansion is deferred until after P0-7.


### P0-4 — Credit and rate safety
- [x] Geoapify HTTP request starts are spaced by at least 200 ms per API process.
- [x] Optional `GEOAPIFY_DAILY_BUDGET` caps provider HTTP requests per process per UTC day; `0` disables the cap.
- [x] Provider request count and pause/rate-limit status are logged per places request.
- [x] HTTP 429 stops further tile dispatches for the current places request; cached results remain available.
- [x] API returns `meta.providerPaused`; Explore displays “Showing saved places only” and stops automatic continuation.
- [ ] API/web tests, typechecks, lint, builds, and manual checks pending.
- Note: limiter and budget are in-memory per process; restarts reset the daily count and multiple API instances do not share a global limit.
