import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { config } from '../config';
import { fetchPlaces } from '../services/placesApi';
import { boundsKey } from '../utils/places';

export function usePlaces(type, bounds) {
  return useQuery({
    queryKey: ['places', type, config.useMock ? 'demo' : `${config.geoId}:${boundsKey(bounds)}`],
    queryFn: ({ signal }) => fetchPlaces({ type, bounds, signal }),
    enabled: config.useMock || !!bounds,
    placeholderData: keepPreviousData,
    staleTime: 5 * 60 * 1000,
    retry: 1,
  });
}
