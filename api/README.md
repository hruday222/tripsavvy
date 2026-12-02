# Trip Savvy API

## Setup
```bash
cd api
npm install
cp .env.example .env      # fill DATABASE_URL and GEOAPIFY_API_KEY
npm run migrate:dev       # create tables
npm run dev               # http://localhost:4000
```
Needs Node 22+ and a PostgreSQL database (local, Neon, or Render). Free Geoapify key: https://myprojects.geoapify.com

## Endpoints
| Method | Path | Notes |
| --- | --- | --- |
| GET | `/health` | `200 {status:"ok"}` or `503` if the database is unreachable |
| GET | `/api/places` | `type` (restaurants\|hotels\|attractions), `west,south,east,north`, `limit` (≤200, default 100), `offset` |

Example: `/api/places?type=restaurants&west=72.83&south=18.91&east=72.87&north=18.94`

Response: `{ data: Place[], meta: { total, limit, offset, tilesFetched, tilesFailed, tilesPending, truncatedTiles } }`.
Errors: `{ error: { code, message, ... } }` with `VALIDATION_ERROR` (400), `UPSTREAM_*` (502/503), `INTERNAL` (500, includes `requestId`).

## Scripts
| Script | Purpose |
| --- | --- |
| `npm run dev` | Watch mode (tsx) |
| `npm test` | Unit tests. Set `DATABASE_URL_TEST` to a throwaway database to also run the Postgres integration tests |
| `npm run typecheck` / `build` / `start` | Type check, compile to `dist/`, run compiled server |
| `npm run migrate` | Run migrations from compiled code (what production uses) |

## Index evidence (`scripts/explain-demo.sql`)
Bounding-box query on 300k synthetic rows, before and after `CREATE INDEX ON places (type, lat, lng)`:

| | Plan | Execution time |
| --- | --- | --- |
| No index | Parallel Seq Scan (≈100k rows removed per worker) | 25.9 ms |
| With index | Bitmap Index Scan, then Bitmap Heap Scan | 1.0 ms |

Reproduce: `psql "$DATABASE_URL" -f scripts/explain-demo.sql` against a scratch database.
