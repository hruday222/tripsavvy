import { boundsKey, clampBounds, humanizeCategory, partialNotice, placeTags } from './places';

const box = (s, w, n, e) => ({ sw: { lat: s, lng: w }, ne: { lat: n, lng: e } });

describe('clampBounds', () => {
  it('leaves small boxes alone', () => {
    expect(clampBounds(box(19, 72.8, 19.1, 72.9))).toEqual(box(19, 72.8, 19.1, 72.9));
  });
  it('shrinks oversized boxes around their centre, per axis', () => {
    const out = clampBounds(box(18, 72, 20, 72.2)); // lat span 2, lng span 0.2
    expect(out.sw.lat).toBeCloseTo(18.75);
    expect(out.ne.lat).toBeCloseTo(19.25);
    expect(out.sw.lng).toBe(72); // lng untouched
    expect(out.ne.lng).toBe(72.2);
  });
});

describe('boundsKey', () => {
  it('treats tiny pans as the same cache key', () => {
    expect(boundsKey(box(1.00001, 2.00001, 3, 4))).toBe(boundsKey(box(1.00002, 2.00002, 3, 4)));
  });
  it('is null without bounds', () => expect(boundsKey(null)).toBeNull());
});

describe('humanizeCategory / placeTags', () => {
  it('uses the last, most specific segment', () => {
    expect(humanizeCategory('accommodation.hotel')).toBe('Hotel');
    expect(humanizeCategory('tourism.sights.place_of_worship')).toBe('Place of worship');
    expect(humanizeCategory(undefined)).toBe('');
  });
  it('prefers cuisine, falls back to categories, dedupes and caps at 3', () => {
    expect(placeTags({ cuisine: ['thai', 'thai', 'indian', 'cafe', 'bar'] })).toEqual(['thai', 'indian', 'cafe']);
    expect(placeTags({ cuisine: [], categories: ['tourism.attraction', 'tourism.sights.castle'] })).toEqual(['Attraction', 'Castle']);
  });
});

describe('partialNotice', () => {
  it('prioritizes the saved-only message when the provider is paused', () => {
    expect(partialNotice({ providerPaused: true, tilesPending: 3 })).toBe('Showing saved places only.');
  });

  it('flags failed tiles before pending ones, and is null when complete', () => {
    expect(partialNotice({ tilesFailed: 1, tilesPending: 2 })).toMatch(/could not be loaded/);
    expect(partialNotice({ tilesFailed: 0, tilesPending: 2 })).toMatch(/still unavailable/);
    expect(partialNotice({ tilesFailed: 0, tilesPending: 2 }, { isLoadingMore: true })).toBe('Loading more of this area...');
    expect(partialNotice({ tilesFailed: 0, tilesPending: 0 })).toBeNull();
  });
});