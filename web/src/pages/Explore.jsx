
import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Alert, Box, Button, CircularProgress, Skeleton, Stack, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import MapOutlined from '@mui/icons-material/MapOutlined';
import ListAlt from '@mui/icons-material/ListAlt';
import Attribution from '../components/Attribution';
import Header from '../components/Header';
import PlaceCard from '../components/PlaceCard';
import PlaceFilters from '../components/PlaceFilters';
import SearchBox from '../components/SearchBox';
import { useColorMode } from '../context/ColorModeContext';
import { useToast } from '../context/ToastContext';
import { useGeolocation } from '../hooks/useGeolocation';
import { usePlaces } from '../hooks/usePlaces';
import { useToggleWishlist, useWishlistIds } from '../hooks/useWishlist';
import { useAuth } from '../context/AuthContext';
import { config } from '../config';
import { boundsKey, partialNotice } from '../utils/places';
import { loadExploreState, saveExploreState } from '../utils/exploreState';

const boxAround = (c, d = 0.04) => ({
  ne: { lat: c.lat + d, lng: c.lng + d },
  sw: { lat: c.lat - d, lng: c.lng - d },
});

const MapView = lazy(() => import('../components/MapView'));

export default function Explore() {
  const { mode } = useColorMode();
  const { notify } = useToast();
  const { user } = useAuth();
  const navigate = useNavigate();
  const { ids } = useWishlistIds();
  const toggle = useToggleWishlist();

  const mapRef = useRef(null);
  const skipNextMove = useRef(false);

  // Read session state once, before deciding whether automatic geolocation should run.
  const [restoredState] = useState(() => loadExploreState());

  const [type, setType] = useState(() => restoredState?.type ?? 'restaurants');
  const [selectedId, setSelectedId] = useState(() => restoredState?.selectedId ?? null);
  const [mobileView, setMobileView] = useState(() => restoredState?.mobileView ?? 'list');
  const [searchedBounds, setSearchedBounds] = useState(() => restoredState?.searchedBounds ?? null);
  const [latestBounds, setLatestBounds] = useState(() => restoredState?.latestBounds ?? null);
  const [viewState, setViewState] = useState(() => restoredState?.viewState ?? {
    latitude: config.defaultCenter.lat,
    longitude: config.defaultCenter.lng,
    zoom: config.defaultZoom,
  });
  const [searchInput, setSearchInput] = useState(() => restoredState?.searchInput ?? '');

  // A saved search takes precedence over automatic geolocation.
  const { status: geoStatus, coords, locate } = useGeolocation({ auto: !restoredState });

  const fallbackBounds = useMemo(
    () => boxAround(coords ?? { lat: viewState.latitude, lng: viewState.longitude }),
    [coords, viewState.latitude, viewState.longitude],
  );

  const { data, isFetching, error, isAutoLoading, loadMore, hasMore, isLoadingMore } = usePlaces(type, searchedBounds ?? fallbackBounds);
  const places = useMemo(() => data?.data ?? [], [data]);
  const notice = partialNotice(data?.meta, { isLoadingMore: isAutoLoading && data?.meta?.tilesPending > 0 && !error });

  // Persist the complete Explore session whenever one of its meaningful values changes.
  useEffect(() => {
    saveExploreState({
      type,
      selectedId,
      mobileView,
      searchedBounds,
      latestBounds,
      viewState,
      searchInput,
    });
  }, [type, selectedId, mobileView, searchedBounds, latestBounds, viewState, searchInput]);

  useEffect(() => {
    if (coords && !restoredState) {
      mapRef.current?.flyTo({ center: [coords.lng, coords.lat], zoom: 14 });
    }
  }, [coords, restoredState]);

  const handleLoad = useCallback((bounds, camera) => {
    setLatestBounds(bounds);
    setViewState(camera);
    setSearchedBounds((prev) => prev ?? bounds);
  }, []);

  const handleMoveEnd = useCallback((bounds, byUser, camera) => {
    if (skipNextMove.current) {
      skipNextMove.current = false;
      setLatestBounds(bounds);
      setViewState(camera);
      return;
    }

    setLatestBounds(bounds);
    setViewState(camera);

    // Programmatic moves (search, geolocation) refresh results automatically.
    // User pans offer a button so we don't burn API quota on every drag.
    if (!byUser) setSearchedBounds(bounds);
  }, []);

  const needsSearch = !!latestBounds
    && !!searchedBounds
    && boundsKey(latestBounds) !== boundsKey(searchedBounds);

  const selectPlace = useCallback((place) => {
    setSelectedId(place.id);
    skipNextMove.current = true;
    mapRef.current?.easeTo({ center: [place.lng, place.lat], duration: 500 });
  }, []);

  const handleSearchPick = useCallback((location) => {
    setSearchInput(location.label);
    mapRef.current?.flyTo({
      center: [location.lng, location.lat],
      zoom: 13,
    });
  }, []);

  const handleToggleSave = useCallback(async (place) => {
    if (!user) {
      notify('Log in to save places to your wishlist.', 'info');
      navigate('/login', { state: { from: '/explore' } });
      return;
    }

    try {
      const nowSaved = await toggle(place);
      notify(nowSaved ? `Saved ${place.name}` : `Removed ${place.name}`);
    } catch (err) {
      console.error(err);
      notify('Could not update your wishlist. Please try again.', 'error');
    }
  }, [user, toggle, notify, navigate]);

  return (
    <Box sx={{ height: '100dvh', display: 'flex', flexDirection: 'column' }}>
      <Header wishlistCount={ids.size} />

      <Box sx={{ flex: 1, minHeight: 0, display: 'flex' }}>
        <Box
          sx={{
            width: { xs: '100%', md: 440 },
            flexShrink: 0,
            display: { xs: mobileView === 'list' ? 'flex' : 'none', md: 'flex' },
            flexDirection: 'column',
            borderRight: 1,
            borderColor: 'divider',
            minHeight: 0,
          }}
        >
          <Stack spacing={1.5} sx={{ p: 2, borderBottom: 1, borderColor: 'divider' }}>
            <SearchBox
              value={searchInput}
              onValueChange={setSearchInput}
              onPick={handleSearchPick}
            />
            <PlaceFilters type={type} onType={setType} />
          </Stack>

          <Box sx={{ flex: 1, overflowY: 'auto', p: 2, pb: { xs: 9, md: 2 } }}>
            {geoStatus === 'denied' && (
              <Alert severity="warning" sx={{ mb: 2 }} action={<Button color="inherit" size="small" onClick={locate}>Retry</Button>}>
                Location access denied. Search for a city to explore.
              </Alert>
            )}

            {error && <Alert severity="error" sx={{ mb: 2 }}>{error.message}</Alert>}
            {notice && !error && (
              <Alert
                severity="info"
                icon={isLoadingMore ? <CircularProgress size={16} /> : undefined}
                sx={{ mb: 2 }}
              >
                {notice}
              </Alert>
            )}

            <Stack direction="row" spacing={1} sx={{ mb: 1.5, alignItems: 'center' }} aria-live="polite">
              <Typography variant="body2" color="text.secondary">
                {data ? `${data.meta.total} place${data.meta.total === 1 ? '' : 's'}${places.length < data.meta.total ? ` (showing ${places.length})` : ''}` : ''}
              </Typography>
              {isFetching && <CircularProgress size={14} />}
            </Stack>

            {!data && isFetching ? (
              <Stack spacing={1.5}>{[0, 1, 2, 3].map((i) => <Skeleton key={i} variant="rounded" height={140} />)}</Stack>
            ) : places.length === 0 && !isFetching ? (
              <Typography color="text.secondary" sx={{ textAlign: 'center', mt: 6 }}>
                No places found here. Try another category or move the map.
              </Typography>
            ) : (
              <Stack spacing={1.5}>
                {places.map((p) => (
                  <PlaceCard
                    key={p.id}
                    place={p}
                    selected={p.id === selectedId}
                    saved={ids.has(p.id)}
                    onSelect={selectPlace}
                    onToggleSave={handleToggleSave}
                  />
                ))}
              </Stack>
            )}

            {hasMore && (
              <Button
                fullWidth
                variant="outlined"
                disabled={isLoadingMore || isFetching || isAutoLoading || !!error}
                onClick={() => loadMore()}
                sx={{ mt: 2 }}
              >
                {isLoadingMore ? <CircularProgress size={18} sx={{ mr: 1 }} /> : null}
                {isLoadingMore ? 'Loading more…' : 'Load more'}
              </Button>
            )}

            <Attribution sx={{ mt: 3 }} />
          </Box>
        </Box>

        <Box
          sx={{
            flex: 1,
            position: 'relative',
            display: { xs: mobileView === 'map' ? 'block' : 'none', md: 'block' },
            minWidth: 0,
          }}
        >
          <Suspense fallback={<Skeleton variant="rectangular" sx={{ height: '100%' }} />}>
            <MapView
              mapRef={mapRef}
              places={places}
              selectedId={selectedId}
              onSelect={selectPlace}
              onLoad={handleLoad}
              onMoveEnd={handleMoveEnd}
              initialViewState={viewState}
              dark={mode === 'dark'}
              visible={mobileView === 'map'}
            />
          </Suspense>

          {needsSearch && (
            <Button
              variant="contained"
              onClick={() => setSearchedBounds(latestBounds)}
              sx={{
                position: 'absolute',
                top: 16,
                left: '50%',
                transform: 'translateX(-50%)',
                boxShadow: 3,
              }}
            >
              Search this area
            </Button>
          )}
        </Box>
      </Box>

      <ToggleButtonGroup
        value={mobileView}
        exclusive
        color="primary"
        size="small"
        aria-label="List or map view"
        onChange={(_, value) => value && setMobileView(value)}
        sx={{
          display: { xs: 'flex', md: 'none' },
          position: 'fixed',
          bottom: 16,
          left: '50%',
          transform: 'translateX(-50%)',
          bgcolor: 'background.paper',
          boxShadow: 4,
        }}
      >
        <ToggleButton value="list"><ListAlt fontSize="small" sx={{ mr: 0.5 }} />List</ToggleButton>
        <ToggleButton value="map"><MapOutlined fontSize="small" sx={{ mr: 0.5 }} />Map</ToggleButton>
      </ToggleButtonGroup>
    </Box>
  );
}