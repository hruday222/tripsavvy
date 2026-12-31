import type { Logger } from 'pino';
import type { Bounds, Place, PlaceType } from '../types.js';
import { ProviderBudgetExceededError, type PlaceProvider } from './geoapify.js';
import type { PlacesRepo } from './repo.js';
import { type Tile, nearestTiles, tileBounds, tileKey, tilesForBounds } from './tiles.js';
import { CATEGORY_VERSION, EMPTY_TILE_TTL_MS } from './tileVersion.js';

export interface PlacesQuery {
  type: PlaceType;
  bounds: Bounds;
  limit: number;
  offset: number;
  center?: { lat: number; lng: number };
}

export interface PlacesResult {
  data: Place[];
  meta: {
    total: number;
    limit: number;
    offset: number;
    tilesFetched: number;
    /** Tiles that needed fetching but failed (provider error / rate limit). Results may be incomplete. */
    tilesFailed: number;
    /** Tiles still uncached because the view needed more than the per-request cap; a later pan fills them in. */
    tilesPending: number;
    /** Tiles where the provider returned a full page, so more places may exist than we stored. */
    truncatedTiles: number;
    providerPaused: boolean;
  };
}

export interface PlacesServiceOptions {
  tileDeg: number;
  tileTtlMs: number;
  truncatedTileTtlMs: number;
  maxTilesPerRequest: number;
  providerLimit: number;
  dailyProviderBudget?: number;
  providerIntervalMs?: number;
}

export interface PlacesService {
  getPlaces(q: PlacesQuery): Promise<PlacesResult>;
}

export function createPlacesService(
  repo: PlacesRepo,
  provider: PlaceProvider,
  opts: PlacesServiceOptions,
  logger: Logger,
  now: () => number = Date.now,
): PlacesService {
  // Coalesce identical tile work and serialize provider dispatches across this process.
  const inflight = new Map<string, Promise<{ truncated: boolean }>>();
  const intervalMs = opts.providerIntervalMs ?? 200;
  let nextDispatchAt = 0;
  let scheduler = Promise.resolve();
  let budgetDay = new Date(now()).toISOString().slice(0, 10);
  let dailyRequests = 0;

  async function beforeProviderRequest(): Promise<boolean> {
    let allowed = false;
    const turn = scheduler.then(async () => {
      const day = new Date(now()).toISOString().slice(0, 10);
      if (day !== budgetDay) { budgetDay = day; dailyRequests = 0; }
      if (opts.dailyProviderBudget && dailyRequests >= opts.dailyProviderBudget) return;
      const waitMs = Math.max(0, nextDispatchAt - now());
      if (waitMs > 0) await new Promise((resolve) => setTimeout(resolve, waitMs));
      const currentDay = new Date(now()).toISOString().slice(0, 10);
      if (currentDay !== budgetDay) { budgetDay = currentDay; dailyRequests = 0; }
      if (opts.dailyProviderBudget && dailyRequests >= opts.dailyProviderBudget) return;
      dailyRequests++;
      nextDispatchAt = now() + intervalMs;
      allowed = true;
    });
    scheduler = turn.catch(() => undefined);
    await turn;
    return allowed;
  }

  async function loadTile(type: PlaceType, tile: Tile, beforeRequest: () => Promise<boolean>): Promise<{ truncated: boolean }> {
    const key = `${type}/${tileKey(tile)}`;
    const existing = inflight.get(key);
    if (existing) return existing;

    const job = (async () => {
      const { places, truncated } = await provider.fetchTile(
        type, tileBounds(tile, opts.tileDeg), opts.providerLimit, undefined, beforeRequest,
      );
      await repo.saveTile(type, tile, places, truncated);
      return { truncated };
    })().finally(() => inflight.delete(key));

    inflight.set(key, job);
    return job;
  }

  return {
    async getPlaces({ type, bounds, limit, offset, center: requestedCenter }) {
      const tiles = tilesForBounds(bounds, opts.tileDeg);
      const fetched = await repo.fetchedTiles(type, tiles);

      const needed = tiles.filter((t) => {
        const cached = fetched.get(tileKey(t));

        if (!cached) return true;

        if (cached.categoryVersion < CATEGORY_VERSION) return true;

        // Truncated responses keep their existing shorter TTL, even when empty.
        const ttl = cached.truncated
          ? opts.truncatedTileTtlMs
          : cached.resultCount === 0
            ? EMPTY_TILE_TTL_MS
            : opts.tileTtlMs;

        return now() - cached.fetchedAt.getTime() > ttl;
      });

      const boundsCenter = { lat: (bounds.south + bounds.north) / 2, lng: (bounds.west + bounds.east) / 2 };
      const toFetch = nearestTiles(needed, boundsCenter, opts.tileDeg, opts.maxTilesPerRequest);

      let tilesFailed = 0;
      let tilesFetched = 0;
      let providerPaused = false;
      let rateLimited = false;
      let providerRequests = 0;
      const results: Array<{ status: 'fulfilled'; value: { truncated: boolean } } | { status: 'rejected'; reason: unknown } | null> = [];
      const requestGate = async () => {
        const allowed = await beforeProviderRequest();
        if (allowed) providerRequests++;
        return allowed;
      };

      for (const tile of toFetch) {
        if (providerPaused || rateLimited) { results.push(null); continue; }
        try {
          const value = await loadTile(type, tile, requestGate);
          tilesFetched++;
          results.push({ status: 'fulfilled', value });
        } catch (reason) {
          if (reason instanceof ProviderBudgetExceededError) {
            providerPaused = true;
            results.push(null);
            continue;
          }
          tilesFailed++;
          if ((reason as { code?: string })?.code === 'UPSTREAM_RATE_LIMITED') rateLimited = true;
          results.push({ status: 'rejected', reason });
          logger.warn({ err: reason, tile, type }, 'tile fetch failed');
        }
      }
      if (rateLimited) providerPaused = true;
      logger.info({ providerRequests, providerPaused, rateLimited }, 'places provider request usage');

      // Start with truncation metadata from previously cached tiles.
      const truncationByTile = new Map(
        tiles.map((tile) => [
          tileKey(tile),
          fetched.get(tileKey(tile))?.truncated ?? false,
        ]),
      );

      results.forEach((result, i) => {
        const tile = toFetch[i];
        if (!tile || !result) return;
        const key = tileKey(tile);
        if (result.status === 'fulfilled') truncationByTile.set(key, result.value.truncated);
      });

      const truncatedTiles = [...truncationByTile.values()]
        .filter(Boolean).length;

      const center = requestedCenter ?? boundsCenter;
      const { rows, total } = await repo.query(type, bounds, limit, offset, center);
      return {
        data: rows,
        meta: {
          total,
          limit,
          offset,
          tilesFetched,
          tilesFailed,
          tilesPending: Math.max(0, needed.length - tilesFetched - tilesFailed),
          truncatedTiles,
          providerPaused,
        },
      };
    },
  };
}
