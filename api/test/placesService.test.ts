import { pino } from 'pino';
import { describe, expect, it, vi } from 'vitest';
import type { PlaceProvider } from '../src/services/geoapify.js';
import { createPlacesService } from '../src/services/placesService.js';
import type { PlacesRepo } from '../src/services/repo.js';
import { type Tile, tileKey } from '../src/services/tiles.js';
import type { Place } from '../src/types.js';

const logger = pino({ level: 'silent' });
const opts = { tileDeg: 0.05, tileTtlMs: 1000 * 60 * 60, maxTilesPerRequest: 2, providerLimit: 100 };
// ~3 tiles wide, 1 tall
const bounds = { west: 72.81, south: 18.91, east: 72.94, north: 18.93 };
const query = { type: 'restaurants' as const, bounds, limit: 50, offset: 0 };

const place = (id: string): Place => ({
  id, type: 'restaurants', name: id, lat: 18.92, lng: 72.85, categories: [], address: null, city: null,
  website: null, phone: null, openingHours: null, cuisine: [], quality: 0,
});

function fakeRepo(initial: Record<string, Date> = {}) {
  const fetched = new Map(Object.entries(initial));
  const saved: Tile[] = [];
  const repo: PlacesRepo = {
    fetchedTiles: async () => fetched,
    saveTile: async (_t, tile) => { saved.push(tile); fetched.set(tileKey(tile), new Date()); },
    query: async () => ({ rows: [place('a')], total: 1 }),
    ping: async () => undefined,
  };
  return { repo, saved };
}

describe('placesService', () => {
  it('fetches only the nearest uncached tiles, up to the per-request cap, and reports the rest as pending', async () => {
    const provider: PlaceProvider = { fetchTile: vi.fn().mockResolvedValue({ places: [place('a')], truncated: false }) };
    const { repo, saved } = fakeRepo();
    const res = await createPlacesService(repo, provider, opts, logger).getPlaces(query);

    expect(saved).toHaveLength(2);
    expect(res.meta).toMatchObject({ tilesFetched: 2, tilesFailed: 0, tilesPending: 1 });
  });

  it('does not call the provider for fresh tiles, but refetches stale ones', async () => {
    const provider: PlaceProvider = { fetchTile: vi.fn().mockResolvedValue({ places: [], truncated: false }) };
    const now = Date.now();
    // Prime every tile in view as fresh
    const first = fakeRepo();
    const svc0 = createPlacesService(first.repo, provider, { ...opts, maxTilesPerRequest: 10 }, logger, () => now);
    await svc0.getPlaces(query);
    const calls = (provider.fetchTile as ReturnType<typeof vi.fn>).mock.calls.length;
    expect(calls).toBe(3);

    await svc0.getPlaces(query); // all fresh now
    expect((provider.fetchTile as ReturnType<typeof vi.fn>).mock.calls.length).toBe(calls);

    // Same data, but the clock moved past the TTL
    const later = createPlacesService(first.repo, provider, { ...opts, maxTilesPerRequest: 10 }, logger, () => now + opts.tileTtlMs + 1);
    await later.getPlaces(query);
    expect((provider.fetchTile as ReturnType<typeof vi.fn>).mock.calls.length).toBe(calls + 3);
  });

  it('keeps serving cached data when a tile fetch fails, and reports it', async () => {
    const provider: PlaceProvider = { fetchTile: vi.fn().mockRejectedValue(new Error('boom')) };
    const { repo } = fakeRepo();
    const res = await createPlacesService(repo, provider, opts, logger).getPlaces(query);
    expect(res.data).toHaveLength(1);
    expect(res.meta).toMatchObject({ tilesFetched: 0, tilesFailed: 2 });
  });

  it('coalesces concurrent requests for the same tile into one provider call', async () => {
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    const provider: PlaceProvider = {
      fetchTile: vi.fn().mockImplementation(async () => { await gate; return { places: [], truncated: false }; }),
    };
    const { repo } = fakeRepo();
    const svc = createPlacesService(repo, provider, { ...opts, maxTilesPerRequest: 1 }, logger);
    const a = svc.getPlaces(query);
    const b = svc.getPlaces(query);
    await new Promise((r) => setTimeout(r, 10));
    release();
    await Promise.all([a, b]);
    expect((provider.fetchTile as ReturnType<typeof vi.fn>).mock.calls.length).toBe(1);
  });

  it('counts truncated tiles', async () => {
    const provider: PlaceProvider = { fetchTile: vi.fn().mockResolvedValue({ places: [], truncated: true }) };
    const { repo } = fakeRepo();
    const res = await createPlacesService(repo, provider, opts, logger).getPlaces(query);
    expect(res.meta.truncatedTiles).toBe(2);
  });
});
