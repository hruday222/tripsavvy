
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState, useMemo } from 'react';
import { fetchPlaces } from '../services/placesApi';
import { boundsKey, clampBounds } from '../utils/places';

const CONTINUATION_DELAY_MS = 500;
const MAX_CONTINUATION_ROUNDS = 5;

export function usePlaces(type, bounds) {
  const normalizedBounds = bounds && clampBounds(bounds);
  const queryId = `${type}:${boundsKey(normalizedBounds)}`;

  const timer = useRef(null);

  const [continuationState, setContinuationState] = useState({
    queryId: null,
    rounds: 0,
    paused: false,
  });

  const [isDocumentVisible, setIsDocumentVisible] = useState(
    () => document.visibilityState !== 'hidden',
  );

  const currentContinuation = useMemo(
    () => continuationState.queryId === queryId
      ? continuationState
      : { queryId, rounds: 0, paused: false },
    [continuationState, queryId],
  );

  const query = useQuery({
    queryKey: ['places', type, boundsKey(normalizedBounds)],
    queryFn: ({ signal }) => fetchPlaces({ type, bounds, signal }),
    enabled: !!bounds,
    placeholderData: keepPreviousData,
    staleTime: 5 * 60 * 1000,
    retry: (count, err) => count < 1 && !(err.status >= 400 && err.status < 500),
  });

  const {
    data,
    error,
    isFetching,
    isPlaceholderData,
    refetch,
  } = query;

  useEffect(() => {
    const handleVisibilityChange = () => {
      const visible = document.visibilityState !== 'hidden';
      setIsDocumentVisible(visible);

      if (!visible) {
        window.clearTimeout(timer.current);
        timer.current = null;

        setContinuationState((current) => {
          const state = current.queryId === queryId
            ? current
            : { queryId, rounds: 0, paused: false };

          return { ...state, paused: true };
        });
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [queryId]);

  useEffect(() => {
    if (
      isPlaceholderData
      || !data
      || isFetching
      || error
      || !(data.meta?.tilesPending > 0)
      || currentContinuation.rounds >= MAX_CONTINUATION_ROUNDS
      || currentContinuation.paused
    ) {
      return undefined;
    }

    if (!isDocumentVisible || document.visibilityState === 'hidden') {
      return undefined;
    }

    timer.current = window.setTimeout(() => {
      timer.current = null;

      if (document.visibilityState === 'hidden') {
        setIsDocumentVisible(false);

        setContinuationState((current) => ({
          ...(current.queryId === queryId
            ? current
            : { queryId, rounds: 0, paused: false }),
          paused: true,
        }));

        return;
      }

      setContinuationState((current) => {
        const state = current.queryId === queryId
          ? current
          : { queryId, rounds: 0, paused: false };

        return {
          ...state,
          rounds: state.rounds + 1,
        };
      });

      refetch();
    }, CONTINUATION_DELAY_MS);

    return () => {
      window.clearTimeout(timer.current);
      timer.current = null;
    };
  }, [
    queryId,
    data,
    error,
    isFetching,
    isPlaceholderData,
    refetch,
    isDocumentVisible,
    currentContinuation,
  ]);

  const isAutoLoading = isDocumentVisible
    && !currentContinuation.paused
    && !isPlaceholderData
    && !error
    && data?.meta?.tilesPending > 0
    && currentContinuation.rounds < MAX_CONTINUATION_ROUNDS;

  return { ...query, isAutoLoading };
}
