import { boundsKey, dedupeById, filterByMinRating, normalizePlace, sortPlaces, toSavedPlace } from './places';

const raw = { location_id: '1', name: ' Cafe  ', latitude: '16.8', longitude: '96.1', rating: '4.5', num_reviews: '120', photo: { images: { large: { url: 'x.jpg' } } }, cuisine: [{ name: 'Thai' }] };

describe('normalizePlace', () => {
  it('converts string fields to numbers and trims the name', () => {
    expect(normalizePlace(raw)).toMatchObject({ id: '1', name: 'Cafe', lat: 16.8, lng: 96.1, rating: 4.5, reviews: 120, photo: 'x.jpg', cuisines: ['Thai'] });
  });
  it('drops ads (no name) and records with bad coordinates', () => {
    expect(normalizePlace({ ad_position: 1 })).toBeNull();
    expect(normalizePlace({ name: 'X', latitude: 'abc', longitude: '1' })).toBeNull();
  });
});

describe('filtering and sorting', () => {
  const places = [{ id: 'a', rating: 3, reviews: 10 }, { id: 'b', rating: 4.5, reviews: 5 }, { id: 'c', rating: 4, reviews: 50 }];
  it('keeps places at or above the threshold (inclusive)', () => {
    expect(filterByMinRating(places, 4).map((p) => p.id)).toEqual(['b', 'c']);
    expect(filterByMinRating(places, 0)).toHaveLength(3);
  });
  it('sorts without mutating the input', () => {
    expect(sortPlaces(places, 'rating').map((p) => p.id)).toEqual(['b', 'c', 'a']);
    expect(sortPlaces(places, 'reviews').map((p) => p.id)).toEqual(['c', 'a', 'b']);
    expect(places.map((p) => p.id)).toEqual(['a', 'b', 'c']);
  });
  it('dedupes by id', () => {
    expect(dedupeById([{ id: '1' }, { id: '1' }, { id: '2' }])).toHaveLength(2);
  });
});

describe('toSavedPlace', () => {
  it('never produces undefined values (Firestore rejects them)', () => {
    const saved = toSavedPlace({ id: '1', name: 'A', lat: 1, lng: 2 });
    expect(Object.values(saved).every((v) => v !== undefined)).toBe(true);
  });
});

describe('boundsKey', () => {
  it('treats tiny pans as the same cache key', () => {
    const a = { sw: { lat: 1.00001, lng: 2.00001 }, ne: { lat: 3, lng: 4 } };
    const b = { sw: { lat: 1.00002, lng: 2.00002 }, ne: { lat: 3, lng: 4 } };
    expect(boundsKey(a)).toBe(boundsKey(b));
  });
});
