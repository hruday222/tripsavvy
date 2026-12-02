import { useCallback, useEffect, useMemo, useState } from 'react';
import { collection, deleteDoc, doc, onSnapshot, orderBy, query, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { toSavedPlace } from '../utils/places';

/** Real-time wishlist stored at users/{uid}/wishlist/{placeId}. Doc id = place id, so saving twice is idempotent. */
export function useWishlist() {
  const { user } = useAuth();
  const uid = user?.uid;
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(!!uid);

  useEffect(() => {
    if (!uid) return undefined;
    const q = query(collection(db, 'users', uid, 'wishlist'), orderBy('addedAt', 'desc'));
    return onSnapshot(
      q,
      (snap) => {
        setItems(snap.docs.map((d) => ({ ...d.data(), id: d.id })));
        setLoading(false);
      },
      (err) => {
        console.error('Wishlist listener failed', err);
        setLoading(false);
      },
    );
  }, [uid]);

  const ids = useMemo(() => new Set(items.map((i) => i.id)), [items]);

  const toggle = useCallback(
    async (place) => {
      const ref = doc(db, 'users', uid, 'wishlist', place.id);
      if (ids.has(place.id)) {
        await deleteDoc(ref);
        return false;
      }
      await setDoc(ref, { ...toSavedPlace(place), addedAt: serverTimestamp() });
      return true;
    },
    [uid, ids],
  );

  return { items, ids, loading, toggle };
}
