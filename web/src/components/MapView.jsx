
import { useEffect } from 'react';
import Map, { GeolocateControl, Marker, NavigationControl, Popup } from 'react-map-gl/mapbox';
import 'mapbox-gl/dist/mapbox-gl.css';
import { Box, Typography } from '@mui/material';
import { config } from '../config';
import { TYPE_META } from './typeMeta';

const toBounds = (map) => {
  const b = map.getBounds();
  return {
    ne: { lat: b.getNorthEast().lat, lng: b.getNorthEast().lng },
    sw: { lat: b.getSouthWest().lat, lng: b.getSouthWest().lng },
  };
};

const toViewState = (map) => {
  const center = map.getCenter();

  return {
    latitude: center.lat,
    longitude: center.lng,
    zoom: map.getZoom(),
  };
};

export default function MapView({
  mapRef,
  places,
  selectedId,
  onSelect,
  onMoveEnd,
  onLoad,
  initialViewState,
  dark,
  visible,
}) {
  useEffect(() => {
    if (visible) mapRef.current?.resize();
  }, [visible, mapRef]);

  if (!config.mapboxToken) {
    return (
      <Box sx={{ height: '100%', display: 'grid', placeItems: 'center', p: 3, textAlign: 'center', bgcolor: 'action.hover' }}>
        <Box>
          <Typography variant="h6">Map unavailable</Typography>
          <Typography color="text.secondary">
            Set <code>VITE_MAPBOX_TOKEN</code> in <code>.env.local</code> to enable the map.
          </Typography>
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
      initialViewState={initialViewState ?? {
        latitude: config.defaultCenter.lat,
        longitude: config.defaultCenter.lng,
        zoom: config.defaultZoom,
      }}
      mapStyle={dark ? 'mapbox://styles/mapbox/dark-v11' : 'mapbox://styles/mapbox/streets-v12'}
      style={{ width: '100%', height: '100%' }}
      onLoad={(e) => {
        const map = e.target;
        onLoad?.(toBounds(map), toViewState(map));
      }}
      onMoveEnd={(e) => {
        const map = e.target;
        onMoveEnd?.(toBounds(map), !!e.originalEvent, toViewState(map));
      }}
    >
      <NavigationControl position="bottom-right" showCompass={false} />
      <GeolocateControl position="bottom-right" trackUserLocation={false} />

      {mappable.map((p) => {
        const { Icon, color } = TYPE_META[p.type] ?? TYPE_META.attractions;
        const active = p.id === selectedId;

        return (
          <Marker
            key={p.id}
            longitude={p.lng}
            latitude={p.lat}
            anchor="bottom"
            style={{ zIndex: active ? 2 : 1 }}
            onClick={(e) => {
              e.originalEvent.stopPropagation();
              onSelect(p);
            }}
          >
            <Box
              role="button"
              aria-label={p.name}
              sx={{
                width: 28,
                height: 28,
                borderRadius: '50% 50% 50% 0',
                transform: `rotate(-45deg) scale(${active ? 1.3 : 1})`,
                display: 'grid',
                placeItems: 'center',
                bgcolor: color,
                color: '#fff',
                cursor: 'pointer',
                boxShadow: 2,
                border: '2px solid',
                borderColor: active ? 'common.white' : 'transparent',
                transition: 'transform .15s',
              }}
            >
              <Icon sx={{ fontSize: 15, transform: 'rotate(45deg)' }} />
            </Box>
          </Marker>
        );
      })}

      {selected && (
        <Popup longitude={selected.lng} latitude={selected.lat} anchor="bottom" offset={28} closeButton={false} closeOnClick={false}>
          <Typography variant="subtitle2" sx={{ color: '#222' }}>
            {selected.name}
          </Typography>
        </Popup>
      )}
    </Map>
  );
}
