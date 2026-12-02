# Trip Savvy

Find restaurants, hotels and attractions on a map, filter and sort them, and save favourites to a personal wishlist.

**Stack:** React 18 · Vite · Material UI · React Router · TanStack Query · Firebase Auth (sign-in only) + the Trip Savvy API · Mapbox GL · Vitest + Testing Library · GitHub Actions CI

## Features
- Email/password and Google sign-in, password reset, persisted sessions, protected routes
- Public map + list explorer for Restaurants / Hotels / Attractions; pins and cards are linked; city search (Mapbox geocoding)
- "Search this area" button instead of refetching on every pan; responses cached per map area by TanStack Query
- Wishlist stored in Postgres via the API (needs login), with optimistic hearts that roll back on failure
- Light/dark mode, responsive layout with a List/Map switch on mobile
- Place data from OpenStreetMap via Geoapify, with attribution shown in the UI

## Getting started
```bash
npm install
cp .env.example .env.local   # set VITE_API_URL, Firebase and Mapbox values; run the API (../api) first
npm run dev
```
| Script | What it does |
| --- | --- |
| `npm run dev` | Dev server |
| `npm run build` | Production build |
| `npm run lint` | ESLint (incl. react-hooks rules) |
| `npm test` | Vitest unit/component tests |

## Project layout
```
src/
  components/  UI pieces (PlaceCard, MapView, SearchBox, route guards, ...)
  pages/       Route-level screens (Explore, Wishlist, Login, Signup, ...)
  hooks/       usePlaces (query), useWishlistIds/Items/Toggle (API), useGeolocation, useDebounce
  services/    placesApi, geocoding (all network calls live here)
  utils/       Pure functions: bounds clamping/cache keys, card tags, auth error mapping
  context/     Auth, colour mode, toasts
```

## Design notes
- Raw API records are normalised once (`normalizePlace`), so components never deal with string-typed numbers or missing fields.
- `Explore` and `Wishlist` are code-split; Mapbox GL (the largest dependency) only loads when the map page renders.
- Passwords are never stored or passed around the app; identity comes only from Firebase Auth.

## Known limitation / next phase
Any `VITE_*` variable ships in the browser bundle, so only public values belong there (Firebase web config, a domain-restricted Mapbox token, the API URL). Provider keys (Geoapify) and the database live only in the API.
