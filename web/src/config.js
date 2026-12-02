const env = import.meta.env;

export const config = {
  // Base URL of the Express API (no trailing slash).
  apiUrl: (env.VITE_API_URL || 'http://localhost:4000').replace(/\/+$/, ''),
  mapboxToken: env.VITE_MAPBOX_TOKEN || '',
  // Mumbai until geolocation or a search moves the map.
  defaultCenter: { lat: 19.076, lng: 72.8777 },
  defaultZoom: 13,
};
