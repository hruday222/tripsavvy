import type { Logger } from 'pino';
import type { Bounds, Place, PlaceType } from '../types.js';
import type { PlaceProvider } from './geoapify.js';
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
  };
}

export interface PlacesServiceOptions {
  tileDeg: number;
  tileTtlMs: number;
  truncatedTileTtlMs: number;
  maxTilesPerRequest: number;
  providerLimit: number;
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
  // Request coalescing: two simultaneous requests for the same uncached tile share one provider call.
  const inflight = new Map<string, Promise<{ truncated: boolean }>>();

  async function loadTile(type: PlaceType, tile: Tile): Promise<{ truncated: boolean }> {
    const key = `${type}/${tileKey(tile)}`;
    const existing = inflight.get(key);
    if (existing) return existing;

    const job = (async () => {
      const { places, truncated } = await provider.fetchTile(type, tileBounds(tile, opts.tileDeg), opts.providerLimit);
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

      const results = await Promise.allSettled(toFetch.map((t) => loadTile(type, t)));
      let tilesFailed = 0;

      // Start with truncation metadata from previously cached tiles.
      const truncationByTile = new Map(
        tiles.map((tile) => [
          tileKey(tile),
          fetched.get(tileKey(tile))?.truncated ?? false,
        ]),
      );

      results.forEach((result, i) => {
        const tile = toFetch[i];

        if (!tile) return;

        const key = tileKey(tile);

        if (result.status === 'rejected') {
          tilesFailed++;
          logger.warn(
            { err: result.reason, tile, type },
            'tile fetch failed',
          );
        } else {
          truncationByTile.set(key, result.value.truncated);
        }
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
          tilesFetched: toFetch.length - tilesFailed,
          tilesFailed,
          tilesPending: needed.length - toFetch.length,
          truncatedTiles,
        },
      };
    },
  };
}
