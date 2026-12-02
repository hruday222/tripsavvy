import type { Knex } from 'knex';
import type { Bounds, Place, PlaceType } from '../types.js';
import { type Tile, tileKey } from './tiles.js';

export interface FetchedTile {
  fetchedAt: Date;
  truncated: boolean;
}

export interface PlacesRepo {
  /** Map of tileKey -> fetched_at for tiles already pulled. */
  fetchedTiles(type: PlaceType, tiles: Tile[]): Promise<Map<string, FetchedTile>>;
  /** Atomically store a tile's places and mark the tile as fetched. */
  saveTile(type: PlaceType, tile: Tile, places: Place[], truncated: boolean): Promise<void>;
  query(type: PlaceType, bounds: Bounds, limit: number, offset: number): Promise<{ rows: Place[]; total: number }>;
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

export class KnexPlacesRepo implements PlacesRepo {
  constructor(private readonly db: Knex) {}

  async ping(): Promise<void> {
    await this.db.raw('select 1');
  }

  async fetchedTiles(type: PlaceType, tiles: Tile[]): Promise<Map<string, FetchedTile>> {
  if (tiles.length === 0) return new Map();

  const rows = await this.db('fetched_tiles')
    .where('type', type)
    .andWhere((q) => {
      for (const t of tiles) q.orWhere({ tile_x: t.x, tile_y: t.y });
    })
    .select<{
      tile_x: number;
      tile_y: number;
      fetched_at: Date;
      truncated: boolean;
    }[]>('tile_x', 'tile_y', 'fetched_at', 'truncated');

  return new Map(
    rows.map((r) => [
      tileKey({ x: r.tile_x, y: r.tile_y }),
      {
        fetchedAt: r.fetched_at,
        truncated: r.truncated,
      },
    ]),
  );
}

  async saveTile(type: PlaceType, tile: Tile, places: Place[], truncated: boolean): Promise<void> {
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
      }));
      for (let i = 0; i < rows.length; i += 200) {
        await trx('places')
          .insert(rows.slice(i, i + 200))
          .onConflict('id')
          .merge(); // refresh every inserted column (data + updated_at) on re-fetch
      }
      await trx('fetched_tiles')
        .insert({ type, tile_x: tile.x, tile_y: tile.y, result_count: places.length, truncated, fetched_at: trx.fn.now() })
        .onConflict(['type', 'tile_x', 'tile_y'])
        .merge();
    });
  }

  async query(type: PlaceType, b: Bounds, limit: number, offset: number) {
    const base = () =>
      this.db('places').where('type', type).whereBetween('lat', [b.south, b.north]).whereBetween('lng', [b.west, b.east]);

    const countRows = await base().count<{ count: string }[]>('* as count');
    const count = countRows[0]?.count ?? '0';
    const rows = await base()
      .select<PlaceRow[]>('*')
      .orderBy([{ column: 'quality', order: 'desc' }, 'name', 'id'])
      .limit(limit)
      .offset(offset);
    return { rows: rows.map(toPlace), total: Number(count) };
  }
}
