# Trip Savvy

Map-first place explorer: browse restaurants, hotels and attractions on a map with matching cards, and save favourites.

| Folder | What | Stack |
| --- | --- | --- |
| `web/` | Frontend | React, Vite, MUI, TanStack Query, Mapbox GL, Firebase Auth |
| `api/` | Backend | Node 22, Express 5, TypeScript, PostgreSQL (Knex), zod, pino |

## Architecture
```
Browser ──> web (Vite/React) ──> api (Express) ──> PostgreSQL  (places, fetched_tiles)
                                      └──(cache miss only)──> Geoapify Places API
```
**Cache-aside by map tile.** The world is split into 0.05° grid cells. A request for a map view finds which cells are
missing or stale (`fetched_tiles`), fetches only those from Geoapify (nearest to the view centre first, capped per
request), upserts the places, then answers from Postgres. Repeat views cost zero provider credits.

Design choices worth knowing:
- Geoapify's terms allow storing results (with attribution), which is what makes the cache legitimate. Mapbox's search APIs do not, so Mapbox is used only for map tiles and city search.
- Concurrent requests for the same uncached tile are coalesced into one provider call.
- If a provider call fails, the API still returns cached data and reports `tilesFailed` in `meta`.
- Bounding boxes are validated (size cap, ordering) and the `/api` routes are rate limited to protect provider credits.
- Known limitation: a very dense tile can return a full page (`GEOAPIFY_LIMIT`), so it may hold more places than stored. It is flagged in `fetched_tiles.truncated` and reported as `truncatedTiles`.

Data © OpenStreetMap contributors · Powered by Geoapify (attribution is required by the data licence).

## Run locally
See `api/README.md` and `web/README.md`. Status and next steps: `docs/PROGRESS.md`.
