import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('../config', () => ({ config: { apiUrl: 'http://api.test' } }));
import { ApiError } from './apiClient';
import { fetchPlaces } from './placesApi';
import { addToWishlist, fetchWishlistIds } from './wishlistApi';

const respond = (body, status = 200) =>
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: status < 400, status, json: async () => body }));
const bounds = { sw: { lat: 19, lng: 72.8 }, ne: { lat: 19.1, lng: 72.9 } };

afterEach(() => vi.unstubAllGlobals());

describe('fetchPlaces', () => {
  it('maps map bounds onto the API query and sends no auth header', async () => {
    respond({ data: [], meta: {} });
    await fetchPlaces({ type: 'hotels', bounds });
    const [url, init] = fetch.mock.calls[0];
    const q = new URL(url).searchParams;
    expect(url).toContain('http://api.test/api/places?');
    expect(Object.fromEntries(q)).toMatchObject({ type: 'hotels', west: '72.8', south: '19', east: '72.9', north: '19.1' });
    expect(init.headers).toBeUndefined();
  });
  it('shrinks a too-large viewport so the API does not reject it', async () => {
    respond({ data: [], meta: {} });
    await fetchPlaces({ type: 'hotels', bounds: { sw: { lat: 10, lng: 70 }, ne: { lat: 20, lng: 80 } } });
    const q = new URL(fetch.mock.calls[0][0]).searchParams;
    expect(Number(q.get('east')) - Number(q.get('west'))).toBeCloseTo(0.5);
  });
  it('turns API error bodies into ApiError with the server message', async () => {
    respond({ error: { code: 'VALIDATION_ERROR', message: 'Invalid request' } }, 400);
    await expect(fetchPlaces({ type: 'hotels', bounds })).rejects.toMatchObject({ status: 400, code: 'VALIDATION_ERROR', message: 'Invalid request' });
  });
  it('uses a friendly message for 429 and for network failure', async () => {
    respond({}, 429);
    await expect(fetchPlaces({ type: 'hotels', bounds })).rejects.toThrow(/Too many requests/);
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('fail')));
    const err = await fetchPlaces({ type: 'hotels', bounds }).catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err.code).toBe('NETWORK');
  });
});

describe('wishlist api', () => {
  it('sends the bearer token and unwraps ids', async () => {
    respond({ ids: ['restaurants:a'] });
    await expect(fetchWishlistIds('tok')).resolves.toEqual(['restaurants:a']);
    expect(fetch.mock.calls[0][1].headers).toEqual({ Authorization: 'Bearer tok' });
  });
  it('PUTs the URL-encoded place id and handles 204', async () => {
    respond(null, 204);
    await expect(addToWishlist('tok', 'restaurants:abc/def')).resolves.toBeNull();
    const [url, init] = fetch.mock.calls[0];
    expect(url).toBe('http://api.test/api/wishlist/restaurants%3Aabc%2Fdef');
    expect(init.method).toBe('PUT');
  });
});
