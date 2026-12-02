import { apiFetch } from './apiClient';
import { clampBounds } from '../utils/places';

/** bounds: { ne: {lat,lng}, sw: {lat,lng} } as reported by the map. Resolves to { data: Place[], meta }. */
export function fetchPlaces({ type, bounds, signal, limit = 200 }) {
  const b = clampBounds(bounds);
  return apiFetch('/api/places', {
    signal,
    params: { type, west: b.sw.lng, south: b.sw.lat, east: b.ne.lng, north: b.ne.lat, limit },
  });
}
