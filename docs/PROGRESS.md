# Progress and handoff

## Goal
Portfolio project for a full-stack role (Node/Express, Postgres/Knex, REST, deployed). Companion project cpa-copilot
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
- NOT yet verified: real Geoapify calls (sandbox had no network). First real call is the true test.

## Done (layer 2)
- Firebase ID token verification via `jose` + Google JWKS (needs only FIREBASE_PROJECT_ID), `requireAuth` middleware,
  `wishlist` migration (composite PK, FK to places, index), repo, routes (GET /api/wishlist, GET /api/wishlist/ids,
  PUT/DELETE /api/wishlist/:placeId). User id always comes from the verified token, never from the client.
- 41 tests pass (33 unit + 8 against real Postgres), including negative auth cases (expired, wrong audience/issuer/key).

## Next layers
3. Frontend: remove Firestore/RapidAPI code, call the API, pins + cards synced, public browse, category placeholders,
   attribution footer, wishlist via API.
4. Deploy: `render.yaml` (API), Neon (DB), Vercel (web), env/CORS, README screenshots + live link, CI green.
5. Later: user ratings, insights page (SQL aggregates + Recharts + paginated table), TypeScript for web, stale-tile refresh job.

## Open items for the owner
- Create Geoapify key, Neon (or Render) Postgres, Firebase project already exists.
- Revoke the old leaked RapidAPI/Mapbox/Auth0 keys; delete the old Firestore `Wishlist` collection (plaintext passwords).
