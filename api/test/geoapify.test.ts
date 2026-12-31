
import { describe, expect, it, vi } from 'vitest';
import { GeoapifyClient, featureToPlace } from '../src/services/geoapify.js';
import fixture from './fixtures/geoapify-restaurants.json' with { type: 'json' };

describe('featureToPlace', () => {
  it('maps a rich feature', () => {
    const p = featureToPlace(fixture.features[0], 'restaurants');
    expect(p).toMatchObject({
      id: 'restaurants:abc123',
      name: 'Cafe Mondegar',
      lat: 18.9226,
      lng: 72.8325,
      city: 'Mumbai',
      website: 'https://example.com/mondegar',
      phone: '+91 22 0000 0000',
      openingHours: 'Mo-Su 08:00-23:30',
      cuisine: ['international', 'continental'],
      address: '5A, Metro House, Colaba, Mumbai 400001, India',
    });
    expect(p?.quality).toBe(5);
  });

  it('drops unnamed features and falls back to the formatted address', () => {
    expect(featureToPlace(fixture.features[1], 'restaurants')).toBeNull();
    const plain = featureToPlace(fixture.features[2], 'restaurants');
    expect(plain).toMatchObject({
      name: 'Plain Diner',
      address: 'Plain Diner, Mumbai',
      website: null,
      quality: 1,
    });
  });
});

describe('GeoapifyClient', () => {
  const bounds = { west: 72.8, south: 18.9, east: 72.85, north: 18.95 };

  it('sends rect in west,south,east,north order and flags a full page as truncated', async () => {
    const fetchImpl = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => fixture,
    });
    const client = new GeoapifyClient('KEY', fetchImpl as unknown as typeof fetch);
    const out = await client.fetchTile('restaurants', bounds, 3);

    const url = new URL(fetchImpl.mock.calls[0]![0] as string);
    expect(url.searchParams.get('filter')).toBe('rect:72.8,18.9,72.85,18.95');
    expect(url.searchParams.get('categories')).toBe('catering.restaurant');
    expect(url.searchParams.get('apiKey')).toBe('KEY');
    expect(out.places).toHaveLength(2);
    expect(out.truncated).toBe(true);
  });

  it('maps 429 to a 503 and other failures to 502', async () => {
    const mk = (status: number) =>
      new GeoapifyClient(
        'K',
        vi.fn().mockResolvedValue({ ok: false, status }) as unknown as typeof fetch,
      );

    await expect(mk(429).fetchTile('hotels', bounds, 10))
      .rejects.toMatchObject({ status: 503, code: 'UPSTREAM_RATE_LIMITED' });

    await expect(mk(500).fetchTile('hotels', bounds, 10))
      .rejects.toMatchObject({ status: 502 });
  });

  it('aborts a request when the timeout is reached', async () => {
    const fetchImpl = vi.fn((_url: string, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          reject(new DOMException('The operation was aborted', 'AbortError'));
        });
      }),
    );

    const client = new GeoapifyClient(
      'KEY',
      fetchImpl as unknown as typeof fetch,
      10,
    );

    await expect(client.fetchTile('restaurants', bounds, 10))
      .rejects.toMatchObject({
        status: 504,
        code: 'UPSTREAM_TIMEOUT',
      });
  });

  it('preserves external request cancellation without reporting a timeout', async () => {
    const fetchImpl = vi.fn((_url: string, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          reject(new DOMException('The operation was aborted', 'AbortError'));
        });
      }),
    );

    const client = new GeoapifyClient(
      'KEY',
      fetchImpl as unknown as typeof fetch,
      1000,
    );

    const controller = new AbortController();
    const request = client.fetchTile('restaurants', bounds, 10, controller.signal);

    controller.abort();

    await expect(request).rejects.toMatchObject({ name: 'AbortError' });
  });

  it('paginates until a short page is returned', async () => {
    const fetchImpl = vi.fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          features: Array.from({ length: 3 }, (_, i) => ({
            type: 'Feature',
            properties: {
              name: `Place ${i}`,
              place_id: `id-${i}`,
              lat: 18.92,
              lon: 72.83,
            },
          })),
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          features: [{
            type: 'Feature',
            properties: {
              name: 'Place 4',
              place_id: 'id-4',
              lat: 18.92,
              lon: 72.83,
            },
          }],
        }),
      });

    const client = new GeoapifyClient(
      'KEY',
      fetchImpl as unknown as typeof fetch,
      1000,
      3,
    );

    const out = await client.fetchTile('restaurants', bounds, 3);

    expect(fetchImpl).toHaveBeenCalledTimes(2);
    expect(out.places).toHaveLength(4);
    expect(out.truncated).toBe(false);

    const firstUrl = new URL(fetchImpl.mock.calls[0]![0] as string);
    const secondUrl = new URL(fetchImpl.mock.calls[1]![0] as string);

    expect(firstUrl.searchParams.get('offset')).toBe('0');
    expect(secondUrl.searchParams.get('offset')).toBe('3');
  });

  it('marks a tile truncated when the configured page cap is reached', async () => {
    const page = {
      ok: true,
      status: 200,
      json: async () => ({
        features: Array.from({ length: 3 }, (_, i) => ({
          type: 'Feature',
          properties: {
            name: `Place ${i}`,
            place_id: `id-${i}`,
            lat: 18.92,
            lon: 72.83,
          },
        })),
      }),
    };

    const fetchImpl = vi.fn()
      .mockResolvedValue(page)
      .mockResolvedValue(page);

    const client = new GeoapifyClient(
      'KEY',
      fetchImpl as unknown as typeof fetch,
      1000,
      2,
    );

    const out = await client.fetchTile('restaurants', bounds, 3);

    expect(fetchImpl).toHaveBeenCalledTimes(2);
    expect(out.truncated).toBe(true);
  });

  it('deduplicates places across pages', async () => {
    const feature = {
      type: 'Feature',
      properties: {
        name: 'Repeated Place',
        place_id: 'same-id',
        lat: 18.92,
        lon: 72.83,
      },
    };

    const fetchImpl = vi.fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ features: [feature, feature] }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ features: [] }),
      });

    const client = new GeoapifyClient(
      'KEY',
      fetchImpl as unknown as typeof fetch,
      1000,
      2,
    );

    const out = await client.fetchTile('restaurants', bounds, 2);

    expect(out.places).toHaveLength(1);
    expect(out.truncated).toBe(false);
  });

  it('checks and counts each paginated HTTP request through the request gate', async () => {
    const fetchImpl = vi.fn()
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ features: [{ properties: { name: 'A', place_id: 'a', lat: 1, lon: 2 } }, { properties: { name: 'B', place_id: 'b', lat: 1, lon: 2 } }] }) })
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ features: [] }) });
    const gate = vi.fn().mockResolvedValue(true);
    const client = new GeoapifyClient('KEY', fetchImpl as unknown as typeof fetch, 1000, 3);
    await client.fetchTile('restaurants', bounds, 2, undefined, gate);
    expect(gate).toHaveBeenCalledTimes(2);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

});
