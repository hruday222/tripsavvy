
import type { Knex } from 'knex';
import type { Bounds, Place, PlaceType } from '../types.js';
import { type Tile, tileKey } from './tiles.js';
import { CATEGORY_VERSION } from './tileVersion.js';

export interface FetchedTile {
  fetchedAt: Date;
  truncated: boolean;
  resultCount: number;
  categoryVersion: number;
}

export interface PlacesRepo {
  /** Map of tileKey -> fetched_at for tiles already pulled. */
  fetchedTiles(type: PlaceType, tiles: Tile[]): Promise<Map<string, FetchedTile>>;
  /** Atomically store a tile's places and mark the tile as fetched. */
  saveTile(type: PlaceType, tile: Tile, places: Place[], truncated: boolean): Promise<void>;
  query(type: PlaceType, bounds: Bounds, limit: number, offset: number, center: { lat: number; lng: number }): Promise<{ rows: Place[]; total: number }>;
  ping(): Promise<void>;
}

export interface PlaceRow {
  id: string;
  type: PlaceType;
  name: string;
  lat: number;
  lng: number;
  categories: string[];
  address: string | null;
  city: string | null;
  website: string | null;
  phone: string | null;
  opening_hours: string | null;
  cuisine: string[];
  quality: number;
}

export const toPlace = (r: PlaceRow): Place => ({
  id: r.id,
  type: r.type,
  name: r.name,
  lat: r.lat,
  lng: r.lng,
  categories: r.categories,
  address: r.address,
  city: r.city,
  website: r.website,
  phone: r.phone,
  openingHours: r.opening_hours,
  cuisine: r.cuisine,
  quality: r.quality,
});

const ORPHANED_PLACE_RETENTION_MS = 30 * 24 * 60 * 60 * 1000;

export class KnexPlacesRepo implements PlacesRepo {
  constructor(private readonly db: Knex) { }

  async ping(): Promise<void> {
    await this.db.raw('select 1');
  }

  async fetchedTiles(type: PlaceType, tiles: Tile[]): Promise<Map<string, FetchedTile>> {
    if (tiles.length === 0) return new Map();

    const rows = await this.db('fetched_tiles')
      .where('type', type)
      .andWhere((q) => {
        for (const t of tiles) {
          q.orWhere({ tile_x: t.x, tile_y: t.y });
        }
      })
      .select<{
        tile_x: number;
        tile_y: number;
        fetched_at: Date;
        truncated: boolean;
        result_count: number;
        category_version: number;
      }[]>('tile_x', 'tile_y', 'fetched_at', 'truncated', 'result_count', 'category_version');

    return new Map(
      rows.map((r) => [
        tileKey({ x: r.tile_x, y: r.tile_y }),
        {
          fetchedAt: r.fetched_at,
          truncated: r.truncated,
          resultCount: r.result_count,
          categoryVersion: r.category_version,
        },
      ]),
    );
  }

  async saveTile(
    type: PlaceType,
    tile: Tile,
    places: Place[],
    truncated: boolean,
  ): Promise<void> {
    await this.db.transaction(async (trx) => {
      const rows = places.map((p) => ({
        id: p.id,
        type: p.type,
        name: p.name,
        lat: p.lat,
        lng: p.lng,
        categories: p.categories,
        address: p.address,
        city: p.city,
        website: p.website,
        phone: p.phone,
        opening_hours: p.openingHours,
        cuisine: p.cuisine,
        quality: p.quality,
        updated_at: trx.fn.now(),
        // A rediscovered place is active again.
        orphaned_at: null,
      }));

      for (let i = 0; i < rows.length; i += 200) {
        await trx('places')
          .insert(rows.slice(i, i + 200))
          .onConflict('id')
          .merge();
      }

      // The fetched_tiles row must exist before tile_places rows are inserted,
      // because tile_places has a foreign key to it.
      await trx('fetched_tiles')
        .insert({
          type,
          tile_x: tile.x,
          tile_y: tile.y,
          result_count: places.length,
          truncated,
          category_version: CATEGORY_VERSION,
          fetched_at: trx.fn.now(),
        })
        .onConflict(['type', 'tile_x', 'tile_y'])
        .merge();

      const mappings = places.map((p) => ({
        type,
        tile_x: tile.x,
        tile_y: tile.y,
        place_id: p.id,
      }));

      if (mappings.length > 0) {
        await trx('tile_places')
          .insert(mappings)
          .onConflict(['type', 'tile_x', 'tile_y', 'place_id'])
          .ignore();
      }

      // A truncated result is incomplete. It can add discoveries, but it
      // cannot prove that previously discovered places have disappeared.
      if (!truncated) {
        let deleteQuery = trx('tile_places')
          .where({
            type,
            tile_x: tile.x,
            tile_y: tile.y,
          });

        if (places.length > 0) {
          deleteQuery = deleteQuery.whereNotIn(
            'place_id',
            places.map((p) => p.id),
          );
        }

        const removedRows = (await deleteQuery.delete().returning('place_id')) as
          Array<{ place_id: string }>;

        const removedIds = [...new Set(removedRows.map((r) => r.place_id))];

        if (removedIds.length > 0) {
          // Only places whose last known tile association disappeared become
          // orphaned. Legacy places without mappings are never touched here.
          await trx('places')
            .whereIn('id', removedIds)
            .whereNull('orphaned_at')
            .whereNotExists(function () {
              this.select(trx.raw('1'))
                .from('tile_places')
                .whereRaw('tile_places.place_id = places.id');
            })
            .update({ orphaned_at: trx.fn.now() });
        }
      }

      // A place may have been orphaned by another tile refresh before this
      // transaction added its mapping. Clear orphaning for every place now
      // associated with this tile.
      if (places.length > 0) {
        await trx('places')
          .whereIn('id', places.map((p) => p.id))
          .whereNotNull('orphaned_at')
          .update({ orphaned_at: null });
      }

      // Retention cleanup is conservative:
      // - only already-orphaned places older than 30 days are eligible;
      // - places still referenced by any tile are not eligible;
      // - places in a wishlist are never deleted.
      await trx('places')
        .whereNotNull('orphaned_at')
        .where(
          'orphaned_at',
          '<=',
          trx.raw(
            `now() - (? * interval '1 millisecond')`,
            [ORPHANED_PLACE_RETENTION_MS],
          ),
        )
        .whereNotExists(function () {
          this.select(trx.raw('1'))
            .from('tile_places')
            .whereRaw('tile_places.place_id = places.id');
        })
        .whereNotExists(function () {
          this.select(trx.raw('1'))
            .from('wishlist')
            .whereRaw('wishlist.place_id = places.id');
        })
        .delete();
    });
  }

  async query(type: PlaceType, b: Bounds, limit: number, offset: number, center: { lat: number; lng: number }) {
    const base = () =>
      this.db('places')
        .where('type', type)
        .whereNull('orphaned_at')
        .whereBetween('lat', [b.south, b.north])
        .whereBetween('lng', [b.west, b.east]);

    const countRows = await base().count<{ count: string }[]>('* as count');
    const count = countRows[0]?.count ?? '0';

    const rows = await base()
      .select<PlaceRow[]>('*')
      .orderByRaw(
        '((lat - ?) * (lat - ?) + ((lng - ?) * (lng - ?) * cos(radians(?)) * cos(radians(?)))) ASC',
        [center.lat, center.lat, center.lng, center.lng, center.lat, center.lat],
      )
      .orderBy([{ column: 'quality', order: 'desc' }, 'name', 'id'])
      .limit(limit)
      .offset(offset);

    return { rows: rows.map(toPlace), total: Number(count) };
  }
}
