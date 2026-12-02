import { useEffect } from 'react';
import Map, { GeolocateControl, Marker, NavigationControl, Popup } from 'react-map-gl/mapbox';
import 'mapbox-gl/dist/mapbox-gl.css';
import { Box, Typography } from '@mui/material';
import { config } from '../config';

const toBounds = (map) => {
  const b = map.getBounds();
  return { ne: { lat: b.getNorthEast().lat, lng: b.getNorthEast().lng }, sw: { lat: b.getSouthWest().lat, lng: b.getSouthWest().lng } };
};

export default function MapView({ mapRef, places, selectedId, onSelect, onMoveEnd, onLoad, dark, visible }) {
  // Mapbox measures its container once; resize when it becomes visible again (mobile tab switch).
  useEffect(() => {
    if (visible) mapRef.current?.resize();
  }, [visible, mapRef]);

  if (!config.mapboxToken) {
    return (
      <Box sx={{ height: '100%', display: 'grid', placeItems: 'center', p: 3, textAlign: 'center', bgcolor: 'action.hover' }}>
        <Box>
          <Typography variant="h6">Map unavailable</Typography>
          <Typography color="text.secondary">Set <code>VITE_MAPBOX_TOKEN</code> in <code>.env.local</code> to enable the map.</Typography>
        </Box>
      </Box>
    );
  }

  const mappable = places.filter((p) => p.lat != null && p.lng != null);
  const selected = mappable.find((p) => p.id === selectedId);

  return (
    <Map
      ref={mapRef}
      mapboxAccessToken={config.mapboxToken}
      initialViewState={{ latitude: config.defaultCenter.lat, longitude: config.defaultCenter.lng, zoom: config.defaultZoom }}
      mapStyle={dark ? 'mapbox://styles/mapbox/dark-v11' : 'mapbox://styles/mapbox/streets-v12'}
      style={{ width: '100%', height: '100%' }}
      onLoad={(e) => onLoad?.(toBounds(e.target))}
      onMoveEnd={(e) => onMoveEnd?.(toBounds(e.target), !!e.originalEvent)}
    >
      <NavigationControl position="bottom-right" showCompass={false} />
      <GeolocateControl position="bottom-right" trackUserLocation={false} />

      {mappable.map((p) => (
        <Marker key={p.id} longitude={p.lng} latitude={p.lat} anchor="bottom" onClick={(e) => { e.originalEvent.stopPropagation(); onSelect(p); }}>
          <Box
            role="button"
            aria-label={`${p.name}, rated ${p.rating}`}
            sx={{
              px: 1, py: 0.25, borderRadius: 4, fontSize: 12, fontWeight: 700, cursor: 'pointer', boxShadow: 2, whiteSpace: 'nowrap',
              bgcolor: p.id === selectedId ? 'secondary.main' : 'primary.main', color: '#fff',
              transform: p.id === selectedId ? 'scale(1.2)' : 'none', transition: 'transform .15s',
            }}
          >
            {p.rating ? p.rating.toFixed(1) : '–'}
          </Box>
        </Marker>
      ))}

      {selected && (
        <Popup longitude={selected.lng} latitude={selected.lat} anchor="bottom" offset={28} closeButton={false} closeOnClick={false}>
          <Typography variant="subtitle2" sx={{ color: '#222' }}>{selected.name}</Typography>
        </Popup>
      )}
    </Map>
  );
}
