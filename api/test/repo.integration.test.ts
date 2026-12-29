import type { Knex } from 'knex';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createDb } from '../src/db.js';
import { runMigrations } from '../src/migrate.js';
import { KnexPlacesRepo } from '../src/services/repo.js';
import { KnexWishlistRepo } from '../src/services/wishlistRepo.js';
import type { Place } from '../src/types.js';

// Runs only when a throwaway Postgres is provided: DATABASE_URL_TEST=postgresql://... npm test
const url = process.env.DATABASE_URL_TEST;

const mk = (id: string, lat: number, lng: number, quality = 0, type: Place['type'] = 'restaurants'): Place => ({
  id, type, name: id, lat, lng, categories: ['catering.restaurant'], address: null, city: 'Mumbai',
  website: null, phone: null, openingHours: null, cuisine: ['thai'], quality,
});

describe.skipIf(!url)('KnexPlacesRepo (real Postgres)', () => {
  let db: Knex;
  let repo: KnexPlacesRepo;

  beforeAll(async () => {
    db = createDb(url!);
    await db.raw(`DROP SCHEMA public CASCADE; 
      CREATE SCHEMA public;`);
    await runMigrations(db);
    repo = new KnexPlacesRepo(db);
  });
  afterAll(async () => { await db?.destroy(); });

  it('stores a tile atomically and reports its fetched and truncation metadata', async () => {
    await repo.saveTile(
      'restaurants',
      { x: 10, y: 20 },
      [mk('r:1', 18.92, 72.83, 2), mk('r:2', 18.93, 72.84, 5)],
      true,
    );

    await repo.saveTile(
      'restaurants',
      { x: 11, y: 20 },
      [],
      false,
    );

    const fetched = await repo.fetchedTiles('restaurants', [
      { x: 10, y: 20 },
      { x: 11, y: 20 },
      { x: 12, y: 20 },
    ]);

    expect([...fetched.keys()]).toEqual(['10:20', '11:20']);

    expect(fetched.get('10:20')).toMatchObject({
      truncated: true,
      resultCount: 2,
      categoryVersion: 1,
    });

    expect(fetched.get('11:20')).toMatchObject({
      truncated: false,
      resultCount: 0,
      categoryVersion: 1,
    });

    expect(fetched.get('12:20')).toBeUndefined();
  });

  it('defaults legacy fetched tile rows to category version 1', async () => {
    await db('fetched_tiles').insert({
      type: 'restaurants',
      tile_x: 9,
      tile_y: 20,
      result_count: 0,
      truncated: false,
      fetched_at: db.fn.now(),
    });

    const fetched = await repo.fetchedTiles('restaurants', [{ x: 9, y: 20 }]);
    expect(fetched.get('9:20')?.categoryVersion).toBe(1);
  });

  it('queries by bbox and type, orders nearest first with stable tie-breakers, and paginates', async () => {
    await repo.saveTile('restaurants', { x: 10, y: 20 }, [mk('r:1', 18.5, 72.25, 2), mk('r:2', 18.5, 72.75, 5), mk('r:near', 18.5, 72.5, 0)], true);
    await repo.saveTile('restaurants', { x: 10, y: 21 }, [mk('r:far', 40, 10, 9)], false);
    await repo.saveTile('hotels', { x: 10, y: 20 }, [mk('h:1', 18.5, 72.5, 1, 'hotels')], false);

    const b = { west: 72, south: 18, east: 73, north: 19 };
    const center = { lat: 18.5, lng: 72.5 };
    const page1 = await repo.query('restaurants', b, 1, 0, center);
    expect(page1.total).toBe(3);
    expect(page1.rows.map((p) => p.id)).toEqual(['r:near']); // distance beats quality
    const page2 = await repo.query('restaurants', b, 1, 1, center);
    expect(page2.rows.map((p) => p.id)).toEqual(['r:2']); // equal-distance tie: higher quality wins
    const page3 = await repo.query('restaurants', b, 1, 2, center);
    expect(page3.rows.map((p) => p.id)).toEqual(['r:1']);
    expect(page1.rows[0]!.cuisine).toEqual(['thai']);
  });

  it('upserts: re-saving a place refreshes its data instead of duplicating it', async () => {
    await repo.saveTile('restaurants', { x: 10, y: 20 }, [{ ...mk('r:1', 18.92, 72.83, 3), name: 'Renamed' }], true);
    const b = { west: 72.8, south: 18.9, east: 72.9, north: 18.95 };
    const { rows } = await repo.query('restaurants', b, 50, 0, { lat: 18.925, lng: 72.85 });
    expect(rows.find((p) => p.id === 'r:1')?.name).toBe('Renamed');
  });

  it('rejects an unknown type at the database level', async () => {
    await expect(db('places').insert({ id: 'x', type: 'bars', name: 'x', lat: 1, lng: 1 })).rejects.toThrow(/places_type_check/);
  });


  it('reconciles complete tile results without removing places owned by overlapping tiles', async () => {
    const shared = mk('r:shared-overlap', 18.91, 72.81);
    const stale = mk('r:stale-overlap', 18.92, 72.82);

    await repo.saveTile('restaurants', { x: 80, y: 80 }, [shared, stale], false);
    await repo.saveTile('restaurants', { x: 81, y: 80 }, [shared], false);

    // Tile 80 no longer returns either place. Tile 81 still owns shared.
    await repo.saveTile('restaurants', { x: 80, y: 80 }, [], false);

    const bounds = { west: 72.8, south: 18.9, east: 72.9, north: 18.95 };
    const result = await repo.query('restaurants', bounds, 50, 0, { lat: 18.925, lng: 72.85 });

    expect(result.rows.map((p) => p.id)).toContain('r:shared-overlap');
    expect(result.rows.map((p) => p.id)).not.toContain('r:stale-overlap');

    const staleRow = await db('places')
      .where({ id: 'r:stale-overlap' })
      .first();

    expect(staleRow).toBeDefined();
    expect(staleRow?.orphaned_at).toBeTruthy();
  });

  it('does not remove existing tile ownership when a provider result is truncated', async () => {
    const original = mk('r:truncated-original', 18.91, 72.81);
    const newlyFound = mk('r:truncated-new', 18.92, 72.82);

    await repo.saveTile('restaurants', { x: 82, y: 80 }, [original], false);

    // A truncated response omits original, but cannot prove it disappeared.
    await repo.saveTile('restaurants', { x: 82, y: 80 }, [newlyFound], true);

    const mappings = await db('tile_places')
      .where({ type: 'restaurants', tile_x: 82, tile_y: 80 })
      .pluck('place_id');

    expect(mappings).toContain('r:truncated-original');
    expect(mappings).toContain('r:truncated-new');

    const originalRow = await db('places')
      .where({ id: 'r:truncated-original' })
      .first();

    expect(originalRow?.orphaned_at).toBeNull();
  });

  it('preserves wishlist places and removes old un-wishlisted orphans after 30 days', async () => {
    const saved = mk('r:orphan-saved', 18.91, 72.81);
    const unsaved = mk('r:orphan-unsaved', 18.92, 72.82);

    await repo.saveTile('restaurants', { x: 83, y: 80 }, [saved, unsaved], false);

    const wishlist = new KnexWishlistRepo(db);
    await wishlist.add('orphan-test-user', 'r:orphan-saved');

    // A complete empty result makes both places orphaned.
    await repo.saveTile('restaurants', { x: 83, y: 80 }, [], false);

    expect(await wishlist.ids('orphan-test-user')).toContain('r:orphan-saved');

    // Make both orphans older than the retention period.
    await db('places')
      .whereIn('id', ['r:orphan-saved', 'r:orphan-unsaved'])
      .update({
        orphaned_at: db.raw("now() - interval '31 days'"),
      });

    // Any successful tile save runs retention cleanup.
    await repo.saveTile('restaurants', { x: 84, y: 80 }, [], false);

    const savedRow = await db('places')
      .where({ id: 'r:orphan-saved' })
      .first();

    const unsavedRow = await db('places')
      .where({ id: 'r:orphan-unsaved' })
      .first();

    expect(savedRow).toBeDefined();
    expect(unsavedRow).toBeUndefined();
    expect(await wishlist.ids('orphan-test-user')).toContain('r:orphan-saved');
  });

  it('keeps legacy places that have no tile ownership mapping', async () => {
    const legacy = mk('r:legacy-untracked', 18.91, 72.81);

    await db('places').insert({
      id: legacy.id,
      type: legacy.type,
      name: legacy.name,
      lat: legacy.lat,
      lng: legacy.lng,
      categories: legacy.categories,
      address: legacy.address,
      city: legacy.city,
      website: legacy.website,
      phone: legacy.phone,
      opening_hours: legacy.openingHours,
      cuisine: legacy.cuisine,
      quality: legacy.quality,
    });

    // Refreshing an unrelated tile must not affect this legacy record.
    await repo.saveTile('restaurants', { x: 85, y: 80 }, [], false);

    const row = await db('places')
      .where({ id: 'r:legacy-untracked' })
      .first();

    expect(row).toBeDefined();
    expect(row?.orphaned_at).toBeNull();
  });

  describe('wishlist', () => {
    it('is idempotent, lists newest first with place data, and paginates', async () => {
      const w = new KnexWishlistRepo(db);
      await w.add('u1', 'r:1');
      await new Promise((r) => setTimeout(r, 15));
      await w.add('u1', 'r:2');
      await w.add('u1', 'r:2'); // duplicate save: no error, no second row

      expect(await w.ids('u1')).toEqual(['r:2', 'r:1']);
      const page = await w.list('u1', 1, 0);
      expect(page.total).toBe(2);
      expect(page.rows[0]).toMatchObject({ id: 'r:2' });
      expect((await w.list('u1', 1, 1)).rows[0]!.id).toBe('r:1');
    });

    it('isolates users from each other', async () => {
      const w = new KnexWishlistRepo(db);
      expect(await w.ids('someone-else')).toEqual([]);
      await w.remove('someone-else', 'r:1'); // not theirs: no effect on u1
      expect(await w.ids('u1')).toContain('r:1');
    });

    it('rejects an unknown place with a 404 AppError (foreign key)', async () => {
      await expect(new KnexWishlistRepo(db).add('u1', 'restaurants:ghost')).rejects.toMatchObject({ status: 404, code: 'PLACE_NOT_FOUND' });
    });

    it('removes, and removing twice is fine', async () => {
      const w = new KnexWishlistRepo(db);
      await w.remove('u1', 'r:1');
      await w.remove('u1', 'r:1');
      expect(await w.ids('u1')).toEqual(['r:2']);
    });
  });
});
