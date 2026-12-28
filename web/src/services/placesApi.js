import { apiFetch } from './apiClient';
import { clampBounds } from '../utils/places';

/** bounds: { ne: {lat,lng}, sw: {lat,lng} } as reported by the map. Resolves to { data: Place[], meta }. */
export function fetchPlaces({ type, bounds, signal, limit = 200, offset = 0, center }) {
  const b = clampBounds(bounds);
  const centerLat = center?.lat ?? (b.sw.lat + b.ne.lat) / 2;
  const centerLng = center?.lng ?? (b.sw.lng + b.ne.lng) / 2;
  return apiFetch('/api/places', {
    signal,
    params: {
      type, west: b.sw.lng, south: b.sw.lat, east: b.ne.lng, north: b.ne.lat,
      limit, offset, centerLat, centerLng,
    },
  });
}
