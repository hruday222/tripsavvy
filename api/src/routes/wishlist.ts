import { Router } from 'express';
import { z } from 'zod';
import { currentUser } from '../middleware/requireAuth.js';
import type { WishlistRepo } from '../services/wishlistRepo.js';

const paramsSchema = z.object({ placeId: z.string().max(200).regex(/^(restaurants|hotels|attractions):\S+$/, 'Invalid place id') });
const listSchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
});

/** Mounted behind requireAuth, so every handler can rely on a verified user. */
export function wishlistRouter(repo: WishlistRepo): Router {
  const router = Router();

  router.get('/', async (req, res) => {
    const { uid } = currentUser(req);
    const { limit, offset } = listSchema.parse(req.query);
    const { rows, total } = await repo.list(uid, limit, offset);
    res.json({ data: rows, meta: { total, limit, offset } });
  });

  // Just the ids: lets the map/list mark hearts without loading full place records.
  router.get('/ids', async (req, res) => {
    res.json({ ids: await repo.ids(currentUser(req).uid) });
  });

  router.put('/:placeId', async (req, res) => {
    const { placeId } = paramsSchema.parse(req.params);
    await repo.add(currentUser(req).uid, placeId);
    res.status(204).end();
  });

  router.delete('/:placeId', async (req, res) => {
    const { placeId } = paramsSchema.parse(req.params);
    await repo.remove(currentUser(req).uid, placeId);
    res.status(204).end();
  });

  return router;
}
