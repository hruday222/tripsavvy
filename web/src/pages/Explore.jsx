import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Box, Button, CircularProgress, Skeleton, Stack, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import MapOutlined from '@mui/icons-material/MapOutlined';
import ListAlt from '@mui/icons-material/ListAlt';
import Header from '../components/Header';
import PlaceCard from '../components/PlaceCard';
import PlaceFilters from '../components/PlaceFilters';
import SearchBox from '../components/SearchBox';
import { useColorMode } from '../context/ColorModeContext';
import { useToast } from '../context/ToastContext';
import { useGeolocation } from '../hooks/useGeolocation';
import { usePlaces } from '../hooks/usePlaces';
import { useWishlist } from '../hooks/useWishlist';
import { config } from '../config';
import { boundsKey, filterByMinRating, sortPlaces } from '../utils/places';

// Small box around a point, used to fetch places before (or without) the map reporting real bounds.
const boxAround = (c, d = 0.04) => ({ ne: { lat: c.lat + d, lng: c.lng + d }, sw: { lat: c.lat - d, lng: c.lng - d } });

// Mapbox GL is ~1.5 MB; load it only when this page renders.
const MapView = lazy(() => import('../components/MapView'));

export default function Explore() {
  const { mode } = useColorMode();
  const { notify } = useToast();
  const { ids, toggle, items } = useWishlist();
  const mapRef = useRef(null);
  const skipNextMove = useRef(false);

  const [type, setType] = useState('restaurants');
  const [minRating, setMinRating] = useState(0);
  const [sort, setSort] = useState('relevance');
  const [selectedId, setSelectedId] = useState(null);
  const [mobileView, setMobileView] = useState('list');

  const [searchedBounds, setSearchedBounds] = useState(null);
  const [latestBounds, setLatestBounds] = useState(null);

  // Live mode: jump to the user's location once. Demo data is fixed to Yangon, so skip it there.
  const { status: geoStatus, coords, locate } = useGeolocation({ auto: !config.useMock });

  // Until the map reports real bounds (it can't while hidden on mobile), search around the user / default centre
  // so the list never sits empty with no request made.
  const fallbackBounds = useMemo(() => boxAround(coords ?? config.defaultCenter), [coords]);
  const { data, isFetching, error } = usePlaces(type, searchedBounds ?? fallbackBounds);
  const places = useMemo(() => sortPlaces(filterByMinRating(data ?? [], minRating), sort), [data, minRating, sort]);
  useEffect(() => {
    if (coords) mapRef.current?.flyTo({ center: [coords.lng, coords.lat], zoom: 14 });
  }, [coords]);

  const handleLoad = useCallback((bounds) => {
    setLatestBounds(bounds);
    setSearchedBounds((prev) => prev ?? bounds);
  }, []);

  const handleMoveEnd = useCallback((bounds, byUser) => {
    if (skipNextMove.current) { skipNextMove.current = false; return; }
    setLatestBounds(bounds);
    // Programmatic moves (search, geolocation) refresh results automatically; user pans offer a button
    // so we don't burn the API quota on every drag.
    if (!byUser) setSearchedBounds(bounds);
  }, []);

  const needsSearch = !!latestBounds && !!searchedBounds && boundsKey(latestBounds) !== boundsKey(searchedBounds);

  const selectPlace = useCallback((place) => {
    setSelectedId(place.id);
    if (place.lat == null || place.lng == null) return; // live v2 data has no coordinates
    skipNextMove.current = true;
    mapRef.current?.easeTo({ center: [place.lng, place.lat], duration: 500 });
  }, []);

  const handleToggleSave = useCallback(async (place) => {
    try {
      const nowSaved = await toggle(place);
      notify(nowSaved ? `Saved ${place.name}` : `Removed ${place.name}`);
    } catch (err) {
      console.error(err);
      notify('Could not update your wishlist. Please try again.', 'error');
    }
  }, [toggle, notify]);

  return (
    <Box sx={{ height: '100dvh', display: 'flex', flexDirection: 'column' }}>
      <Header wishlistCount={items.length} />

      <Box sx={{ flex: 1, minHeight: 0, display: 'flex' }}>
        <Box
          sx={{
            width: { xs: '100%', md: 440 }, flexShrink: 0, display: { xs: mobileView === 'list' ? 'flex' : 'none', md: 'flex' },
            flexDirection: 'column', borderRight: 1, borderColor: 'divider', minHeight: 0,
          }}
        >
          <Stack spacing={1.5} sx={{ p: 2, borderBottom: 1, borderColor: 'divider' }}>
            <SearchBox onPick={(loc) => mapRef.current?.flyTo({ center: [loc.lng, loc.lat], zoom: 13 })} />
            <PlaceFilters type={type} onType={setType} minRating={minRating} onMinRating={setMinRating} sort={sort} onSort={setSort} />
          </Stack>

          <Box sx={{ flex: 1, overflowY: 'auto', p: 2, pb: { xs: 9, md: 2 } }}>
            {config.useMock && (
              <Alert severity="info" sx={{ mb: 2 }}>
                Showing demo data (Yangon). Add a RapidAPI key in <code>.env.local</code> for live results.
              </Alert>
            )}
            {geoStatus === 'denied' && (
              <Alert severity="warning" sx={{ mb: 2 }} action={<Button color="inherit" size="small" onClick={locate}>Retry</Button>}>
                Location access denied. Search for a city to explore.
              </Alert>
            )}
            {error && <Alert severity="error" sx={{ mb: 2 }}>{error.message}</Alert>}
            {!config.useMock && places.length > 0 && places.every((p) => p.lat == null) && (
              <Alert severity="info" sx={{ mb: 2 }}>Live results don't include coordinates, so they appear in the list but not as map pins.</Alert>
            )}
            {!config.useMock && places.length > 0 && places.every((p) => p.lat == null) && (
              <Alert severity="info" sx={{ mb: 2 }}>
                Live results cover the visible map area. The API doesn't return coordinates, so pins aren't shown.
              </Alert>
            )}

            <Stack direction="row" spacing={1} sx={{ mb: 1.5, alignItems: 'center' }} aria-live="polite">
              <Typography variant="body2" color="text.secondary">
                {data ? `${places.length} place${places.length === 1 ? '' : 's'}` : ''}
              </Typography>
              {isFetching && <CircularProgress size={14} />}
            </Stack>

            {!data && isFetching ? (
              <Stack spacing={1.5}>{[0, 1, 2, 3].map((i) => <Skeleton key={i} variant="rounded" height={140} />)}</Stack>
            ) : places.length === 0 && !isFetching ? (
              <Typography color="text.secondary" sx={{ textAlign: 'center', mt: 6 }}>
                No places match. Try a lower rating filter or move the map.
              </Typography>
            ) : (
              <Stack spacing={1.5}>
                {places.map((p) => (
                  <PlaceCard key={p.id} place={p} selected={p.id === selectedId} saved={ids.has(p.id)} onSelect={selectPlace} onToggleSave={handleToggleSave} />
                ))}
              </Stack>
            )}
          </Box>
        </Box>

        <Box sx={{ flex: 1, position: 'relative', display: { xs: mobileView === 'map' ? 'block' : 'none', md: 'block' }, minWidth: 0 }}>
          <Suspense fallback={<Skeleton variant="rectangular" sx={{ height: '100%' }} />}>
            <MapView
              mapRef={mapRef} places={places} selectedId={selectedId} onSelect={selectPlace}
              onLoad={handleLoad} onMoveEnd={handleMoveEnd} dark={mode === 'dark'} visible={mobileView === 'map'}
            />
          </Suspense>
          {needsSearch && !config.useMock && (
            <Button variant="contained" onClick={() => setSearchedBounds(latestBounds)} sx={{ position: 'absolute', top: 16, left: '50%', transform: 'translateX(-50%)', boxShadow: 3 }}>
              Search this area
            </Button>
          )}
        </Box>
      </Box>

      <ToggleButtonGroup
        value={mobileView} exclusive color="primary" size="small" aria-label="List or map view"
        onChange={(_, v) => v && setMobileView(v)}
        sx={{ display: { xs: 'flex', md: 'none' }, position: 'fixed', bottom: 16, left: '50%', transform: 'translateX(-50%)', bgcolor: 'background.paper', boxShadow: 4 }}
      >
        <ToggleButton value="list"><ListAlt fontSize="small" sx={{ mr: 0.5 }} />List</ToggleButton>
        <ToggleButton value="map"><MapOutlined fontSize="small" sx={{ mr: 0.5 }} />Map</ToggleButton>
      </ToggleButtonGroup>
    </Box>
  );
}
