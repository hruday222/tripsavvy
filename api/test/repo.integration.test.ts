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
    await db.raw('drop table if exists fetched_tiles, places, knex_migrations, knex_migrations_lock cascade');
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
    });

    expect(fetched.get('11:20')).toMatchObject({
      truncated: false,
    });

    expect(fetched.get('12:20')).toBeUndefined();
  });

  it('queries by bbox and type, ranks richer places first, and paginates', async () => {
    await repo.saveTile('restaurants', { x: 10, y: 21 }, [mk('r:far', 40, 10, 9)], false);
    await repo.saveTile('hotels', { x: 10, y: 20 }, [mk('h:1', 18.925, 72.835, 1, 'hotels')], false);

    const b = { west: 72.8, south: 18.9, east: 72.9, north: 18.95 };
    const page1 = await repo.query('restaurants', b, 1, 0);
    expect(page1.total).toBe(2);
    expect(page1.rows.map((p) => p.id)).toEqual(['r:2']); // quality 5 beats 2; 'r:far' and the hotel are excluded
    const page2 = await repo.query('restaurants', b, 1, 1);
    expect(page2.rows.map((p) => p.id)).toEqual(['r:1']);
    expect(page1.rows[0]!.cuisine).toEqual(['thai']);
  });

  it('upserts: re-saving a place refreshes its data instead of duplicating it', async () => {
    await repo.saveTile('restaurants', { x: 10, y: 20 }, [{ ...mk('r:1', 18.92, 72.83, 3), name: 'Renamed' }], true);
    const b = { west: 72.8, south: 18.9, east: 72.9, north: 18.95 };
    const { rows, total } = await repo.query('restaurants', b, 50, 0);
    expect(total).toBe(2);
    expect(rows.find((p) => p.id === 'r:1')?.name).toBe('Renamed');
  });

  it('rejects an unknown type at the database level', async () => {
    await expect(db('places').insert({ id: 'x', type: 'bars', name: 'x', lat: 1, lng: 1 })).rejects.toThrow(/places_type_check/);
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
