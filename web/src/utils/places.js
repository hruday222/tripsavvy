/** Convert a raw Travel Advisor record into the shape the UI uses. Returns null for unusable records (ads, no coords). */
export function normalizePlace(raw) {
  if (!raw || !raw.name) return null;
  const lat = Number(raw.latitude);
  const lng = Number(raw.longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;

  return {
    id: String(raw.location_id ?? `${raw.name}-${lat}-${lng}`),
    name: raw.name.trim(),
    lat,
    lng,
    rating: Number(raw.rating) || 0,
    reviews: Number(raw.num_reviews) || 0,
    price: raw.price_level || raw.price || null,
    ranking: raw.ranking || null,
    photo: raw.photo?.images?.large?.url ?? raw.photo?.images?.original?.url ?? null,
    address: raw.address || null,
    phone: raw.phone || null,
    cuisines: (raw.cuisine ?? []).map((c) => c.name).filter(Boolean),
    webUrl: raw.web_url || null,
    website: raw.website || null,
  };
}

export function dedupeById(places) {
  const seen = new Set();
  return places.filter((p) => (seen.has(p.id) ? false : seen.add(p.id)));
}

export function filterByMinRating(places, min) {
  const threshold = Number(min) || 0;
  return threshold > 0 ? places.filter((p) => p.rating >= threshold) : places;
}

export const SORT_OPTIONS = {
  relevance: 'Relevance',
  rating: 'Highest rated',
  reviews: 'Most reviewed',
};

export function sortPlaces(places, sort) {
  if (sort === 'rating') return [...places].sort((a, b) => b.rating - a.rating || b.reviews - a.reviews);
  if (sort === 'reviews') return [...places].sort((a, b) => b.reviews - a.reviews);
  return places;
}

/** Fields persisted to Firestore. Firestore rejects `undefined`, so everything is null-defaulted. */
export function toSavedPlace(place) {
  const { id, name, lat, lng, rating, reviews, price, ranking, photo, address, phone, cuisines, webUrl, website } = place;
  return {
    id, name,
    lat: lat ?? null,
    lng: lng ?? null,
    rating: rating ?? 0,
    reviews: reviews ?? 0,
    price: price ?? null,
    ranking: ranking ?? null,
    photo: photo ?? null,
    address: address ?? null,
    phone: phone ?? null,
    cuisines: cuisines ?? [],
    webUrl: webUrl ?? null,
    website: website ?? null,
  };
}

/** Round bounds so tiny pans reuse the same cache key. */
export function boundsKey(bounds) {
  if (!bounds) return null;
  const r = (n) => Math.round(n * 1000) / 1000;
  return [r(bounds.sw.lat), r(bounds.sw.lng), r(bounds.ne.lat), r(bounds.ne.lng)].join(',');
}
