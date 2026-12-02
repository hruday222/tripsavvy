import { pino } from 'pino';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { AppError } from '../src/errors.js';
import type { WishlistRepo } from '../src/services/wishlistRepo.js';

function build(repoOverrides: Partial<WishlistRepo> = {}) {
  const repo: WishlistRepo = {
    add: vi.fn().mockResolvedValue(undefined),
    remove: vi.fn().mockResolvedValue(undefined),
    ids: vi.fn().mockResolvedValue(['restaurants:a']),
    list: vi.fn().mockResolvedValue({ rows: [], total: 0 }),
    ...repoOverrides,
  };
  const app = createApp({
    logger: pino({ level: 'silent' }),
    corsOrigins: ['http://localhost:5173'],
    placesService: { getPlaces: vi.fn() },
    wishlistRepo: repo,
    verifier: {
      verify: async (t) => {
        if (t === 'good-token') return { uid: 'u1' };
        throw new AppError(401, 'INVALID_TOKEN', 'Invalid or expired token');
      },
    },
    ping: async () => undefined,
  });
  return { app, repo };
}
const auth = { Authorization: 'Bearer good-token' };

describe('wishlist auth', () => {
  it('401 without a token, and 401 with a bad one', async () => {
    const { app, repo } = build();
    await request(app).get('/api/wishlist').expect(401).expect((r) => expect(r.body.error.code).toBe('UNAUTHENTICATED'));
    await request(app).put('/api/wishlist/restaurants:a').set('Authorization', 'Bearer nope').expect(401);
    expect(repo.add).not.toHaveBeenCalled();
  });
});

describe('wishlist routes', () => {
  it('PUT saves for the verified user (never a user id from the client) and returns 204', async () => {
    const { app, repo } = build();
    await request(app).put('/api/wishlist/restaurants:abc123').set(auth).expect(204);
    expect(repo.add).toHaveBeenCalledWith('u1', 'restaurants:abc123');
  });

  it('DELETE removes for the verified user', async () => {
    const { app, repo } = build();
    await request(app).delete('/api/wishlist/hotels:xyz').set(auth).expect(204);
    expect(repo.remove).toHaveBeenCalledWith('u1', 'hotels:xyz');
  });

  it('rejects malformed place ids', async () => {
    const { app } = build();
    await request(app).put('/api/wishlist/not-a-valid-id').set(auth).expect(400);
  });

  it('maps an unknown place to 404', async () => {
    const { app } = build({ add: async () => { throw new AppError(404, 'PLACE_NOT_FOUND', 'Unknown place'); } });
    await request(app).put('/api/wishlist/restaurants:ghost').set(auth).expect(404);
  });

  it('GET lists with pagination meta and GET /ids returns ids', async () => {
    const { app, repo } = build();
    const res = await request(app).get('/api/wishlist?limit=5&offset=10').set(auth).expect(200);
    expect(res.body.meta).toEqual({ total: 0, limit: 5, offset: 10 });
    expect(repo.list).toHaveBeenCalledWith('u1', 5, 10);
    await request(app).get('/api/wishlist/ids').set(auth).expect(200, { ids: ['restaurants:a'] });
  });
});
