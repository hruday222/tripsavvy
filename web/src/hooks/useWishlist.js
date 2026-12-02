import { useCallback, useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../context/AuthContext';
import { addToWishlist, fetchWishlist, fetchWishlistIds, removeFromWishlist } from '../services/wishlistApi';

const EMPTY = [];

/** Ids of saved places for the heart buttons and the header badge. Empty (and no request) when logged out. */
export function useWishlistIds() {
  const { user, getToken } = useAuth();
  const uid = user?.uid;
  const q = useQuery({
    queryKey: ['wishlist', 'ids', uid],
    queryFn: async () => fetchWishlistIds(await getToken()),
    enabled: !!uid,
    staleTime: 60 * 1000,
  });
  const ids = useMemo(() => new Set(q.data ?? EMPTY), [q.data]);
  return { ids, loading: !!uid && q.isPending };
}

/** Full place records for the wishlist page. */
export function useWishlistItems() {
  const { user, getToken } = useAuth();
  const uid = user?.uid;
  const q = useQuery({
    queryKey: ['wishlist', 'items', uid],
    queryFn: async () => fetchWishlist(await getToken()),
    enabled: !!uid,
  });
  return { items: q.data?.data ?? EMPTY, total: q.data?.meta.total ?? 0, loading: !!uid && q.isPending, error: q.error };
}

/**
 * toggle(place) -> Promise<boolean> (true = now saved). Updates the heart instantly and rolls back on failure.
 * The id list is the single source of truth for "is saved"; the items list is refetched after each change.
 */
export function useToggleWishlist() {
  const { user, getToken } = useAuth();
  const uid = user?.uid;
  const qc = useQueryClient();
  const idsKey = useMemo(() => ['wishlist', 'ids', uid], [uid]);

  const mutation = useMutation({
    mutationFn: async ({ placeId, save }) => {
      const token = await getToken();
      return save ? addToWishlist(token, placeId) : removeFromWishlist(token, placeId);
    },
    onMutate: async ({ placeId, save }) => {
      await qc.cancelQueries({ queryKey: idsKey });
      const previous = qc.getQueryData(idsKey);
      qc.setQueryData(idsKey, (old = []) => (save ? [placeId, ...old.filter((i) => i !== placeId)] : old.filter((i) => i !== placeId)));
      return { previous };
    },
    onError: (_err, _vars, ctx) => qc.setQueryData(idsKey, ctx?.previous),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: idsKey });
      qc.invalidateQueries({ queryKey: ['wishlist', 'items', uid] });
    },
  });

  return useCallback(
    async (place) => {
      const saved = (qc.getQueryData(idsKey) ?? EMPTY).includes(place.id);
      await mutation.mutateAsync({ placeId: place.id, save: !saved });
      return !saved;
    },
    [qc, idsKey, mutation],
  );
}
