
import { pino } from 'pino';
import { describe, expect, it, vi } from 'vitest';
import type { PlaceProvider } from '../src/services/geoapify.js';
import { createPlacesService } from '../src/services/placesService.js';
import { CATEGORY_VERSION, EMPTY_TILE_TTL_MS } from '../src/services/tileVersion.js';
import type { FetchedTile, PlacesRepo } from '../src/services/repo.js';
import { type Tile, tileKey, tilesForBounds } from '../src/services/tiles.js';
import type { Bounds, Place, PlaceType } from '../src/types.js';

const logger = pino({ level: 'silent' });
const opts = {
  tileDeg: 0.05,
  tileTtlMs: 1000 * 60 * 60,
  truncatedTileTtlMs: 1000 * 60 * 10,
  maxTilesPerRequest: 2,
  providerLimit: 100,
};
// ~3 tiles wide, 1 tall
const bounds = { west: 72.81, south: 18.91, east: 72.94, north: 18.93 };
const query = { type: 'restaurants' as const, bounds, limit: 50, offset: 0 };

const place = (id: string): Place => ({
  id, type: 'restaurants', name: id, lat: 18.92, lng: 72.85, categories: [], address: null, city: null,
  website: null, phone: null, openingHours: null, cuisine: [], quality: 0,
});

function fakeRepo(initial: Record<string, FetchedTile> = {}) {
  const fetched = new Map(Object.entries(initial));
  const saved: Tile[] = [];

  const repo: PlacesRepo = {
    fetchedTiles: async () => fetched,
    saveTile: async (_type, tile, _places, truncated) => {
      saved.push(tile);
      fetched.set(tileKey(tile), {
        fetchedAt: new Date(),
        truncated,
        resultCount: _places.length,
        categoryVersion: CATEGORY_VERSION,
      });
    },
    query: vi.fn(async () => ({ rows: [place('a')], total: 1 })),
    ping: async () => undefined,
  };

  return { repo, saved, fetched };
}

function freshTile(
  truncated = false,
  fetchedAt = new Date(),
  resultCount = 1,
  categoryVersion = CATEGORY_VERSION,
): FetchedTile {
  return { fetchedAt, truncated, resultCount, categoryVersion };
}

describe('placesService', () => {
  it('passes an explicit centre to the repository, falling back to the bounds centre', async () => {
    const provider: PlaceProvider = { fetchTile: vi.fn().mockResolvedValue({ places: [], truncated: false }) };
    const { repo } = fakeRepo();
    const svc = createPlacesService(repo, provider, opts, logger);
    await svc.getPlaces(query);
    expect(repo.query).toHaveBeenCalledWith('restaurants', bounds, 50, 0, { lat: 18.92, lng: 72.875 });
    await svc.getPlaces({ ...query, center: { lat: 19.01, lng: 72.88 }, offset: 50 });
    expect(repo.query).toHaveBeenLastCalledWith('restaurants', bounds, 50, 50, { lat: 19.01, lng: 72.88 });
  });

  it('fetches only the nearest uncached tiles, up to the per-request cap, and reports the rest as pending', async () => {
    const provider: PlaceProvider = { fetchTile: vi.fn().mockResolvedValue({ places: [place('a')], truncated: false }) };
    const { repo, saved } = fakeRepo();
    const res = await createPlacesService(repo, provider, opts, logger).getPlaces(query);

    expect(saved).toHaveLength(2);
    expect(res.meta).toMatchObject({ tilesFetched: 2, tilesFailed: 0, tilesPending: 1 });
  });

  it('does not call the provider for fresh tiles, but refetches stale ones', async () => {
    const provider: PlaceProvider = {
      fetchTile: vi.fn().mockResolvedValue({ places: [place('a')], truncated: false }),
    };
    const now = Date.now();
    const first = fakeRepo();
    const svc0 = createPlacesService(first.repo, provider, { ...opts, maxTilesPerRequest: 10 }, logger, () => now);
    await svc0.getPlaces(query);
    const calls = (provider.fetchTile as ReturnType<typeof vi.fn>).mock.calls.length;
    expect(calls).toBe(3);

    await svc0.getPlaces(query);
    expect((provider.fetchTile as ReturnType<typeof vi.fn>).mock.calls.length).toBe(calls);

    const later = createPlacesService(
      first.repo,
      provider,
      { ...opts, maxTilesPerRequest: 10 },
      logger,
      () => now + opts.tileTtlMs + 60_000,
    );
    await later.getPlaces(query);
    expect((provider.fetchTile as ReturnType<typeof vi.fn>).mock.calls.length).toBe(calls + 3);
  });


  it('refetches empty tiles only after the 24-hour empty-tile TTL expires', async () => {
    const tiles = tilesForBounds(bounds, opts.tileDeg);
    const now = Date.now();
    const initial = Object.fromEntries(
      tiles.map((tile) => [tileKey(tile), freshTile(false, new Date(now - EMPTY_TILE_TTL_MS + 1), 0)]),
    );
    const provider: PlaceProvider = {
      fetchTile: vi.fn().mockResolvedValue({ places: [], truncated: false }),
    };
    const { repo } = fakeRepo(initial);

    await createPlacesService(repo, provider, { ...opts, maxTilesPerRequest: 10 }, logger, () => now).getPlaces(query);
    expect(provider.fetchTile).not.toHaveBeenCalled();

    const stale = Object.fromEntries(
      tiles.map((tile) => [tileKey(tile), freshTile(false, new Date(now - EMPTY_TILE_TTL_MS - 1), 0)]),
    );
    const staleRepo = fakeRepo(stale);
    await createPlacesService(staleRepo.repo, provider, { ...opts, maxTilesPerRequest: 10 }, logger, () => now).getPlaces(query);
    expect(provider.fetchTile).toHaveBeenCalledTimes(3);
  });

  it('refetches tiles cached with an older category version immediately', async () => {
    const tiles = tilesForBounds(bounds, opts.tileDeg);
    const initial = Object.fromEntries(
      tiles.map((tile) => [tileKey(tile), freshTile(false, new Date(), 5, CATEGORY_VERSION - 1)]),
    );
    const provider: PlaceProvider = {
      fetchTile: vi.fn().mockResolvedValue({ places: [place('fresh')], truncated: false }),
    };
    const { repo } = fakeRepo(initial);

    const result = await createPlacesService(
      repo, provider, { ...opts, maxTilesPerRequest: 10 }, logger,
    ).getPlaces(query);

    expect(provider.fetchTile).toHaveBeenCalledTimes(3);
    expect(result.meta.tilesFetched).toBe(3);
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
      fetchTile: vi.fn().mockImplementation(async () => {
        await gate;
        return { places: [], truncated: false };
      }),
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

  it('counts truncated tiles fetched during the current request', async () => {
    const provider: PlaceProvider = { fetchTile: vi.fn().mockResolvedValue({ places: [], truncated: true }) };
    const { repo } = fakeRepo();
    const res = await createPlacesService(repo, provider, opts, logger).getPlaces(query);
    expect(res.meta.truncatedTiles).toBe(2);
  });

  it('reports truncation metadata from previously cached tiles', async () => {
    const tiles = tilesForBounds(bounds, opts.tileDeg);
    const initial = Object.fromEntries(
      tiles.map((tile, index) => [
        tileKey(tile),
        freshTile(index === 0),
      ]),
    );
    const provider: PlaceProvider = {
      fetchTile: vi.fn().mockResolvedValue({ places: [], truncated: false }),
    };
    const { repo } = fakeRepo(initial);

    const res = await createPlacesService(
      repo,
      provider,
      { ...opts, maxTilesPerRequest: 10 },
      logger,
    ).getPlaces(query);

    expect(provider.fetchTile).not.toHaveBeenCalled();
    expect(res.meta.truncatedTiles).toBe(1);
  });

  it('clears cached truncation metadata after a successful refetch returns complete results', async () => {
    const tiles = tilesForBounds(bounds, opts.tileDeg);
    const now = Date.now();
    const initial = Object.fromEntries(
      tiles.map((tile, index) => [
        tileKey(tile),
        freshTile(index === 0, new Date(now - opts.tileTtlMs - 1)),
      ]),
    );
    const provider: PlaceProvider = {
      fetchTile: vi.fn().mockResolvedValue({ places: [], truncated: false }),
    };
    const { repo } = fakeRepo(initial);

    const res = await createPlacesService(
      repo,
      provider,
      { ...opts, maxTilesPerRequest: 10 },
      logger,
      () => now,
    ).getPlaces(query);

    expect(res.meta.tilesFetched).toBe(3);
    expect(res.meta.truncatedTiles).toBe(0);
  });

  it('preserves cached truncation metadata when a refetch fails', async () => {
    const tiles = tilesForBounds(bounds, opts.tileDeg);
    const now = Date.now();
    const initial = Object.fromEntries(
      tiles.map((tile, index) => [
        tileKey(tile),
        freshTile(index === 0, new Date(now - opts.tileTtlMs - 1)),
      ]),
    );
    const provider: PlaceProvider = {
      fetchTile: vi.fn().mockRejectedValue(new Error('boom')),
    };
    const { repo } = fakeRepo(initial);

    const res = await createPlacesService(
      repo,
      provider,
      { ...opts, maxTilesPerRequest: 10 },
      logger,
      () => now,
    ).getPlaces(query);

    expect(res.meta.tilesFailed).toBe(3);
    expect(res.meta.truncatedTiles).toBe(1);
  });

  it('refetches truncated tiles after their shorter TTL expires', async () => {
    const tiles = tilesForBounds(bounds, opts.tileDeg);
    const now = Date.now();

    const initial = Object.fromEntries(
      tiles.map((tile) => [
        tileKey(tile),
        freshTile(true, new Date(now - opts.truncatedTileTtlMs - 1000)),
      ]),
    );

    const provider: PlaceProvider = {
      fetchTile: vi.fn().mockResolvedValue({
        places: [],
        truncated: false,
      }),
    };

    const { repo } = fakeRepo(initial);

    const res = await createPlacesService(
      repo,
      provider,
      { ...opts, maxTilesPerRequest: 10 },
      logger,
      () => now,
    ).getPlaces(query);

    expect(provider.fetchTile).toHaveBeenCalledTimes(3);
    expect(res.meta.tilesFetched).toBe(3);
    expect(res.meta.truncatedTiles).toBe(0);
  });

  it('pauses provider calls when the daily HTTP request budget is exhausted', async () => {
    const provider: PlaceProvider = {
      fetchTile: vi.fn(async (_type: PlaceType, _bounds: Bounds, _limit: number, _signal?: AbortSignal, beforeRequest?: () => Promise<boolean>) => {
        if (beforeRequest && !(await beforeRequest())) {
          const { ProviderBudgetExceededError } = await import('../src/services/geoapify.js');
          throw new ProviderBudgetExceededError();
        }
        return { places: [], truncated: false };
      }),
    };
    const { repo } = fakeRepo();
    const result = await createPlacesService(
      repo, provider, { ...opts, maxTilesPerRequest: 10, dailyProviderBudget: 1, providerIntervalMs: 0 }, logger,
    ).getPlaces(query);

    expect(provider.fetchTile).toHaveBeenCalledTimes(2);
    expect(result.meta).toMatchObject({ tilesFetched: 1, tilesPending: 2, providerPaused: true });
  });

  it('stops starting tiles after the provider returns HTTP 429', async () => {
    const provider: PlaceProvider = {
      fetchTile: vi.fn().mockRejectedValue({ code: 'UPSTREAM_RATE_LIMITED' }),
    };
    const { repo } = fakeRepo();
    const result = await createPlacesService(
      repo, provider, { ...opts, maxTilesPerRequest: 10, providerIntervalMs: 0 }, logger,
    ).getPlaces(query);

    expect(provider.fetchTile).toHaveBeenCalledTimes(1);
    expect(result.meta).toMatchObject({ tilesFailed: 1, tilesPending: 2, providerPaused: true });
  });

});
