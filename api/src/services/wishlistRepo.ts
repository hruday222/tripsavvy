import type { Knex } from 'knex';
import { AppError } from '../errors.js';
import type { Place } from '../types.js';
import { type PlaceRow, toPlace } from './repo.js';

export interface WishlistRepo {
  /** Idempotent. Throws AppError(404) if the place is not in our database. */
  add(userId: string, placeId: string): Promise<void>;
  /** Idempotent: removing something not saved is not an error. */
  remove(userId: string, placeId: string): Promise<void>;
  ids(userId: string): Promise<string[]>;
  list(userId: string, limit: number, offset: number): Promise<{ rows: Place[]; total: number }>;
}

const FK_VIOLATION = '23503';

export class KnexWishlistRepo implements WishlistRepo {
  constructor(private readonly db: Knex) {}

  async add(userId: string, placeId: string): Promise<void> {
    try {
      await this.db('wishlist').insert({ user_id: userId, place_id: placeId }).onConflict(['user_id', 'place_id']).ignore();
    } catch (err) {
      if ((err as { code?: string }).code === FK_VIOLATION) throw new AppError(404, 'PLACE_NOT_FOUND', 'Unknown place');
      throw err;
    }
  }

  async remove(userId: string, placeId: string): Promise<void> {
    await this.db('wishlist').where({ user_id: userId, place_id: placeId }).delete();
  }

  async ids(userId: string): Promise<string[]> {
    const rows = await this.db('wishlist').where('user_id', userId).orderBy('created_at', 'desc').limit(5000).pluck('place_id');
    return rows as string[];
  }

  async list(userId: string, limit: number, offset: number) {
    const countRows = await this.db('wishlist').where('user_id', userId).count<{ count: string }[]>('* as count');
    const rows = await this.db('wishlist as w')
      .join('places as p', 'p.id', 'w.place_id')
      .where('w.user_id', userId)
      .orderBy([{ column: 'w.created_at', order: 'desc' }, 'p.id'])
      .select<PlaceRow[]>('p.*')
      .limit(limit)
      .offset(offset);
    return { rows: rows.map(toPlace), total: Number(countRows[0]?.count ?? 0) };
  }
}
