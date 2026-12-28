import { Router } from 'express';
import { z } from 'zod';
import type { PlacesService } from '../services/placesService.js';
import { PLACE_TYPES } from '../types.js';

const MAX_SPAN_DEG = 0.5; // ~55 km; keeps one request from touching dozens of tiles

const querySchema = z
  .object({
    type: z.enum(PLACE_TYPES),
    west: z.coerce.number().min(-180).max(180),
    south: z.coerce.number().min(-90).max(90),
    east: z.coerce.number().min(-180).max(180),
    north: z.coerce.number().min(-90).max(90),
    limit: z.coerce.number().int().min(1).max(200).default(100),
    offset: z.coerce.number().int().min(0).default(0),
    centerLat: z.coerce.number().min(-90).max(90).optional(),
    centerLng: z.coerce.number().min(-180).max(180).optional(),
  })
  .refine((q) => q.west < q.east && q.south < q.north, { message: 'west/south must be less than east/north' })
  .refine((q) => (q.centerLat === undefined) === (q.centerLng === undefined), {
    message: 'centerLat and centerLng must be provided together',
  })
  .refine((q) => q.east - q.west <= MAX_SPAN_DEG && q.north - q.south <= MAX_SPAN_DEG, {
    message: `Bounding box too large (max ${MAX_SPAN_DEG} degrees per side); zoom in`,
  });

export function placesRouter(service: PlacesService): Router {
  const router = Router();

  // GET /api/places?type=restaurants&west=72.8&south=19.0&east=72.9&north=19.1&limit=100&offset=0
  router.get('/', async (req, res) => {
    const { type, west, south, east, north, limit, offset, centerLat, centerLng } = querySchema.parse(req.query);
    const result = await service.getPlaces({
      type, bounds: { west, south, east, north }, limit, offset,
      ...(centerLat === undefined ? {} : { center: { lat: centerLat, lng: centerLng! } }),
    });
    res.json(result);
  });

  return router;
}