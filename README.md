# Trip Savvy

**Discover places worth visiting. Explore them on a map. Save your favourites.**

Trip Savvy is a map-based place discovery app for exploring restaurants, hotels, and attractions. Browse places around a location, switch between map and list views, search for another city, and save places to a personal wishlist.

<p align="center">
  <a href="https://tripsavvy-indol.vercel.app/"><strong>Live App</strong></a>
  &nbsp;·&nbsp;
  <a href="https://github.com/hruday222/tripsavvy"><strong>Source Code</strong></a>
</p>

## Features

- **Explore places:** Browse restaurants, hotels, and attractions using an interactive map and place listings.
- **Search by city or area:** Search for cities using Mapbox geocoding and discover places within the current map area using the "Search this area" action.
- **Filter and sort:** Refine place listings using available filters and sorting options.
- **Map and list views:** Move between geographic exploration and place cards.
- **Place details:** Review available information about discovered places.
- **Personal wishlist:** Sign in to save and remove favourite places; wishlist data is persisted in PostgreSQL.
- **Authentication:** Firebase Authentication with Google and email/password sign-in.
- **Light and dark themes:** Switch the interface appearance.

## Tech Stack

| Layer | Technologies |
| --- | --- |
| Frontend | React 18, Vite, JavaScript, Material UI, React Router |
| Data fetching | TanStack Query |
| Maps and geocoding | Mapbox GL |
| Authentication | Firebase Authentication |
| Backend | Node.js 22, Express 5, TypeScript, Zod, Pino |
| Database | PostgreSQL, Knex |
| Place discovery | Geoapify Places API, using OpenStreetMap data |
| Testing | Vitest, Testing Library, Supertest |
| CI | GitHub Actions |
| Deployment | Vercel, Render, Neon PostgreSQL |

## Architecture

```text
                  ┌──────────────────────┐
                  │   React + Vite Web   │
                  │  Mapbox · Firebase   │
                  └──────────┬───────────┘
                             │ REST API
                  ┌──────────▼───────────┐
                  │    Express API       │
                  │     TypeScript       │
                  └───────┬───────┬──────┘
                          │       │ Cache miss
                    ┌─────▼────┐   ▼
                    │PostgreSQL│ Geoapify Places API
                    │          │
                    │ places   │
                    │fetched_  │
                    │ tiles    │
                    └──────────┘
```

The API uses a **tile-based cache-aside strategy** for place discovery.

Map areas are divided into 0.05° geographic grid cells. When a request arrives, the API checks PostgreSQL's `fetched_tiles` table to identify cells that are missing or stale. Only those cells are fetched from Geoapify, prioritising cells nearest to the map-view centre and applying a per-request cap. Retrieved places are upserted into PostgreSQL, and the response is served from the database.

Subsequent requests for fresh, previously fetched tiles can be served directly from PostgreSQL without additional Geoapify requests.

### Engineering Decisions

- **Data storage:** Geoapify's terms allow storing results with attribution. This enables the PostgreSQL-backed cache. Mapbox is used for map rendering and city search, not as the source of cached place data.
- **Concurrent request handling:** Concurrent requests for the same uncached tile are coalesced into a single provider call.
- **Graceful provider failures:** If a provider call fails, the API can still return cached data and reports failed tiles through `meta.tilesFailed`.
- **Request validation and protection:** Bounding boxes are validated for ordering and size, and API routes are rate limited to protect provider credits.
- **Dense tile handling:** A dense tile can reach `GEOAPIFY_LIMIT`, meaning more places may exist than were stored. Such tiles are marked using `fetched_tiles.truncated` and reported through `truncatedTiles`.

## Local Development

### Prerequisites

- Node.js 22+
- npm
- PostgreSQL database
- A Geoapify API key
- A Firebase project with Authentication configured
- A Mapbox public access token

### 1. Clone the repository

```bash
git clone https://github.com/hruday222/tripsavvy.git
cd tripsavvy
```

### 2. Configure and start the API

```bash
cd api
npm install
```

Copy `.env.example` to `.env` and configure the values:

```env
PORT=4000
DATABASE_URL=
GEOAPIFY_API_KEY=
FIREBASE_PROJECT_ID=
CORS_ORIGINS=http://localhost:5173
MIGRATE_ON_BOOT=false
```

Run the database migrations and start the development server:

```bash
npm run migrate:dev
npm run dev
```

The API runs at `http://localhost:4000`.

### 3. Configure and start the frontend

In a second terminal:

```bash
cd web
npm install
```

Copy `.env.example` to `.env.local` and provide the frontend configuration:

```env
VITE_API_URL=http://localhost:4000

VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_APP_ID=

VITE_MAPBOX_TOKEN=
```

Start the Vite development server:

```bash
npm run dev
```

Open `http://localhost:5173`.

> `VITE_*` values are included in the browser bundle. Use only public client-side configuration here. Keep the database connection string and Geoapify API key on the API server, never in the frontend environment.

## Useful Commands

### Frontend (`web/`)

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the Vite development server |
| `npm run build` | Create the production frontend build |
| `npm run lint` | Run ESLint |
| `npm test` | Run Vitest tests |

### Backend (`api/`)

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the API development server |
| `npm test` | Run API tests |
| `npm run build` | Build the API |
| `npm run typecheck` | Run TypeScript type checking |

## Deployment

The production application is split across three services:

- **Frontend:** Vercel
- **API:** Render
- **Database:** Neon PostgreSQL

The frontend communicates with the deployed API through `VITE_API_URL`. The API's `/health` endpoint provides a basic health check.

## Data Attribution

Place data is sourced from **OpenStreetMap contributors** through Geoapify. Map and place-data attribution is required by the applicable data licence and is displayed in the application.

- [OpenStreetMap Copyright and Attribution](https://www.openstreetmap.org/copyright)
- [Geoapify](https://www.geoapify.com/)

---

*Trip Savvy is an evolving project. The current release focuses on place discovery, map-based exploration, and saving favourites; the experience and feature set will continue to develop.*
