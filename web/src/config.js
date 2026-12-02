const env = import.meta.env;

const rapidApiKey = env.VITE_RAPIDAPI_KEY || '';

export const config = {
  rapidApiKey,
  // Tripadvisor geoId of the city to search (v2 list endpoints require it).
  geoId: env.VITE_TA_GEO_ID || '',
  mapboxToken: env.VITE_MAPBOX_TOKEN || '',
  // No key -> run on bundled demo data so the project works out of the box.
  useMock: !rapidApiKey,
  // Demo data was captured around Yangon; live mode starts in Mumbai until geolocation resolves.
  defaultCenter: rapidApiKey ? { lat: 19.076, lng: 72.8777 } : { lat: 16.8, lng: 96.155 },
  defaultZoom: 13,
};
