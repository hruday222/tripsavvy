import { config } from '../config';

/** Forward geocoding via Mapbox. Returns [{ id, label, lat, lng }]. */
export async function searchLocations(query, signal) {
  if (!config.mapboxToken || query.trim().length < 2) return [];

  const params = new URLSearchParams({ q: query, limit: '5', access_token: config.mapboxToken });
  const res = await fetch(`https://api.mapbox.com/search/geocode/v6/forward?${params}`, { signal });
  if (!res.ok) return [];

  const json = await res.json();
  return (json.features ?? []).map((f) => ({
    id: f.properties?.mapbox_id ?? f.id,
    label: f.properties?.full_address ?? f.properties?.name ?? 'Unknown place',
    lng: f.geometry.coordinates[0],
    lat: f.geometry.coordinates[1],
  }));
}
