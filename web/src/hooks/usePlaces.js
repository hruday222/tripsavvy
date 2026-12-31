import { keepPreviousData, useInfiniteQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState, useMemo } from 'react';
import { fetchPlaces } from '../services/placesApi';
import { boundsKey, clampBounds } from '../utils/places';

const CONTINUATION_DELAY_MS = 500;
const MAX_CONTINUATION_ROUNDS = 5;
const PAGE_SIZE = 200;

export function usePlaces(type, bounds) {
  const normalizedBounds = bounds && clampBounds(bounds);
  const queryId = `${type}:${boundsKey(normalizedBounds)}`;
  const center = normalizedBounds ? {
    lat: (normalizedBounds.sw.lat + normalizedBounds.ne.lat) / 2,
    lng: (normalizedBounds.sw.lng + normalizedBounds.ne.lng) / 2,
  } : null;

  const timer = useRef(null);
  const [continuationState, setContinuationState] = useState({ queryId: null, rounds: 0, paused: false });
  const [isDocumentVisible, setIsDocumentVisible] = useState(() => document.visibilityState !== 'hidden');

  const currentContinuation = useMemo(
    () => continuationState.queryId === queryId
      ? continuationState
      : { queryId, rounds: 0, paused: false },
    [continuationState, queryId],
  );

  const query = useInfiniteQuery({
    queryKey: ['places', type, boundsKey(normalizedBounds)],
    initialPageParam: 0,
    queryFn: ({ pageParam, signal }) => fetchPlaces({
      type, bounds: normalizedBounds, center, offset: pageParam, limit: PAGE_SIZE, signal,
    }),
    getNextPageParam: (lastPage, pages) => {
      const loaded = pages.reduce((sum, page) => sum + page.data.length, 0);
      return loaded < lastPage.meta.total ? loaded : undefined;
    },
    enabled: !!normalizedBounds,
    placeholderData: keepPreviousData,
    staleTime: 5 * 60 * 1000,
    retry: (count, err) => count < 1 && !(err.status >= 400 && err.status < 500),
  });

  const { data, error, isFetching, isPlaceholderData, fetchNextPage, refetch } = query;
  const lastPage = data?.pages?.[data.pages.length - 1];

  useEffect(() => {
    const handleVisibilityChange = () => {
      const visible = document.visibilityState !== 'hidden';
      setIsDocumentVisible(visible);
      if (!visible) {
        window.clearTimeout(timer.current);
        timer.current = null;
        setContinuationState((current) => ({
          ...(current.queryId === queryId ? current : { queryId, rounds: 0, paused: false }),
          paused: true,
        }));
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [queryId]);

  useEffect(() => {
    if (isPlaceholderData || !lastPage || isFetching || error
      || lastPage.meta?.providerPaused
      || !(lastPage.meta?.tilesPending > 0)
      || currentContinuation.rounds >= MAX_CONTINUATION_ROUNDS
      || currentContinuation.paused
      || !isDocumentVisible || document.visibilityState === 'hidden') return undefined;

    timer.current = window.setTimeout(() => {
      timer.current = null;
      if (document.visibilityState === 'hidden') {
        setIsDocumentVisible(false);
        setContinuationState((current) => ({
          ...(current.queryId === queryId ? current : { queryId, rounds: 0, paused: false }),
          paused: true,
        }));
        return;
      }
      setContinuationState((current) => ({
        ...(current.queryId === queryId ? current : { queryId, rounds: 0, paused: false }),
        rounds: (current.queryId === queryId ? current.rounds : 0) + 1,
      }));
      refetch();
    }, CONTINUATION_DELAY_MS);

    return () => {
      window.clearTimeout(timer.current);
      timer.current = null;
    };
  }, [queryId, lastPage, error, isFetching, isPlaceholderData, refetch, isDocumentVisible, currentContinuation]);

  const pages = data?.pages ?? [];
  const combinedData = pages.length ? {
    data: [...new Map(pages.flatMap((page) => page.data).map((place) => [place.id, place])).values()],
    meta: lastPage.meta,
  } : undefined;
  const isAutoLoading = isDocumentVisible && !currentContinuation.paused && !isPlaceholderData
    && !error && !lastPage?.meta?.providerPaused && lastPage?.meta?.tilesPending > 0
    && currentContinuation.rounds < MAX_CONTINUATION_ROUNDS;

  return {
    ...query,
    data: combinedData,
    loadMore: fetchNextPage,
    hasMore: !!query.hasNextPage,
    isLoadingMore: query.isFetchingNextPage,
    isAutoLoading,
  };
}
