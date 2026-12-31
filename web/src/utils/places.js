// The API caps a request at 0.5° per side; larger map views are shrunk around their centre.
export const MAX_SPAN_DEG = 0.5;

export function clampBounds(bounds, max = MAX_SPAN_DEG) {
  const fit = (lo, hi) => {
    if (hi - lo <= max) return [lo, hi];
    const mid = (lo + hi) / 2;
    return [mid - max / 2, mid + max / 2];
  };
  const [south, north] = fit(bounds.sw.lat, bounds.ne.lat);
  const [west, east] = fit(bounds.sw.lng, bounds.ne.lng);
  return { sw: { lat: south, lng: west }, ne: { lat: north, lng: east } };
}

/** Round bounds so tiny pans reuse the same cache key. */
export function boundsKey(bounds) {
  if (!bounds) return null;
  const r = (n) => Math.round(n * 1000) / 1000;
  return [r(bounds.sw.lat), r(bounds.sw.lng), r(bounds.ne.lat), r(bounds.ne.lng)].join(',');
}

/** "catering.restaurant.thai" -> "Thai"; "accommodation.hotel" -> "Hotel". */
export function humanizeCategory(category) {
  const last = String(category ?? '').split('.').pop().replace(/_/g, ' ').trim();
  return last ? last[0].toUpperCase() + last.slice(1) : '';
}

/** Chips for a card: cuisines for restaurants, otherwise the most specific categories. Max 3, no duplicates. */
export function placeTags(place) {
  const raw = place.cuisine?.length ? place.cuisine : (place.categories ?? []).map(humanizeCategory);
  return [...new Set(raw.map((t) => String(t).replace(/_/g, ' ')).filter(Boolean))].slice(0, 3);
}

/** Human message when the API says results are partial, or null. */
export function partialNotice(meta, { isLoadingMore = false } = {}) {
  if (!meta) return null;
  if (meta.providerPaused) return 'Showing saved places only.';
  if (meta.tilesPending > 0 && isLoadingMore) return 'Loading more of this area...';
  if (meta.tilesFailed > 0) return 'Some areas could not be loaded right now. Results may be incomplete; try again shortly.';
  if (meta.tilesPending > 0) return 'Some areas are still unavailable. Search this area again to load more.';
  return null;
}