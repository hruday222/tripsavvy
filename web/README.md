# Trip Savvy

Find restaurants, hotels and attractions on a map, filter and sort them, and save favourites to a personal wishlist.

**Stack:** React 18 · Vite · Material UI · React Router · TanStack Query · Firebase Auth + Firestore · Mapbox GL · Vitest + Testing Library · GitHub Actions CI

## Features
- Email/password and Google sign-in, password reset, persisted sessions, protected routes (no login-page flash on reload)
- Map + list explorer with Restaurants / Hotels / Attractions, rating filter, sorting and location search (Mapbox geocoding)
- "Search this area" button instead of refetching on every pan, so the API quota is protected; responses are cached per map area
- Real-time wishlist (Firestore `onSnapshot`), stored per user at `users/{uid}/wishlist/{placeId}`; saving is idempotent and secured by `firestore.rules`
- Light/dark mode (follows the OS, remembers the choice), responsive layout with a List/Map switch on mobile
- Runs out of the box on bundled demo data when no API key is set
- Optional live data from Travel Advisor v2 (restaurants verified against a real response; set `VITE_RAPIDAPI_KEY` and `VITE_TA_GEO_ID`). v2 returns no coordinates, so live places show in the list but not as map pins

## Getting started
```bash
npm install
cp .env.example .env.local   # fill in Firebase + Mapbox (RapidAPI optional)
npm run dev
```
| Script | What it does |
| --- | --- |
| `npm run dev` | Dev server |
| `npm run build` | Production build |
| `npm run lint` | ESLint (incl. react-hooks rules) |
| `npm test` | Vitest unit/component tests |

Deploy the Firestore rules with `firebase deploy --only firestore:rules`.

## Project layout
```
src/
  components/  UI pieces (PlaceCard, MapView, SearchBox, route guards, ...)
  pages/       Route-level screens (Explore, Wishlist, Login, Signup, ...)
  hooks/       usePlaces (query), useWishlist (Firestore), useGeolocation, useDebounce
  services/    placesApi, geocoding (all network calls live here)
  utils/       Pure functions: normalising API data, filter/sort, auth error mapping
  context/     Auth, colour mode, toasts
```

## Design notes
- Raw API records are normalised once (`normalizePlace`), so components never deal with string-typed numbers or missing fields.
- `Explore` and `Wishlist` are code-split; Mapbox GL (the largest dependency) only loads when the map page renders.
- Passwords are never stored or passed around the app; identity comes only from Firebase Auth.

## Known limitation / next phase
Any `VITE_*` variable ships in the browser bundle, so the RapidAPI key is exposed to users. The planned backend (Spring Boot) will proxy the places API, verify Firebase ID tokens and own wishlist storage.
