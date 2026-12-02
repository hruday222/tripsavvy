import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { fetchPlaces } from '../services/placesApi';
import { boundsKey, clampBounds } from '../utils/places';

export function usePlaces(type, bounds) {
  return useQuery({
    queryKey: ['places', type, boundsKey(bounds && clampBounds(bounds))],
    queryFn: ({ signal }) => fetchPlaces({ type, bounds, signal }),
    enabled: !!bounds,
    placeholderData: keepPreviousData,
    staleTime: 5 * 60 * 1000,
    retry: (count, err) => count < 1 && !(err.status >= 400 && err.status < 500),
  });
}
